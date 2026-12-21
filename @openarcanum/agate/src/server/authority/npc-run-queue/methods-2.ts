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
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  check,
  checkpointDescriptor,
  clock,
  equipmentPickupCompletion,
  equipmentPickupExecute,
  handleFor,
  integer,
  missing,
  owners,
  pair,
  pickupActualRegistry,
  pickupArrayMap,
  pickupEffects,
  pickupErrorAppend,
  pickupErrors,
  pickupLive,
  pickupManagerRegistry,
  pickupPinDelete,
  pickupPinGet,
  pickupPinSet,
  pickupRegistryFreeze,
  pickupRetainedHasOwn,
  pickupRouteFlags,
  pickupRouteFreeze,
  pickupRoutePlanningAssert,
  pickupRoutePlanningCapture,
  pickupRoutePlanningRelease,
  pickupRouteReads,
  pickupSlotBytes,
  pinAi,
  planningMapGet,
  planningOwnerHas,
  planningSetHas,
  planningSetSize,
  planningWeakGet,
  point,
  proof,
  reviewAi,
  same,
  sharedApply,
  signed,
  steps,
  sync,
  type AiShape,
  type AuthorityOriginalNpcPickupCaptureInputs,
  type AuthorityOriginalNpcPickupEffect,
  type AuthorityOriginalNpcPickupEffectFinalized,
  type AuthorityOriginalNpcPickupEffectOperand,
  type AuthorityOriginalNpcPickupRouteOperand,
  type AuthorityOriginalNpcPickupRouteRead,
  type AuthorityOriginalNpcPickupTarget,
  type AuthorityOriginalNpcPickupTargetView,
  type AuthorityOriginalNpcRunPumpCell,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePolicy,
  type OriginalNpcPickupSavedTarget,
  type PickupEffectBinding,
  type PickupEffectRecord,
  type PickupRouteReadBinding,
  type PickupTargetPin,
  type PreparedAuthorityOriginalNpcRunQueue,
  type QueueCheckpointRestore,
  type RetainedPickupTarget,
  type SourceAi,
  type Work,
} from './support'
import {
  equipmentReceipt,
  inventoryReceipt,
  pickupAllocationRow,
  pickupItemView,
  pickupReferenceRevision,
  pickupRequest,
  pickupResolve,
} from '../AuthorityOriginalNpcRunQueue'

export function _m__p_observePickupTarget<T>(_self: AuthorityOriginalNpcRunQueue, 
  raw: AuthorityRawPlanningData,
  allocation: EntityPlanningAllocationStamp,
  entity: AuthorityEntity,
  registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities'],
  body: () => T,
): T {
  _self._p_closePickupTarget(raw, allocation, entity, registry)
  let value: T | undefined,
    failed = false,
    fault: unknown
  try {
    value = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    _self._p_closePickupTarget(raw, allocation, entity, registry)
  } catch (error) {
    if (failed) throw pickupErrors([fault, error], 'pickup target provider and independent closes failed')
    throw error
  }
  if (failed) throw fault
  return value as T
}

export function _m__p_reviewPickupTargetData(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  cap: AuthorityOriginalNpcPickupTarget,
): Readonly<{ pin: PickupTargetPin; entity: AuthorityEntity }> {
  const o = _self._p_scope(),
    pin = sharedApply(pickupPinGet, _self._p_pickupTargetPins, [cap]) as PickupTargetPin | undefined,
    entity = pin ? pickupLive(pin.actor) : undefined
  check(
    pin &&
      entity &&
      _self._p_pending === work &&
      pin.work === work.token &&
      pickupLive(pin.draft) === work.draft &&
      sharedApply(planningSetHas, work.pickupTargets, [cap]),
    'foreign, copied, expired or different-draft pickup target',
  )
  _self._p_closePickupTarget(pin.raw, pin.allocation, entity, pin.registry)
  return { pin, entity }
}

export function _m__p_reviewPickupTarget(_self: AuthorityOriginalNpcRunQueue, work: Work, cap: AuthorityOriginalNpcPickupTarget): AuthorityOriginalNpcPickupTargetView {
  const o = _self._p_scope(),
    { pin, entity } = _self._p_reviewPickupTargetData(work, cap),
    observed = <T>(body: () => T): T => _self._p_observePickupTarget(pin.raw, pin.allocation, entity, pin.registry, body)
  check(
    observed(() => sharedApply(pickupReferenceRevision, o.references, [])) === pin.referenceRevision,
    'pickup target Reference allocation table changed',
  )
  const member = observed(() => sharedApply(pickupAllocationRow, o.references, [pin.handle])),
    resolved = observed(() => sharedApply(pickupResolve, o.references, [pin.handle])),
    row = member?.row,
    old = pin.lineage
  check(
    member?.actor === entity &&
      resolved?.entity === entity &&
      row?.active &&
      row.key === old.key &&
      row.sourceRowKey === old.sourceRowKey &&
      row.memberKey === old.memberKey &&
      row.originKind === old.originKind &&
      row.originKey === old.originKey &&
      row.rawObjectId === old.rawObjectId &&
      row.mapId === old.mapId &&
      row.typeId === old.typeId &&
      row.prototypeId === old.prototypeId &&
      row.incarnation === old.incarnation &&
      row.handle.low === pin.handle.low &&
      row.handle.high === pin.handle.high,
    'pickup target current Reference lineage changed',
  )
  _self._p_closePickupTarget(pin.raw, pin.allocation, entity, pin.registry)
  return Object.freeze({ entity, handle: pin.handle, lineage: pin.lineage })
}

export function _m_readPickupTargetForCapture(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupTargetView {
  check(_self._p_scope().world === world, 'foreign pickup target World')
  const work = sharedApply(planningWeakGet, _self._p_drafts, [draft]) as Work | undefined
  check(
    work && _self._p_pending === work && work.phase === 'preparing',
    'pickup target requires its actual preparing Queue draft',
  )
  return _self._p_reviewPickupTarget(work, cap)
}

export function _m_readPickupRegistrationCaptureInputs(_self: AuthorityOriginalNpcRunQueue, 
  world: AuthorityOriginalNpcRunQueueOptions['world'],
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupCaptureInputs {
  check(_self._p_scope().world === world, 'foreign registration scratch World')
  const work = sharedApply(planningWeakGet, _self._p_drafts, [draft]) as Work | undefined
  check(
    work && _self._p_pending === work && work.phase === 'preparing',
    'registration scratch requires its actual preparing Queue draft',
  )
  const view = _self._p_reviewPickupTarget(work, cap),
    pin = sharedApply(pickupPinGet, _self._p_pickupTargetPins, [cap]) as PickupTargetPin
  check(
    _self._p_busy && pin.capturing && pin.scratch?.profile === ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
    'actual private registration scratch capture required',
  )
  return Object.freeze({
    ...view,
    scratchProfile: pin.scratch.profile,
    previousSaved: Object.freeze(
      sharedApply(pickupArrayMap, pin.scratch.slots, [
        (slot: Uint8Array) => new pickupSlotBytes(slot),
      ]) as Uint8Array[],
    ),
  })
}

export function _m_capturePickupRegistrationObjects(_self: AuthorityOriginalNpcRunQueue, 
  cap: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): readonly OriginalNotificationReference[] {
  check(!_self._p_busy, 'native pickup capture is nonreentrant')
  const o = _self._p_live(draft)
  _self._p_busy = true
  try {
    return draft.guard(() => {
      const work = sharedApply(planningWeakGet, _self._p_drafts, [draft]) as Work | undefined
      check(work && work.phase === 'preparing', 'prepare actual pickup target before capture')
      return _self._p_capturePickupRegistration(work, cap)
    })
  } finally {
    _self._p_busy = false
  }
}

export function _m__p_capturePickupRegistration(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  cap: AuthorityOriginalNpcPickupTarget,
): readonly OriginalNotificationReference[] {
  const o = _self._p_scope(),
    draft = work.draft
  _self._p_reviewPickupTarget(work, cap)
  const pin = sharedApply(pickupPinGet, _self._p_pickupTargetPins, [cap]) as PickupTargetPin
  check(!pin.capturing, 'registration scratch capture is nonreentrant')
  pin.scratch ??= {
    profile: ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
    slots: [
      new pickupSlotBytes(40),
      new pickupSlotBytes(40),
      new pickupSlotBytes(40),
      new pickupSlotBytes(40),
      new pickupSlotBytes(40),
    ],
  }
  pin.capturing = true
  try {
    const result = appendAuthorityOriginalNpcRunRegistrationCaptures(o.world, _self, o, cap, draft)
    check(result.length === 5, 'native registration must retain all five captured slots')
    // Keep the actual private saved bytes for subsequent construction/copy
    // capture.443EB0 preserves union/padding bytes it does not overwrite.
    for (let index = 0; index < 5; index++) {
      const saved = result[index]!.saved,
        bytes = Buffer.alloc(40)
      Buffer.from(saved.rawObjectId, 'hex').copy(bytes)
      bytes.writeUInt32LE(saved.location.low, 24)
      bytes.writeUInt32LE(saved.location.high, 28)
      bytes.writeUInt32LE(saved.mapId, 32)
      Buffer.from(saved.reservedTail, 'hex').copy(bytes, 36)
      pin.scratch.slots[index] = new Uint8Array(bytes)
    }
    _self._p_reviewPickupTarget(work, cap)
    _self._p_world(draft, 'live')
    return result
  } finally {
    pin.capturing = false
  }
}

export function _m__p_targetData(_self: AuthorityOriginalNpcRunQueue, target: RetainedPickupTarget): AuthorityEntity {
  const o = _self._p_options,
    entity = pickupLive(target.entity),
    errors: unknown[] = []
  check(o && sharedApply(planningOwnerHas, owners, [_self]), 'queue owner expired')
  check(entity, 'retained Source pickup allocation expired')
  try {
    assertAuthorityRawPlanningData(target.raw)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  try {
    assertManagerSpatialAllocation(o.manager, target.allocation, entity as unknown as Entity)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  try {
    const registry = pickupManagerRegistry(o.manager),
      id = checkpointDescriptor(entity, 'id'),
      expected = pickupLive(target.registry),
      restore = _self._p_checkpointRestore,
      registration = _self._p_registration?.prefix,
      pair = restore?.registries ?? registration?.registries,
      transition =
        !!pair &&
        (restore
          ? (restore.beforeTarget === target && expected === pair.before) ||
            (restore.afterTarget === target && expected === pair.candidate)
          : !!registration &&
            ((registration.beforeTarget === target && expected === pair.before) ||
              (registration.afterTarget === target && expected === pair.candidate)))
    check(
      registry &&
        expected &&
        (transition ? registry === pair!.before || registry === pair!.candidate : registry === expected),
      'retained pickup exact Manager registry identity changed',
    )
    check(
      id &&
        pickupRetainedHasOwn(id, 'value') &&
        (readOwnedRegistryGenerationMetadata(registry) !== null
          ? registryMapGet(registry, id.value)
          : sharedApply(planningMapGet, registry, [id.value])) === entity,
      'retained pickup current registry membership changed',
    )
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw pickupErrors(errors, 'retained pickup independent identity closes failed')
  return entity
}

export function _m__p_observeRetainedTarget<T>(_self: AuthorityOriginalNpcRunQueue, target: RetainedPickupTarget, body: () => T): T {
  _self._p_targetData(target)
  let result: T | undefined,
    failed = false,
    fault: unknown
  try {
    result = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    _self._p_targetData(target)
  } catch (error) {
    if (failed) throw pickupErrors([fault, error], 'retained target supplier and identity closes failed')
    throw error
  }
  if (failed) throw fault
  return result as T
}

export function _m__p_lineage(_self: AuthorityOriginalNpcRunQueue, row: AuthorityRuntimeReferenceCandidateRow, target: RetainedPickupTarget): void {
  const old = target.lineage,
    entity = _self._p_targetData(target),
    r = row.row
  check(
    row.actor === entity &&
      r.active &&
      r.key === old.key &&
      r.sourceRowKey === old.sourceRowKey &&
      r.memberKey === old.memberKey &&
      r.originKind === old.originKind &&
      r.originKey === old.originKey &&
      r.rawObjectId === old.rawObjectId &&
      r.mapId === old.mapId &&
      r.typeId === old.typeId &&
      r.prototypeId === old.prototypeId &&
      r.incarnation === old.incarnation &&
      r.handle.low === target.handle.low &&
      r.handle.high === target.handle.high,
    'retained pickup Source lineage changed',
  )
}

export function _m__p_mintRetainedTarget(_self: AuthorityOriginalNpcRunQueue, 
  view: AuthorityOriginalNpcPickupTargetView,
  notifications: readonly OriginalNotificationReference[],
  restore?: QueueCheckpointRestore,
): RetainedPickupTarget {
  const o = _self._p_scope(),
    pair = restore?.registries
  if (restore)
    check(
      _self._p_checkpointRestore === restore && restore.phase === 'preparing' && pair && !restore.afterTarget,
      'only actual unpublished Source restore may remint a target',
    )
  const registry = restore ? pair!.candidate : pickupManagerRegistry(o.manager)
  check(pickupActualRegistry(registry), 'actual committed or authenticated candidate registry required')
  const entity = view.entity,
    raw = createAuthorityRawPlanningData(),
    allocation = captureManagerSpatialAllocation(o.manager, entity as unknown as Entity)
  try {
    const field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key)
    check(
      field(entity, 'manager') === o.manager &&
        field(entity, 'map') === o.map &&
        field(entity, 'sourcePath') === view.lineage.sourcePath,
      'retained pickup identity differs from this Source world',
    )
    field(entity, 'id')
    const base = field(entity, 'base')
    field(base, 'type')
    field(base, 'prototype')
    field(entity, 'item')
    const target: RetainedPickupTarget = pickupRegistryFreeze({
      entity: new WeakRef(entity),
      handle: pickupRegistryFreeze({ ...view.handle }),
      lineage: view.lineage,
      raw,
      allocation,
      registry: new WeakRef(registry),
      notifications: pickupRegistryFreeze(
        sharedApply(pickupArrayMap, notifications, [
          (row: OriginalNotificationReference) => copyOriginalNotificationReference(row),
        ]) as OriginalNotificationReference[],
      ),
    })
    // Publish only into this PRIVATE preparation slot before self-review;
    // copied DTOs and arbitrary registry arguments have no such path.
    if (restore) restore.afterTarget = target
    _self._p_targetData(target)
    return target
  } catch (error) {
    if (restore) restore.afterTarget = null
    disposeManagerSpatialAllocation(o.manager, allocation)
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}

export function _m__p_ownedFrames(_self: AuthorityOriginalNpcRunQueue, state: OriginalQueuedRunState, target: RetainedPickupTarget | null): void {
  if (target) {
    _self._p_targetData(target)
    check(state.active && state.frames[0]?.goal === 15, 'private pickup operand lost its genuine active root15')
    for (let index = 0; index < state.frames.length; index++) {
      const frame = state.frames[index]!
      check(
        (frame.goal === 5 ||
          frame.goal === 6 ||
          frame.goal === 7 ||
          frame.goal === 8 ||
          frame.goal === 15 ||
          frame.goal === 16 ||
          frame.goal === 53 ||
          frame.goal === 55 ||
          frame.goal === 61) &&
          frame.objectTarget?.low === target.handle.low &&
          frame.objectTarget?.high === target.handle.high,
        'pickup frame differs from private inherited target',
      )
    }
  } else {
    check(state.frames[0]?.goal !== 15, 'numeric goal15 lacks retained Source target authority')
    for (let index = 0; index < state.frames.length; index++) {
      const frame = state.frames[index]!
      check(
        (frame.goal === 5 || frame.goal === 6 || frame.goal === 7 || frame.goal === 53 || frame.goal === 55) &&
          !pickupRetainedHasOwn(frame, 'objectTarget'),
        'Queue escaped its ordinary five-goal writer policy',
      )
    }
  }
}

export function _m__p_restorePickupTarget(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueCheckpointRestore,
  saved: OriginalNpcPickupSavedTarget,
  phase: 'before',
): RetainedPickupTarget {
  const o = _self._p_scope(),
    source = readAuthorityOriginalSourceRestore(w.generation, w.expected, phase)
  _self._p_bindPickupRestoreRegistries(w, source)
  const row = readAuthorityRuntimeReferenceCandidateKey(
    source.allocations,
    o.references,
    o.manager,
    source.registry,
    saved.lineage.key,
    phase,
  )
  check(
    source.mode === 'restore' &&
      source.references === o.references &&
      row?.actor &&
      row.row.active &&
      row.row.sourceRowKey !== null,
    'saved pickup requires actual restored initial Source Item',
  )
  const oldActorHandle = sharedApply(handleFor, o.references, [o.actor]),
    oldActor = oldActorHandle ? sharedApply(pickupAllocationRow, o.references, [oldActorHandle]) : null,
    actor = oldActor
      ? readAuthorityRuntimeReferenceCandidateKey(
          source.allocations,
          o.references,
          o.manager,
          source.registry,
          oldActor.row.key,
          phase,
        )
      : null
  check(actor?.actor === o.actor, 'actual restored Queue actor required')
  const actorHandle = actor.row.handle
  const notices = sharedApply(pickupArrayMap, saved.slots, [
      (slot: OriginalNotificationReference['saved'], index: number) =>
        copyOriginalNotificationReference({
          currentHandle: index === 0 ? actorHandle : index === 1 ? row.row.handle : { low: 0, high: 0 },
          saved: slot,
        }),
    ]) as OriginalNotificationReference[],
    target = _self._p_mintRetainedTarget(
      { entity: row.actor, handle: row.row.handle, lineage: saved.lineage },
      notices,
      w,
    )
  try {
    _self._p_lineage(row, target)
    _self._p_assertRestoredPickupTargetRow(w, saved, target, source, phase)
    return target
  } catch (error) {
    w.afterTarget = null
    _self._p_disposeRetainedTarget(target)
    throw error
  }
}

export function _m__p_assertRestoredPickupTargetRow(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueCheckpointRestore,
  saved: OriginalNpcPickupSavedTarget,
  target: RetainedPickupTarget,
  source: ReturnType<typeof readAuthorityOriginalSourceRestore>,
  phase: 'before' | 'installed' | 'publication',
): void {
  const o = _self._p_scope(),
    row =
      phase === 'publication'
        ? _self._p_observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [target.handle]))
        : _self._p_observeRetainedTarget(target, () =>
            readAuthorityRuntimeReferenceCandidateKey(
              source.allocations,
              o.references,
              o.manager,
              source.registry,
              saved.lineage.key,
              phase,
            ),
          )
  check(row, 'restored pickup target is absent from genuine Reference candidate')
  _self._p_lineage(row, target)
  check(
    row.row.currentObjectId === saved.slots[1]!.rawObjectId,
    'saved target24-byte current ObjectID differs from restored allocation',
  )
  const liveActorHandle = _self._p_observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor])),
    liveActor = liveActorHandle
      ? _self._p_observeRetainedTarget(target, () => sharedApply(pickupAllocationRow, o.references, [liveActorHandle]))
      : null,
    actor =
      phase === 'publication'
        ? liveActor
        : liveActor
          ? _self._p_observeRetainedTarget(target, () =>
              readAuthorityRuntimeReferenceCandidateKey(
                source.allocations,
                o.references,
                o.manager,
                source.registry,
                liveActor.row.key,
                phase,
              ),
            )
          : null
  check(
    actor?.actor === o.actor &&
      actor.row.handle.low === target.notifications[0]!.currentHandle.low &&
      actor.row.handle.high === target.notifications[0]!.currentHandle.high &&
      actor.row.currentObjectId === saved.slots[0]!.rawObjectId,
    'saved actor24-byte current ObjectID differs from restored Queue subject',
  )
  check(
    target.notifications.length === 5 &&
      target.notifications[1]!.currentHandle.low === row.row.handle.low &&
      target.notifications[1]!.currentHandle.high === row.row.handle.high,
    'restored pickup notifications were not genuinely reminted',
  )
}

export function _m__p_assertRestoredPickupTarget(_self: AuthorityOriginalNpcRunQueue, 
  w: QueueCheckpointRestore,
  saved: OriginalNpcPickupSavedTarget,
  phase: 'before' | 'installed' | 'publication',
): void {
  const target = w.afterTarget
  check(target, 'actual restored pickup operand missing')
  const source = _self._p_observeRetainedTarget(target, () =>
    readAuthorityOriginalSourceRestore(w.generation, w.expected, phase),
  )
  _self._p_bindPickupRestoreRegistries(w, source)
  _self._p_assertRestoredPickupTargetRow(w, saved, target, source, phase)
}

export function _m_requestPickupShared(_self: AuthorityOriginalNpcRunQueue, target: AuthorityEntity | null, draft: ScriptTransactionDraft): 0 | 1 {
  check(_self._p_sharedGrant, 'pickup requires actual common Run ownership')
  if (target === null) return 0
  return _self._p_operation(
    draft,
    'priority-interrupt',
    work => {
      const o = _self._p_scope(),
        scheduler = work.scheduler
      check(scheduler, 'pickup requires actual common draft')
      scheduler.assertAgendaInterruptBoundary()
      _self._p_policy(work)
      check(
        readAuthorityOriginalNpcRunCombatMode(o.world, _self, o, draft) === 0,
        'native combat-active pickup constructor is unsupported',
      )
      //4348E0(actor,4): genuine4B6D70 reads private005FC22C above. The
      // admitted ordinary45D790 branches are freshly proved, not generic NPC.
      const r = _self._p_input(work),
        flags = routeBaseFlags(o.route, draft)
      _self._p_emptyFlags(work)
      if ((flags & 3) !== 0 || r.life !== 'conscious') return 0
      check(o.actor.base.type === 'Npc', '4356C0 bounded native type16 producer required')
      if (readAuthorityOriginalNpcPickupCounter(o.world, _self, o, draft) === 0) return 0
      const interrupted = _self._p_interruptUnselected(work, 3)
      if (interrupted === 0)
        check(
          !work.after.active && !work.after.process && work.cell === null,
          'priority3 refused a represented genuine header',
        )
      //44D3B0 arbitration completed BEFORE target assignment and allocation.
      _self._p_work(draft, 'request')
      check(!work.after.active && work.cell === null, 'pickup requires completed synchronous cleanup')
      //44D730 ordinary disabled/Base.flags1 gate BEFORE allocator/captures.
      if (
        readAuthorityOriginalNpcRunRegistrationEnabled(o.world, _self, o, draft) === 0 ||
        (routeBaseFlags(o.route, draft) & 1) !== 0
      )
        return 0
      const host = _self._p_host(work),
        acquired = host.acquireRunSlot!(o.actor.sourcePath)
      if (acquired === null) return 0 // preserve already-completed native cleanup
      const cap = _self._p_preparePickupTarget(work, target),
        view = _self._p_reviewPickupTarget(work, cap),
        due = integer(scheduler.clock.clockNative + 5, 0, Number.MAX_SAFE_INTEGER),
        //44D730 copies the newly constructed frame BEFORE its five443EB0
        //captures. Private pending DATA is not executable until its real target
        //binding/capture prefix joins below; no Source capability comes from it.
        state = validateOriginalQueuedRunState({
          ...acquired,
          active: true,
          flags: 1,
          currentState: 0,
          frames: [
            {
              goal: 15,
              objectTarget: view.handle,
              target: { low: 0, high: 0 },
              opaque7: -1,
              blocker: null,
              rotation: -1,
              word: 0xffffffff,
              originalWord: 0xffffffff,
              runCounter: 0,
            },
          ],
          dueAnimationMs: due,
        }),
        notices = _self._p_capturePickupRegistration(work, cap),
        binding = _self._p_mintRetainedTarget(view, notices)
      work.afterTarget = binding
      check(
        work.generation < Number.MAX_SAFE_INTEGER && work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
        'fresh pickup lifetime counter differs',
      )
      work.generation++
      work.pump = Object.freeze({
        ...work.pump,
        generation: work.generation,
        activeCount: 1,
        queuedType2: 1,
        scheduled: _self._p_count(work.pump.scheduled),
        cancellationGeneration: null,
      })
      work.after = state
      host.goalAdded({ state, frame: state.frames[0]!, depth: 0 })
      const cell = _self._p_pickupAllocatedCell(work)
      const event = scheduler.schedule(cell.key, due)
      integer(event, 1, Number.MAX_SAFE_INTEGER)
      //436ED0 is VOID: event registration above owns success.436D50(flags0)
      //adds only slot4000/path0; it is not another scheduling acknowledgement.
      work.after = validateOriginalQueuedRunState({ ...work.after, flags: (work.after.flags | 0x4000) >>> 0 })
      return 1
    },
    true,
  )
}

export function _m__p_pickupAllocatedCell(_self: AuthorityOriginalNpcRunQueue, work: Work): OriginalAnimationCellView {
  check(
    _self._p_busy &&
      _self._p_pending === work &&
      work.phase === 'preparing' &&
      work.operation === 'request' &&
      work.scheduler &&
      work.after.active &&
      work.after.frames[0]?.goal === 15 &&
      work.afterTarget,
    'actual prepared pickup allocation required',
  )
  const cell = work.cell
  check(cell, 'real pickup allocation missing')
  return cell
}

export function _m__p_pickupRouteClose(_self: AuthorityOriginalNpcRunQueue, binding: PickupRouteReadBinding): void {
  const errors: unknown[] = []
  try {
    assertAuthorityRawPlanningData(binding.raw)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  try {
    _self._p_targetData(binding.target)
  } catch (error) {
    pickupErrorAppend(errors, error)
  }
  // Passive private candidate DATA proof: no host supplier/draft operation
  // or instruction charge. Changes to candidateOff, bound attachment-ID membership or pending travel/registration refuse
  // this bounded callback; GF/custom data remain outside this reservation.
  if (binding.planning)
    try {
      const engine = pickupLive(binding.engine),
        draft = pickupLive(binding.draft)
      check(engine && draft, 'pickup Route script candidate owner expired')
      sharedApply(pickupRoutePlanningAssert, engine, [binding.planning, draft])
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
  if (errors.length === 1) throw errors[0]
  if (errors.length)
    throw pickupErrors(errors, 'pickup Route independent operand, allocation and script candidate closes failed')
}

export function _m__p_pickupRouteObserve<T>(_self: AuthorityOriginalNpcRunQueue, binding: PickupRouteReadBinding, body: () => T): T {
  _self._p_pickupRouteClose(binding)
  let value: T | undefined,
    failed = false,
    fault: unknown
  try {
    value = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    _self._p_pickupRouteClose(binding)
  } catch (error) {
    if (failed) throw pickupErrors([fault, error], 'pickup Route supplier and independent closes failed')
    throw error
  }
  if (failed) throw fault
  return value as T
}

export function _m__p_pickupRouteBinding(_self: AuthorityOriginalNpcRunQueue, 
  permit: AuthorityOriginalNpcPickupRouteRead,
  route: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
): Readonly<{ binding: PickupRouteReadBinding; work: Work }> {
  const b = sharedApply(pickupPinGet, pickupRouteReads, [permit]) as PickupRouteReadBinding | undefined,
    w = _self._p_pending,
    o = _self._p_scope(),
    c = b?.context
  check(
    b &&
      pickupLive(b.owner) === _self &&
      b === _self._p_pickupRouteRead &&
      b.executing &&
      pickupLive(b.draft) === draft &&
      w &&
      w.token === b.work &&
      w.draft === draft &&
      w.phase === 'preparing' &&
      _self._p_busy &&
      !_self._p_checkpointRestore &&
      !_self._p_registration &&
      o.route === route &&
      w.afterTarget === b.target &&
      c &&
      c.state.actorId === o.actor.sourcePath &&
      c.state.frames[c.depth] === c.frame &&
      c.frame.goal === 8 &&
      c.state.currentState === (b.purpose === 'near' ? 0 : 4) &&
      c.state.frames[0]?.goal === 15 &&
      c.frame.objectTarget?.low === b.target.handle.low &&
      c.frame.objectTarget?.high === b.target.handle.high,
    'foreign, copied, revoked or wrong-callback pickup Route permit',
  )
  _self._p_pickupRouteClose(b)
  return { binding: b, work: w }
}

export function _m_readPickupRouteOperand(_self: AuthorityOriginalNpcRunQueue, 
  permit: AuthorityOriginalNpcPickupRouteRead,
  route: AuthorityOriginalNpcRouteWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupRouteOperand {
  const { binding: b, work } = _self._p_pickupRouteBinding(permit, route, draft),
    o = _self._p_scope(),
    target = b.target,
    observed = <T>(body: () => T) => _self._p_pickupRouteObserve(b, body),
    row = observed(() => sharedApply(pickupAllocationRow, o.references, [target.handle])),
    resolved = observed(() => sharedApply(pickupResolve, o.references, [target.handle]))
  check(row && resolved?.entity === pickupLive(target.entity), 'pickup Route target live handle expired')
  _self._p_lineage(row, target)
  const actor = observed(() => sharedApply(handleFor, o.references, [o.actor]))
  check(actor, 'pickup Route actual Source mover handle required')
  const from = observed(() => draft.stationaryObjectPose(o.actor.sourcePath)),
    at = observed(() => draft.stationaryObjectPose(target.lineage.sourcePath))
  check(from.mapId === o.map.id && at.mapId === o.map.id, 'pickup Route operand left its bound map')
  check(signed(b.context.frame.opaque7) === 0, 'pickup Route only captured native radius0 is enrolled')
  _self._p_pickupRouteClose(b)
  return pickupRouteFreeze({
    actor,
    target: target.handle,
    from: point({ low: from.location[1], high: from.location[0] }),
    location: point({ low: at.location[1], high: at.location[0] }),
    range: 0,
    baseFlags: b.baseFlags,
  })
}

export function _m__p_withPickupRoute<T>(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  c: OriginalRunContext,
  target: RetainedPickupTarget,
  purpose: 'near' | 'plan',
  body: (permit: AuthorityOriginalNpcPickupRouteRead) => T,
): T {
  check(
    !_self._p_pickupRouteRead && _self._p_pending === work && work.afterTarget === target,
    'pickup Route callback is nonreentrant',
  )
  const o = _self._p_scope(),
    raw = createAuthorityRawPlanningData(),
    field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
    entity = _self._p_targetData(target),
    permit = pickupRouteFreeze({}) as AuthorityOriginalNpcPickupRouteRead,
    engine = o.scripts.engine
  let binding: PickupRouteReadBinding | undefined,
    value: T | undefined,
    failed = false,
    fault: unknown
  try {
    check(
      field(entity, 'manager') === o.manager && field(entity, 'map') === o.map,
      'pickup Route target belongs to another world',
    )
    const base = field(entity, 'base'),
      part = field(entity, 'item'),
      flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupRouteFlags)
    const scriptOff = field(entity, 'scriptOff')
    field(entity, 'terrainWading')
    readAuthorityRawPlanningPoint(raw, field(base, 'location'))
    // This same invocation recipe closes BOTH consumed LOCATION operands.
    // No physical callback runs inside an approach read; later motion has
    // its own genuine Queue/Motion participant and cannot reuse this proof.
    check(
      field(o.actor, 'manager') === o.manager && field(o.actor, 'map') === o.map,
      'pickup Route mover belongs to another world',
    )
    const moverBase = field(o.actor, 'base')
    readAuthorityRawPlanningPoint(raw, field(moverBase, 'location'))
    field(o.actor, 'scriptOff')
    field(o.actor, 'terrainWading')
    check(field(o.scripts, 'engine') === engine, 'pickup Route requires its actual Script engine DATA binding')
    const parent = field(part, 'parent')
    field(part, 'invLocation')
    if ((flags & 0x1000) !== 0 || parent !== null) missing('44DD80 selector20 authentic held target LOCATION writer')
    if ((flags & 0x400) === 0) missing('425840 genuine temporary Base.NoBlock400 setter and restoration owner')
    binding = {
      owner: new WeakRef(_self),
      work: work.token,
      draft: new WeakRef(work.draft),
      context: c,
      purpose,
      target,
      raw,
      baseFlags: flags,
      permit,
      engine: new WeakRef(engine),
      planning: null,
      executing: true,
    }
    sharedApply(pickupPinSet, pickupRouteReads, [permit, binding])
    _self._p_pickupRouteRead = binding
    _self._p_pickupRouteBinding(permit, o.route, work.draft)
    // One genuine effective-Off read at admission, including earlier nested
    // Script writes. Repeated closes use the sanctioned passive proof below,
    // not a charged objectIsOff call or cached permission from a prior tick.
    binding.planning = sharedApply(pickupRoutePlanningCapture, engine, [work.draft]).proof
    _self._p_pickupRouteClose(binding)
    const off = _self._p_pickupRouteObserve(binding, () => work.draft.objectIsOff(target.lineage.sourcePath))
    if ((flags & 3) !== 0 || scriptOff === true || off !== false)
      missing('pickup Route visible loose NoBlock target: Off/Destroyed domain is not enrolled')
    value = _self._p_pickupRouteObserve(binding, () => body(permit))
  } catch (error) {
    failed = true
    fault = error
  } finally {
    // No proof/review remains live after the callback, including an initial
    // refusal or thrown undefined. Attempt each private cleanup independently.
    const errors: unknown[] = []
    if (binding) {
      binding.executing = false
      if (_self._p_pickupRouteRead === binding) _self._p_pickupRouteRead = null
      try {
        sharedApply(pickupPinDelete, pickupRouteReads, [permit])
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      if (binding.planning)
        try {
          sharedApply(pickupRoutePlanningRelease, engine, [binding.planning])
        } catch (error) {
          pickupErrorAppend(errors, error)
        }
      binding.planning = null
    }
    try {
      disposeAuthorityRawPlanningData(raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length) {
      if (failed) {
        const all: unknown[] = []
        pickupErrorAppend(all, fault)
        for (let index = 0; index < errors.length; index++) pickupErrorAppend(all, errors[index])
        throw pickupErrors(all, 'pickup Route body and independent private cleanup failed')
      }
      if (errors.length === 1) throw errors[0]
      throw pickupErrors(errors, 'pickup Route independent private cleanup failed')
    }
  }
  if (failed) throw fault
  return value as T
}

export function _m__p_planPickupRoute(_self: AuthorityOriginalNpcRunQueue, work: Work, c: OriginalRunContext, permit: AuthorityOriginalNpcPickupRouteRead): 0 | 1 {
  const o = _self._p_scope(),
    observed = <T>(body: () => T) => _self.reviewPickupRouteSupplier(permit, o.route, work.draft, body),
    v = _self.readPickupRouteOperand(permit, o.route, work.draft)
  check(observed(() => _self._p_policy(work)).mode === 0, '427990 only owned ordinary native mode0 is enrolled')
  c.state.path.ownerDepth = c.depth
  if ((v.baseFlags & 3) !== 0) return 0
  const maximum = observed(() => _self._p_routeLimit(c, v.from, v.location))
  c.frame.target = point(v.location)
  // Actual loose Item types5..14 and literal radius0 avoid427990's special
  // temporary Off2/decrement and range retry branches. Initial is exactly0,
  // including when the constructor set slot4000.
  const flags = observed(() => _self._p_pathFlags(work, 0, 1))
  let count = 0
  if (flags !== null) {
    const result = observed(() => _self._p_findRoute(work, v.from, v.location, flags, maximum))
    count = integer(result.count, 0, 8)
    check(
      Array.isArray(result.writtenDirections) && result.writtenDirections.length <= c.state.path.capacity,
      '427990 output exceeds actual native buffer',
    )
    for (let index = 0; index < result.writtenDirections.length; index++)
      c.state.path.directions[index] = integer(result.writtenDirections[index], 0, 7)
  }
  c.state.path.count = count
  c.state.path.from = point(v.from)
  c.state.path.target = point(v.location)
  if (count > 0) {
    c.state.path.index = 0
    c.state.path.flags = (c.state.path.flags & 0xfffffffc) >>> 0
    return 1
  }
  // Exact40DA20 is type14f==15. This genuine Source producer is16, so
  //4B7C90's existing owned inactive-accounting return is reached on failure.
  const facts = observed(() => routeRunFacts(o.route, work.draft))
  check(facts.type === 16, '427990 failed path requires genuine Source NPC16')
  observed(() => _self._p_account(work, 'stop', 0))
  return 0
}

export function _m_bindPickupEquipment(_self: AuthorityOriginalNpcRunQueue, owner: AuthorityOriginalNpcEquipment, expected: AuthorityOriginalNpcEquipmentExpected): void {
  check(
    !_self._p_pickupEquipment &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_registration &&
      !_self._p_checkpointRestore &&
      _self._p_state &&
      _self._p_sharedGrant,
    'fresh quiescent actual pickup Equipment binding required',
  )
  const actual = _self._p_equipmentOwner(owner, expected)
  _self._p_pickupEquipment = { owner: new EquipmentWeakRef(owner), expected: actual }
}

export function _m__p_pickupEffectBinding(_self: AuthorityOriginalNpcRunQueue, 
  permit: AuthorityOriginalNpcPickupEffect,
  owner: AuthorityOriginalNpcEquipment,
  draft: ScriptTransactionDraft,
): PickupEffectBinding {
  const b = sharedApply(pickupPinGet, pickupEffects, [permit]) as PickupEffectBinding | undefined,
    w = _self._p_pending,
    enrollment = _self._p_pickupEquipment
  check(
    b &&
      b.executing &&
      _self._p_pickupEffectRead === b &&
      pickupLive(b.owner) === _self &&
      enrollment &&
      pickupLive(enrollment.owner) === owner &&
      pickupLive(b.equipment) === owner &&
      w &&
      w.token === b.work &&
      w.draft === draft &&
      pickupLive(b.draft) === draft &&
      w.phase === 'preparing' &&
      w.operation === 'step' &&
      _self._p_busy &&
      w.pickupEffect === b.record &&
      w.afterTarget === b.target,
    'foreign, copied, expired or different-invocation pickup effect',
  )
  check(
    b.context.state.actorId === _self._p_scope().actor.sourcePath &&
      b.context.state.active &&
      (b.context.state.flags & 3) === 1 &&
      b.context.state.frames[0]?.goal === 15 &&
      b.context.frame.goal === 16 &&
      b.context.depth > 0 &&
      b.context.state.frames[b.context.depth] === b.context.frame &&
      b.context.state.currentState === 0 &&
      b.context.state.process?.origin === 'event' &&
      b.context.state.process.phase === 'callback',
    'actual event-owned goal16:0 effect required',
  )
  return b
}

export function _m__p_closePickupEffect(_self: AuthorityOriginalNpcRunQueue, b: PickupEffectBinding): void {
  const failures: unknown[] = []
  try {
    assertAuthorityRawPlanningData(b.raw)
  } catch (error) {
    pickupErrorAppend(failures, error)
  }
  try {
    _self._p_targetData(b.target)
  } catch (error) {
    pickupErrorAppend(failures, error)
  }
  try {
    const engine = pickupLive(b.engine),
      draft = pickupLive(b.draft)
    check(engine && draft && b.planning, 'pickup effect no-hooks planning scope expired')
    sharedApply(pickupRoutePlanningAssert, engine, [b.planning, draft])
  } catch (error) {
    pickupErrorAppend(failures, error)
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length) throw pickupErrors(failures, 'pickup effect independent raw and target closes failed')
}

export function _m__p_observePickupEffect<T>(_self: AuthorityOriginalNpcRunQueue, b: PickupEffectBinding, body: () => T): T {
  _self._p_closePickupEffect(b)
  let result: T | undefined,
    failed = false,
    fault: unknown
  try {
    result = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    _self._p_closePickupEffect(b)
  } catch (error) {
    if (failed) throw pickupErrors([fault, error], 'pickup effect provider and independent closes failed')
    throw error
  }
  if (failed) throw fault
  return result as T
}

export function _m_readPickupEffectOperand(_self: AuthorityOriginalNpcRunQueue, 
  owner: AuthorityOriginalNpcEquipment,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectOperand {
  const b = _self._p_pickupEffectBinding(permit, owner, draft),
    o = _self._p_scope()
  _self._p_closePickupEffect(b)
  const item = _self._p_targetData(b.target),
    registry = pickupLive(b.target.registry)
  check(registry, 'pickup effect committed registry expired')
  return pickupRegistryFreeze({
    actor: o.actor,
    item,
    actorId: o.actor.sourcePath,
    itemId: b.target.lineage.sourcePath,
    registry,
  })
}

export function _m_notifyPickupInsertion(_self: AuthorityOriginalNpcRunQueue, 
  owner: AuthorityOriginalNpcEquipment,
  expected: AuthorityOriginalNpcEquipmentExpected,
  permit: AuthorityOriginalNpcPickupEffect,
  completion: AuthorityOriginalNpcEquipmentPickupCompletion,
  draft: ScriptTransactionDraft,
): void {
  const b = _self._p_pickupEffectBinding(permit, owner, draft),
    enrollment = _self._p_pickupEquipment!,
    record = b.record
  check(
    expected.root === enrollment.expected.root &&
      expected.actor === enrollment.expected.actor &&
      expected.metadata === enrollment.expected.metadata &&
      !record.notified,
    'pickup completion owner changed or repeated',
  )
  const actual = _self._p_observePickupEffect(b, () =>
      equipmentPickupCompletion(owner, expected, _self, permit, completion, draft),
    ),
    item = _self._p_targetData(b.target)
  check(
    actual.actor === _self._p_scope().actor && actual.item === item,
    'pickup completion lost the exact current actor/item',
  )
  const location = integer(actual.location, 0, 0x7fffffff)
  // This is OriginalQueuedRun's actual callback copy, not the older Work
  // boundary that its returned state will replace after the leaf returns.
  b.context.state.flags = (b.context.state.flags | 0x80) >>> 0
  record.notified = true
  record.location = location
  _self._p_closePickupEffect(b)
}

export function _m__p_pickupEffect(_self: AuthorityOriginalNpcRunQueue, work: Work, c: OriginalRunContext, target: RetainedPickupTarget): 0 | 1 {
  check(
    !_self._p_pickupEffectRead &&
      !work.pickupEffect &&
      work.operation === 'step' &&
      work.scheduler &&
      c.frame.goal === 16 &&
      c.state.currentState === 0 &&
      c.state.process?.origin === 'event' &&
      c.state.process.phase === 'callback',
    'actual single goal16:0 event callback required',
  )
  const o = _self._p_scope(),
    raw = createAuthorityRawPlanningData()
  let binding: PickupEffectBinding | null = null,
    failed = false,
    fault: unknown
  try {
    const item = _self._p_targetData(target),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, object, key),
      actorBase = field(o.actor, 'base'),
      base = field(item, 'base'),
      part = field(item, 'item')
    field(o.actor, 'manager')
    field(o.actor, 'map')
    field(o.actor, 'id')
    field(o.actor, 'sourcePath')
    readAuthorityRawPlanningPoint(raw, field(actorBase, 'location'))
    const flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), pickupRouteFlags)
    field(item, 'scriptOff')
    field(part, 'parent')
    field(part, 'invLocation')
    readAuthorityRawPlanningPoint(raw, field(base, 'location'))
    const enrollment = _self._p_pickupEquipment,
      owner = enrollment && pickupLive(enrollment.owner)
    check(enrollment && owner, 'actual Source Equipment pickup owner is not enrolled')
    const engine = o.scripts.engine
    check(field(o.scripts, 'engine') === engine, 'actual pickup effect Script engine DATA required')
    const permit = pickupRegistryFreeze({}) as AuthorityOriginalNpcPickupEffect,
      record: PickupEffectRecord = {
        owner: new EquipmentWeakRef(owner),
        item: new WeakRef(item),
        itemId: target.lineage.sourcePath,
        actorId: o.actor.sourcePath,
        registry: new WeakRef(pickupLive(target.registry)!),
        beforeFlags: c.state.flags,
        nativeReturn: null,
        notified: false,
        location: null,
      },
      b: PickupEffectBinding = {
        owner: new WeakRef(_self),
        equipment: new EquipmentWeakRef(owner),
        work: work.token,
        draft: new WeakRef(work.draft),
        context: c,
        target,
        record,
        raw,
        permit,
        engine: new WeakRef(engine),
        planning: null,
        executing: true,
      }
    work.pickupEffect = record
    binding = b
    _self._p_pickupEffectRead = b
    sharedApply(pickupPinSet, pickupEffects, [permit, b])
    // This first effect role is explicitly NO-HOOKS. Its exact Off/bound-ID/
    // pending travel/registration stamp may stay fixed, while native decay
    // timers and Social CheckWield legitimately change outside that stamp.
    // Root's actual hook dispatcher separately refuses every reached hook.
    b.planning = sharedApply(pickupRoutePlanningCapture, engine, [work.draft]).proof
    _self._p_closePickupEffect(b)
    const off = _self._p_observePickupEffect(b, () => work.draft.objectIsOff(target.lineage.sourcePath))
    check(typeof off === 'boolean', 'genuine effective pickup Off boolean required')
    // Original field13 includes the authoritative current Script overlay.
    // Candidate Off has precedence over a stored/earlier overlay, including
    // false clearing an original stored Off bit. Nothing reaches counter,
    // cost or transfer on this exact42A9B0 early return.
    const effectiveFlags = ((flags & ~2) | (off ? 2 : 0)) >>> 0
    if ((effectiveFlags & 3) !== 0) {
      work.pickupEffect = null
      return 0
    }
    const returned = _self._p_observePickupEffect(b, () =>
      equipmentPickupExecute(owner, enrollment.expected, _self, permit, work.draft),
    )
    check(returned === 0 || returned === 1, 'actual native pickup effect return required')
    record.nativeReturn = returned
    check(
      record.notified === (returned === 1) &&
        c.state.flags === (record.beforeFlags | (record.notified ? 0x80 : 0)) >>> 0,
      'native pickup result/completion/actual callback flags differ',
    )
    return returned
  } catch (error) {
    failed = true
    fault = error
    throw error
  } finally {
    const errors: unknown[] = []
    if (binding) {
      binding.executing = false
      if (_self._p_pickupEffectRead === binding) _self._p_pickupEffectRead = null
      try {
        sharedApply(pickupPinDelete, pickupEffects, [binding.permit])
      } catch (error) {
        pickupErrorAppend(errors, error)
      }
      if (binding.planning)
        try {
          const engine = pickupLive(binding.engine)
          check(engine, 'pickup effect Script owner expired at release')
          sharedApply(pickupRoutePlanningRelease, engine, [binding.planning])
        } catch (error) {
          pickupErrorAppend(errors, error)
        }
      binding.planning = null
    }
    try {
      disposeAuthorityRawPlanningData(raw)
    } catch (error) {
      pickupErrorAppend(errors, error)
    }
    if (errors.length) {
      if (failed) {
        const all: unknown[] = []
        pickupErrorAppend(all, fault)
        for (let index = 0; index < errors.length; index++) pickupErrorAppend(all, errors[index])
        throw pickupErrors(all, 'pickup effect body and independent private cleanup failed')
      }
      if (errors.length === 1) throw errors[0]
      throw pickupErrors(errors, 'pickup effect independent private cleanup failed')
    }
  }
}

export function _m__p_reviewPickupEffect(_self: AuthorityOriginalNpcRunQueue, work: Work): void {
  const e = work.pickupEffect
  if (!e) return
  const owner = _self._p_pickupEquipment,
    item = work.afterTarget && _self._p_targetData(work.afterTarget),
    registry = work.afterTarget && pickupLive(work.afterTarget.registry)
  check(
    !_self._p_pickupEffectRead &&
      work.operation === 'step' &&
      work.scheduler &&
      owner &&
      pickupLive(owner.owner) === pickupLive(e.owner) &&
      pickupLive(e.item) === item &&
      pickupLive(e.registry) === registry &&
      registry === _self._p_scope().manager.entities &&
      e.actorId === _self._p_scope().actor.sourcePath &&
      e.itemId === work.afterTarget?.lineage.sourcePath,
    'sealed pickup effect retained owner/target/registry differs',
  )
  check(
    (e.nativeReturn === 0 || e.nativeReturn === 1) &&
      e.notified === (e.nativeReturn === 1) &&
      (e.notified ? e.location !== null : e.location === null) &&
      work.after.flags === (e.beforeFlags | (e.notified ? 0x80 : 0)) >>> 0 &&
      work.after.frames.at(-1)?.goal === 16 &&
      work.after.currentState === 0 &&
      work.after.process?.phase === 'control',
    'pickup effect result lost its exact callback/control boundary',
  )
}

export function _m_readPickupEffect(_self: AuthorityOriginalNpcRunQueue, 
  prepared: PreparedAuthorityOriginalNpcRunQueue,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcPickupEffectFinalized {
  const w = _self._p_pending
  check(
    w &&
      w.draft === draft &&
      w.phase === 'sealed' &&
      w.operation === 'step' &&
      w.pickupEffect !== null &&
      w.pickupEffectReceipt === prepared,
    'actual sealed pickup effect receipt required',
  )
  _self._p_reviewPickupEffect(w)
  const e = w.pickupEffect!,
    item = _self._p_targetData(w.afterTarget!),
    registry = pickupLive(e.registry)
  check(registry, 'sealed pickup registry expired')
  return pickupRegistryFreeze({
    actor: _self._p_scope().actor,
    item,
    actorId: e.actorId,
    itemId: e.itemId,
    registry,
    nativeReturn: e.nativeReturn!,
    notified: e.notified,
    location: e.location,
  })
}

export function _m__p_pickupHost(_self: AuthorityOriginalNpcRunQueue, work: Work): NonNullable<OriginalQueuedRunHost['pickup']> {
  const o = _self._p_scope(),
    current = (c: OriginalRunContext, review = true): RetainedPickupTarget => {
      const target = work.afterTarget
      check(
        target &&
          _self._p_pending === work &&
          work.phase === 'preparing' &&
          _self._p_busy &&
          c.state.actorId === o.actor.sourcePath &&
          c.state.frames[c.depth] === c.frame &&
          c.state.frames[0]?.goal === 15 &&
          c.frame.objectTarget?.low === target.handle.low &&
          c.frame.objectTarget?.high === target.handle.high,
        'pickup callback requires its actual retained common frame',
      )
      if (review) _self._p_reviewRetainedTarget(target)
      return target
    }
  return {
    resolveArguments: (c, row) => {
      const target = current(c),
        argument = (selector: number): import('../OriginalQueuedRun').OriginalRunPickupArgument => {
          if (selector < 0) return Object.freeze({ kind: 'unused' })
          if (selector === 0) {
            const handle = _self._p_observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor]))
            check(handle, 'actual Source Queue subject required')
            return Object.freeze({ kind: 'object', value: handle })
          }
          if (selector === 1) return Object.freeze({ kind: 'object', value: target.handle })
          if (selector === 33) return Object.freeze({ kind: 'location', value: Object.freeze({ low: 0, high: 0 }) })
          if (selector === 32) {
            const view = _self._p_observeRetainedTarget(target, () =>
              sharedApply(pickupItemView, o.ownership, [target.lineage.sourcePath, work.draft]),
            )
            check(
              view && view.entity === pickupLive(target.entity) && !view.destroyed,
              'current initial Source Item required',
            )
            if (view.parent !== null) missing('44DD80 selector20 authentic held target LOCATION writer')
            const pose = work.draft.stationaryObjectPose(target.lineage.sourcePath)
            check(pose.mapId === o.map.id, 'pickup target left bound map')
            return Object.freeze({
              kind: 'location',
              value: point({ low: pose.location[1], high: pose.location[0] }),
            })
          }
          return missing('44DD80 reached selector' + selector.toString(16))
        }
      return Object.freeze({ first: argument(row.firstSelector), second: argument(row.secondSelector) })
    },
    targetLocation: (c, handle) => {
      const target = current(c)
      check(handle.low === target.handle.low && handle.high === target.handle.high, 'foreign4254C0 target')
      const pose = work.draft.stationaryObjectPose(target.lineage.sourcePath)
      check(pose.mapId === o.map.id, 'pickup target left bound map')
      return point({ low: pose.location[1], high: pose.location[0] })
    },
    nearObject: c => {
      const target = current(c, false)
      return _self._p_withPickupRoute(work, c, target, 'near', permit => routePickupNear(o.route, permit, work.draft))
    },
    planObjectRoute: c => {
      const target = current(c, false)
      return _self._p_withPickupRoute(work, c, target, 'plan', permit => _self._p_planPickupRoute(work, c, permit))
    },
    pickupEffect: c => _self._p_pickupEffect(work, c, current(c)),
    pickupFinalize: c => {
      current(c)
      check(c.frame.goal === 16 && c.state.currentState === 1, 'actual16:1 finalStanding callback required')
      return _self._p_physical(work, c, '0042BD40')
    },
    isControlledSlotActor: c => {
      const target = current(c),
        actor = _self._p_observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.actor])),
        controlled = _self._p_observeRetainedTarget(target, () => sharedApply(handleFor, o.references, [o.player]))
      check(actor && controlled, 'actual controlled handle predicate required')
      return Number(actor.low === controlled.low && actor.high === controlled.high)
    },
    debitPop4: c => {
      current(c)
      check(
        c.frame.goal === 61 && c.state.currentState === 9 && c.state.process?.phase === 'callback',
        'actual61:9 cost4 callback required',
      )
      return _self._p_account(work, 'debit', 4)
    },
  }
}

export function _m__p_pickupRequestWork(_self: AuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft): Work {
  const old = _self._p_drafts.get(draft)
  check(!old?.pickupRequest, 'one actual pickup constructor per genuine draft required')
  if (!old || old.operation === 'read') {
    const work = _self._p_work(draft, 'priority-interrupt')
    work.pickupRequest = true
    return work
  }
  _self._p_live(draft)
  check(
    _self._p_busy &&
      _self._p_pending === old &&
      old.phase === 'preparing' &&
      (old.operation === 'equipment-flags' || old.operation === 'request'),
    'pickup continuation requires genuine same-draft maintenance or request Work',
  )
  check(
    _self._p_sharedGrant &&
      !old.after.process &&
      !old.cleanup &&
      !old.cleanupComplete &&
      sharedApply(planningSetSize, old.steps, []) === 0 &&
      !old.pickupEffect,
    'pickup continuation cannot adopt a physical callback or earlier cleanup',
  )
  if (old.equipment) _self._p_reviewEquipment(old)
  if (old.operation === 'equipment-flags') {
    check(
      old.after === old.equipment!.notified && !old.scheduler && old.budget === old.beforeBudget,
      'passive equipment prefix changed before pickup',
    )
    const o = _self._p_scope(),
      scheduler = readAuthorityOriginalNpcRunSchedulerWork(o.world, _self, o, draft, _self._p_sharedGrant)
    check(scheduler, 'bound Queue requires actual common pickup draft adapter')
    old.scheduler = scheduler
    old.budget = { ...old.beforeBudget }
  } else check(old.scheduler, 'earlier genuine request lost its common draft adapter')
  old.operation = 'priority-interrupt'
  old.pickupRequest = true
  return old
}

export function _m__p_work(_self: AuthorityOriginalNpcRunQueue, draft: ScriptTransactionDraft, operation: Work['operation']): Work {
  _self._p_live(draft)
  const old = _self._p_drafts.get(draft)
  if (old) {
    check(_self._p_pending === old && old.phase === 'preparing', 'another native queue transaction is outstanding')
    if (operation === 'read') return old
    const equipmentRequest = old.operation === 'equipment-flags' && operation === 'request',
      afterCleanup =
        old.operation === 'priority-interrupt' &&
        operation === 'request' &&
        !old.after.active &&
        !old.after.process &&
        old.cell === null &&
        (!old.cleanup || old.cleanupComplete)
    check(
      old.operation === 'read' ||
        equipmentRequest ||
        afterCleanup ||
        (operation === 'request' && old.operation === 'request') ||
        (operation === 'equipment-flags' && old.operation === 'equipment-flags') ||
        (operation === 'inventory-flags' && old.operation === 'inventory-flags'),
      'one native boundary per draft; only repeated request retargets or completed synchronous cleanup may compose',
    )
    if (old.operation === 'read' || equipmentRequest || afterCleanup) {
      // A8570's live-slot notification precedes ACDB0's first real request.
      // Preserve that exact metadata prefix; step/interrupt remain refused.
      if (equipmentRequest) {
        _self._p_reviewEquipment(old)
        check(old.after === old.equipment!.notified, 'equipment notification prefix changed before request')
      }
      const o = _self._p_scope(),
        passive = operation === 'equipment-flags' || operation === 'inventory-flags',
        scheduler =
          !passive && _self._p_sharedGrant
            ? readAuthorityOriginalNpcRunSchedulerWork(o.world, _self, o, draft, _self._p_sharedGrant)
            : null
      check(passive || !_self._p_sharedGrant || scheduler, 'bound Queue requires actual common draft adapter')
      old.scheduler = scheduler
      old.budget = passive ? old.beforeBudget : { ...old.beforeBudget }
      old.operation = operation
    }
    return old
  }
  check(!_self._p_pending, 'another native queue transaction is outstanding')
  const before = _self._p_state!,
    token = Object.freeze({}),
    o = _self._p_scope(),
    passive = operation === 'read' || operation === 'equipment-flags' || operation === 'inventory-flags',
    scheduler =
      !passive && _self._p_sharedGrant
        ? readAuthorityOriginalNpcRunSchedulerWork(o.world, _self, o, draft, _self._p_sharedGrant)
        : null
  check(passive || !_self._p_sharedGrant || scheduler, 'bound Queue requires actual common draft adapter')
  const work: Work = {
    token,
    draft,
    before,
    after: before,
    beforeBudget: _self._p_budget,
    budget: passive ? _self._p_budget : { ..._self._p_budget },
    beforePartial: _self._p_partial,
    partial: _self._p_partial,
    beforeGeneration: _self._p_slotGeneration,
    generation: _self._p_slotGeneration,
    beforePump: _self._p_pump,
    pump: _self._p_pump,
    scheduler,
    beforeCell: _self._p_sharedCell,
    cell: _self._p_sharedCell,
    pickupTargets: new Set(),
    beforeTarget: _self._p_retainedTarget,
    afterTarget: _self._p_retainedTarget,
    steps: new Set(),
    phase: 'preparing',
    receiptApplied: false,
    started: false,
    operation,
    pickupRequest: false,
    result: undefined,
    equipment: null,
    equipmentReceipt: null,
    inventory: null,
    inventoryReceipt: null,
    controlReceipt: null,
    pickupEffect: null,
    pickupEffectReceipt: null,
    cleanup: null,
    cleanupComplete: false,
  }
  _self._p_pending = work
  _self._p_drafts.set(draft, work)
  try {
    draft.enlist(AuthorityOriginalNpcRunQueue._p_receipt(new WeakRef(_self), token, false))
  } catch (error) {
    _self._p_release(work)
    throw error
  }
  return work
}

export function _m__p_operation<T>(_self: AuthorityOriginalNpcRunQueue, 
  draft: ScriptTransactionDraft,
  operation: Exclude<Work['operation'], 'read' | 'equipment-flags' | 'inventory-flags'>,
  action: (work: Work) => T,
  pickupRequest = false,
): T {
  check(!_self._p_busy, 'native Queue operation is nonreentrant')
  _self._p_live(draft)
  _self._p_busy = true
  try {
    return draft.guard(() => {
      check(
        !pickupRequest || operation === 'priority-interrupt',
        'actual pickup continuation requires its priority3 constructor entry',
      )
      const work = pickupRequest ? _self._p_pickupRequestWork(draft) : _self._p_work(draft, operation),
        before = {
          after: work.after,
          pump: work.pump,
          generation: work.generation,
          budget: { ...work.budget },
          partial: work.partial,
          result: work.result,
          cell: work.cell,
          target: work.afterTarget,
          effect: work.pickupEffect,
        },
        budgetCheckpoint = work.scheduler?.checkpointSearchBudget()
      try {
        const result = sync(action(work))
        _self._p_stageScratch(work)
        _self._p_world(draft, 'live')
        check(_self._p_pending === work && work.phase === 'preparing', 'queue candidate changed during callback')
        _self._p_reviewPump(work.after, work.pump, work.generation)
        if (budgetCheckpoint) work.scheduler!.releaseSearchBudgetCheckpoint(budgetCheckpoint)
        work.result = result
        return result
      } catch (error) {
        // A reached callback may throw AFTER dequeue/counter preparation. Restore
        // the private candidate prefix before Engine discards actual enlisted
        // participants; never replace the original fault with a false pump proof.
        work.after = before.after
        work.pump = before.pump
        work.generation = before.generation
        work.budget = before.budget
        work.partial = before.partial
        work.result = before.result
        work.cell = before.cell
        if (work.afterTarget !== before.target && work.afterTarget !== work.beforeTarget)
          _self._p_disposeRetainedTarget(work.afterTarget)
        work.afterTarget = before.target
        work.pickupEffect = before.effect
        if (budgetCheckpoint) work.scheduler!.rewindSearchBudget(budgetCheckpoint)
        throw error
      }
    })
  } finally {
    _self._p_callback = null
    _self._p_busy = false
  }
}

export function _m__p_request(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  target: OriginalRunNativePoint,
  opaque7: number,
  animationMs: number,
  kind: 'run' | 'move-near' = 'run',
): boolean {
  const accepted = work.scheduler
    ? work.scheduler.clock.clockNative
    : integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
  if (work.scheduler && work.after.active) {
    check(work.cell, 'active Run lost common allocation')
    const c = work.scheduler.cell(work.cell.key)
    check(
      c.slot === work.cell.slot &&
        c.generation === work.cell.generation &&
        c.allocationSerial === work.cell.allocationSerial &&
        c.lane === 'run' &&
        c.subject === work.after.actorId,
      'retarget common allocation differs',
    )
  }
  const result = (kind === 'move-near' ? requestOriginalQueuedMoveNear : requestOriginalQueuedRun)(
    work.after,
    point(target),
    signed(opaque7),
    accepted,
    _self._p_host(work, kind),
  )
  if (result.accepted && !work.after.active) {
    check(work.generation < Number.MAX_SAFE_INTEGER, 'native slot generation exhausted')
    work.generation++
    check(
      work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
      'fresh Queue request still owns a prior event/slot',
    )
    work.pump = Object.freeze({
      ...work.pump,
      generation: work.generation,
      activeCount: 1,
      queuedType2: 1,
      scheduled: _self._p_count(work.pump.scheduled),
      cancellationGeneration: null,
    })
    if (work.scheduler) {
      check(work.cell, 'common Run allocation missing')
      work.scheduler.schedule(work.cell.key, result.state.dueAnimationMs)
    }
  }
  work.after = result.state
  return result.accepted
}

export function _m_interrupt(_self: AuthorityOriginalNpcRunQueue, animationMs: number, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, 'interrupt', work => {
    const scheduler = work.scheduler,
      accepted = scheduler ? scheduler.clock.clockNative : integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
    if (scheduler && work.after.active) {
      const cell = work.cell
      check(cell, 'active Run lost common allocation')
      const actual = scheduler.cell(cell.key)
      check(
        actual.key === cell.key &&
          actual.slot === cell.slot &&
          actual.generation === cell.generation &&
          actual.allocationSerial === cell.allocationSerial &&
          actual.lane === 'run' &&
          actual.subject === work.after.actorId,
        'Run interrupt allocation generation differs',
      )
      const selected = scheduler.selected()
      if (selected?.key === cell.key) {
        check(
          selected.continuation &&
            selected.lane === 'run' &&
            selected.subject === work.after.actorId &&
            selected.dueNative === (work.after.process?.eventMs ?? work.after.dueAnimationMs),
          'actual Run interrupt in-flight event required',
        )
        // Current native work observes termination at its existing boundary.
        // Retain the selected event, process clock/budget and local dequeue count.
        _self._p_input(work)
        _self._p_policy(work)
        work.after = Object.freeze({ ...work.after, flags: (work.after.flags | 2) >>> 0 })
        return
      }
    }
    const before = work.after.process
    work.after = interruptOriginalQueuedRun(work.after, accepted, _self._p_host(work))
    if (scheduler && before?.origin !== 'external' && work.after.process?.origin === 'external')
      scheduler.reserveExternalCleanup()
  })
}

export function _m__p_interruptUnselected(_self: AuthorityOriginalNpcRunQueue, work: Work, priority: number): 0 | 1 {
  const scheduler = work.scheduler
  check(scheduler, 'actual common interruption draft required')
  scheduler.assertAgendaInterruptBoundary()
  _self._p_input(work)
  _self._p_policy(work)
  if (!work.after.active) {
    check(!work.after.process && work.cell === null, 'inactive interruption retained a common payload')
    return 0
  }
  check(
    !work.after.process && work.cell && work.after.frames.length > 0,
    'synchronous interruption needs an unselected quiescent payload',
  )
  const cell = work.cell,
    actual = scheduler.cell(cell.key)
  check(
    actual.key === cell.key &&
      actual.slot === cell.slot &&
      actual.generation === cell.generation &&
      actual.allocationSerial === cell.allocationSerial &&
      actual.lane === 'run' &&
      actual.subject === work.after.actorId,
    'synchronous interruption allocation generation differs',
  )
  // Exact current headers, not root233D0 priority or generic actor type.
  _self._p_ownedFrames(work.after, work.afterTarget)
  const current = work.after.frames.at(-1)!.goal,
    headerPriority = current === 15 || current === 16 ? 3 : 2
  if (priority < headerPriority) return 0
  check(!work.cleanup && work.steps.size === 0, 'one synchronous cleanup chain per genuine draft required')
  work.cleanup = Object.freeze({ token: Object.freeze({}), depth: work.after.frames.length })
  work.cleanupComplete = false
  work.after = interruptOriginalQueuedRun(work.after, scheduler.clock.clockNative, _self._p_host(work))
  // cancel, at most8 reverse frame rows (including empty rows), transition
  // to finish, and free. The bound is structural, never a raised game cap.
  for (let count = 0; work.after.process !== null; count++) {
    check(
      count < work.cleanup.depth + 3 &&
        work.after.process.origin === 'external' &&
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(work.after.process.phase),
      'synchronous interruption escaped native reverse cleanup',
    )
    _self._p_step(work, scheduler.clock.clockNative, 'current')
  }
  check(
    !work.after.active && work.pump.activeCount === 0 && work.pump.queuedType2 === 0,
    'synchronous native free did not finish',
  )
  _self._p_stageScratch(work)
  scheduler.release(cell.key)
  work.cell = null
  work.cleanupComplete = true
  scheduler.assertAgendaInterruptBoundary()
  return 1
}

export function _m__p_step(_self: AuthorityOriginalNpcRunQueue, 
  work: Work,
  animationMs: number,
  scheduleBase: 'current' | 'previous-event',
): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
  const accepted = integer(animationMs, 0, Number.MAX_SAFE_INTEGER)
  _self._p_reviewPump(work.after, work.pump, work.generation)
  if (work.after.active && !work.after.process && work.after.dueAnimationMs <= accepted) {
    check(work.pump.queuedType2 === 1, 'due Queue event was not retained')
    work.pump = Object.freeze({ ...work.pump, queuedType2: 0, consumed: _self._p_count(work.pump.consumed) })
  }
  const result = stepOriginalQueuedRun(work.after, accepted, scheduleBase, _self._p_host(work))
  work.after = result.state
  if (result.operation === 'schedule') {
    check(
      work.after.active && work.after.process === null && work.pump.activeCount === 1 && work.pump.queuedType2 === 0,
      'native schedule did not replace exactly one consumed event',
    )
    work.pump = Object.freeze({ ...work.pump, queuedType2: 1, scheduled: _self._p_count(work.pump.scheduled) })
    if (work.scheduler) {
      check(work.cell, 'common Run schedule lost allocation')
      work.scheduler.schedule(work.cell.key, work.after.dueAnimationMs)
    }
  }
  return Object.freeze({ status: result.status, operation: result.operation })
}

export function _m_stepShared(_self: AuthorityOriginalNpcRunQueue, 
  draft: ScriptTransactionDraft,
): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
  check(_self._p_sharedGrant, 'Queue common scheduler not bound')
  return _self._p_operation(draft, 'step', work => {
    const scheduler = work.scheduler,
      cell = work.cell
    check(scheduler, 'shared Run draft absent')
    if (!work.after.active && !work.after.process) {
      check(cell === null, 'inactive Run retained common allocation')
      return Object.freeze({ status: 'inactive' as const, operation: null })
    }
    check(cell, 'active Run lost common allocation')
    const actual = scheduler.cell(cell.key)
    check(
      actual.slot === cell.slot &&
        actual.generation === cell.generation &&
        actual.allocationSerial === cell.allocationSerial &&
        actual.lane === 'run' &&
        actual.subject === work.after.actorId,
      'Run allocation generation differs',
    )
    const selected = scheduler.selected(),
      process = work.after.process
    check(process?.origin !== 'external', 'external Run cleanup requires its dedicated unselected route')
    check(
      selected &&
        selected.continuation &&
        selected.key === cell.key &&
        selected.lane === 'run' &&
        selected.subject === work.after.actorId &&
        selected.dueNative === (process?.eventMs ?? work.after.dueAnimationMs),
      'actual Run in-flight event required',
    )
    const result = _self._p_step(
      work,
      process?.animationMs ?? scheduler.clock.clockNative,
      process?.scheduleBase ?? 'current',
    )
    if (work.after.process === null) {
      if (selected) scheduler.finishEvent(cell.key)
      if (!work.after.active) {
        _self._p_stageScratch(work)
        scheduler.release(cell.key)
        work.cell = null
      }
    }
    return result
  })
}

export function _m_stepSharedExternal(_self: AuthorityOriginalNpcRunQueue, 
  draft: ScriptTransactionDraft,
): Readonly<{ status: 'inactive' | 'not-due' | 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
  check(_self._p_sharedGrant, 'Queue common scheduler not bound')
  return _self._p_operation(draft, 'step', work => {
    const scheduler = work.scheduler,
      cell = work.cell,
      process = work.after.process
    check(
      scheduler && cell && work.after.active && process?.origin === 'external',
      'actual active external Run cleanup required',
    )
    const actual = scheduler.cell(cell.key)
    check(
      actual.key === cell.key &&
        actual.slot === cell.slot &&
        actual.generation === cell.generation &&
        actual.allocationSerial === cell.allocationSerial &&
        actual.lane === 'run' &&
        actual.subject === work.after.actorId,
      'external Run allocation generation differs',
    )
    check(scheduler.selected() === null, 'external Run cleanup cannot interleave an in-flight event')
    const result = _self._p_step(work, process.animationMs, process.scheduleBase)
    if (work.after.process === null) {
      check(!work.after.active, 'external Run cleanup ended without freeing its allocation')
      _self._p_stageScratch(work)
      scheduler.release(cell.key)
      scheduler.releaseExternalCleanup()
      work.cell = null
    }
    return result
  })
}

export function _m__p_reviewPump(_self: AuthorityOriginalNpcRunQueue, state: OriginalQueuedRunState, pump: AuthorityOriginalNpcRunPumpCell, generation: number): void {
  check(
    pump.generation === generation && pump.activeCount === Number(state.active),
    'Queue pump slot/generation differs from actual native state',
  )
  integer(pump.queuedType2, 0, 1)
  for (const n of [
    pump.scheduled,
    pump.consumed,
    pump.cancelled,
    pump.cancelCalls,
    pump.freed,
    pump.budgetInterrupts,
  ])
    integer(n, 0, Number.MAX_SAFE_INTEGER)
  check(
    pump.scheduled === pump.consumed + pump.cancelled + pump.queuedType2,
    'Queue type2 event conservation differs',
  )
  check(pump.freed <= generation && pump.activeCount === generation - pump.freed, 'Queue active/free counter differs')
  if (pump.cancellationGeneration !== null) integer(pump.cancellationGeneration, 1, generation)
  if (!state.process) check(pump.queuedType2 === pump.activeCount, 'idle native Queue event differs')
  else if (state.process.origin !== 'external' || state.process.phase !== 'cancel-events')
    check(pump.queuedType2 === 0, 'already executing native event is still queued')
}

export function _m__p_pumpCallback(_self: AuthorityOriginalNpcRunQueue, work: Work, phase: 'cancel-events' | 'finish'): NonNullable<OriginalQueuedRunState['process']> {
  check(
    _self._p_busy &&
      _self._p_pending === work &&
      work.phase === 'preparing' &&
      (work.operation === 'step' ||
        (work.operation === 'priority-interrupt' && work.cleanup && !work.cleanupComplete)),
    'pump callback requires actual active Queue step',
  )
  const p = work.after.process
  check(
    p &&
      p.phase === phase &&
      work.after.active &&
      work.pump.activeCount === 1 &&
      work.pump.generation === work.generation,
    'pump callback phase/slot differs',
  )
  _self._p_world(work.draft, 'live')
  return p
}

export function _m__p_cancelEvents(_self: AuthorityOriginalNpcRunQueue, work: Work, id: string): void {
  check(id === _self._p_scope().actor.sourcePath, 'foreign Queue cancellation')
  _self._p_pumpCallback(work, 'cancel-events')
  const p = work.pump
  check(p.cancellationGeneration !== work.generation, 'same Queue generation cancelled twice')
  if (work.scheduler) {
    check(work.cell, 'common Run cancellation lost allocation')
    check(work.scheduler.cancelEvents(work.cell.key) === p.queuedType2, 'Run/common queued cancellation differs')
  }
  work.pump = Object.freeze({
    ...p,
    queuedType2: 0,
    cancelled: p.cancelled + p.queuedType2,
    cancelCalls: _self._p_count(p.cancelCalls),
    cancellationGeneration: work.generation,
  })
}

export function _m__p_budgetInterrupt(_self: AuthorityOriginalNpcRunQueue, work: Work, c: OriginalRunContext): void {
  const p = work.after.process,
    q = c.state.process
  check(
    _self._p_busy &&
      _self._p_pending === work &&
      work.phase === 'preparing' &&
      work.operation === 'step' &&
      p &&
      p.phase === 'callback' &&
      p.callbacks === 100 &&
      q &&
      q.phase === 'callback' &&
      q.callbacks === 101 &&
      q.origin === 'budget',
    'budget interrupt requires the actual retained one-hundred-callback process',
  )
  check(
    c.state.actorId === _self._p_scope().actor.sourcePath &&
      c.state.active &&
      c.depth === c.state.frames.length - 1 &&
      c.state.frames[c.depth] === c.frame &&
      q.animationMs === p.animationMs &&
      q.eventMs === p.eventMs &&
      q.scheduleBase === p.scheduleBase &&
      work.pump.activeCount === 1 &&
      work.pump.queuedType2 === 0,
    'budget process/slot identity differs',
  )
  _self._p_world(work.draft, 'live')
  work.pump = Object.freeze({ ...work.pump, budgetInterrupts: _self._p_count(work.pump.budgetInterrupts) })
}

export function _m__p_policy(_self: AuthorityOriginalNpcRunQueue, work: Work): AuthorityOriginalNpcRunQueuePolicy {
  const o = _self._p_scope(),
    p = sync(readAuthorityOriginalNpcRunQueuePolicy(o.world, _self, o, work.draft))
  check(
    p.version === 1 &&
      (p.profile === 'selected-source-lukan-native-run-mode0-v1' ||
        p.profile === 'source-critter-native-run-mode0-v1') &&
      p.mode === 0 &&
      p.executionFlags === 0 &&
      p.rawCleanupMode === 0 &&
      p.rawInterruptMode === 0 &&
      p.actionAccounting === 'source-npc-inactive-action-accounting-v1' &&
      p.npcSearchCountLimit === 10 &&
      p.npcSearchElapsedLimit === 250,
    'explicit genuine ordinary native-global policy required',
  )
  if (p.defaultDelayMs !== null) integer(p.defaultDelayMs)
  return p
}

export function _m__p_captureAi(_self: AuthorityOriginalNpcRunQueue): void {
  const o = _self._p_scope()
  assertOriginalSocialCatalog(o.catalog)
  const source = originalSocialActor(o.catalog, o.actor.sourcePath),
    id = originalSocialInt(source, 'NPC_AI_DATA')
  const ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath),
    human =
      source.prototype === 17106 &&
      ordinary.profile === 'source-human-lukan84-64' &&
      ordinary.effectIds.length === 2 &&
      ordinary.effectIds[0] === 84 &&
      ordinary.effectIds[1] === 64,
    halfOgre =
      source.prototype === 17262 &&
      ordinary.profile === 'source-halfogre-hench85-71' &&
      ordinary.effectIds.length === 2 &&
      ordinary.effectIds[0] === 85 &&
      ordinary.effectIds[1] === 71
  check(
    source.type === 'Npc' &&
      source.role === 'source' &&
      source.mapId === o.map.id &&
      (human || halfOgre) &&
      o.actor.base.prototype === source.prototype,
    'actual checked Human/HalfOgre NPC source required',
  )
  const packet = o.catalog.aiPackets.rows.find(row => row.id === id)
  check(packet && packet.values.length === 17, 'complete captured source NPC AI packet required')
  const shape: AiShape = { fields: [], nodes: [] },
    component = pinAi(shape, o.actor, 'npc')
  check(component && typeof component === 'object', 'actual NPC component required')
  check(pinAi(shape, component, 'aiData') === id, 'runtime NPC AI data differs from retained native source')
  _self._p_ai = {
    prototype: source.prototype as 17106 | 17262,
    body: human ? 0 : 3,
    ordinaryProfile: ordinary.profile as SourceAi['ordinaryProfile'],
    id,
    packet,
    shape,
  }
  _self._p_reviewAi()
}

export function _m__p_reviewAi(_self: AuthorityOriginalNpcRunQueue): void {
  const o = _self._p_scope(),
    a = _self._p_ai
  check(a, 'initial source NPC AI proof absent')
  assertOriginalSocialCatalog(o.catalog)
  reviewAi(a.shape)
  const source = originalSocialActor(o.catalog, o.actor.sourcePath),
    ordinary = deriveReviewedOriginalOrdinaryStats(o.catalog, o.actor.sourcePath)
  check(
    source.type === 'Npc' &&
      source.role === 'source' &&
      source.mapId === o.map.id &&
      source.prototype === a.prototype &&
      o.actor.base.prototype === a.prototype &&
      ordinary.profile === a.ordinaryProfile,
    'captured NPC source family changed',
  )
  check(
    originalSocialInt(source, 'NPC_AI_DATA') === a.id &&
      o.catalog.aiPackets.rows.find(row => row.id === a.id) === a.packet &&
      o.actor.npc?.aiData === a.id,
    'same captured AI packet/source/runtime join required',
  )
  reviewAi(a.shape)
}

export function _m__p_pathFlags(_self: AuthorityOriginalNpcRunQueue, work: Work, initial: 0 | 1, second: 1): number | null {
  check((initial === 0 || initial === 1) && second === 1, 'actual427730 path flag arguments required')
  const o = _self._p_scope()
  _self._p_input(work)
  const facts = routeRunFacts(o.route, work.draft)
  check(facts.type === 16, 'actual selected NPC native type required')
  const spell = integer(facts.spellFlags),
    critter = integer(facts.critterFlags)
  if (spell & 0x1000000) return null
  let flags: number = initial
  _self._p_reviewAi()
  const packet = _self._p_ai!.packet
  if (signed(packet.values[16]) === 0) flags |= 2
  const aid = readAuthorityOriginalNpcCurrentAid(o.motion, o.actor, work.draft)
  check(aid !== null, 'actual selected NPC current AID required')
  //45F570 returns true immediately for native ART type2 (Critter), including
  // both checked Human and HalfOgre bodies. Type12 needs real503F20.
  check(integer(aid) >>> 28 === 2, 'non-Critter AID requires complete native45F570 subtype authority')
  if (critter & 1) missing('425BF0 concealed effective skill6 training candidate')
  const planner = readAuthorityOriginalNpcPlannerInputs(o.planner, work.draft)
  if (planner.avoidFire) flags |= 0x400
  if ((critter & 0x40000) === 0) flags |= 0x10
  _self._p_reviewAi()
  _self._p_world(work.draft, 'live')
  return flags >>> 0
}

export function _m__p_runCost(_self: AuthorityOriginalNpcRunQueue, work: Work, context: OriginalRunContext): 1 {
  // The internal dispatcher works on its own copy until it returns the next
  // candidate. Only its private host closure or a branded physical step can
  // reach this method; work.after is still the previous boundary here.
  check(
    context.state.actorId === _self._p_scope().actor.sourcePath && context.state.frames[context.depth] === context.frame,
    'actual run-cost frame required',
  )
  let cost = 2
  if (context.depth > 0 && (context.state.flags & 0x40) !== 0) {
    const input = _self._p_input(work),
      flags = _self._p_emptyFlags(work)
    check(input.fatiguePoints > 0, 'running fatigue downgrade is not implemented')
    check((flags.critterFlags & 0x40000) === 0, 'running fatigue-counter accounting is not implemented')
    cost = 1
  }
  return _self._p_account(work, 'debit', cost)
}
