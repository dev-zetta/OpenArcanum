import type { OriginalRetreatPathResult } from '../OriginalRetreatPath'
import { sourceNpcPortalTaskFlags } from '../SourceNpcPortalApproach'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../../shared/scripting/ScriptEngine'
import type Entity from '../../../shared/entity/Entity'
import Manager, {
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
  type EntityAllocationLease,
} from '../../../shared/entity/Manager'
import { readAuthorityOriginalNativeRegistration } from '../AuthorityOriginalSpellWorld'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityEntity } from '../AuthorityTypes'
import AuthorityRuntimeReferences, {
  assertAuthorityPendingProjectileReferenceOwner,
  readAuthorityPendingProjectileReference,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityPendingProjectileReference,
} from '../AuthorityRuntimeReferences'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import type { PreparedAuthorityOriginalSourceBinding } from '../AuthorityOriginalSourceRestore'
import { readAuthorityOriginalAttackPayloadRestore } from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalAttackPayloadOwners,
  readAuthorityOriginalAttackSchedulerWork,
  readAuthorityOriginalAttackCommonGoal,
  registerAuthorityOriginalSourceFidget,
  readAuthorityOriginalProjectileRegistrationWorld,
  registerAuthorityOriginalSourceProjectile,
  readAuthorityOriginalSourceProjectileSubmission,
  type AuthorityOriginalProjectileGoalSubmission,
  assertAuthorityOriginalAttackPayloadCurrent,
  captureAuthorityOriginalAttackWorldWork,
  assertAuthorityOriginalAttackWorldWork,
  releaseAuthorityOriginalAttackWorldWork,
  type AuthorityOriginalAttackWorldWorkStamp,
} from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import {
  requestAuthorityOriginalAttackNative,
  executeAuthorityOriginalAttackNative,
  readAuthorityOriginalAttackNativePlanningWorldServices,
  readAuthorityOriginalAttackNativeProjectileRecipient,
  type AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
// World/Speed pair through their defining routes after module initialization.
// An eager Speed value import would capture World routes during its own cycle.
type SpeedRoutes = Pick<
  typeof import('../AuthorityOriginalInventorySpeed'),
  | 'assertAuthorityOriginalInventorySpeedGrant'
  | 'retainAuthorityOriginalInventorySpeedGrant'
  | 'releaseAuthorityOriginalInventorySpeedGrant'
>
let speedRoutes: SpeedRoutes | null = null
function speed(): SpeedRoutes {
  if (!speedRoutes) {
    const m = require('../AuthorityOriginalInventorySpeed') as typeof import('../AuthorityOriginalInventorySpeed')
    speedRoutes = freeze({
      assertAuthorityOriginalInventorySpeedGrant: m.assertAuthorityOriginalInventorySpeedGrant,
      retainAuthorityOriginalInventorySpeedGrant: m.retainAuthorityOriginalInventorySpeedGrant,
      releaseAuthorityOriginalInventorySpeedGrant: m.releaseAuthorityOriginalInventorySpeedGrant,
    })
  }
  return speedRoutes
}
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalState,
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  interruptOriginalAttackGoalRun,
  readOriginalAttackReleaseScope,
  stageOriginalAttackInventoryFlags,
  type OriginalAttackGoalId,
  type OriginalAttackGoalState,
  type OriginalAttackGoalFrame,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalHost,
  type OriginalAttackHandle,
} from '../OriginalAttackGoalRun'
import { ORIGINAL_FIDGET_GOAL_HEADER } from '../../combat/OriginalFidget'
import { ORIGINAL_PROJECTILE_GOAL_HEADER } from '../../combat/OriginalProjectileLifecycle'
import type { OriginalProjectileStart } from '../../combat/OriginalRangedAttack'
import {
  initializeOriginalActorGoalData,
  createOriginalAttackRequestFrame,
  patchOriginalTurnGoalDirection,
  patchOriginalUseObjectGoalTarget,
  patchOriginalFleeGoalTarget,
  patchOriginalProjectileGoalOperands,
  patchOriginalProjectileGoalWeaponValue,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import { requestOriginalQueuedTurn, createOriginalQueuedRunState } from '../OriginalQueuedRun'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
} from '../OriginalActorGoalSlots'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationPhysicalScratch,
} from '../OriginalAnimationScheduler'
import type { OriginalAttackPayloadCheckpoint } from '../OriginalNativeCombatCheckpoint'
import AuthorityOriginalAttackPayload from '../AuthorityOriginalAttackPayload'
import {
  append,
  apply,
  assertDraft,
  check,
  close,
  freeze,
  isProxy,
  live,
  planningWorks,
  same,
  scope,
  setAdd,
  weakGet,
  weakSet,
  type AttackRestore,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackCommonGoal,
  type AuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackStep,
  type Cell,
  type Pin,
  type Pins,
  type PlanningWork,
  type Scope,
  type Work,
} from './support'
import {
  payloadAllocationLease,
  payloadMutationCallback,
  payloadPlanningAssert,
  payloadRecipientCleanup,
  type AttackRestoreOperation,
} from '../AuthorityOriginalAttackPayload'

export function _m__p_advance(_self: AuthorityOriginalAttackPayload, w: Work): Readonly<{ status: 'continued' | 'scheduled' | 'ended'; operation: string | number | null }> {
  const c = _self._p_cell(w),
    selected = w.scheduler.selected()
  check(
    selected?.continuation &&
      selected.key === c.common.key &&
      selected.subject === c.state.actorId &&
      selected.lane === 'attack',
    'actual selected Attack event required',
  )
  check(
    (c.state.process?.eventMs ?? c.state.dueNative) === selected.dueNative,
    'Attack payload/native event deadline differs',
  )
  const p = c.state.process,
    result = stepOriginalAttackGoalRun(
      c.state,
      p?.animationMs ?? w.scheduler.clock.clockNative,
      p?.scheduleBase ?? 'current',
      _self._p_host(w),
    )
  w.lastOperation = result.operation
  _self._p_replace(w, freeze({ ...c, state: result.state }))
  const scratch = w.scheduler.readScratch(c.common.key)
  if (scratch.frameIntervalMs !== result.state.frameIntervalMs)
    w.scheduler.stageScratch(c.common.key, { ...scratch, frameIntervalMs: result.state.frameIntervalMs })
  if (result.status === 'scheduled') {
    w.scheduler.schedule(c.common.key, result.state.dueNative)
    w.scheduler.finishEvent(c.common.key)
  } else if (result.status === 'ended') {
    const idle = w.postFidget
    check(
      !idle ||
        (idle === c &&
          result.operation === 'post-interrupt' &&
          !result.state.active &&
          result.state.process === null),
      'idle continuation differs from actual retired event',
    )
    w.scheduler.finishEvent(c.common.key)
    _self._p_retireCell(w, c)
    w.postFidget = null
    if (idle) {
      check(w.scheduler.selected() === null && !w.after.cell, 'old Native event must retire before idle constructor')
      const added = _self._p_invoke(w, 'request', null, null, null, null, undefined, -1, null, true)
      check(added === 0 || added === 1, 'original idle request result required')
      if (added === 1) check(!_self._p_cell(w).pendingInitial, 'complete original idle insertion required')
    }
  }
  return freeze({
    status: result.status === 'continued' ? 'continued' : result.status === 'scheduled' ? 'scheduled' : 'ended',
    operation: result.operation,
  })
}

export function _m__p_recipientEvent(_self: AuthorityOriginalAttackPayload, w: Work): OriginalAnimationDispatch {
  const proof = _self._p_externalCleanup
  check(proof?.work === w && proof.recipient, 'actual recipient cancellation required')
  const o = _self._p_owners(),
    invocation = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityNpcRecipientFleeInvocation(o.world, _self, w.draft),
    event = w.scheduler.selected(),
    expected = proof.recipient.event,
    cell = w.scheduler.cell(proof.recipient.cell.key),
    before = proof.recipient.cell
  check(
    invocation.actor === o.actor &&
      event &&
      event.key !== proof.cell.common.key &&
      event.key === expected.key &&
      event.eventId === expected.eventId &&
      cell.key === before.key &&
      cell.slot === before.slot &&
      cell.generation === before.generation &&
      cell.allocationSerial === before.allocationSerial &&
      cell.subject === before.subject &&
      cell.lane === before.lane &&
      event.dueNative === expected.dueNative &&
      event.subject === expected.subject &&
      event.lane === expected.lane &&
      event.continuation === true &&
      invocation.selected.key === event.key &&
      invocation.selected.eventId === event.eventId &&
      invocation.selectedCell.key === cell.key,
    'recipient cancellation changed the selected attacker event',
  )
  return event
}

export function _m__p_drainCancellation(_self: AuthorityOriginalAttackPayload, w: Work): void {
  for (let i = 0; i < 32; i++) {
    const c = _self._p_cell(w)
    if (!c.state.process) {
      check(!c.state.active, 'interruption did not terminate')
      break
    }
    if (_self._p_externalCleanup?.recipient) _self._p_recipientEvent(w)
    const p = c.state.process,
      result = stepOriginalAttackGoalRun(c.state, p.animationMs, p.scheduleBase, _self._p_host(w))
    _self._p_replace(w, freeze({ ...c, state: result.state }))
    if (_self._p_externalCleanup?.recipient) _self._p_recipientEvent(w)
    if (result.status === 'ended') {
      if (!_self._p_externalCleanup?.recipient)
        check(!w.scheduler.selected(), 'external interruption cannot free an executing event')
      _self._p_retireCell(w, c)
      if (_self._p_externalCleanup?.recipient) _self._p_recipientEvent(w)
      return
    }
  }
  check(w.after.cell === null, 'bounded native cancellation did not finish')
}

export function _m_stepSelected(_self: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft): AuthorityOriginalAttackStep {
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'Attack payload is reserved for restore',
  )
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(!_self._p_busy, 'Attack dispatch is not reentrant')
    _self._p_busy = true
    try {
      return _self._p_advance(_self._p_work(draft))
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_cancel(_self: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft): void {
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'Attack payload is reserved for restore',
  )
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(!_self._p_busy, 'Attack cancellation is not reentrant')
    _self._p_busy = true
    try {
      const w = _self._p_work(draft)
      check(
        !_self._p_externalCleanup && !w.scheduler.selected(),
        'external Attack cleanup requires an unselected scheduler boundary',
      )
      if (w.after.cell) _self._p_externalCleanup = freeze({ work: w, cell: w.after.cell })
      _self._p_interrupt(w, o.actor.sourcePath, 3)
    } finally {
      _self._p_externalCleanup = null
      _self._p_busy = false
    }
  })
}

export function _m_prepareFinalizedWorld(_self: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft): PreparedScriptParticipant | undefined {
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'Attack payload is reserved for restore',
  )
  const w = _self._p_pending
  if (!w) return undefined
  check(w.draft === draft && !_self._p_busy && !_self._p_current, 'finish actual native operation before finalization')
  assertScriptFinalizingDraft(_self._p_owners().scripts.engine, draft)
  check(!w.after.cell?.pendingInitial && !w.postFidget, 'incomplete native registration or idle tail')
  _self._p_review(w, 'preparing')
  w.after = freeze({ ...w.after, revision: w.before.revision + 1 })
  w.phase = 'sealed'
  const call = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
    if (name === 'discard') {
      if (_self._p_pending === w) {
        check(w.phase !== 'applied', 'undo payload first')
        _self._p_release(w, false)
      }
      return
    }
    if (name === 'preflightApply' || name === 'apply') {
      _self._p_review(w, 'sealed')
      if (name === 'apply') {
        check(w.guardApplied, 'actual enlisted Attack guard required')
        _self._p_state = w.after
        w.phase = 'applied'
      }
      return
    }
    if (name === 'publish') {
      _self._p_review(w, 'applied')
      _self._p_release(w, true)
      return
    }
    check(_self._p_pending === w && (w.phase === 'sealed' || w.phase === 'applied'), 'payload undo phase changed')
    if (name === 'rollback') {
      _self._p_state = w.before
      w.phase = 'undone'
    }
  }
  return freeze({
    rollbackBarrier: true,
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => call('discard'),
  })
}

export function _m_privateSlot(_self: AuthorityOriginalAttackPayload, draft?: ScriptTransactionDraft): AuthorityOriginalAttackCommonGoal | null {
  const w = _self._p_pending
  check(!w || (draft === w.draft && w.phase === 'preparing'), 'ordinary Attack observation while pending')
  const c = w ? w.after.cell : _self._p_state.cell
  if (!c) return null
  const active = _self._p_current?.context?.state ?? c.state
  return freeze({
    cell: c.common,
    flags: active.flags,
    depth: active.frames.length - 1,
    rootGoal: active.frames[0]?.goal ?? -1,
    currentGoal: active.frames[active.frames.length - 1]?.goal ?? -1,
  })
}

export function _m_notifyInventory(_self: AuthorityOriginalAttackPayload, 
  grant: AuthorityOriginalInventorySpeedGrant,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const o = _self._p_owners()
  speed().assertAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, true)
  return draft.guard(() => {
    const b = _self._p_current
    check(
      actor === o.actor &&
        b?.active &&
        b.kind === 'callback' &&
        b.port === 'release' &&
        b.context &&
        _self._p_pending === b.work &&
        b.work.draft === draft &&
        b.work.phase === 'preparing',
      'inventory notification is not this actual release Work',
    )
    _self._p_assertInvocation(b)
    const c = _self._p_cell(b.work),
      event = b.work.scheduler.selected()
    check(event?.continuation && event.key === c.common.key, 'release event changed')
    const numeric = readOriginalAttackReleaseScope(b.context)
    speed().retainAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, b.work.token)
    apply(setAdd, b.work.grants, [grant])
    stageOriginalAttackInventoryFlags(numeric, b.context)
    speed().assertAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, true)
    _self._p_assertInvocation(b)
  })
}

export function _m_capturePlanningWork(_self: AuthorityOriginalAttackPayload, b: Scope): AuthorityOriginalAttackPayloadPlanningWork {
  apply(payloadMutationCallback, _self, [b])
  const w = b.work,
    c = _self._p_cell(w),
    world = live(_self._p_world)
  check(world, 'World expired')
  const worldWork = captureAuthorityOriginalAttackWorldWork(world, _self, w.scheduler, w.draft),
    cap = freeze({}) as AuthorityOriginalAttackPayloadPlanningWork
  apply(weakSet, planningWorks, [
    cap,
    {
      owner: new WeakRef(_self),
      native: new WeakRef(b.native),
      world: new WeakRef(world),
      work: new WeakRef(w),
      draft: new WeakRef(w.draft),
      origin: 'callback',
      common: new WeakRef(c.common.key),
      worldWork,
      slot: c.common.slot,
      generation: c.common.generation,
      allocationSerial: c.common.allocationSerial,
      actorId: c.state.actorId,
    } satisfies PlanningWork,
  ])
  return cap
}

export function _m_captureRequestPlanningWork(_self: AuthorityOriginalAttackPayload, b: Scope): AuthorityOriginalAttackPayloadPlanningWork {
  _self._p_assertInvocation(b)
  check(
    b.active &&
      b.kind === 'request' &&
      (b.retreatPlanning !== null) !== (b.portalPermission !== null) &&
      b.work.scheduler.selected() === null,
    'actual unselected Native planning request required',
  )
  const world = live(_self._p_world)
  check(world, 'World expired')
  const w = b.work,
    worldWork = captureAuthorityOriginalAttackWorldWork(world, _self, w.scheduler, w.draft),
    cap = freeze({}) as AuthorityOriginalAttackPayloadPlanningWork
  apply(weakSet, planningWorks, [
    cap,
    {
      owner: new WeakRef(_self),
      native: new WeakRef(b.native),
      world: new WeakRef(world),
      work: new WeakRef(w),
      draft: new WeakRef(w.draft),
      origin: 'request',
      common: null,
      worldWork,
      slot: -1,
      generation: -1,
      allocationSerial: -1,
      actorId: _self._p_owners().actor.sourcePath,
    } satisfies PlanningWork,
  ])
  return cap
}

export function _m_assertPlanningWork(_self: AuthorityOriginalAttackPayload, 
  cap: AuthorityOriginalAttackPayloadPlanningWork,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  rewound: boolean,
): void {
  const r =
      cap && typeof cap === 'object' && !isProxy(cap)
        ? (apply(weakGet, planningWorks, [cap]) as PlanningWork | undefined)
        : undefined,
    w = r && live(r.work)
  check(
    r &&
      w &&
      live(r.owner) === _self &&
      live(r.native) === native &&
      live(r.world) === world &&
      live(r.draft) === draft &&
      !_self._p_closed &&
      live(_self._p_world) === world,
    'foreign or retired payload planning Work',
  )
  const o = _self._p_owners()
  check(o.native === native, 'payload planning Native pair changed')
  if (rewound)
    check(
      (_self._p_pending === w || _self._p_pending === null) &&
        (w.phase === 'undone' || w.phase === 'discarded') &&
        _self._p_state === w.before,
      'payload planning Work is not actually rewound',
    )
  else
    check(
      _self._p_pending === w &&
        (w.phase === 'preparing' || w.phase === 'sealed' || w.phase === 'applied') &&
        _self._p_state === (w.phase === 'applied' ? w.after : w.before),
      'payload planning Work private prefix changed',
    )
  if (r.origin === 'callback') {
    check(r.common, 'callback planning requires its actual allocation')
    const key = live(r.common),
      c =
        w.before.cell?.common.key === key
          ? w.before.cell
          : w.after.cell?.common.key === key
            ? w.after.cell
            : w.retiredCells.find(row => row.common.key === key)
    check(
      c &&
        key &&
        c.common.key === key &&
        c.common.slot === r.slot &&
        c.common.generation === r.generation &&
        c.common.allocationSerial === r.allocationSerial &&
        c.state.actorId === r.actorId,
      'payload planning allocation changed',
    )
    if (w.after.cell && w.after.cell.common.key !== key)
      check(
        w.retiredCells.some(row => row.common.key === key),
        'payload planning changed physical allocation without genuine retirement',
      )
  } else
    check(
      r.origin === 'request' && r.common === null && r.actorId === o.actor.sourcePath,
      'actual request planning role changed',
    )
  assertAuthorityOriginalAttackWorldWork(world, r.worldWork, _self, w.scheduler, draft, rewound)
  check(
    !_self._p_closed && live(_self._p_world) === world && o.native === native,
    'payload planning metadata retired during close',
  )
}

export function _m_planningWorkRollbackPhase(_self: AuthorityOriginalAttackPayload, 
  cap: AuthorityOriginalAttackPayloadPlanningWork,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): 'uninstalled' | 'rewound' {
  const row =
      cap && typeof cap === 'object' && !isProxy(cap)
        ? (apply(weakGet, planningWorks, [cap]) as PlanningWork | undefined)
        : undefined,
    w = row && live(row.work)
  check(
    row &&
      w &&
      live(row.owner) === _self &&
      live(row.native) === native &&
      live(row.world) === world &&
      live(row.draft) === draft,
    'actual retained Payload planning work required',
  )
  const phase = w.phase
  check(
    phase === 'sealed' || phase === 'undone' || phase === 'discarded',
    'Payload planning Work has no reversible phase',
  )
  apply(payloadPlanningAssert, _self, [cap, native, world, draft, phase !== 'sealed'])
  if (phase !== 'sealed') return 'rewound'
  check(
    _self._p_pending === w && w.phase === 'sealed' && _self._p_state === w.before,
    'actual uninstalled Payload prefix required',
  )
  const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  routes.assertAuthorityOriginalAttackWorldWorkUninstalled(world, row.worldWork, _self, w.scheduler, draft)
  return 'uninstalled'
}

export function _m_assertMutationCallback(_self: AuthorityOriginalAttackPayload, b: Scope): void {
  _self._p_assertInvocation(b)
  const o = _self._p_owners(),
    w = b.work,
    c = _self._p_cell(w),
    event = w.scheduler.selected()
  check(
    b.active &&
      _self._p_current === b &&
      _self._p_pending === w &&
      w.phase === 'preparing' &&
      _self._p_busy &&
      b.kind === 'callback' &&
      b.context &&
      b.context.state.process?.origin !== 'budget' &&
      b.context.state.frames[b.context.depth] === b.context.frame &&
      b.context.state.actorId === c.state.actorId &&
      event?.continuation &&
      event.key === c.common.key &&
      event.lane === 'attack' &&
      event.subject === c.state.actorId &&
      b.native === o.native &&
      b.world === o.world,
    'actor mutation requires this exact live selected native Attack callback',
  )
}

export function _m_assertBudgetMutationCallback(_self: AuthorityOriginalAttackPayload, b: Scope): void {
  _self._p_assertInvocation(b)
  const o = _self._p_owners(),
    w = b.work,
    c = _self._p_cell(w),
    event = w.scheduler.selected(),
    context = b.context,
    p = context?.state.process,
    before = c.state.process
  check(
    b.active &&
      _self._p_current === b &&
      _self._p_pending === w &&
      w.phase === 'preparing' &&
      _self._p_busy &&
      b.kind === 'callback' &&
      context &&
      p &&
      before &&
      p.origin === 'budget' &&
      p.callbacks === 101 &&
      context.state.active &&
      context.state.frames[context.depth] === context.frame &&
      context.state.actorId === c.state.actorId &&
      event?.continuation &&
      event.key === c.common.key &&
      event.lane === 'attack' &&
      event.subject === c.state.actorId &&
      b.native === o.native &&
      b.world === o.world,
    'budget retirement requires its actual private event reservation',
  )
  if (b.port === 'budgetInterrupt') {
    check(
      before.origin === 'event' &&
        before.phase === 'callback' &&
        before.callbacks === 100 &&
        p.phase === 'callback' &&
        context.depth === context.state.frames.length - 1 &&
        c.state.currentState === context.state.currentState &&
        c.state.frames[context.depth]?.goal === context.frame.goal &&
        context.state.flags === c.state.flags,
      'budget retirement must follow the actual100-callback boundary',
    )
  } else {
    check(
      (b.port === 'cleanupRoot' || b.port === 'cleanupMotion' || b.port === 'cleanupTurn') &&
        before.origin === 'budget' &&
        before.callbacks === 101 &&
        before.phase === 'reverse-cleanup' &&
        p.phase === 'reverse-cleanup' &&
        before.cleanupIndex === context.depth &&
        p.cleanupIndex === context.depth - 1 &&
        c.state.frames[context.depth]?.goal === context.frame.goal &&
        (c.state.flags & 3) === 3 &&
        (context.state.flags & 3) === 3,
      'budget cleanup requires its actual private reverse-cleanup boundary',
    )
  }
}

export function _m_assertExternalCleanupCallback(_self: AuthorityOriginalAttackPayload, b: Scope): void {
  _self._p_assertInvocation(b)
  const proof = _self._p_externalCleanup,
    o = _self._p_owners(),
    w = b.work,
    c = _self._p_cell(w)
  if (proof?.recipient) {
    check(apply(payloadRecipientCleanup, _self, [b]), 'actual recipient cleanup role required')
    return
  }
  check(
    proof &&
      proof.work === w &&
      proof.cell.common.key === c.common.key &&
      b.active &&
      _self._p_current === b &&
      _self._p_pending === w &&
      _self._p_busy &&
      b.kind === 'callback' &&
      b.context &&
      b.context.state.process?.origin === 'external' &&
      (b.port === 'cleanupRoot' || b.port === 'cleanupMotion' || b.port === 'cleanupTurn') &&
      !w.scheduler.selected() &&
      b.context.state.frames[b.context.depth] === b.context.frame &&
      b.context.state.actorId === c.state.actorId &&
      b.native === o.native &&
      b.world === o.world,
    'actor cleanup requires this actual private external cancellation',
  )
}

export function _m_recipientCleanupCallback(_self: AuthorityOriginalAttackPayload, b: Scope): boolean {
  _self._p_assertInvocation(b)
  const proof = _self._p_externalCleanup
  if (!proof?.recipient) return false
  const w = b.work,
    c = _self._p_cell(w),
    o = _self._p_owners()
  check(
    proof.work === w &&
      proof.cell.common.key === c.common.key &&
      b.active &&
      b.kind === 'callback' &&
      _self._p_current === b &&
      _self._p_busy &&
      c.state.process?.origin === 'external' &&
      ((b.port === 'rawInterruptMode' && !b.context) ||
        (b.context?.state.process?.origin === 'external' &&
          (b.port === 'cleanupRoot' || b.port === 'cleanupMotion' || b.port === 'cleanupTurn'))) &&
      b.native === o.native &&
      b.world === o.world,
    'actual recipient external cleanup callback required',
  )
  _self._p_recipientEvent(w)
  return true
}

export function _m_status(_self: AuthorityOriginalAttackPayload): Readonly<{
  active: boolean
  pending: boolean
  revision: number
  activeGoals: number
  slot: number | null
  allocationSerial: number | null
  rootGoal: number | null
  flags: number | null
  dueNative: number | null
}> {
  _self._p_owners()
  const c = _self._p_state.cell
  return freeze({
    active: c !== null,
    pending: _self._p_pending !== null,
    revision: _self._p_state.revision,
    activeGoals: _self._p_state.activeGoals,
    slot: c?.common.slot ?? null,
    allocationSerial: c?.common.allocationSerial ?? null,
    rootGoal: c?.state.frames[0]?.goal ?? null,
    flags: c?.state.flags ?? null,
    dueNative: c?.state.dueNative ?? null,
  })
}

export function _m_checkpointState(_self: AuthorityOriginalAttackPayload): OriginalAttackPayloadCheckpoint {
  check(!_self._p_registration, 'finish Source registration before Attack capture')
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'finish Attack restore before checkpoint capture',
  )
  const owners = _self._p_owners(),
    before = _self._p_state
  check(
    !_self._p_pending && !_self._p_busy && !_self._p_current && !_self._p_externalCleanup,
    'finish Attack transaction before checkpoint capture',
  )
  const c = before.cell
  _self._p_pins(c?.pins)
  const goal = c
    ? freeze({
        cell: freeze({
          slot: c.common.slot,
          generation: c.common.generation,
          allocationSerial: c.common.allocationSerial,
          lane: c.common.lane,
          subject: c.common.subject,
        }),
        state: readOriginalAttackGoalState(c.state),
        targetId: c.targetId,
        operands: freeze(
          c.pins.rows.map(p => freeze({ id: p.path, handle: freeze({ low: p.handle.low, high: p.handle.high }) })),
        ),
        pendingInitial: c.pendingInitial,
        goalFlags: c.goalFlags,
      })
    : null
  const after = _self._p_owners()
  _self._p_pins(c?.pins)
  check(
    _self._p_state === before &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_current &&
      after.world === owners.world &&
      after.native === owners.native &&
      after.actor === owners.actor &&
      after.references === owners.references,
    'Attack checkpoint changed during capture',
  )
  return freeze({ revision: before.revision, activeGoals: before.activeGoals, goal })
}

export function _m_prepareRestoreBinding(_self: AuthorityOriginalAttackPayload, generation: AuthorityOriginalSourceRestoreGeneration): PreparedAuthorityOriginalSourceBinding {
  check(!_self._p_registration, 'Source registration reserves Attack operands')
  check(
    !_self._p_restore &&
      !_self._p_restorePreparing &&
      !_self._p_restoreTransitioning &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_current &&
      !_self._p_externalCleanup &&
      !_self._p_closed,
    'quiescent Attack payload required for restore',
  )
  const token = freeze({})
  _self._p_restorePreparing = token
  try {
    const o = _self._p_owners(),
      before = _self._p_state,
      r = readAuthorityOriginalAttackPayloadRestore(o.world, _self, generation, 'before'),
      image = r.image,
      g = image.goal
    check(
      r.source.references === o.references && image.activeGoals <= 8 && !g?.pendingInitial,
      'incomplete or excessive native Attack registration',
    )
    _self._p_pins(before.cell?.pins)
    let common: OriginalAnimationCellView | null = null
    if (g) {
      for (const cell of r.cells)
        if (cell.lane === 'attack' && cell.subject === o.actor.sourcePath) {
          check(common === null, 'duplicate restored Attack cell')
          common = cell
        }
      check(
        common &&
          common.slot === g.cell.slot &&
          common.generation === g.cell.generation &&
          common.allocationSerial === g.cell.allocationSerial &&
          common.key !== before.cell?.common.key,
        'fresh actual common Attack restore key required',
      )
    } else
      check(
        !r.cells.some(cell => cell.lane === 'attack' && cell.subject === o.actor.sourcePath),
        'idle Attack image has its own common cell',
      )
    const operands: AttackRestore['operands'][number][] = [],
      seen = new Set<string>()
    for (const saved of g?.operands ?? []) {
      check(!seen.has(saved.id), 'duplicate native retained operand')
      seen.add(saved.id)
      const found = r.references.find(row => row.id === saved.id)
      check(
        found && same(found.handle, saved.handle),
        'saved retained operand differs from genuine Reference candidate',
      )
      const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
        r.source.allocations,
        o.references,
        o.manager,
        r.source.registry,
        found.actor,
        'before',
        r.source.registration,
      )
      check(
        row?.actor === found.actor && row.row.active && same(row.row.handle, saved.handle),
        'actual active retained operand required',
      )
      const lease = apply(payloadAllocationLease, o.manager, [found.actor]) as EntityAllocationLease
      append(operands, freeze({ entity: found.actor, path: saved.id, handle: saved.handle, lease }))
    }
    const target = g?.targetId ? (operands.find(row => row.path === g.targetId)?.entity ?? null) : null
    check(
      !g || (operands.some(row => row.entity === o.actor) && (!g.targetId || target)),
      'restored actor/target pins required',
    )
    check(
      _self._p_restorePreparing === token && !_self._p_restore && !_self._p_pending && _self._p_state === before,
      'Attack changed during restore preparation',
    )
    _self._p_restore = {
      token,
      generation,
      before,
      image,
      common,
      operands: freeze(operands),
      target,
      after: null,
      phase: 'prepared',
    }
  } finally {
    if (_self._p_restorePreparing === token) _self._p_restorePreparing = null
  }
  const owner = new WeakRef(_self),
    step = (operation: AttackRestoreOperation) => {
      const value = live(owner)
      check(value, 'Attack restore owner expired')
      value._p_restoreStep(token, operation)
    }
  return freeze({
    preflightApply: () => step('preflightApply'),
    apply: () => step('apply'),
    preflightRollback: () => step('preflightRollback'),
    rollback: () => step('rollback'),
    rollbackComplete: () => step('rollbackComplete'),
    publish: () => step('publish'),
    discard: () => step('discard'),
  })
}

export function _m__p_restoreStep(_self: AuthorityOriginalAttackPayload, token: object, operation: AttackRestoreOperation): void {
  check(!_self._p_restorePreparing && !_self._p_restoreTransitioning, 'Attack restore transition is nonreentrant')
  _self._p_restoreTransitioning = true
  try {
    const w = _self._p_restore
    if (!w) {
      check(operation === 'discard' && _self._p_retiredRestores.has(token), 'Attack restore expired')
      return
    }
    check(w.token === token, 'foreign Attack restore')
    const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
        const o = _self._p_owners(),
          r = readAuthorityOriginalAttackPayloadRestore(o.world, _self, w.generation, phase)
        check(
          r.image === w.image &&
            _self._p_state === (w.phase === 'applied' ? w.after : w.before) &&
            !_self._p_pending &&
            !_self._p_busy &&
            !_self._p_current,
          'Attack restore private prefix changed',
        )
        if (phase === 'before' || phase === 'installed')
          for (const operand of w.operands) {
            const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
              r.source.allocations,
              o.references,
              o.manager,
              r.source.registry,
              operand.entity,
              phase,
              r.source.registration,
            )
            check(
              row?.actor === operand.entity && row.row.active && same(row.row.handle, operand.handle),
              'Attack restore Reference candidate changed',
            )
          }
        if (phase === 'installed' || phase === 'publication')
          check(
            !w.common || r.cells.some(cell => cell.key === w.common!.key),
            'restored Attack key lost actual common membership',
          )
        if (w.phase === 'applied') _self._p_pins(w.after?.cell?.pins)
        else if (phase === 'before' || phase === 'rollback-complete') _self._p_pins(w.before.cell?.pins)
        return o
      },
      release = (published: boolean) => {
        if (!published && w.after?.cell) _self._p_disposePins(w.after.cell.pins)
        if (published && w.before.cell && w.before.cell.pins !== w.after?.cell?.pins)
          _self._p_disposePins(w.before.cell.pins)
        _self._p_retiredRestores.add(token)
        _self._p_restore = null
      }
    if (operation === 'preflightApply') {
      check(w.phase === 'prepared', 'Attack restore apply replay')
      review('before')
      return
    }
    if (operation === 'apply') {
      check(w.phase === 'prepared', 'Attack restore apply replay')
      const o = review('installed'),
        rows: Pin[] = [],
        stamps: EntityPlanningAllocationStamp[] = []
      try {
        for (const operand of w.operands) {
          const stamp = captureManagerPlanningAllocationFromLease(
            o.manager,
            operand.entity as unknown as Entity,
            o.manager.entities,
            operand.lease,
          )
          append(stamps, stamp)
          append(
            rows,
            freeze({
              entity: new WeakRef(operand.entity),
              id: operand.entity.id,
              path: operand.path,
              handle: operand.handle,
              stamp,
            }),
          )
        }
        const g = w.image.goal,
          pins: Pins = { rows: freeze(rows), disposed: false },
          cell: Cell | null = g
            ? freeze({
                common: w.common!,
                state: g.state,
                target: w.target ? new WeakRef(w.target) : null,
                targetId: g.targetId,
                pins,
                pendingInitial: false,
                goalFlags: 0,
              })
            : null
        if (cell) _self._p_pins(pins)
        w.after = freeze({ revision: w.image.revision, activeGoals: w.image.activeGoals, cell })
        _self._p_state = w.after
        w.phase = 'applied'
      } catch (error) {
        for (const stamp of stamps) disposeManagerPlanningAllocation(o.manager, stamp)
        throw error
      }
      return
    }
    if (operation === 'preflightRollback') {
      check(w.phase !== 'undone', 'Attack restore undo replay')
      if (w.phase === 'applied') review('installed')
      return
    }
    if (operation === 'rollback') {
      check(w.phase !== 'undone', 'Attack restore undo replay')
      if (w.phase === 'applied') review('installed')
      _self._p_state = w.before
      w.phase = 'undone'
      return
    }
    if (operation === 'rollbackComplete') {
      check(w.phase === 'undone', 'Attack restore outer undo required')
      review('rollback-complete')
      release(false)
      return
    }
    if (operation === 'publish') {
      check(w.phase === 'applied', 'Attack restore publication before apply')
      review('publication')
      release(true)
      return
    }
    if (w.phase === 'undone') return
    check(w.phase === 'prepared', 'undo Attack restore before discard')
    // Outer placement/registration/Resources may already be installed when
    // the derived commit never starts. No payload or pins were installed:
    // release only our unused reservation, without a stale Source read.
    check(
      _self._p_state === w.before &&
        w.after === null &&
        !_self._p_pending &&
        !_self._p_busy &&
        !_self._p_current &&
        !_self._p_closed,
      'prepared Attack restore private prefix changed',
    )
    release(false)
  } finally {
    _self._p_restoreTransitioning = false
  }
}

export function _m_assertCanDispose(_self: AuthorityOriginalAttackPayload): void {
  check(
    !_self._p_registration &&
      !_self._p_restore &&
      !_self._p_restorePreparing &&
      !_self._p_restoreTransitioning &&
      !_self._p_busy &&
      !_self._p_pending &&
      !_self._p_current,
    'finish Attack operation and rollback/discard before disposal',
  )
}

export function _m_readProjectileRegistration(_self: AuthorityOriginalAttackPayload, 
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  value: object,
  draft: ScriptTransactionDraft,
  submitted: boolean,
) {
  const b = scope(token, native, world, draft, 'callback')
  check(live(b.owner) === _self, 'foreign projectile registration owner')
  return _self._p_projectileRegistration(b, value, submitted)
}
