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
  actorHandleFor,
  actorResolve,
  apply,
  assertDraft,
  check,
  cold,
  commonAppend,
  commonChanged,
  commonFreeze,
  fail,
  freeze,
  invalidatePosition,
  invalidateWord,
  nativePlanningRoute,
  number,
  pcPlanningRoute,
  plain,
  prepareDraft,
  pump,
  turnHeaders,
  type AuthorityOriginalActorAnimationSchedulerRestoreReading,
  type AuthorityOriginalActorSourcePresentation,
  type CommonCell,
  type OriginalActorAnimationNativeWordProof,
  type OriginalActorAnimationPumpCell,
  type OriginalActorAnimationSharedSnapshot,
  type OriginalActorAnimationSnapshot,
  type PreparedAuthorityOriginalActorAnimation,
  type Slot,
  type State,
  type Word,
  type Work,
} from './support'
import {
  criticalTurnRead,
} from '../AuthorityOriginalActorAnimation'

export function bindSharedScheduler(_self: AuthorityOriginalActorAnimation, grant: object): void {
  _self._p_owners()
  check(
    !_self._p_shared &&
      !_self._p_busy &&
      !_self._p_pending &&
      !_self._p_restore &&
      !_self._p_sharedRegistration &&
      _self._p_state.slots.length === 0,
    'shared binding requires a cold genuine actor lane',
  )
  const world = _self._p_world.deref()
  check(world, 'actor World expired')
  assertAuthorityOriginalActorAnimationSchedulerBinding(world, _self, grant)
  _self._p_sharedGrant = grant
  _self._p_shared = true
}

export function _p_commonCell(_self: AuthorityOriginalActorAnimation, w: Work, slot: number): CommonCell {
  check(w.scheduler, 'actual shared turn draft required')
  let found: CommonCell | undefined
  for (let i = 0; i < w.commonAfter.length; i++) if (w.commonAfter[i]!.slot === slot) found = w.commonAfter[i]
  check(found, 'turn payload has no common allocation')
  const actual = w.scheduler.cell(found.key)
  check(
    actual.key === found.key &&
      actual.lane === 'turn' &&
      actual.subject === found.subject &&
      actual.slot === found.slot &&
      actual.generation === found.generation &&
      actual.allocationSerial === found.allocationSerial,
    'common turn allocation changed',
  )
  return found
}

export function enroll(_self: AuthorityOriginalActorAnimation, actorId: string): void {
  check(
    !_self._p_busy && !_self._p_pending && !_self._p_restore && !_self._p_sharedRegistration,
    'quiescent actor enrollment required',
  )
  _self._p_owners()
  const a = _self._p_actor(actorId)
  check(!_self._p_state.words.some(w => w.actorId === actorId), 'actor word provider already enrolled')
  assertOriginalActorRotationWord(a.content, a.initialCurrentAid)
  _self._p_actors.set(actorId, {
    actor: new WeakRef(a.actor),
    offset: a.screenOffset,
    stamp: captureManagerSpatialAllocation(_self._p_owners().manager, a.actor as unknown as Entity),
  })
  _self._p_state = freeze({
    ..._self._p_state,
    words: [
      ..._self._p_state.words,
      { actorId, contentIdentity: a.content.identity, currentAid: a.initialCurrentAid, revision: 0 },
    ],
  })
}

export function readWord(_self: AuthorityOriginalActorAnimation, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  generation?: AuthorityOriginalSourceRestoreGeneration,
): number | null {
  const o = _self._p_owners(),
    id = actor.sourcePath,
    row = _self._p_state.words.find(w => w.actorId === id)
  if (!row) return null
  const binding = _self._p_actors.get(id)
  check(binding?.actor.deref() === actor, 'foreign actor word allocation')
  assertManagerSpatialAllocation(o.manager, binding.stamp, actor as unknown as Entity)
  if (_self._p_restore) {
    check(generation === undefined || generation === _self._p_restore.generation, 'foreign actor word generation')
    readAuthorityOriginalSourceRestore(
      _self._p_restore.generation,
      _self._p_restore.expected,
      _self._p_restore.phase === 'applied'
        ? 'installed'
        : _self._p_restore.phase === 'undone'
          ? 'rollback-complete'
          : 'before',
    )
  }
  if (draft) {
    apply(assertDraft, o.scripts.engine, [draft])
    const w = _self._p_drafts.get(draft)
    if (w) {
      check(
        _self._p_pending === w && (w.phase === 'preparing' || w.phase === 'sealed') && _self._p_state === w.before,
        'actor word draft prefix expired',
      )
      return _self._p_word(w.after, id).currentAid
    }
  }
  return row.currentAid
}

export function readPose(_self: AuthorityOriginalActorAnimation, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ currentAid: number; screenOffset: readonly [number, number]; direction: OriginalDirection }> | null {
  const word = _self.readWord(actor, draft)
  if (word === null) return null
  const a = _self._p_actors.get(actor.sourcePath)
  check(a, 'actor pose lease unavailable')
  const state = draft ? (_self._p_drafts.get(draft)?.after ?? _self._p_state) : _self._p_state
  return freeze({
    currentAid: word,
    screenOffset: _self._p_word(state, actor.sourcePath).screenOffset ?? a.offset,
    direction: ((word >>> 11) & 7) as OriginalDirection,
  })
}

export function captureNativeWords(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  draft: ScriptTransactionDraft,
) {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  check(
    _self._p_world.deref() === world &&
      !_self._p_pending &&
      !_self._p_restore &&
      !_self._p_sharedRegistration &&
      _self._p_state.words.length === 1,
    'quiescent sole Native defender word provider required',
  )
  const word = _self._p_state.words[0]!,
    lease = _self._p_actors.get(word.actorId),
    actor = lease?.actor.deref()
  check(lease && actor, 'Native defender word allocation expired')
  nativePlanningRoute()(world, _self, native, aid, actor)
  assertManagerSpatialAllocation(o.manager, lease.stamp, actor as unknown as Entity)
  const proof = commonFreeze({}) as OriginalActorAnimationNativeWordProof
  _self._p_nativeWords.set(proof, {
    world: new WeakRef(world),
    native: new WeakRef(native),
    aid: new WeakRef(aid),
    draft: new WeakRef(draft),
    state: new WeakRef(_self._p_state),
    actor: new WeakRef(actor),
    lease: new WeakRef(lease),
    currentAid: word.currentAid,
  })
  return commonFreeze({
    proof,
    rows: commonFreeze([commonFreeze({ actor: new WeakRef(actor), currentAid: word.currentAid })]),
  })
}

export function assertNativeWords(_self: AuthorityOriginalActorAnimation, 
  proof: OriginalActorAnimationNativeWordProof,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  draft: ScriptTransactionDraft,
): void {
  const p = _self._p_nativeWords.get(proof),
    actor = p?.actor.deref(),
    lease = p?.lease.deref()
  check(
    p &&
      actor &&
      lease &&
      p.world.deref() === world &&
      p.native.deref() === native &&
      p.aid.deref() === aid &&
      p.draft.deref() === draft &&
      _self._p_world.deref() === world &&
      p.state.deref() === _self._p_state &&
      !_self._p_pending &&
      !_self._p_restore,
    'Native defender word proof expired or changed',
  )
  const word = _self._p_state.words[0]!,
    actual = _self._p_actors.get(word.actorId)
  check(
    actual === lease && actual.actor.deref() === actor && word.currentAid === p.currentAid,
    'Native defender word lease changed',
  )
  nativePlanningRoute()(world, _self, native, aid, actor)
  assertManagerSpatialAllocation(_self._p_owners().manager, actual.stamp, actor as unknown as Entity)
}

export function capturePcWords(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  check(
    _self._p_world.deref() === world && !_self._p_pending && !_self._p_restore && !_self._p_sharedRegistration,
    'quiescent independent actor words required',
  )
  // Followers are published by the AI pose owner. Their queued-turn bank
  // is a cache and cannot become a second CurrentAid provider for planning.
  const words = _self._p_state.words.filter(word => _self._p_presentationActor(word.actorId).kind !== 'follower')
  const actors = words.map(word => {
    const lease = _self._p_actors.get(word.actorId),
      actor = lease?.actor.deref()
    check(lease && actor, 'PC observed actor expired')
    assertManagerSpatialAllocation(o.manager, lease.stamp, actor as unknown as Entity)
    return actor
  })
  pcPlanningRoute()(world, _self, aid, actors)
  const proof = commonFreeze({}) as OriginalActorAnimationNativeWordProof
  _self._p_pcWords.set(proof, {
    world: new WeakRef(world),
    aid: new WeakRef(aid),
    draft: new WeakRef(draft),
    state: new WeakRef(_self._p_state),
    actors: commonFreeze(actors.map(actor => new WeakRef(actor))),
  })
  return commonFreeze({
    proof,
    rows: commonFreeze(
      actors.map((actor, i) => commonFreeze({ actor: new WeakRef(actor), currentAid: words[i]!.currentAid })),
    ),
  })
}

export function assertPcWords(_self: AuthorityOriginalActorAnimation, 
  proof: OriginalActorAnimationNativeWordProof,
  world: AuthorityOriginalSpellWorld,
  aid: AuthorityOriginalCurrentAid,
  draft: ScriptTransactionDraft,
): void {
  const p = _self._p_pcWords.get(proof)
  check(
    p &&
      p.world.deref() === world &&
      p.aid.deref() === aid &&
      p.draft.deref() === draft &&
      p.state.deref() === _self._p_state &&
      _self._p_world.deref() === world &&
      !_self._p_pending &&
      !_self._p_restore &&
      !_self._p_sharedRegistration,
    'PC observed actor words expired or changed',
  )
  const actors = p.actors.map((ref, i) => {
    const actor = ref.deref(),
      word = _self._p_state.words[i],
      lease = word && _self._p_actors.get(word.actorId)
    check(actor && word && lease?.actor.deref() === actor, 'PC observed actor roster changed')
    assertManagerSpatialAllocation(_self._p_owners().manager, lease.stamp, actor as unknown as Entity)
    return actor
  })
  pcPlanningRoute()(world, _self, aid, actors)
}

export function _p_review(_self: AuthorityOriginalActorAnimation, w: Work, phase: Work['phase'], sourceDraft?: ScriptTransactionDraft): void {
  _self._p_owners()
  check(
    sourceDraft === undefined || (phase === 'preparing' && sourceDraft === w.draft),
    'actor review requires its actual preparing draft',
  )
  check(
    _self._p_pending === w &&
      w.phase === phase &&
      _self._p_state === (phase === 'applied' ? w.after : w.before) &&
      _self._p_common === (phase === 'applied' ? w.commonAfter : w.commonBefore),
    'actor frame prefix changed',
  )
  for (const row of w.before.words) {
    const a = _self._p_actor(row.actorId, sourceDraft)
    check(a.content.identity === row.contentIdentity, 'actor animation content changed')
  }
}

export function _p_work(_self: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft): Work {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  check(!_self._p_restore && !_self._p_sharedRegistration, 'source generation binding reserves actor work')
  const world = _self._p_world.deref()
  check(world, 'actor world expired')
  const scheduler = _self._p_shared
    ? readAuthorityOriginalActorAnimationSchedulerWork(world, _self, draft, _self._p_sharedGrant!)
    : null
  check(_self._p_shared === Boolean(scheduler), 'actual shared actor binding changed')
  // Repeated43EB30 installs in one native callback retain that callback's
  // exact Input draft. Finalization/receipt reviews keep their existing
  // committed-view path after the synchronous claim has closed.
  const old = _self._p_drafts.get(draft)
  if (old) {
    _self._p_review(old, 'preparing', draft)
    check(old.scheduler === scheduler, 'shared draft adapter changed')
    return old
  }
  check(!_self._p_pending, 'another actor animation draft is outstanding')
  const w: Work = {
    draft,
    before: _self._p_state,
    after: _self._p_state,
    phase: 'preparing',
    guardApplied: false,
    receiptStarted: false,
    clock: scheduler
      ? scheduler.clock.clockNative
      : readAuthorityOriginalSpellCastingAnimationClock(o.casting).clockNative,
    scheduler,
    commonBefore: _self._p_common,
    commonAfter: _self._p_common,
    lastOperation: null,
    wordInvalidations: [],
    offsetWrites: [],
    presentationWrites: [],
    attackSelectionActor: null,
    attackBodyActor: null,
    combatExitActor: null,
    deathActor: null,
    deathTurnActor: null,
    criticalTurnRead: null,
    knockdownActor: null,
    stunActor: null,
  }
  _self._p_pending = w
  _self._p_drafts.set(draft, w)
  const owner = new WeakRef(_self)
  try {
    draft.enlist({
      rollbackBarrier: true,
      preflightApply() {
        owner.deref()!._p_review(w, 'sealed')
      },
      apply() {
        const self = owner.deref()
        check(self, 'actor registry expired')
        self._p_review(w, 'sealed')
        w.guardApplied = true
      },
      rollback() {},
      discard() {
        const self = owner.deref()
        if (!self) return
        check(w.phase !== 'applied' || self._p_pending !== w, 'actor world undo required before guard release')
        if (self._p_pending === w) self._p_pending = null
      },
      publish() {},
    })
  } catch (e) {
    _self._p_pending = null
    throw e
  }
  return w
}

export function _p_write(_self: AuthorityOriginalActorAnimation, w: Work, id: string, word: number, redraw = false): void {
  number(word, 0xffffffff)
  const old = _self._p_word(w.after, id),
    a = _self._p_actor(id, w.draft)
  assertOriginalActorRotationWord(a.content, word)
  if (word === old.currentAid && !redraw) return
  if (word !== old.currentAid) {
    check(old.revision < Number.MAX_SAFE_INTEGER, 'word revision exhausted')
    w.after = _self._p_replaceWord(w.after, freeze({ ...old, currentAid: word, revision: old.revision + 1 }))
  }
  apply(invalidateWord, _self._p_owners().lights, [a.actor, w.draft])
  w.wordInvalidations.push(id)
  w.presentationWrites.push(freeze({ kind: 'word', actorId: id }))
}

export function acceptsAttackSelectionRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.attackSelectionActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function stageAttackBody(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
  const claim = readAuthorityOriginalDefenderAttackBodyWordClaim(world, _self, grant, draft)
  check(
    _self._p_world.deref() === world && !claim.screenOffset,
    'defender attack body belongs to another World or offset claim',
  )
  const w = _self._p_work(draft),
    actor = _self._p_actor(claim.actor.sourcePath, draft)
  check(actor.actor === claim.actor, 'defender body lost its genuine actor allocation')
  w.attackBodyActor = claim.actor
  _self._p_write(w, claim.actor.sourcePath, claim.word, true)
}

export function stageAttackOffset(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
  const claim = readAuthorityOriginalDefenderAttackBodyWordClaim(world, _self, grant, draft)
  check(_self._p_world.deref() === world && claim.screenOffset, 'actual defender offset claim required')
  const w = _self._p_work(draft),
    a = _self._p_actor(claim.actor.sourcePath, draft),
    old = _self._p_word(w.after, claim.actor.sourcePath),
    lease = _self._p_actors.get(old.actorId)
  check(
    a.actor === claim.actor && lease?.actor.deref() === claim.actor,
    'defender offset lost its genuine allocation',
  )
  const before = old.screenOffset ?? lease.offset,
    after = copyOriginalActorScreenOffset(claim.screenOffset)
  if (before[0] !== after[0] || before[1] !== after[1]) {
    check(old.revision < Number.MAX_SAFE_INTEGER, 'pose revision exhausted')
    w.after = _self._p_replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
  }
  const step = freeze({ actorId: old.actorId, before, after })
  w.offsetWrites.push(step)
  w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
  apply(invalidatePosition, _self._p_owners().lights, [claim.actor, draft])
}

export function acceptsAttackBodyRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.attackBodyActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function acceptsCombatExitRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.combatExitActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function stageKnockdown(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
  const claim = readAuthorityOriginalNpcKnockdownWordClaim(world, _self, grant, draft)
  check(_self._p_world.deref() === world, 'NPC knockdown belongs to another actor World')
  const w = _self._p_work(draft),
    a = _self._p_actor(claim.actor.sourcePath, draft)
  check(a.actor === claim.actor, 'NPC knockdown lost its genuine allocation')
  w.knockdownActor = claim.actor
  if (!claim.screenOffset) {
    _self._p_write(w, claim.actor.sourcePath, claim.word, true)
    return
  }
  const old = _self._p_word(w.after, claim.actor.sourcePath),
    lease = _self._p_actors.get(old.actorId)
  check(
    lease?.actor.deref() === claim.actor && claim.word === old.currentAid,
    'NPC GetUp offset requires its installed word',
  )
  const before = old.screenOffset ?? lease.offset,
    after = copyOriginalActorScreenOffset(claim.screenOffset)
  if (before[0] !== after[0] || before[1] !== after[1]) {
    check(old.revision < Number.MAX_SAFE_INTEGER, 'NPC pose revision exhausted')
    w.after = _self._p_replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
  }
  const step = freeze({ actorId: old.actorId, before, after })
  w.offsetWrites.push(step)
  w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
  apply(invalidatePosition, _self._p_owners().lights, [claim.actor, draft])
}

export function acceptsKnockdownRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.knockdownActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function stageStun(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
  const claim = readAuthorityOriginalNpcStunWordClaim(world, _self, grant, draft)
  check(_self._p_world.deref() === world, 'NPC stun belongs to another actor World')
  const w = _self._p_work(draft),
    a = _self._p_actor(claim.actor.sourcePath, draft)
  check(a.actor === claim.actor, 'NPC stun lost its genuine allocation')
  w.stunActor = claim.actor
  if (!claim.screenOffset) {
    _self._p_write(w, claim.actor.sourcePath, claim.word, true)
    return
  }
  const old = _self._p_word(w.after, claim.actor.sourcePath),
    lease = _self._p_actors.get(old.actorId)
  check(
    lease?.actor.deref() === claim.actor && claim.word === old.currentAid,
    'NPC stun offset requires its installed word',
  )
  const before = old.screenOffset ?? lease.offset,
    after = copyOriginalActorScreenOffset(claim.screenOffset)
  if (before[0] !== after[0] || before[1] !== after[1]) {
    check(old.revision < Number.MAX_SAFE_INTEGER, 'NPC pose revision exhausted')
    w.after = _self._p_replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
  }
  const step = freeze({ actorId: old.actorId, before, after })
  w.offsetWrites.push(step)
  w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
  apply(invalidatePosition, _self._p_owners().lights, [claim.actor, draft])
}

export function acceptsStunRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.stunActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function acceptsDeathRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.deathActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function acceptsAttackOffsetRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  field: 3 | 4,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft),
    writes = w?.offsetWrites.filter(step => step.actorId === actor.sourcePath),
    index = field - 3
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    writes?.length &&
    (writes[0]!.before[index]! | 0) === observed &&
    (writes.at(-1)!.after[index]! | 0) === current
  )
}

export function _p_rotation(_self: AuthorityOriginalActorAnimation, w: Work, c: OriginalRunContext, cleanup: boolean): number {
  const id = c.state.actorId,
    a = _self._p_actor(id, w.draft),
    facts = a.facts
  const host = {
    guard: <T>(fn: () => T) => w.draft.guard(fn),
    spellFlags: () => facts.spellFlags,
    objectType: () => facts.type,
    critterFlags: () => facts.critterFlags,
    currentAid: () => _self._p_word(w.after, id).currentAid,
    combatMode: () => facts.combatMode,
    isActiveActor: () => facts.activeActor,
    rotationMode: () => facts.rotationMode,
    withRotation: (word: number, rotation: number) => ((word & ~0x3800) | (rotation << 11)) >>> 0,
    validateArt: (word: number) => {
      assertOriginalActorRotationWord(a.content, word)
      return 0
    },
    setCurrentAid: (_id: string, word: number) => _self._p_write(w, id, word),
    storeGoalAid: (word: number) => {
      c.frame.word = word
    },
  }
  return (cleanup ? cleanupOriginalActorRotation : stepOriginalActorRotation)(host, id, c.frame.rotation!)
    .nativeReturn
}

export function _p_advance(_self: AuthorityOriginalActorAnimation, w: Work, input: Slot, external = false): Slot {
  let q = input.state,
    p = input.pump
  const common = w.scheduler ? _self._p_commonCell(w, input.slot) : null
  if (!external && q.active && !q.process && q.dueAnimationMs <= w.clock) {
    check(p.queuedType2 === 1, 'due actor event is not retained')
    p = freeze({ ...p, queuedType2: 0, consumed: p.consumed + 1 })
  }
  const unavailable = (): never => fail('reached non-turn physical goal requires its registered owner')
  const h: OriginalQueuedRunHost = {
    guard: body => w.draft.guard(body),
    validateActor: id => {
      _self._p_actor(id, w.draft)
    },
    admitRun: unavailable,
    interruptPriority: unavailable,
    executionFlags: () => 0,
    mode: () => 0,
    rawCleanupMode: () => 0,
    rawInterruptMode: () => 0,
    encumbrance: unavailable,
    location: unavailable,
    prone: unavailable,
    concealedNonPc: unavailable,
    isPc: unavailable,
    rotation: unavailable,
    routeLimit: unavailable,
    pathFlags: unavailable,
    findRoute: unavailable,
    stopAction: unavailable,
    rotate: (c, cleanup) => _self._p_rotation(w, c, cleanup),
    nextTileInterrupt: unavailable,
    sceneryContext: unavailable,
    classifyBlocker: unavailable,
    blockerInteractable: unavailable,
    interactionAllowed: unavailable,
    moveBegin: unavailable,
    moveUpdate: unavailable,
    runCost: unavailable,
    discardedStandWord: unavailable,
    cleanupRoot: unavailable,
    defaultDelayMs: unavailable,
    randomDelayMs: unavailable,
    goalAdded: () => {},
    goalRemoved: () => {},
    cancelAnimationEvents: id => {
      check(id === q.actorId && p.cancellationGeneration !== p.generation, 'duplicate/foreign actor cancellation')
      if (common)
        check(w.scheduler!.cancelEvents(common.key) === p.queuedType2, 'common/local turn cancellation differs')
      p = freeze({
        ...p,
        queuedType2: 0,
        cancelled: p.cancelled + p.queuedType2,
        cancelCalls: p.cancelCalls + 1,
        cancellationGeneration: p.generation,
      })
    },
    freeSlot: id => {
      check(
        id === q.actorId && p.queuedType2 === 0 && p.cancellationGeneration === p.generation,
        'actor free requires exact cancellation',
      )
      p = freeze({ ...p, activeCount: 0, freed: p.freed + 1 })
    },
    afterInterrupt: id => {
      const a = _self._p_actor(id, w.draft)
      check(
        (a.facts.critterFlags & 0x40000) === 0 && (a.facts.critterFlags2 & 2) === 0,
        'reached nonempty termination fidget capability',
      )
    },
    budgetInterrupt: () => {},
  }
  const step = stepOriginalQueuedRun(q, q.process?.animationMs ?? w.clock, q.process?.scheduleBase ?? 'current', h)
  w.lastOperation = step.operation
  q = step.state
  if (step.operation === 'schedule') {
    check(p.activeCount === 1 && p.queuedType2 === 0, 'actor event replacement differs')
    p = freeze({ ...p, queuedType2: 1, scheduled: p.scheduled + 1 })
  }
  let serial = input.serial
  if (step.operation === 'schedule' && !w.scheduler) {
    serial = w.after.nextSerial
    number(serial)
    check(serial < Number.MAX_SAFE_INTEGER, 'event insertion serial exhausted')
    w.after = freeze({ ...w.after, nextSerial: serial + 1 })
  }
  const after = freeze({ ...input, serial, state: q, pump: p })
  _self._p_pump(after)
  _self._p_replaceSlot(w, after)
  if (common) {
    if (step.operation === 'schedule') w.scheduler!.schedule(common.key, q.dueAnimationMs)
    if (q.process === null) {
      const selected = w.scheduler!.selected()
      if (selected?.key === common.key) {
        check(selected.continuation, 'actual turn event was not taken')
        w.scheduler!.finishEvent(common.key)
      } else check(external, 'selected turn event changed before completion')
      if (!q.active) {
        w.scheduler!.release(common.key)
        w.commonAfter = commonChanged(w.commonAfter, common.slot, null)
      }
    }
  }
  return after
}

export function _p_pump(_self: AuthorityOriginalActorAnimation, s: Slot): void {
  const p = s.pump
  check(p.generation === s.generation && p.activeCount === Number(s.state.active), 'actor active generation mismatch')
  for (const value of [p.scheduled, p.consumed, p.cancelled, p.cancelCalls, p.freed]) number(value)
  check(
    p.scheduled === p.consumed + p.cancelled + p.queuedType2 && p.activeCount === p.generation - p.freed,
    'actor event/slot conservation differs',
  )
  if (!s.state.process) {
    check(p.queuedType2 === p.activeCount, 'scheduled actor event count differs')
    check(
      p.cancelCalls === p.freed && p.cancellationGeneration === (s.state.active ? null : p.generation),
      'saved actor cancellation generation differs',
    )
  }
}

export function _p_goalActor(_self: AuthorityOriginalActorAnimation, id: string, draft?: ScriptTransactionDraft): OriginalActorGoalHandle {
  const o = _self._p_owners(),
    a = _self._p_actor(id, draft),
    lease = _self._p_actors.get(id)
  check(lease?.actor.deref() === a.actor, 'goal query lost its actual actor word lease')
  assertManagerSpatialAllocation(o.manager, lease.stamp, a.actor as unknown as Entity)
  const handle = apply(actorHandleFor, o.references, [a.actor]),
    resolved = handle ? apply(actorResolve, o.references, [handle]) : null
  check(
    handle &&
      resolved?.entity === a.actor &&
      resolved.handle.low === handle.low &&
      resolved.handle.high === handle.high,
    'goal query requires its actual current Reference handle',
  )
  return freeze({ low: handle.low, high: handle.high })
}

export function _p_goalSlots(_self: AuthorityOriginalActorAnimation, state: State, id: string, actor: OriginalActorGoalHandle, w?: Work): readonly OriginalActorGoalSlot[] {
  // External rows have no admitted flags/frame/cleanup adapter in this finite
  // turn-only owner. A common lane or numeric DTO cannot grant that role.
  check(
    !_self._p_external().some(s => s.actorId === id && s.active),
    'reached another registered goal owner requires its cleanup adapter',
  )
  const rows: OriginalActorGoalSlot[] = []
  for (const s of state.slots) {
    const q = s.state
    if (q.actorId !== id) continue
    _self._p_pump(s)
    check(q.frames.every(f => f.goal === 0x35) && q.frames.length <= 1, 'turn query reached an unowned goal header')
    const live = q.active || q.process !== null
    if (_self._p_shared && live) {
      if (w) {
        const c = _self._p_commonCell(w, s.slot)
        check(c.subject === id, 'turn query common subject differs')
      } else {
        const c = _self._p_common.find(c => c.slot === s.slot)
        check(c && c.subject === id, 'turn query lost its private current common membership')
      }
    }
    rows.push(
      freeze({
        slot: s.slot,
        idSlot: live ? s.slot : -1,
        flags: q.flags,
        goalDepth: q.frames.length - 1,
        actor,
        rootGoal: q.frames[0]?.goal ?? -1,
        currentGoal: q.frames[q.frames.length - 1]?.goal ?? -1,
      }),
    )
  }
  return freeze(rows)
}

export function _p_interrupt(_self: AuthorityOriginalActorAnimation, w: Work, id: string, priority: number, secondary: number, forced: number): number {
  check(
    Number.isInteger(priority) && priority >= 0 && priority <= 6 && secondary === 0 && (forced === 1 || forced === 0),
    'exact native priority arguments required',
  )
  const actor = _self._p_goalActor(id, w.draft)
  return interruptOriginalActorGoalSlots(actor, priority, secondary, forced, {
    guard: body => w.draft.guard(body),
    legacyNetworkFlags: () => _self._p_owners().legacyNetworkFlags,
    slots: () => {
      const current = _self._p_goalActor(id, w.draft)
      check(
        current.low === actor.low && current.high === actor.high,
        'actor Reference changed during live interruption',
      )
      return _self._p_goalSlots(w.after, id, actor, w)
    },
    interrupt: (row, p) => {
      const currentActor = _self._p_goalActor(id, w.draft)
      check(
        currentActor.low === actor.low && currentActor.high === actor.high,
        'actor Reference changed before interruption',
      )
      const slot = w.after.slots.find(s => s.slot === row.slot)
      check(
        slot &&
          slot.state.actorId === id &&
          slot.state.flags === row.flags &&
          slot.state.frames.length - 1 === row.goalDepth &&
          slot.state.frames[0]?.goal === row.rootGoal &&
          slot.state.frames[slot.state.frames.length - 1]?.goal === row.currentGoal,
        'live turn payload changed before interruption',
      )
      _self._p_pump(slot)
      let current = -1
      if (w.scheduler) {
        const common = _self._p_commonCell(w, slot.slot),
          selected = w.scheduler.selected()
        if (selected?.key === common.key) {
          check(
            selected.continuation &&
              selected.lane === 'turn' &&
              selected.subject === id &&
              selected.dueNative === (slot.state.process?.eventMs ?? slot.state.dueAnimationMs),
            'foreign current turn event',
          )
          current = slot.slot
        }
      }
      check(
        slot.state.process === null || current === slot.slot,
        'finish actual noncurrent native process before external interruption',
      )
      const decision = decideOriginalActorGoalInterrupt(row, p, 0, current, turnHeaders)
      if (decision.nativeReturn === 0 || decision.action === 'keep-header8') return decision.nativeReturn
      if (decision.action === 'mark-current') {
        _self._p_replaceSlot(w, freeze({ ...slot, state: freeze({ ...slot.state, flags: decision.flags }) }))
        return 1
      }
      check(decision.action === 'cancel-and-cleanup', 'unadmitted raw cleanup decision')
      let s = freeze({ ...slot, state: interruptOriginalQueuedRun(slot.state, w.clock, _self._p_interruptHost(w, id)) })
      _self._p_replaceSlot(w, s)
      for (let n = 0; s.state.process; n++) {
        check(n < 128, 'bounded turn cleanup did not finish')
        s = _self._p_advance(w, s, true)
      }
      return 1
    },
  })
}

export function readOwnedTurn(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  key: OriginalAnimationCellKey,
  draft: ScriptTransactionDraft,
): OriginalActorGoalSlot {
  const o = _self._p_owners()
  check(_self._p_world.deref() === world && _self._p_shared && !_self._p_restore, 'actual shared turn World required')
  apply(assertDraft, o.scripts.engine, [draft])
  const w = _self._p_drafts.get(draft)
  if (w)
    check(
      _self._p_pending === w && w.phase === 'preparing' && _self._p_state === w.before,
      'actual preparing turn query required',
    )
  const membership = w?.commonAfter ?? _self._p_common,
    common = membership.find(row => row.key === key)
  check(common, 'actual owned turn key required')
  if (w) _self._p_commonCell(w, common.slot)
  const slot = (w?.after ?? _self._p_state).slots.find(row => row.slot === common.slot),
    lease = _self._p_actors.get(common.subject),
    actor = lease?.actor.deref()
  check(
    slot &&
      lease &&
      actor &&
      slot.state.actorId === common.subject &&
      slot.state.frames.every(frame => frame.goal === 53) &&
      slot.state.frames.length <= 1,
    'actual retained turn payload required',
  )
  _self._p_pump(slot)
  assertManagerSpatialAllocation(o.manager, lease.stamp, actor as unknown as Entity)
  const handle = apply(actorHandleFor, o.references, [actor])
  check(handle && apply(actorResolve, o.references, [handle])?.entity === actor, 'actual turn Reference required')
  return freeze({
    slot: slot.slot,
    idSlot: slot.slot,
    flags: slot.state.flags,
    goalDepth: slot.state.frames.length - 1,
    actor: freeze({ low: handle.low, high: handle.high }),
    rootGoal: slot.state.frames[0]?.goal ?? -1,
    currentGoal: slot.state.frames.at(-1)?.goal ?? -1,
  })
}

export function interruptDeathTurn(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): number {
  const claim = readAuthorityOriginalNpcDeathTurnClaim(world, _self, grant, draft)
  check(_self._p_world.deref() === world, 'actual NPC death turn World required')
  return draft.guard(() => {
    const w = _self._p_work(draft),
      row = _self.readOwnedTurn(world, claim.key, draft),
      slot = w.after.slots.find(s => s.slot === row.slot),
      common = _self._p_commonCell(w, row.slot)
    check(
      slot && common.key === claim.key && common.subject === claim.actor.sourcePath && slot.state.process === null,
      'actual quiescent NPC death turn required',
    )
    const selected = w.scheduler!.selected()
    check(selected?.key !== claim.key, 'death turn must be a noncurrent allocation')
    const decision = decideOriginalActorGoalInterrupt(row, 5, 0, -1, turnHeaders)
    check(
      decision.action === 'cancel-and-cleanup' && decision.nativeReturn === 1,
      'actual priority5 turn cancellation required',
    )
    w.deathTurnActor = claim.actor
    let current = freeze({
      ...slot,
      state: interruptOriginalQueuedRun(slot.state, w.clock, _self._p_interruptHost(w, common.subject)),
    })
    _self._p_replaceSlot(w, current)
    for (let n = 0; current.state.process; n++) {
      check(n < 128, 'NPC death turn cleanup limit reached')
      current = _self._p_advance(w, current, true)
    }
    check(
      !current.state.active && !w.commonAfter.some(c => c.key === claim.key),
      'NPC death turn must retire its own slot',
    )
    readAuthorityOriginalNpcDeathTurnClaim(world, _self, grant, draft)
    return 1
  })
}

export function acceptsDeathTurnRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.deathTurnActor === actor &&
    observed === _self._p_word(w.before, actor.sourcePath).currentAid &&
    current === _self._p_word(w.after, actor.sourcePath).currentAid
  )
}

export function interruptCriticalTurn(_self: AuthorityOriginalActorAnimation, world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): number {
  const claim = readAuthorityOriginalNpcCriticalTurnClaim(world, _self, grant, draft)
  check(_self._p_world.deref() === world, 'actual NPC critical turn World required')
  return draft.guard(() => {
    const w = _self._p_work(draft),
      row = _self.readOwnedTurn(world, claim.key, draft),
      slot = w.after.slots.find(s => s.slot === row.slot),
      common = _self._p_commonCell(w, row.slot)
    check(
      slot &&
        common.key === claim.key &&
        common.subject === claim.actor.sourcePath &&
        slot.state.process === null &&
        !w.criticalTurnRead,
      'actual once-only quiescent critical turn required',
    )
    check(w.scheduler!.selected()?.key !== claim.key, 'critical turn must be a noncurrent allocation')
    const decision = decideOriginalActorGoalInterrupt(row, claim.priority, 0, -1, turnHeaders)
    check(
      decision.action === 'cancel-and-cleanup' && decision.nativeReturn === 1,
      'actual priority-based critical turn cancellation required',
    )
    w.criticalTurnRead = commonFreeze({ actor: claim.actor, before: _self._p_word(w.after, common.subject).currentAid })
    let current = freeze({
      ...slot,
      state: interruptOriginalQueuedRun(slot.state, w.clock, _self._p_interruptHost(w, common.subject)),
    })
    _self._p_replaceSlot(w, current)
    for (let n = 0; current.state.process; n++) {
      check(n < 128, 'NPC critical turn cleanup limit reached')
      current = _self._p_advance(w, current, true)
    }
    check(
      !current.state.active && !w.commonAfter.some(c => c.key === claim.key),
      'NPC critical turn must retire its own slot',
    )
    readAuthorityOriginalNpcCriticalTurnClaim(world, _self, grant, draft)
    return 1
  })
}

export function acceptsCriticalTurnRead(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const w = _self._p_drafts.get(draft)
  return !!(
    _self._p_world.deref() === world &&
    w &&
    _self._p_pending === w &&
    w.phase === 'preparing' &&
    _self._p_state === w.before &&
    w.criticalTurnRead?.actor === actor &&
    w.criticalTurnRead.before === observed &&
    _self._p_word(w.after, actor.sourcePath).currentAid === current
  )
}

export function _p_interruptHost(_self: AuthorityOriginalActorAnimation, w: Work, id: string): OriginalQueuedRunHost {
  const missing = (): never => fail('unreached interruption port')
  return {
    guard: body => w.draft.guard(body),
    validateActor: actor => {
      check(actor === id, 'foreign actor interruption')
      _self._p_actor(actor, w.draft)
    },
    executionFlags: () => 0,
    mode: () => 0,
    admitRun: missing,
    interruptPriority: missing,
    rawCleanupMode: missing,
    rawInterruptMode: missing,
    encumbrance: missing,
    location: missing,
    prone: missing,
    concealedNonPc: missing,
    isPc: missing,
    rotation: missing,
    routeLimit: missing,
    pathFlags: missing,
    findRoute: missing,
    stopAction: missing,
    rotate: missing,
    nextTileInterrupt: missing,
    sceneryContext: missing,
    classifyBlocker: missing,
    blockerInteractable: missing,
    interactionAllowed: missing,
    moveBegin: missing,
    moveUpdate: missing,
    runCost: missing,
    discardedStandWord: missing,
    cleanupRoot: missing,
    defaultDelayMs: missing,
    randomDelayMs: missing,
    goalAdded: missing,
    goalRemoved: missing,
    cancelAnimationEvents: missing,
    freeSlot: missing,
    afterInterrupt: missing,
    budgetInterrupt: missing,
  }
}

export function hasHeader8ZeroGoal(_self: AuthorityOriginalActorAnimation, actorId: string, draft?: ScriptTransactionDraft): boolean {
  const o = _self._p_owners()
  let state = _self._p_state,
    work: Work | undefined
  if (draft) {
    apply(assertDraft, o.scripts.engine, [draft])
    work = _self._p_drafts.get(draft)
    if (work) {
      check(
        _self._p_pending === work &&
          (work.phase === 'preparing' || work.phase === 'sealed') &&
          _self._p_state === work.before,
        'actor query draft prefix expired',
      )
      state = work.after
    }
  }
  // Passive reads grant no mutation and use only the retained private current
  // membership. Actual requests/interruptions rejoin every key through Work.cell.
  return _self._p_hasHeader8Zero(state, actorId, draft, work)
}

export function readPriority(_self: AuthorityOriginalActorAnimation, actorId: string, draft: ScriptTransactionDraft): number {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  let state = _self._p_state
  const work = _self._p_drafts.get(draft)
  if (work) {
    check(
      _self._p_pending === work &&
        (work.phase === 'preparing' || work.phase === 'sealed') &&
        _self._p_state === work.before,
      'actor priority draft prefix expired',
    )
    state = work.after
  }
  const actor = _self._p_goalActor(actorId, draft)
  return readOriginalActorGoalPriority(_self._p_goalSlots(state, actorId, actor, work), actor, turnHeaders)
}

export function cancel(_self: AuthorityOriginalActorAnimation, actorId: string, draft: ScriptTransactionDraft): number {
  const o = _self._p_owners()
  apply(assertDraft, o.scripts.engine, [draft])
  return draft.guard(() => {
    const actor = _self._p_goalActor(actorId, draft),
      review = () => {
        const current = _self._p_goalActor(actorId, draft)
        check(current.low === actor.low && current.high === actor.high, 'actor Reference changed during cancellation')
      }
    return cancelOriginalActorGoalSlots(actor, {
      guard: body => draft.guard(body),
      // The genuine Source actor reader admits only realtime Editor mode0.
      // This is the explicit modern control policy, not a borrowed global.
      cancellationMode: () => {
        review()
        return 0
      },
      slots: () => {
        review()
        const w = _self._p_drafts.get(draft)
        if (w) check(_self._p_pending === w && w.phase === 'preparing', 'cancellation draft expired')
        return _self._p_goalSlots(w?.after ?? _self._p_state, actorId, actor, w)
      },
      abort: row => {
        review()
        const w = _self._p_work(draft),
          slot = w.after.slots.find(s => s.slot === row.slot)
        check(
          slot &&
            slot.state.actorId === actorId &&
            slot.state.flags === row.flags &&
            slot.state.frames.length - 1 === row.goalDepth &&
            slot.state.frames[0]?.goal === row.rootGoal &&
            slot.state.frames.at(-1)?.goal === row.currentGoal,
          'live force-abort payload changed',
        )
        _self._p_pump(slot)
        let current = -1
        if (w.scheduler) {
          const common = _self._p_commonCell(w, slot.slot),
            selected = w.scheduler.selected()
          if (selected?.key === common.key) {
            check(
              selected.continuation &&
                selected.lane === 'turn' &&
                selected.subject === actorId &&
                selected.dueNative === (slot.state.process?.eventMs ?? slot.state.dueAnimationMs),
              'foreign current force-abort event',
            )
            current = slot.slot
          }
        }
        check(
          slot.state.process === null || current === slot.slot,
          'finish actual noncurrent process before force-abort',
        )
        const decision = decideOriginalActorGoalAbort(row, current)
        if (decision.nativeReturn === 0) return 0
        if (decision.action === 'mark-current') {
          _self._p_replaceSlot(w, freeze({ ...slot, state: freeze({ ...slot.state, flags: decision.flags }) }))
          return 1
        }
        check(decision.action === 'cancel-and-cleanup', 'force-abort requires actual cleanup')
        let s = freeze({
          ...slot,
          state: abortOriginalQueuedRun(slot.state, w.clock, _self._p_interruptHost(w, actorId)),
        })
        _self._p_replaceSlot(w, s)
        for (let n = 0; s.state.process; n++) {
          check(n < 128, 'bounded force-abort cleanup did not finish')
          s = _self._p_advance(w, s, true)
        }
        review()
        return 1
      },
    })
  })
}

export function _p_requestQuery(_self: AuthorityOriginalActorAnimation, actorId: string, draft: ScriptTransactionDraft) {
  apply(assertDraft, _self._p_owners().scripts.engine, [draft])
  let state = _self._p_state
  const work = _self._p_drafts.get(draft)
  if (work) {
    check(
      _self._p_pending === work &&
        (work.phase === 'preparing' || work.phase === 'sealed') &&
        _self._p_state === work.before,
      'actor request query draft prefix expired',
    )
    state = work.after
  }
  const actor = _self._p_goalActor(actorId, draft)
  return { actor, rows: _self._p_goalSlots(state, actorId, actor, work) }
}

export function hasConflictingAttackGoal(_self: AuthorityOriginalActorAnimation, 
  actorId: string,
  data: OriginalInitializedActorGoalData,
  draft: ScriptTransactionDraft,
): boolean {
  const { actor, rows } = _self._p_requestQuery(actorId, draft),
    request = readOriginalInitializedActorGoalData(data)
  check(
    request.goalType === 18 && request.self.low === actor.low && request.self.high === actor.high,
    'actual initialized actor Attack18 DATA required',
  )
  const h = readOriginalAttackGoalTable(18).header
  return (
    findOriginalActorDuplicateGoal(rows, actor, request, [h[5]!, h[6]!, h[7]!], () =>
      fail('matching attack frame requires its defining payload owner'),
    ) !== null
  )
}

export function requestTurn(_self: AuthorityOriginalActorAnimation, 
  actorId: string | null,
  requested: number,
  draft: ScriptTransactionDraft,
): OriginalQueuedTurnRequestResult {
  if (actorId === null) {
    apply(assertDraft, _self._p_owners().scripts.engine, [draft])
    return Object.freeze({ status: 'null-actor', nativeReturn: 0, registered: false, scheduled: false, state: null })
  }
  return draft.guard(() => {
    const w = _self._p_work(draft)
    let acquired: Slot | null = null
    let acquiredCommon: OriginalAnimationCellView | null = null
    const world = _self._p_world.deref()
    check(world, 'actor World expired')
    const seed = world.readFollowerTurnSeed(_self, actorId, draft)
    if (seed !== null) {
      const old = _self._p_word(w.after, actorId),
        a = _self._p_actor(actorId, draft)
      assertOriginalActorRotationWord(a.content, seed)
      // Adopt the actual idle AI facing before433440 examines rotation. This
      // is a cache refresh, not43EB30: the public word already has this value.
      w.after = _self._p_replaceWord(w.after, freeze({ ...old, currentAid: seed }))
    }
    const r = requestOriginalQueuedTurn(actorId, requested, w.clock, {
      guard: body => draft.guard(body),
      rotation: id => {
        _self._p_goalActor(id, draft)
        return (_self._p_word(w.after, id).currentAid >>> 11) & 7
      },
      admitTurn: id => Number(_self._p_actor(id, draft).facts.canTurn),
      combatMode: () => 0,
      isActiveActor: () => true,
      hasHeader8ZeroGoal: (id, _capture) => Number(_self._p_hasHeader8Zero(w.after, id, draft, w)),
      interruptPriority: (id, p, s, f) => _self._p_interrupt(w, id, p, s, f),
      acquireTurnSlot: id => {
        _self._p_actor(id, draft)
        let old: Slot | undefined, index: number
        if (w.scheduler) {
          acquiredCommon = w.scheduler.allocate(id)
          if (!acquiredCommon) return null
          const actual = w.scheduler.cell(acquiredCommon.key)
          check(
            actual.lane === 'turn' &&
              actual.subject === id &&
              actual.key === acquiredCommon.key &&
              actual.slot === acquiredCommon.slot &&
              actual.generation === acquiredCommon.generation &&
              actual.allocationSerial === acquiredCommon.allocationSerial,
            'foreign shared turn allocation',
          )
          index = actual.slot
          old = w.after.slots.find(s => s.slot === index)
          check(!old || (!old.state.active && !old.state.process), 'common allocator reused a live turn payload')
          w.commonAfter = commonChanged(
            w.commonAfter,
            index,
            commonFreeze({
              key: actual.key,
              slot: index,
              generation: actual.generation,
              allocationSerial: actual.allocationSerial,
              subject: id,
            }),
          )
        } else {
          old = w.after.slots.find(s => !s.state.active && !s.state.process)
          const reserved = new Set(_self._p_external().map(s => s.slot))
          index = old?.slot ?? w.after.nextSlot
          while (reserved.has(index)) index++
          if (index >= 216) return null
        }
        const generation = (old?.generation ?? 0) + 1
        number(generation)
        if (!w.scheduler) check(w.after.nextSerial < Number.MAX_SAFE_INTEGER, 'event insertion serial exhausted')
        const state = old ? freeze({ ...old.state, actorId: id }) : cold(id),
          cell = old ? freeze({ ...old.pump, generation, cancellationGeneration: null }) : pump(generation)
        const serial = w.scheduler ? acquiredCommon!.allocationSerial : w.after.nextSerial
        acquired = freeze({ slot: index, generation, serial, state, pump: cell })
        w.after = freeze({
          ...w.after,
          nextSlot: Math.max(w.after.nextSlot, index + 1),
          nextSerial: Math.max(w.after.nextSerial, serial + 1),
          slots: old ? w.after.slots.map(s => (s.slot === old.slot ? acquired! : s)) : [...w.after.slots, acquired],
        })
        return state
      },
      goalAdded: () => {},
      scheduleTurn: (context, delay) => {
        check(acquired && delay === 5 && context.state.actorId === actorId, 'foreign turn event')
        if (w.scheduler) {
          check(acquiredCommon, 'shared registration lacks its common cell')
          w.scheduler.schedule(acquiredCommon.key, context.state.dueAnimationMs)
        }
        return 1
      },
    })
    if (r.registered) {
      check(acquired && r.state, 'registered turn lacks actual slot')
      const a = acquired as Slot
      _self._p_replaceSlot(
        w,
        freeze({
          ...a,
          state: r.state,
          pump: freeze({
            ...a.pump,
            activeCount: 1 as const,
            queuedType2: r.scheduled ? (1 as const) : (0 as const),
            scheduled: a.pump.scheduled + Number(r.scheduled),
          }),
        }),
      )
      check(r.scheduled, 'owned native event insertion failed after registration')
    }
    return r
  })
}

export function prepareFinalizedWorld(_self: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft): PreparedAuthorityOriginalActorAnimation | undefined {
  const w = _self._p_drafts.get(draft)
  if (!w) return undefined
  _self._p_review(w, 'preparing')
  w.after = freeze({ ...w.after, revision: w.before.revision + 1 })
  w.phase = 'sealed'
  const world = _self._p_world.deref()
  check(world, 'actor World expired')
  const followerPoses = world.prepareFollowerTurnPoses(_self, draft)
  let followerApplied = 0
  Object.freeze(w.wordInvalidations)
  Object.freeze(w.offsetWrites)
  Object.freeze(w.presentationWrites)
  const owner = new WeakRef(_self),
    wordOperations = w.wordInvalidations.length > 0 || w.offsetWrites.length > 0
  function call(op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'): void {
    const self = owner.deref()
    check(self, 'actor owner expired')
    check(self._p_pending === w, 'actor receipt expired')
    if (op === 'preflightApply' || op === 'apply') {
      self._p_review(w, 'sealed')
      if (op === 'apply') {
        check(w.guardApplied, 'actual enlisted actor guard required')
        self._p_state = w.after
        self._p_common = w.commonAfter
        w.phase = 'applied'
        w.receiptStarted = true
        for (const pose of followerPoses) {
          followerApplied++
          pose.apply()
        }
      }
      return
    }
    if (op === 'preflightRollback') {
      check(w.phase === 'sealed' || w.phase === 'applied', 'actor undo replay')
      return
    }
    if (op === 'rollback') {
      check(w.phase === 'sealed' || w.phase === 'applied', 'actor rollback replay')
      if (w.phase === 'applied') {
        for (let i = followerApplied - 1; i >= 0; i--) followerPoses[i]!.rollback()
        self._p_state = w.before
        self._p_common = w.commonBefore
      }
      w.phase = 'undone'
      return
    }
    if (op === 'publish') {
      self._p_review(w, 'applied')
      for (const pose of followerPoses) pose.publish?.()
      w.phase = 'published'
      self._p_pending = null
      return
    }
    for (const pose of followerPoses) pose.discard?.()
    check(w.phase !== 'applied' || self._p_pending === null, 'undo or publish actor frame first')
    if (self._p_pending === w) self._p_pending = null
  }
  const receipt: PreparedAuthorityOriginalActorAnimation = Object.freeze({
    rollbackBarrier: true,
    movementOperations: Object.freeze([]) as readonly [],
    lightOperations: Object.freeze([]) as readonly [],
    wordOperations,
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => {
      const self = owner.deref()
      if (self && self._p_pending === w) call('discard')
    },
  })
  w.receipt = receipt
  return receipt
}

export function readFinalizedPoseWords(_self: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft): readonly Word[] {
  const w = _self._p_drafts.get(draft)
  check(
    w && _self._p_pending === w && w.phase === 'sealed' && _self._p_state === w.before,
    'actual sealed actor word tape required',
  )
  // Include unchanged words with retained native work. A same-draft Party
  // transition must preserve that cell's idle pose even before its first
  // callback; this does not turn a cache seed into a public word setter.
  const changed = new Set([
    ...w.wordInvalidations,
    ...w.after.slots.filter(s => s.state.active || s.state.process !== null).map(s => s.state.actorId),
  ])
  return freeze(w.after.words.filter(row => changed.has(row.actorId)))
}

export function readSourceWordInvalidations(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  receipt: PreparedAuthorityOriginalActorAnimation,
): readonly AuthorityEntity[] {
  check(_self._p_world.deref() === world, 'actual actor animation World required')
  const w = _self._p_drafts.get(draft)
  check(w && w.receipt === receipt, 'actual sealed actor receipt required')
  _self._p_review(w, 'sealed')
  check(w.offsetWrites.length === 0, 'combined projectile frame needs its ordered defender offset producer')
  // These are retained runtime references, not serializable animation DATA.
  return commonFreeze(w.wordInvalidations.map(id => _self._p_actor(id).actor))
}

export function readSourcePresentationOperations(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  receipt: PreparedAuthorityOriginalActorAnimation,
): readonly AuthorityOriginalActorSourcePresentation[] {
  check(_self._p_world.deref() === world, 'actual actor presentation World required')
  const w = _self._p_drafts.get(draft)
  check(w && w.receipt === receipt, 'actual sealed actor presentation receipt required')
  _self._p_review(w, 'sealed')
  return commonFreeze(
    w.presentationWrites.map(step => {
      if (step.kind === 'word') return commonFreeze({ kind: 'word' as const, actor: _self._p_actor(step.actorId).actor })
      const a = _self._p_actor(step.write.actorId),
        location = commonFreeze([a.actor.base.location.x, a.actor.base.location.y]) as readonly [number, number]
      return commonFreeze({
        kind: 'offset' as const,
        movement: copyAuthoritySpatialMove({
          actor: a.actor,
          from: { map: a.actor.map, location, offset: step.write.before },
          to: { map: a.actor.map, location, offset: step.write.after },
          reason: 'original-frame',
        }),
      })
    }),
  )
}

export function readSourcePoseOperations(_self: AuthorityOriginalActorAnimation, 
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  receipt: PreparedAuthorityOriginalActorAnimation,
): Readonly<{
  moves: readonly AuthoritySpatialMove[]
  lights: readonly Readonly<{ kind: 'offset'; actor: AuthorityEntity; offset: readonly [number, number] }>[]
}> {
  check(_self._p_world.deref() === world, 'actual actor pose World required')
  const w = _self._p_drafts.get(draft)
  check(w && w.receipt === receipt, 'actual sealed actor pose receipt required')
  _self._p_review(w, 'sealed')
  const moves: AuthoritySpatialMove[] = [],
    lights: Readonly<{ kind: 'offset'; actor: AuthorityEntity; offset: readonly [number, number] }>[] = []
  for (const step of w.offsetWrites) {
    const a = _self._p_actor(step.actorId),
      location = commonFreeze([a.actor.base.location.x, a.actor.base.location.y]) as readonly [number, number]
    commonAppend(
      moves,
      copyAuthoritySpatialMove({
        actor: a.actor,
        from: { map: a.actor.map, location, offset: step.before },
        to: { map: a.actor.map, location, offset: step.after },
        reason: 'original-frame',
      }),
    )
    commonAppend(lights, commonFreeze({ kind: 'offset' as const, actor: a.actor, offset: step.after }))
  }
  return commonFreeze({ moves: commonFreeze(moves), lights: commonFreeze(lights) })
}

export function stepSharedEvent(_self: AuthorityOriginalActorAnimation, 
  draft: ScriptTransactionDraft,
): Readonly<{ status: 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
  check(_self._p_shared && !_self._p_busy && !_self._p_restore, 'shared turn dispatch is nonreentrant')
  _self._p_busy = true
  try {
    return draft.guard(() => {
      const w = _self._p_work(draft),
        selected = w.scheduler!.selected()
      check(selected && selected.continuation && selected.lane === 'turn', 'actual in-flight turn event required')
      let common: CommonCell | undefined
      for (let i = 0; i < w.commonAfter.length; i++)
        if (w.commonAfter[i]!.key === selected.key) common = w.commonAfter[i]
      check(common && common.subject === selected.subject, 'selected event has no genuine turn payload')
      _self._p_commonCell(w, common.slot)
      const slot = w.after.slots.find(s => s.slot === common!.slot)
      check(
        slot && slot.state.actorId === selected.subject && (slot.state.active || slot.state.process !== null),
        'selected turn payload is not active',
      )
      check(
        (slot!.state.process?.eventMs ?? slot!.state.dueAnimationMs) === selected.dueNative,
        'selected turn deadline differs',
      )
      const after = _self._p_advance(w, slot)
      return Object.freeze({
        status: after.state.process
          ? ('continued' as const)
          : after.state.active
            ? ('scheduled' as const)
            : ('ended' as const),
        operation: w.lastOperation,
      })
    })
  } finally {
    _self._p_busy = false
  }
}

export function snapshotShared(_self: AuthorityOriginalActorAnimation): OriginalActorAnimationSharedSnapshot {
  check(
    _self._p_shared && !_self._p_busy && !_self._p_pending && !_self._p_restore && !_self._p_sharedRegistration,
    'shared actor snapshot requires quiescence',
  )
  _self._p_owners()
  const cells: {
    slot: number
    generation: number
    allocationSerial: number
    localGeneration: number
    state: OriginalQueuedRunState
    pump: OriginalActorAnimationPumpCell
  }[] = []
  for (let i = 0; i < _self._p_state.words.length; i++) {
    const row = _self._p_state.words[i]!,
      a = _self._p_presentationActor(row.actorId)
    assertOriginalActorRotationWord(a.content, row.currentAid)
  }
  for (let i = 0; i < _self._p_common.length; i++) {
    const c = _self._p_common[i]!,
      slot = _self._p_state.slots.find(s => s.slot === c.slot)
    check(
      slot && slot.state.process === null && slot.state.actorId === c.subject,
      'finish shared turn callback before Save',
    )
    _self._p_pump(slot)
    commonAppend(
      cells,
      commonFreeze({
        slot: c.slot,
        generation: c.generation,
        allocationSerial: c.allocationSerial,
        localGeneration: slot.generation,
        state: slot.state,
        pump: slot.pump,
      }),
    )
  }
  return commonFreeze({
    version: 1,
    profile: 'original-actor-animation-shared-v1',
    actors: _self._p_state.words,
    cells: commonFreeze(cells),
  })
}

export function drainCurrent(_self: AuthorityOriginalActorAnimation): Readonly<{ operations: number; events: number }> {
  check(!_self._p_shared, 'shared actor dispatch belongs to its genuine World pump')
  check(!_self._p_busy && !_self._p_pending && !_self._p_restore, 'finish actor prefix before dispatch')
  _self._p_busy = true
  let operations = 0,
    events = 0
  try {
    const o = _self._p_owners(),
      clock = readAuthorityOriginalSpellCastingAnimationClock(o.casting).clockNative
    for (;;) {
      const due = _self._p_state.slots
        .filter(
          s => s.state.process || (s.state.active && s.pump.queuedType2 === 1 && s.state.dueAnimationMs <= clock),
        )
        .sort(
          (a, b) =>
            (a.state.process?.eventMs ?? a.state.dueAnimationMs) -
              (b.state.process?.eventMs ?? b.state.dueAnimationMs) || b.serial - a.serial,
        )[0]
      if (!due) break
      check(operations < 4096, 'actor native operation ceiling reached')
      if (!due.state.process) events++
      const tx = apply(prepareDraft, o.scripts.engine, [
        (draft: ScriptTransactionDraft) => {
          const w = _self._p_work(draft)
          check(w.clock === clock, 'accepted actor clock changed')
          _self._p_advance(w, due)
        },
        { scriptId: 'engine:original-actor-animation', line: 0 },
      ])
      try {
        tx.commit()
      } catch (e) {
        tx.rollback()
        throw e
      }
      tx.flushEffects()
      check(tx.publicationErrors.length === 0, 'actor publication failed')
      operations++
    }
    return Object.freeze({ operations, events })
  } catch (e) {
    _self._p_blocked = e
    throw e
  } finally {
    _self._p_busy = false
  }
}

export function snapshot(_self: AuthorityOriginalActorAnimation): OriginalActorAnimationSnapshot {
  check(!_self._p_shared, 'shared actor snapshots require their common ledger join')
  check(!_self._p_busy && !_self._p_pending && !_self._p_restore, 'cannot save pending actor process')
  _self._p_owners()
  check(
    _self._p_state.slots.every(s => s.state.process === null),
    'finish native callback process before Save',
  )
  for (const row of _self._p_state.words) {
    const a = _self._p_presentationActor(row.actorId)
    assertOriginalActorRotationWord(a.content, row.currentAid)
  }
  for (const s of _self._p_state.slots) _self._p_pump(s)
  const clock = readAuthorityOriginalSpellCastingAnimationClock(_self._p_owners().casting)
  return freeze({
    version: 1,
    profile: 'original-actor-animation-v1',
    clockNative: clock.clockNative,
    pumpRemainder: clock.pumpRemainder,
    nextSlot: _self._p_state.nextSlot,
    nextSerial: _self._p_state.nextSerial,
    actors: _self._p_state.words,
    slots: _self._p_state.slots,
  })
}

export function assertBindings(_self: AuthorityOriginalActorAnimation, 
  expected: {
    manager: unknown
    map: unknown
    player: unknown
    scripts: unknown
    resources: unknown
    references: unknown
    currentAid?: unknown
  },
  actor?: AuthorityEntity,
): void {
  const o = _self._p_owners()
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references'] as const)
    check(o[key] === expected[key], 'foreign actor word supplier: ' + key)
  if (expected.currentAid !== undefined) check(expected.currentAid === o.currentAid, 'foreign current-word owner')
  if (actor)
    check(
      _self._p_actors.get(actor.sourcePath)?.actor.deref() === actor &&
        _self._p_state.words.some(w => w.actorId === actor.sourcePath),
      'actor has no genuine word lease',
    )
}

export function _p_decode(_self: AuthorityOriginalActorAnimation, 
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): OriginalActorAnimationSnapshot {
  const x = plain(input) as any
  check(
    x && Reflect.ownKeys(x).length === 8 && x.version === 1 && x.profile === 'original-actor-animation-v1',
    'actor snapshot identity required',
  )
  number(x.clockNative)
  number(x.pumpRemainder, 4)
  number(x.nextSlot, 216)
  number(x.nextSerial)
  check(
    Array.isArray(x.actors) &&
      x.actors.length === _self._p_state.words.length &&
      Array.isArray(x.slots) &&
      x.slots.length <= 216,
    'actor snapshot roster differs',
  )
  const ids = new Set<string>(),
    indices = new Set<number>(),
    serials = new Set<number>(),
    activeActors = new Set<string>()
  for (let i = 0; i < x.actors.length; i++) {
    const row = readOriginalActorAnimationWord(x.actors[i])
    x.actors[i] = row
    check(!ids.has(row.actorId), 'saved actor identity required')
    ids.add(row.actorId)
    const old = _self._p_word(_self._p_state, row.actorId),
      world = _self._p_world.deref()
    check(world, 'actor world expired during restore decode')
    const a = readAuthorityOriginalActorAnimationRestoreEnrollment(world, _self, row.actorId, generation, expected),
      lease = _self._p_actors.get(row.actorId)
    check(lease?.actor.deref() === a.actor, 'saved actor lost its actual word lease')
    assertManagerSpatialAllocation(_self._p_owners().manager, lease.stamp, a.actor as unknown as Entity)
    check(
      row.contentIdentity === old.contentIdentity && row.contentIdentity === a.content.identity,
      'saved actor content differs',
    )
    number(row.currentAid, 0xffffffff)
    number(row.revision)
    assertOriginalActorRotationWord(a.content, row.currentAid)
    if (row.hitStartedAtMs !== undefined)
      check(
        row.hitStartedAtMs <= x.clockNative &&
          a.kind === 'source-defender' &&
          isOriginalNpcCombatArtContent(a.content) &&
          readOriginalNpcHitArtClip(a.content, a.initialCurrentAid),
        'saved hit requires its admitted NPC and ART',
      )
  }
  for (const slot of x.slots) {
    check(slot && Reflect.ownKeys(slot).length === 5, 'saved slot DATA required')
    number(slot.slot, 215)
    number(slot.generation)
    check(slot.generation >= 1, 'saved slot generation required')
    number(slot.serial)
    check(
      slot.slot < x.nextSlot && slot.serial < x.nextSerial && !indices.has(slot.slot) && !serials.has(slot.serial),
      'saved slot order/generation differs',
    )
    indices.add(slot.slot)
    serials.add(slot.serial)
    const q = validateOriginalQueuedRunState(slot.state),
      p = slot.pump
    slot.state = q
    check(
      q &&
        p &&
        Reflect.ownKeys(q).length === 10 &&
        ids.has(q.actorId) &&
        typeof q.active === 'boolean' &&
        q.process === null &&
        Array.isArray(q.frames) &&
        q.frames.length < 2,
      'saved scheduled53 frame required',
    )
    number(q.flags, 0xffffffff)
    check(
      q.currentState === 0 && q.frameIntervalMs === 0 && q.extraTarget === null,
      'saved turn scratch outside admitted profile',
    )
    number(q.dueAnimationMs)
    check(
      q.flags === (q.active ? 1 : 0) && q.frames.length === (q.active ? 1 : 0),
      'saved quiescent turn flags/frames differ',
    )
    if (q.active) {
      check(!activeActors.has(q.actorId), 'duplicate active header8-zero actor goal')
      activeActors.add(q.actorId)
    }
    for (const frame of q.frames) {
      check(
        Reflect.ownKeys(frame).length === 8 &&
          frame.goal === 0x35 &&
          Reflect.ownKeys(frame.target).length === 2 &&
          frame.target.low === 0 &&
          frame.target.high === 0 &&
          frame.opaque7 === -1 &&
          frame.blocker === null &&
          frame.originalWord === 0xffffffff &&
          frame.runCounter === 0,
        'saved turn frame differs',
      )
      number(frame.rotation, 7)
      number(frame.word, 0xffffffff)
    }
    const path = q.path
    check(
      Reflect.ownKeys(path).length === 10 &&
        Reflect.ownKeys(path.from).length === 2 &&
        Reflect.ownKeys(path.target).length === 2 &&
        path.flags === 1 &&
        path.capacity === 200 &&
        path.index === 0 &&
        path.count === 0 &&
        path.maximumSteps === 0 &&
        path.maximumLimit === 0 &&
        [-1, 0].includes(path.ownerDepth) &&
        path.from.low === 0 &&
        path.from.high === 0 &&
        path.target.low === 0 &&
        path.target.high === 0 &&
        path.directions.every(n => n === 0),
      'saved cold turn path history differs',
    )
    check(
      typeof p === 'object' &&
        Reflect.ownKeys(p).length === 9 &&
        [0, 1].includes(p.queuedType2) &&
        [0, 1].includes(p.activeCount) &&
        (p.cancellationGeneration === null || Number.isSafeInteger(p.cancellationGeneration)),
      'saved event cell differs',
    )
    _self._p_pump(slot)
  }
  return freeze(x)
}

export function _p_schedulerRestore(_self: AuthorityOriginalActorAnimation, 
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalActorAnimationSchedulerRestoreReading {
  check(_self._p_shared && _self._p_sharedGrant, 'actual shared actor grant required')
  const world = _self._p_world.deref()
  check(world, 'actor World expired during generation binding')
  const reading = readAuthorityOriginalActorAnimationSchedulerRestore(
      world,
      _self,
      generation,
      expected,
      phase,
      _self._p_sharedGrant,
      draft,
    ),
    s = reading.snapshot
  check(
    s &&
      s.version === 1 &&
      s.profile === 'original-animation-scheduler-v1' &&
      (s.phase === 'idle' || s.phase === 'pumping') &&
      Array.isArray(reading.cells),
    'genuine common scheduler generation reading required',
  )
  number(s.clockNative)
  number(s.pumpRemainder, 4)
  return reading
}

export function _p_joinShared(_self: AuthorityOriginalActorAnimation, 
  state: State,
  common: readonly CommonCell[],
  reading: AuthorityOriginalActorAnimationSchedulerRestoreReading,
  idle: boolean,
): void {
  const s = reading.snapshot
  if (idle)
    check(
      s.phase === 'idle' && s.pending.length === 0 && s.inFlight === null && s.pumpEvents === 0,
      'shared actor Save/restore requires merged idle Core',
    )
  let turns = 0
  for (let i = 0; i < reading.cells.length; i++) {
    const actual = reading.cells[i]!,
      saved = s.cells.find(c => c.slot === actual.slot)
    check(
      saved &&
        saved.lane === actual.lane &&
        saved.subject === actual.subject &&
        saved.generation === actual.generation &&
        saved.allocationSerial === actual.allocationSerial,
      'common candidate key/image membership changed',
    )
    if (actual.lane === 'turn') turns++
  }
  check(turns === common.length && reading.cells.length === s.cells.length, 'common turn payload census differs')
  for (let i = 0; i < state.slots.length; i++) {
    const slot = state.slots[i]!
    if (slot.state.active || slot.state.process !== null) {
      let joined = false
      for (let n = 0; n < common.length; n++)
        if (common[n]!.slot === slot.slot && common[n]!.subject === slot.state.actorId) joined = true
      check(joined, 'live turn payload escaped its common allocation')
    }
  }
  for (let i = 0; i < common.length; i++) {
    const c = common[i]!,
      actual = reading.cells.find(row => row.slot === c.slot),
      slot = state.slots.find(row => row.slot === c.slot)
    check(
      actual &&
        actual.key === c.key &&
        actual.lane === 'turn' &&
        actual.subject === c.subject &&
        actual.generation === c.generation &&
        actual.allocationSerial === c.allocationSerial,
      'common turn key/generation/subject changed',
    )
    check(
      slot && slot.state.actorId === c.subject && slot.generation <= c.generation,
      'shared turn local payload identity changed',
    )
    _self._p_pump(slot)
    const q = slot.state,
      p = slot.pump,
      same = (e: Readonly<{ slot: number; generation: number; allocationSerial: number }>) =>
        e.slot === c.slot && e.generation === c.generation && e.allocationSerial === c.allocationSerial
    let queued = 0
    for (let n = 0; n < s.main.length; n++) {
      const e = s.main[n]!
      if (same(e)) {
        check(e.dueNative === q.dueAnimationMs, 'common MAIN turn deadline changed')
        queued++
      }
    }
    for (let n = 0; n < s.pending.length; n++) {
      const e = s.pending[n]!
      if (same(e)) {
        check(e.dueNative === q.dueAnimationMs, 'common PENDING turn deadline changed')
        queued++
      }
    }
    const current = s.inFlight !== null && same(s.inFlight)
    check(queued === p.queuedType2, 'common/lane turn queued-event conservation differs')
    if (q.process) {
      check(
        !idle &&
          current &&
          q.process.origin === 'event' &&
          q.process.eventMs === s.inFlight!.dueNative &&
          q.process.animationMs === s.clockNative,
        'shared turn process lost its exact in-flight event/clock',
      )
    } else check(!current && q.active && queued === 1, 'quiescent shared turn must own exactly one queued event')
    check(
      p.scheduled <= s.scheduled && p.consumed <= s.consumed + Number(current) && p.cancelled <= s.cancelled,
      'lane turn event history exceeds common history',
    )
  }
}
