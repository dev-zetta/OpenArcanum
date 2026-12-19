// SPDX-License-Identifier: GPL-3.0-or-later
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine, { readScriptHostEventDispatch } from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import AuthorityScripts from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityOriginalSpellRuns, {
  assertAuthoritySourceSpellGoalParentExcluded,
  type AuthorityOriginalSpellRunOptions,
  readAuthorityOriginalSpellRunRestore,
  readAuthorityOriginalSpellRunRestoreBindings,
  type AuthorityOriginalSpellRun,
  type PreparedAuthorityOriginalSpellRunRestore,
} from './AuthorityOriginalSpellRuns'
import OriginalSpellGoalEngine, {
  readOriginalSpellGoalAnimationClock,
  readOriginalSpellGoalEmptyClock,
  type OriginalSpellGoalFrame,
  type OriginalSpellGoalClock,
  type OriginalSpellGoalEmptyClock,
  type OriginalSpellGoalHost,
  type OriginalSpellGoalKey,
  type OriginalSpellGoalObjects,
  type OriginalSpellGoalResult,
  type OriginalSpellGoalSnapshot,
  type OriginalSpellGoalStart,
  type PreparedOriginalSpellGoals,
} from './OriginalSpellGoalEngine'
import OriginalSpell150Runtime, {
  type OriginalSpell150Host,
  type OriginalSpell150Invocation,
  type OriginalSpell150Run,
} from './OriginalSpell150Runtime'
import OriginalSpell189Runtime, {
  type OriginalSpell189Host,
  type OriginalSpell189BeginResult,
} from './OriginalSpell189Runtime'
import type { ScriptSpellEvent } from '../../shared/scripting/ScriptApi'
import type { AuthorityOriginalSpellTimerDispatch } from './AuthorityOriginalSpellRuns'
import { assertOriginalItemSpellContent, type OriginalItemSpellContent } from './OriginalItemSpellContent'
import { assertOriginalSpellGoalContent, type OriginalSpellGoalContent } from './OriginalSpellGoalContent'
import { assertOriginalSpellEyeCandyContent, type OriginalSpellEyeCandyContent } from './OriginalSpellEyeCandyContent'
import { copyOriginalNotificationReference, type OriginalNotificationReference } from './OriginalNotificationReferences'
import type { AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import { types } from 'node:util'
import AuthorityOriginalItemSpellBackend, {
  assertAuthorityOriginalItemSpellBackendRestore,
  type AuthorityOriginalSpellBackendRestorePhase,
} from './AuthorityOriginalItemSpellBackend'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
} from './AuthorityOriginalSourceRestore'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import { assertAuthoritySourceSpellActorParticipationExcluded } from './AuthorityOriginalSpellRuns'
import {
  assertAuthorityOriginalCastingAnimationSchedulerBinding,
  readAuthorityOriginalCastingAnimationSchedulerWork,
  readAuthorityOriginalCastingAnimationClock,
  readAuthorityOriginalCastingAnimationSnapshot,
  readAuthorityOriginalCastingAnimationRestore,
  captureAuthorityOriginalCastingAnimationRegistration,
  assertAuthorityOriginalCastingAnimationRegistration,
} from './AuthorityOriginalSpellWorld'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationSchedulerCheckpoint,
} from './OriginalAnimationScheduler'
import type { OriginalActorGoalHeader, OriginalActorGoalSlot } from './OriginalActorGoalSlots'
import type { AuthorityOriginalInventorySpeedGrant } from './AuthorityOriginalInventorySpeed'

/** Fixed spell operations over the genuine World-owned same-draft plan. Every
 * method reauthenticates that exact World/Casting/ScriptDraft and private phase.
 * This is not a Core Plan issuer, clock supplier or Source actor capability. */
export interface AuthorityOriginalCastingAnimationSchedulerWork {
  readonly clock: Readonly<{ clockNative: number; pumpRemainder: number }>
  allocate(runId: number, parent: OriginalNotificationReference): OriginalAnimationCellView | null
  cell(key: OriginalAnimationCellKey): OriginalAnimationCellView
  schedule(key: OriginalAnimationCellKey, dueNative: number): number
  cancelEvents(key: OriginalAnimationCellKey): number
  release(key: OriginalAnimationCellKey): void
  selected(): OriginalAnimationDispatch | null
  finishEvent(key: OriginalAnimationCellKey): void
}
/** Actual committed or Source-generation-authenticated common image. The
 * subject reader uses genuine current/candidate References, never saved DTOs. */
export interface AuthorityOriginalCastingAnimationReading {
  readonly snapshot: OriginalAnimationSchedulerCheckpoint
  readonly cells: readonly OriginalAnimationCellView[]
  subject(parent: OriginalNotificationReference): string
}
interface SharedGoalJoin {
  readonly slot: number
  readonly serial: number
  readonly dueNative: number | null
  readonly parent: OriginalNotificationReference
}

export type AuthorityOriginalSpellCastingFacts = Pick<
  OriginalSpell150Host<AuthorityEntity>,
  | 'objectType'
  | 'objectFlags'
  | 'objectLocation'
  | 'spellFlags'
  | 'critterFlags'
  | 'critterFlags2'
  | 'hitPointDamage'
  | 'isSleeping'
  | 'isDead'
>
/** Mandatory world services, not callbacks selected by native addresses.
 * Every effect must stage into this exact draft. facts(draft) must read staged
 * canonical HP damage so later casts in the same pump see earlier healing. */
export interface AuthorityOriginalSpellCastingBackend {
  /** Current genuine world guard, safe again after draft revocation. */
  validate(): void
  /** Optional captured lifetime/world-binding guard for a privately proved
   * empty Goal clock. It grants no actor facts, effects or run operations. */
  validateEmptyClock?(): void
  facts(draft: ScriptTransactionDraft): AuthorityOriginalSpellCastingFacts
  initialTurnAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean
  initialRangeAllows(
    input: OriginalSpell150Invocation<AuthorityEntity>,
    range: number,
    draft: ScriptTransactionDraft,
  ): boolean
  initialRayAllows(input: OriginalSpell150Invocation<AuthorityEntity>, draft: ScriptTransactionDraft): boolean
  bypassesInitialTargetPredicate(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean
  isProne(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean
  isConcealed(actor: AuthorityEntity, draft: ScriptTransactionDraft): boolean
  spendActionPoints(actor: AuthorityEntity, amount: 4, draft: ScriptTransactionDraft): boolean
  heal(target: AuthorityEntity, amount: number, contextActor: AuthorityEntity, draft: ScriptTransactionDraft): void
  playSpellEyeCandy(target: AuthorityEntity, spellId: 150, componentIndex: 2, draft: ScriptTransactionDraft): void
  removeOverlay(actor: AuthorityEntity, kind: 6 | 7 | 8, index: number, draft: ScriptTransactionDraft): void
  removeLight(actor: AuthorityEntity, index: number, draft: ScriptTransactionDraft): void
  notifyRetired(parent: AuthorityEntity, target: AuthorityEntity, runId: number, draft: ScriptTransactionDraft): void
  /** Explicit selected real-time host policy; never infer a native BSS value. */
  turnBased(): boolean
}
export interface AuthorityOriginalSpellCastingOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly runs: AuthorityOriginalSpellRuns
  readonly references: AuthorityRuntimeReferences
  readonly content: OriginalItemSpellContent
  readonly goals: OriginalSpellGoalContent
  readonly eyeCandy: OriginalSpellEyeCandyContent
  readonly backend: AuthorityOriginalSpellCastingBackend
}
export interface AuthorityOriginalSpellCastingSnapshot {
  readonly version: 1
  readonly profile: 'authority-original-item-spell-casting-v1'
  readonly contentIdentity: string
  readonly eyeCandyIdentity: string
  readonly goals: OriginalSpellGoalSnapshot
  readonly bindings: readonly { readonly goalSlot: number; readonly runSlot: number }[]
}
declare const emptyRegistrationClockBrand: unique symbol
export interface AuthorityOriginalEmptyRegistrationClock {
  readonly [emptyRegistrationClockBrand]: true
}
const emptyRegistrationClocks = new WeakMap<
  AuthorityOriginalEmptyRegistrationClock,
  {
    owner: WeakRef<AuthorityOriginalSpellCasting>
    clock: OriginalSpellGoalEmptyClock | null
    world: WeakRef<AuthorityOriginalSpellWorld> | null
    proof: object | null
  }
>()
interface Binding {
  readonly token: AuthorityOriginalSpellRun
  readonly key: OriginalSpellGoalKey
  readonly common?: OriginalAnimationCellView
  readonly dueNative?: number | null
}
interface ActorGuard {
  readonly actor: WeakRef<AuthorityEntity>
  readonly lease: EntityAllocationLease
  readonly handle: OriginalObjectHandle
  readonly key: string
  readonly incarnation: number
}
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: ReadonlyMap<number, Binding>
  readonly after: Map<number, Binding>
  readonly revision: number
  readonly guards: ActorGuard[]
  readonly clockOnly: boolean
  readonly shared: AuthorityOriginalCastingAnimationSchedulerWork | null
  receipt?: PreparedOriginalSpellGoals<unknown>
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded' | 'failed'
}
interface RestoreWork {
  readonly ticket: object
  readonly before: ReadonlyMap<number, Binding>
  readonly after: ReadonlyMap<number, Binding>
  readonly revision: number
  readonly receipt: PreparedOriginalSpellGoals<readonly OriginalSpellGoalKey[]>
  runs: PreparedAuthorityOriginalSpellRunRestore | null
  sourceGeneration: AuthorityOriginalSourceRestoreGeneration | null
  sourceInstalled: boolean
  readonly sharedRows: readonly SharedGoalJoin[] | null
  readonly sharedClock: Readonly<{ clockNative: number; pumpRemainder: number }> | null
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' | 'failed'
}
const assertDraft = ScriptEngine.prototype.assertDraft,
  assertBindings = AuthorityScripts.prototype.assertBindings
const timedApply = Reflect.apply
const selectedGoalProfile = OriginalSpellGoalEngine.prototype.assertSelectedGoalProfile,
  actorSubjectExcluded = OriginalSpellGoalEngine.prototype.assertActorSubjectExcluded,
  actorAbsent = OriginalSpellGoalEngine.prototype.assertActorAbsent
const committedGoal = OriginalSpellGoalEngine.prototype.read,
  executingGoal = OriginalSpellGoalEngine.prototype.readExecuting,
  goalInventoryChanged = OriginalSpellGoalEngine.prototype.notifyExecutingInventoryChanged
let inventoryGrant:
  | typeof import('./AuthorityOriginalInventorySpeed').assertAuthorityOriginalInventorySpeedGrant
  | undefined
function assertInventoryGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const read = (inventoryGrant ??= (
    require('./AuthorityOriginalInventorySpeed') as typeof import('./AuthorityOriginalInventorySpeed')
  ).assertAuthorityOriginalInventorySpeedGrant)
  read(grant, world, actor, draft, true)
}
const captureAllocation = Manager.prototype.captureEntityAllocation,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  validHandle = AuthorityRuntimeReferences.prototype.isValidHandle
const captureUi = AuthorityOriginalSpellRuns.prototype.captureUiItemUsed,
  readInvocation = AuthorityOriginalSpellRuns.prototype.readInvocation,
  allocate = AuthorityOriginalSpellRuns.prototype.tryStageAdmittedRun,
  captureGoal = AuthorityOriginalSpellRuns.prototype.captureGoalStart,
  readRun = AuthorityOriginalSpellRuns.prototype.readStagedRun,
  readCommittedRun = AuthorityOriginalSpellRuns.prototype.readForGoal,
  stageBegin = AuthorityOriginalSpellRuns.prototype.stageBegin,
  stageEnd = AuthorityOriginalSpellRuns.prototype.stageEnd,
  retire = AuthorityOriginalSpellRuns.prototype.stageRetire
const timerBegin = AuthorityOriginalSpellRuns.prototype.beginTimerDispatch,
  timerRead = AuthorityOriginalSpellRuns.prototype.readTimerDispatch,
  timerProcess = AuthorityOriginalSpellRuns.prototype.stageTimerProcessing,
  timerFinish = AuthorityOriginalSpellRuns.prototype.finishTimerDispatch,
  timedDuration = AuthorityOriginalSpellRuns.prototype.stageDuration,
  timedReject = AuthorityOriginalSpellRuns.prototype.stageRejectedBegin,
  timedNoStack = AuthorityOriginalSpellRuns.prototype.findNoStack
function fail(detail: string): never {
  throw Object.assign(new Error(`Authority original spell casting: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_CASTING',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const sameHandle = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
const isNull = (r: OriginalNotificationReference) => r.currentHandle.low === 0 && r.currentHandle.high === 0
const sameCapturedSubject = (a: OriginalNotificationReference, b: OriginalNotificationReference) =>
  sameHandle(a.currentHandle, b.currentHandle) &&
  a.saved.rawObjectId === b.saved.rawObjectId &&
  sameHandle(a.saved.location, b.saved.location) &&
  a.saved.mapId === b.saved.mapId &&
  a.saved.reservedTail === '00000000'
const emptyGoalReference = (r: OriginalNotificationReference) =>
  isNull(r) &&
  r.saved.rawObjectId === '00'.repeat(24) &&
  r.saved.location.low === 0 &&
  r.saved.location.high === 0 &&
  r.saved.mapId === 0 &&
  r.saved.reservedTail === '00000000'
const nativeWord = (value: number) => {
  check(Number.isInteger(value) && value >= 0 && value <= 0xffffffff, 'native flag word required')
  return value
}
const nativeType = (value: number) => {
  check(Number.isInteger(value) && value >= 0 && value <= 18, 'native object type required')
  return value
}
const voidResult = (value: unknown) => {
  check(value === undefined, 'synchronous void callback required')
}
const promiseThen = Promise.prototype.then
function emptyClockResult(value: unknown): void {
  if (value === undefined) return
  // Reject async contract violations without leaving a returned real rejected
  // Promise unobserved. Ordinary thenables are not invoked or inspected.
  if (types.isPromise(value)) {
    try {
      void promiseThen.call(
        value,
        () => {},
        () => {},
      )
    } catch {}
  }
  fail('synchronous void empty-clock callback required')
}

function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact saved own-data fields required',
  )
  const row: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'saved accessors are unsupported')
    row[key] = d.value
  }
  return row
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'bounded saved array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')!.value
  check(
    Number.isInteger(length) && length >= 0 && length <= maximum && Reflect.ownKeys(value).length === length + 1,
    'bounded dense saved array required',
  )
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    check(d && Object.hasOwn(d, 'value'), 'saved array accessors are unsupported')
    result.push(d.value)
  }
  return result
}

/** Actual selected Item_Used ->49 ->1B ->150/189 Begin composition. This world
 * owner supplies authority; the table interpreter and definition runtime only
 * supply source behavior. Initial modern empty Goal storage/clock and216-slot
 * generation fences remain explicit policies, not a native save ABI.
 *
 * Recovery executes44DD80's current-valid fast path in five-slot order. The
 * first stale nonnull handle faults before any invented43F80/5B620 substitute.
 * Only one start batch OR pump is admitted per draft; nested mixed batches
 * reject atomically. Ordinary full pool/goal capacity is a normal refusal.
 */
export default class AuthorityOriginalSpellCasting {
  #options: AuthorityOriginalSpellCastingOptions | null
  readonly #goals: OriginalSpellGoalEngine
  readonly #runtime: OriginalSpell150Runtime<AuthorityEntity>
  readonly #timedRuntime: OriginalSpell189Runtime<AuthorityEntity> | null
  readonly #timedPorts: Readonly<
    Pick<AuthorityOriginalItemSpellBackend, 'invigoratorEffect' | 'invigoratorHeal' | 'invigoratorEyeCandy'>
  > | null
  #bindings: ReadonlyMap<number, Binding> = new Map()
  #revision = 0
  #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  #pending = new Set<Work>()
  #restore: object | null = null
  #restoreWork: RestoreWork | null = null
  #restoreTransitioning = false
  #sourceBackend: AuthorityOriginalItemSpellBackend | null = null
  #sharedWorld: AuthorityOriginalSpellWorld | null = null
  #sharedGrant: object | null = null
  #sharedOwners: AuthorityOriginalSourceRestoreOwners | null = null
  #blocked: unknown = null
  constructor(options: AuthorityOriginalSpellCastingOptions) {
    if (options.backend instanceof AuthorityOriginalItemSpellBackend && !types.isProxy(options.backend))
      this.#sourceBackend = options.backend
    this.#timedPorts = this.#sourceBackend
      ? Object.freeze({
          invigoratorEffect: AuthorityOriginalItemSpellBackend.prototype.invigoratorEffect,
          invigoratorHeal: AuthorityOriginalItemSpellBackend.prototype.invigoratorHeal,
          invigoratorEyeCandy: AuthorityOriginalItemSpellBackend.prototype.invigoratorEyeCandy,
        })
      : null
    const backend = Object.create(null) as AuthorityOriginalSpellCastingBackend
    for (const name of [
      'validate',
      'facts',
      'initialTurnAllows',
      'initialRangeAllows',
      'initialRayAllows',
      'bypassesInitialTargetPredicate',
      'isProne',
      'isConcealed',
      'spendActionPoints',
      'heal',
      'playSpellEyeCandy',
      'removeOverlay',
      'removeLight',
      'notifyRetired',
      'turnBased',
    ] as const) {
      const fn = options.backend[name]
      check(
        typeof fn === 'function' && !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn),
        'synchronous world backend method required',
      )
      Object.defineProperty(backend, name, { value: fn.bind(options.backend), enumerable: true })
    }
    const empty = options.backend.validateEmptyClock
    if (empty !== undefined) {
      check(
        typeof empty === 'function' && !types.isAsyncFunction(empty) && !types.isGeneratorFunction(empty),
        'synchronous empty-clock backend method required',
      )
      Object.defineProperty(backend, 'validateEmptyClock', { value: empty.bind(options.backend), enumerable: true })
    }
    this.#options = Object.freeze({ ...options, backend: Object.freeze(backend) })
    this.#live()
    this.#goals = new OriginalSpellGoalEngine(options.goals)
    this.#runtime = new OriginalSpell150Runtime(options.content)
    this.#timedRuntime = options.content.definition(189) ? new OriginalSpell189Runtime(options.content) : null
  }
  /** Fresh Source bootstrap only. The defining World export authenticates
   * the exact retained genuine pair plus its unexposed private grant, and
   * supplies the real owner tuple. Identity of public services alone cannot bind. */
  bindAnimationScheduler(world: AuthorityOriginalSpellWorld, grant: object): void {
    const o = this.#live()
    check(
      this.#sourceBackend &&
        !this.#sharedWorld &&
        this.#revision === 0 &&
        this.#pending.size === 0 &&
        this.#bindings.size === 0 &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'fresh unreserved genuine Source Casting required',
    )
    const owners = assertAuthorityOriginalCastingAnimationSchedulerBinding(world, this, grant)
    check(
      owners.manager === o.manager &&
        owners.map === o.map &&
        owners.player === o.player &&
        owners.scripts === o.scripts,
      'shared scheduler Source tuple changed',
    )
    this.#goals.bindSharedScheduler()
    this.#sharedWorld = world
    this.#sharedOwners = owners
    this.#sharedGrant = grant
  }
  #sharedReading(
    generation?: AuthorityOriginalSourceRestoreGeneration,
    phase: AuthorityOriginalSpellBackendRestorePhase = 'before',
    native?: AuthorityOriginalAttackNative,
  ): AuthorityOriginalCastingAnimationReading {
    const world = this.#sharedWorld,
      owners = this.#sharedOwners,
      grant = this.#sharedGrant
    check(world && owners && grant, 'shared Source owner is absent')
    return generation
      ? readAuthorityOriginalCastingAnimationRestore(world, this, generation, owners, phase, grant)
      : readAuthorityOriginalCastingAnimationSnapshot(world, this, grant, native)
  }
  #joinShared(
    reading: AuthorityOriginalCastingAnimationReading,
    rows: readonly SharedGoalJoin[],
  ): Map<number, OriginalAnimationCellView> {
    const image = reading.snapshot
    const cells = reading.cells.filter(cell => cell.lane === 'spell'),
      joined = new Map<number, OriginalAnimationCellView>()
    check(image.phase === 'idle' || image.phase === 'pumping', 'Casting image requires a committed common phase')
    check(
      image.inFlight === null || !cells.some(cell => cell.slot === image.inFlight!.slot),
      'finish the actual spell callback before its checkpoint',
    )
    check(cells.length === rows.length, 'common spell cell census differs')
    for (const row of rows) {
      const cell = cells.find(value => value.slot === row.slot)
      check(
        cell &&
          !joined.has(row.slot) &&
          cell.allocationSerial === row.serial &&
          cell.subject === reading.subject(row.parent),
        'common spell cell subject or allocation differs',
      )
      const events = [...image.main, ...image.pending].filter(
        event =>
          event.slot === cell.slot &&
          event.generation === cell.generation &&
          event.allocationSerial === cell.allocationSerial,
      )
      check(
        row.dueNative === null ? events.length === 0 : events.length === 1 && events[0]!.dueNative === row.dueNative,
        'common spell event deadline or inert membership differs',
      )
      joined.set(row.slot, cell)
    }
    return joined
  }
  #joinRows(goals: OriginalSpellGoalSnapshot): readonly SharedGoalJoin[] {
    return Object.freeze(
      goals.slots.map(row =>
        Object.freeze({
          slot: row.slot,
          serial: row.serial,
          dueNative: row.dueNative,
          parent: copyOriginalNotificationReference(row.objects[0]),
        }),
      ),
    )
  }
  #live(
    clockOnly = false,
    restore?: {
      generation: AuthorityOriginalSourceRestoreGeneration
      phase: AuthorityOriginalSpellBackendRestorePhase
    },
  ): AuthorityOriginalSpellCastingOptions {
    const o = this.#options
    check(o, 'world disposed')
    if (this.#blocked) throw this.#blocked
    assertOriginalItemSpellContent(o.content)
    assertOriginalSpellGoalContent(o.goals)
    assertOriginalSpellEyeCandyContent(o.eyeCandy)
    assertBindings.call(o.scripts, o.map, o.player)
    check(o.map.entityManager === (o.manager as unknown), 'world Manager changed')
    if (restore) {
      check(this.#sourceBackend, 'source restore requires the genuine source Backend')
      assertAuthorityOriginalItemSpellBackendRestore(this.#sourceBackend, restore.generation, restore.phase)
    } else if (clockOnly) {
      check(o.backend.validateEmptyClock, 'empty-clock capability expired')
      emptyClockResult(o.backend.validateEmptyClock())
    } else voidResult(o.backend.validate())
    return o
  }
  /** Read-only composition join; a same-world second Backend is distinct. */
  assertSourceBackend(expected: AuthorityOriginalItemSpellBackend): void {
    check(this.#sourceBackend === expected, 'casting belongs to another source Backend')
    this.#live()
  }
  /** Identity/policy proof without callback-bearing Backend reads. Prepared
   * motion can quarantine ordinary actor snapshots; that does not broaden this
   * controller's fixed49/1B creation and restore policy to Scenery fire goals. */
  assertSourceGoalPolicy(expected: AuthorityOriginalItemSpellBackend): void {
    const o = this.#options
    check(
      o && this.#sourceBackend && this.#sourceBackend === expected,
      'goal policy belongs to another source Backend or disposed casting owner',
    )
    if (this.#blocked) throw this.#blocked
    assertOriginalItemSpellContent(o.content)
    assertOriginalSpellEyeCandyContent(o.eyeCandy)
    selectedGoalProfile.call(this.#goals, o.goals)
  }
  /** Private lifetime/pair only, after callback-bearing Source validations.
   * No content, goal iteration, Backend callback or current-world read. */
  assertSourceBindingMetadata(backend: AuthorityOriginalItemSpellBackend, world: AuthorityOriginalSpellWorld): void {
    check(
      this.#options &&
        this.#sourceBackend === backend &&
        this.#sharedWorld === world &&
        this.#sharedOwners &&
        this.#sharedGrant &&
        !this.#blocked,
      'casting Source/common binding is disposed, blocked or foreign',
    )
  }
  /** Passive native goal queries must see the real spell payload as well as
   * other common lanes. This exposes scalar priority facts, never cleanup or
   * interruption. The retained run, five-reference frame and common generation
   * must agree before the original ROOT header is read. */
  readSourceGoalSlot(
    world: AuthorityOriginalSpellWorld,
    backend: AuthorityOriginalItemSpellBackend,
    cell: OriginalAnimationCellView,
    draft: ScriptTransactionDraft,
  ): Readonly<{ slot: OriginalActorGoalSlot; header: OriginalActorGoalHeader }> {
    const o = this.#options
    check(
      o &&
        this.#sharedWorld === world &&
        this.#sourceBackend === backend &&
        !this.#blocked &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'actual unreserved Source casting payload required',
    )
    this.#live()
    assertDraft.call(o.scripts.engine, draft)
    const work = this.#drafts.get(draft)
    let selected: OriginalAnimationDispatch | null = null,
      executing: OriginalSpellGoalFrame | null = null
    if (this.#pending.size) {
      check(
        this.#pending.size === 1 &&
          work &&
          this.#pending.has(work) &&
          work.phase === 'preparing' &&
          !work.clockOnly &&
          work.shared &&
          work.before === this.#bindings &&
          work.revision === this.#revision,
        'actual same-draft executing Source spell required',
      )
      selected = work.shared.selected()
      check(selected?.lane === 'spell', 'actual selected Source spell event required')
      const current = [...this.#bindings].find(([, bound]) => bound.common?.key === selected!.key)
      check(current && work.after.get(current[0]) === current[1], 'selected Source spell lost its retained binding')
      executing = executingGoal.call(this.#goals, current[1].key)
      check(executing.spellRunId === current[0], 'executing Source frame belongs to another run')
    }
    const entry = [...this.#bindings].find(([, bound]) => bound.common?.key === cell.key)
    check(
      entry && cell.lane === 'spell' && cell.subject === o.player.sourcePath,
      'actual Source spell common member required',
    )
    const [id, bound] = entry
    if (this.#pending.size)
      check(work!.after.get(id) === bound, 'queried Source spell is no longer retained by this draft')
    // Only the selected cell is executing. Other retained cells still own
    // their committed frames; their native headers must remain in the census.
    const common = bound.common!,
      frame = selected?.key === cell.key ? executing! : committedGoal.call(this.#goals, bound.key),
      run = readCommittedRun.call(o.runs, bound.token)
    check(
      common.slot === cell.slot &&
        common.generation === cell.generation &&
        common.allocationSerial === cell.allocationSerial &&
        common.subject === cell.subject &&
        bound.key.slot === cell.slot &&
        frame.spellRunId === id &&
        run.record.id === id &&
        sameCapturedSubject(frame.objects[0], run.record.parent),
      'Source spell payload/common/run tuple differs',
    )
    const actor = handleFor.call(o.references, o.player)
    check(
      actor &&
        sameHandle(actor, frame.objects[0].currentHandle) &&
        resolve.call(o.references, actor)?.entity === o.player,
      'actual spell parent Reference required',
    )
    const h = o.goals.goal(frame.goal)!.header
    return Object.freeze({
      slot: Object.freeze({
        slot: cell.slot,
        idSlot: cell.slot,
        flags: frame.flags,
        goalDepth: 0,
        actor: Object.freeze({ ...actor }),
        rootGoal: frame.goal,
        currentGoal: frame.goal,
      }),
      header: Object.freeze({
        goal: frame.goal,
        priority: h[1]!,
        header8: h[2]!,
        aliases: Object.freeze([h[5]!, h[6]!, h[7]!] as const),
      }),
    })
  }
  /** Synchronous436F30 inside a genuine common spell callback. No grant or
   * callback escapes this operation; ordinary candidate rollback owns the bit. */
  notifySourceInventoryChanged(
    world: AuthorityOriginalSpellWorld,
    backend: AuthorityOriginalItemSpellBackend,
    grant: AuthorityOriginalInventorySpeedGrant,
    actor: AuthorityEntity,
    cell: OriginalAnimationCellView,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#options
    check(o && actor === o.player, 'actual Source spell parent required')
    assertInventoryGrant(grant, world, actor, draft)
    const reading = sourceGoalSlot.call(this, world, backend, cell, draft)
    check(reading.header.header8 === 0 && reading.slot.flags & 1, 'actual eligible Source spell root required')
    const work = this.#drafts.get(draft),
      bound = [...this.#bindings.values()].find(row => row.common?.key === cell.key)
    check(
      work && this.#pending.has(work) && work.shared?.selected()?.key === cell.key && bound,
      'actual executing spell binding required',
    )
    // Bindings are indexed by run ID, not physical animation slot.
    check(
      [...work.after.values()].some(row => row === bound),
      'executing spell binding changed',
    )
    goalInventoryChanged.call(this.#goals, bound.key)
    assertInventoryGrant(grant, world, actor, draft)
  }
  /** Genuine Source run-bank absence, independent of rendering/FX words. */
  assertDialogueSpellAbsent(
    backend: AuthorityOriginalItemSpellBackend,
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    definition: 58,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#options
    check(
      o &&
        this.#sourceBackend === backend &&
        !this.#blocked &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'actual unreserved Source casting owner required',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'references'] as const)
      check(o[key] === expected[key], 'dialogue spell query belongs to another Source tuple')
    AuthorityOriginalSpellRuns.prototype.assertSourceDialogueSpellAbsent.call(o.runs, expected, definition, draft)
  }
  /** Actual cells plus the private genuine owner of all start/restore parents. */
  assertSourceUnconsciousSpellsExcluded(
    backend: AuthorityOriginalItemSpellBackend,
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#options
    check(
      o &&
        this.#sourceBackend === backend &&
        !this.#blocked &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'actual unreserved Source casting owner required',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'references'] as const)
      check(o[key] === expected[key], 'unconscious spell query belongs to another Source tuple')
    AuthorityOriginalSpellRuns.prototype.assertSourceUnconsciousCleanupExcluded.call(o.runs, expected, actor, draft)
  }
  assertSourceActorGoalsExcluded(
    backend: AuthorityOriginalItemSpellBackend,
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
  ): void {
    const o = this.#options
    check(o && this.#sourceBackend === backend, 'actor goal policy requires the retained genuine Source Backend')
    if (this.#blocked) throw this.#blocked
    check(
      !this.#restore && !this.#restoreWork && !this.#restoreTransitioning,
      'casting actor policy is reserved by restore',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'references'] as const)
      check(o[key] === expected[key], 'casting actor policy belongs to another Source tuple')
    assertAuthoritySourceSpellGoalParentExcluded(o.runs, expected, actor)
    selectedGoalProfile.call(this.#goals, o.goals)
    const parent = handleFor.call(o.references, o.player),
      excluded = handleFor.call(o.references, actor)
    check(
      parent &&
        excluded &&
        resolve.call(o.references, parent)?.entity === o.player &&
        resolve.call(o.references, excluded)?.entity === actor,
      'actual actor reference allocation required',
    )
    actorSubjectExcluded.call(this.#goals, o.goals, parent, excluded)
    check(this.#options === o && this.#sourceBackend === backend, 'casting actor writer changed during proof')
  }
  assertSourceActorDeathCleanupExcluded(
    backend: AuthorityOriginalItemSpellBackend,
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#options
    check(
      o &&
        this.#sourceBackend === backend &&
        !this.#blocked &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'actual unreserved Source death spell owner required',
    )
    const tuple = record(expected, ['manager', 'map', 'player', 'scripts', 'references', 'resources'])
    for (const key of ['manager', 'map', 'player', 'scripts', 'references'] as const)
      check(o[key] === tuple[key], 'death spell census belongs to another Source tuple')
    check(
      [...this.#pending].every(work => work.clockOnly && work.draft.deref() === draft && work.phase === 'preparing'),
      'actual casting operation requires its cancellation writer',
    )
    assertAuthoritySourceSpellActorParticipationExcluded(o.runs, expected, actor, draft)
    const handle = handleFor.call(o.references, actor)
    check(
      handle && resolve.call(o.references, handle)?.entity === actor,
      'actual death spell actor allocation required',
    )
    actorAbsent.call(this.#goals, o.goals, handle)
  }
  #guardActor(work: Work, actor: AuthorityEntity): void {
    check(!work.clockOnly, 'empty clock cannot journal actor reads')
    const o = this.#live(),
      handle = handleFor.call(o.references, actor),
      lease = captureAllocation.call(o.manager, actor as unknown as Entity)
    check(handle && lease.isCurrent(), 'current actor allocation required')
    const row = resolve.call(o.references, handle)
    check(row?.entity === actor, 'actor reference allocation changed')
    check(work.guards.length < 100000, 'casting actor read journal exhausted')
    work.guards.push({ actor: new WeakRef(actor), lease, handle, key: row.key, incarnation: row.incarnation })
  }
  #actor(work: Work, reference: OriginalNotificationReference): AuthorityEntity {
    const o = this.#live()
    check(!isNull(reference), 'nonnull selected actor required')
    const row = resolve.call(o.references, reference.currentHandle)
    check(row, 'metadata-only, stale or inactive actor cannot execute')
    this.#guardActor(work, row.entity)
    return row.entity
  }
  #review(work: Work): void {
    const o = this.#live(work.clockOnly)
    check(
      this.#pending.has(work) && work.revision === this.#revision && this.#bindings === work.before,
      'prepared casting revision expired',
    )
    this.#emptyWork(work)
    for (const pin of work.guards) {
      const actor = pin.actor.deref(),
        row = resolve.call(o.references, pin.handle)
      check(
        actor &&
          pin.lease.isCurrent() &&
          row?.entity === actor &&
          row.key === pin.key &&
          row.incarnation === pin.incarnation,
        'casting actor allocation expired',
      )
    }
  }
  #emptyWork(work: Work): void {
    if (work.clockOnly)
      check(
        work.before.size === 0 && work.after.size === 0 && work.guards.length === 0,
        'empty clock acquired actor work',
      )
  }
  #work(draft: ScriptTransactionDraft, clockOnly = false): Work {
    const o = this.#live(clockOnly)
    assertDraft.call(o.scripts.engine, draft)
    check(
      this.#restore === null && !this.#drafts.has(draft) && this.#pending.size === 0,
      'one casting start batch or pump per genuine draft',
    )
    const shared = this.#sharedWorld
      ? readAuthorityOriginalCastingAnimationSchedulerWork(this.#sharedWorld, this, draft, this.#sharedGrant!)
      : null
    const work: Work = {
      draft: new WeakRef(draft),
      before: this.#bindings,
      after: new Map(this.#bindings),
      revision: this.#revision,
      guards: [],
      clockOnly,
      shared,
      phase: 'preparing',
    }
    this.#emptyWork(work)
    this.#drafts.set(draft, work)
    this.#pending.add(work)
    const owner = new WeakRef(this),
      abandon = () => {
        const live = owner.deref()
        if (live && work.phase === 'preparing') live.#release(work, 'discarded')
      }
    draft.enlist({
      apply() {
        check(work.phase !== 'preparing', 'casting preparation was not sealed')
      },
      rollback: abandon,
      discard: abandon,
    })
    return work
  }
  #release(work: Work, phase: Work['phase']): void {
    check(work.phase !== 'failed', 'failed casting rollback retains its barrier')
    work.phase = phase
    work.guards.length = 0
    this.#pending.delete(work)
  }
  #enlist(work: Work, receipt: PreparedOriginalSpellGoals<unknown>, draft: ScriptTransactionDraft): void {
    work.receipt = receipt
    work.phase = 'sealed'
    const owner = new WeakRef(this)
    const call = (step: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const live = owner.deref()
      if (!live) {
        if (step === 'discard') return
        fail('casting owner expired')
      }
      live.#step(work, step)
    }
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  #step(
    work: Work,
    action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    if (action === 'discard' && (!this.#options || work.phase === 'discarded')) return
    const receipt = work.receipt
    check(receipt, 'casting receipt missing')
    if (action === 'discard') {
      check(work.phase !== 'applied', 'roll back casting before discard')
      receipt.discard()
      this.#release(work, 'discarded')
      return
    }
    this.#live(work.clockOnly)
    this.#emptyWork(work)
    if (action === 'preflightApply' || action === 'apply') {
      check(work.phase === 'sealed', 'casting candidate is not prepared')
      this.#review(work)
      receipt.preflightApply()
      if (action === 'apply') {
        receipt.apply()
        this.#bindings = work.after
        work.phase = 'applied'
      }
      return
    }
    if (action === 'rollback' && work.phase === 'sealed') {
      receipt.rollback()
      this.#release(work, 'undone')
      return
    }
    check(
      work.phase === 'applied' && this.#bindings === work.after && work.revision === this.#revision,
      'casting undo or publish expired',
    )
    if (action === 'publish') {
      receipt.publish()
      this.#revision++
      this.#release(work, 'published')
      return
    }
    try {
      receipt.preflightRollback()
    } catch (error) {
      work.phase = 'failed'
      this.#blocked = error
      throw error
    }
    if (action === 'rollback') {
      try {
        receipt.rollback()
      } catch (error) {
        work.phase = 'failed'
        this.#blocked = error
        throw error
      }
      this.#bindings = work.before
      this.#revision++
      this.#release(work, 'undone')
    }
  }
  #input(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): OriginalSpell150Run<AuthorityEntity> {
    const o = this.#live(),
      row = readRun.call(o.runs, token, draft),
      f = row.fields
    check(isNull(f.attacker), 'selected auxiliary attacker must remainNULL')
    return Object.freeze({
      token,
      definitionId: f.definitionId,
      sourceType: f.sourceType,
      source: row.source,
      parent: row.parent,
      target: row.target,
      attacker: null,
      itemTriggerMask: f.itemTriggerMask,
      runId: row.slot,
      action: f.action,
      flags: f.flags,
    })
  }
  #facts(draft: ScriptTransactionDraft): AuthorityOriginalSpellCastingFacts {
    const source = this.#live().backend.facts(draft),
      result: Record<string, unknown> = Object.create(null)
    check(source && typeof source === 'object' && !types.isProxy(source), 'synchronous current-facts provider required')
    for (const key of [
      'objectType',
      'objectFlags',
      'objectLocation',
      'spellFlags',
      'critterFlags',
      'critterFlags2',
      'hitPointDamage',
      'isSleeping',
      'isDead',
    ] as const) {
      const fn = source[key]
      check(
        typeof fn === 'function' && !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn),
        'synchronous current-facts method required',
      )
      result[key] = fn.bind(source)
    }
    return Object.freeze(result) as unknown as AuthorityOriginalSpellCastingFacts
  }
  #timedHost(
    expected: OriginalSpell150Run<AuthorityEntity>,
    draft: ScriptTransactionDraft,
    claim?: AuthorityOriginalSpellTimerDispatch,
    work?: Work,
  ): OriginalSpell189Host<AuthorityEntity> {
    const o = this.#live(),
      facts = this.#facts(draft),
      token = expected.token as AuthorityOriginalSpellRun
    return {
      ...facts,
      validate: (input, phase) => {
        this.#live()
        assertDraft.call(o.scripts.engine, draft)
        check(
          input.token === expected.token &&
            Object.keys(expected).every(key => Reflect.get(input, key) === Reflect.get(expected, key)),
          'timed runtime token or fields changed',
        )
        if (work)
          for (const actor of [input.source, input.parent, input.target, input.attacker])
            if (actor) this.#guardActor(work, actor)
        if (claim) {
          check(phase === (expected.action === 2 ? 'end' : 'interrupted'), 'selected timer callback phase required')
          const current = timerRead.call(o.runs, claim, draft)
          check(
            current.slot === expected.runId && current.fields.action === expected.action,
            'actual selected timer action required',
          )
        } else {
          check(
            phase === 'begin' || (work && phase === 'target'),
            'retained timed Begin or genuine Goal target required',
          )
          readRun.call(o.runs, token, draft)
        }
      },
      initialTurnAllows: input => o.backend.initialTurnAllows(input, draft),
      initialRangeAllows: (input, range) => o.backend.initialRangeAllows(input, range, draft),
      initialRayAllows: input => o.backend.initialRayAllows(input, draft),
      bypassesInitialTargetPredicate: actor => o.backend.bypassesInitialTargetPredicate(actor, draft),
      startProcessing: (_run, action) => {
        if (claim) {
          check((action === 2 || action === 4) && action === expected.action, 'timer callback action changed')
          timerProcess.call(o.runs, claim, action, draft)
        } else {
          check(action === 0, 'Begin action changed')
          stageBegin.call(o.runs, token, draft)
        }
      },
      findNoStack: (_run, subject) => timedNoStack.call(o.runs, token, 189, subject, draft),
      addEffect: (_run, target, effect, cause) => {
        check(this.#sourceBackend, 'actual Source component backend required')
        this.#timedPorts!.invigoratorEffect.call(this.#sourceBackend, token, target, effect, cause, draft)
      },
      removeEffect: (_run, target, effect) => {
        check(this.#sourceBackend, 'actual Source component backend required')
        this.#timedPorts!.invigoratorEffect.call(this.#sourceBackend, token, target, effect, null, draft)
      },
      heal: (_run, target, amount, parent, flags, damageType) => {
        check(this.#sourceBackend, 'actual Source component backend required')
        this.#timedPorts!.invigoratorHeal.call(
          this.#sourceBackend,
          token,
          target,
          amount,
          parent,
          flags,
          damageType,
          draft,
        )
      },
      playSpellEyeCandy: (_run, target, spell, component, flags) => {
        check(this.#sourceBackend, 'actual Source component backend required')
        this.#timedPorts!.invigoratorEyeCandy.call(this.#sourceBackend, token, target, spell, component, flags, draft)
      },
      scheduleDuration: () => {
        check(!claim, 'timer callback cannot schedule Begin duration')
        check(timedDuration.call(o.runs, token, draft), 'duplicate duration requires native retirement')
      },
      deferRejectedBegin: () => {
        check(!claim, 'timer callback cannot reject Begin')
        timedReject.call(o.runs, token, draft)
      },
      retire: (_run, action) => {
        check(claim && action === 2 && expected.parent && expected.target, 'actual timer callback retirement required')
        timerFinish.call(o.runs, claim, draft)
        o.backend.notifyRetired(expected.parent, expected.target, expected.runId, draft)
      },
    }
  }
  /** Retained-run composition only; this grants no admission/Goal or AP bypass
   * to clients. Source effects/heals and explicit FX content join their actual
   * owners. NoStack rejection queues only its interruption. */
  beginRetainedTimedRun(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): OriginalSpell189BeginResult {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      check(
        this.#sourceBackend && this.#sharedWorld && this.#timedRuntime,
        'actual shared Source timed runtime required',
      )
      const input = this.#input(token, draft)
      check(input.definitionId === 189, 'retained189 required')
      return this.#timedRuntime.begin(input, this.#timedHost(input, draft))
    })
  }
  /** Private owner identity only, before the Server reads run/actor suppliers.
   * A separately genuine run bank sharing public World roles is insufficient. */
  assertTimedComponentRunOwner(
    backend: AuthorityOriginalItemSpellBackend,
    world: AuthorityOriginalSpellWorld,
    runs: AuthorityOriginalSpellRuns,
  ): void {
    check(
      this.#options &&
        this.#sourceBackend === backend &&
        this.#sharedWorld === world &&
        this.#options.runs === runs &&
        this.#timedRuntime &&
        !this.#blocked &&
        !this.#restore &&
        !this.#restoreWork &&
        !this.#restoreTransitioning,
      'actual paired timed component run owner required',
    )
  }
  dispatchTimedEvent(event: Readonly<ScriptSpellEvent>, draft: ScriptTransactionDraft): void {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    readScriptHostEventDispatch(o.scripts.engine, draft, event)
    draft.guard(() => {
      check(
        this.#sourceBackend && this.#sharedWorld && this.#timedRuntime && (event.mode === 1 || event.mode === 2),
        'actual Source timed callback required',
      )
      const claim = timerBegin.call(o.runs, event, draft),
        row = timerRead.call(o.runs, claim, draft),
        f = row.fields
      check(
        f.definitionId === 189 &&
          (event.mode === 1 ? f.action === 2 && f.flags === 0x15 : f.action === 4 && f.flags === 5),
        'actual selected189 timed action required',
      )
      const input = this.#input(row.token, draft),
        host = this.#timedHost(input, draft, claim)
      if (event.mode === 1) this.#timedRuntime.end(input, host)
      else this.#timedRuntime.finishRejectedBegin(input, host)
    })
  }
  #runtimeHost(
    work: Work,
    expected: OriginalSpell150Invocation<AuthorityEntity>,
    draft: ScriptTransactionDraft,
  ): OriginalSpell150Host<AuthorityEntity> {
    const o = this.#live(),
      b = o.backend,
      facts = this.#facts(draft)
    return {
      ...facts,
      validate: input => {
        this.#live()
        assertDraft.call(o.scripts.engine, draft)
        check(
          input.token === expected.token &&
            Object.keys(expected).every(key => Reflect.get(input, key) === Reflect.get(expected, key)),
          'runtime token or captured fields changed',
        )
        for (const actor of [input.source, input.parent, input.target, input.attacker])
          if (actor) this.#guardActor(work, actor)
      },
      initialTurnAllows: input => b.initialTurnAllows(input, draft),
      initialRangeAllows: (input, range) => b.initialRangeAllows(input, range, draft),
      initialRayAllows: input => b.initialRayAllows(input, draft),
      bypassesInitialTargetPredicate: actor => b.bypassesInitialTargetPredicate(actor, draft),
      beginProcessing: run => stageBegin.call(o.runs, run.token as AuthorityOriginalSpellRun, draft),
      heal: (_run, target, amount, contextActor) => b.heal(target, amount, contextActor, draft),
      playSpellEyeCandy: (_run, target, spell, component) => b.playSpellEyeCandy(target, spell, component, draft),
      completeRun: run => {
        check(run.parent && run.target, 'selected retained parent/target required')
        stageEnd.call(o.runs, run.token as AuthorityOriginalSpellRun, draft)
        retire.call(o.runs, run.token as AuthorityOriginalSpellRun, draft)
        return b.notifyRetired(run.parent, run.target, run.runId, draft)
      },
    }
  }
  #host(work: Work, draft: ScriptTransactionDraft): OriginalSpellGoalHost {
    const o = this.#live(),
      b = o.backend,
      facts = this.#facts(draft)
    const token = (id: number) => {
      const bound = work.after.get(id)
      check(bound, 'goal run has no genuine binding')
      return bound.token
    }
    const input = (id: number) => this.#input(token(id), draft)
    const timed = (run: OriginalSpell150Run<AuthorityEntity>) => {
      check(
        run.definitionId === 189 && this.#timedRuntime && this.#sourceBackend && this.#sharedWorld,
        'actual Source189 casting runtime required',
      )
      return this.#timedRuntime
    }
    const castingProfile = (id: number) => o.eyeCandy.castingProfile(input(id).definitionId)
    return {
      validate: () => {
        this.#live()
        assertDraft.call(o.scripts.engine, draft)
      },
      recover: frame => {
        const result: OriginalNotificationReference[] = []
        for (const ref of frame.objects) {
          if (!isNull(ref))
            check(
              validHandle.call(o.references, ref.currentHandle),
              'saved-lookup43F80 recovery unsupported for stale goal handle',
            )
          result.push(copyOriginalNotificationReference(ref))
        }
        return { valid: true, objects: Object.freeze(result) as unknown as OriginalSpellGoalObjects }
      },
      isProne: self => b.isProne(this.#actor(work, self), draft),
      isConcealed: self => b.isConcealed(this.#actor(work, self), draft),
      spendActionPoints: (self, amount) => b.spendActionPoints(this.#actor(work, self), amount, draft),
      chargeSpellRun: id => {
        const run = input(id)
        check(run.source === null && run.sourceType === -1, 'selected450940 requires consumedNULL source')
        return true
      },
      targetUsable: (self, target) => {
        this.#actor(work, self)
        if (isNull(target)) return true
        const actor = this.#actor(work, target)
        if (nativeWord(facts.objectFlags(actor)) & 3) return false
        const loc = facts.objectLocation(actor)
        check(loc && Number.isInteger(loc.low) && Number.isInteger(loc.high), 'target LOCATION read failed')
        return true
      },
      validateSpellTarget: id => {
        const run = input(id)
        return run.definitionId === 189
          ? timed(run).validateTarget(run, this.#timedHost(run, draft, undefined, work))
          : this.#runtime.validateTarget(run, this.#runtimeHost(work, run, draft))
      },
      primaryCastingEffects: id => castingProfile(id).primary,
      projectileArt: id => castingProfile(id).projectileArt,
      secondaryCastingEffects: id => {
        check(castingProfile(id).secondary === 'empty', 'nonempty secondary casting is unsupported')
      },
      beginSpell: id => {
        const run = input(id)
        if (run.definitionId === 189) timed(run).begin(run, this.#timedHost(run, draft, undefined, work))
        else this.#runtime.begin(run, this.#runtimeHost(work, run, draft))
      },
      removeOverlay: (self, kind, index) => b.removeOverlay(this.#actor(work, self), kind, index, draft),
      removeLight: (self, index) => b.removeLight(this.#actor(work, self), index, draft),
      cancelSpellRun: id => {
        const run = input(id)
        check(run.parent && run.target, 'selected cancellation parent/target required')
        stageEnd.call(o.runs, token(id), draft)
        retire.call(o.runs, token(id), draft)
        return b.notifyRetired(run.parent, run.target, id, draft)
      },
      resetActorAnimation: () => fail('selected200000 suppression was lost; ordinary animation reset unsupported'),
      afterGoalTermination: self => {
        const actor = this.#actor(work, self),
          type = nativeType(facts.objectType(actor))
        if (type !== 15 && type !== 16) return
        const turnBased = b.turnBased()
        check(typeof turnBased === 'boolean' && !turnBased, 'selected real-time termination policy required')
        const combatType = nativeType(facts.objectType(actor)),
          combat = (combatType === 15 || combatType === 16) && !!(nativeWord(facts.critterFlags(actor)) & 0x40000)
        // Exact4B4320/4B3D50 real-time false gate. Actual435BD0 does NOT
        // skipPC by type; reached fidget2 requires its real goal backend.
        if (!combat && !(nativeWord(facts.critterFlags2(actor)) & 2)) return
        fail('reached actual435BD0 fidget goal2 requires an animation backend')
      },
    }
  }
  stageItemUsed(
    item: ItemEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): Readonly<{ admitted: number; started: number; refused: number }> {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      const work = this.#work(draft),
        starts: OriginalSpellGoalStart[] = [],
        tokens: AuthorityOriginalSpellRun[] = []
      let admitted = 0,
        refused = 0
      for (const invocation of captureUi.call(o.runs, item, target, draft)) {
        const row = readInvocation.call(o.runs, invocation, draft),
          input: OriginalSpell150Invocation<AuthorityEntity> = Object.freeze({
            token: invocation,
            definitionId: row.definition.id,
            sourceType: 9,
            source: row.source,
            parent: row.parent,
            target: row.target,
            attacker: null,
            itemTriggerMask: 0x1000,
          })
        const host = this.#runtimeHost(work, input, draft)
        let accepted: boolean
        if (input.definitionId === 189) {
          check(
            this.#timedRuntime && this.#sourceBackend && this.#sharedWorld,
            'actual Source189 item admission required',
          )
          o.eyeCandy.castingProfile(189)
          accepted = this.#timedRuntime.admit(input, host)
        } else accepted = this.#runtime.admit(input, host)
        if (!accepted) {
          refused++
          continue
        }
        admitted++
        const run = allocate.call(o.runs, invocation, draft)
        if (!run) {
          refused++
          continue
        }
        const start = captureGoal.call(o.runs, run, draft)
        check(!work.after.has(start.spellRunId), 'native runId reuse conflicts with an older goal generation')
        starts.push(start)
        tokens.push(run)
      }
      const common = work.shared,
        cells = common ? starts.map(row => common.allocate(row.spellRunId, row.objects[0])) : null,
        clock = common ? { clockNative: common.clock.clockNative, pumpRemainder: common.clock.pumpRemainder } : null,
        prepared = common
          ? this.#goals.prepareSharedStartBatch(
              starts,
              cells!.map(cell => (cell ? { slot: cell.slot, allocationSerial: cell.allocationSerial } : null)),
              clock!,
              this.#host(work, draft),
            )
          : this.#goals.prepareStartBatch(starts, this.#host(work, draft))
      let started = 0
      prepared.result.forEach((key, i) => {
        const run = tokens[i]!,
          id = starts[i]!.spellRunId
        if (key) {
          const cell = cells?.[i]
          if (common) {
            check(cell && cell.lane === 'spell' && cell.slot === key.slot, 'common accepted spell allocation differs')
            common.schedule(cell.key, clock!.clockNative + 5)
          }
          work.after.set(id, { token: run, key, ...(cell ? { common: cell, dueNative: clock!.clockNative + 5 } : {}) })
          started++
        } else {
          check(!cells?.[i], 'common accepted allocation lost its goal')
          retire.call(o.runs, run, draft)
          refused++
        }
      })
      this.#enlist(work, prepared, draft)
      return Object.freeze({ admitted, started, refused })
    })
  }
  advance(elapsedMs: number, paused: boolean, draft: ScriptTransactionDraft): OriginalSpellGoalResult {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    check(!this.#sharedWorld, 'shared World alone accepts animation time and selects events')
    return draft.guard(() => {
      const clockOnly = this.#bindings.size === 0 && o.backend.validateEmptyClock !== undefined
      const work = this.#work(draft, clockOnly),
        prepared = clockOnly
          ? this.#goals.prepareEmptyPump(elapsedMs, paused)
          : this.#goals.preparePump(elapsedMs, paused, this.#host(work, draft))
      for (const key of prepared.result.completed)
        for (const [id, bound] of work.after) {
          if (bound.key.epoch === key.epoch && bound.key.slot === key.slot && bound.key.generation === key.generation)
            work.after.delete(id)
        }
      this.#enlist(work, prepared, draft)
      return prepared.result
    })
  }
  /** Called only after the genuine common dispatcher has taken its MAIN head.
   * No clock advancement, second selection or local pump is possible here. */
  stepSharedEvent(draft: ScriptTransactionDraft): OriginalSpellGoalResult {
    const o = this.#live()
    assertDraft.call(o.scripts.engine, draft)
    check(this.#sharedWorld, 'shared scheduler is not bound')
    return draft.guard(() => {
      const work = this.#work(draft),
        common = work.shared
      check(common, 'genuine shared spell work required')
      const selected = common.selected()
      check(selected && selected.lane === 'spell', 'actual in-flight spell event required')
      const entry = [...work.after].find(([, bound]) => bound.common?.key === selected.key)
      check(entry, 'selected common spell has no private goal/run binding')
      const [id, bound] = entry,
        cell = common.cell(selected.key),
        before = bound.common!
      check(
        cell.key === before.key &&
          cell.slot === before.slot &&
          cell.generation === before.generation &&
          cell.allocationSerial === before.allocationSerial &&
          cell.subject === before.subject &&
          cell.lane === 'spell' &&
          bound.key.slot === cell.slot &&
          bound.dueNative === selected.dueNative,
        'selected common spell allocation or deadline changed',
      )
      const prepared = this.#goals.prepareSharedEvent(
        bound.key,
        { clockNative: common.clock.clockNative, pumpRemainder: common.clock.pumpRemainder },
        this.#host(work, draft),
      )
      check(
        prepared.result.completed.length <= 1 &&
          prepared.result.completed.every(
            key =>
              key.epoch === bound.key.epoch && key.slot === bound.key.slot && key.generation === bound.key.generation,
          ),
        'selected spell completed a different private goal',
      )
      common.finishEvent(cell.key)
      if (prepared.result.completed.length) {
        common.cancelEvents(cell.key)
        common.release(cell.key)
        work.after.delete(id)
      } else work.after.set(id, { ...bound, dueNative: null }) //44DD80 consumed its event; retain the inert allocation.
      this.#enlist(work, prepared, draft)
      return prepared.result
    })
  }
  hasPending(): boolean {
    this.#live()
    return this.#bindings.size !== 0
  }
  /** Shared committed clock2 observation. Unrelated spell cells may coexist;
   * draft/restore reservations still exclude reads of a provisional timeline.
   * Actor admission remains a separate genuine Source subject/owner proof. */
  readAnimationClock(): OriginalSpellGoalClock {
    this.#live()
    check(
      this.#pending.size === 0 && this.#restore === null && this.#restoreWork === null && !this.#restoreTransitioning,
      'actor animation clock requires quiescent Casting',
    )
    return this.#sharedWorld
      ? readAuthorityOriginalCastingAnimationClock(this.#sharedWorld, this, this.#sharedGrant!)
      : readOriginalSpellGoalAnimationClock(this.#goals)
  }
  /** Empty Casting-cell clock view, never inferred from Script/game time.
   * Standalone uses its Goal clock; bound mode uses the genuine common World
   * epoch/clock. This is not permission to pump unrelated shared lanes. */
  readEmptyAnimationClock(): OriginalSpellGoalEmptyClock {
    this.#live()
    check(
      this.#pending.size === 0 && this.#restore === null && !this.#restoreTransitioning && this.#bindings.size === 0,
      'NPC animation pump requires quiescent empty Casting',
    )
    return this.#sharedWorld
      ? readAuthorityOriginalCastingAnimationClock(this.#sharedWorld, this, this.#sharedGrant!)
      : readOriginalSpellGoalEmptyClock(this.#goals)
  }
  /** Live capture first; later passive assertions accept ONLY the exact
   * genuine same-epoch Source registration and cannot advance/read actors. */
  captureEmptyRegistrationClock(): AuthorityOriginalEmptyRegistrationClock {
    const token = Object.freeze({}) as AuthorityOriginalEmptyRegistrationClock
    if (this.#sharedWorld) {
      this.#live()
      check(
        !this.#pending.size && !this.#restore && !this.#restoreTransitioning && !this.#bindings.size,
        'empty Casting registration prefix required',
      )
      emptyRegistrationClocks.set(token, {
        owner: new WeakRef(this),
        clock: null,
        world: new WeakRef(this.#sharedWorld),
        proof: captureAuthorityOriginalCastingAnimationRegistration(this.#sharedWorld, this, this.#sharedGrant!),
      })
    } else
      emptyRegistrationClocks.set(token, {
        owner: new WeakRef(this),
        clock: emptyAnimationClock.call(this),
        world: null,
        proof: null,
      })
    return token
  }
  assertEmptyRegistrationClock(
    token: AuthorityOriginalEmptyRegistrationClock,
    generation: AuthorityOriginalSourceRestoreGeneration,
    expected: AuthorityOriginalSourceRestoreOwners,
    phase: AuthorityOriginalSourceRestorePhase,
  ): void {
    const proof = emptyRegistrationClocks.get(token),
      o = this.#options
    check(
      proof?.owner.deref() === this &&
        o &&
        this.#sourceBackend &&
        !this.#blocked &&
        !this.#pending.size &&
        !this.#restore &&
        !this.#restoreTransitioning &&
        !this.#bindings.size,
      'actual retained empty Casting registration prefix required',
    )
    if (this.#sharedWorld) {
      check(
        proof.world?.deref() === this.#sharedWorld && proof.proof && this.#sharedOwners,
        'foreign shared registration proof',
      )
      assertAuthorityOriginalCastingAnimationRegistration(
        this.#sharedWorld,
        this,
        proof.proof,
        generation,
        expected,
        phase,
        this.#sharedGrant!,
      )
      return
    }
    check(proof.world === null && proof.proof === null && proof.clock, 'standalone registration proof required')
    const reading = readAuthorityOriginalSourceRestore(generation, expected, phase)
    check(
      reading.mode === 'registration' &&
        reading.manager === o.manager &&
        reading.map === o.map &&
        reading.player === o.player &&
        reading.scripts === o.scripts &&
        reading.references === o.references &&
        reading.beforeResourceEpoch === reading.resourceEpoch,
      'Casting prefix requires its same-world same-epoch registration',
    )
    const actual = readOriginalSpellGoalEmptyClock(this.#goals),
      before = proof.clock
    check(
      actual.epoch === before.epoch &&
        actual.clockNative === before.clockNative &&
        actual.pumpRemainder === before.pumpRemainder,
      'actual retained Casting clock changed during registration',
    )
  }
  snapshot(): AuthorityOriginalSpellCastingSnapshot {
    return this.#snapshot()
  }
  /** Capture this owner's spell cells alongside the actual paired Native.
   * The defining World reader authenticates the tuple before reading cells. */
  snapshotNative(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
  ): AuthorityOriginalSpellCastingSnapshot {
    check(
      this.#sharedWorld === world && this.#sharedGrant && native,
      'native Casting snapshot requires its actual shared World',
    )
    readAuthorityOriginalCastingAnimationSnapshot(world, this, this.#sharedGrant, native)
    return this.#snapshot(native)
  }
  #snapshot(native?: AuthorityOriginalAttackNative): AuthorityOriginalSpellCastingSnapshot {
    const o = this.#live()
    check(this.#pending.size === 0 && this.#restore === null, 'cannot save a prepared casting transaction')
    const common = this.#sharedWorld ? this.#sharedReading(undefined, 'before', native) : null,
      goals = common
        ? this.#goals.snapshotShared({
            clockNative: common.snapshot.clockNative,
            pumpRemainder: common.snapshot.pumpRemainder,
          })
        : this.#goals.snapshot(),
      cells = common ? this.#joinShared(common, this.#joinRows(goals)) : null,
      bindings = [...this.#bindings].map(([runSlot, binding]) => {
        const run = readCommittedRun.call(o.runs, binding.token),
          frame = this.#goals.read(binding.key)
        check(run.record.id === runSlot && frame.spellRunId === runSlot, 'current goal/run generation binding changed')
        if (cells) {
          const cell = cells.get(binding.key.slot),
            payload = goals.slots.find(row => row.slot === binding.key.slot)
          check(
            cell &&
              binding.common &&
              cell.key === binding.common.key &&
              cell.generation === binding.common.generation &&
              cell.allocationSerial === binding.common.allocationSerial &&
              payload &&
              payload.dueNative === binding.dueNative,
            'current common spell binding changed',
          )
        }
        return Object.freeze({ goalSlot: binding.key.slot, runSlot })
      })
    check(goals.slots.length === bindings.length, 'run/goal binding census changed')
    return Object.freeze({
      version: 1,
      profile: 'authority-original-item-spell-casting-v1',
      contentIdentity: o.content.identity,
      eyeCandyIdentity: o.eyeCandy.identity,
      goals,
      bindings: Object.freeze(bindings),
    })
  }
  /** Must apply AFTER the genuine run restore participant, so its private
   * reader observes installed refs/resources/pool together. */
  prepareRestore(
    value: unknown,
    runs: PreparedAuthorityOriginalSpellRunRestore,
    generation?: AuthorityOriginalSourceRestoreGeneration,
  ): PreparedScriptParticipant & { publish(): void; discard(): void } {
    const reservation = generation ? Object.freeze({}) : null
    if (reservation) {
      check(
        !this.#restoreTransitioning && this.#pending.size === 0 && this.#restore === null,
        'casting transaction or restore outstanding',
      )
      this.#restore = reservation
      this.#restoreTransitioning = true
    }
    try {
      const o = generation ? this.#live(false, { generation, phase: 'before' }) : this.#live()
      check(this.#pending.size === 0 && this.#restore === reservation, 'casting transaction or restore outstanding')
      const saved = record(value, ['version', 'profile', 'contentIdentity', 'eyeCandyIdentity', 'goals', 'bindings'])
      check(
        saved.version === 1 &&
          saved.profile === 'authority-original-item-spell-casting-v1' &&
          saved.contentIdentity === o.content.identity &&
          saved.eyeCandyIdentity === o.eyeCandy.identity,
        'casting checkpoint content identity changed',
      )
      // Authenticate the candidate before consulting public rows. Each token is
      // reviewed again below; a copied/foreign candidate cannot grant a binding.
      const proofRows = readAuthorityOriginalSpellRunRestoreBindings(runs, o.runs)
      check(!this.#sharedWorld || generation, 'shared restore requires the genuine Source generation')
      const common = this.#sharedWorld ? this.#sharedReading(generation, 'before') : null,
        declarations = array(saved.bindings, 216),
        goals = common
          ? this.#goals.prepareSharedRestore(saved.goals, {
              clockNative: common.snapshot.clockNative,
              pumpRemainder: common.snapshot.pumpRemainder,
            })
          : this.#goals.prepareRestore(saved.goals),
        after = new Map<number, Binding>()
      let sharedRows: readonly SharedGoalJoin[] | null = null
      try {
        const keys = new Map(goals.result.map(key => [key.slot, key]))
        const rawGoals = record(saved.goals, [
          'version',
          'profile',
          'contentIdentity',
          'clockNative',
          'pumpRemainder',
          'serial',
          'activeGoalCount',
          'slots',
        ])
        const frames = new Map(
          array(rawGoals.slots, 216).map(value => {
            const row = record(value, [
              'slot',
              'serial',
              'dueNative',
              'objects',
              'spellRunId',
              'capturedTargetLocation',
              'goal',
              'state',
              'flags',
              'flagsData',
              'overlays',
            ])
            return [row.slot, row] as const
          }),
        )
        if (common) {
          sharedRows = Object.freeze(
            [...frames.values()].map(frame => {
              const refs = array(frame.objects, 5)
              check(
                typeof frame.slot === 'number' &&
                  typeof frame.serial === 'number' &&
                  (frame.dueNative === null || typeof frame.dueNative === 'number') &&
                  refs.length === 5,
                'validated shared goal frame required',
              )
              const dueNative =
                frame.dueNative === null
                  ? null
                  : typeof frame.dueNative === 'number'
                    ? frame.dueNative
                    : fail('shared restored deadline scalar changed')
              return Object.freeze({
                slot: frame.slot,
                serial: frame.serial,
                dueNative,
                parent: copyOriginalNotificationReference(refs[0]),
              })
            }),
          )
        }
        const commonCells = common ? this.#joinShared(common, sharedRows!) : null
        // Native friendly AP refusal can finish its Goal before ordinary run
        // cleanup. Such authenticated facade runs stay inert without inventing
        // a replacement Goal; only declared Goal/run pairs grant execution.
        check(
          Array.isArray(proofRows) && proofRows.length >= declarations.length && declarations.length === keys.size,
          'restore run/goal census differs',
        )
        for (const value of declarations) {
          const row = record(value, ['goalSlot', 'runSlot']),
            key = keys.get(row.goalSlot as number),
            frame = frames.get(row.goalSlot),
            proof = proofRows.find(run => run.slot === row.runSlot)
          check(
            key && frame && proof && !after.has(proof.slot) && frame.spellRunId === proof.slot,
            'saved goal run binding changed',
          )
          const live = readAuthorityOriginalSpellRunRestore(runs, proof.token, o.runs),
            refs = array(frame.objects, 5).map(copyOriginalNotificationReference)
          check(
            refs.length === 5 &&
              sameCapturedSubject(refs[0]!, live.fields.parent) &&
              sameCapturedSubject(refs[1]!, live.fields.target) &&
              refs.slice(2).every(emptyGoalReference),
            'saved five-object goal subjects changed',
          )
          const at = record(frame.capturedTargetLocation, ['low', 'high'])
          check(
            at.low === 0 &&
              at.high === 0 &&
              live.fields.sourceType === -1 &&
              isNull(live.fields.source) &&
              (live.fields.definitionId === 150 ||
                (live.fields.definitionId === 189 && this.#timedRuntime && this.#sourceBackend && this.#sharedWorld)) &&
              live.fields.action === 0 &&
              (live.fields.flags === 1 || live.fields.flags === 5) &&
              live.fields.itemTriggerMask === 0x1000,
            'selected consumed explicit-target restore required',
          )
          o.eyeCandy.castingProfile(live.fields.definitionId)
          const cell = commonCells?.get(key.slot),
            join = sharedRows?.find(row => row.slot === key.slot)
          check(!common || (cell && join), 'common restored goal binding is absent')
          after.set(proof.slot, {
            token: proof.token,
            key,
            ...(cell ? { common: cell, dueNative: join!.dueNative } : {}),
          })
        }
      } catch (error) {
        goals.discard()
        throw error
      }
      check(
        this.#options === o && this.#restore === reservation && this.#pending.size === 0,
        'casting changed during restore preparation',
      )
      const work: RestoreWork = {
        before: this.#bindings,
        after,
        revision: this.#revision,
        ticket: reservation ?? Object.freeze({}),
        receipt: goals,
        runs,
        sourceGeneration: generation ?? null,
        sourceInstalled: false,
        sharedRows,
        sharedClock: common
          ? Object.freeze({ clockNative: common.snapshot.clockNative, pumpRemainder: common.snapshot.pumpRemainder })
          : null,
        phase: 'prepared',
      }
      this.#restore = work.ticket
      this.#restoreWork = work
      const owner = new WeakRef(this),
        call = (step: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
          const live = owner.deref()
          if (!live) {
            if (step === 'discard') {
              work.runs = null
              work.sourceGeneration = null
              return
            }
            fail('casting restore owner expired')
          }
          live.#restoreStep(work, step)
        }
      return Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => call('preflightApply'),
        apply: () => call('apply'),
        preflightRollback: () => call('preflightRollback'),
        rollback: () => call('rollback'),
        publish: () => call('publish'),
        discard: () => call('discard'),
      })
    } catch (error) {
      if (reservation && this.#restore === reservation) {
        this.#restore = null
        this.#restoreWork = null
      }
      throw error
    } finally {
      if (reservation) this.#restoreTransitioning = false
    }
  }
  #restoreReview(work: RestoreWork, installed: boolean, publishing = false): void {
    const source = work.sourceGeneration
        ? {
            generation: work.sourceGeneration,
            phase: (publishing
              ? 'publication'
              : work.sourceInstalled
                ? 'installed'
                : 'before') as AuthorityOriginalSpellBackendRestorePhase,
          }
        : undefined,
      o = this.#live(false, source)
    check(
      this.#restore === work.ticket &&
        this.#revision === work.revision &&
        this.#bindings === (installed ? work.after : work.before),
      'casting restore expired',
    )
    check(work.runs, 'casting restore token expired')
    // The genuine candidate also fences an EMPTY run image. Publication uses
    // committed bindings because the facade has already revoked its reader.
    if (!publishing) readAuthorityOriginalSpellRunRestoreBindings(work.runs, o.runs)
    for (const bound of work.after.values()) {
      if (publishing) readCommittedRun.call(o.runs, bound.token)
      else readAuthorityOriginalSpellRunRestore(work.runs, bound.token, o.runs)
    }
    if (this.#sharedWorld) {
      check(
        work.sourceGeneration && work.sharedRows && work.sharedClock,
        'shared restore generation/join payload expired',
      )
      const common = this.#sharedReading(work.sourceGeneration, source!.phase),
        cells = this.#joinShared(common, work.sharedRows)
      check(
        common.snapshot.clockNative === work.sharedClock.clockNative &&
          common.snapshot.pumpRemainder === work.sharedClock.pumpRemainder,
        'common restored spell clock changed',
      )
      for (const bound of work.after.values()) {
        const cell = cells.get(bound.key.slot)
        check(
          cell &&
            bound.common &&
            cell.key === bound.common.key &&
            cell.generation === bound.common.generation &&
            cell.allocationSerial === bound.common.allocationSerial,
          'common restored spell key changed',
        )
      }
    }
    if (source) this.#live(false, source)
    check(
      this.#restore === work.ticket &&
        this.#revision === work.revision &&
        this.#bindings === (installed ? work.after : work.before),
      'casting restore changed during review',
    )
  }
  #restoreStep(
    work: RestoreWork,
    action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    check(!this.#restoreTransitioning, 'casting restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      this.#restoreOperation(work, action)
    } finally {
      this.#restoreTransitioning = false
    }
  }
  #restoreOperation(
    work: RestoreWork,
    action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
  ): void {
    const close = () => {
      work.runs = null
      work.sourceGeneration = null
      if (this.#restoreWork === work) this.#restoreWork = null
      if (this.#restore === work.ticket) this.#restore = null
    }
    if (action === 'discard') {
      if (!this.#options || work.phase === 'discarded') {
        close()
        return
      }
      check(
        work.phase !== 'applied' && work.phase !== 'failed' && !(work.sourceInstalled && work.phase === 'prepared'),
        'undo casting restore before discard',
      )
      work.receipt.discard()
      work.phase = 'discarded'
      close()
      return
    }
    if (action === 'preflightApply' || action === 'apply') {
      check(work.phase === 'prepared', 'casting restore already used')
      if (action === 'apply' && work.sourceGeneration) work.sourceInstalled = true
      this.#restoreReview(work, false)
      work.receipt.preflightApply()
      if (action === 'apply') {
        work.receipt.apply()
        this.#bindings = work.after
        work.phase = 'applied'
      }
      return
    }
    if (action === 'publish') {
      check(work.phase === 'applied', 'unapplied casting restore')
      this.#restoreReview(work, true, true)
      work.receipt.publish()
      this.#revision++
      work.phase = 'published'
      close()
      return
    }
    try {
      check(work.phase === 'prepared' || work.phase === 'applied', 'casting restore undo terminal')
      this.#restoreReview(work, work.phase === 'applied')
      if (work.phase === 'applied') work.receipt.preflightRollback()
      if (action === 'rollback') {
        work.receipt.rollback()
        this.#bindings = work.before
        this.#revision++
        work.phase = 'undone'
        close()
      }
    } catch (error) {
      work.phase = 'failed'
      this.#blocked = error
      throw error
    }
  }
  dispose(): void {
    check(!this.#restoreTransitioning, 'casting restore transition is nonreentrant')
    if (!this.#options) return
    if (this.#restoreWork) {
      this.#restoreWork.runs = null
      this.#restoreWork.sourceGeneration = null
      this.#restoreWork.phase = 'discarded'
      this.#restoreWork = null
    }
    this.#sourceBackend = null
    this.#sharedWorld = null
    this.#sharedOwners = null
    this.#sharedGrant = null
    this.#options = null
    this.#bindings = new Map()
    this.#restore = null
    for (const work of this.#pending) {
      work.guards.length = 0
      work.phase = 'discarded'
    }
    this.#pending.clear()
    this.#goals.dispose()
    this.#runtime.dispose()
    this.#timedRuntime?.dispose()
  }
}

const emptyAnimationClock = AuthorityOriginalSpellCasting.prototype.readEmptyAnimationClock,
  advanceAnimationClock = AuthorityOriginalSpellCasting.prototype.advance
export function readAuthorityOriginalSpellCastingEmptyClock(
  owner: AuthorityOriginalSpellCasting,
): OriginalSpellGoalEmptyClock {
  return emptyAnimationClock.call(owner)
}
export function advanceAuthorityOriginalSpellCastingClock(
  owner: AuthorityOriginalSpellCasting,
  elapsedMs: number,
  paused: boolean,
  draft: ScriptTransactionDraft,
): OriginalSpellGoalResult {
  return advanceAnimationClock.call(owner, elapsedMs, paused, draft)
}

const sourceActorGoalsExcluded = AuthorityOriginalSpellCasting.prototype.assertSourceActorGoalsExcluded
const sourceActorDeathCleanupExcluded = AuthorityOriginalSpellCasting.prototype.assertSourceActorDeathCleanupExcluded
const sourceGoalSlot = AuthorityOriginalSpellCasting.prototype.readSourceGoalSlot
export function readAuthorityOriginalCastingSourceGoalSlot(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['readSourceGoalSlot']>
): ReturnType<AuthorityOriginalSpellCasting['readSourceGoalSlot']> {
  return Reflect.apply(sourceGoalSlot, owner, args)
}
const sourceInventoryChanged = AuthorityOriginalSpellCasting.prototype.notifySourceInventoryChanged
export function notifyAuthorityOriginalCastingInventoryChanged(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['notifySourceInventoryChanged']>
): void {
  Reflect.apply(sourceInventoryChanged, owner, args)
}
export function assertAuthoritySourceDeathSpellCleanupExcluded(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['assertSourceActorDeathCleanupExcluded']>
): void {
  Reflect.apply(sourceActorDeathCleanupExcluded, owner, args)
}
export function assertAuthoritySourceCastingActorGoalsExcluded(
  owner: AuthorityOriginalSpellCasting,
  backend: AuthorityOriginalItemSpellBackend,
  expected: Parameters<AuthorityOriginalSpellCasting['assertSourceActorGoalsExcluded']>[1],
  actor: AuthorityEntity,
): void {
  sourceActorGoalsExcluded.call(owner, backend, expected, actor)
}

const captureEmptyRegistrationClock = AuthorityOriginalSpellCasting.prototype.captureEmptyRegistrationClock,
  assertEmptyRegistrationClock = AuthorityOriginalSpellCasting.prototype.assertEmptyRegistrationClock
export function captureAuthorityOriginalEmptyRegistrationClock(
  owner: AuthorityOriginalSpellCasting,
): AuthorityOriginalEmptyRegistrationClock {
  return captureEmptyRegistrationClock.call(owner)
}
export function assertAuthorityOriginalEmptyRegistrationClock(
  owner: AuthorityOriginalSpellCasting,
  token: AuthorityOriginalEmptyRegistrationClock,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
  phase: AuthorityOriginalSourceRestorePhase,
): void {
  assertEmptyRegistrationClock.call(owner, token, generation, expected, phase)
}

const animationClock = AuthorityOriginalSpellCasting.prototype.readAnimationClock
export function readAuthorityOriginalSpellCastingAnimationClock(
  owner: AuthorityOriginalSpellCasting,
): OriginalSpellGoalClock {
  return Reflect.apply(animationClock, owner, [])
}

const sourceBackendAssert = AuthorityOriginalSpellCasting.prototype.assertSourceBackend,
  sourceGoalPolicyAssert = AuthorityOriginalSpellCasting.prototype.assertSourceGoalPolicy,
  sourceCastingRestore = AuthorityOriginalSpellCasting.prototype.prepareRestore
export function assertAuthorityOriginalCastingSourceBackend(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['assertSourceBackend']>
): void {
  Reflect.apply(sourceBackendAssert, owner, args)
}
export function assertAuthorityOriginalCastingSourceGoalPolicy(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['assertSourceGoalPolicy']>
): void {
  Reflect.apply(sourceGoalPolicyAssert, owner, args)
}
export function prepareAuthorityOriginalCastingRestore(
  owner: AuthorityOriginalSpellCasting,
  ...args: Parameters<AuthorityOriginalSpellCasting['prepareRestore']>
): ReturnType<AuthorityOriginalSpellCasting['prepareRestore']> {
  return Reflect.apply(sourceCastingRestore, owner, args)
}

const sharedAnimationApply = Reflect.apply,
  bindAnimationScheduler = AuthorityOriginalSpellCasting.prototype.bindAnimationScheduler,
  stepSharedEvent = AuthorityOriginalSpellCasting.prototype.stepSharedEvent,
  nativeSnapshot = AuthorityOriginalSpellCasting.prototype.snapshotNative
export function snapshotAuthorityOriginalNativeCasting(
  owner: AuthorityOriginalSpellCasting,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): AuthorityOriginalSpellCastingSnapshot {
  return sharedAnimationApply(nativeSnapshot, owner, [world, native])
}
export function bindAuthorityOriginalCastingAnimationScheduler(
  owner: AuthorityOriginalSpellCasting,
  world: AuthorityOriginalSpellWorld,
  grant: object,
): void {
  sharedAnimationApply(bindAnimationScheduler, owner, [world, grant])
}
export function stepAuthorityOriginalCastingAnimationSharedEvent(
  owner: AuthorityOriginalSpellCasting,
  draft: ScriptTransactionDraft,
): OriginalSpellGoalResult {
  return sharedAnimationApply(stepSharedEvent, owner, [draft])
}

const sourceBindingMetadataApply = Reflect.apply,
  sourceBindingMetadata = AuthorityOriginalSpellCasting.prototype.assertSourceBindingMetadata
export function assertAuthorityOriginalCastingSourceBindingMetadata(
  owner: AuthorityOriginalSpellCasting,
  backend: AuthorityOriginalItemSpellBackend,
  world: AuthorityOriginalSpellWorld,
): void {
  sourceBindingMetadataApply(sourceBindingMetadata, owner, [backend, world])
}
const timedComponentRunOwner = AuthorityOriginalSpellCasting.prototype.assertTimedComponentRunOwner
export function assertAuthorityOriginalTimedComponentRunOwner(
  owner: AuthorityOriginalSpellCasting,
  backend: AuthorityOriginalItemSpellBackend,
  world: AuthorityOriginalSpellWorld,
  runs: AuthorityOriginalSpellRuns,
): void {
  sourceBindingMetadataApply(timedComponentRunOwner, owner, [backend, world, runs])
}

const retainedTimedBegin = AuthorityOriginalSpellCasting.prototype.beginRetainedTimedRun,
  timedInterruptDispatch = AuthorityOriginalSpellCasting.prototype.dispatchTimedEvent
export function beginAuthorityOriginalRetainedTimedRun(
  owner: AuthorityOriginalSpellCasting,
  token: AuthorityOriginalSpellRun,
  draft: ScriptTransactionDraft,
): OriginalSpell189BeginResult {
  return timedApply(retainedTimedBegin, owner, [token, draft]) as OriginalSpell189BeginResult
}
export function dispatchAuthorityOriginalTimedInterrupt(
  owner: AuthorityOriginalSpellCasting,
  event: Readonly<ScriptSpellEvent>,
  draft: ScriptTransactionDraft,
): void {
  timedApply(timedInterruptDispatch, owner, [event, draft])
}
