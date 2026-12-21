import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  type OriginalProjectileGoalContext,
} from '../OriginalProjectileGoalRun'
import {
  ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE,
} from '../OriginalDamageAnimationGoal'
import {
  ORIGINAL_STUN_RUN_TABLE,
} from '../OriginalStunGoalRun'
import {
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
  assertAuthorityOriginalSourceAttackInputsClosed,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  interruptOriginalFidgetGoalRun,
  ORIGINAL_FIDGET_GOAL_TABLE,
} from '../OriginalFidgetGoalRun'
import {
  readOriginalNpcAttackLifecycle,
} from '../OriginalNpcAttackLifecycle'
import {
  readAuthorityOriginalActorOwnedTurn,
} from '../AuthorityOriginalActorAnimation'

import {
  interruptAuthorityOriginalActorAnimation,
} from '../AuthorityOriginalActorAnimation'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import {
  findOriginalActorDuplicateGoal,
  findOriginalActorHeader12ZeroGoal,
} from '../OriginalActorGoalRequestQueries'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import {
  assertManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  readOriginalInitializedActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalTable,
  type OriginalAttackGoalState,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  ORIGINAL_DEATH_RUN_TABLE,
} from '../OriginalDeathGoalRun'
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
  animationWeakGet,
  check,
  npcAppend,
  type AnimationWork,
  type CommittedProjectile,
  type NpcAttackCell,
  type NpcAttackSubmission,
  type NpcFidgetInterruption,
} from './support'
import {
  attackNativeOwners,
  fidgetPeek,
} from '../AuthorityOriginalSpellWorld'

export function _m__p_defenderGoalSlots(_self: AuthorityOriginalSpellWorld, w: AnimationWork | null, actor: AuthorityEntity, draft = w?.draft.deref()) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair &&
      actor === o.target &&
      draft &&
      (w
        ? _self._p_animationWork === w && w.phase === 'preparing' && w.draft.deref() === draft
        : !_self._p_animationWork && !_self._p_animationRestore),
    'actual committed or preparing defender goal query required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  animationApply(attackNativeOwners, _self, [pair.native])
  const allCells = w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!),
    cells = allCells.filter(cell => cell.subject === actor.sourcePath)
  const handle = animationApply(animationReferenceHandle, o.references, [actor])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === actor,
    'defender priority Reference changed',
  )
  const slots: OriginalActorGoalSlot[] = [],
    headers = new Map<number, OriginalActorGoalHeader>()
  const header = (goal: number, h: readonly number[]) =>
    headers.set(
      goal,
      animationFreeze({
        goal,
        priority: h[1]!,
        header8: h[2]!,
        aliases: animationFreeze([h[5]!, h[6]!, h[7]!] as const),
      }),
    )
  for (const cell of cells) {
    if (cell.lane === 'attack') {
      const row = (w ? w.npcAttacksAfter : _self._p_npcAttackCells).find(row => row.common.key === cell.key)
      check(row, 'defender priority reached an unowned attack')
      _self._p_assertNpcAttackCell(row, allCells)
      const state = row.state
      for (const frame of state.frames) header(frame.goal, readOriginalAttackGoalTable(frame.goal).header)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: state.flags,
          goalDepth: state.frames.length - 1,
          actor: handle,
          rootGoal: state.frames[0]?.goal ?? -1,
          currentGoal: state.frames.at(-1)?.goal ?? -1,
        }),
      )
    } else if (cell.lane === 'fidget') {
      const row = _self._p_findFidget(w ? w.fidgetsAfter : _self._p_fidgets, cell.key)
      check(row, 'defender priority reached unowned fidget')
      _self._p_assertFidget(row, allCells)
      const h = ORIGINAL_FIDGET_GOAL_HEADER
      headers.set(2, h)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: row.state.flags,
          goalDepth: row.state.active ? 0 : -1,
          actor: handle,
          rootGoal: row.state.active ? 2 : -1,
          currentGoal: row.state.active ? 2 : -1,
        }),
      )
    } else if (cell.lane === 'stun') {
      const f = (w ? w.stunsAfter : _self._p_stuns).find(row => row.common.key === cell.key)
      check(f && f.actor.deref() === actor, 'actual defender stun payload required')
      _self._p_assertNpcStun(f, allCells)
      header(57, ORIGINAL_STUN_RUN_TABLE.header)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: f.state.flags,
          goalDepth: f.state.active ? 0 : -1,
          actor: handle,
          rootGoal: f.state.active ? 57 : -1,
          currentGoal: f.state.active ? 57 : -1,
        }),
      )
    } else if (cell.lane === 'knockdown') {
      const f = w ? w.npcKnockdownAfter : _self._p_npcKnockdown
      check(f && f.common.key === cell.key, 'defender priority reached unowned knockdown')
      _self._p_assertNpcKnockdown(f, allCells)
      for (const frame of f.state.frames) header(frame.goal, readOriginalAttackGoalTable(frame.goal).header)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: f.state.flags,
          goalDepth: f.state.frames.length - 1,
          actor: handle,
          rootGoal: f.state.frames[0]?.goal ?? -1,
          currentGoal: f.state.frames.at(-1)?.goal ?? -1,
        }),
      )
    } else if (cell.lane === 'turn') {
      const owner = _self._p_actorAnimation
      check(owner && draft, 'actual turn owner and Draft required')
      const slot = readAuthorityOriginalActorOwnedTurn(owner, _self, cell.key, draft)
      check(
        slot.slot === cell.slot && slot.actor.low === handle.low && slot.actor.high === handle.high,
        'defender turn/common tuple differs',
      )
      header(53, readOriginalAttackGoalTable(53).header)
      npcAppend(slots, slot)
    } else if (cell.lane === 'death') {
      const row = (w ? w.npcDeathAfter : _self._p_npcDeath)?.goal
      check(row?.key === cell.key, 'defender priority reached unowned death')
      _self._p_assertNpcDeath(row, allCells)
      header(31, ORIGINAL_DEATH_RUN_TABLE.header)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: row.state.flags,
          goalDepth: row.state.active ? 0 : -1,
          actor: handle,
          rootGoal: row.state.active ? 31 : -1,
          currentGoal: row.state.active ? 31 : -1,
        }),
      )
    } else {
      check(
        cell.lane === 'damage',
        'defender priority needs the defining ' + cell.lane + ' payload at slot ' + cell.slot,
      )
      const row = (w ? w.damageAfter : _self._p_damageCells).find(row => row.common.key === cell.key)
      check(row, 'defender priority reached unowned damage')
      _self._p_assertDamageCell(row, allCells)
      header(45, ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header)
      npcAppend(
        slots,
        animationFreeze({
          slot: cell.slot,
          idSlot: cell.slot,
          flags: row.state.flags,
          goalDepth: row.state.rootPresent ? 0 : -1,
          actor: handle,
          rootGoal: row.state.rootPresent ? 45 : -1,
          currentGoal: row.state.rootPresent ? 45 : -1,
        }),
      )
    }
  }
  return { slots, handle, headers: [...headers.values()] }
}

export function _m__p_defenderAttackConflict(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
): boolean | null {
  if (
    !w.plan
      .cells(actor.sourcePath)
      .some(
        cell =>
          cell.lane === 'attack' ||
          cell.lane === 'knockdown' ||
          cell.lane === 'stun' ||
          cell.lane === 'damage' ||
          cell.lane === 'fidget' ||
          cell.lane === 'death' ||
          cell.lane === 'turn',
      )
  )
    return null
  const q = _self._p_defenderGoalSlots(w, actor),
    request = readOriginalInitializedActorGoalData(data),
    header = readOriginalAttackGoalTable(18).header
  check(
    request.goalType === 18 && request.self.low === q.handle.low && request.self.high === q.handle.high,
    'actual initialized defender Attack18 DATA required',
  )
  return (
    findOriginalActorDuplicateGoal(
      q.slots,
      q.handle,
      request,
      [header[5]!, header[6]!, header[7]!],
      (slot, index) => {
        const current = _self._p_defenderGoalSlots(w, actor),
          row = current.slots.find(row => row.slot === slot.slot),
          cell = w.plan.cells(actor.sourcePath).find(cell => cell.slot === slot.slot)
        check(
          row &&
            cell &&
            row.flags === slot.flags &&
            row.goalDepth === slot.goalDepth &&
            row.rootGoal === slot.rootGoal &&
            row.currentGoal === slot.currentGoal,
          'actual live defender request root required',
        )
        if (cell.lane === 'fidget') {
          const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
          check(f, 'actual matching fidget root required')
          _self._p_assertFidget(f, w.plan.cells())
          const low = f.data.knownWords[2 + index * 2],
            high = f.data.knownWords[3 + index * 2]
          check(low !== undefined && high !== undefined, 'actual initialized fidget operand pair required')
          return animationFreeze({ low, high })
        }
        check(cell.lane === 'attack', 'matching defender request root requires its defining operand owner')
        const found = w.npcAttacksAfter.find(row => row.common.key === cell.key)
        check(found, 'actual matching defender attack root required')
        _self._p_assertNpcAttackCell(found, w.plan.cells())
        const frame = found.state.frames[0]
        check(frame && index >= 0 && index < 6, 'actual root attack operand pair required')
        if (index < 5)
          return (
            [frame.self, frame.target, frame.block, frame.scratch, frame.parent][index] ??
            animationFreeze({ low: 0, high: 0 })
          )
        if (frame.targetTile) return frame.targetTile
        const low = found.data.knownWords[12],
          high = found.data.knownWords[13]
        check(low !== undefined && high !== undefined, 'actual initialized root LOCATION pair required')
        return animationFreeze({ low, high })
      },
    ) !== null
  )
}

export function _m__p_defenderHeader12Zero(_self: AuthorityOriginalSpellWorld, w: AnimationWork, actor: AuthorityEntity): boolean | null {
  if (
    !w.plan
      .cells(actor.sourcePath)
      .some(
        cell =>
          cell.lane === 'attack' ||
          cell.lane === 'knockdown' ||
          cell.lane === 'stun' ||
          cell.lane === 'damage' ||
          cell.lane === 'fidget' ||
          cell.lane === 'death' ||
          cell.lane === 'turn',
      )
  )
    return null
  const q = _self._p_defenderGoalSlots(w, actor),
    metadata = q.headers.map(({ goal }) => ({
      goal,
      header12:
        goal === 31
          ? ORIGINAL_DEATH_RUN_TABLE.header[3]!
          : goal === 2
            ? ORIGINAL_FIDGET_GOAL_TABLE.header[3]!
            : goal === 45
              ? ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE.header[3]!
              : goal === 57
                ? ORIGINAL_STUN_RUN_TABLE.header[3]!
                : readOriginalAttackGoalTable(goal as OriginalAttackGoalId).header[3]!,
    }))
  return findOriginalActorHeader12ZeroGoal(q.slots, q.handle, metadata) !== null
}

export function _m__p_interruptPcImpactGoals(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  read: AuthorityOriginalSourceAttackReadScope,
  validate: () => void,
): number {
  const { options: o } = _self._p_scope(),
    ai = _self._p_pcStrikeAi,
    pc = _self._p_pcStrikeInvocation,
    pair = _self._p_sourceAttack,
    event = w.plan.view().inFlight
  check(
    pair &&
      ai &&
      pc &&
      actor === o.target &&
      ai.actor === actor &&
      ai.source === o.player &&
      ai.work === w &&
      ai.draft === draft &&
      pc.work === w &&
      pc.draft === draft &&
      event &&
      event.slot === pc.cell.common.slot &&
      event.generation === pc.cell.common.generation &&
      event.allocationSerial === pc.cell.common.allocationSerial,
    'actual selected PC-impact NPC idle interruption required',
  )
  const selected = () => {
    validate()
    check(
      _self._p_pcStrikeAi === ai && _self._p_pcStrikeInvocation === pc && _self._p_animationWork === w,
      'PC-impact idle interruption expired',
    )
    const now = w.plan.view().inFlight
    check(
      now &&
        now.eventId === event.eventId &&
        now.slot === event.slot &&
        now.generation === event.generation &&
        now.allocationSerial === event.allocationSerial &&
        now.dueNative === event.dueNative,
      'NPC idle cleanup changed the selected PC release event',
    )
  }
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, current =>
    check(
      current === read && current.actor() === pair.actor && current.target() === actor,
      'actual PC-impact idle metadata tuple required',
    ),
  )
  const q = _self._p_defenderGoalSlots(w, actor)
  return interruptOriginalActorGoalSlots(q.handle, 3, 0, 1, {
    guard: fn => draft.guard(fn),
    slots: () => {
      selected()
      return _self._p_defenderGoalSlots(w, actor).slots
    },
    interrupt: (slot, priority) => {
      selected()
      const actual = _self._p_defenderGoalSlots(w, actor),
        row = actual.slots.find(row => row.slot === slot.slot),
        cell = w.plan.cells(actor.sourcePath).find(cell => cell.slot === slot.slot)
      check(
        row &&
          cell &&
          row.flags === slot.flags &&
          row.goalDepth === slot.goalDepth &&
          row.rootGoal === slot.rootGoal &&
          row.currentGoal === slot.currentGoal,
        'actual current NPC idle slot required',
      )
      const decision = decideOriginalActorGoalInterrupt(row, priority, 0, event.slot, actual.headers)
      if (decision.action === 'keep-header8' || decision.nativeReturn === 0) return decision.nativeReturn
      if (cell.lane === 'turn') {
        const owner = _self._p_actorAnimation
        check(
          owner &&
            decision.action === 'cancel-and-cleanup' &&
            !_self._p_pcStrikeRecipientFacing &&
            actual.slots.filter(row => row.rootGoal === 53).length === 1,
          'actual sole noncurrent counterattack turn required',
        )
        const claim = { owner, actor, draft, work: w, read, validate: selected }
        _self._p_pcStrikeRecipientFacing = claim
        try {
          const result = interruptAuthorityOriginalActorAnimation(owner, actor.sourcePath, priority, 0, 1, draft)
          selected()
          check(
            !w.plan.cells(actor.sourcePath).some(row => row.key === cell.key),
            'counterattack turn did not retire its actual allocation',
          )
          return result
        } finally {
          _self._p_pcStrikeRecipientFacing = null
        }
      }
      check(
        cell.lane === 'fidget' && decision.action === 'cancel-and-cleanup',
        'PC-impact interruption needs its defining noncurrent cleanup owner',
      )
      const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
      check(f && f.actor.deref() === actor && f.state.process === null, 'actual quiescent NPC idle required')
      _self._p_assertFidget(f, w.plan.cells())
      const state = interruptOriginalFidgetGoalRun(f.state, w.plan.view().clockNative)
      check(state.flags === decision.flags, 'actual NPC idle interruption flags required')
      w.fidgetsAfter = animationFreeze(
        w.fidgetsAfter.map(row => (row === f ? animationFreeze({ ...f, state }) : row)),
      )
      const intent: NpcFidgetInterruption = animationFreeze({
        kind: 'pc-strike',
        key: f.common.key,
        stamp: f.stamp,
        token: ai,
        read,
        validate: selected,
      })
      for (let n = 0; ; n++) {
        selected()
        check(n < 128, 'PC-impact NPC idle cleanup callback limit reached')
        const current = _self._p_findFidget(w.fidgetsAfter, f.common.key)
        check(
          current && current.stamp === f.stamp && current.actor.deref() === actor,
          'actual retained NPC idle allocation required',
        )
        const result = _self._p_stepNpcFidget(w, current, draft, intent)
        selected()
        if (result.status === 'ended') {
          check(
            !_self._p_findFidget(w.fidgetsAfter, f.common.key),
            'completed NPC idle interruption retains its allocation',
          )
          return 1
        }
        check(result.status === 'continued', 'noncurrent NPC idle cleanup must finish without scheduling')
      }
    },
  })
}

export function _m__p_interruptDefenderForAttack(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  p: CommittedProjectile,
  c: OriginalProjectileGoalContext,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  validate: () => void,
): number {
  validate()
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && actor === o.target && p.common, 'actual deferred defender/projectile pair required')
  if (
    !w.plan
      .cells(actor.sourcePath)
      .some(cell => cell.lane === 'attack' || cell.lane === 'damage' || cell.lane === 'fidget')
  )
    return interruptAuthorityOriginalActorAnimation(_self._p_actorAnimation!, actor.sourcePath, 3, 0, 1, draft)
  const selected = () => {
      validate()
      _self._p_projectileContext(w, p, draft, c)
      assertAuthorityOriginalSourceAttackInputsClosed(pair.inputs, _self, pair.native, draft)
    },
    q = _self._p_defenderGoalSlots(w, actor)
  return interruptOriginalActorGoalSlots(q.handle, 3, 0, 1, {
    guard: body => draft.guard(body),
    slots: () => {
      selected()
      return _self._p_defenderGoalSlots(w, actor).slots
    },
    interrupt: (slot, priority) => {
      selected()
      const actual = _self._p_defenderGoalSlots(w, actor),
        row = actual.slots.find(row => row.slot === slot.slot),
        cell = w.plan.cells(actor.sourcePath).find(cell => cell.slot === slot.slot),
        event = w.plan.view().inFlight
      check(
        row &&
          cell &&
          event &&
          row.flags === slot.flags &&
          row.goalDepth === slot.goalDepth &&
          row.currentGoal === slot.currentGoal &&
          row.rootGoal === slot.rootGoal,
        'actual live deferred defender interruption row required',
      )
      const decision = decideOriginalActorGoalInterrupt(row, priority, 0, event.slot, actual.headers)
      if (decision.action === 'keep-header8' || decision.nativeReturn === 0) return decision.nativeReturn
      check(
        cell.lane === 'fidget' && decision.action === 'cancel-and-cleanup',
        'defender interruption requires its defining noncurrent goal cleanup adapter',
      )
      const f = _self._p_findFidget(w.fidgetsAfter, cell.key)
      check(
        f && f.actor.deref() === actor && f.state.process === null,
        'actual quiescent defender fidget interruption required',
      )
      _self._p_assertFidget(f, w.plan.cells())
      const state = interruptOriginalFidgetGoalRun(f.state, w.plan.view().clockNative)
      check(state.flags === decision.flags, 'actual native fidget interruption flags required')
      w.fidgetsAfter = animationFreeze(
        w.fidgetsAfter.map(row => (row === f ? animationFreeze({ ...f, state }) : row)),
      )
      const intent: NpcFidgetInterruption = animationFreeze({
        kind: 'projectile',
        key: f.common.key,
        stamp: f.stamp,
        projectile: p,
        context: c,
        validate,
      })
      for (let n = 0; ; n++) {
        selected()
        check(n < 128, 'defender fidget interruption callback limit reached')
        const current = _self._p_findFidget(w.fidgetsAfter, f.common.key)
        check(
          current && current.stamp === f.stamp && current.actor.deref() === actor,
          'actual retained fidget interruption allocation required',
        )
        const result = _self._p_stepNpcFidget(w, current, draft, intent)
        selected()
        const retained = w.plan.view().inFlight
        check(
          retained &&
            retained.eventId === event.eventId &&
            retained.slot === event.slot &&
            retained.generation === event.generation &&
            retained.allocationSerial === event.allocationSerial &&
            retained.dueNative === event.dueNative,
          'external fidget cleanup changed the selected projectile event',
        )
        if (result.status === 'ended') {
          check(
            !_self._p_findFidget(w.fidgetsAfter, f.common.key),
            'completed external fidget must retire its actual allocation',
          )
          return 1
        }
        check(result.status === 'continued', 'external fidget interruption must finish without scheduling')
      }
    },
  })
}

export function _m__p_joinNpcAttackSubmission(_self: AuthorityOriginalSpellWorld, w: AnimationWork, row: NpcAttackSubmission, draft: ScriptTransactionDraft): void {
  _self._p_assertNpcAttackSubmission(w, row, draft)
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    enrollment = _self._p_actorRotationEnrollments.get(row.common.subject)
  check(
    pair &&
      enrollment?.kind === 'native-impact' &&
      enrollment.actor === o.target &&
      enrollment.inputs === pair.inputs &&
      !row.joined &&
      w.npcAttackSubmissions.includes(row),
    'actual independent defender payload enrollment required',
  )
  assertAuthorityOriginalSourceAttackInputsClosed(pair.inputs, _self, pair.native, draft)
  check(
    !w.npcAttacksAfter.some(cell => cell.common.subject === row.common.subject),
    'defender already has a retained attack payload',
  )
  const cell: NpcAttackCell = animationFreeze({
    common: row.common,
    data: row.data,
    state: row.state,
    pins: row.pins,
    activeGoals: row.activeGoalContribution,
    notifications: row.notifications,
    dueNative: row.dueNative,
  })
  _self._p_assertNpcAttackCell(cell, w.plan.cells())
  w.npcAttacksAfter = animationFreeze([...w.npcAttacksAfter, cell])
  row.joined = true
}

export function _m__p_npcAttackContribution(_self: AuthorityOriginalSpellWorld, 
  data: OriginalInitializedActorGoalData,
  state: OriginalAttackGoalState,
  goal: OriginalAttackGoalId,
): 0 | 1 {
  check(data.knownWords[0x1c] === 0, 'defender frame flags require their defining Source owner')
  const current = state.frames.at(-1)
  check(current, 'defender contribution requires its current native frame')
  const header = readOriginalAttackGoalTable(goal).header,
    excluded = (state.flags & 1) !== 0 && (readOriginalAttackGoalTable(current.goal).header[4]! & 1) !== 0
  return header[1]! > 1 && header[2] === 0 && !excluded ? 1 : 0
}

export function _m__p_assertNpcAttackCell(_self: AuthorityOriginalSpellWorld, row: NpcAttackCell, cells: readonly OriginalAnimationCellView[]): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    cell = cells.find(c => c.key === row.common.key),
    actor = row.pins[0]?.actor.deref(),
    target = row.pins[1]?.actor.deref()
  check(
    pair &&
      actor === o.target &&
      (target === pair.actor || target === o.player) &&
      row.pins.length === 2 &&
      cell &&
      cell.lane === 'attack' &&
      cell.subject === actor.sourcePath &&
      cell.slot === row.common.slot &&
      cell.generation === row.common.generation &&
      cell.allocationSerial === row.common.allocationSerial,
    'actual retained defender attack allocation required',
  )
  _self._p_assertNpcAttackOperands(row)
}

export function _m__p_assertNpcAttackOperands(_self: AuthorityOriginalSpellWorld, row: NpcAttackCell): void {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = row.pins[0]?.actor.deref(),
    target = row.pins[1]?.actor.deref()
  check(
    pair &&
      actor === o.target &&
      (target === pair.actor || target === o.player) &&
      row.pins.length === 2 &&
      row.common.subject === actor.sourcePath,
    'actual captured defender operands required',
  )
  readOriginalNpcAttackLifecycle(row.state)
  check(
    row.state.actorId === actor.sourcePath && row.data.goalType === 18 && row.notifications.length === 5,
    'defender root payload changed',
  )
  check(
    row.data.self.low === row.pins[0]!.handle.low &&
      row.data.self.high === row.pins[0]!.handle.high &&
      row.data.knownWords[4] === row.pins[1]!.handle.low &&
      row.data.knownWords[5] === row.pins[1]!.handle.high,
    'defender initial operands differ from retained runtime leases',
  )
  check(
    row.activeGoals === _self._p_npcAttackContributions(row.data, row.state),
    'defender active-goal ledger differs from its retained frames',
  )
  for (const pin of row.pins) {
    const entity = pin.actor.deref()
    check(
      entity && animationApply(animationReferenceResolve, o.references, [pin.handle])?.entity === entity,
      'defender payload Reference expired',
    )
    assertManagerPlanningAllocation(
      o.manager,
      (
        animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [pin.stamp]) as
          | { stamp: EntityPlanningAllocationStamp }
          | undefined
      )?.stamp ?? pin.stamp,
      entity as unknown as Entity,
      o.manager.entities,
    )
  }
  // Retained critter notifications already own initialized IDs. Validation
  // must stay read-only while a new PC request reserves a capture commit.
  for (let i = 0; i < 5; i++) {
    const handle = animationFreeze({ low: row.data.knownWords[2 + i * 2]!, high: row.data.knownWords[3 + i * 2]! }),
      notification = row.notifications[i]!,
      actual = animationApply(fidgetPeek, o.references, [handle]) as OriginalNotificationWrites
    check(
      notification.currentHandle.low === handle.low && notification.currentHandle.high === handle.high,
      'defender notification operand changed',
    )
    const keys = Object.keys(actual.knownBytes)
    check(
      keys.length === Object.keys(notification.knownBytes).length &&
        keys.every(key => actual.knownBytes[Number(key)] === notification.knownBytes[Number(key)]),
      'defender notification differs from its actual Source identity',
    )
  }
  for (const frame of row.state.frames)
    check(
      frame.self.low === row.pins[0]!.handle.low &&
        frame.self.high === row.pins[0]!.handle.high &&
        frame.target.low === row.pins[1]!.handle.low &&
        frame.target.high === row.pins[1]!.handle.high &&
        frame.block === null &&
        frame.scratch === null &&
        frame.parent === null,
      'defender frame requires its actual operand owners',
    )
}
