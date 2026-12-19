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

/** A native slot is distinct from an actor. Actor scans use physical slot order;
 * event order belongs to its scheduler and the word lease is per enrollment. */
export interface OriginalActorAnimationPumpCell {
  readonly generation: number
  readonly activeCount: 0 | 1
  readonly queuedType2: 0 | 1
  readonly scheduled: number
  readonly consumed: number
  readonly cancelled: number
  readonly cancelCalls: number
  readonly freed: number
  readonly cancellationGeneration: number | null
}
/** World creates this finite adapter only for its retained registry and actual
 * preparing Script draft. No Core Plan, callback enrollment or caller provider
 * is exposed. Every method must reassert that exact draft/owner lifetime. */
export interface AuthorityOriginalActorAnimationSchedulerWork {
  readonly clock: OriginalAnimationClock
  allocate(actorId: string): OriginalAnimationCellView | null
  cell(key: OriginalAnimationCellKey): OriginalAnimationCellView
  schedule(key: OriginalAnimationCellKey, dueNative: number): number
  cancelEvents(key: OriginalAnimationCellKey): number
  release(key: OriginalAnimationCellKey): void
  selected(): OriginalAnimationDispatch | null
  finishEvent(key: OriginalAnimationCellKey): void
}
export interface AuthorityOriginalActorAnimationSchedulerRestoreReading {
  readonly snapshot: OriginalAnimationSchedulerView
  readonly cells: readonly OriginalAnimationCellView[]
}
export interface OriginalActorAnimationSharedSnapshot {
  readonly version: 1
  readonly profile: 'original-actor-animation-shared-v1'
  readonly actors: readonly Word[]
  readonly cells: readonly Readonly<{
    slot: number
    generation: number
    allocationSerial: number
    localGeneration: number
    state: OriginalQueuedRunState
    pump: OriginalActorAnimationPumpCell
  }>[]
}
interface CommonCell {
  readonly key: OriginalAnimationCellKey
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly subject: string
}
type Word = OriginalActorAnimationWord
interface OffsetWrite {
  readonly actorId: string
  readonly before: readonly [number, number]
  readonly after: readonly [number, number]
}
type PresentationWrite = Readonly<{ kind: 'word'; actorId: string } | { kind: 'offset'; write: OffsetWrite }>
export type AuthorityOriginalActorSourcePresentation = Readonly<
  { kind: 'word'; actor: AuthorityEntity } | { kind: 'offset'; movement: AuthoritySpatialMove }
>
interface Slot {
  readonly slot: number
  readonly generation: number
  readonly serial: number
  readonly state: OriginalQueuedRunState
  readonly pump: OriginalActorAnimationPumpCell
}
interface State {
  readonly revision: number
  readonly nextSlot: number
  readonly nextSerial: number
  readonly words: readonly Word[]
  readonly slots: readonly Slot[]
}
export interface OriginalActorAnimationSnapshot {
  readonly version: 1
  readonly profile: 'original-actor-animation-v1'
  readonly clockNative: number
  readonly pumpRemainder: number
  readonly nextSlot: number
  readonly nextSerial: number
  readonly actors: readonly Word[]
  readonly slots: readonly Slot[]
}
export interface PreparedAuthorityOriginalActorAnimation extends PreparedScriptParticipant {
  readonly movementOperations: readonly []
  readonly lightOperations: readonly []
  readonly wordOperations: boolean
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
declare const nativeWordProofBrand: unique symbol
export interface OriginalActorAnimationNativeWordProof {
  readonly [nativeWordProofBrand]: true
}
interface NativeWordProof {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly aid: WeakRef<AuthorityOriginalCurrentAid>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly state: WeakRef<State>
  readonly actor: WeakRef<AuthorityEntity>
  readonly lease: WeakRef<object>
  readonly currentAid: number
}
interface Work {
  readonly draft: ScriptTransactionDraft
  readonly before: State
  after: State
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published'
  guardApplied: boolean
  receiptStarted: boolean
  readonly clock: number
  readonly scheduler: AuthorityOriginalActorAnimationSchedulerWork | null
  readonly commonBefore: readonly CommonCell[]
  commonAfter: readonly CommonCell[]
  lastOperation: string | null
  readonly wordInvalidations: string[]
  readonly offsetWrites: OffsetWrite[]
  readonly presentationWrites: PresentationWrite[]
  attackSelectionActor: AuthorityEntity | null
  attackBodyActor: AuthorityEntity | null
  combatExitActor: AuthorityEntity | null
  deathActor: AuthorityEntity | null
  deathTurnActor: AuthorityEntity | null
  criticalTurnRead: Readonly<{ actor: AuthorityEntity; before: number }> | null
  knockdownActor: AuthorityEntity | null
  stunActor: AuthorityEntity | null
  receipt?: PreparedAuthorityOriginalActorAnimation
}
interface SharedRegistration {
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly draft: ScriptTransactionDraft | undefined
  readonly work: Work | null
  readonly before: State
  readonly afterWords: State['words']
  readonly afterSlots: State['slots']
  readonly afterNextSlot: number
  readonly afterNextSerial: number
  readonly commonBefore: readonly CommonCell[]
  readonly commonAfter: readonly CommonCell[]
  phase: 'prepared' | 'applied' | 'undone' | 'published'
}
interface Restore {
  readonly before: State
  readonly after: State
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly clockNative: number
  readonly pumpRemainder: number
  phase: 'prepared' | 'applied' | 'undone' | 'published'
  readonly shared?: Readonly<{ before: readonly CommonCell[]; after: readonly CommonCell[] }>
}
const prepareDraft = ScriptEngine.prototype.prepareDraft,
  assertDraft = ScriptEngine.prototype.assertDraft,
  invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation,
  actorHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  actorResolve = AuthorityRuntimeReferences.prototype.resolve,
  apply = Reflect.apply
const invalidatePosition = AuthorityObjectLights.prototype.stageOverlayPositionInvalidation
const commonFreeze = Object.freeze,
  commonDefine = Object.defineProperty,
  commonCreate = Object.create
let nativePlanningBinding:
  | typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalNativeTargetRotationPlanning
  | undefined
function nativePlanningRoute(): NonNullable<typeof nativePlanningBinding> {
  return (nativePlanningBinding ??= (
    require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalNativeTargetRotationPlanning)
}
let pcPlanningBinding:
  | typeof import('./AuthorityOriginalSpellWorld').assertAuthorityOriginalPcRotationPlanning
  | undefined
function pcPlanningRoute(): NonNullable<typeof pcPlanningBinding> {
  return (pcPlanningBinding ??= (
    require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcRotationPlanning)
}
function commonAppend<T>(a: T[], value: T): void {
  const d = commonCreate(null)
  d.value = value
  d.enumerable = true
  d.configurable = true
  d.writable = true
  commonDefine(a, String(a.length), d)
}
function commonChanged(rows: readonly CommonCell[], slot: number, row: CommonCell | null): readonly CommonCell[] {
  const out: CommonCell[] = []
  let added = false
  for (let i = 0; i < rows.length; i++) {
    const old = rows[i]!
    if (!added && row && old.slot > slot) {
      commonAppend(out, row)
      added = true
    }
    if (old.slot === slot) {
      if (row && !added) {
        commonAppend(out, row)
        added = true
      }
    } else commonAppend(out, old)
  }
  if (row && !added) commonAppend(out, row)
  return commonFreeze(out)
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original actor animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_ANIMATION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function number(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max,
    'bounded unsigned scalar required',
  )
  return value
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const v of Object.values(value)) freeze(v)
    Object.freeze(value)
  }
  return value
}
function plain(input: unknown, budget = { remaining: 100000 }): unknown {
  check(--budget.remaining >= 0, 'saved animation bound exceeded')
  if (input === null || typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number') {
    if (typeof input === 'number') check(Number.isFinite(input), 'finite saved scalar required')
    return input
  }
  check(input && typeof input === 'object' && !types.isProxy(input), 'saved own DATA required')
  const array = Array.isArray(input),
    proto = Object.getPrototypeOf(input)
  check(
    array ? proto === Array.prototype : proto === Object.prototype || proto === null,
    'plain saved animation required',
  )
  const out: any = array ? [] : Object.create(null),
    keys = Reflect.ownKeys(input)
  for (const key of keys) {
    check(typeof key === 'string', 'saved symbol field refused')
    const d = Object.getOwnPropertyDescriptor(input, key)
    check(d && Object.hasOwn(d, 'value'), 'saved accessor refused')
    if (array && key === 'length') continue
    Object.defineProperty(out, key, {
      value: plain(d.value, budget),
      enumerable: true,
      configurable: true,
      writable: true,
    })
  }
  if (array) {
    const n = Object.getOwnPropertyDescriptor(input, 'length')!.value
    number(n, 100000)
    check(keys.length === n + 1, 'dense saved array required')
    for (let i = 0; i < n; i++) check(Object.hasOwn(out, String(i)), 'dense saved array required')
  }
  return out
}
const cold = (actorId: string) =>
  createOriginalQueuedRunState(
    actorId,
    {
      flags: 1,
      capacity: 200,
      index: 0,
      count: 0,
      maximumSteps: 0,
      maximumLimit: 0,
      ownerDepth: 0,
      from: { low: 0, high: 0 },
      target: { low: 0, high: 0 },
      directions: Array<number>(200).fill(0),
    },
    0,
    null,
  )
const pump = (generation: number): OriginalActorAnimationPumpCell =>
  freeze({
    generation,
    activeCount: 0,
    queuedType2: 0,
    scheduled: 0,
    consumed: 0,
    cancelled: 0,
    cancelCalls: 0,
    freed: 0,
    cancellationGeneration: null,
  })
const turnHeaders = freeze([{ goal: 0x35, priority: 2, header8: 0, aliases: [-1, -1, -1] as const }]) // accepted goal53 header, not caller policy.
/** Storage/dispatch owner only. Every Source/word admission is authenticated by
 * its actual World; constructing or copying this class never enrolls a writer.
 * Casting retains the only clock2. No event advances Script/Calendar time. */
export default class AuthorityOriginalActorAnimation {
  readonly #world: WeakRef<AuthorityOriginalSpellWorld>
  #state: State = freeze({ revision: 0, nextSlot: 0, nextSerial: 0, words: [], slots: [] })
  readonly #actors = new Map<
    string,
    { actor: WeakRef<AuthorityEntity>; offset: readonly [number, number]; stamp: EntitySpatialAllocationStamp }
  >()
  #pending: Work | null = null
  #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #restore: Restore | null = null
  #busy = false
  #disposed = false
  #blocked: unknown = null
  #shared = false
  #sharedGrant: object | null = null
  #sharedRegistration: SharedRegistration | null = null
  #common: readonly CommonCell[] = commonFreeze([])
  #nativeWords = new WeakMap<OriginalActorAnimationNativeWordProof, NativeWordProof>()
  #pcWords = new WeakMap<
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
    this.#world = new WeakRef(world)
  }
  #owners() {
    check(!this.#disposed, 'disposed actor registry')
    if (this.#blocked) throw this.#blocked
    const world = this.#world.deref()
    check(world, 'actor world expired')
    return readAuthorityOriginalActorAnimationOwners(world, this)
  }
  #actor(id: string, draft?: ScriptTransactionDraft) {
    const world = this.#world.deref()
    check(world, 'actor world expired')
    return reviewAuthorityOriginalActorAnimationActor(world, this, id, draft)
  }
  #presentationActor(id: string) {
    const world = this.#world.deref()
    check(world, 'actor world expired')
    return reviewAuthorityOriginalActorAnimationActor(world, this, id, undefined, 'presentation')
  }
  #external() {
    const world = this.#world.deref()
    check(world, 'actor world expired')
    return readAuthorityOriginalActorAnimationExternalSlots(world, this)
  }
  /** Opt-in only after Root has bound the complete genuine World scheduler. */
  bindSharedScheduler(grant: object): void {
    this.#owners()
    check(
      !this.#shared &&
        !this.#busy &&
        !this.#pending &&
        !this.#restore &&
        !this.#sharedRegistration &&
        this.#state.slots.length === 0,
      'shared binding requires a cold genuine actor lane',
    )
    const world = this.#world.deref()
    check(world, 'actor World expired')
    assertAuthorityOriginalActorAnimationSchedulerBinding(world, this, grant)
    this.#sharedGrant = grant
    this.#shared = true
  }
  #commonCell(w: Work, slot: number): CommonCell {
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
  #word(state: State, id: string): Word {
    const row = state.words.find(r => r.actorId === id)
    check(row, 'actor is not enrolled for rotation')
    return row
  }
  #replaceWord(state: State, row: Word): State {
    return freeze({ ...state, words: state.words.map(w => (w.actorId === row.actorId ? row : w)) })
  }
  #replaceSlot(work: Work, row: Slot): void {
    work.after = freeze({ ...work.after, slots: work.after.slots.map(s => (s.slot === row.slot ? row : s)) })
  }
  enroll(actorId: string): void {
    check(
      !this.#busy && !this.#pending && !this.#restore && !this.#sharedRegistration,
      'quiescent actor enrollment required',
    )
    this.#owners()
    const a = this.#actor(actorId)
    check(!this.#state.words.some(w => w.actorId === actorId), 'actor word provider already enrolled')
    assertOriginalActorRotationWord(a.content, a.initialCurrentAid)
    this.#actors.set(actorId, {
      actor: new WeakRef(a.actor),
      offset: a.screenOffset,
      stamp: captureManagerSpatialAllocation(this.#owners().manager, a.actor as unknown as Entity),
    })
    this.#state = freeze({
      ...this.#state,
      words: [
        ...this.#state.words,
        { actorId, contentIdentity: a.content.identity, currentAid: a.initialCurrentAid, revision: 0 },
      ],
    })
  }
  readWord(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
    generation?: AuthorityOriginalSourceRestoreGeneration,
  ): number | null {
    const o = this.#owners(),
      id = actor.sourcePath,
      row = this.#state.words.find(w => w.actorId === id)
    if (!row) return null
    const binding = this.#actors.get(id)
    check(binding?.actor.deref() === actor, 'foreign actor word allocation')
    assertManagerSpatialAllocation(o.manager, binding.stamp, actor as unknown as Entity)
    if (this.#restore) {
      check(generation === undefined || generation === this.#restore.generation, 'foreign actor word generation')
      readAuthorityOriginalSourceRestore(
        this.#restore.generation,
        this.#restore.expected,
        this.#restore.phase === 'applied'
          ? 'installed'
          : this.#restore.phase === 'undone'
            ? 'rollback-complete'
            : 'before',
      )
    }
    if (draft) {
      apply(assertDraft, o.scripts.engine, [draft])
      const w = this.#drafts.get(draft)
      if (w) {
        check(
          this.#pending === w && (w.phase === 'preparing' || w.phase === 'sealed') && this.#state === w.before,
          'actor word draft prefix expired',
        )
        return this.#word(w.after, id).currentAid
      }
    }
    return row.currentAid
  }
  readPose(
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ currentAid: number; screenOffset: readonly [number, number]; direction: OriginalDirection }> | null {
    const word = this.readWord(actor, draft)
    if (word === null) return null
    const a = this.#actors.get(actor.sourcePath)
    check(a, 'actor pose lease unavailable')
    const state = draft ? (this.#drafts.get(draft)?.after ?? this.#state) : this.#state
    return freeze({
      currentAid: word,
      screenOffset: this.#word(state, actor.sourcePath).screenOffset ?? a.offset,
      direction: ((word >>> 11) & 7) as OriginalDirection,
    })
  }
  readHitStart(actor: AuthorityEntity): number | undefined {
    return this.#word(this.#state, actor.sourcePath).hitStartedAtMs
  }
  stageSourceNpcHit(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    check(this.#world.deref() === world, 'NPC hit belongs to another World')
    const a = this.#actor(actor.sourcePath, draft)
    check(a.kind === 'source-defender' && a.actor === actor, 'actual independent NPC required')
    if (!isOriginalNpcCombatArtContent(a.content) || !readOriginalNpcHitArtClip(a.content, a.initialCurrentAid)) return
    const w = this.#work(draft),
      old = this.#word(w.after, actor.sourcePath)
    w.after = this.#replaceWord(w.after, freeze({ ...old, hitStartedAtMs: w.clock }))
  }
  captureNativeWords(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    aid: AuthorityOriginalCurrentAid,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    check(
      this.#world.deref() === world &&
        !this.#pending &&
        !this.#restore &&
        !this.#sharedRegistration &&
        this.#state.words.length === 1,
      'quiescent sole Native defender word provider required',
    )
    const word = this.#state.words[0]!,
      lease = this.#actors.get(word.actorId),
      actor = lease?.actor.deref()
    check(lease && actor, 'Native defender word allocation expired')
    nativePlanningRoute()(world, this, native, aid, actor)
    assertManagerSpatialAllocation(o.manager, lease.stamp, actor as unknown as Entity)
    const proof = commonFreeze({}) as OriginalActorAnimationNativeWordProof
    this.#nativeWords.set(proof, {
      world: new WeakRef(world),
      native: new WeakRef(native),
      aid: new WeakRef(aid),
      draft: new WeakRef(draft),
      state: new WeakRef(this.#state),
      actor: new WeakRef(actor),
      lease: new WeakRef(lease),
      currentAid: word.currentAid,
    })
    return commonFreeze({
      proof,
      rows: commonFreeze([commonFreeze({ actor: new WeakRef(actor), currentAid: word.currentAid })]),
    })
  }
  assertNativeWords(
    proof: OriginalActorAnimationNativeWordProof,
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    aid: AuthorityOriginalCurrentAid,
    draft: ScriptTransactionDraft,
  ): void {
    const p = this.#nativeWords.get(proof),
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
        this.#world.deref() === world &&
        p.state.deref() === this.#state &&
        !this.#pending &&
        !this.#restore,
      'Native defender word proof expired or changed',
    )
    const word = this.#state.words[0]!,
      actual = this.#actors.get(word.actorId)
    check(
      actual === lease && actual.actor.deref() === actor && word.currentAid === p.currentAid,
      'Native defender word lease changed',
    )
    nativePlanningRoute()(world, this, native, aid, actor)
    assertManagerSpatialAllocation(this.#owners().manager, actual.stamp, actor as unknown as Entity)
  }
  /** Passive words for the independent PC's actual enrolled actor roster.
   * An in-progress actor callback cannot lend its before-image to planning. */
  capturePcWords(world: AuthorityOriginalSpellWorld, aid: AuthorityOriginalCurrentAid, draft: ScriptTransactionDraft) {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    check(
      this.#world.deref() === world && !this.#pending && !this.#restore && !this.#sharedRegistration,
      'quiescent independent actor words required',
    )
    // Followers are published by the AI pose owner. Their queued-turn bank
    // is a cache and cannot become a second CurrentAid provider for planning.
    const words = this.#state.words.filter(word => this.#presentationActor(word.actorId).kind !== 'follower')
    const actors = words.map(word => {
      const lease = this.#actors.get(word.actorId),
        actor = lease?.actor.deref()
      check(lease && actor, 'PC observed actor expired')
      assertManagerSpatialAllocation(o.manager, lease.stamp, actor as unknown as Entity)
      return actor
    })
    pcPlanningRoute()(world, this, aid, actors)
    const proof = commonFreeze({}) as OriginalActorAnimationNativeWordProof
    this.#pcWords.set(proof, {
      world: new WeakRef(world),
      aid: new WeakRef(aid),
      draft: new WeakRef(draft),
      state: new WeakRef(this.#state),
      actors: commonFreeze(actors.map(actor => new WeakRef(actor))),
    })
    return commonFreeze({
      proof,
      rows: commonFreeze(
        actors.map((actor, i) => commonFreeze({ actor: new WeakRef(actor), currentAid: words[i]!.currentAid })),
      ),
    })
  }
  assertPcWords(
    proof: OriginalActorAnimationNativeWordProof,
    world: AuthorityOriginalSpellWorld,
    aid: AuthorityOriginalCurrentAid,
    draft: ScriptTransactionDraft,
  ): void {
    const p = this.#pcWords.get(proof)
    check(
      p &&
        p.world.deref() === world &&
        p.aid.deref() === aid &&
        p.draft.deref() === draft &&
        p.state.deref() === this.#state &&
        this.#world.deref() === world &&
        !this.#pending &&
        !this.#restore &&
        !this.#sharedRegistration,
      'PC observed actor words expired or changed',
    )
    const actors = p.actors.map((ref, i) => {
      const actor = ref.deref(),
        word = this.#state.words[i],
        lease = word && this.#actors.get(word.actorId)
      check(actor && word && lease?.actor.deref() === actor, 'PC observed actor roster changed')
      assertManagerSpatialAllocation(this.#owners().manager, lease.stamp, actor as unknown as Entity)
      return actor
    })
    pcPlanningRoute()(world, this, aid, actors)
  }
  releaseNativeWords(proof: OriginalActorAnimationNativeWordProof): void {
    this.#nativeWords.delete(proof)
    this.#pcWords.delete(proof)
  }
  #review(w: Work, phase: Work['phase'], sourceDraft?: ScriptTransactionDraft): void {
    this.#owners()
    check(
      sourceDraft === undefined || (phase === 'preparing' && sourceDraft === w.draft),
      'actor review requires its actual preparing draft',
    )
    check(
      this.#pending === w &&
        w.phase === phase &&
        this.#state === (phase === 'applied' ? w.after : w.before) &&
        this.#common === (phase === 'applied' ? w.commonAfter : w.commonBefore),
      'actor frame prefix changed',
    )
    for (const row of w.before.words) {
      const a = this.#actor(row.actorId, sourceDraft)
      check(a.content.identity === row.contentIdentity, 'actor animation content changed')
    }
  }
  #work(draft: ScriptTransactionDraft): Work {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    check(!this.#restore && !this.#sharedRegistration, 'source generation binding reserves actor work')
    const world = this.#world.deref()
    check(world, 'actor world expired')
    const scheduler = this.#shared
      ? readAuthorityOriginalActorAnimationSchedulerWork(world, this, draft, this.#sharedGrant!)
      : null
    check(this.#shared === Boolean(scheduler), 'actual shared actor binding changed')
    // Repeated43EB30 installs in one native callback retain that callback's
    // exact Input draft. Finalization/receipt reviews keep their existing
    // committed-view path after the synchronous claim has closed.
    const old = this.#drafts.get(draft)
    if (old) {
      this.#review(old, 'preparing', draft)
      check(old.scheduler === scheduler, 'shared draft adapter changed')
      return old
    }
    check(!this.#pending, 'another actor animation draft is outstanding')
    const w: Work = {
      draft,
      before: this.#state,
      after: this.#state,
      phase: 'preparing',
      guardApplied: false,
      receiptStarted: false,
      clock: scheduler
        ? scheduler.clock.clockNative
        : readAuthorityOriginalSpellCastingAnimationClock(o.casting).clockNative,
      scheduler,
      commonBefore: this.#common,
      commonAfter: this.#common,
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
    this.#pending = w
    this.#drafts.set(draft, w)
    const owner = new WeakRef(this)
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply() {
          owner.deref()!.#review(w, 'sealed')
        },
        apply() {
          const self = owner.deref()
          check(self, 'actor registry expired')
          self.#review(w, 'sealed')
          w.guardApplied = true
        },
        rollback() {},
        discard() {
          const self = owner.deref()
          if (!self) return
          check(w.phase !== 'applied' || self.#pending !== w, 'actor world undo required before guard release')
          if (self.#pending === w) self.#pending = null
        },
        publish() {},
      })
    } catch (e) {
      this.#pending = null
      throw e
    }
    return w
  }
  #write(w: Work, id: string, word: number, redraw = false): void {
    number(word, 0xffffffff)
    const old = this.#word(w.after, id),
      a = this.#actor(id, w.draft)
    assertOriginalActorRotationWord(a.content, word)
    if (word === old.currentAid && !redraw) return
    if (word !== old.currentAid) {
      check(old.revision < Number.MAX_SAFE_INTEGER, 'word revision exhausted')
      w.after = this.#replaceWord(w.after, freeze({ ...old, currentAid: word, revision: old.revision + 1 }))
    }
    apply(invalidateWord, this.#owners().lights, [a.actor, w.draft])
    w.wordInvalidations.push(id)
    w.presentationWrites.push(freeze({ kind: 'word', actorId: id }))
  }
  /**42C0F0 uses43EB30 even for equal direction. The defining World callback
   * supplies the exact admitted word through its private synchronous claim. */
  stageAttackFacing(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderFacingClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'defender facing belongs to another actor World')
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender facing lost its genuine actor allocation')
    this.#write(w, claim.actor.sourcePath, claim.word, true)
  }
  stageScriptRotation(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthoritySourceNpcScriptRotationClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'NPC script rotation belongs to another World')
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'NPC script rotation allocation changed')
    this.#write(w, claim.actor.sourcePath, claim.word, true)
    readAuthoritySourceNpcScriptRotationClaim(world, this, grant, draft)
  }
  stageAttackSelection(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderSelectionWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'defender selection belongs to another actor World')
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender selection lost its genuine actor allocation')
    w.attackSelectionActor = claim.actor
    this.#write(w, claim.actor.sourcePath, claim.word, true)
  }
  /** A consumed Input read may observe only the defining selection writer's
   * real before/after words in this exact uncommitted draft. This permits no
   * caller-selected word and expires when the work is sealed or discarded. */
  acceptsAttackSelectionRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.attackSelectionActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  /** An authenticated attack/standing or NPC fidget World callback supplies
   * its exact word. Both use this actor's existing canonical word owner. */
  stageAttackBody(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderAttackBodyWordClaim(world, this, grant, draft)
    check(
      this.#world.deref() === world && !claim.screenOffset,
      'defender attack body belongs to another World or offset claim',
    )
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender body lost its genuine actor allocation')
    w.attackBodyActor = claim.actor
    this.#write(w, claim.actor.sourcePath, claim.word, true)
  }
  /**430490/43EAF0 from the actual42B090 cleanup. The World claim owns the
   * offset and the Source branch; equal writes still produce a real tape. */
  stageAttackOffset(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderAttackBodyWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world && claim.screenOffset, 'actual defender offset claim required')
    const w = this.#work(draft),
      a = this.#actor(claim.actor.sourcePath, draft),
      old = this.#word(w.after, claim.actor.sourcePath),
      lease = this.#actors.get(old.actorId)
    check(
      a.actor === claim.actor && lease?.actor.deref() === claim.actor,
      'defender offset lost its genuine allocation',
    )
    const before = old.screenOffset ?? lease.offset,
      after = copyOriginalActorScreenOffset(claim.screenOffset)
    if (before[0] !== after[0] || before[1] !== after[1]) {
      check(old.revision < Number.MAX_SAFE_INTEGER, 'pose revision exhausted')
      w.after = this.#replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
    }
    const step = freeze({ actorId: old.actorId, before, after })
    w.offsetWrites.push(step)
    w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
    apply(invalidatePosition, this.#owners().lights, [claim.actor, draft])
  }
  acceptsAttackBodyRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.attackBodyActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  /**4B3F20/465020 has its own synchronous World claim. A combat exit cannot
   * borrow a selection, damage, fidget or death callback's word permission. */
  stageCombatExit(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderCombatExitWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'defender combat exit belongs to another World')
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender combat exit lost its genuine allocation')
    w.combatExitActor = claim.actor
    this.#write(w, claim.actor.sourcePath, claim.word, true)
  }
  acceptsCombatExitRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.combatExitActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  /** Goal31 uses its own actual selected callback, never an attack grant. */
  stageDeath(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalDefenderDeathWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'defender death belongs to another World')
    const w = this.#work(draft),
      actor = this.#actor(claim.actor.sourcePath, draft)
    check(actor.actor === claim.actor, 'defender death lost its genuine allocation')
    w.deathActor = claim.actor
    this.#write(w, claim.actor.sourcePath, claim.word, true)
  }
  /** Original62/63 has its own actual callback and cannot borrow a death or attack grant. */
  stageKnockdown(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalNpcKnockdownWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'NPC knockdown belongs to another actor World')
    const w = this.#work(draft),
      a = this.#actor(claim.actor.sourcePath, draft)
    check(a.actor === claim.actor, 'NPC knockdown lost its genuine allocation')
    w.knockdownActor = claim.actor
    if (!claim.screenOffset) {
      this.#write(w, claim.actor.sourcePath, claim.word, true)
      return
    }
    const old = this.#word(w.after, claim.actor.sourcePath),
      lease = this.#actors.get(old.actorId)
    check(
      lease?.actor.deref() === claim.actor && claim.word === old.currentAid,
      'NPC GetUp offset requires its installed word',
    )
    const before = old.screenOffset ?? lease.offset,
      after = copyOriginalActorScreenOffset(claim.screenOffset)
    if (before[0] !== after[0] || before[1] !== after[1]) {
      check(old.revision < Number.MAX_SAFE_INTEGER, 'NPC pose revision exhausted')
      w.after = this.#replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
    }
    const step = freeze({ actorId: old.actorId, before, after })
    w.offsetWrites.push(step)
    w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
    apply(invalidatePosition, this.#owners().lights, [claim.actor, draft])
  }
  acceptsKnockdownRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.knockdownActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  stageStun(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): void {
    const claim = readAuthorityOriginalNpcStunWordClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'NPC stun belongs to another actor World')
    const w = this.#work(draft),
      a = this.#actor(claim.actor.sourcePath, draft)
    check(a.actor === claim.actor, 'NPC stun lost its genuine allocation')
    w.stunActor = claim.actor
    if (!claim.screenOffset) {
      this.#write(w, claim.actor.sourcePath, claim.word, true)
      return
    }
    const old = this.#word(w.after, claim.actor.sourcePath),
      lease = this.#actors.get(old.actorId)
    check(
      lease?.actor.deref() === claim.actor && claim.word === old.currentAid,
      'NPC stun offset requires its installed word',
    )
    const before = old.screenOffset ?? lease.offset,
      after = copyOriginalActorScreenOffset(claim.screenOffset)
    if (before[0] !== after[0] || before[1] !== after[1]) {
      check(old.revision < Number.MAX_SAFE_INTEGER, 'NPC pose revision exhausted')
      w.after = this.#replaceWord(w.after, freeze({ ...old, screenOffset: after, revision: old.revision + 1 }))
    }
    const step = freeze({ actorId: old.actorId, before, after })
    w.offsetWrites.push(step)
    w.presentationWrites.push(freeze({ kind: 'offset', write: step }))
    apply(invalidatePosition, this.#owners().lights, [claim.actor, draft])
  }
  acceptsStunRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.stunActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  acceptsDeathRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.deathActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  acceptsAttackOffsetRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    field: 3 | 4,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft),
      writes = w?.offsetWrites.filter(step => step.actorId === actor.sourcePath),
      index = field - 3
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      writes?.length &&
      (writes[0]!.before[index]! | 0) === observed &&
      (writes.at(-1)!.after[index]! | 0) === current
    )
  }
  #rotation(w: Work, c: OriginalRunContext, cleanup: boolean): number {
    const id = c.state.actorId,
      a = this.#actor(id, w.draft),
      facts = a.facts
    const host = {
      guard: <T>(fn: () => T) => w.draft.guard(fn),
      spellFlags: () => facts.spellFlags,
      objectType: () => facts.type,
      critterFlags: () => facts.critterFlags,
      currentAid: () => this.#word(w.after, id).currentAid,
      combatMode: () => facts.combatMode,
      isActiveActor: () => facts.activeActor,
      rotationMode: () => facts.rotationMode,
      withRotation: (word: number, rotation: number) => ((word & ~0x3800) | (rotation << 11)) >>> 0,
      validateArt: (word: number) => {
        assertOriginalActorRotationWord(a.content, word)
        return 0
      },
      setCurrentAid: (_id: string, word: number) => this.#write(w, id, word),
      storeGoalAid: (word: number) => {
        c.frame.word = word
      },
    }
    return (cleanup ? cleanupOriginalActorRotation : stepOriginalActorRotation)(host, id, c.frame.rotation!)
      .nativeReturn
  }
  #advance(w: Work, input: Slot, external = false): Slot {
    let q = input.state,
      p = input.pump
    const common = w.scheduler ? this.#commonCell(w, input.slot) : null
    if (!external && q.active && !q.process && q.dueAnimationMs <= w.clock) {
      check(p.queuedType2 === 1, 'due actor event is not retained')
      p = freeze({ ...p, queuedType2: 0, consumed: p.consumed + 1 })
    }
    const unavailable = (): never => fail('reached non-turn physical goal requires its registered owner')
    const h: OriginalQueuedRunHost = {
      guard: body => w.draft.guard(body),
      validateActor: id => {
        this.#actor(id, w.draft)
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
      rotate: (c, cleanup) => this.#rotation(w, c, cleanup),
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
        const a = this.#actor(id, w.draft)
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
    this.#pump(after)
    this.#replaceSlot(w, after)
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
  #pump(s: Slot): void {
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
  #goalActor(id: string, draft?: ScriptTransactionDraft): OriginalActorGoalHandle {
    const o = this.#owners(),
      a = this.#actor(id, draft),
      lease = this.#actors.get(id)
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
  #goalSlots(state: State, id: string, actor: OriginalActorGoalHandle, w?: Work): readonly OriginalActorGoalSlot[] {
    // External rows have no admitted flags/frame/cleanup adapter in this finite
    // turn-only owner. A common lane or numeric DTO cannot grant that role.
    check(
      !this.#external().some(s => s.actorId === id && s.active),
      'reached another registered goal owner requires its cleanup adapter',
    )
    const rows: OriginalActorGoalSlot[] = []
    for (const s of state.slots) {
      const q = s.state
      if (q.actorId !== id) continue
      this.#pump(s)
      check(q.frames.every(f => f.goal === 0x35) && q.frames.length <= 1, 'turn query reached an unowned goal header')
      const live = q.active || q.process !== null
      if (this.#shared && live) {
        if (w) {
          const c = this.#commonCell(w, s.slot)
          check(c.subject === id, 'turn query common subject differs')
        } else {
          const c = this.#common.find(c => c.slot === s.slot)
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
  #hasHeader8Zero(state: State, id: string, draft?: ScriptTransactionDraft, w?: Work): boolean {
    const actor = this.#goalActor(id, draft)
    return findOriginalActorHeader8ZeroGoal(this.#goalSlots(state, id, actor, w), actor, turnHeaders) !== null
  }
  #interrupt(w: Work, id: string, priority: number, secondary: number, forced: number): number {
    check(
      Number.isInteger(priority) && priority >= 0 && priority <= 6 && secondary === 0 && (forced === 1 || forced === 0),
      'exact native priority arguments required',
    )
    const actor = this.#goalActor(id, w.draft)
    return interruptOriginalActorGoalSlots(actor, priority, secondary, forced, {
      guard: body => w.draft.guard(body),
      legacyNetworkFlags: () => this.#owners().legacyNetworkFlags,
      slots: () => {
        const current = this.#goalActor(id, w.draft)
        check(
          current.low === actor.low && current.high === actor.high,
          'actor Reference changed during live interruption',
        )
        return this.#goalSlots(w.after, id, actor, w)
      },
      interrupt: (row, p) => {
        const currentActor = this.#goalActor(id, w.draft)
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
        this.#pump(slot)
        let current = -1
        if (w.scheduler) {
          const common = this.#commonCell(w, slot.slot),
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
          this.#replaceSlot(w, freeze({ ...slot, state: freeze({ ...slot.state, flags: decision.flags }) }))
          return 1
        }
        check(decision.action === 'cancel-and-cleanup', 'unadmitted raw cleanup decision')
        let s = freeze({ ...slot, state: interruptOriginalQueuedRun(slot.state, w.clock, this.#interruptHost(w, id)) })
        this.#replaceSlot(w, s)
        for (let n = 0; s.state.process; n++) {
          check(n < 128, 'bounded turn cleanup did not finish')
          s = this.#advance(w, s, true)
        }
        return 1
      },
    })
  }
  /** A passive view of this owner's actual turn payload, joined by opaque
   * common key. Other owners can combine physical slot scans without treating
   * a lane number or caller-provided state as a native goal. */
  readOwnedTurn(
    world: AuthorityOriginalSpellWorld,
    key: OriginalAnimationCellKey,
    draft: ScriptTransactionDraft,
  ): OriginalActorGoalSlot {
    const o = this.#owners()
    check(this.#world.deref() === world && this.#shared && !this.#restore, 'actual shared turn World required')
    apply(assertDraft, o.scripts.engine, [draft])
    const w = this.#drafts.get(draft)
    if (w)
      check(
        this.#pending === w && w.phase === 'preparing' && this.#state === w.before,
        'actual preparing turn query required',
      )
    const membership = w?.commonAfter ?? this.#common,
      common = membership.find(row => row.key === key)
    check(common, 'actual owned turn key required')
    if (w) this.#commonCell(w, common.slot)
    const slot = (w?.after ?? this.#state).slots.find(row => row.slot === common.slot),
      lease = this.#actors.get(common.subject),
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
    this.#pump(slot)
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
  /** Death's genuine noncurrent priority5 cancellation. The World supplies
   * only its private active grant; this owner runs its normal53 cleanup. */
  interruptDeathTurn(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): number {
    const claim = readAuthorityOriginalNpcDeathTurnClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'actual NPC death turn World required')
    return draft.guard(() => {
      const w = this.#work(draft),
        row = this.readOwnedTurn(world, claim.key, draft),
        slot = w.after.slots.find(s => s.slot === row.slot),
        common = this.#commonCell(w, row.slot)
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
        state: interruptOriginalQueuedRun(slot.state, w.clock, this.#interruptHost(w, common.subject)),
      })
      this.#replaceSlot(w, current)
      for (let n = 0; current.state.process; n++) {
        check(n < 128, 'NPC death turn cleanup limit reached')
        current = this.#advance(w, current, true)
      }
      check(
        !current.state.active && !w.commonAfter.some(c => c.key === claim.key),
        'NPC death turn must retire its own slot',
      )
      readAuthorityOriginalNpcDeathTurnClaim(world, this, grant, draft)
      return 1
    })
  }
  acceptsDeathTurnRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.deathTurnActor === actor &&
      observed === this.#word(w.before, actor.sourcePath).currentAid &&
      current === this.#word(w.after, actor.sourcePath).currentAid
    )
  }
  /** The real PC critical request identifies one noncurrent goal53 allocation.
   * Capture its actual consumed word before running its own cleanup. */
  interruptCriticalTurn(world: AuthorityOriginalSpellWorld, grant: object, draft: ScriptTransactionDraft): number {
    const claim = readAuthorityOriginalNpcCriticalTurnClaim(world, this, grant, draft)
    check(this.#world.deref() === world, 'actual NPC critical turn World required')
    return draft.guard(() => {
      const w = this.#work(draft),
        row = this.readOwnedTurn(world, claim.key, draft),
        slot = w.after.slots.find(s => s.slot === row.slot),
        common = this.#commonCell(w, row.slot)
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
      w.criticalTurnRead = commonFreeze({ actor: claim.actor, before: this.#word(w.after, common.subject).currentAid })
      let current = freeze({
        ...slot,
        state: interruptOriginalQueuedRun(slot.state, w.clock, this.#interruptHost(w, common.subject)),
      })
      this.#replaceSlot(w, current)
      for (let n = 0; current.state.process; n++) {
        check(n < 128, 'NPC critical turn cleanup limit reached')
        current = this.#advance(w, current, true)
      }
      check(
        !current.state.active && !w.commonAfter.some(c => c.key === claim.key),
        'NPC critical turn must retire its own slot',
      )
      readAuthorityOriginalNpcCriticalTurnClaim(world, this, grant, draft)
      return 1
    })
  }
  acceptsCriticalTurnRead(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const w = this.#drafts.get(draft)
    return !!(
      this.#world.deref() === world &&
      w &&
      this.#pending === w &&
      w.phase === 'preparing' &&
      this.#state === w.before &&
      w.criticalTurnRead?.actor === actor &&
      w.criticalTurnRead.before === observed &&
      this.#word(w.after, actor.sourcePath).currentAid === current
    )
  }
  #interruptHost(w: Work, id: string): OriginalQueuedRunHost {
    const missing = (): never => fail('unreached interruption port')
    return {
      guard: body => w.draft.guard(body),
      validateActor: actor => {
        check(actor === id, 'foreign actor interruption')
        this.#actor(actor, w.draft)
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
  hasHeader8ZeroGoal(actorId: string, draft?: ScriptTransactionDraft): boolean {
    const o = this.#owners()
    let state = this.#state,
      work: Work | undefined
    if (draft) {
      apply(assertDraft, o.scripts.engine, [draft])
      work = this.#drafts.get(draft)
      if (work) {
        check(
          this.#pending === work &&
            (work.phase === 'preparing' || work.phase === 'sealed') &&
            this.#state === work.before,
          'actor query draft prefix expired',
        )
        state = work.after
      }
    }
    // Passive reads grant no mutation and use only the retained private current
    // membership. Actual requests/interruptions rejoin every key through Work.cell.
    return this.#hasHeader8Zero(state, actorId, draft, work)
  }
  /** Identity-only retained payload observation. It supplies no Source facts,
   * slot registration or mutable frame and cannot admit another actor. */
  hasRetainedTurn(actorId: string, draft?: ScriptTransactionDraft): boolean {
    const o = this.#owners()
    if (draft) apply(assertDraft, o.scripts.engine, [draft])
    const w = draft ? this.#drafts.get(draft) : undefined,
      state = w?.after ?? this.#state
    return state.slots.some(s => s.state.actorId === actorId && (s.state.active || s.state.process !== null))
  }
  /**233D0 over this actor's real turn payloads and physical slot order. A
   * different common lane remains an explicit missing-owner boundary. */
  readPriority(actorId: string, draft: ScriptTransactionDraft): number {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    let state = this.#state
    const work = this.#drafts.get(draft)
    if (work) {
      check(
        this.#pending === work &&
          (work.phase === 'preparing' || work.phase === 'sealed') &&
          this.#state === work.before,
        'actor priority draft prefix expired',
      )
      state = work.after
    }
    const actor = this.#goalActor(actorId, draft)
    return readOriginalActorGoalPriority(this.#goalSlots(state, actorId, actor, work), actor, turnHeaders)
  }
  interrupt(
    actorId: string,
    priority: number,
    secondary: number,
    forced: number,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => this.#interrupt(this.#work(draft), actorId, priority, secondary, forced))
  }
  /**423FF0/44E160 for this actual enrolled turn owner. Other lanes retain
   * their defining cleanup adapters; a physical slot DTO cannot authorize one. */
  cancel(actorId: string, draft: ScriptTransactionDraft): number {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      const actor = this.#goalActor(actorId, draft),
        review = () => {
          const current = this.#goalActor(actorId, draft)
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
          const w = this.#drafts.get(draft)
          if (w) check(this.#pending === w && w.phase === 'preparing', 'cancellation draft expired')
          return this.#goalSlots(w?.after ?? this.#state, actorId, actor, w)
        },
        abort: row => {
          review()
          const w = this.#work(draft),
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
          this.#pump(slot)
          let current = -1
          if (w.scheduler) {
            const common = this.#commonCell(w, slot.slot),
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
            this.#replaceSlot(w, freeze({ ...slot, state: freeze({ ...slot.state, flags: decision.flags }) }))
            return 1
          }
          check(decision.action === 'cancel-and-cleanup', 'force-abort requires actual cleanup')
          let s = freeze({
            ...slot,
            state: abortOriginalQueuedRun(slot.state, w.clock, this.#interruptHost(w, actorId)),
          })
          this.#replaceSlot(w, s)
          for (let n = 0; s.state.process; n++) {
            check(n < 128, 'bounded force-abort cleanup did not finish')
            s = this.#advance(w, s, true)
          }
          review()
          return 1
        },
      })
    })
  }
  #requestQuery(actorId: string, draft: ScriptTransactionDraft) {
    apply(assertDraft, this.#owners().scripts.engine, [draft])
    let state = this.#state
    const work = this.#drafts.get(draft)
    if (work) {
      check(
        this.#pending === work &&
          (work.phase === 'preparing' || work.phase === 'sealed') &&
          this.#state === work.before,
        'actor request query draft prefix expired',
      )
      state = work.after
    }
    const actor = this.#goalActor(actorId, draft)
    return { actor, rows: this.#goalSlots(state, actorId, actor, work) }
  }
  /**44E6F0/44E710 over this genuine actor's currently admitted turn slots.
   * Matching other payloads still requires their own actual frame reader. */
  hasConflictingAttackGoal(
    actorId: string,
    data: OriginalInitializedActorGoalData,
    draft: ScriptTransactionDraft,
  ): boolean {
    const { actor, rows } = this.#requestQuery(actorId, draft),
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
  hasHeader12ZeroGoal(actorId: string, draft: ScriptTransactionDraft): boolean {
    const { actor, rows } = this.#requestQuery(actorId, draft)
    return (
      findOriginalActorHeader12ZeroGoal(rows, actor, [
        { goal: 53, header12: readOriginalAttackGoalTable(53).header[3]! },
      ]) !== null
    )
  }
  requestTurn(
    actorId: string | null,
    requested: number,
    draft: ScriptTransactionDraft,
  ): OriginalQueuedTurnRequestResult {
    if (actorId === null) {
      apply(assertDraft, this.#owners().scripts.engine, [draft])
      return Object.freeze({ status: 'null-actor', nativeReturn: 0, registered: false, scheduled: false, state: null })
    }
    return draft.guard(() => {
      const w = this.#work(draft)
      let acquired: Slot | null = null
      let acquiredCommon: OriginalAnimationCellView | null = null
      const world = this.#world.deref()
      check(world, 'actor World expired')
      const seed = world.readFollowerTurnSeed(this, actorId, draft)
      if (seed !== null) {
        const old = this.#word(w.after, actorId),
          a = this.#actor(actorId, draft)
        assertOriginalActorRotationWord(a.content, seed)
        // Adopt the actual idle AI facing before433440 examines rotation. This
        // is a cache refresh, not43EB30: the public word already has this value.
        w.after = this.#replaceWord(w.after, freeze({ ...old, currentAid: seed }))
      }
      const r = requestOriginalQueuedTurn(actorId, requested, w.clock, {
        guard: body => draft.guard(body),
        rotation: id => {
          this.#goalActor(id, draft)
          return (this.#word(w.after, id).currentAid >>> 11) & 7
        },
        admitTurn: id => Number(this.#actor(id, draft).facts.canTurn),
        combatMode: () => 0,
        isActiveActor: () => true,
        hasHeader8ZeroGoal: (id, _capture) => Number(this.#hasHeader8Zero(w.after, id, draft, w)),
        interruptPriority: (id, p, s, f) => this.#interrupt(w, id, p, s, f),
        acquireTurnSlot: id => {
          this.#actor(id, draft)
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
            const reserved = new Set(this.#external().map(s => s.slot))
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
        this.#replaceSlot(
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
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedAuthorityOriginalActorAnimation | undefined {
    const w = this.#drafts.get(draft)
    if (!w) return undefined
    this.#review(w, 'preparing')
    w.after = freeze({ ...w.after, revision: w.before.revision + 1 })
    w.phase = 'sealed'
    const world = this.#world.deref()
    check(world, 'actor World expired')
    const followerPoses = world.prepareFollowerTurnPoses(this, draft)
    let followerApplied = 0
    Object.freeze(w.wordInvalidations)
    Object.freeze(w.offsetWrites)
    Object.freeze(w.presentationWrites)
    const owner = new WeakRef(this),
      wordOperations = w.wordInvalidations.length > 0 || w.offsetWrites.length > 0
    function call(op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'): void {
      const self = owner.deref()
      check(self, 'actor owner expired')
      check(self.#pending === w, 'actor receipt expired')
      if (op === 'preflightApply' || op === 'apply') {
        self.#review(w, 'sealed')
        if (op === 'apply') {
          check(w.guardApplied, 'actual enlisted actor guard required')
          self.#state = w.after
          self.#common = w.commonAfter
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
          self.#state = w.before
          self.#common = w.commonBefore
        }
        w.phase = 'undone'
        return
      }
      if (op === 'publish') {
        self.#review(w, 'applied')
        for (const pose of followerPoses) pose.publish?.()
        w.phase = 'published'
        self.#pending = null
        return
      }
      for (const pose of followerPoses) pose.discard?.()
      check(w.phase !== 'applied' || self.#pending === null, 'undo or publish actor frame first')
      if (self.#pending === w) self.#pending = null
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
        if (self && self.#pending === w) call('discard')
      },
    })
    w.receipt = receipt
    return receipt
  }
  readFinalizedPoseWords(draft: ScriptTransactionDraft): readonly Word[] {
    const w = this.#drafts.get(draft)
    check(
      w && this.#pending === w && w.phase === 'sealed' && this.#state === w.before,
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
  /** Exact sealed writer tape for a combined projectile/defender Source frame.
   * A boolean wordOperations field or caller-created receipt grants no tape. */
  readSourceWordInvalidations(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    receipt: PreparedAuthorityOriginalActorAnimation,
  ): readonly AuthorityEntity[] {
    check(this.#world.deref() === world, 'actual actor animation World required')
    const w = this.#drafts.get(draft)
    check(w && w.receipt === receipt, 'actual sealed actor receipt required')
    this.#review(w, 'sealed')
    check(w.offsetWrites.length === 0, 'combined projectile frame needs its ordered defender offset producer')
    // These are retained runtime references, not serializable animation DATA.
    return commonFreeze(w.wordInvalidations.map(id => this.#actor(id).actor))
  }
  /** Actual setter order, including equal offset writes. Only this sealed
   * receipt can join a defender pose to a projectile's shared Source frame. */
  readSourcePresentationOperations(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    receipt: PreparedAuthorityOriginalActorAnimation,
  ): readonly AuthorityOriginalActorSourcePresentation[] {
    check(this.#world.deref() === world, 'actual actor presentation World required')
    const w = this.#drafts.get(draft)
    check(w && w.receipt === receipt, 'actual sealed actor presentation receipt required')
    this.#review(w, 'sealed')
    return commonFreeze(
      w.presentationWrites.map(step => {
        if (step.kind === 'word') return commonFreeze({ kind: 'word' as const, actor: this.#actor(step.actorId).actor })
        const a = this.#actor(step.write.actorId),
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
  /** Real sealed tape only. A receipt lookalike or arbitrary operation array
   * cannot supply Ground or Light placement. The canonical pose installs first. */
  readSourcePoseOperations(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    receipt: PreparedAuthorityOriginalActorAnimation,
  ): Readonly<{
    moves: readonly AuthoritySpatialMove[]
    lights: readonly Readonly<{ kind: 'offset'; actor: AuthorityEntity; offset: readonly [number, number] }>[]
  }> {
    check(this.#world.deref() === world, 'actual actor pose World required')
    const w = this.#drafts.get(draft)
    check(w && w.receipt === receipt, 'actual sealed actor pose receipt required')
    this.#review(w, 'sealed')
    const moves: AuthoritySpatialMove[] = [],
      lights: Readonly<{ kind: 'offset'; actor: AuthorityEntity; offset: readonly [number, number] }>[] = []
    for (const step of w.offsetWrites) {
      const a = this.#actor(step.actorId),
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
  /** One selected native boundary only; the genuine World owns take/commit,
   * in-flight continuation and global MAIN/PENDING dispatch. No local sorting. */
  stepSharedEvent(
    draft: ScriptTransactionDraft,
  ): Readonly<{ status: 'continued' | 'scheduled' | 'ended'; operation: string | null }> {
    check(this.#shared && !this.#busy && !this.#restore, 'shared turn dispatch is nonreentrant')
    this.#busy = true
    try {
      return draft.guard(() => {
        const w = this.#work(draft),
          selected = w.scheduler!.selected()
        check(selected && selected.continuation && selected.lane === 'turn', 'actual in-flight turn event required')
        let common: CommonCell | undefined
        for (let i = 0; i < w.commonAfter.length; i++)
          if (w.commonAfter[i]!.key === selected.key) common = w.commonAfter[i]
        check(common && common.subject === selected.subject, 'selected event has no genuine turn payload')
        this.#commonCell(w, common.slot)
        const slot = w.after.slots.find(s => s.slot === common!.slot)
        check(
          slot && slot.state.actorId === selected.subject && (slot.state.active || slot.state.process !== null),
          'selected turn payload is not active',
        )
        check(
          (slot!.state.process?.eventMs ?? slot!.state.dueAnimationMs) === selected.dueNative,
          'selected turn deadline differs',
        )
        const after = this.#advance(w, slot)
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
      this.#busy = false
    }
  }
  snapshotShared(): OriginalActorAnimationSharedSnapshot {
    check(
      this.#shared && !this.#busy && !this.#pending && !this.#restore && !this.#sharedRegistration,
      'shared actor snapshot requires quiescence',
    )
    this.#owners()
    const cells: {
      slot: number
      generation: number
      allocationSerial: number
      localGeneration: number
      state: OriginalQueuedRunState
      pump: OriginalActorAnimationPumpCell
    }[] = []
    for (let i = 0; i < this.#state.words.length; i++) {
      const row = this.#state.words[i]!,
        a = this.#presentationActor(row.actorId)
      assertOriginalActorRotationWord(a.content, row.currentAid)
    }
    for (let i = 0; i < this.#common.length; i++) {
      const c = this.#common[i]!,
        slot = this.#state.slots.find(s => s.slot === c.slot)
      check(
        slot && slot.state.process === null && slot.state.actorId === c.subject,
        'finish shared turn callback before Save',
      )
      this.#pump(slot)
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
      actors: this.#state.words,
      cells: commonFreeze(cells),
    })
  }
  drainCurrent(): Readonly<{ operations: number; events: number }> {
    check(!this.#shared, 'shared actor dispatch belongs to its genuine World pump')
    check(!this.#busy && !this.#pending && !this.#restore, 'finish actor prefix before dispatch')
    this.#busy = true
    let operations = 0,
      events = 0
    try {
      const o = this.#owners(),
        clock = readAuthorityOriginalSpellCastingAnimationClock(o.casting).clockNative
      for (;;) {
        const due = this.#state.slots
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
            const w = this.#work(draft)
            check(w.clock === clock, 'accepted actor clock changed')
            this.#advance(w, due)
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
      this.#blocked = e
      throw e
    } finally {
      this.#busy = false
    }
  }
  snapshot(): OriginalActorAnimationSnapshot {
    check(!this.#shared, 'shared actor snapshots require their common ledger join')
    check(!this.#busy && !this.#pending && !this.#restore, 'cannot save pending actor process')
    this.#owners()
    check(
      this.#state.slots.every(s => s.state.process === null),
      'finish native callback process before Save',
    )
    for (const row of this.#state.words) {
      const a = this.#presentationActor(row.actorId)
      assertOriginalActorRotationWord(a.content, row.currentAid)
    }
    for (const s of this.#state.slots) this.#pump(s)
    const clock = readAuthorityOriginalSpellCastingAnimationClock(this.#owners().casting)
    return freeze({
      version: 1,
      profile: 'original-actor-animation-v1',
      clockNative: clock.clockNative,
      pumpRemainder: clock.pumpRemainder,
      nextSlot: this.#state.nextSlot,
      nextSerial: this.#state.nextSerial,
      actors: this.#state.words,
      slots: this.#state.slots,
    })
  }
  hasDraftOperations(draft: ScriptTransactionDraft): boolean {
    const w = this.#drafts.get(draft)
    return !!w && this.#pending === w && (w.phase === 'preparing' || w.phase === 'sealed')
  }
  assertBindings(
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
    const o = this.#owners()
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources', 'references'] as const)
      check(o[key] === expected[key], 'foreign actor word supplier: ' + key)
    if (expected.currentAid !== undefined) check(expected.currentAid === o.currentAid, 'foreign current-word owner')
    if (actor)
      check(
        this.#actors.get(actor.sourcePath)?.actor.deref() === actor &&
          this.#state.words.some(w => w.actorId === actor.sourcePath),
        'actor has no genuine word lease',
      )
  }
  #decode(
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
        x.actors.length === this.#state.words.length &&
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
      const old = this.#word(this.#state, row.actorId),
        world = this.#world.deref()
      check(world, 'actor world expired during restore decode')
      const a = readAuthorityOriginalActorAnimationRestoreEnrollment(world, this, row.actorId, generation, expected),
        lease = this.#actors.get(row.actorId)
      check(lease?.actor.deref() === a.actor, 'saved actor lost its actual word lease')
      assertManagerSpatialAllocation(this.#owners().manager, lease.stamp, a.actor as unknown as Entity)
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
      this.#pump(slot)
    }
    return freeze(x)
  }
  #schedulerRestore(
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
    phase: AuthorityOriginalSourceRestorePhase,
    draft?: ScriptTransactionDraft,
  ): AuthorityOriginalActorAnimationSchedulerRestoreReading {
    check(this.#shared && this.#sharedGrant, 'actual shared actor grant required')
    const world = this.#world.deref()
    check(world, 'actor World expired during generation binding')
    const reading = readAuthorityOriginalActorAnimationSchedulerRestore(
        world,
        this,
        generation,
        expected,
        phase,
        this.#sharedGrant,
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
  #joinShared(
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
      this.#pump(slot)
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
  #decodeShared(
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
    check(x.actors.length === this.#state.words.length, 'shared actor enrollment census differs')
    for (let i = 0; i < x.actors.length; i++)
      check(x.actors[i]?.actorId === this.#state.words[i]!.actorId, 'shared actor enrollment order differs')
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
    const image = this.#decode(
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
        revision: number(this.#state.revision + 1),
        nextSlot: image.nextSlot,
        nextSerial: image.nextSerial,
        words: image.actors,
        slots: image.slots,
      }),
      joined = commonFreeze(common)
    this.#joinShared(after, joined, reading, false)
    return commonFreeze({ after, common: joined })
  }
  prepareSharedRestore(
    input: unknown,
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      this.#shared && !this.#busy && !this.#pending && !this.#restore && !this.#sharedRegistration,
      'shared actor restore requires a quiescent retained lane',
    )
    this.#owners()
    check(
      readAuthorityOriginalSourceRestore(generation, expected, 'before').mode === 'restore',
      'actual Source restore generation required',
    )
    const reading = this.#schedulerRestore(generation, expected, 'before'),
      decoded = this.#decodeShared(input, generation, expected, reading),
      work: Restore = {
        before: this.#state,
        after: decoded.after,
        generation,
        expected,
        clockNative: reading.snapshot.clockNative,
        pumpRemainder: reading.snapshot.pumpRemainder,
        phase: 'prepared',
        shared: commonFreeze({ before: this.#common, after: decoded.common }),
      }
    this.#restore = work
    const owner = new WeakRef(this),
      perform = (
        op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
      ) => {
        const self = owner.deref()
        check(self && self.#restore === work && work.shared, 'shared actor restore expired')
        const before = work.shared.before,
          after = work.shared.after
        if (op === 'preflightApply' || op === 'apply') {
          check(
            work.phase === 'prepared' && self.#state === work.before && self.#common === before,
            'shared actor restore prefix changed',
          )
          const phase = op === 'apply' ? 'installed' : 'before'
          readAuthorityOriginalSourceRestore(generation, expected, phase)
          self.#joinShared(work.after, after, self.#schedulerRestore(generation, expected, phase), false)
          if (op === 'apply') {
            self.#state = work.after
            self.#common = after
            work.phase = 'applied'
          }
          return
        }
        if (op === 'preflightRollback') {
          check(work.phase === 'prepared' || work.phase === 'applied', 'shared actor restore undo replay')
          check(
            self.#state === (work.phase === 'applied' ? work.after : work.before) &&
              self.#common === (work.phase === 'applied' ? after : before),
            'shared actor restore undo prefix changed',
          )
          return
        }
        if (op === 'rollback') {
          check(work.phase === 'prepared' || work.phase === 'applied', 'shared actor restore rollback replay')
          check(
            self.#state === (work.phase === 'applied' ? work.after : work.before) &&
              self.#common === (work.phase === 'applied' ? after : before),
            'shared actor restore rollback prefix changed',
          )
          if (work.phase === 'applied') {
            self.#state = work.before
            self.#common = before
          }
          work.phase = 'undone'
          return
        }
        if (op === 'rollbackComplete') {
          check(
            work.phase === 'undone' && self.#state === work.before && self.#common === before,
            'actual outer shared actor rewind required',
          )
          readAuthorityOriginalSourceRestore(generation, expected, 'rollback-complete')
          self.#joinShared(
            work.before,
            before,
            self.#schedulerRestore(generation, expected, 'rollback-complete'),
            false,
          )
          self.#restore = null
          return
        }
        if (op === 'publish') {
          check(
            work.phase === 'applied' && self.#state === work.after && self.#common === after,
            'shared actor publication before apply',
          )
          readAuthorityOriginalSourceRestore(generation, expected, 'publication')
          self.#joinShared(work.after, after, self.#schedulerRestore(generation, expected, 'publication'), false)
          work.phase = 'published'
          self.#restore = null
          return
        }
        check(
          work.phase === 'prepared' || work.phase === 'published',
          'complete actual shared actor rewind before release',
        )
        self.#restore = null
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
        if (self && self.#restore === work) perform('discard')
      },
      rollbackComplete: () => perform('rollbackComplete'),
    })
  }
  #registrationState(
    binding: SharedRegistration,
    installed: boolean,
  ): Readonly<{ state: State; common: readonly CommonCell[] }> {
    const w = binding.work
    if (!w) {
      check(
        this.#state === binding.before && this.#common === binding.commonBefore,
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
      this.#state === (actualApplied ? w.after : w.before) &&
        this.#common === (actualApplied ? w.commonAfter : w.commonBefore),
      'shared registration lane apply/undo prefix changed',
    )
    if (installed) check(actualApplied, 'actual lane apply required before shared binding publication')
    return { state: w.after, common: w.commonAfter }
  }
  prepareSharedRegistration(
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
    draft?: ScriptTransactionDraft,
  ): PreparedAuthorityOriginalSourceBinding {
    check(
      this.#shared && !this.#busy && !this.#restore && !this.#sharedRegistration,
      'shared actor registration is nonreentrant',
    )
    const owners = this.#owners()
    if (draft) assertScriptFinalizingDraft(owners.scripts.engine, draft)
    const w = draft ? this.#drafts.get(draft) : undefined
    check(
      !this.#pending || (w === this.#pending && w.draft === draft && (w.phase === 'preparing' || w.phase === 'sealed')),
      'registration belongs to another pending actor draft',
    )
    check(
      readAuthorityOriginalSourceRestore(generation, expected, 'before').mode === 'registration',
      'actual Source registration generation required',
    )
    const reading = this.#schedulerRestore(generation, expected, 'before', draft),
      state = w ? w.after : this.#state,
      common = w ? w.commonAfter : this.#common
    // Authenticate the SAME admitted enrollments before their Input children
    // reserve reads. This does not restore words or remint any common key.
    const world = this.#world.deref()
    check(world, 'actor World expired during registration')
    for (let i = 0; i < this.#state.words.length; i++) {
      const old = this.#state.words[i]!,
        row = readAuthorityOriginalActorAnimationRestoreEnrollment(world, this, old.actorId, generation, expected),
        lease = this.#actors.get(old.actorId)
      check(
        lease?.actor.deref() === row.actor && row.content.identity === old.contentIdentity,
        'registration changed actor enrollment/content',
      )
      assertManagerSpatialAllocation(owners.manager, lease.stamp, row.actor as unknown as Entity)
      assertOriginalActorRotationWord(row.content, this.#word(state, old.actorId).currentAid)
    }
    this.#joinShared(state, common, reading, false)
    const binding: SharedRegistration = {
      generation,
      expected,
      draft,
      work: w ?? null,
      before: this.#state,
      afterWords: state.words,
      afterSlots: state.slots,
      afterNextSlot: state.nextSlot,
      afterNextSerial: state.nextSerial,
      commonBefore: this.#common,
      commonAfter: common,
      phase: 'prepared',
    }
    this.#sharedRegistration = binding
    const owner = new WeakRef(this),
      perform = (
        op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
      ) => {
        const self = owner.deref()
        check(self && self.#sharedRegistration === binding, 'shared actor registration expired')
        if (op === 'preflightApply' || op === 'apply') {
          check(binding.phase === 'prepared', 'shared actor registration apply replay')
          const logical = self.#registrationState(binding, false),
            phase = op === 'apply' ? 'installed' : 'before'
          readAuthorityOriginalSourceRestore(generation, expected, phase)
          self.#joinShared(
            logical.state,
            logical.common,
            self.#schedulerRestore(generation, expected, phase, draft),
            false,
          )
          if (op === 'apply') binding.phase = 'applied'
          return
        }
        if (op === 'preflightRollback' || op === 'rollback') {
          check(binding.phase === 'prepared' || binding.phase === 'applied', 'shared actor registration undo replay')
          self.#registrationState(binding, false)
          if (op === 'rollback') binding.phase = 'undone'
          return
        }
        if (op === 'rollbackComplete') {
          check(
            binding.phase === 'undone' && self.#state === binding.before && self.#common === binding.commonBefore,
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
          self.#joinShared(
            binding.before,
            binding.commonBefore,
            self.#schedulerRestore(generation, expected, 'rollback-complete', draft),
            false,
          )
          self.#sharedRegistration = null
          return
        }
        if (op === 'publish') {
          check(binding.phase === 'applied', 'shared actor registration publication before apply')
          const logical = self.#registrationState(binding, true)
          readAuthorityOriginalSourceRestore(generation, expected, 'publication')
          self.#joinShared(
            logical.state,
            logical.common,
            self.#schedulerRestore(generation, expected, 'publication', draft),
            false,
          )
          binding.phase = 'published'
          self.#sharedRegistration = null
          return
        }
        check(
          binding.phase === 'prepared' || binding.phase === 'published',
          'complete actual shared registration rewind before release',
        )
        self.#sharedRegistration = null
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
        if (self && self.#sharedRegistration === binding) perform('discard')
      },
      rollbackComplete: () => perform('rollbackComplete'),
    })
  }
  prepareRestore(
    input: unknown,
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
    clock: Readonly<{ clockNative: number; pumpRemainder: number }>,
  ): PreparedAuthorityOriginalSourceBinding {
    check(!this.#shared, 'shared actor restore requires common candidate key join')
    check(!this.#busy && !this.#pending && !this.#restore, 'actor restore is nonreentrant')
    this.#owners()
    const image = this.#decode(input, generation, expected)
    check(
      image.clockNative === clock.clockNative && image.pumpRemainder === clock.pumpRemainder,
      'saved actor/sole Casting clock differs',
    )
    readAuthorityOriginalSourceRestore(generation, expected, 'before')
    const work: Restore = {
      before: this.#state,
      after: freeze({
        revision: this.#state.revision + 1,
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
    this.#restore = work
    const owner = new WeakRef(this),
      perform = (
        op: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard' | 'rollbackComplete',
      ) => {
        const self = owner.deref()
        check(self && self.#restore === work, 'actor restore expired')
        if (op === 'preflightApply' || op === 'apply') {
          check(work.phase === 'prepared' && self.#state === work.before, 'actor restore prefix changed')
          readAuthorityOriginalSourceRestore(generation, expected, op === 'apply' ? 'installed' : 'before')
          if (op === 'apply') {
            self.#state = work.after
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
          if (work.phase === 'applied') self.#state = work.before
          work.phase = 'undone'
          return
        }
        if (op === 'rollbackComplete') {
          check(work.phase === 'undone' && self.#state === work.before, 'actual outer actor rewind required')
          readAuthorityOriginalSourceRestore(generation, expected, 'rollback-complete')
          self.#restore = null
          return
        }
        if (op === 'publish') {
          check(work.phase === 'applied', 'actor restore publication before apply')
          const actual = readAuthorityOriginalSpellCastingAnimationClock(self.#owners().casting)
          check(
            actual.clockNative === work.clockNative && actual.pumpRemainder === work.pumpRemainder,
            'actual restored Casting clock differs',
          )
          work.phase = 'published'
          self.#restore = null
          return
        }
        check(work.phase === 'prepared' || work.phase === 'published', 'finish actor restore rollback before release')
        self.#restore = null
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
        if (self && self.#restore === work) perform('discard')
      },
      rollbackComplete: () => perform('rollbackComplete'),
    })
  }
  dispose(): void {
    check(
      !this.#busy && !this.#pending && !this.#restore && !this.#sharedRegistration,
      'finish actor frame/restore before disposal',
    )
    const world = this.#world.deref()
    check(world, 'actor world expired during disposal')
    const o = readAuthorityOriginalActorAnimationOwners(world, this)
    for (const binding of this.#actors.values()) disposeManagerSpatialAllocation(o.manager, binding.stamp)
    this.#actors.clear()
    this.#common = commonFreeze([])
    this.#shared = false
    this.#sharedGrant = null
    this.#disposed = true
    this.#state = freeze({ revision: 0, nextSlot: 0, nextSerial: 0, words: [], slots: [] })
  }
}
const wordRead = AuthorityOriginalActorAnimation.prototype.readWord,
  wordAssert = AuthorityOriginalActorAnimation.prototype.assertBindings
const actorPriorityRead = AuthorityOriginalActorAnimation.prototype.readPriority
const actorInterrupt = AuthorityOriginalActorAnimation.prototype.interrupt
const actorCancel = AuthorityOriginalActorAnimation.prototype.cancel
export function cancelAuthorityOriginalActorAnimations(
  owner: AuthorityOriginalActorAnimation,
  actorId: string,
  draft: ScriptTransactionDraft,
): number {
  return apply(actorCancel, owner, [actorId, draft])
}
const actorHeader8Read = AuthorityOriginalActorAnimation.prototype.hasHeader8ZeroGoal,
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
const attackConflictRead = AuthorityOriginalActorAnimation.prototype.hasConflictingAttackGoal,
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
const nativeWordsCapture = AuthorityOriginalActorAnimation.prototype.captureNativeWords,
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

const sharedBind = AuthorityOriginalActorAnimation.prototype.bindSharedScheduler,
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

const sharedRestore = AuthorityOriginalActorAnimation.prototype.prepareSharedRestore,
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

const sourceWordInvalidations = AuthorityOriginalActorAnimation.prototype.readSourceWordInvalidations
export function readAuthorityOriginalActorWordInvalidations(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  receipt: PreparedAuthorityOriginalActorAnimation,
): readonly AuthorityEntity[] {
  return apply(sourceWordInvalidations, owner, [world, draft, receipt])
}
const sourcePresentationOperations = AuthorityOriginalActorAnimation.prototype.readSourcePresentationOperations
export function readAuthorityOriginalActorPresentationOperations(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['readSourcePresentationOperations']>
): ReturnType<AuthorityOriginalActorAnimation['readSourcePresentationOperations']> {
  return apply(sourcePresentationOperations, owner, args)
}
const attackFacingStage = AuthorityOriginalActorAnimation.prototype.stageAttackFacing
export function stageAuthorityOriginalActorAttackFacing(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): void {
  apply(attackFacingStage, owner, [world, grant, draft])
}
const attackSelectionStage = AuthorityOriginalActorAnimation.prototype.stageAttackSelection
export function stageAuthorityOriginalActorAttackSelection(
  owner: AuthorityOriginalActorAnimation,
  world: AuthorityOriginalSpellWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): void {
  apply(attackSelectionStage, owner, [world, grant, draft])
}
const attackSelectionRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackSelectionRead
export function acceptsAuthorityOriginalActorAttackSelectionRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackSelectionRead']>
): boolean {
  return apply(attackSelectionRead, owner, args)
}

const attackBodyStage = AuthorityOriginalActorAnimation.prototype.stageAttackBody
export function stageAuthorityOriginalActorAttackBody(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageAttackBody']>
): void {
  apply(attackBodyStage, owner, args)
}
const attackBodyRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackBodyRead
export function acceptsAuthorityOriginalActorAttackBodyRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackBodyRead']>
): boolean {
  return apply(attackBodyRead, owner, args)
}
const attackOffsetStage = AuthorityOriginalActorAnimation.prototype.stageAttackOffset,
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
const attackOffsetRead = AuthorityOriginalActorAnimation.prototype.acceptsAttackOffsetRead
export function acceptsAuthorityOriginalActorAttackOffsetRead(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['acceptsAttackOffsetRead']>
): boolean {
  return apply(attackOffsetRead, owner, args)
}

const combatExitStage = AuthorityOriginalActorAnimation.prototype.stageCombatExit,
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

const deathStage = AuthorityOriginalActorAnimation.prototype.stageDeath,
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

const ownedTurnRead = AuthorityOriginalActorAnimation.prototype.readOwnedTurn,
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
const scriptRotation = AuthorityOriginalActorAnimation.prototype.stageScriptRotation
export function stageAuthorityOriginalActorScriptRotation(
  owner: AuthorityOriginalActorAnimation,
  ...args: Parameters<AuthorityOriginalActorAnimation['stageScriptRotation']>
): void {
  apply(scriptRotation, owner, args)
}
const criticalTurnInterrupt = AuthorityOriginalActorAnimation.prototype.interruptCriticalTurn,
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

const npcKnockdownStage = AuthorityOriginalActorAnimation.prototype.stageKnockdown,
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

const npcStunStage = AuthorityOriginalActorAnimation.prototype.stageStun,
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

const pcWordsCapture = AuthorityOriginalActorAnimation.prototype.capturePcWords,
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
