import { readAuthorityOriginalNpcStunWordClaim } from '../AuthorityOriginalSpellWorld'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readAuthoritySourceNpcScriptRotationClaim,
  readAuthorityOriginalNpcCriticalTurnClaim,
} from '../AuthorityOriginalSpellWorld'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityEntity } from '../AuthorityTypes'
import type { OriginalDirection } from '../../../shared/ai/OriginalLocomotion'
import type Entity from '../../../shared/entity/Entity'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  findOriginalActorHeader8ZeroGoal,
  readOriginalActorGoalPriority,
  decideOriginalActorGoalInterrupt,
  interruptOriginalActorGoalSlots,
  cancelOriginalActorGoalSlots,
  decideOriginalActorGoalAbort,
  type OriginalActorGoalHandle,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import { findOriginalActorDuplicateGoal, findOriginalActorHeader12ZeroGoal } from '../OriginalActorGoalRequestQueries'
import { readOriginalInitializedActorGoalData, type OriginalInitializedActorGoalData } from '../OriginalActorGoalData'
import { readOriginalAttackGoalTable } from '../OriginalAttackGoalRun'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../../shared/entity/Manager'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import {
  readAuthorityOriginalNpcKnockdownWordClaim,
  readAuthorityOriginalActorAnimationOwners,
  reviewAuthorityOriginalActorAnimationActor,
  readAuthorityOriginalActorAnimationRestoreEnrollment,
  readAuthorityOriginalActorAnimationExternalSlots,
  readAuthorityOriginalActorAnimationSchedulerWork,
  readAuthorityOriginalActorAnimationSchedulerRestore,
  assertAuthorityOriginalActorAnimationSchedulerBinding,
  readAuthorityOriginalDefenderFacingClaim,
  readAuthorityOriginalDefenderSelectionWordClaim,
  readAuthorityOriginalDefenderAttackBodyWordClaim,
  readAuthorityOriginalDefenderCombatExitWordClaim,
  readAuthorityOriginalDefenderDeathWordClaim,
  readAuthorityOriginalNpcDeathTurnClaim,
} from '../AuthorityOriginalSpellWorld'
import { assertOriginalActorRotationWord } from '../OriginalActorArtContent'
import { isOriginalNpcCombatArtContent, readOriginalNpcHitArtClip } from '../OriginalNpcCombatArtContent'
import { readAuthorityOriginalSpellCastingAnimationClock } from '../AuthorityOriginalSpellCasting'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from '../OriginalActorRotation'
import {
  createOriginalQueuedRunState,
  validateOriginalQueuedRunState,
  requestOriginalQueuedTurn,
  stepOriginalQueuedRun,
  interruptOriginalQueuedRun,
  abortOriginalQueuedRun,
  type OriginalQueuedRunState,
  type OriginalQueuedRunHost,
  type OriginalRunContext,
  type OriginalQueuedTurnRequestResult,
} from '../OriginalQueuedRun'
import AuthorityObjectLights from '../AuthorityObjectLights'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import type AuthorityOriginalSourceRestoreGeneration from '../AuthorityOriginalSourceRestore'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerView,
} from '../OriginalAnimationScheduler'
import { copyAuthoritySpatialMove, type AuthoritySpatialMove } from '../AuthoritySpatialOperations'
import {
  copyOriginalActorScreenOffset,
  readOriginalActorAnimationWord,
  type OriginalActorAnimationWord,
} from '../OriginalActorAnimationPose'
import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import {
  apply,
  check,
  cold,
  commonAppend,
  commonFreeze,
  freeze,
  number,
  plain,
  pump,
  type AuthorityOriginalActorAnimationSchedulerRestoreReading,
  type CommonCell,
  type Restore,
  type SharedRegistration,
  type Slot,
  type State,
} from './support'

export function _p_decodeShared(_self: AuthorityOriginalActorAnimation, 
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  reading: AuthorityOriginalActorAnimationSchedulerRestoreReading,
): Readonly<{ after: State; common: readonly CommonCell[] }> {
  const x = plain(input) as any
  check(
    x &&
      Reflect.ownKeys(x).length === 4 &&
      x.version === 1 &&
      x.profile === 'original-actor-animation-shared-v1' &&
      Array.isArray(x.actors) &&
      Array.isArray(x.cells) &&
      x.cells.length <= 216,
    'shared actor snapshot identity required',
  )
  check(x.actors.length === _self._p_state.words.length, 'shared actor enrollment census differs')
  for (let i = 0; i < x.actors.length; i++)
    check(x.actors[i]?.actorId === _self._p_state.words[i]!.actorId, 'shared actor enrollment order differs')
  const slots: Slot[] = [],
    common: CommonCell[] = []
  let prior = -1,
    nextSlot = 0,
    nextSerial = 0
  for (let i = 0; i < x.cells.length; i++) {
    const row = x.cells[i]
    check(row && Reflect.ownKeys(row).length === 6, 'exact shared turn payload DATA required')
    number(row.slot, 215)
    number(row.generation)
    number(row.allocationSerial)
    number(row.localGeneration)
    check(
      row.slot > prior && row.generation > 0 && row.localGeneration > 0 && row.localGeneration <= row.generation,
      'shared physical order or common/local generation differs',
    )
    prior = row.slot
    const actual = reading.cells.find(c => c.slot === row.slot)
    check(
      actual &&
        actual.lane === 'turn' &&
        actual.subject === row.state?.actorId &&
        actual.generation === row.generation &&
        actual.allocationSerial === row.allocationSerial,
      'shared saved turn has no genuine Core candidate key',
    )
    check(
      row.state?.active === true && row.state.process === null && row.state.path?.directions?.length === 200,
      'shared restore requires scheduled actual turn with complete cold buffer',
    )
    const slot: Slot = {
      slot: row.slot,
      generation: row.localGeneration,
      serial: row.allocationSerial,
      state: row.state,
      pump: row.pump,
    }
    commonAppend(slots, slot)
    commonAppend(
      common,
      commonFreeze({
        key: actual.key,
        slot: actual.slot,
        generation: actual.generation,
        allocationSerial: actual.allocationSerial,
        subject: actual.subject,
      }),
    )
    nextSlot = Math.max(nextSlot, row.slot + 1)
    nextSerial = Math.max(nextSerial, number(row.allocationSerial + 1))
  }
  // Reuse the genuine enrollment/content/word/Manager and strict quiescent53
  // decoder before Inputs reserve their ordinary Source reads. Common keys
  // above come only from World's actual Core restore receipt, never this DTO.
  const image = _self._p_decode(
    {
      version: 1,
      profile: 'original-actor-animation-v1',
      clockNative: reading.snapshot.clockNative,
      pumpRemainder: reading.snapshot.pumpRemainder,
      nextSlot,
      nextSerial,
      actors: x.actors,
      slots,
    },
    generation,
    expected,
  )
  const after = freeze({
      revision: number(_self._p_state.revision + 1),
      nextSlot: image.nextSlot,
      nextSerial: image.nextSerial,
      words: image.actors,
      slots: image.slots,
    }),
    joined = commonFreeze(common)
  _self._p_joinShared(after, joined, reading, false)
  return commonFreeze({ after, common: joined })
}

export function prepareSharedRestore(_self: AuthorityOriginalActorAnimation, 
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): PreparedAuthorityOriginalSourceBinding {
  check(
    _self._p_shared && !_self._p_busy && !_self._p_pending && !_self._p_restore && !_self._p_sharedRegistration,
    'shared actor restore requires a quiescent retained lane',
  )
  _self._p_owners()
  check(
    readAuthorityOriginalSourceRestore(generation, expected, 'before').mode === 'restore',
    'actual Source restore generation required',
  )
  const reading = _self._p_schedulerRestore(generation, expected, 'before'),
    decoded = _self._p_decodeShared(input, generation, expected, reading),
    work: Restore = {
      before: _self._p_state,
      after: decoded.after,
      generation,
      expected,
      clockNative: reading.snapshot.clockNative,
      pumpRemainder: reading.snapshot.pumpRemainder,
      phase: 'prepared',
      shared: commonFreeze({ before: _self._p_common, after: decoded.common }),
    }
  _self._p_restore = work
  const owner = new WeakRef(_self),
    perform = (
      op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
    ) => {
      const self = owner.deref()
      check(self && self._p_restore === work && work.shared, 'shared actor restore expired')
      const before = work.shared.before,
        after = work.shared.after
      if (op === 'preflightApply' || op === 'apply') {
        check(
          work.phase === 'prepared' && self._p_state === work.before && self._p_common === before,
          'shared actor restore prefix changed',
        )
        const phase = op === 'apply' ? 'installed' : 'before'
        readAuthorityOriginalSourceRestore(generation, expected, phase)
        self._p_joinShared(work.after, after, self._p_schedulerRestore(generation, expected, phase), false)
        if (op === 'apply') {
          self._p_state = work.after
          self._p_common = after
          work.phase = 'applied'
        }
        return
      }
      if (op === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'shared actor restore undo replay')
        check(
          self._p_state === (work.phase === 'applied' ? work.after : work.before) &&
            self._p_common === (work.phase === 'applied' ? after : before),
          'shared actor restore undo prefix changed',
        )
        return
      }
      if (op === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'shared actor restore rollback replay')
        check(
          self._p_state === (work.phase === 'applied' ? work.after : work.before) &&
            self._p_common === (work.phase === 'applied' ? after : before),
          'shared actor restore rollback prefix changed',
        )
        if (work.phase === 'applied') {
          self._p_state = work.before
          self._p_common = before
        }
        work.phase = 'undone'
        return
      }
      if (op === 'rollbackComplete') {
        check(
          work.phase === 'undone' && self._p_state === work.before && self._p_common === before,
          'actual outer shared actor rewind required',
        )
        readAuthorityOriginalSourceRestore(generation, expected, 'rollback-complete')
        self._p_joinShared(
          work.before,
          before,
          self._p_schedulerRestore(generation, expected, 'rollback-complete'),
          false,
        )
        self._p_restore = null
        return
      }
      if (op === 'publish') {
        check(
          work.phase === 'applied' && self._p_state === work.after && self._p_common === after,
          'shared actor publication before apply',
        )
        readAuthorityOriginalSourceRestore(generation, expected, 'publication')
        self._p_joinShared(work.after, after, self._p_schedulerRestore(generation, expected, 'publication'), false)
        work.phase = 'published'
        self._p_restore = null
        return
      }
      check(
        work.phase === 'prepared' || work.phase === 'published',
        'complete actual shared actor rewind before release',
      )
      self._p_restore = null
    }
  return commonFreeze({
    rollbackBarrier: true,
    preflightApply: () => perform('preflightApply'),
    apply: () => perform('apply'),
    preflightRollback: () => perform('preflightRollback'),
    rollback: () => perform('rollback'),
    publish: () => perform('publish'),
    discard: () => {
      const self = owner.deref()
      if (self && self._p_restore === work) perform('discard')
    },
    rollbackComplete: () => perform('rollbackComplete'),
  })
}

export function _p_registrationState(_self: AuthorityOriginalActorAnimation, 
  binding: SharedRegistration,
  installed: boolean,
): Readonly<{ state: State; common: readonly CommonCell[] }> {
  const w = binding.work
  if (!w) {
    check(
      _self._p_state === binding.before && _self._p_common === binding.commonBefore,
      'shared registration changed a committed lane',
    )
    return { state: binding.before, common: binding.commonBefore }
  }
  check(
    w.draft === binding.draft &&
      w.before === binding.before &&
      w.commonBefore === binding.commonBefore &&
      w.commonAfter === binding.commonAfter &&
      w.after.words === binding.afterWords &&
      w.after.slots === binding.afterSlots &&
      w.after.nextSlot === binding.afterNextSlot &&
      w.after.nextSerial === binding.afterNextSerial,
    'shared registration logical draft prefix changed',
  )
  check(
    w.phase === 'preparing' ||
      w.phase === 'sealed' ||
      w.phase === 'applied' ||
      w.phase === 'undone' ||
      w.phase === 'published',
    'shared registration has an invalid lane phase',
  )
  const actualApplied = w.phase === 'applied' || w.phase === 'published'
  check(
    _self._p_state === (actualApplied ? w.after : w.before) &&
      _self._p_common === (actualApplied ? w.commonAfter : w.commonBefore),
    'shared registration lane apply/undo prefix changed',
  )
  if (installed) check(actualApplied, 'actual lane apply required before shared binding publication')
  return { state: w.after, common: w.commonAfter }
}

export function prepareSharedRegistration(_self: AuthorityOriginalActorAnimation, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalSourceBinding {
  check(
    _self._p_shared && !_self._p_busy && !_self._p_restore && !_self._p_sharedRegistration,
    'shared actor registration is nonreentrant',
  )
  const owners = _self._p_owners()
  if (draft) assertScriptFinalizingDraft(owners.scripts.engine, draft)
  const w = draft ? _self._p_drafts.get(draft) : undefined
  check(
    !_self._p_pending || (w === _self._p_pending && w.draft === draft && (w.phase === 'preparing' || w.phase === 'sealed')),
    'registration belongs to another pending actor draft',
  )
  check(
    readAuthorityOriginalSourceRestore(generation, expected, 'before').mode === 'registration',
    'actual Source registration generation required',
  )
  const reading = _self._p_schedulerRestore(generation, expected, 'before', draft),
    state = w ? w.after : _self._p_state,
    common = w ? w.commonAfter : _self._p_common
  // Authenticate the SAME admitted enrollments before their Input children
  // reserve reads. This does not restore words or remint any common key.
  const world = _self._p_world.deref()
  check(world, 'actor World expired during registration')
  for (let i = 0; i < _self._p_state.words.length; i++) {
    const old = _self._p_state.words[i]!,
      row = readAuthorityOriginalActorAnimationRestoreEnrollment(world, _self, old.actorId, generation, expected),
      lease = _self._p_actors.get(old.actorId)
    check(
      lease?.actor.deref() === row.actor && row.content.identity === old.contentIdentity,
      'registration changed actor enrollment/content',
    )
    assertManagerSpatialAllocation(owners.manager, lease.stamp, row.actor as unknown as Entity)
    assertOriginalActorRotationWord(row.content, _self._p_word(state, old.actorId).currentAid)
  }
  _self._p_joinShared(state, common, reading, false)
  const binding: SharedRegistration = {
    generation,
    expected,
    draft,
    work: w ?? null,
    before: _self._p_state,
    afterWords: state.words,
    afterSlots: state.slots,
    afterNextSlot: state.nextSlot,
    afterNextSerial: state.nextSerial,
    commonBefore: _self._p_common,
    commonAfter: common,
    phase: 'prepared',
  }
  _self._p_sharedRegistration = binding
  const owner = new WeakRef(_self),
    perform = (
      op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
    ) => {
      const self = owner.deref()
      check(self && self._p_sharedRegistration === binding, 'shared actor registration expired')
      if (op === 'preflightApply' || op === 'apply') {
        check(binding.phase === 'prepared', 'shared actor registration apply replay')
        const logical = self._p_registrationState(binding, false),
          phase = op === 'apply' ? 'installed' : 'before'
        readAuthorityOriginalSourceRestore(generation, expected, phase)
        self._p_joinShared(
          logical.state,
          logical.common,
          self._p_schedulerRestore(generation, expected, phase, draft),
          false,
        )
        if (op === 'apply') binding.phase = 'applied'
        return
      }
      if (op === 'preflightRollback' || op === 'rollback') {
        check(binding.phase === 'prepared' || binding.phase === 'applied', 'shared actor registration undo replay')
        self._p_registrationState(binding, false)
        if (op === 'rollback') binding.phase = 'undone'
        return
      }
      if (op === 'rollbackComplete') {
        check(
          binding.phase === 'undone' && self._p_state === binding.before && self._p_common === binding.commonBefore,
          'actual shared registration lane rewind required',
        )
        if (binding.work)
          check(
            binding.work.phase === 'undone' ||
              (!binding.work.receiptStarted &&
                (binding.work.phase === 'preparing' || binding.work.phase === 'sealed')),
            'actual lane undo required before registration quarantine release',
          )
        readAuthorityOriginalSourceRestore(generation, expected, 'rollback-complete')
        self._p_joinShared(
          binding.before,
          binding.commonBefore,
          self._p_schedulerRestore(generation, expected, 'rollback-complete', draft),
          false,
        )
        self._p_sharedRegistration = null
        return
      }
      if (op === 'publish') {
        check(binding.phase === 'applied', 'shared actor registration publication before apply')
        const logical = self._p_registrationState(binding, true)
        readAuthorityOriginalSourceRestore(generation, expected, 'publication')
        self._p_joinShared(
          logical.state,
          logical.common,
          self._p_schedulerRestore(generation, expected, 'publication', draft),
          false,
        )
        binding.phase = 'published'
        self._p_sharedRegistration = null
        return
      }
      check(
        binding.phase === 'prepared' || binding.phase === 'published',
        'complete actual shared registration rewind before release',
      )
      self._p_sharedRegistration = null
    }
  return commonFreeze({
    rollbackBarrier: true,
    preflightApply: () => perform('preflightApply'),
    apply: () => perform('apply'),
    preflightRollback: () => perform('preflightRollback'),
    rollback: () => perform('rollback'),
    publish: () => perform('publish'),
    discard: () => {
      const self = owner.deref()
      if (self && self._p_sharedRegistration === binding) perform('discard')
    },
    rollbackComplete: () => perform('rollbackComplete'),
  })
}

export function prepareRestore(_self: AuthorityOriginalActorAnimation, 
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  clock: Readonly<{ clockNative: number; pumpRemainder: number }>,
): PreparedAuthorityOriginalSourceBinding {
  check(!_self._p_shared, 'shared actor restore requires common candidate key join')
  check(!_self._p_busy && !_self._p_pending && !_self._p_restore, 'actor restore is nonreentrant')
  _self._p_owners()
  const image = _self._p_decode(input, generation, expected)
  check(
    image.clockNative === clock.clockNative && image.pumpRemainder === clock.pumpRemainder,
    'saved actor/sole Casting clock differs',
  )
  readAuthorityOriginalSourceRestore(generation, expected, 'before')
  const work: Restore = {
    before: _self._p_state,
    after: freeze({
      revision: _self._p_state.revision + 1,
      nextSlot: image.nextSlot,
      nextSerial: image.nextSerial,
      words: image.actors,
      slots: image.slots,
    }),
    generation,
    expected,
    clockNative: image.clockNative,
    pumpRemainder: image.pumpRemainder,
    phase: 'prepared',
  }
  _self._p_restore = work
  const owner = new WeakRef(_self),
    perform = (
      op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
    ) => {
      const self = owner.deref()
      check(self && self._p_restore === work, 'actor restore expired')
      if (op === 'preflightApply' || op === 'apply') {
        check(work.phase === 'prepared' && self._p_state === work.before, 'actor restore prefix changed')
        readAuthorityOriginalSourceRestore(generation, expected, op === 'apply' ? 'installed' : 'before')
        if (op === 'apply') {
          self._p_state = work.after
          work.phase = 'applied'
        }
        return
      }
      if (op === 'preflightRollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'actor restore undo replay')
        return
      }
      if (op === 'rollback') {
        check(work.phase === 'prepared' || work.phase === 'applied', 'actor restore rollback replay')
        if (work.phase === 'applied') self._p_state = work.before
        work.phase = 'undone'
        return
      }
      if (op === 'rollbackComplete') {
        check(work.phase === 'undone' && self._p_state === work.before, 'actual outer actor rewind required')
        readAuthorityOriginalSourceRestore(generation, expected, 'rollback-complete')
        self._p_restore = null
        return
      }
      if (op === 'publish') {
        check(work.phase === 'applied', 'actor restore publication before apply')
        const actual = readAuthorityOriginalSpellCastingAnimationClock(self._p_owners().casting)
        check(
          actual.clockNative === work.clockNative && actual.pumpRemainder === work.pumpRemainder,
          'actual restored Casting clock differs',
        )
        work.phase = 'published'
        self._p_restore = null
        return
      }
      check(work.phase === 'prepared' || work.phase === 'published', 'finish actor restore rollback before release')
      self._p_restore = null
    }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => perform('preflightApply'),
    apply: () => perform('apply'),
    preflightRollback: () => perform('preflightRollback'),
    rollback: () => perform('rollback'),
    publish: () => perform('publish'),
    discard: () => {
      const self = owner.deref()
      if (self && self._p_restore === work) perform('discard')
    },
    rollbackComplete: () => perform('rollbackComplete'),
  })
}

export function dispose(_self: AuthorityOriginalActorAnimation): void {
  check(
    !_self._p_busy && !_self._p_pending && !_self._p_restore && !_self._p_sharedRegistration,
    'finish actor frame/restore before disposal',
  )
  const world = _self._p_world.deref()
  check(world, 'actor world expired during disposal')
  const o = readAuthorityOriginalActorAnimationOwners(world, _self)
  for (const binding of _self._p_actors.values()) disposeManagerSpatialAllocation(o.manager, binding.stamp)
  _self._p_actors.clear()
  _self._p_common = commonFreeze([])
  _self._p_shared = false
  _self._p_sharedGrant = null
  _self._p_disposed = true
  _self._p_state = freeze({ revision: 0, nextSlot: 0, nextSerial: 0, words: [], slots: [] })
}
