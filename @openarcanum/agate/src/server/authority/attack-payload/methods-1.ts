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
  create,
  deref,
  fail,
  fidgetGoals,
  freeze,
  goals,
  handleFor,
  integer,
  isProxy,
  live,
  movementGoals,
  nullHandle,
  projectileGoals,
  resolve,
  same,
  scope,
  scopes,
  setClear,
  setEach,
  weakDelete,
  weakGet,
  weakSet,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackPort,
  type AuthorityOriginalAttackRequest,
  type Cell,
  type FidgetGoal,
  type Goal,
  type Pin,
  type Pins,
  type ProjectileGoal,
  type Scope,
  type Work,
} from './support'
import {
  payloadAllocationLease,
} from '../AuthorityOriginalAttackPayload'

export function _m__p_pins(_self: AuthorityOriginalAttackPayload, pins: Pins | undefined): void {
  if (!pins) return
  check(!pins.disposed, 'retained native operands disposed')
  const o = _self._p_owners(),
    registry = o.manager.entities
  for (let i = 0; i < pins.rows.length; i++) {
    const p = pins.rows[i]!,
      e = live(p.entity)
    check(e && e.id === p.id && e.sourcePath === p.path, 'retained operand identity changed')
    assertManagerPlanningAllocation(
      o.manager,
      (apply(weakGet, _self._p_pinRegistrations, [p.stamp]) as { stamp: EntityPlanningAllocationStamp } | undefined)
        ?.stamp ?? p.stamp,
      e as unknown as Entity,
      registry,
    )
    const row = apply(resolve, o.references, [p.handle])
    check(row?.entity === e && same(row.handle, p.handle), 'retained native Reference changed')
  }
  const after = _self._p_owners()
  check(
    after.world === o.world &&
      after.native === o.native &&
      after.actor === o.actor &&
      after.manager === o.manager &&
      after.references === o.references &&
      after.scripts === o.scripts &&
      after.map === o.map,
    'World binding tuple changed',
  )
  for (let i = 0; i < pins.rows.length; i++) {
    const p = pins.rows[i]!,
      e = live(p.entity)
    check(e, 'operand expired')
    assertManagerPlanningAllocation(
      o.manager,
      (apply(weakGet, _self._p_pinRegistrations, [p.stamp]) as { stamp: EntityPlanningAllocationStamp } | undefined)
        ?.stamp ?? p.stamp,
      e as unknown as Entity,
      registry,
    )
  }
}

export function _m__p_capture(_self: AuthorityOriginalAttackPayload, w: Work, target: AuthorityEntity | null): Pins {
  const o = _self._p_owners(),
    selected: AuthorityEntity[] = target && target !== o.actor ? [o.actor, target] : [o.actor],
    stamps: EntityPlanningAllocationStamp[] = [],
    rows: Pin[] = []
  try {
    for (let i = 0; i < selected.length; i++) {
      const entity = selected[i]!
      check(!isProxy(entity) && entity.map === o.map, 'actual same-map operand required')
      append(stamps, captureManagerPlanningAllocation(o.manager, entity as unknown as Entity, o.manager.entities))
    }
    for (let i = 0; i < selected.length; i++) {
      const entity = selected[i]!,
        h = apply(handleFor, o.references, [entity])
      check(h, 'active native operand required')
      const r = apply(resolve, o.references, [h])
      check(r?.entity === entity, 'native operand resolution changed')
      append(
        rows,
        freeze({
          entity: new WeakRef(entity),
          id: entity.id,
          path: entity.sourcePath,
          handle: freeze({ low: h.low, high: h.high }),
          stamp: stamps[i]!,
        }),
      )
    }
    const pins: Pins = { rows: freeze(rows), disposed: false }
    _self._p_pins(pins)
    append(w.newPins, pins)
    return pins
  } catch (error) {
    const errors: unknown[] = [error]
    for (let i = 0; i < stamps.length; i++)
      try {
        disposeManagerPlanningAllocation(o.manager, stamps[i]!)
      } catch (e) {
        append(errors, e)
      }
    if (errors.length > 1) throw new AggregateError(errors, 'Attack operand capture/cleanup failed')
    throw error
  }
}

export function _m__p_disposePins(_self: AuthorityOriginalAttackPayload, p: Pins): void {
  if (p.disposed) return
  p.disposed = true
  const o = _self._p_owners(),
    errors: unknown[] = []
  for (let i = 0; i < p.rows.length; i++)
    try {
      const key = p.rows[i]!.stamp,
        current = apply(weakGet, _self._p_pinRegistrations, [key]) as
          | { stamp: EntityPlanningAllocationStamp }
          | undefined
      if (current) disposeManagerPlanningAllocation(o.manager, current.stamp)
      apply(weakDelete, _self._p_pinRegistrations, [key])
      disposeManagerPlanningAllocation(o.manager, key)
    } catch (e) {
      append(errors, e)
    }
  if (errors.length) throw new AggregateError(errors, 'Attack operand cleanup failed')
}

export function _m_prepareProjectileRegistrationPins(_self: AuthorityOriginalAttackPayload, 
  world: AuthorityOriginalSpellWorld,
  grant: import('../AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration,
  transactions: import('../AuthorityItemTransactions').default,
  draft: ScriptTransactionDraft,
) {
  const o = _self._p_owners(),
    w = _self._p_pending
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  const context = readAuthorityOriginalProjectileRegistrationWorld(world, grant, transactions, draft)
  check(
    o.world === world &&
      w &&
      w.draft === draft &&
      w.phase === 'preparing' &&
      w.after.cell &&
      w.before.cell?.pins === w.after.cell.pins,
    'actual surviving firing operand set required',
  )
  const pins = w.after.cell.pins
  _self._p_pins(pins)
  const rows = pins.rows.map(p => {
    const entity = live(p.entity)
    check(entity, 'actual registration operand required')
    return {
      pin: p,
      entity,
      before: apply(weakGet, _self._p_pinRegistrations, [p.stamp]) as
        | { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp }
        | undefined,
      lease: apply(payloadAllocationLease, o.manager, [entity]) as ReturnType<Manager['captureEntityAllocation']>,
      after: undefined as { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp } | undefined,
    }
  })
  let applied = false,
    terminal = false
  const close = () => {
    check(!terminal, 'projectile operand registration retired')
    const c = readAuthorityOriginalProjectileRegistrationWorld(world, grant, transactions, draft)
    check(
      c.registration === context.registration && c.registry === context.registry,
      'projectile operand registration changed',
    )
  }
  return freeze({
    preflightApply: () => {
      close()
      check(!applied, 'projectile operand registration replay')
      _self._p_pins(pins)
    },
    apply: () => {
      close()
      check(!applied && o.manager.entities === context.registry, 'actual registered operand world required')
      const made: typeof rows = []
      try {
        for (const r of rows) {
          check(
            apply(resolve, o.references, [r.pin.handle])?.entity === r.entity,
            'registered operand Reference differs',
          )
          const stamp = captureManagerPlanningAllocationFromLease(
            o.manager,
            r.entity as unknown as Entity,
            context.registry,
            r.lease,
          )
          r.after = { registry: context.registry, stamp }
          append(made, r)
        }
        for (const r of rows) apply(weakSet, _self._p_pinRegistrations, [r.pin.stamp, r.after!])
        applied = true
        _self._p_pins(pins)
      } catch (error) {
        if (applied) {
          for (const r of rows) {
            if (r.before) apply(weakSet, _self._p_pinRegistrations, [r.pin.stamp, r.before])
            else apply(weakDelete, _self._p_pinRegistrations, [r.pin.stamp])
          }
          applied = false
        }
        for (const r of made) {
          disposeManagerPlanningAllocation(o.manager, r.after!.stamp)
          r.after = undefined
        }
        throw error
      }
    },
    preflightRollback: () => {
      close()
      if (applied) _self._p_pins(pins)
    },
    rollback: () => {
      close()
      if (!applied) return
      for (const r of rows) {
        if (r.before) apply(weakSet, _self._p_pinRegistrations, [r.pin.stamp, r.before])
        else apply(weakDelete, _self._p_pinRegistrations, [r.pin.stamp])
        disposeManagerPlanningAllocation(o.manager, r.after!.stamp)
        r.after = undefined
      }
      applied = false
    },
    publish: () => {
      close()
      check(applied, 'registered operands were not installed')
      _self._p_pins(pins)
      for (const r of rows) disposeManagerPlanningAllocation(o.manager, r.before?.stamp ?? r.pin.stamp)
      terminal = true
    },
    discard: () => {
      if (applied && !terminal) fail('undo projectile operand registration before discard')
      terminal = true
    },
  })
}

export function _m_prepareRegistrationBinding(_self: AuthorityOriginalAttackPayload, 
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  const world = live(_self._p_world)
  check(world, 'World expired')
  const source = readAuthorityOriginalNativeRegistration(world, _self, generation, 'before'),
    o = _self._p_owners(),
    before = _self._p_state,
    pins = before.cell?.pins
  check(
    !_self._p_registration &&
      !_self._p_restore &&
      !_self._p_restorePreparing &&
      !_self._p_restoreTransitioning &&
      !_self._p_pending &&
      !_self._p_busy &&
      !_self._p_current,
    'quiescent Attack required for Source registration',
  )
  _self._p_pins(pins)
  const rows = (pins?.rows ?? []).map(pin => {
    const entity = live(pin.entity)
    check(entity, 'retained registration operand expired')
    const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
      source.allocations,
      o.references,
      o.manager,
      source.registry,
      entity,
      'before',
      source.registration,
    )
    check(
      selected?.actor === entity && selected.row.active && same(selected.row.handle, pin.handle),
      'retained operand is absent from actual registration',
    )
    return {
      pin,
      entity,
      lease: apply(payloadAllocationLease, o.manager, [entity]) as EntityAllocationLease,
      before: apply(weakGet, _self._p_pinRegistrations, [pin.stamp]) as
        | { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp }
        | undefined,
      after: undefined as { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp } | undefined,
    }
  })
  const token = freeze({})
  _self._p_registration = token
  let applied = false,
    undone = false,
    terminal = false
  const close = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
    check(
      !terminal &&
        _self._p_registration === token &&
        _self._p_state === before &&
        !_self._p_pending &&
        !_self._p_busy &&
        !_self._p_current,
      'Attack registration prefix changed',
    )
    const s = readAuthorityOriginalNativeRegistration(world, _self, generation, phase)
    check(
      s.registry === source.registry && s.beforeRegistry === source.beforeRegistry,
      'Attack registration generation changed',
    )
    return s
  }
  const rewind = () => {
    for (const row of rows) {
      if (row.before) apply(weakSet, _self._p_pinRegistrations, [row.pin.stamp, row.before])
      else apply(weakDelete, _self._p_pinRegistrations, [row.pin.stamp])
      if (row.after) disposeManagerPlanningAllocation(o.manager, row.after.stamp)
      row.after = undefined
    }
  }
  const release = () => {
    _self._p_registration = null
    terminal = true
  }
  return freeze({
    preflightApply: () => {
      check(!applied && !undone, 'Attack registration apply replay')
      close('before')
      _self._p_pins(pins)
    },
    apply: () => {
      check(!applied && !undone, 'Attack registration apply replay')
      const s = close('installed')
      try {
        for (const row of rows) {
          const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
            s.allocations,
            o.references,
            o.manager,
            s.registry,
            row.entity,
            'installed',
            s.registration,
          )
          check(
            selected?.actor === row.entity && selected.row.active && same(selected.row.handle, row.pin.handle),
            'installed operand Reference changed',
          )
          row.after = {
            registry: s.registry,
            stamp: captureManagerPlanningAllocationFromLease(
              o.manager,
              row.entity as unknown as Entity,
              s.registry,
              row.lease,
            ),
          }
        }
        for (const row of rows) apply(weakSet, _self._p_pinRegistrations, [row.pin.stamp, row.after!])
        _self._p_pins(pins)
        applied = true
      } catch (error) {
        rewind()
        throw error
      }
    },
    preflightRollback: () => {
      if (applied) {
        close('installed')
        _self._p_pins(pins)
      }
    },
    rollback: () => {
      check(!terminal && !undone, 'Attack registration undo replay')
      if (applied) {
        close('installed')
        _self._p_pins(pins)
        rewind()
        applied = false
      }
      undone = true
    },
    rollbackComplete: () => {
      check(undone, 'Attack registration outer undo required')
      close('rollback-complete')
      _self._p_pins(pins)
      release()
    },
    publish: () => {
      check(applied && !undone, 'Attack registration publication before apply')
      close('publication')
      _self._p_pins(pins)
      for (const row of rows) disposeManagerPlanningAllocation(o.manager, row.before?.stamp ?? row.pin.stamp)
      release()
    },
    discard: () => {
      if (terminal || undone) return
      check(!applied && _self._p_state === before, 'undo Attack registration before discard')
      release()
    },
  })
}

export function _m__p_work(_self: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft): Work {
  check(!_self._p_registration, 'Source registration reserves Attack operands')
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'Attack payload is reserved for restore',
  )
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  const old = _self._p_pending
  if (old) {
    check(old.draft === draft && old.phase === 'preparing', 'another Attack draft is pending')
    return old
  }
  const scheduler = readAuthorityOriginalAttackSchedulerWork(o.world, _self, draft),
    w: Work = {
      token: freeze({}),
      draft,
      before: _self._p_state,
      after: _self._p_state,
      scheduler,
      newPins: [],
      retiredCells: [],
      grants: new Set(),
      phase: 'preparing',
      guardApplied: false,
      lastOperation: null,
      postFidget: null,
    }
  _self._p_pending = w
  try {
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => _self._p_review(w, 'sealed'),
      apply: () => {
        _self._p_review(w, 'sealed')
        w.guardApplied = true
      },
      rollback() {},
      discard: () => {
        if (_self._p_pending === w) {
          check(w.phase !== 'applied', 'undo applied Attack before discard')
          _self._p_release(w, false)
        }
      },
      publish() {},
    })
  } catch (error) {
    _self._p_pending = null
    throw error
  }
  return w
}

export function _m__p_release(_self: AuthorityOriginalAttackPayload, w: Work, published: boolean): void {
  const keep = published ? w.after.cell?.pins : w.before.cell?.pins,
    errors: unknown[] = [],
    o = _self._p_owners()
  apply(setEach, w.grants, [
    (grant: AuthorityOriginalInventorySpeedGrant) => {
      try {
        speed().releaseAuthorityOriginalInventorySpeedGrant(grant, o.world, o.actor, w.draft, w.token)
      } catch (e) {
        append(errors, e)
      }
    },
  ])
  apply(setClear, w.grants, [])
  for (let i = 0; i < w.newPins.length; i++)
    if (w.newPins[i] !== keep)
      try {
        _self._p_disposePins(w.newPins[i]!)
      } catch (e) {
        append(errors, e)
      }
  if (published && w.before.cell?.pins && w.before.cell.pins !== keep)
    try {
      _self._p_disposePins(w.before.cell.pins)
    } catch (e) {
      append(errors, e)
    }
  _self._p_pending = null
  w.phase = published ? 'published' : 'discarded'
  if (errors.length) throw new AggregateError(errors, 'Attack Work release failed')
}

export function _m__p_cell(_self: AuthorityOriginalAttackPayload, w: Work): Cell {
  const c = w.after.cell
  check(c, 'actual Attack payload required')
  const actual = w.scheduler.cell(c.common.key)
  check(
    actual.key === c.common.key &&
      actual.slot === c.common.slot &&
      actual.generation === c.common.generation &&
      actual.allocationSerial === c.common.allocationSerial &&
      actual.lane === 'attack' &&
      actual.subject === c.state.actorId,
    'private payload/common allocation differs',
  )
  return c
}

export function _m__p_invoke(_self: AuthorityOriginalAttackPayload, 
  w: Work,
  kind: 'request' | 'callback',
  target: AuthorityEntity | null,
  port: AuthorityOriginalAttackPort | null,
  c: OriginalAttackGoalContext | null,
  state: OriginalAttackGoalState | null,
  control?: number,
  soundId = -1,
  movement: Scope['movement'] = null,
  idle = false,
  retreatPlanning: Scope['retreatPlanning'] = null,
  equipment: Scope['equipment'] = null,
  flee = false,
  portalPermission: Scope['portalPermission'] = null,
  useObject: AuthorityEntity | null = null,
): number | void {
  const o = _self._p_owners()
  check(!_self._p_current, 'native callback is not reentrant')
  const b: Scope = {
      token: null,
      owner: new WeakRef(_self),
      native: o.native,
      world: o.world,
      work: w,
      kind,
      idle,
      flee,
      useObject,
      portalPermission,
      retreatPlanning,
      equipment,
      target,
      soundId,
      movement,
      context: c,
      actorState: state,
      port,
      control,
      active: true,
    },
    token = freeze({})
  b.token = token
  apply(weakSet, scopes, [token, b])
  _self._p_current = b
  try {
    return kind === 'request'
      ? requestAuthorityOriginalAttackNative(o.native, token as AuthorityOriginalAttackRequest, w.draft)
      : executeAuthorityOriginalAttackNative(o.native, token as AuthorityOriginalAttackCallback, port!, w.draft)
  } finally {
    close(b)
    _self._p_current = null
  }
}

export function _m__p_assertInvocation(_self: AuthorityOriginalAttackPayload, b: Scope): void {
  const o = _self._p_owners()
  check(
    _self._p_current === b &&
      _self._p_pending === b.work &&
      b.work.phase === 'preparing' &&
      _self._p_busy &&
      b.native === o.native,
    'native invocation is not this live Work',
  )
  apply(assertDraft, o.scripts.engine, [b.work.draft])
  if (b.context) {
    check(
      b.context.state.frames[b.context.depth] === b.context.frame && b.context.state.actorId === o.actor.sourcePath,
      'current frame changed',
    )
  }
  _self._p_pins(b.work.after.cell?.pins)
}

export function _m_request(_self: AuthorityOriginalAttackPayload, target: AuthorityEntity | null, soundId: number, draft: ScriptTransactionDraft): number {
  check(
    !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'Attack payload is reserved for restore',
  )
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(!_self._p_busy, 'Attack request is not reentrant')
    integer(soundId, -0x80000000, 0x7fffffff)
    check(
      target === null || (target && typeof target === 'object' && !isProxy(target)),
      'actual target allocation required',
    )
    _self._p_busy = true
    try {
      const w = _self._p_work(draft),
        result = _self._p_invoke(w, 'request', target, null, null, null, undefined, soundId)
      check(typeof result === 'number' && (result === 0 || result === 1), 'native request result required')
      check(!w.after.cell?.pendingInitial, 'native goal registration was not completed')
      return result
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_requestRecipientFlee(_self: AuthorityOriginalAttackPayload, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): 0 | 1 {
  const o = _self._p_owners()
  check(
    o.world === world && !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'actual unreserved Native flee recipient required',
  )
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
      claim = routes.readAuthorityNpcRecipientFleeGoalClaim(world, _self, draft)
    check(
      claim.actor === o.actor && claim.legacyNetworkFlags === 0,
      'actual offline recipient flee constructor required',
    )
    _self._p_busy = true
    try {
      const w = _self._p_work(draft),
        self = apply(handleFor, o.references, [o.actor]),
        target = apply(handleFor, o.references, [claim.target])
      check(
        self &&
          target &&
          apply(resolve, o.references, [self])?.entity === o.actor &&
          apply(resolve, o.references, [target])?.entity === claim.target,
        'flee constructor requires actual actor/target References',
      )
      const initial = initializeOriginalActorGoalData(freeze({ ...self }), 25),
        header = readOriginalAttackGoalTable(25).header
      //44D4E0 initializes local DATA before forced424070. The other actor's
      //actual selected event stays selected throughout recipient cleanup.
      const interrupted = interruptOriginalActorGoalSlots(self, header[1]!, header[2]!, 1, {
        guard: body => draft.guard(body),
        slots: () => {
          routes.readAuthorityNpcRecipientFleeInvocation(world, _self, draft)
          const found = _self._p_query(w, o.actor.sourcePath)
          if (!found) return []
          const c = _self._p_cell(w)
          check(
            found.cell.key === c.common.key &&
              found.cell.slot === c.common.slot &&
              found.cell.generation === c.common.generation &&
              found.cell.allocationSerial === c.common.allocationSerial &&
              found.cell.subject === o.actor.sourcePath,
            'recipient arbitration requires its actual physical payload',
          )
          return [
            {
              slot: found.cell.slot,
              idSlot: found.cell.slot,
              flags: found.flags,
              goalDepth: found.depth,
              actor: self,
              rootGoal: found.rootGoal,
              currentGoal: found.currentGoal,
            },
          ]
        },
        interrupt: (slot, priority) => {
          const invocation = routes.readAuthorityNpcRecipientFleeInvocation(world, _self, draft),
            found = _self._p_query(w, o.actor.sourcePath),
            c = _self._p_cell(w),
            s = c.state
          check(
            found &&
              found.cell.key === c.common.key &&
              found.cell.slot === slot.slot &&
              found.flags === slot.flags &&
              found.depth === slot.goalDepth &&
              found.rootGoal === slot.rootGoal &&
              found.currentGoal === slot.currentGoal &&
              !s.process &&
              !_self._p_current &&
              !_self._p_externalCleanup,
            'actual quiescent recipient interruption row required',
          )
          const h = readOriginalAttackGoalTable(found.currentGoal as OriginalAttackGoalId).header,
            decision = decideOriginalActorGoalInterrupt(
              slot,
              priority,
              invocation.processingMode,
              invocation.selectedCell.slot,
              [{ goal: found.currentGoal, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] as const }],
            )
          if (!decision.nativeReturn || decision.action === 'keep-header8') return decision.nativeReturn
          check(
            decision.action === 'cancel-and-cleanup' && invocation.selected.key !== c.common.key,
            'recipient cleanup must be a different actual common allocation',
          )
          _self._p_externalCleanup = freeze({
            work: w,
            cell: c,
            recipient: freeze({ event: invocation.selected, cell: invocation.selectedCell }),
          })
          try {
            _self._p_replace(
              w,
              freeze({ ...c, state: interruptOriginalAttackGoalRun(s, w.scheduler.clock.clockNative) }),
            )
            _self._p_drainCancellation(w)
            return 1
          } finally {
            _self._p_externalCleanup = null
          }
        },
      })
      if (interrupted === 0) return 0
      const data = patchOriginalFleeGoalTarget(initial, freeze({ ...target })),
        frame = createOriginalAttackRequestFrame(data),
        common = w.scheduler.allocate(o.actor.sourcePath, frame.goal)
      if (!common) return 0
      const pins = _self._p_capture(w, claim.target),
        scratch = w.scheduler.readScratch(common.key),
        state = createOriginalAttackGoalRun(
          o.actor.sourcePath,
          frame,
          w.scheduler.clock.clockNative,
          scratch.frameIntervalMs,
        )
      _self._p_replace(
        w,
        freeze({
          common,
          state,
          target: new WeakRef(claim.target),
          targetId: claim.target.sourcePath,
          pins,
          pendingInitial: true,
          goalFlags: 0,
        }),
      )
      w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + _self._p_contribution(w, state, 25) })
      w.scheduler.schedule(common.key, state.dueNative)
      //436CB0 ->436D50: the exact newly registered slot receives400h.
      _self._p_replace(
        w,
        freeze({
          ..._self._p_cell(w),
          state: readOriginalAttackGoalState({ ...state, flags: (state.flags | 0x400) >>> 0 }),
          pendingInitial: false,
        }),
      )
      const close = routes.readAuthorityNpcRecipientFleeGoalClaim(world, _self, draft)
      check(
        close.actor === claim.actor && close.target === claim.target && close.legacyNetworkFlags === 0,
        'recipient flee claim changed during registration',
      )
      _self._p_pins(pins)
      w.lastOperation = 'recipient-flee-goal25'
      return 1
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_requestTheftTurn(_self: AuthorityOriginalAttackPayload, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
  const o = _self._p_owners()
  check(
    o.world === world && !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
    'actual unreserved theft turn recipient required',
  )
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    const route = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
        .readAuthorityPcTheftTurnClaim,
      opening = route(world, _self, draft),
      live = () => {
        const current = route(world, _self, draft)
        check(
          current.actor === o.actor &&
            current.source === opening.source &&
            current.requested === opening.requested &&
            current.rotation === opening.rotation &&
            current.canAct === opening.canAct &&
            current.clockNative === opening.clockNative,
          'theft turn constructor inputs changed',
        )
        return current
      }
    check(opening.actor === o.actor, 'actual Native theft turn actor required')
    _self._p_busy = true
    try {
      const w = _self._p_work(draft),
        self = apply(handleFor, o.references, [o.actor])
      check(self && apply(resolve, o.references, [self])?.entity === o.actor, 'actual theft turn Reference required')
      let data: OriginalInitializedActorGoalData | null = null,
        common: OriginalAnimationCellView | null = null
      const result = requestOriginalQueuedTurn(o.actor.sourcePath, opening.requested, opening.clockNative, {
        guard: body => draft.guard(body),
        rotation: () => live().rotation,
        admitTurn: () => Number(live().canAct),
        combatMode: () => {
          live()
          return 0
        },
        isActiveActor: () => {
          throw new Error('Active combat theft turn requires its turn owner')
        },
        hasHeader8ZeroGoal: () => {
          live()
          const goal = _self._p_query(w, o.actor.sourcePath)
          if (!goal) return 0
          const h = readOriginalAttackGoalTable(goal.rootGoal as OriginalAttackGoalId).header
          return Number(
            findOriginalActorHeader8ZeroGoal(
              [
                {
                  slot: goal.cell.slot,
                  idSlot: goal.cell.slot,
                  flags: goal.flags,
                  goalDepth: goal.depth,
                  actor: self,
                  rootGoal: goal.rootGoal,
                  currentGoal: goal.currentGoal,
                },
              ],
              self,
              [{ goal: goal.rootGoal, priority: h[1]!, header8: h[2]!, aliases: [h[5]!, h[6]!, h[7]!] as const }],
            ) !== null,
          )
        },
        interruptPriority: () => {
          live()
          data = initializeOriginalActorGoalData(freeze({ ...self }), 53)
          check(!w.after.cell, 'theft turn interruption requires its selected recipient cleanup owner')
          return 1
        },
        acquireTurnSlot: () => {
          live()
          check(data && !w.after.cell, 'actual initialized theft turn required')
          common = w.scheduler.allocate(o.actor.sourcePath, 53)
          if (!common) return null
          const scratch = w.scheduler.readScratch(common.key)
          return createOriginalQueuedRunState(
            o.actor.sourcePath,
            scratch.path,
            scratch.frameIntervalMs,
            scratch.extraTarget,
          )
        },
        goalAdded: () => {
          live()
        },
        scheduleTurn: (context, delay) => {
          live()
          check(common && delay === 5, 'actual theft turn schedule required')
          w.scheduler.stageScratch(common.key, {
            path: context.state.path,
            extraTarget: context.state.extraTarget,
            frameIntervalMs: context.state.frameIntervalMs,
          })
          w.scheduler.schedule(common.key, context.state.dueAnimationMs)
          return 1
        },
      })
      if (result.registered) {
        check(data && common && result.state && result.scheduled, 'actual complete theft turn registration required')
        const actualCommon = common as OriginalAnimationCellView,
          patched = patchOriginalTurnGoalDirection(data, opening.requested),
          frame = createOriginalAttackRequestFrame(patched),
          pins = _self._p_capture(w, null),
          state = createOriginalAttackGoalRun(
            o.actor.sourcePath,
            frame,
            w.scheduler.clock.clockNative,
            result.state.frameIntervalMs,
          )
        check(
          state.dueNative === result.state.dueAnimationMs && state.flags === result.state.flags,
          'Native53 physical initialization differs',
        )
        _self._p_replace(
          w,
          freeze({
            common: actualCommon,
            state,
            target: null,
            targetId: null,
            pins,
            pendingInitial: false,
            goalFlags: 0,
          }),
        )
        w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + _self._p_contribution(w, state, 53) })
        _self._p_pins(pins)
        w.lastOperation = 'pc-theft-turn53'
      }
      live()
      return freeze({
        nativeReturn: result.nativeReturn,
        status: result.status,
        registered: result.registered,
        scheduled: result.scheduled,
      })
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m__p_requestTargetGoal(_self: AuthorityOriginalAttackPayload, target: AuthorityEntity, goal: 25 | 38, draft: ScriptTransactionDraft): 0 | 1 {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      !_self._p_busy &&
        !_self._p_restore &&
        !_self._p_restorePreparing &&
        !_self._p_restoreTransitioning &&
        !_self._p_externalCleanup,
      'Native target request is busy or reserved',
    )
    check(target && typeof target === 'object' && !isProxy(target), 'actual target allocation required')
    _self._p_busy = true
    try {
      const w = _self._p_work(draft)
      check(w.scheduler.selected() === null, 'direct target request requires an unselected common boundary')
      const admitted = _self._p_invoke(
        w,
        'request',
        goal === 25 ? target : null,
        null,
        null,
        null,
        undefined,
        -1,
        null,
        false,
        null,
        null,
        goal === 25,
        null,
        goal === 38 ? target : null,
      )
      check(admitted === 0 || admitted === 1, 'actual target request admission result required')
      if (admitted === 0) return 0
      const self = apply(handleFor, o.references, [o.actor]),
        other = apply(handleFor, o.references, [target])
      check(
        self &&
          other &&
          apply(resolve, o.references, [self])?.entity === o.actor &&
          apply(resolve, o.references, [other])?.entity === target,
        'target request requires actual actor/target References',
      )
      const initial = initializeOriginalActorGoalData(freeze({ ...self }), goal),
        header = readOriginalAttackGoalTable(goal).header
      const result = interruptOriginalActorGoalSlots(self, header[1]!, header[2]!, 1, {
        guard: body => draft.guard(body),
        slots: () => {
          const found = _self._p_query(w, o.actor.sourcePath)
          if (!found) return []
          const c = _self._p_cell(w)
          check(found.cell.key === c.common.key, 'target request must arbitrate its actual payload')
          return [
            {
              slot: found.cell.slot,
              idSlot: found.cell.slot,
              flags: found.flags,
              goalDepth: found.depth,
              actor: self,
              rootGoal: found.rootGoal,
              currentGoal: found.currentGoal,
            },
          ]
        },
        interrupt: (_slot, priority) => {
          check(priority === 3, 'literal target-goal priority required')
          const previous = _self._p_externalCleanup,
            c = w.after.cell
          if (c) _self._p_externalCleanup = freeze({ work: w, cell: c })
          try {
            return _self._p_interrupt(w, o.actor.sourcePath, 3)
          } finally {
            _self._p_externalCleanup = previous
          }
        },
      })
      if (result === 0) return 0
      check(!w.after.cell, 'target request must retire its previous payload')
      const data = (goal === 25 ? patchOriginalFleeGoalTarget : patchOriginalUseObjectGoalTarget)(
          initial,
          freeze({ ...other }),
        ),
        frame = createOriginalAttackRequestFrame(data),
        common = w.scheduler.allocate(o.actor.sourcePath, frame.goal)
      if (!common) return 0
      const pins = _self._p_capture(w, target),
        scratch = w.scheduler.readScratch(common.key),
        state = createOriginalAttackGoalRun(
          o.actor.sourcePath,
          frame,
          w.scheduler.clock.clockNative,
          scratch.frameIntervalMs,
        )
      _self._p_replace(
        w,
        freeze({
          common,
          state,
          target: goal === 25 ? new WeakRef(target) : null,
          targetId: goal === 25 ? target.sourcePath : null,
          pins,
          pendingInitial: true,
          goalFlags: 0,
        }),
      )
      w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + _self._p_contribution(w, state, goal) })
      w.scheduler.schedule(common.key, state.dueNative)
      const flags = (state.flags | 0x400) >>> 0
      _self._p_replace(
        w,
        freeze({
          ..._self._p_cell(w),
          state: readOriginalAttackGoalState({
            ...state,
            flags: goal === 38 ? sourceNpcPortalTaskFlags(flags) : flags,
          }),
          pendingInitial: false,
        }),
      )
      _self._p_pins(pins)
      w.lastOperation = goal === 25 ? 'request-flee-goal25' : 'request-use-object-goal38'
      return 1
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m__p_requestMovement(_self: AuthorityOriginalAttackPayload, 
  location: Readonly<{ low: number; high: number }>,
  value: number,
  goalType: 4 | 7,
  draft: ScriptTransactionDraft,
): number {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
      'Native movement request is busy or reserved',
    )
    check(
      location && typeof location === 'object' && !isProxy(location) && Reflect.ownKeys(location).length === 2,
      'own native movement LOCATION required',
    )
    const low = Object.getOwnPropertyDescriptor(location, 'low'),
      high = Object.getOwnPropertyDescriptor(location, 'high')
    check(
      low && high && Object.hasOwn(low, 'value') && Object.hasOwn(high, 'value'),
      'movement LOCATION accessors refused',
    )
    const movement = freeze({
      location: freeze({ low: integer(low.value), high: integer(high.value) }),
      value: integer(value, -0x80000000, 0x7fffffff),
      goalType,
    })
    _self._p_busy = true
    try {
      const w = _self._p_work(draft),
        result = _self._p_invoke(w, 'request', null, null, null, null, undefined, -1, movement)
      check(result === 0 || result === 1, 'native movement return required')
      check(!w.after.cell?.pendingInitial, 'movement goal registration incomplete')
      return result
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_maintainEquipment(_self: AuthorityOriginalAttackPayload, 
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): import('../OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
      'Native equipment request is busy or reserved',
    )
    check(kind === 'all' || kind === 'weapon', 'actual equipment sweep kind required')
    if (target !== null) {
      check(target && typeof target === 'object' && !isProxy(target), 'actual equipment focus allocation required')
      const h = apply(handleFor, o.references, [target])
      check(
        h && apply(resolve, o.references, [h])?.entity === target,
        'equipment focus requires its own current Reference',
      )
      const path = Object.getOwnPropertyDescriptor(target, 'sourcePath')
      check(
        path && Object.hasOwn(path, 'value') && typeof path.value === 'string',
        'equipment focus Source identity DATA required',
      )
    }
    const equipment: NonNullable<Scope['equipment']> = { kind, result: null }
    _self._p_busy = true
    try {
      const w = _self._p_work(draft)
      check(w.scheduler.selected() === null, 'equipment request cannot impersonate a selected callback')
      _self._p_invoke(w, 'request', target, null, null, null, undefined, -1, null, false, null, equipment)
      check(equipment.result, 'actual Native equipment result required')
      return equipment.result
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_planRetreat(_self: AuthorityOriginalAttackPayload, target: AuthorityEntity, distance: number, draft: ScriptTransactionDraft): OriginalRetreatPathResult {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
      'Native retreat planning is busy or reserved',
    )
    check(target && typeof target === 'object' && !isProxy(target), 'actual retreat target allocation required')
    const planning = {
      distance: integer(distance, -0x80000000, 0x7fffffff),
      result: null as OriginalRetreatPathResult | null,
    }
    _self._p_busy = true
    try {
      const w = _self._p_work(draft)
      check(w.scheduler.selected() === null, 'request planning cannot impersonate a selected event')
      _self._p_invoke(w, 'request', target, null, null, null, undefined, -1, null, false, planning)
      check(planning.result, 'actual Native retreat planning result required')
      return planning.result
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m_queryPortalPermission(_self: AuthorityOriginalAttackPayload, portal: AuthorityEntity, rotation: number, draft: ScriptTransactionDraft): number {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    check(
      !_self._p_busy && !_self._p_restore && !_self._p_restorePreparing && !_self._p_restoreTransitioning,
      'Native Portal query is busy or reserved',
    )
    check(portal && typeof portal === 'object' && !isProxy(portal), 'actual Portal allocation required')
    const query = { portal, rotation: integer(rotation, 0, 7), result: null as number | null }
    _self._p_busy = true
    try {
      const w = _self._p_work(draft)
      check(w.scheduler.selected() === null, 'Portal request cannot impersonate a selected event')
      _self._p_invoke(w, 'request', null, null, null, null, undefined, -1, null, false, null, null, false, query)
      check(query.result !== null, 'actual Native Portal permission result required')
      return query.result
    } finally {
      _self._p_busy = false
    }
  })
}

export function _m__p_has(_self: AuthorityOriginalAttackPayload, w: Work, id: string, goal: number): boolean {
  integer(goal, 0, 0x56)
  const found = _self._p_query(w, id)
  if (!found) return false
  if (
    goal === 11 ||
    goal === 12 ||
    goal === 38 ||
    goal === 49 ||
    goal === 50 ||
    goal === 2 ||
    goal === 4 ||
    goal === 5 ||
    goal === 6 ||
    goal === 7 ||
    goal === 8 ||
    goal === 18 ||
    goal === 19 ||
    goal === 25 ||
    goal === 52 ||
    goal === 53 ||
    goal === 61 ||
    goal === 79 ||
    goal === 80
  ) {
    if (found.rootGoal === goal) return true
    const aliases = readOriginalAttackGoalTable(goal).header
    for (let i = 5; i < 8; i++) {
      const alias = aliases[i]!
      if (alias === -1) break
      if (found.rootGoal === alias) return true
    }
    return false
  }
  // Requested ANIMATE0 is used by436720; its native header must be supplied
  // before answering against an existing slot. No guessed alias list.
  fail('reached requested goal header ' + goal + ' is not joined')
}

export function _m__p_idleQuery(_self: AuthorityOriginalAttackPayload, b: Scope, id: string, kind: 'fidget' | 'main'): 0 | 1 {
  _self._p_assertInvocation(b)
  const o = _self._p_owners(),
    w = b.work
  check(
    (b.kind === 'callback' && b.port === 'selectAttack' && b.context) || (b.kind === 'request' && b.idle),
    'idle query requires the actual selection or retired-event request',
  )
  const actor = id === o.actor.sourcePath ? o.actor : b.target && id === b.target.sourcePath ? b.target : null
  check(actor, 'idle query requires its actual actor or selected target')
  const handle = apply(handleFor, o.references, [actor])
  check(
    handle && apply(resolve, o.references, [handle])?.entity === actor,
    'idle query requires its own actual Reference actor',
  )
  const found = _self._p_query(w, id)
  if (!found) {
    // World's defining common join scanned this exact subject. A matching
    // unsupported payload throws there; the NPC's root cannot answer for PC.
    const answer =
      kind === 'fidget'
        ? findOriginalActorCompatibleGoal([], handle, 2, [ORIGINAL_FIDGET_GOAL_HEADER])
        : findOriginalActorHeader8ZeroGoal([], handle, [ORIGINAL_FIDGET_GOAL_HEADER])
    _self._p_assertInvocation(b)
    check(
      apply(resolve, o.references, [handle])?.entity === actor && _self._p_query(w, id) === null,
      'idle absence changed during common/Reference review',
    )
    return answer ? 1 : 0
  }
  if (found.rootGoal === 2) {
    const slots = [
        {
          slot: found.cell.slot,
          idSlot: found.cell.slot,
          flags: found.flags,
          goalDepth: found.depth,
          actor: handle,
          rootGoal: 2,
          currentGoal: found.currentGoal,
        },
      ],
      answer =
        kind === 'fidget'
          ? findOriginalActorCompatibleGoal(slots, handle, 2, [ORIGINAL_FIDGET_GOAL_HEADER])
          : findOriginalActorHeader8ZeroGoal(slots, handle, [ORIGINAL_FIDGET_GOAL_HEADER])
    _self._p_assertInvocation(b)
    const after = _self._p_query(w, id)
    check(
      after && after.cell.key === found.cell.key && after.flags === found.flags && after.rootGoal === 2,
      'actual fidget payload changed during query',
    )
    return answer ? 1 : 0
  }
  if (found.cell.lane === 'knockdown' && found.rootGoal === 63 && found.currentGoal === 63) {
    // World joined this target to its actual PC63 payload. Use that header,
    // never the attacking NPC's root, to answer the native idle queries.
    const h = readOriginalAttackGoalTable(63).header,
      headers = [
        ORIGINAL_FIDGET_GOAL_HEADER,
        {
          goal: 63,
          priority: h[1]!,
          header8: h[2]!,
          aliases: [h[5]!, h[6]!, h[7]!] as readonly [number, number, number],
        },
      ],
      slots = [
        {
          slot: found.cell.slot,
          idSlot: found.cell.slot,
          flags: found.flags,
          goalDepth: found.depth,
          actor: handle,
          rootGoal: 63,
          currentGoal: 63,
        },
      ],
      answer =
        kind === 'fidget'
          ? findOriginalActorCompatibleGoal(slots, handle, 2, headers)
          : findOriginalActorHeader8ZeroGoal(slots, handle, headers)
    _self._p_assertInvocation(b)
    const after = _self._p_query(w, id)
    check(
      apply(resolve, o.references, [handle])?.entity === actor &&
        after &&
        after.cell.key === found.cell.key &&
        after.flags === found.flags &&
        after.depth === found.depth &&
        after.rootGoal === 63 &&
        after.currentGoal === 63,
      'actual target GetUp payload changed during idle query',
    )
    return answer ? 1 : 0
  }
  check(actor === o.actor, 'present target idle slot requires its defining physical payload')
  const root = (b.context?.state ?? _self._p_cell(w).state).frames[0]
  check(
    root &&
      handle &&
      same(root.self, handle) &&
      apply(resolve, o.references, [handle])?.entity === o.actor &&
      root.goal === found.rootGoal,
    'idle query requires actual root and current Reference actor',
  )
  const h = readOriginalAttackGoalTable(root.goal).header,
    headers = [
      ORIGINAL_FIDGET_GOAL_HEADER,
      {
        goal: root.goal,
        priority: h[1]!,
        header8: h[2]!,
        aliases: [h[5]!, h[6]!, h[7]!] as readonly [number, number, number],
      },
    ],
    slots = [
      {
        slot: found.cell.slot,
        idSlot: found.cell.slot,
        flags: found.flags,
        goalDepth: found.depth,
        actor: root.self,
        rootGoal: found.rootGoal,
        currentGoal: found.currentGoal,
      },
    ],
    answer =
      kind === 'fidget'
        ? findOriginalActorCompatibleGoal(slots, root.self, 2, headers)
        : findOriginalActorHeader8ZeroGoal(slots, root.self, headers)
  _self._p_assertInvocation(b)
  const after = _self._p_query(w, id)
  check(
    after &&
      after.cell.key === found.cell.key &&
      after.cell.slot === found.cell.slot &&
      after.cell.generation === found.cell.generation &&
      after.cell.allocationSerial === found.cell.allocationSerial &&
      after.flags === found.flags &&
      after.depth === found.depth &&
      after.rootGoal === found.rootGoal &&
      after.currentGoal === found.currentGoal,
    'idle query common/payload prefix changed',
  )
  return answer ? 1 : 0
}

export function _m__p_projectileReference(_self: AuthorityOriginalAttackPayload, 
  b: Scope,
  id: string,
  reference: AuthorityPendingProjectileReference,
  capture: AuthorityOriginalAttackPlanningCapture,
) {
  _self._p_assertInvocation(b)
  const o = _self._p_owners()
  check(
    b.kind === 'callback' &&
      b.port === 'release' &&
      b.context &&
      b.context.frame.goal === 19 &&
      b.context.state.currentState === 7,
    'actual selected Source release is required for projectile goal initialization',
  )
  const services = readAuthorityOriginalAttackNativePlanningWorldServices(b.native, capture, b.work.draft),
    owner = services.projectiles?.deref()
  check(owner, 'actual captured Source projectile owner required')
  assertAuthorityPendingProjectileReferenceOwner(o.references, reference, b.work.draft, owner, id)
  const reading = readAuthorityPendingProjectileReference(o.references, reference, b.work.draft)
  _self._p_assertInvocation(b)
  return reading.row.handle
}

export function _m__p_interruptProjectile(_self: AuthorityOriginalAttackPayload, 
  b: Scope,
  id: string,
  reference: AuthorityPendingProjectileReference,
  capture: AuthorityOriginalAttackPlanningCapture,
  priority: number,
  secondary: number,
  forced: 1,
): 0 | 1 {
  const handle = _self._p_projectile(b, id, reference, capture),
    result = interruptOriginalActorGoalSlots(handle, priority, secondary, forced, {
      guard: body => b.work.draft.guard(body),
      slots: () => {
        _self._p_projectile(b, id, reference, capture)
        return []
      },
      interrupt: () => fail('present projectile slot lacks its actual interruption/cleanup owner'),
    })
  _self._p_projectile(b, id, reference, capture)
  return result
}

export function _m__p_prepareProjectile(_self: AuthorityOriginalAttackPayload, 
  b: Scope,
  id: string,
  reference: AuthorityPendingProjectileReference,
  capture: AuthorityOriginalAttackPlanningCapture,
  goal: 36,
): object | null {
  check(goal === 36, 'actual projectile goal36 required')
  const handle = _self._p_projectile(b, id, reference, capture),
    data = initializeOriginalActorGoalData(freeze({ low: handle.low, high: handle.high }), goal)
  // Actual44D3B0 writes DATA before its second424070 arbitration. There is
  // no notification capture here, and no physical/common slot is allocated.
  if (
    _self._p_interruptProjectile(
      b,
      id,
      reference,
      capture,
      ORIGINAL_PROJECTILE_GOAL_HEADER.priority,
      ORIGINAL_PROJECTILE_GOAL_HEADER.header8,
      1,
    ) === 0
  )
    return null
  _self._p_projectile(b, id, reference, capture)
  const token = freeze({})
  apply(weakSet, projectileGoals, [
    token,
    {
      scope: new WeakRef(b),
      id,
      reference,
      capture: new WeakRef(capture),
      data,
      operandsWritten: false,
      weaponWritten: false,
      submitted: false,
    } satisfies ProjectileGoal,
  ])
  return token
}

export function _m__p_readProjectile(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): OriginalInitializedActorGoalData {
  _self._p_assertInvocation(b)
  const g =
    value && typeof value === 'object' && !isProxy(value)
      ? (apply(weakGet, projectileGoals, [value]) as ProjectileGoal | undefined)
      : undefined
  const capture = g && live(g.capture)
  check(
    g && live(g.scope) === b && capture && !g.submitted,
    'foreign, submitted or expired initialized projectile goal',
  )
  const handle = _self._p_projectile(b, g.id, g.reference, capture)
  check(same(handle, g.data.self), 'initialized projectile self Reference changed')
  return g.data
}

export function _m__p_writeProjectileOperands(_self: AuthorityOriginalAttackPayload, b: Scope, value: object, request: Readonly<OriginalProjectileStart>): void {
  _self._p_readProjectile(b, value)
  const g = apply(weakGet, projectileGoals, [value]) as ProjectileGoal,
    o = _self._p_owners()
  check(
    request && !isProxy(request) && Object.getPrototypeOf(request) === Object.prototype,
    'projectile operand request DATA required',
  )
  const fields = [
      'sourceId',
      'projectileId',
      'missileAid',
      'argument4',
      'argument5',
      'targetId',
      'targetLocation',
      'weaponId',
    ],
    copied: Record<string, unknown> = create(null)
  check(Reflect.ownKeys(request).length === fields.length, 'exact projectile operand request required')
  for (const key of fields) {
    const d = Object.getOwnPropertyDescriptor(request, key)
    check(d && Object.hasOwn(d, 'value'), 'own projectile operand DATA required')
    copied[key] = d.value
  }
  const recipient = readAuthorityOriginalAttackNativeProjectileRecipient(
    b.native,
    b.world,
    b.token! as AuthorityOriginalAttackCallback,
    request,
    b.work.draft,
  )
  check(
    !g.operandsWritten &&
      copied.projectileId === g.id &&
      copied.sourceId === o.actor.sourcePath &&
      copied.targetId === recipient.sourcePath,
    'actual selected projectile source/target required',
  )
  check(recipient === o.actor || recipient === b.target, 'projectile recipient has no retained firing operand')
  const source = apply(handleFor, o.references, [o.actor]) as OriginalAttackHandle | null,
    target = apply(handleFor, o.references, [recipient]) as OriginalAttackHandle | null
  check(
    source &&
      target &&
      apply(resolve, o.references, [source])?.entity === o.actor &&
      apply(resolve, o.references, [target])?.entity === recipient,
    'actual live projectile operand References required',
  )
  g.data = patchOriginalProjectileGoalOperands(
    g.data,
    source,
    target,
    copied.targetLocation as OriginalProjectileStart['targetLocation'],
    copied.missileAid as number,
  )
  g.operandsWritten = true
  _self._p_readProjectile(b, value)
}

export function _m__p_projectileRegistration(_self: AuthorityOriginalAttackPayload, b: Scope, value: object, submitted: boolean) {
  _self._p_assertInvocation(b)
  const g =
    value && typeof value === 'object' && !isProxy(value)
      ? (apply(weakGet, projectileGoals, [value]) as ProjectileGoal | undefined)
      : undefined
  const capture = g && live(g.capture)
  check(
    g && live(g.scope) === b && capture && g.submitted === submitted && g.operandsWritten && g.weaponWritten,
    'actual completed projectile DATA required',
  )
  const handle = _self._p_projectileReference(b, g.id, g.reference, capture)
  check(same(handle, g.data.self), 'projectile registration self Reference changed')
  if (!submitted) check(_self._p_query(b.work, g.id) === null, 'projectile DATA already has a common goal')
  return freeze({ id: g.id, reference: g.reference, capture, data: g.data })
}

export function _m__p_submitProjectile(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): 0 | 1 {
  _self._p_projectileRegistration(b, value, false)
  const result = registerAuthorityOriginalSourceProjectile(
    b.world,
    _self,
    b.native,
    b.token! as AuthorityOriginalAttackCallback,
    value,
    b.work.draft,
  )
  _self._p_assertInvocation(b)
  if (result === 1) (apply(weakGet, projectileGoals, [value]) as ProjectileGoal).submitted = true
  return result
}

export function _m__p_prepareFidget(_self: AuthorityOriginalAttackPayload, b: Scope, id: string, goal: 2): object | null {
  _self._p_assertInvocation(b)
  const o = _self._p_owners()
  check(
    goal === 2 &&
      ((b.kind === 'callback' && b.port === 'selectAttack' && b.context) || (b.kind === 'request' && b.idle)),
    'actual selected or retired-event fidget constructor required',
  )
  const actor = id === o.actor.sourcePath ? o.actor : b.target && id === b.target.sourcePath ? b.target : null
  check(actor, 'fidget constructor requires its actual selected actor')
  const handle = apply(handleFor, o.references, [actor])
  check(
    handle && apply(resolve, o.references, [handle])?.entity === actor,
    'fidget constructor requires actual actor Reference',
  )
  // Native44D3B0 writes the output BEFORE424070 arbitration. Omitted native
  // stack fields stay unmodeled; the initialized DATA is not an allocation.
  const data = initializeOriginalActorGoalData(freeze({ low: handle.low, high: handle.high }), goal)
  const result = interruptOriginalActorGoalSlots(
    handle,
    ORIGINAL_FIDGET_GOAL_HEADER.priority,
    ORIGINAL_FIDGET_GOAL_HEADER.header8,
    1,
    {
      guard: body => b.work.draft.guard(body),
      slots: () => {
        _self._p_assertInvocation(b)
        check(_self._p_query(b.work, id) === null, 'present actor goal needs its actual fidget interruption backend')
        return []
      },
      interrupt: () => fail('present fidget constructor slot lacks its defining physical cleanup owner'),
    },
  )
  if (result === 0) return null
  _self._p_assertInvocation(b)
  check(
    apply(resolve, o.references, [handle])?.entity === actor && _self._p_query(b.work, id) === null,
    'fidget constructor prefix changed during arbitration',
  )
  const value = freeze({})
  apply(weakSet, fidgetGoals, [
    value,
    { scope: b, actor: new WeakRef(actor), data, registered: false } satisfies FidgetGoal,
  ])
  return value
}

export function _m__p_assertFidgetGoal(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): void {
  _self._p_assertInvocation(b)
  const data =
    value && typeof value === 'object' && !isProxy(value)
      ? (apply(weakGet, fidgetGoals, [value]) as FidgetGoal | undefined)
      : undefined
  check(
    data && data.scope === b && data.data.goalType === 2 && !data.registered,
    'actual same-invocation initialized fidget goal required',
  )
  const o = _self._p_owners(),
    actor = live(data.actor)
  check(actor && (actor === o.actor || actor === b.target), 'fidget goal actor expired')
  const handle = apply(handleFor, o.references, [actor])
  check(
    handle &&
      same(handle, data.data.self) &&
      apply(resolve, o.references, [handle])?.entity === actor &&
      _self._p_query(b.work, actor.sourcePath) === null,
    'initialized fidget goal Reference/common prefix changed',
  )
}

export function _m__p_addFidget(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): 0 | 1 {
  _self._p_assertFidgetGoal(b, value)
  const f = apply(weakGet, fidgetGoals, [value]) as FidgetGoal,
    o = _self._p_owners()
  let result: 0 | 1
  if (live(f.actor) === o.actor) {
    check(b.kind === 'request' && b.idle, 'Native idle registration requires its own retired-event request')
    apply(weakSet, goals, [
      value,
      {
        scope: b,
        frame: createOriginalAttackRequestFrame(f.data),
        goalFlags: 0,
        target: null,
        added: false,
        completed: false,
      } satisfies Goal,
    ])
    result = _self._p_add(b, value) === 0 ? 0 : _self._p_complete(b, value)
  } else
    result = registerAuthorityOriginalSourceFidget(
      b.world,
      _self,
      b.native,
      b.token! as AuthorityOriginalAttackCallback,
      value,
      b.work.draft,
    )
  _self._p_assertInvocation(b)
  if (result === 1) f.registered = true
  return result
}

export function _m__p_deferFidget(_self: AuthorityOriginalAttackPayload, b: Scope): void {
  _self._p_assertInvocation(b)
  const w = b.work,
    c = _self._p_cell(w),
    s = b.actorState,
    event = w.scheduler.selected()
  check(
    b.kind === 'callback' &&
      b.port === 'afterInterrupt' &&
      !b.context &&
      s === c.state &&
      !s.active &&
      s.flags === 0 &&
      s.process?.phase === 'post-interrupt' &&
      s.process.origin === 'event' &&
      w.after.activeGoals === 0,
    'actual completed Native event tail required',
  )
  check(
    event?.continuation &&
      event.key === c.common.key &&
      event.subject === _self._p_owners().actor.sourcePath &&
      w.postFidget === null,
    'actual same-event single idle continuation required',
  )
  // Close the Source cursor first. #advance retires this exact old event,
  // then executes the genuine435BD0 request in the same transaction.
  w.postFidget = c
}

export function _m__p_prepare(_self: AuthorityOriginalAttackPayload, b: Scope, id: string, goal: 4 | 7 | 18): object | null {
  const o = _self._p_owners()
  check(
    id === o.actor.sourcePath && (b.movement ? goal === b.movement.goalType : goal === 18),
    'native request actor/type mismatch',
  )
  const h = apply(handleFor, o.references, [o.actor])
  check(h, 'actual actor Reference required')
  const f = createOriginalAttackRequestFrame(
      initializeOriginalActorGoalData(freeze({ low: h.low, high: h.high }), goal),
    ),
    record = freeze({})
  if (goal === 7 && _self._p_interrupt(b.work, id, 2) === 0) return null
  apply(weakSet, goals, [
    record,
    { scope: b, frame: f, goalFlags: 0, target: null, added: false, completed: false } satisfies Goal,
  ])
  return record
}

export function _m__p_movement(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): Cell {
  _self._p_assertInvocation(b)
  const c = _self._p_cell(b.work),
    held = apply(weakGet, movementGoals, [value]) as
      | { readonly scope: Scope; readonly common: OriginalAnimationCellView }
      | undefined
  check(
    b.movement &&
      held?.scope === b &&
      held.common === c.common &&
      c.target === null &&
      c.targetId === null &&
      (c.state.frames[0]?.goal === 7 || c.state.frames[0]?.goal === 4) &&
      (c.state.flags & 3) === 1,
    'actual compatible movement root required',
  )
  return c
}

export function _m__p_retargetMovement(_self: AuthorityOriginalAttackPayload, b: Scope, value: object, location: Readonly<{ low: number; high: number }>): void {
  const c = _self._p_movement(b, value)
  check(
    location.low === b.movement!.location.low && location.high === b.movement!.location.high,
    'actual movement target required',
  )
  const state = structuredClone(c.state)
  state.frames[0]!.targetTile = freeze({ ...location })
  _self._p_replace(b.work, freeze({ ...c, state: readOriginalAttackGoalState(state) }))
  const scratch = b.work.scheduler.readScratch(c.common.key)
  b.work.scheduler.stageScratch(c.common.key, {
    ...scratch,
    path: { ...scratch.path, flags: (scratch.path.flags | 4) >>> 0 },
  })
}

export function _m__p_setMovementLocation(_self: AuthorityOriginalAttackPayload, b: Scope, value: object, location: Readonly<{ low: number; high: number }>): void {
  const g = _self._p_goal(b, value)
  check(
    b.movement &&
      !g.added &&
      g.frame.goal === b.movement.goalType &&
      location.low === b.movement.location.low &&
      location.high === b.movement.location.high,
    'actual fresh movement LOCATION required',
  )
  g.frame.targetTile = freeze({ ...location })
}

export function _m__p_conflicts(_self: AuthorityOriginalAttackPayload, b: Scope, value: object, id: string): 0 | 1 {
  const o = _self._p_owners()
  check(id === o.actor.sourcePath, 'foreign duplicate subject')
  const g = _self._p_goal(b, value),
    found = _self._p_query(b.work, id)
  if (!found || !_self._p_has(b.work, id, 18)) return 0
  const c = _self._p_cell(b.work),
    f = c.state.frames[0]
  check(f, 'eligible root frame missing')
  const a = [
      g.frame.self,
      g.frame.target,
      g.frame.block ?? nullHandle,
      g.frame.scratch ?? nullHandle,
      g.frame.parent ?? nullHandle,
    ],
    z = [f.self, f.target, f.block ?? nullHandle, f.scratch ?? nullHandle, f.parent ?? nullHandle]
  for (let i = 0; i < 5; i++) if (!same(a[i]!, z[i]!)) return 0
  return 1
}

export function _m__p_interrupt(_self: AuthorityOriginalAttackPayload, w: Work, id: string, priority: 2 | 3): 0 | 1 {
  const o = _self._p_owners()
  check(id === o.actor.sourcePath && (priority === 2 || priority === 3), 'unsupported interruption tuple')
  const found = _self._p_query(w, id)
  if (!found) return 1
  const c = _self._p_cell(w),
    s = c.state
  check(!s.process, 'selected Attack callback needs its actual synchronous priority path')
  const top = s.frames[s.frames.length - 1]!
  const metadata: import('../OriginalActorGoalSlots').OriginalActorGoalHeader[] = []
  const ids: readonly OriginalAttackGoalId[] = [2, 4, 5, 6, 7, 11, 12, 18, 19, 25, 38, 49, 50, 52, 53, 61, 79, 80]
  for (let i = 0; i < ids.length; i++) {
    const goal = ids[i]!
    const h = readOriginalAttackGoalTable(goal).header
    append(metadata, {
      goal,
      priority: h[1]!,
      header8: h[2]!,
      aliases: [h[5]!, h[6]!, h[7]!] as readonly [number, number, number],
    })
  }
  const decision = decideOriginalActorGoalInterrupt(
    {
      slot: c.common.slot,
      idSlot: c.common.slot,
      flags: s.flags,
      goalDepth: s.frames.length - 1,
      actor: s.frames[0]!.self,
      rootGoal: s.frames[0]!.goal,
      currentGoal: top.goal,
    },
    priority,
    0,
    -1,
    metadata,
  )
  if (!decision.nativeReturn) return 0
  check(decision.action === 'cancel-and-cleanup', 'unjoined native interruption branch')
  const parent = _self._p_current,
    previous = _self._p_externalCleanup
  if (parent) {
    _self._p_assertInvocation(parent)
    check(
      parent.kind === 'request' && parent.work === w && !previous && !w.scheduler.selected(),
      'actual request interruption at an unselected boundary required',
    )
    _self._p_externalCleanup = freeze({ work: w, cell: c })
    _self._p_current = null
  }
  try {
    _self._p_replace(w, freeze({ ...c, state: interruptOriginalAttackGoalRun(s, w.scheduler.clock.clockNative) }))
    _self._p_drainCancellation(w)
    return 1
  } finally {
    if (parent) {
      const child = _self._p_current
      _self._p_current = parent
      _self._p_externalCleanup = previous
      check(child === null, 'request cleanup child did not close')
    }
  }
}

export function _m__p_add(_self: AuthorityOriginalAttackPayload, b: Scope, value: object): 0 | 1 {
  const g = _self._p_goal(b, value),
    w = b.work,
    o = _self._p_owners()
  check(!g.added && !w.after.cell, 'existing same-actor allocation must be interrupted')
  const common = w.scheduler.allocate(o.actor.sourcePath, g.frame.goal)
  if (!common) return 0
  const pins = _self._p_capture(w, g.target),
    scratch = w.scheduler.readScratch(common.key),
    s = createOriginalAttackGoalRun(
      o.actor.sourcePath,
      g.frame,
      w.scheduler.clock.clockNative,
      scratch.frameIntervalMs,
    )
  g.added = true
  _self._p_replace(
    w,
    freeze({
      common,
      state: s,
      target: g.target ? new WeakRef(g.target) : null,
      targetId: g.target?.sourcePath ?? null,
      pins,
      pendingInitial: true,
      goalFlags: 0,
    }),
  )
  w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + _self._p_contribution(w, s, g.frame.goal) })
  return 1
}

export function _m__p_freeContributions(_self: AuthorityOriginalAttackPayload, w: Work): void {
  const state = _self._p_cell(w).state
  //44CF20 retires every surviving frame in ascending native stack order.
  // Reverse callback cleanup does not perform these44C8F0 operations.
  if (state.flags & 1)
    for (let index = 0; index < state.frames.length; index++) {
      const contribution = _self._p_contribution(w, state, state.frames[index]!.goal)
      check(w.after.activeGoals >= contribution, 'native surviving-frame contribution underflow')
      w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals - contribution })
    }
  check(w.after.activeGoals === 0, 'native surviving-frame contributions were not fully retired')
}

export function _m__p_host(_self: AuthorityOriginalAttackPayload, w: Work): OriginalAttackGoalHost {
  const cell = _self._p_cell(w),
    target = cell.target ? live(cell.target) : null
  check(target !== undefined, 'retained target expired')
  const op = (
      name: AuthorityOriginalAttackPort,
      c: OriginalAttackGoalContext | null,
      state?: OriginalAttackGoalState,
      control?: number,
    ) => _self._p_invoke(w, 'callback', target, name, c, c?.state ?? state ?? cell.state, control),
    number = (value: unknown) => integer(value, -0x80000000, 0x7fffffff)
  const source = (name: AuthorityOriginalAttackPort) => (c: OriginalAttackGoalContext) => number(op(name, c))
  return {
    guard: body => w.draft.guard(body),
    validateActor: id => {
      check(id === _self._p_owners().actor.sourcePath, 'foreign actor')
      _self._p_pins(cell.pins)
    },
    validate: c => {
      check(c.state.actorId === _self._p_owners().actor.sourcePath, 'foreign callback context')
      _self._p_pins(cell.pins)
    },
    recover: c => {
      check(same(c.frame.self, cell.pins.rows[0]!.handle), 'self Reference operand changed')
      if (target) {
        const p = cell.pins.rows[cell.pins.rows.length - 1]!
        check(same(c.frame.target, p.handle), 'target Reference operand changed')
      } else
        check(
          same(c.frame.target, nullHandle) || cell.pins.rows.some(p => same(c.frame.target, p.handle)),
          'retained interaction target operand changed',
        )
      return 1
    },
    targetValid: source('targetValid'),
    continuation: source('continuation'),
    needsGetUp: source('needsGetUp'),
    concealed: source('concealed'),
    inAttackRange: source('inAttackRange'),
    nearTarget: source('nearTarget'),
    atTargetLocation: source('atTargetLocation'),
    pathPause: source('pathPause'),
    updateAttack: source('updateAttack'),
    faceTarget: source('faceTarget'),
    selectAttack: source('selectAttack'),
    beginAttack: source('beginAttack'),
    release: source('release'),
    rangedTail: source('rangedTail'),
    standing: source('standing'),
    finish: source('finish'),
    repeatAttack: source('repeatAttack'),
    cleanupRoot: source('cleanupRoot'),
    readPathFlags: c => {
      check(c.state.frames[c.depth] === c.frame, 'actual selected path frame required')
      const current = _self._p_cell(w)
      return w.scheduler.readScratch(current.common.key).path.flags
    },
    setUseRange: source('setUseRange'),
    copyUseTarget: source('copyUseTarget'),
    portalCanClose: source('portalCanClose'),
    queuePortalAnimation: source('queuePortalAnimation'),
    portalUse: source('portalUse'),
    portalValid: source('portalValid'),
    portalPermissionProbe: source('portalPermissionProbe'),
    portalActorPermission: source('portalActorPermission'),
    portalPermissionFeedback: source('portalPermissionFeedback'),
    portalPostUsePermission: source('portalPostUsePermission'),
    beginFidget: source('beginFidget'),
    updateFidget: source('updateFidget'),
    continueFidget: source('continueFidget'),
    debitFidget: source('debitFidget'),
    enableRunning: source('enableRunning'),
    planRunningLocation: source('planRunningLocation'),
    planFlee: source('planFlee'),
    faceFleeTarget: source('faceFleeTarget'),
    stopFleeAction: source('stopFleeAction'),
    planLocation: source('planLocation'),
    selectPathTurn: source('selectPathTurn'),
    turnUpdate: source('turnUpdate'),
    cleanupTurn: source('cleanupTurn'),
    updateLocationPath: source('updateLocationPath'),
    planNearObject: source('planNearObject'),
    planApproach: source('planApproach'),
    approachSound: source('approachSound'),
    usesRangedWeapon: source('usesRangedWeapon'),
    updateApproachTarget: source('updateApproachTarget'),
    updateMoveTarget: source('updateMoveTarget'),
    nextTileInterrupt: source('nextTileInterrupt'),
    moveUpdate: source('moveUpdate'),
    sceneryContext: source('sceneryContext'),
    classifyBlocker: source('classifyBlocker'),
    blockerInteractable: source('blockerInteractable'),
    moveBegin: source('moveBegin'),
    debitMotion: source('debitMotion'),
    interactionAllowed: source('interactionAllowed'),
    cleanupMotion: source('cleanupMotion'),
    legacyNetworkFlags: id => {
      check(id === _self._p_owners().actor.sourcePath, 'foreign native delay actor')
      return number(op('legacyNetworkFlags', null))
    },
    randomDelayMs: (id, minimum, maximum) => {
      check(
        id === _self._p_owners().actor.sourcePath && minimum === 0 && maximum === 300,
        'actual native random-delay tuple required',
      )
      return number(op('randomDelayMs', null))
    },
    resetPathOnPop: (_c, control) => {
      const current = _self._p_cell(w),
        scratch = w.scheduler.readScratch(current.common.key),
        path = { ...scratch.path }
      if ((control & 0x01000000) === 0) path.maximumSteps = 0
      if (control & 0x02000000) path.flags = 1
      w.scheduler.stageScratch(current.common.key, { ...scratch, path })
    },
    resetPathOnTerminate: () => {
      const current = _self._p_cell(w),
        scratch = w.scheduler.readScratch(current.common.key)
      w.scheduler.stageScratch(current.common.key, {
        ...scratch,
        path: { ...scratch.path, ownerDepth: -1, flags: (scratch.path.flags | 1) >>> 0 },
      })
    },
    goalAdded: c => _self._p_addContribution(w, c),
    goalRemoved: c => _self._p_removeContribution(w, c),
    rawInterruptMode: () => number(op('rawInterruptMode', null)),
    cancelAnimationEvents: () => {
      w.scheduler.cancelEvents(_self._p_cell(w).common.key)
    },
    freeSlot: () => {
      _self._p_freeContributions(w)
    },
    afterInterrupt: () => {
      check(op('afterInterrupt', null) === undefined, 'void native tail required')
    },
    budgetInterrupt: c => {
      check(op('budgetInterrupt', c) === undefined, 'void native budget operation required')
    },
  }
}
