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
export interface CommonCell {
  readonly key: OriginalAnimationCellKey
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly subject: string
}
export type Word = OriginalActorAnimationWord
export interface OffsetWrite {
  readonly actorId: string
  readonly before: readonly [number, number]
  readonly after: readonly [number, number]
}
export type PresentationWrite = Readonly<{ kind: 'word'; actorId: string } | { kind: 'offset'; write: OffsetWrite }>
export type AuthorityOriginalActorSourcePresentation = Readonly<
  { kind: 'word'; actor: AuthorityEntity } | { kind: 'offset'; movement: AuthoritySpatialMove }
>
export interface Slot {
  readonly slot: number
  readonly generation: number
  readonly serial: number
  readonly state: OriginalQueuedRunState
  readonly pump: OriginalActorAnimationPumpCell
}
export interface State {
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
export interface NativeWordProof {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly aid: WeakRef<AuthorityOriginalCurrentAid>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly state: WeakRef<State>
  readonly actor: WeakRef<AuthorityEntity>
  readonly lease: WeakRef<object>
  readonly currentAid: number
}
export interface Work {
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
export interface SharedRegistration {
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
export interface Restore {
  readonly before: State
  readonly after: State
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly expected: AuthorityOriginalSourceRestoreOwners
  readonly clockNative: number
  readonly pumpRemainder: number
  phase: 'prepared' | 'applied' | 'undone' | 'published'
  readonly shared?: Readonly<{ before: readonly CommonCell[]; after: readonly CommonCell[] }>
}
export const prepareDraft = ScriptEngine.prototype.prepareDraft,
  assertDraft = ScriptEngine.prototype.assertDraft,
  invalidateWord = AuthorityObjectLights.prototype.stageOverlayWordInvalidation,
  actorHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  actorResolve = AuthorityRuntimeReferences.prototype.resolve,
  apply = Reflect.apply
export const invalidatePosition = AuthorityObjectLights.prototype.stageOverlayPositionInvalidation
export const commonFreeze = Object.freeze,
  commonDefine = Object.defineProperty,
  commonCreate = Object.create
export let nativePlanningBinding:
  | typeof import('../AuthorityOriginalSpellWorld').assertAuthorityOriginalNativeTargetRotationPlanning
  | undefined
export function nativePlanningRoute(): NonNullable<typeof nativePlanningBinding> {
  return (nativePlanningBinding ??= (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalNativeTargetRotationPlanning)
}
export let pcPlanningBinding:
  | typeof import('../AuthorityOriginalSpellWorld').assertAuthorityOriginalPcRotationPlanning
  | undefined
export function pcPlanningRoute(): NonNullable<typeof pcPlanningBinding> {
  return (pcPlanningBinding ??= (
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcRotationPlanning)
}
export function commonAppend<T>(a: T[], value: T): void {
  const d = commonCreate(null)
  d.value = value
  d.enumerable = true
  d.configurable = true
  d.writable = true
  commonDefine(a, String(a.length), d)
}
export function commonChanged(rows: readonly CommonCell[], slot: number, row: CommonCell | null): readonly CommonCell[] {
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
export function fail(detail: string): never {
  throw Object.assign(new Error('Original actor animation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_ANIMATION',
  })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function number(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max,
    'bounded unsigned scalar required',
  )
  return value
}
export function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const v of Object.values(value)) freeze(v)
    Object.freeze(value)
  }
  return value
}
export function plain(input: unknown, budget = { remaining: 100000 }): unknown {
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
export const cold = (actorId: string) =>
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
export const pump = (generation: number): OriginalActorAnimationPumpCell =>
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
export const turnHeaders = freeze([{ goal: 0x35, priority: 2, header8: 0, aliases: [-1, -1, -1] as const }]) // accepted goal53 header, not caller policy.
/** Storage/dispatch owner only. Every Source/word admission is authenticated by
 * its actual World; constructing or copying this class never enrolls a writer.
 * Casting retains the only clock2. No event advances Script/Calendar time. */
