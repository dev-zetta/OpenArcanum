import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readOriginalPcKnockdownArt,
} from '../OriginalPcMotionContent'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  isOriginalPcActionStack,
} from '../OriginalPcActionStack'
import {
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  readOriginalSpellActorState,
} from '../OriginalSpellActorState'
import {
  originalCurrentAidAnimationChange,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  originalVaultInteractionAllowed,
} from '../../combat/OriginalVault'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from '../AuthorityOriginalNpcPlanningImage'
import {
  readAuthorityResourceOriginalPcDamageState,
} from '../AuthorityResources'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights, {
  type AuthorityObjectLightPrefixCursor,
} from '../AuthorityObjectLights'

import {
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  type OriginalAnimationCellView,
  type OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  createOriginalAttackRequestFrame,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalTable,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
} from '../OriginalAttackGoalRun'
import AuthorityOriginalPcMotion, {
  assertAuthoritySourceDialoguePcPose,
  stageAuthorityOriginalPcActionMoveBegin,
  stageAuthorityOriginalPcActionMoveUpdate,
} from '../AuthorityOriginalPcMotion'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  type AuthorityRuntimeCaptureBatch,
} from '../AuthorityRuntimeReferences'
import {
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
  animationAssertDraft,
  animationFreeze,
  animationReferenceResolve,
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  check,
  npcAppend,
  npcCaptureLive,
  pcActionMotionSteps,
  pcPortalUseSteps,
  pcUsePrepareCaptures,
  type AnimationWork,
  type AuthorityOriginalPcActionMotionClaim,
  type AuthorityOriginalPcActionMotionStep,
  type AuthorityOriginalPcPortalUseStep,
  type PcActionCell,
} from './support'
import {
  attackPresentationLightCursor,
  fidgetCapture,
  fidgetDestroyed,
  sourcePcPlanningOwners,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_registerPcAction(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  parent: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
  draft: ScriptTransactionDraft,
): PcActionCell | null {
  const { options: o } = _self._p_scope(),
    self = data.self
  check(
    parent === o.player &&
      (data.goalType === 4 ||
        data.goalType === 7 ||
        data.goalType === 18 ||
        data.goalType === 40 ||
        data.goalType === 62 ||
        data.goalType === 63 ||
        data.goalType === 53) &&
      w === _self._p_animationWork &&
      w.draft.deref() === draft &&
      w.phase === 'preparing',
    'actual preparing PC action constructor required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  if (animationApply(fidgetDestroyed, o.references, [self])) return null
  if (data.goalType === 62)
    check(
      w.plan
        .cells(parent.sourcePath)
        .every(
          cell =>
            (cell.lane === 'attack' &&
              _self._p_pcStrikeInvocation?.cell.common.key === cell.key &&
              (_self._p_pcStrikeInvocation.context!.state.flags & 3) === 3) ||
            (_self._p_pcRunningFatigueInvocation?.work === w &&
              _self._p_pcRunningFatigueInvocation.payload.common.key === cell.key &&
              (_self._p_pcRunningFatigueInvocation.context.state.flags & 3) === 3),
        ),
      'PC insertion requires its actual marked retiring callback',
    )
  else if (data.goalType === 63) {
    const wake = _self._p_pcRecoveryWake
    check(wake?.work === w && wake.draft === draft, 'actual recovery GetUp insertion required')
    wake.review()
    const remaining = _self._p_pcGoalSlots(w, draft),
      priority = readOriginalAttackGoalTable(63).header[1]!
    for (const slot of remaining.slots)
      if ((slot.flags & 3) === 1 && slot.goalDepth >= 0)
        check(
          decideOriginalActorGoalInterrupt(slot, priority, 0, w.plan.view().inFlight?.slot ?? -1, remaining.headers)
            .action === 'keep-header8',
          'GetUp insertion must retain only independently owned secondary goals',
        )
  } else {
    const remaining = _self._p_pcGoalSlots(w, draft),
      priority = readOriginalAttackGoalTable(data.goalType).header[1]!
    for (const slot of remaining.slots)
      if ((slot.flags & 3) === 1 && slot.goalDepth >= 0)
        check(
          decideOriginalActorGoalInterrupt(slot, priority, 0, w.plan.view().inFlight?.slot ?? -1, remaining.headers)
            .action === 'keep-header8',
          'PC insertion must retain only independently owned secondary goals',
        )
    if (data.goalType === 53 && !_self._p_sourceAttack) {
      check(_self._p_pcMotion, 'actual Source player motion owner required')
      assertAuthoritySourceDialoguePcPose(_self._p_pcMotion, _self, draft)
    } else _self._p_assertPcActionConstructorPose(w, draft)
  }
  if (data.goalType === 62) {
    const content = _self._p_pcMotionContent
    check(content, 'actual PC knockdown content required')
    const word = peekAuthorityOriginalCurrentAid(_self._p_scope().owned.aid, parent, draft)
    for (const animation of [7, 8])
      readOriginalPcKnockdownArt(content, (originalCurrentAidAnimationChange(word, animation).aid & ~0x7c000) >>> 0)
  }
  const kind =
      data.goalType === 4 || data.goalType === 7
        ? 'pc-move'
        : data.goalType === 53
          ? 'pc-turn'
          : data.goalType === 18
            ? 'attack'
            : data.goalType === 62 || data.goalType === 63
              ? 'knockdown'
              : 'item-use',
    key = w.plan.allocate(kind, parent.sourcePath)
  if (!key) return null
  const pins: PcActionCell['pins'][number][] = []
  try {
    for (const pair of Array.from({ length: 5 }, (_, i) => ({
      low: data.knownWords[2 + i * 2]!,
      high: data.knownWords[3 + i * 2]!,
    }))) {
      const entity =
        pair.low || pair.high ? animationApply(animationReferenceResolve, o.references, [pair])?.entity : null
      if (entity && !pins.some(pin => pin.actor.deref() === entity))
        npcAppend(pins, {
          actor: new WeakRef(entity),
          stamp: captureManagerPlanningAllocation(o.manager, entity as unknown as Entity, o.manager.entities),
          handle: animationFreeze({ ...pair }),
        })
    }
    let notifications: readonly OriginalNotificationWrites[]
    if (data.goalType === 62 || data.goalType === 63 || data.goalType === 53) {
      // The original single constructor uses genuine Reference notification
      // capture. It is independent of the theft-specific batched prefix.
      notifications = animationFreeze(
        Array.from({ length: 5 }, (_, i) =>
          animationApply(fidgetCapture, o.references, [
            animationFreeze({ low: data.knownWords[2 + i * 2]!, high: data.knownWords[3 + i * 2]! }),
          ]),
        ),
      )
    } else {
      check(w.pcActionCaptures === null, 'PC action capture prefix already exists')
      const handles = Array.from({ length: 5 }, (_, i) =>
          animationFreeze({ low: data.knownWords[2 + i * 2]!, high: data.knownWords[3 + i * 2]! }),
        ),
        destroyed = handles.map(
          h => (h.low !== 0 || h.high !== 0) && animationApply(fidgetDestroyed, o.references, [h]),
        )
      // The existing Reference service stages lazy ObjectID/cache writes.
      // Scratch bytes seed its full-slot API only. Project exactly the
      // native written mask below; no unknown stack/tail byte is exposed.
      const captures = animationApply(pcUsePrepareCaptures, o.references, [
        handles.map(handle => ({ handle, previousSaved: new Uint8Array(40) })),
      ]) as AuthorityRuntimeCaptureBatch
      w.pcActionCaptures = captures
      notifications = captures.references.map((reference, i) => {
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
    }
    const state = createOriginalAttackGoalRun(
        parent.sourcePath,
        createOriginalAttackRequestFrame(data),
        w.plan.view().clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      cell: PcActionCell = animationFreeze({
        kind,
        common: w.plan.cell(key),
        state,
        data,
        pins: animationFreeze(pins),
        notifications: animationFreeze(notifications),
      })
    _self._p_assertPcAction(cell, w.plan.cells())
    w.plan.schedule(key, state.dueNative)
    npcAppend(w.newPcActions, cell)
    w.pcActionsAfter = animationFreeze([...w.pcActionsAfter, cell])
    return cell
  } catch (error) {
    for (const pin of pins) _self._p_disposeActorPlanningAllocation(pin)
    throw error
  }
}

export function _m__p_assertPcAction(_self: AuthorityOriginalSpellWorld, row: PcActionCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    cell = cells.find(cell => cell.key === row.common.key)
  check(
    cell &&
      cell.lane === row.kind &&
      cell.subject === o.player.sourcePath &&
      cell.slot === row.common.slot &&
      cell.generation === row.common.generation &&
      cell.allocationSerial === row.common.allocationSerial,
    'PC action common allocation changed',
  )
  const finishing =
    !row.state.active &&
    row.state.flags === 0 &&
    row.state.frames.length === 0 &&
    row.state.process?.phase === 'post-interrupt' &&
    row.state.process.origin === 'event' &&
    row.state.process.reverseChecked &&
    row.state.process.cleanupIndex === -1 &&
    row.state.process.callbacks > 0
  const attackEnding =
    finishing ||
    (row.state.active &&
      row.state.frames.length === 0 &&
      (row.state.flags & 2) !== 0 &&
      row.state.process?.origin === 'event' &&
      ['cancel-events', 'reverse-cleanup', 'finish'].includes(row.state.process.phase))
  if (row.kind === 'attack' && row.state.process?.origin === 'external') {
    const external = _self._p_pcAttackCancellation,
      w = _self._p_animationWork
    check(external && w, 'PC external continuation requires its defining cancellation owner')
    _self._p_pcAttackCancellationContext(external, w, row, external.draft)
  } else if (row.kind === 'pc-move' && row.state.process?.origin === 'external') {
    const external = _self._p_pcMoveCancellation,
      w = _self._p_animationWork
    check(
      external &&
        w === external.work &&
        w.draft.deref() === external.draft &&
        external.before.common === row.common &&
        external.before.data === row.data &&
        external.before.pins === row.pins,
      'actual external PC movement cleanup owner required',
    )
  } else if (row.kind === 'pc-turn' && row.state.process?.origin === 'external') {
    const inv = _self._p_pcTurnInvocation,
      external = _self._p_pcTurnCancellation
    check(
      inv &&
        external &&
        inv.external === external &&
        inv.cell.common === row.common &&
        inv.cell.data === row.data &&
        inv.cell.pins === row.pins &&
        external.before.common === row.common,
      'actual external PC turn cleanup owner required',
    )
  } else if (row.kind === 'knockdown' && row.state.process?.origin === 'external') {
    const external = _self._p_pcKnockdownCancellation,
      w = _self._p_animationWork
    check(external && w, 'external knockdown requires its defining interruption owner')
    _self._p_pcKnockdownCancellationContext(external, w, row, external.draft)
  } else
    check(
      row.kind === 'item-use' || row.state.process === null || row.state.process.origin === 'event',
      'PC action external/budget continuation requires its defining owner',
    )
  // The unarmed approach prefix and its original delayed-failure6 child.
  // Other modeled numeric goals still need their own Source capabilities.
  const supported = isOriginalPcActionStack(row.kind, row.state.frames)
  check(
    row.state.actorId === o.player.sourcePath &&
      (row.kind === 'pc-move'
        ? (row.data.goalType === 4 || row.data.goalType === 7) && (attackEnding || (row.state.active && supported))
        : row.kind === 'knockdown'
          ? (row.data.goalType === 62 || row.data.goalType === 63) &&
            (attackEnding || (row.state.active && supported))
          : row.kind === 'attack'
            ? row.data.goalType === 18 && (attackEnding || (row.state.active && supported))
            : row.kind === 'pc-turn'
              ? row.data.goalType === 53 && (attackEnding || (row.state.active && supported))
              : (finishing || (row.state.active && supported)) && row.data.goalType === 40) &&
      row.notifications.length === 5,
    'actual supported PC action stack or pending post-interrupt required',
  )
  if (row.kind === 'pc-turn')
    for (const frame of row.state.frames)
      check(frame.turnDirection === row.data.knownWords[30], 'PC turn direction differs from its initialized request')
  for (const frame of row.state.frames)
    check(
      frame.self.low === row.data.self.low &&
        frame.self.high === row.data.self.high &&
        frame.target.low === row.data.knownWords[4] &&
        frame.target.high === row.data.knownWords[5],
      'PC action stack operand changed',
    )
  for (const frame of row.state.frames)
    for (const handle of [frame.self, frame.target, frame.block, frame.scratch, frame.parent])
      if (handle && (handle.low || handle.high))
        check(
          row.pins.some(pin => pin.handle.low === handle.low && pin.handle.high === handle.high),
          'PC action frame operand has no retained allocation',
        )
  for (const pin of row.pins) {
    const actor = pin.actor.deref()
    check(
      actor && animationApply(animationReferenceResolve, o.references, [pin.handle])?.entity === actor,
      'PC action retained operand changed',
    )
    assertManagerPlanningAllocation(
      o.manager,
      (
        animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [pin.stamp]) as
          | { stamp: EntityPlanningAllocationStamp }
          | undefined
      )?.stamp ?? pin.stamp,
      actor as unknown as Entity,
      o.manager.entities,
    )
  }
  check(
    row.pins.some(
      pin =>
        pin.actor.deref() === o.player &&
        pin.handle.low === row.data.self.low &&
        pin.handle.high === row.data.self.high,
    ),
    'actual retained PC action self required',
  )
  // These immutable writes came from the retained genuine capture prefix.
  // Re-capturing during validation would itself mutate lazy current IDs and
  // would wrongly treat an assertion as a second native capture operation.
  for (let i = 0; i < 5; i++) {
    const n = row.notifications[i]!
    check(
      n.currentHandle.low === row.data.knownWords[2 + i * 2] &&
        n.currentHandle.high === row.data.knownWords[3 + i * 2],
      'actual PC action notification operand changed',
    )
  }
}

export function _m__p_pcActionPortalCallbacks(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  payload: PcActionCell,
  draft: ScriptTransactionDraft,
  validate: (c: OriginalAttackGoalContext) => void,
  pins: () => PcActionCell['pins'],
  geometry: () => AuthorityOriginalNpcPlanningReservation,
): Pick<
  OriginalAttackGoalHost,
  | 'interactionAllowed'
  | 'portalValid'
  | 'blockerInteractable'
  | 'portalPermissionProbe'
  | 'portalActorPermission'
  | 'portalPermissionFeedback'
  | 'portalPostUsePermission'
  | 'portalUse'
  | 'queuePortalAnimation'
> {
  const { options: o, owned } = _self._p_scope(),
    routes = () =>
      require('../AuthorityOriginalNpcPlanningImage') as typeof import('../AuthorityOriginalNpcPlanningImage')
  const selected = (c: OriginalAttackGoalContext, address: number) => {
      validate(c)
      check(
        (payload.kind === 'attack' || payload.kind === 'item-use' || payload.kind === 'pc-move') &&
          payload.common.lane === payload.kind &&
          w.pcActionsAfter.includes(payload) &&
          c.state.process?.phase === 'callback' &&
          readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback === address,
        'actual selected PC Portal action callback required',
      )
    },
    fact = (handle: Readonly<{ low: number; high: number }>) =>
      routes().readAuthorityOriginalPcPlanningFact(geometry(), _self, o.player, draft, handle),
    operand = (c: OriginalAttackGoalContext) => {
      validate(c)
      const row = readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]!,
        handle = row.params[0] === 1 ? c.frame.target : c.frame.block
      if (!handle || !(handle.low || handle.high)) return null
      const actor = pins()
        .find(pin => pin.handle.low === handle.low && pin.handle.high === handle.high)
        ?.actor.deref()
      check(
        actor && animationApply(animationReferenceResolve, o.references, [handle])?.entity === actor,
        'actual retained PC Portal Reference required',
      )
      return { handle, actor, fact: fact(handle) }
    },
    decision = (
      c: OriginalAttackGoalContext,
      name:
        | 'portalValid'
        | 'blockerInteractable'
        | 'portalPermissionProbe'
        | 'portalActorPermission'
        | 'portalPermissionFeedback'
        | 'portalPostUsePermission',
    ): 0 | 1 => {
      const addresses = {
        portalValid: 0x4284a0,
        blockerInteractable: 0x4284f0,
        portalPermissionProbe: 0x428750,
        portalActorPermission: 0x428690,
        portalPermissionFeedback: 0x4287e0,
        portalPostUsePermission: 0x428550,
      }
      selected(c, addresses[name])
      //45F550/4AEB10 admits the actual PC before any NPC AI packet read.
      if (name === 'portalActorPermission')
        check(
          readOriginalSpellActorState(o.resources, o.player, draft).type === 15,
          'actual PC door-opening actor required',
        )
      const to = operand(c)
      if (!to) {
        check(
          name === 'portalValid' || name === 'blockerInteractable',
          'native PC Portal assertion: nonnull Portal required',
        )
        return 0
      }
      if (name === 'portalValid') return (to.fact.flags & 3) === 0 && to.fact.type === 1 ? 1 : 0
      if (name === 'blockerInteractable') {
        if (to.fact.flags & 3) return 0
        check(to.fact.type === 1 && to.fact.portalOpen !== null, 'actual PC Portal open-state owner required')
        return !to.fact.portalOpen && w.plan.cells(to.actor.sourcePath).length === 0 ? 1 : 0
      }
      if (name !== 'portalActorPermission' && (to.fact.flags & 3) !== 0) return 0
      check(to.fact.type === 1, 'actual PC permission Portal required')
      const from = fact(c.frame.self),
        rotation = originalSpellRotationBetween(from.location, to.fact.location),
        code = routes().readAuthorityOriginalPcPortalPermission(
          geometry(),
          _self,
          o.player,
          draft,
          to.handle,
          rotation,
        )
      if (name === 'portalPermissionFeedback') return 0
      if (name === 'portalPermissionProbe') return code !== 0 ? 1 : 0
      if (name === 'portalPostUsePermission' && code !== 0)
        check(
          routes().readAuthorityOriginalPcPortalSoundPolicy(geometry(), _self, o.player, draft) === 'server-muted-v1',
          'actual PC locked-feedback sound policy required',
        )
      return code === 0 ? 1 : 0
    }
  return {
    interactionAllowed: c => {
      selected(c, 0x4288a0)
      check(
        c.frame.goal === 61 || (payload.kind === 'pc-move' && c.frame.goal === 5),
        'actual PC movement Vault permission callback required',
      )
      const aid = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
      check(aid >>> 28 === 2, 'actual captured PC biped ART required')
      const to = operand(c)
      return originalVaultInteractionAllowed(o.player.sourcePath, to?.actor.sourcePath ?? null, {
        guard: body => draft.guard(body),
        assertion: () => check(false, 'native PC Vault permission assertion'),
        debugBreak: () => check(false, 'native PC Vault permission debug break'),
        isBiped: id => {
          check(
            id === o.player.sourcePath && peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft) === aid,
            'actual PC biped ART query changed',
          )
          return 1
        },
        rotationTo: (id, portal) => {
          check(
            id === o.player.sourcePath && to && portal === to.actor.sourcePath,
            'actual PC Vault Portal rotation required',
          )
          return originalSpellRotationBetween(fact(c.frame.self).location, to.fact.location)
        },
        permission: (id, portal, rotation) => {
          check(
            id === o.player.sourcePath && to && portal === to.actor.sourcePath && to.fact.type === 1,
            'actual PC Vault Portal permission required',
          )
          return routes().readAuthorityOriginalPcPortalPermission(
            geometry(),
            _self,
            o.player,
            draft,
            to.handle,
            rotation,
          )
        },
      })
    },
    portalValid: c => decision(c, 'portalValid'),
    blockerInteractable: c => decision(c, 'blockerInteractable'),
    portalPermissionProbe: c => decision(c, 'portalPermissionProbe'),
    portalActorPermission: c => decision(c, 'portalActorPermission'),
    portalPermissionFeedback: c => decision(c, 'portalPermissionFeedback'),
    portalPostUsePermission: c => decision(c, 'portalPostUsePermission'),
    portalUse: c => {
      selected(c, 0x428a10)
      check(
        c.frame.goal === 12 &&
          c.state.currentState === 5 &&
          !_self._p_attackActionAccounting.active &&
          _self._p_sourceCombat.nativeLocalPc === null,
        'actual realtime PC Portal Use required',
      )
      const words = _self.sourceActorWords(o.resources, o.player, draft),
        aid = peekAuthorityOriginalCurrentAid(owned.aid, o.player, draft)
      check(
        aid >>> 28 === 2 && readOriginalSpellActorState(o.resources, o.player, draft).type === 15,
        'actual PC biped Portal actor required',
      )
      const to = operand(c)
      check(to && to.fact.type === 1, 'actual selected PC Use Portal required')
      if (
        routes().queryAuthorityOriginalPcNearCollision(
          geometry(),
          _self,
          o.player,
          draft,
          to.handle,
          words.spellFlags & 0x20000 ? 3 : 0,
        ).blocked !== 0
      )
        return 0
      const rotation = originalSpellRotationBetween(fact(c.frame.self).location, to.fact.location),
        scope = {
          active: true,
          world: _self,
          parent: o.player,
          portal: to.actor,
          draft,
          validate: () => {
            selected(c, 0x428a10)
            check(
              c.frame.goal === 12 &&
                c.state.currentState === 5 &&
                c.frame.block?.low === to.handle.low &&
                c.frame.block.high === to.handle.high,
              'PC Portal Use callback changed',
            )
          },
        },
        token = animationFreeze({}) as AuthorityOriginalPcPortalUseStep
      animationApply(animationWeakSet, pcPortalUseSteps, [token, scope])
      try {
        scope.validate()
        return routes().useAuthorityOriginalPcPortal(geometry(), _self, o.player, draft, to.handle, rotation, token)
          ? 1
          : 0
      } finally {
        scope.active = false
        animationApply(animationWeakDelete, pcPortalUseSteps, [token])
      }
    },
    queuePortalAnimation: c => {
      selected(c, 0x4246e0)
      check(c.frame.goal === 12 && c.state.currentState === 7, 'actual PC4246E0 Door opening required')
      return _self._p_queuePortalFromFrame(w, c.frame, draft)
    },
  }
}

export function _m__p_pcActionVaultCallbacks(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  payload: PcActionCell,
  draft: ScriptTransactionDraft,
  validate: (c: OriginalAttackGoalContext) => void,
): Pick<
  OriginalAttackGoalHost,
  | 'selectVaultAnimation'
  | 'faceVaultPath'
  | 'beginVault'
  | 'updateVault'
  | 'crossVault'
  | 'finishVault'
  | 'debitVault'
> {
  const step = (c: OriginalAttackGoalContext) =>
    _self._p_stepPcActionMotion(w, payload, c, draft, 'vault', false, validate)
  return {
    selectVaultAnimation: (c, animation) => {
      check(
        animation === readOriginalAttackGoalTable(14).rows[c.state.currentState]?.argument,
        'actual selected Vault animation operand required',
      )
      return step(c)
    },
    faceVaultPath: step,
    beginVault: step,
    updateVault: step,
    crossVault: step,
    finishVault: step,
    debitVault: (c, cost) => {
      validate(c)
      check(
        c.frame.goal === 14 &&
          c.state.process?.phase === 'callback' &&
          readOriginalAttackGoalTable(14).rows[c.state.currentState]?.callback === 0x433270 &&
          cost === 4,
        'actual selected Vault433270 debit4 required',
      )
      check(
        _self._p_sourceCombat.nativeLocalPc === null &&
          !_self._p_impactPcPolicy.localTurnActorEnabled &&
          !_self._p_attackActionAccounting.active,
        'active PC Vault debit requires its defining owner',
      )
      return 1
    },
  }
}

export function _m__p_stepPcActionMotion(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  payload: PcActionCell,
  c: OriginalAttackGoalContext,
  draft: ScriptTransactionDraft,
  begin: boolean | 'vault' | 'turn',
  cleanup: boolean,
  validate: (c: OriginalAttackGoalContext) => void,
): 0 | 1 {
  const { options: o, owned } = _self._p_scope(),
    common = payload.common,
    vault = begin === 'vault',
    turn = begin === 'turn'
  check(
    (payload.kind === 'attack' || payload.kind === 'item-use' || payload.kind === 'pc-move') &&
      common.lane === payload.kind &&
      w.pcActionsAfter.includes(payload),
    'actual retained PC movement action required',
  )

  validate(c)
  const owner = _self._p_pcMotion
  const selected = () =>
    turn
      ? payload.kind === 'pc-move' &&
        c.frame.goal === 53 &&
        (cleanup
          ? ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(
              c.state.process?.phase ?? '',
            ) && readOriginalAttackGoalTable(53).rows[14]!.callback === 0x42c650
          : c.state.process?.phase === 'callback' &&
            readOriginalAttackGoalTable(53).rows[c.state.currentState]?.callback === 0x42c440)
      : vault
        ? !cleanup &&
          c.frame.goal === 14 &&
          c.state.process?.phase === 'callback' &&
          [0x42bd40, 0x42c780, 0x42d7d0, 0x42d910, 0x42f000, 0x42f140].includes(
            readOriginalAttackGoalTable(14).rows[c.state.currentState]?.callback ?? 0,
          )
        : cleanup
          ? (payload.kind === 'pc-move'
              ? c.frame.goal === 4 || c.frame.goal === 7
              : payload.kind === 'attack'
                ? c.frame.goal === 79 ||
                  (c.frame.goal === 18 && payload.state.frames.some(frame => frame.goal === 79))
                : c.frame.goal === 8 || c.frame.goal === 40) &&
            ['pop-cleanup', 'second-pop-cleanup', 'forward-cleanup', 'reverse-cleanup'].includes(
              c.state.process?.phase ?? '',
            ) &&
            readOriginalAttackGoalTable(c.frame.goal).rows[14]!.callback === 0x42b090
          : (c.frame.goal === 61 || (payload.kind === 'pc-move' && c.frame.goal === 5)) &&
            c.state.currentState === (begin ? 8 : 2) &&
            readOriginalAttackGoalTable(c.frame.goal).rows[c.state.currentState]?.callback ===
              (begin ? 0x42e9b0 : 0x4305d0)
  check(owner && selected(), 'actual selected PC movement or cleanup callback required')
  let position:
      | {
          readonly server: import('../AuthorityServer').AuthorityServer
          readonly cap: import('../AuthorityServer').AuthorityServerPcPlanningServices
          active: boolean
        }
      | undefined,
    retained = false
  const api = () => require('../AuthorityServer') as typeof import('../AuthorityServer'),
    positionReview = () => {
      const row = position
      check(
        row?.active && _self._p_pcMotion === owner && _self._p_options === o,
        'actual retained PC position services required',
      )
      api().assertAuthorityServerPcPlanningServices(row.server, row.cap, _self, o.player, draft)
    },
    queryReview = () => {
      positionReview()
      const row = position!
      api().assertAuthorityServerPcCenterQueries(row.server, row.cap, _self, o.player, draft)
    },
    releasePosition = () => {
      const row = position
      if (row?.active) {
        api().disposeAuthorityServerPcPlanningServices(row.server, row.cap)
        row.active = false
      }
    },
    services = () => {
      review()
      if (position) {
        positionReview()
        return position
      }
      const server = npcCaptureLive(_self.sourcePcPlanningOwners(o.player).server)
      check(server, 'actual PC position Server expired')
      const cap = api().captureAuthorityServerPcPlanningServices(server, _self, o.player, draft)
      position = { server, cap, active: true }
      try {
        draft.enlist({
          rollbackBarrier: true,
          preflightApply: queryReview,
          apply: queryReview,
          preflightRollback: () => {
            if (position?.active) queryReview()
          },
          rollback: releasePosition,
          publish: () => {
            if (!retained) releasePosition()
          },
          discard: releasePosition,
        })
      } catch (error) {
        releasePosition()
        throw error
      }
      return position
    }
  const scope = {
      active: true,
      world: _self,
      owner,
      draft,
      claim: null as unknown as AuthorityOriginalPcActionMotionClaim,
    },
    review = () => {
      check(scope.active, 'PC motion invocation expired')
      validate(c)
      check(_self._p_pcMotion === owner && selected(), 'PC motion callback changed')
    },
    claim: AuthorityOriginalPcActionMotionClaim = animationFreeze({
      action: payload.kind,
      context: c,
      common,
      operation: turn ? 'turn' : vault ? 'vault' : cleanup ? 'cleanup' : begin ? 'begin' : 'update',
      bindings: animationFreeze({
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        currentAid: owned.aid,
      }),
      review,
      actorState: () => {
        review()
        const state = readOriginalSpellActorState(o.resources, o.player, draft),
          words = _self.sourceActorWords(o.resources, o.player, draft)
        review()
        return animationFreeze({
          ...state,
          critterFlags: words.critterFlags,
          critterFlags2: words.critterFlags2,
          spellFlags: words.spellFlags,
        })
      },
      readScratch: () => {
        review()
        return animationFreeze({ ...w.plan.readScratch(common.key), frameIntervalMs: c.state.frameIntervalMs })
      },
      stageScratch: (value: OriginalAnimationPhysicalScratch) => {
        review()
        if (payload.kind === 'item-use') w.plan.stageItemUseScratch(common.key, value)
        else w.plan.stageScratch(common.key, value)
        c.state.frameIntervalMs = value.frameIntervalMs
        review()
      },
      realtime: () => {
        review()
        check(
          !_self._p_attackActionAccounting.active &&
            _self._p_sourceCombat.nativeLocalPc === null &&
            _self._p_attackRangedEnvironment.multiplayerFlags === 0,
          'actual realtime PC movement accounting required',
        )
      },
      fatigueDamage: () => {
        review()
        check(!begin && !cleanup && !vault && !turn, 'player fatigue read requires movement update')
        return readAuthorityResourceOriginalPcDamageState(o.resources, o.player, draft).fatigueDamage
      },
      setFatigueDamage: (value: number) => {
        review()
        check(!begin && !cleanup && !vault && !turn, 'player fatigue write requires movement update')
        return _self._p_pcMovementFatigue(w, payload, c, draft, value, review)
      },
      processingMode: () => {
        review()
        check(
          _self._p_attackProcessingGate.profile === 'fresh-headless-native-processing-gate-v1',
          'actual PC processing gate required',
        )
        return _self._p_attackProcessingGate.value
      },
      presentation: () => {
        review()
        check(
          _self._p_sourceCombat.profile === 'authoritative-headless-native-audio-disabled-v1' &&
            _self._p_sourceCombat.nativeLocalPc === null,
          'actual headless PC presentation policy required',
        )
      },
      posePrefix: () => {
        review()
        return animationApply(attackPresentationLightCursor, o.overlayLights, [
          o.player,
          draft,
        ]) as import('../AuthorityObjectLights').AuthorityObjectLightPrefixCursor
      },
      crossing: (phase: 'check' | 'refresh') => {
        review()
        check(
          begin === false ||
            (vault && readOriginalAttackGoalTable(14).rows[c.state.currentState]?.callback === 0x42f000),
          'PC crossing requires its actual movement or Vault crossing callback',
        )
        const row = services()
        api().captureAuthorityServerPcCrossing(row.server, row.cap, _self, owner, token, draft, phase)
        if (phase === 'check') retained = true
      },
      center: (operation: import('../AuthorityOriginalPcMotion').AuthorityOriginalPcCenterOperation) => {
        review()
        check(!begin, 'PC center requires movement-update callback')
        const row = services(),
          result = api().performAuthorityServerPcCenter(row.server, row.cap, _self, owner, token, draft, operation)
        retained = true
        return result
      },
      positionReview,
      releasePosition,
    }),
    token = animationFreeze({}) as AuthorityOriginalPcActionMotionStep
  scope.claim = claim
  animationApply(animationWeakSet, pcActionMotionSteps, [token, scope])
  try {
    review()
    return turn
      ? (
          require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion')
        ).stageAuthorityOriginalPcActionTurn(owner, _self, token, draft)
      : vault
        ? (
            require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion')
          ).stageAuthorityOriginalPcActionVault(owner, _self, token, draft)
        : cleanup
          ? (
              require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion')
            ).stageAuthorityOriginalPcActionCleanup(owner, _self, token, draft)
          : begin
            ? stageAuthorityOriginalPcActionMoveBegin(owner, _self, token, draft)
            : stageAuthorityOriginalPcActionMoveUpdate(owner, _self, token, draft)
  } finally {
    scope.active = false
    animationApply(animationWeakDelete, pcActionMotionSteps, [token])
  }
}
