import { readAuthorityOriginalNpcStunWordClaim } from './AuthorityOriginalSpellWorld'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readAuthoritySourceNpcScriptRotationClaim,
  readAuthorityOriginalNpcCriticalTurnClaim,
} from './AuthorityOriginalSpellWorld'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity } from './AuthorityTypes'
import type { OriginalDirection } from '../../shared/ai/OriginalLocomotion'
import type Entity from '../../shared/entity/Entity'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import {
  findOriginalActorHeader8ZeroGoal,
  readOriginalActorGoalPriority,
  decideOriginalActorGoalInterrupt,
  interruptOriginalActorGoalSlots,
  cancelOriginalActorGoalSlots,
  decideOriginalActorGoalAbort,
  type OriginalActorGoalHandle,
  type OriginalActorGoalSlot,
} from './OriginalActorGoalSlots'
import { findOriginalActorDuplicateGoal, findOriginalActorHeader12ZeroGoal } from './OriginalActorGoalRequestQueries'
import { readOriginalInitializedActorGoalData, type OriginalInitializedActorGoalData } from './OriginalActorGoalData'
import { readOriginalAttackGoalTable } from './OriginalAttackGoalRun'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalCurrentAid from './AuthorityOriginalCurrentAid'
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
} from './AuthorityOriginalSpellWorld'
import { assertOriginalActorRotationWord } from './OriginalActorArtContent'
import { isOriginalNpcCombatArtContent, readOriginalNpcHitArtClip } from './OriginalNpcCombatArtContent'
import { readAuthorityOriginalSpellCastingAnimationClock } from './AuthorityOriginalSpellCasting'
import { stepOriginalActorRotation, cleanupOriginalActorRotation } from './OriginalActorRotation'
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
} from './OriginalQueuedRun'
import AuthorityObjectLights from './AuthorityObjectLights'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationSchedulerView,
} from './OriginalAnimationScheduler'
import { copyAuthoritySpatialMove, type AuthoritySpatialMove } from './AuthoritySpatialOperations'
import {
  copyOriginalActorScreenOffset,
  readOriginalActorAnimationWord,
  type OriginalActorAnimationWord,
} from './OriginalActorAnimationPose'
import {
  apply,
  assertDraft,
  check,
  commonFreeze,
  freeze,
  number,
  turnHeaders,
  type AuthorityOriginalActorAnimationSchedulerRestoreReading,
  type CommonCell,
  type NativeWordProof,
  type OriginalActorAnimationNativeWordProof,
  type OriginalActorAnimationSharedSnapshot,
  type PreparedAuthorityOriginalActorAnimation,
  type Restore,
  type SharedRegistration,
  type Slot,
  type State,
  type Word,
  type Work,
} from './actor-animation/support'
import {
  bindSharedScheduler as _bindSharedSchedulerImpl,
  _p_commonCell as __p_commonCellImpl,
  enroll as _enrollImpl,
  readWord as _readWordImpl,
  readPose as _readPoseImpl,
  captureNativeWords as _captureNativeWordsImpl,
  assertNativeWords as _assertNativeWordsImpl,
  capturePcWords as _capturePcWordsImpl,
  assertPcWords as _assertPcWordsImpl,
  _p_review as __p_reviewImpl,
  _p_work as __p_workImpl,
  _p_write as __p_writeImpl,
  acceptsAttackSelectionRead as _acceptsAttackSelectionReadImpl,
  stageAttackBody as _stageAttackBodyImpl,
  stageAttackOffset as _stageAttackOffsetImpl,
  acceptsAttackBodyRead as _acceptsAttackBodyReadImpl,
  acceptsCombatExitRead as _acceptsCombatExitReadImpl,
  stageKnockdown as _stageKnockdownImpl,
  acceptsKnockdownRead as _acceptsKnockdownReadImpl,
  stageStun as _stageStunImpl,
  acceptsStunRead as _acceptsStunReadImpl,
  acceptsDeathRead as _acceptsDeathReadImpl,
  acceptsAttackOffsetRead as _acceptsAttackOffsetReadImpl,
  _p_rotation as __p_rotationImpl,
  _p_advance as __p_advanceImpl,
  _p_pump as __p_pumpImpl,
  _p_goalActor as __p_goalActorImpl,
  _p_goalSlots as __p_goalSlotsImpl,
  _p_interrupt as __p_interruptImpl,
  readOwnedTurn as _readOwnedTurnImpl,
  interruptDeathTurn as _interruptDeathTurnImpl,
  acceptsDeathTurnRead as _acceptsDeathTurnReadImpl,
  interruptCriticalTurn as _interruptCriticalTurnImpl,
  acceptsCriticalTurnRead as _acceptsCriticalTurnReadImpl,
  _p_interruptHost as __p_interruptHostImpl,
  hasHeader8ZeroGoal as _hasHeader8ZeroGoalImpl,
  readPriority as _readPriorityImpl,
  cancel as _cancelImpl,
  _p_requestQuery as __p_requestQueryImpl,
  hasConflictingAttackGoal as _hasConflictingAttackGoalImpl,
  requestTurn as _requestTurnImpl,
  prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  readFinalizedPoseWords as _readFinalizedPoseWordsImpl,
  readSourceWordInvalidations as _readSourceWordInvalidationsImpl,
  readSourcePresentationOperations as _readSourcePresentationOperationsImpl,
  readSourcePoseOperations as _readSourcePoseOperationsImpl,
  stepSharedEvent as _stepSharedEventImpl,
  snapshotShared as _snapshotSharedImpl,
  drainCurrent as _drainCurrentImpl,
  snapshot as _snapshotImpl,
  assertBindings as _assertBindingsImpl,
  _p_decode as __p_decodeImpl,
  _p_schedulerRestore as __p_schedulerRestoreImpl,
  _p_joinShared as __p_joinSharedImpl,
} from './actor-animation/methods-1'
import {
  _p_decodeShared as __p_decodeSharedImpl,
  prepareSharedRestore as _prepareSharedRestoreImpl,
  _p_registrationState as __p_registrationStateImpl,
  prepareSharedRegistration as _prepareSharedRegistrationImpl,
  prepareRestore as _prepareRestoreImpl,
  dispose as _disposeImpl,
} from './actor-animation/methods-2'
export {
  type AuthorityOriginalActorAnimationSchedulerRestoreReading,
  type AuthorityOriginalActorAnimationSchedulerWork,
  type AuthorityOriginalActorSourcePresentation,
  type OriginalActorAnimationNativeWordProof,
  type OriginalActorAnimationPumpCell,
  type OriginalActorAnimationSharedSnapshot,
  type OriginalActorAnimationSnapshot,
  type PreparedAuthorityOriginalActorAnimation,
} from './actor-animation/support'

export default class AuthorityOriginalActorAnimation {
  readonly _p_world: WeakRef<AuthorityOriginalSpellWorld>
  _p_state: State = freeze({ revision: 0, nextSlot: 0, nextSerial: 0, words: [], slots: [] })
  readonly _p_actors = new Map<
    string,
    { actor: WeakRef<AuthorityEntity>; offset: readonly [number, number]; stamp: EntitySpatialAllocationStamp }
  >()
  _p_pending: Work | null = null
  _p_drafts = new WeakMap<ScriptTransactionDraft, Work>()
  _p_restore: Restore | null = null
  _p_busy = false
  _p_disposed = false
  _p_blocked: unknown = null
  _p_shared = false
  _p_sharedGrant: object | null = null
  _p_sharedRegistration: SharedRegistration | null = null
  _p_common: readonly CommonCell[] = commonFreeze([])
  _p_nativeWords = new WeakMap<OriginalActorAnimationNativeWordProof, NativeWordProof>()
  _p_pcWords = new WeakMap<
    OriginalActorAnimationNativeWordProof,
    {
      world: WeakRef<AuthorityOriginalSpellWorld>
      aid: WeakRef<AuthorityOriginalCurrentAid>
      draft: WeakRef<ScriptTransactionDraft>
      state: WeakRef<State>
      actors: readonly WeakRef<AuthorityEntity>[]
    }
  >()
  constructor(world: AuthorityOriginalSpellWorld) {
    this._p_world = new WeakRef(world)
  }
  _p_owners() {
    check(!this._p_disposed, 'disposed actor registry')
    if (this._p_blocked) throw this._p_blocked
    const world = this._p_world.deref()
    check(world, 'actor world expired')
    return readAuthorityOriginalActorAnimationOwners(world, this)
  }
  _p_actor(id: string, draft?: ScriptTransactionDraft) {
    const world = this._p_world.deref()
    check(world, 'actor world expired')
    return reviewAuthorityOriginalActorAnimationActor(world, this, id, draft)
  }
  _p_presentationActor(id: string) {
    const world = this._p_world.deref()
    check(world, 'actor world expired')
    return reviewAuthorityOriginalActorAnimationActor(world, this, id, undefined, 'presentation')
  }
  _p_external() {
    const world = this._p_world.deref()
    check(world, 'actor world expired')
    return readAuthorityOriginalActorAnimationExternalSlots(world, this)
  }
  /** Opt-in only after Root has bound the complete genuine World scheduler. */
  bindSharedScheduler(grant: object) {
    return _bindSharedSchedulerImpl(this, grant)
  }
  _p_commonCell(w: Work, slot: number) {
    return __p_commonCellImpl(this, w, slot)
  }
  _p_word(state: State, id: string): Word {
    const row = state.words.find(r => r.actorId === id)
    check(row, 'actor is not enrolled for rotation')
    return row
  }
  _p_replaceWord(state: State, row: Word): State {
    return freeze({ ...state, words: state.words.map(w => (w.actorId === row.actorId ? row : w)) })
  }
  _p_replaceSlot(work: Work, row: Slot): void {
    work.after = freeze({ ...work.after, slots: work.after.slots.map(s => (s.slot === row.slot ? row : s)) })
  }
  enroll(actorId: string) {
    return _enrollImpl(this, actorId)
  }
  readWord(actor: AuthorityEntity, draft?: ScriptTransactionDraft, generation?: AuthorityOriginalSourceRestoreGeneration) {
    return _readWordImpl(this, actor, draft, generation)
  }
  readPose(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readPoseImpl(this, actor, draft)
  }
  readHitStart(actor: AuthorityEntity): number | undefined {
    return this._p_word(this._p_state, actor.sourcePath).hitStartedAtMs
  }
  stageSourceNpcHit(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    check(this._p_world.deref() === world, 'NPC hit belongs to another World')
    const a = this._p_actor(actor.sourcePath, draft)
    check(a.kind === 'source-defender' && a.actor === actor, 'actual independent NPC required')
    if (!isOriginalNpcCombatArtContent(a.content) || !readOriginalNpcHitArtClip(a.content, a.initialCurrentAid)) return
    const w = this._p_work(draft),
      old = this._p_word(w.after, actor.sourcePath)
    w.after = this._p_replaceWord(w.after, freeze({ ...old, hitStartedAtMs: w.clock }))
  }
  captureNativeWords(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
    return _captureNativeWordsImpl(this, world, native, aid, draft)
  }
  assertNativeWords(proof: OriginalActorAnimationNativeWordProof, world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
    return _assertNativeWordsImpl(this, proof, world, native, aid, draft)
  }
  /** Passive words for the independent PC's actual enrolled actor roster.
   * An in-progress actor callback cannot lend its before-image to planning. */
  capturePcWords(world: AuthorityOriginalSpellWorld, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
    return _capturePcWordsImpl(this, world, aid, draft)
  }
  assertPcWords(proof: OriginalActorAnimationNativeWordProof, world: AuthorityOriginalSpellWorld, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
    return _assertPcWordsImpl(this, proof, world, aid, draft)
  }
  releaseNativeWords(proof: OriginalActorAnimationNativeWordProof): void {
    this._p_nativeWords.delete(proof)
    this._p_pcWords.delete(proof)
  }
  _p_review(w: Work, phase: Work['phase'], sourceDraft?: ScriptTransactionDraft) {
    return __p_reviewImpl(this, w, phase, sourceDraft)
  }
  _p_work(draft: ScriptTransactionDraft) {
    return __p_workImpl(this, draft)
  }
  _p_write(w: Work, id: string, word: number, redraw = false) {
    return __p_writeImpl(this, w, id, word, redraw)
  }
  /**42C0F0 uses43EB30 even for equal direction. The defining World callback
   * supplies the exact admitted word through its private synchronous claim. */
  stageAttackFacing(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderFacingClaim(world, this, grant, draft)
    check(this._p_world.deref() === world, 'defender facing belongs to another actor World')
    const w = this._p_work(draft),
      actor = this._p_actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender facing lost its genuine actor allocation')
    this._p_write(w, claim.actor.sourcePath, claim.word, true)
  }
  stageScriptRotation(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthoritySourceNpcScriptRotationClaim(world, this, grant, draft)
    check(this._p_world.deref() === world, 'NPC script rotation belongs to another World')
    const w = this._p_work(draft),
      actor = this._p_actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'NPC script rotation allocation changed')
    this._p_write(w, claim.actor.sourcePath, claim.word, true)
    readAuthoritySourceNpcScriptRotationClaim(world, this, grant, draft)
  }
  stageAttackSelection(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderSelectionWordClaim(world, this, grant, draft)
    check(this._p_world.deref() === world, 'defender selection belongs to another actor World')
    const w = this._p_work(draft),
      actor = this._p_actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender selection lost its genuine actor allocation')
    w.attackSelectionActor = claim.actor
    this._p_write(w, claim.actor.sourcePath, claim.word, true)
  }
  /** A consumed Input read may observe only the defining selection writer's
   * real before/after words in this exact uncommitted draft. This permits no
   * caller-selected word and expires when the work is sealed or discarded. */
  acceptsAttackSelectionRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsAttackSelectionReadImpl(this, world, actor, draft, observed, current)
  }
  /** An authenticated attack/standing or NPC fidget World callback supplies
   * its exact word. Both use this actor's existing canonical word owner. */
  stageAttackBody(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _stageAttackBodyImpl(this, world, grant, draft)
  }
  /**430490/43EAF0 from the actual42B090 cleanup. The World claim owns the
   * offset and the Source branch; equal writes still produce a real tape. */
  stageAttackOffset(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _stageAttackOffsetImpl(this, world, grant, draft)
  }
  acceptsAttackBodyRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsAttackBodyReadImpl(this, world, actor, draft, observed, current)
  }
  /**4B3F20/465020 has its own synchronous World claim. A combat exit cannot
   * borrow a selection, damage, fidget or death callback's word permission. */
  stageCombatExit(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderCombatExitWordClaim(world, this, grant, draft)
    check(this._p_world.deref() === world, 'defender combat exit belongs to another World')
    const w = this._p_work(draft),
      actor = this._p_actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender combat exit lost its genuine allocation')
    w.combatExitActor = claim.actor
    this._p_write(w, claim.actor.sourcePath, claim.word, true)
  }
  acceptsCombatExitRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsCombatExitReadImpl(this, world, actor, draft, observed, current)
  }
  /** Goal31 uses its own actual selected callback, never an attack grant. */
  stageDeath(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderDeathWordClaim(world, this, grant, draft)
    check(this._p_world.deref() === world, 'defender death belongs to another World')
    const w = this._p_work(draft),
      actor = this._p_actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender death lost its genuine allocation')
    w.deathActor = claim.actor
    this._p_write(w, claim.actor.sourcePath, claim.word, true)
  }
  /** Original62/63 has its own actual callback and cannot borrow a death or attack grant. */
  stageKnockdown(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _stageKnockdownImpl(this, world, grant, draft)
  }
  acceptsKnockdownRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsKnockdownReadImpl(this, world, actor, draft, observed, current)
  }
  stageStun(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _stageStunImpl(this, world, grant, draft)
  }
  acceptsStunRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsStunReadImpl(this, world, actor, draft, observed, current)
  }
  acceptsDeathRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsDeathReadImpl(this, world, actor, draft, observed, current)
  }
  acceptsAttackOffsetRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, field: 3 | 4, observed: number, current: number) {
    return _acceptsAttackOffsetReadImpl(this, world, actor, draft, field, observed, current)
  }
  _p_rotation(w: Work, c: OriginalRunContext, cleanup: boolean) {
    return __p_rotationImpl(this, w, c, cleanup)
  }
  _p_advance(w: Work, input: Slot, external = false) {
    return __p_advanceImpl(this, w, input, external)
  }
  _p_pump(s: Slot) {
    return __p_pumpImpl(this, s)
  }
  _p_goalActor(id: string, draft?: ScriptTransactionDraft) {
    return __p_goalActorImpl(this, id, draft)
  }
  _p_goalSlots(state: State, id: string, actor: OriginalActorGoalHandle, w?: Work) {
    return __p_goalSlotsImpl(this, state, id, actor, w)
  }
  _p_hasHeader8Zero(state: State, id: string, draft?: ScriptTransactionDraft, w?: Work): boolean {
    const actor = this._p_goalActor(id, draft)
    return findOriginalActorHeader8ZeroGoal(this._p_goalSlots(state, id, actor, w), actor, turnHeaders) !== null
  }
  _p_interrupt(w: Work, id: string, priority: number, secondary: number, forced: number) {
    return __p_interruptImpl(this, w, id, priority, secondary, forced)
  }
  /** A passive view of this owner's actual turn payload, joined by opaque
   * common key. Other owners can combine physical slot scans without treating
   * a lane number or caller-provided state as a native goal. */
  readOwnedTurn(world: AuthorityOriginalSpellWorld, key: OriginalAnimationCellKey, draft: ScriptTransactionDraft) {
    return _readOwnedTurnImpl(this, world, key, draft)
  }
  /** Death's genuine noncurrent priority5 cancellation. The World supplies
   * only its private active grant; this owner runs its normal53 cleanup. */
  interruptDeathTurn(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _interruptDeathTurnImpl(this, world, grant, draft)
  }
  acceptsDeathTurnRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsDeathTurnReadImpl(this, world, actor, draft, observed, current)
  }
  /** The real PC critical request identifies one noncurrent goal53 allocation.
   * Capture its actual consumed word before running its own cleanup. */
  interruptCriticalTurn(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft) {
    return _interruptCriticalTurnImpl(this, world, grant, draft)
  }
  acceptsCriticalTurnRead(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) {
    return _acceptsCriticalTurnReadImpl(this, world, actor, draft, observed, current)
  }
  _p_interruptHost(w: Work, id: string) {
    return __p_interruptHostImpl(this, w, id)
  }
  hasHeader8ZeroGoal(actorId: string, draft?: ScriptTransactionDraft) {
    return _hasHeader8ZeroGoalImpl(this, actorId, draft)
  }
  /** Identity-only retained payload observation. It supplies no Source facts,
   * slot registration or mutable frame and cannot admit another actor. */
  hasRetainedTurn(actorId: string, draft?: ScriptTransactionDraft): boolean {
    const o = this._p_owners()
    if (draft) apply(assertDraft, o.scripts.engine, [draft])
    const w = draft ? this._p_drafts.get(draft) : undefined,
      state = w?.after ?? this._p_state
    return state.slots.some(s => s.state.actorId === actorId && (s.state.active || s.state.process !== null))
  }
  /**233D0 over this actor's real turn payloads and physical slot order. A
   * different common lane remains an explicit missing-owner boundary. */
  readPriority(actorId: string, draft: ScriptTransactionDraft) {
    return _readPriorityImpl(this, actorId, draft)
  }
  interrupt(
    actorId: string,
    priority: number,
    secondary: number,
    forced: number,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this._p_owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => this._p_interrupt(this._p_work(draft), actorId, priority, secondary, forced))
  }
  /**423FF0/44E160 for this actual enrolled turn owner. Other lanes retain
   * their defining cleanup adapters; a physical slot DTO cannot authorize one. */
  cancel(actorId: string, draft: ScriptTransactionDraft) {
    return _cancelImpl(this, actorId, draft)
  }
  _p_requestQuery(actorId: string, draft: ScriptTransactionDraft) {
    return __p_requestQueryImpl(this, actorId, draft)
  }
  /**44E6F0/44E710 over this genuine actor's currently admitted turn slots.
   * Matching other payloads still requires their own actual frame reader. */
  hasConflictingAttackGoal(actorId: string, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft) {
    return _hasConflictingAttackGoalImpl(this, actorId, data, draft)
  }
  hasHeader12ZeroGoal(actorId: string, draft: ScriptTransactionDraft): boolean {
    const { actor, rows } = this._p_requestQuery(actorId, draft)
    return (
      findOriginalActorHeader12ZeroGoal(rows, actor, [
        { goal: 53, header12: readOriginalAttackGoalTable(53).header[3]! },
      ]) !== null
    )
  }
  requestTurn(actorId: string | null, requested: number, draft: ScriptTransactionDraft) {
    return _requestTurnImpl(this, actorId, requested, draft)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  readFinalizedPoseWords(draft: ScriptTransactionDraft) {
    return _readFinalizedPoseWordsImpl(this, draft)
  }
  /** Exact sealed writer tape for a combined projectile/defender Source frame.
   * A boolean wordOperations field or caller-created receipt grants no tape. */
  readSourceWordInvalidations(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, receipt: PreparedAuthorityOriginalActorAnimation) {
    return _readSourceWordInvalidationsImpl(this, world, draft, receipt)
  }
  /** Actual setter order, including equal offset writes. Only this sealed
   * receipt can join a defender pose to a projectile's shared Source frame. */
  readSourcePresentationOperations(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, receipt: PreparedAuthorityOriginalActorAnimation) {
    return _readSourcePresentationOperationsImpl(this, world, draft, receipt)
  }
  /** Real sealed tape only. A receipt lookalike or arbitrary operation array
   * cannot supply Ground or Light placement. The canonical pose installs first. */
  readSourcePoseOperations(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, receipt: PreparedAuthorityOriginalActorAnimation) {
    return _readSourcePoseOperationsImpl(this, world, draft, receipt)
  }
  /** One selected native boundary only; the genuine World owns take/commit,
   * in-flight continuation and global MAIN/PENDING dispatch. No local sorting. */
  stepSharedEvent(draft: ScriptTransactionDraft) {
    return _stepSharedEventImpl(this, draft)
  }
  snapshotShared() {
    return _snapshotSharedImpl(this)
  }
  drainCurrent() {
    return _drainCurrentImpl(this)
  }
  snapshot() {
    return _snapshotImpl(this)
  }
  hasDraftOperations(draft: ScriptTransactionDraft): boolean {
    const w = this._p_drafts.get(draft)
    return !!w && this._p_pending === w && (w.phase === 'preparing' || w.phase === 'sealed')
  }
  assertBindings(expected: {
      manager: unknown
      map: unknown
      player: unknown
      scripts: unknown
      resources: unknown
      references: unknown
      currentAid?: unknown
    }, actor?: AuthorityEntity) {
    return _assertBindingsImpl(this, expected, actor)
  }
  _p_decode(input: unknown, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners) {
    return __p_decodeImpl(this, input, generation, expected)
  }
  _p_schedulerRestore(generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, draft?: ScriptTransactionDraft) {
    return __p_schedulerRestoreImpl(this, generation, expected, phase, draft)
  }
  _p_joinShared(state: State, common: readonly CommonCell[], reading: AuthorityOriginalActorAnimationSchedulerRestoreReading, idle: boolean) {
    return __p_joinSharedImpl(this, state, common, reading, idle)
  }
  _p_decodeShared(input: unknown, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, reading: AuthorityOriginalActorAnimationSchedulerRestoreReading) {
    return __p_decodeSharedImpl(this, input, generation, expected, reading)
  }
  prepareSharedRestore(input: unknown, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners) {
    return _prepareSharedRestoreImpl(this, input, generation, expected)
  }
  _p_registrationState(binding: SharedRegistration, installed: boolean) {
    return __p_registrationStateImpl(this, binding, installed)
  }
  prepareSharedRegistration(generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, draft?: ScriptTransactionDraft) {
    return _prepareSharedRegistrationImpl(this, generation, expected, draft)
  }
  prepareRestore(input: unknown, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, clock: Readonly<{ clockNative: number; pumpRemainder: number }>) {
    return _prepareRestoreImpl(this, input, generation, expected, clock)
  }
  dispose() {
    return _disposeImpl(this)
  }
}
export const wordRead = AuthorityOriginalActorAnimation.prototype.readWord,
  wordAssert = AuthorityOriginalActorAnimation.prototype.assertBindings
export const actorPriorityRead = AuthorityOriginalActorAnimation.prototype.readPriority
export const actorInterrupt = AuthorityOriginalActorAnimation.prototype.interrupt
export const actorCancel = AuthorityOriginalActorAnimation.prototype.cancel
export function cancelAuthorityOriginalActorAnimations(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  draft: ScriptTransactionDraft,
): number {
  return apply(actorCancel, owner, [actorId, draft])
}
export const actorHeader8Read = AuthorityOriginalActorAnimation.prototype.hasHeader8ZeroGoal,
  actorTurnRequest = AuthorityOriginalActorAnimation.prototype.requestTurn
export function readAuthorityOriginalActorAnimationHeader8Zero(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  draft?: ScriptTransactionDraft,
): boolean {
  return apply(actorHeader8Read, owner, [actorId, draft])
}
export function requestAuthorityOriginalActorAnimationTurn(
  owner: AuthorityOriginalActorAnimation,
  actorId: string | null,
  requested: number,
  draft: ScriptTransactionDraft,
): OriginalQueuedTurnRequestResult {
  return apply(actorTurnRequest, owner, [actorId, requested, draft])
}
export function interruptAuthorityOriginalActorAnimation(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  priority: number,
  secondary: number,
  forced: 0 | 1,
  draft: ScriptTransactionDraft,
): number {
  return apply(actorInterrupt, owner, [actorId, priority, secondary, forced, draft])
}
export function readAuthorityOriginalActorAnimationPriority(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  draft: ScriptTransactionDraft,
): number {
  return apply(actorPriorityRead, owner, [actorId, draft])
}
export const attackConflictRead = AuthorityOriginalActorAnimation.prototype.hasConflictingAttackGoal,
  header12Read = AuthorityOriginalActorAnimation.prototype.hasHeader12ZeroGoal
export function readAuthorityOriginalActorAnimationAttackConflict(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  data: OriginalInitializedActorGoalData,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(attackConflictRead, owner, [actorId, data, draft])
}
export function readAuthorityOriginalActorAnimationHeader12Zero(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  draft: ScriptTransactionDraft,
): boolean {
  return apply(header12Read, owner, [actorId, draft])
}
export const nativeWordsCapture = AuthorityOriginalActorAnimation.prototype.captureNativeWords,
  nativeWordsAssert = AuthorityOriginalActorAnimation.prototype.assertNativeWords,
  nativeWordsRelease = AuthorityOriginalActorAnimation.prototype.releaseNativeWords
export function captureAuthorityOriginalActorAnimationNativeWords(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['captureNativeWords']>
): ReturnType<AuthorityOriginalActorAnimation['captureNativeWords']> {
  return apply(nativeWordsCapture, owner, args)
}
export function assertAuthorityOriginalActorAnimationNativeWords(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['assertNativeWords']>
): void {
  apply(nativeWordsAssert, owner, args)
}
export function releaseAuthorityOriginalActorAnimationNativeWords(
  owner: AuthorityOriginalActorAnimation,
  proof: OriginalActorAnimationNativeWordProof,
): void {
  apply(nativeWordsRelease, owner, [proof])
}
export function readAuthorityOriginalActorAnimationWord(
  owner: AuthorityOriginalActorAnimation,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  generation?: AuthorityOriginalSourceRestoreGeneration,
): number | null {
  return apply(wordRead, owner, [actor, draft, generation])
}
export function assertAuthorityOriginalActorAnimationBindings(
  owner: AuthorityOriginalActorAnimation,
  expected: Parameters<AuthorityOriginalActorAnimation['assertBindings']>[0],
  actor?: AuthorityEntity,
): void {
  apply(wordAssert, owner, [expected, actor])
}

export const sharedBind = AuthorityOriginalActorAnimation.prototype.bindSharedScheduler,
  sharedStep = AuthorityOriginalActorAnimation.prototype.stepSharedEvent,
  sharedSnapshot = AuthorityOriginalActorAnimation.prototype.snapshotShared
export function bindAuthorityOriginalActorAnimationSharedScheduler(
  owner: AuthorityOriginalActorAnimation,
  grant: object,
): void {
  apply(sharedBind, owner, [grant])
}
export function stepAuthorityOriginalActorAnimationSharedEvent(
  owner: AuthorityOriginalActorAnimation,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalActorAnimation['stepSharedEvent']> {
  return apply(sharedStep, owner, [draft])
}
export function snapshotAuthorityOriginalActorAnimationShared(
  owner: AuthorityOriginalActorAnimation,
): OriginalActorAnimationSharedSnapshot {
  return apply(sharedSnapshot, owner, [])
}

export const sharedRestore = AuthorityOriginalActorAnimation.prototype.prepareSharedRestore,
  sharedRegistration = AuthorityOriginalActorAnimation.prototype.prepareSharedRegistration
export function prepareAuthorityOriginalActorAnimationSharedRestore(
  owner: AuthorityOriginalActorAnimation,
  input: unknown,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): PreparedAuthorityOriginalSourceBinding {
  return apply(sharedRestore, owner, [input, generation, expected])
}
export function prepareAuthorityOriginalActorAnimationSharedRegistration(
  owner: AuthorityOriginalActorAnimation,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  draft?: ScriptTransactionDraft,
): PreparedAuthorityOriginalSourceBinding {
  return apply(sharedRegistration, owner, [generation, expected, draft])
}

export const sourceWordInvalidations = AuthorityOriginalActorAnimation.prototype.readSourceWordInvalidations
export function readAuthorityOriginalActorWordInvalidations(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  receipt: PreparedAuthorityOriginalActorAnimation,
): readonly AuthorityEntity[] {
  return apply(sourceWordInvalidations, owner, [world, draft, receipt])
}
export const sourcePresentationOperations = AuthorityOriginalActorAnimation.prototype.readSourcePresentationOperations
export function readAuthorityOriginalActorPresentationOperations(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['readSourcePresentationOperations']>
): ReturnType<AuthorityOriginalActorAnimation['readSourcePresentationOperations']> {
  return apply(sourcePresentationOperations, owner, args)
}
export const attackFacingStage = AuthorityOriginalActorAnimation.prototype.stageAttackFacing
export function stageAuthorityOriginalActorAttackFacing(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): void {
  apply(attackFacingStage, owner, [world, grant, draft])
}
export const attackSelectionStage = AuthorityOriginalActorAnimation.prototype.stageAttackSelection
export function stageAuthorityOriginalActorAttackSelection(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): void {
  apply(attackSelectionStage, owner, [world, grant, draft])
}
export const attackSelectionRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackSelectionRead
export function acceptsAuthorityOriginalActorAttackSelectionRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackSelectionRead']>
): boolean {
  return apply(attackSelectionRead, owner, args)
}

export const attackBodyStage = AuthorityOriginalActorAnimation.prototype.stageAttackBody
export function stageAuthorityOriginalActorAttackBody(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageAttackBody']>
): void {
  apply(attackBodyStage, owner, args)
}
export const attackBodyRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackBodyRead
export function acceptsAuthorityOriginalActorAttackBodyRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackBodyRead']>
): boolean {
  return apply(attackBodyRead, owner, args)
}
export const attackOffsetStage = AuthorityOriginalActorAnimation.prototype.stageAttackOffset,
  sourcePoseOperations = AuthorityOriginalActorAnimation.prototype.readSourcePoseOperations
export function stageAuthorityOriginalActorAttackOffset(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageAttackOffset']>
): void {
  apply(attackOffsetStage, owner, args)
}
export function readAuthorityOriginalActorPoseOperations(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['readSourcePoseOperations']>
): ReturnType<AuthorityOriginalActorAnimation['readSourcePoseOperations']> {
  return apply(sourcePoseOperations, owner, args)
}
export const attackOffsetRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackOffsetRead
export function acceptsAuthorityOriginalActorAttackOffsetRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackOffsetRead']>
): boolean {
  return apply(attackOffsetRead, owner, args)
}

export const combatExitStage = AuthorityOriginalActorAnimation.prototype.stageCombatExit,
  combatExitRead = AuthorityOriginalActorAnimation.prototype.acceptsCombatExitRead
export function stageAuthorityOriginalActorCombatExit(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageCombatExit']>
): void {
  apply(combatExitStage, owner, args)
}
export function acceptsAuthorityOriginalActorCombatExitRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsCombatExitRead']>
): boolean {
  return apply(combatExitRead, owner, args)
}

export const deathStage = AuthorityOriginalActorAnimation.prototype.stageDeath,
  deathRead = AuthorityOriginalActorAnimation.prototype.acceptsDeathRead
export function stageAuthorityOriginalActorDeath(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageDeath']>
): void {
  apply(deathStage, owner, args)
}
export function acceptsAuthorityOriginalActorDeathRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsDeathRead']>
): boolean {
  return apply(deathRead, owner, args)
}

export const ownedTurnRead = AuthorityOriginalActorAnimation.prototype.readOwnedTurn,
  deathTurnInterrupt = AuthorityOriginalActorAnimation.prototype.interruptDeathTurn,
  deathTurnRead = AuthorityOriginalActorAnimation.prototype.acceptsDeathTurnRead
export function readAuthorityOriginalActorOwnedTurn(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['readOwnedTurn']>
): ReturnType<AuthorityOriginalActorAnimation['readOwnedTurn']> {
  return apply(ownedTurnRead, owner, args)
}
export function interruptAuthorityOriginalActorDeathTurn(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['interruptDeathTurn']>
): number {
  return apply(deathTurnInterrupt, owner, args)
}
export const scriptRotation = AuthorityOriginalActorAnimation.prototype.stageScriptRotation
export function stageAuthorityOriginalActorScriptRotation(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageScriptRotation']>
): void {
  apply(scriptRotation, owner, args)
}
export const criticalTurnInterrupt = AuthorityOriginalActorAnimation.prototype.interruptCriticalTurn,
  criticalTurnRead = AuthorityOriginalActorAnimation.prototype.acceptsCriticalTurnRead
export function interruptAuthorityOriginalActorCriticalTurn(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['interruptCriticalTurn']>
): number {
  return apply(criticalTurnInterrupt, owner, args)
}
export function acceptsAuthorityOriginalActorCriticalTurnRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsCriticalTurnRead']>
): boolean {
  return apply(criticalTurnRead, owner, args)
}
export function acceptsAuthorityOriginalActorDeathTurnRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsDeathTurnRead']>
): boolean {
  return apply(deathTurnRead, owner, args)
}

export const npcKnockdownStage = AuthorityOriginalActorAnimation.prototype.stageKnockdown,
  npcKnockdownRead = AuthorityOriginalActorAnimation.prototype.acceptsKnockdownRead
export function stageAuthorityOriginalActorKnockdown(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageKnockdown']>
): void {
  return apply(npcKnockdownStage, owner, args)
}
export function acceptsAuthorityOriginalActorKnockdownRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsKnockdownRead']>
): boolean {
  return apply(npcKnockdownRead, owner, args)
}

export const npcStunStage = AuthorityOriginalActorAnimation.prototype.stageStun,
  npcStunRead = AuthorityOriginalActorAnimation.prototype.acceptsStunRead
export function stageAuthorityOriginalActorStun(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageStun']>
): void {
  apply(npcStunStage, owner, args)
}
export function acceptsAuthorityOriginalActorStunRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsStunRead']>
): boolean {
  return apply(npcStunRead, owner, args)
}

export const pcWordsCapture = AuthorityOriginalActorAnimation.prototype.capturePcWords,
  pcWordsAssert = AuthorityOriginalActorAnimation.prototype.assertPcWords
export function captureAuthorityOriginalActorAnimationPcWords(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['capturePcWords']>
): ReturnType<AuthorityOriginalActorAnimation['capturePcWords']> {
  return apply(pcWordsCapture, owner, args)
}
export function assertAuthorityOriginalActorAnimationPcWords(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['assertPcWords']>
): void {
  apply(pcWordsAssert, owner, args)
}
