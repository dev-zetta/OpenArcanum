// SPDX-License-Identifier: GPL-3.0-or-later
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import { types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine, {
  readScriptHostEventDispatch,
  readScriptFinalizingSpellEvents,
  readScriptPreparedSpellQueue,
  type PreparedScriptTransaction,
} from '../../shared/scripting/ScriptEngine'
import type {
  PreparedScriptParticipant,
  ScriptTransactionDraft,
  ScheduledScriptSpellEvent,
  ScriptSpellEvent,
} from '../../shared/scripting/ScriptApi'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import { compareOriginalObjectIds } from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import AuthorityScripts from './AuthorityScripts'
import InventoryOwnership from './InventoryOwnership'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceSourceAptitudeTerms,
  type PreparedAuthorityResources,
} from './AuthorityResources'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceCapturesJoined,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateMember,
  type AuthorityRuntimeCaptureBatch,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeReferenceCandidateRow,
} from './AuthorityRuntimeReferences'
import OriginalMerchantInventoryHost, {
  readOriginalItemSpellSource,
  readOriginalItemSpellOrigin,
  type OriginalItemSpellSource,
  type OriginalItemSpellOrigin,
  type OriginalItemSpellOriginSnapshot,
  type OriginalItemSpellOriginContext,
} from './OriginalMerchantInventoryHost'
import {
  assertOriginalItemSpellContent,
  type OriginalItemSpellContent,
  type OriginalItemSpellDefinition,
} from './OriginalItemSpellContent'
import OriginalSpellRuns, {
  readOriginalSpellRunsSnapshot,
  type OriginalSpellRunsSnapshot,
  type OriginalSpellRunBatchOperation,
  type OriginalSpellRunFields,
  type OriginalSpellRunKey,
  type OriginalSpellRunRecord,
  type OriginalSpellRunReference,
} from './OriginalSpellRuns'
import type { OriginalSpellGoalStart } from './OriginalSpellGoalEngine'
import type { AuthorityEntity, AuthorityMap, ItemEntity } from './AuthorityTypes'
import type { GoldOwnershipUniverse } from './InventoryOwnership'
import { findOriginalSpellNoStack } from './OriginalSpellNoStack'
import OriginalCalendar, { readOriginalCalendarDateTimeAtElapsed, type OriginalDateTime } from './OriginalCalendar'
import {
  assertOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainAptitudeAdjustment,
  type OriginalRouteTerrainCatalog,
} from './OriginalItemBirthTerrain'
import { evaluateOriginalSourceAptitude } from '../combat/OriginalSourceAptitude'
import { planOriginalFixedTechnologyDuration, originalSpellScheduledDeadline } from './OriginalSpellDuration'
import { originalSpellInterruptedAction } from './OriginalSpellDuration'

export interface AuthorityOriginalSpellInvocation {
  readonly profile: 'authority-original-item-used-v1'
}
export interface AuthorityOriginalSpellRun {
  readonly profile: 'authority-original-spell-run-v1'
}
declare const timerDispatchBrand: unique symbol
export interface AuthorityOriginalSpellTimerDispatch {
  readonly [timerDispatchBrand]: true
}
interface TimerDispatch {
  readonly owner: WeakRef<AuthorityOriginalSpellRuns>
  readonly work: Work
  readonly run: Run
  readonly event: Readonly<ScriptSpellEvent>
  readonly id: string
  readonly dueMs: number
  readonly action: 2 | 4
  processed: boolean
  completed: boolean
}
const timerDispatches = new WeakMap<AuthorityOriginalSpellTimerDispatch, TimerDispatch>()
export interface AuthorityOriginalSpellRunOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
  readonly ownership: InventoryOwnership
  readonly merchant: OriginalMerchantInventoryHost
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly content: OriginalItemSpellContent
  /** Actual world Calendar and captured immutable SEC catalog. Aptitude reads
   * remain fresh Resource/sector reads at453FA0, not invocation cache values. */
  readonly timed?: Readonly<{ calendar: OriginalCalendar; terrain: OriginalRouteTerrainCatalog }>
}
export interface AuthorityOriginalSpellGoalReading {
  readonly definition: OriginalItemSpellDefinition
  readonly record: OriginalSpellRunRecord
  readonly source: ItemEntity | null
  readonly parent: AuthorityEntity
  readonly target: AuthorityEntity
}
export interface AuthorityOriginalSpellStagedReading extends Omit<AuthorityOriginalSpellGoalReading, 'record'> {
  readonly slot: number
  readonly fields: OriginalSpellRunFields
}
export interface PreparedAuthorityOriginalSpellRuns extends PreparedScriptParticipant {
  readonly rollbackBarrier: true
  preflightApply(): void
  preflightRollback(): void
  publish(): void
  discard(): void
}
export interface AuthorityOriginalSpellSavedActor {
  readonly key: string
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
}
export interface AuthorityOriginalSpellRunsSnapshot {
  readonly version: 2
  readonly profile: 'authority-original-spell-runs-v2'
  readonly contentIdentity: string
  readonly pool: OriginalSpellRunsSnapshot
  readonly runs: readonly {
    readonly slot: number
    readonly consumed: boolean
    readonly origin: OriginalItemSpellOriginSnapshot
    readonly parent: AuthorityOriginalSpellSavedActor
    readonly target: AuthorityOriginalSpellSavedActor
    readonly lifetime: AuthorityOriginalSpellLifetime | null
  }[]
}
export interface AuthorityOriginalSpellLifetime {
  readonly startedAtGameMs: number | null
  readonly deadline: OriginalDateTime | null
  readonly timers: readonly Readonly<{ id: string; dueMs: number; mode: 1 | 2 }>[]
}
export interface AuthorityOriginalSpellRunRestoreContext {
  readonly references: PreparedRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly resources: PreparedAuthorityResources
  readonly universe?: GoldOwnershipUniverse
  /** Outer checkpoint's already validated ownership tombstones. This facade
   * alone does not own or validate the complete ownership document. */
  readonly destroyedSourceIds?: ReadonlySet<string>
  readonly scriptRestore?: PreparedScriptTransaction
}
export interface PreparedAuthorityOriginalSpellRunRestore extends PreparedAuthorityOriginalSpellRuns {
  readonly runs: readonly { readonly slot: number; readonly token: AuthorityOriginalSpellRun }[]
}
export interface AuthorityOriginalSpellRestoredReading {
  readonly slot: number
  readonly fields: OriginalSpellRunFields
}
interface RestoreReader {
  readonly owner: WeakRef<AuthorityOriginalSpellRuns>
  bindings(): PreparedAuthorityOriginalSpellRunRestore['runs']
  read(token: AuthorityOriginalSpellRun): AuthorityOriginalSpellRestoredReading
}
const restoreReaders = new WeakMap<object, RestoreReader>()
/** Authenticate the actual outstanding restore receipt before exposing its
 * detached fields to the goal candidate. A saved DTO or copied receipt grants
 * no restored run binding. */
export function readAuthorityOriginalSpellRunRestore(
  prepared: PreparedAuthorityOriginalSpellRunRestore,
  token: AuthorityOriginalSpellRun,
  expectedOwner?: AuthorityOriginalSpellRuns,
): AuthorityOriginalSpellRestoredReading {
  const reader = prepared && typeof prepared === 'object' ? restoreReaders.get(prepared) : undefined
  check(reader, 'genuine pending spell restore required')
  check(
    expectedOwner === undefined || reader.owner.deref() === expectedOwner,
    'spell restore belongs to another facade',
  )
  return reader.read(token)
}
export function readAuthorityOriginalSpellRunRestoreBindings(
  prepared: PreparedAuthorityOriginalSpellRunRestore,
  expectedOwner?: AuthorityOriginalSpellRuns,
): PreparedAuthorityOriginalSpellRunRestore['runs'] {
  const reader = prepared && typeof prepared === 'object' ? restoreReaders.get(prepared) : undefined
  check(reader, 'genuine pending spell restore required')
  check(
    expectedOwner === undefined || reader.owner.deref() === expectedOwner,
    'spell restore belongs to another facade',
  )
  return reader.bindings()
}
interface ActorPin {
  readonly actor: WeakRef<AuthorityEntity>
  readonly lease: EntityAllocationLease
  readonly key: string
  readonly incarnation: number
  readonly handle: OriginalObjectHandle
}
interface Origin {
  readonly item: ActorPin | null
  readonly parent: ActorPin
  readonly target: ActorPin
  readonly facet: OriginalItemSpellSource | null
  readonly provenance: OriginalItemSpellOrigin
  readonly definition: OriginalItemSpellDefinition
  readonly sourceLocation: OriginalObjectHandle
}
interface Invocation {
  readonly work: Work
  readonly origin: Origin
  admitted: boolean
}
interface Run {
  readonly token: AuthorityOriginalSpellRun
  readonly origin: Origin
  readonly slot: number
  fields: OriginalSpellRunFields
  key?: OriginalSpellRunKey
  allocation?: number
  retired: boolean
  consumed: boolean
  lifetime: AuthorityOriginalSpellLifetime | null
}
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly revision: number
  readonly origins: Origin[]
  readonly runs: Run[]
  readonly created: Run[]
  readonly newlyConsumed: Run[]
  readonly cells: { active: boolean; fields: OriginalSpellRunFields }[]
  readonly operations: OriginalSpellRunBatchOperation[]
  readonly goalStarts: Map<AuthorityOriginalSpellRun, OriginalSpellGoalStart>
  readonly noStackPins: ActorPin[]
  readonly dispatched: TimerDispatch[]
  captures?: AuthorityRuntimeCaptureBatch
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded' | 'failed'
  finalized: boolean
}
const allocation = Manager.prototype.captureEntityAllocation
const handleFor = AuthorityRuntimeReferences.prototype.handleFor
const resolve = AuthorityRuntimeReferences.prototype.resolve
const captures = AuthorityRuntimeReferences.prototype.prepareCaptures
const assertCaptures = AuthorityRuntimeReferences.prototype.assertCaptures
const discardCaptures = AuthorityRuntimeReferences.prototype.discardCaptures
const itemFacet = OriginalMerchantInventoryHost.prototype.itemSpellSource
const captureOrigin = OriginalMerchantInventoryHost.prototype.captureItemSpellOrigin
const restoreOrigin = OriginalMerchantInventoryHost.prototype.restoreItemSpellOrigin
const itemView = InventoryOwnership.prototype.itemView
const scriptBindings = AuthorityScripts.prototype.assertBindings
const assertDraft = ScriptEngine.prototype.assertDraft
const finalizingClock = ScriptEngine.prototype.readFinalizingGameClock
const NULL = Object.freeze({ low: 0, high: 0 })
const same = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
function fail(detail: string): never {
  throw Object.assign(new Error(`Authority original spell runs: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_RUNS',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact checkpoint record required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    check(field && Object.hasOwn(field, 'value'), 'checkpoint own-data fields required')
    result[key] = field.value
  }
  return result
}
function rows(value: unknown, limit = 512): readonly unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= limit &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense checkpoint rows required',
  )
  return Object.freeze(
    Array.from({ length: value.length }, (_, index) => {
      const field = Object.getOwnPropertyDescriptor(value, String(index))
      check(field && Object.hasOwn(field, 'value'), 'checkpoint rows must be own data')
      return field.value
    }),
  )
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const clock = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
function lifetime(input: unknown): AuthorityOriginalSpellLifetime | null {
  if (input === null) return null
  const row = data(input, ['startedAtGameMs', 'deadline', 'timers'])
  check(row.startedAtGameMs === null || clock(row.startedAtGameMs), 'invalid spell lifetime clock')
  let deadline: OriginalDateTime | null = null
  if (row.deadline !== null) {
    const at = data(row.deadline, ['days', 'milliseconds'])
    check(uint(at.days) && uint(at.milliseconds), 'invalid queued native deadline')
    deadline = Object.freeze({ days: at.days, milliseconds: at.milliseconds })
  }
  check((row.startedAtGameMs === null) === (deadline === null), 'spell start/deadline output presence differs')
  const ids = new Set<string>(),
    timers = rows(row.timers, 4096).map(value => {
      const event = data(value, ['id', 'dueMs', 'mode'])
      check(
        typeof event.id === 'string' &&
          /^call:[1-9][0-9]*$/.test(event.id) &&
          !ids.has(event.id) &&
          clock(event.dueMs) &&
          (event.mode === 1 || event.mode === 2),
        'invalid owned spell timer',
      )
      ids.add(event.id)
      return Object.freeze({ id: event.id, dueMs: event.dueMs, mode: event.mode })
    })
  return Object.freeze({
    startedAtGameMs: row.startedAtGameMs,
    deadline,
    timers: Object.freeze(timers),
  }) as AuthorityOriginalSpellLifetime
}
function actorIdentity(value: unknown): AuthorityOriginalSpellSavedActor {
  const row = data(value, ['key', 'incarnation', 'handle']),
    handle = data(row.handle, ['low', 'high'])
  check(
    typeof row.key === 'string' &&
      row.key.length > 0 &&
      row.key.length <= 4096 &&
      !/[\x00-\x1f\x7f]/.test(row.key) &&
      typeof row.incarnation === 'number' &&
      Number.isSafeInteger(row.incarnation) &&
      row.incarnation > 0 &&
      uint(handle.low) &&
      uint(handle.high),
    'saved actor identity invalid',
  )
  return Object.freeze({
    key: row.key,
    incarnation: row.incarnation,
    handle: Object.freeze({ low: handle.low, high: handle.high }),
  })
}
const pinIdentity = (pin: ActorPin): AuthorityOriginalSpellSavedActor =>
  Object.freeze({ key: pin.key, incarnation: pin.incarnation, handle: pin.handle })
function saved(ref: OriginalSpellRunReference): Uint8Array {
  const result = Buffer.alloc(40)
  Buffer.from(ref.saved.rawObjectId, 'hex').copy(result)
  result.writeUInt32LE(ref.saved.location.low, 24)
  result.writeUInt32LE(ref.saved.location.high, 28)
  result.writeUInt32LE(ref.saved.mapId, 32)
  Buffer.from(ref.saved.reservedTail, 'hex').copy(result, 36)
  return result
}
function retiredFields(fields: OriginalSpellRunFields): OriginalSpellRunFields {
  const clear = (ref: OriginalSpellRunReference): OriginalSpellRunReference =>
    Object.freeze({
      currentHandle: NULL,
      saved: Object.freeze({ ...ref.saved, rawObjectId: '0000' + ref.saved.rawObjectId.slice(4) }),
    })
  return Object.freeze({
    ...fields,
    flags: 0,
    source: clear(fields.source),
    parent: clear(fields.parent),
    objectList: Object.freeze([]),
    summonedList: Object.freeze([]),
  })
}
/** Genuine world transaction owner for captured Item_Used invocations. This is
 * not an admission/Begin/goal/AP implementation. Only a real admission host may
 * call stageAdmittedRun; a normal refused invocation need not allocate a run or
 * refund the later ConsumeFood. Checkpoints are a modern private format. */
export default class AuthorityOriginalSpellRuns {
  #scope: AuthorityOriginalSpellRunOptions | null
  get #options(): AuthorityOriginalSpellRunOptions {
    check(this.#scope, 'world owner disposed')
    return this.#scope
  }
  readonly #engine: WeakRef<ScriptEngine>
  readonly #pool = new OriginalSpellRuns()
  readonly #invocations = new WeakMap<object, Invocation>()
  readonly #tickets = new WeakMap<object, Run>()
  readonly #drafts = new WeakMap<ScriptTransactionDraft, Work>()
  readonly #pending = new Set<Work>()
  #runs: readonly Run[] = Object.freeze([])
  #revision = 0
  #restoring: object | null = null
  #disposed = false
  constructor(options: AuthorityOriginalSpellRunOptions) {
    // Capture dependencies once; own shadows cannot substitute any reviewer.
    this.#scope = Object.freeze({
      ...options,
      ...(options.timed ? { timed: Object.freeze({ ...options.timed }) } : {}),
    })
    this.#engine = new WeakRef(options.scripts.engine)
    this.#live()
    this.#pin(options.player, true)
  }
  #live(): void {
    check(!this.#disposed, 'world owner disposed')
    const o = this.#options
    assertOriginalItemSpellContent(o.content)
    if (o.timed) {
      assertOriginalRouteTerrainCatalog(o.timed.terrain)
      readOriginalCalendarDateTimeAtElapsed(o.timed.calendar, 0)
    }
    scriptBindings.call(o.scripts, o.map, o.player)
    check(o.scripts.engine === this.#engine.deref(), 'script engine binding changed')
    check(o.map.entityManager === (o.manager as unknown), 'Manager belongs to another world')
  }
  /** Passive complete subject0 writer proof; no actor facts or draft calls. */
  assertSourceGoalParentExcluded(
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
  ): void {
    this.#live()
    const o = this.#options
    for (const key of ['manager', 'map', 'player', 'scripts', 'references', 'resources'] as const)
      check(o[key] === expected[key], 'spell parent policy belongs to another Source tuple')
    check(!this.#restoring, 'spell parent policy is reserved by restore')
    check(actor !== o.player, 'controlled spell parent is not excluded')
    const origin = (value: Origin) =>
      check(
        value.parent.actor.deref() === o.player && value.parent.actor.deref() !== actor,
        'actual spell origin escaped controlled-parent policy',
      )
    for (const run of this.#runs) origin(run.origin)
    for (const work of this.#pending) {
      for (const run of work.runs) origin(run.origin)
      for (const value of work.origins) origin(value)
    }
  }
  /**459740's empty-participation branch, including retained inactive bytes.
   * A controlled caster is not excluded by policy: inspect its actual bank. */
  assertSourceActorParticipationExcluded(
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const engine = this.#engine.deref()
    check(engine, 'spell Engine expired')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      const tuple = data(expected, ['manager', 'map', 'player', 'scripts', 'references', 'resources'])
      this.#live()
      const o = this.#options
      for (const key of ['manager', 'map', 'player', 'scripts', 'references', 'resources'] as const)
        check(o[key] === tuple[key], 'actor spell census belongs to another Source tuple')
      check(!this.#restoring, 'actor spell census is reserved by restore')
      const pin = this.#pin(actor, false),
        revision = this.#revision,
        pending = this.#drafts.get(draft)
      const scan = () => {
        check(
          this.#revision === revision && !this.#restoring && this.#drafts.get(draft) === pending,
          'actor spell participation census changed',
        )
        const cells = pending ? pending.cells.map(row => row.fields) : this.#pool.inspect().cells
        check(
          pending
            ? this.#pending.size === 1 && this.#pending.has(pending) && pending.phase === 'preparing'
            : this.#pending.size === 0,
          'another spell transaction is outstanding',
        )
        check(cells.length === 512, 'complete actual512-cell spell bank required')
        for (const cell of cells)
          for (const ref of [
            cell.source,
            cell.parent,
            cell.target,
            cell.attacker,
            ...cell.objectList,
            ...cell.summonedList,
          ])
            check(
              !same(ref.currentHandle, pin.handle),
              'actual actor spell participation requires its cancellation writer',
            )
      }
      scan()
      check(this.#actor(pin, false) === actor, 'actor spell allocation changed')
      scan()
    })
  }
  /**459380 cannot find a subject's definition58 if the actual complete bank
   * contains no live58 at all. This is a global absence proof, not a guessed
   * subject-list mapping and not a query over immutable effect.mes recipes. */
  assertSourceDialogueSpellAbsent(
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    definition: 58,
    draft: ScriptTransactionDraft,
  ): void {
    const engine = this.#engine.deref()
    check(engine, 'spell Engine expired')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      this.#live()
      const o = this.#options,
        tuple = data(expected, ['manager', 'map', 'player', 'scripts', 'references', 'resources']),
        revision = this.#revision
      for (const key of ['manager', 'map', 'player', 'scripts', 'references', 'resources'] as const)
        check(o[key] === tuple[key], 'dialogue spell bank belongs to another Source tuple')
      check(definition === 58 && !this.#restoring, 'actual unreserved dialogue definition58 bank required')
      const scan = () => {
        check(
          this.#options === o && this.#revision === revision && !this.#restoring,
          'dialogue spell bank prefix changed',
        )
        const pending = this.#drafts.get(draft)
        check(
          pending
            ? this.#pending.size === 1 && this.#pending.has(pending) && ['preparing', 'sealed'].includes(pending.phase)
            : this.#pending.size === 0,
          'another spell transaction is outstanding',
        )
        const cells = pending
          ? pending.cells
          : this.#pool.inspect().cells.map(row => ({ active: row.id !== -1, fields: row }))
        check(cells.length === 512, 'complete actual512-cell spell bank required')
        for (const cell of cells)
          check(
            !cell.active || (cell.fields.flags & 1) === 0 || cell.fields.definitionId !== 58,
            'active definition58 requires its original subject-list reader',
          )
      }
      scan()
      draft.enlist({ preflightApply: scan, apply() {}, rollback() {} })
    })
  }
  /** Conservative457450 no-cleanup proof over the ACTUAL512-cell source
   * bank, including retained inactive bytes in the current same-Draft bank.
   * A matching SOURCE is explicitly unsupported here: cancellation and its
   * effects need a separate real writer. This never substitutes a parent,
   * target, item-type whitelist or an unrelated visual-effect pool. */
  assertSourceUnconsciousCleanupExcluded(
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources'
    >,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const engine = this.#engine.deref()
    check(engine, 'spell Engine expired')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      const tuple = data(expected, ['manager', 'map', 'player', 'scripts', 'references', 'resources'])
      this.#live()
      const o = this.#options
      for (const key of ['manager', 'map', 'player', 'scripts', 'references', 'resources'] as const)
        check(o[key] === tuple[key], 'unconscious spell census belongs to another Source tuple')
      check(!this.#restoring, 'unconscious spell census is reserved by restore')
      const pin = this.#pin(actor, false),
        revision = this.#revision
      const scan = () => {
        check(this.#revision === revision && !this.#restoring, 'unconscious spell census changed')
        const pending = this.#drafts.get(draft)
        check(
          pending
            ? this.#pending.size === 1 && this.#pending.has(pending) && ['preparing', 'sealed'].includes(pending.phase)
            : this.#pending.size === 0,
          'another spell transaction is outstanding',
        )
        const cells = pending ? pending.cells.map(row => row.fields) : this.#pool.inspect().cells
        check(cells.length === 512, 'complete actual512-cell source bank required')
        for (const cell of cells)
          check(
            !same(cell.source.currentHandle, pin.handle),
            '457450 matching SOURCE requires its original cancellation writer',
          )
      }
      scan()
      check(this.#actor(pin, false) === actor, 'unconscious spell source allocation changed')
      scan()
      draft.enlist({ preflightApply: scan, apply() {}, rollback() {} })
    })
  }
  assertSourceItemRemovalExcluded(
    expected: Pick<
      AuthorityOriginalSpellRunOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'references' | 'resources' | 'ownership'
    >,
    item: ItemEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const engine = this.#engine.deref()
    check(engine, 'spell Engine expired')
    assertDraft.call(engine, draft)
    draft.guard(() => {
      const tuple = data(expected, ['manager', 'map', 'player', 'scripts', 'references', 'resources', 'ownership'])
      this.#live()
      const o = this.#options
      for (const key of ['manager', 'map', 'player', 'scripts', 'references', 'resources', 'ownership'] as const)
        check(o[key] === tuple[key], 'spell source policy belongs to another Source tuple')
      check(!this.#restoring, 'spell source policy is reserved by restore')
      const pin = this.#pin(item, false),
        revision = this.#revision,
        pending = this.#drafts.get(draft)
      const scan = () => {
        check(
          this.#revision === revision && !this.#restoring && this.#drafts.get(draft) === pending,
          'spell source census changed',
        )
        if (pending) {
          check(
            this.#pending.size === 1 &&
              this.#pending.has(pending) &&
              pending.draft.deref() === draft &&
              pending.phase === 'preparing' &&
              pending.cells.length === 512,
            'complete actual same-Draft spell bank required',
          )
          for (const cell of pending.cells)
            check(
              !same(cell.fields.source.currentHandle, pin.handle),
              'item SOURCE has a pending spell record; removal cancellation is unsupported',
            )
        } else {
          check(this.#pending.size === 0, 'another spell draft is outstanding')
          const pool = this.#pool.inspect()
          check(pool.cells.length === 512, 'complete actual spell bank required')
          for (const cell of pool.cells)
            check(
              !same(cell.source.currentHandle, pin.handle),
              'item SOURCE has a retained spell record; removal cancellation is unsupported',
            )
        }
      }
      scan()
      check(this.#actor(pin, false) === item, 'spell source allocation changed')
      scan()
    })
  }
  #pin(actor: AuthorityEntity, resource: boolean): ActorPin {
    this.#live()
    const o = this.#options,
      lease = allocation.call(o.manager, actor as unknown as Entity),
      handle = handleFor.call(o.references, actor)
    check(lease.isCurrent() && handle, 'active genuine allocation required')
    const row = resolve.call(o.references, handle)
    check(row?.entity === actor, 'reference belongs to another allocation')
    if (resource) readAuthorityResourceActor(o.resources, actor)
    return Object.freeze({
      actor: new WeakRef(actor),
      lease,
      key: row.key,
      incarnation: row.incarnation,
      handle: row.handle,
    })
  }
  #actor(pin: ActorPin, resource: boolean): AuthorityEntity {
    this.#live()
    const actor = pin.actor.deref(),
      row = resolve.call(this.#options.references, pin.handle)
    check(
      actor &&
        pin.lease.isCurrent() &&
        row?.entity === actor &&
        row.key === pin.key &&
        row.incarnation === pin.incarnation,
      'captured allocation expired',
    )
    if (resource) readAuthorityResourceActor(this.#options.resources, actor)
    return actor
  }
  #source(origin: Origin): ItemEntity {
    check(origin.item && origin.facet, 'consumed origin has no live source capability')
    const item = this.#actor(origin.item, false) as ItemEntity
    readOriginalItemSpellSource(origin.facet, item)
    return item
  }
  #work(draft: ScriptTransactionDraft): Work {
    this.#live()
    assertDraft.call(this.#options.scripts.engine, draft)
    check(this.#restoring === null, 'a checkpoint restore is outstanding')
    const existing = this.#drafts.get(draft)
    if (existing) {
      check(existing.phase === 'preparing', 'draft already sealed')
      return existing
    }
    check(this.#pending.size === 0, 'another prepared spell transaction is outstanding')
    const work: Work = {
      draft: new WeakRef(draft),
      revision: this.#revision,
      origins: [],
      runs: this.#runs.map(run => ({ ...run })),
      created: [],
      newlyConsumed: [],
      cells: this.#pool.inspect().cells.map(row => ({ active: row.id !== -1, fields: row })),
      operations: [],
      goalStarts: new Map(),
      noStackPins: [],
      dispatched: [],
      phase: 'preparing',
      finalized: false,
    }
    this.#drafts.set(draft, work)
    this.#pending.add(work)
    // Reservation cleanup only. The late barrier owns pool/binding writes;
    // final RuntimeReferences independently owns an already joined CaptureWork.
    draft.enlist({
      preflightApply: () => this.#before(work),
      apply() {},
      rollback: () => {
        if (!work.finalized) this.#release(work, 'undone')
      },
      publish: () => {
        if (!work.finalized) this.#release(work, 'published')
      },
      discard: () => {
        if (!work.finalized || work.phase !== 'applied')
          this.#release(work, work.phase === 'published' ? 'published' : 'discarded')
      },
    })
    return work
  }
  #operation<T>(draft: ScriptTransactionDraft, action: () => T): T {
    this.#live()
    assertDraft.call(this.#options.scripts.engine, draft)
    return draft.guard(action)
  }
  #before(work: Work): void {
    this.#live()
    check(
      this.#pending.has(work) &&
        work.revision === this.#revision &&
        (work.phase === 'preparing' || work.phase === 'sealed'),
      'prepared world revision expired',
    )
    check(
      work.dispatched.every(state => state.completed),
      'timer callback did not complete through its actual run owner',
    )
    for (const origin of work.origins) {
      this.#source(origin)
      readOriginalItemSpellOrigin(origin.provenance, this.#options.merchant)
      this.#actor(origin.parent, true)
      this.#actor(origin.target, true)
    }
    for (const pin of work.noStackPins) this.#actor(pin, false)
    if (work.captures) assertCaptures.call(this.#options.references, work.captures)
  }
  #release(work: Work, phase: Work['phase']): void {
    if (!this.#pending.has(work)) return
    if (work.phase === 'failed') return fail('failed rollback retains the world barrier')
    if (work.captures) {
      discardCaptures.call(this.#options.references, work.captures)
      delete work.captures
    }
    work.phase = phase
    this.#pending.delete(work)
    const draft = work.draft.deref()
    if (draft) this.#drafts.delete(draft)
  }
  #append(
    work: Work,
    rows: readonly { handle: OriginalObjectHandle; previousSaved: Uint8Array }[],
  ): readonly OriginalSpellRunReference[] {
    const previous = work.captures,
      next = captures.call(this.#options.references, rows, previous)
    work.captures = next
    if (previous) discardCaptures.call(this.#options.references, previous)
    return next.references.slice(next.references.length - rows.length)
  }
  captureUiItemUsed(
    item: ItemEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): readonly AuthorityOriginalSpellInvocation[] {
    return this.#operation(draft, () => {
      const work = this.#work(draft),
        o = this.#options,
        view = itemView.call(o.ownership, item.sourcePath, draft)
      check(item.base.type === 'Food', 'source-v1 currently admits only genuine Food')
      check(
        view?.entity === item && !view.destroyed && view.parent === o.player.sourcePath && view.projectedInventory,
        'UI source must be genuinely held by this player',
      )
      check(
        draft.attachmentBinding(`${item.sourcePath}#1`) === null,
        'source-v1 requires the current Use attachment to be null',
      )
      const pose = draft.stationaryObjectPose(item.sourcePath)
      check(
        pose.mapId === item.map.id &&
          pose.location[0] === item.base.location.x &&
          pose.location[1] === item.base.location.y,
        'source LOCATION has pending travel',
      )
      const facet = itemFacet.call(o.merchant, item)
      check(facet, 'source item has no genuine spell metadata')
      const facts = readOriginalItemSpellSource(facet, item),
        sourcePin = this.#pin(item, false),
        parent = this.#pin(o.player, true),
        targetPin = this.#pin(target, true),
        provenance = captureOrigin.call(o.merchant, facet, { references: o.references, manager: o.manager })
      check(
        [item.base.location.x, item.base.location.y].every(n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff),
        'source LOCATION requires exact DWORDs',
      )
      const location = Object.freeze({ low: item.base.location.y, high: item.base.location.x }),
        result: AuthorityOriginalSpellInvocation[] = []
      for (const id of facts.slots) {
        if (id === 10000) break
        const definition = o.content.definition(id)
        check(definition, 'reached source spell definition is unsupported')
        // Source150 Item_Used explicitly selects the supplied extra target.
        // Definition/actor membership does not implement its native predicate.
        const origin: Origin = Object.freeze({
          item: sourcePin,
          parent,
          target: targetPin,
          facet,
          provenance,
          definition,
          sourceLocation: location,
        })
        const token: AuthorityOriginalSpellInvocation = Object.freeze({ profile: 'authority-original-item-used-v1' })
        this.#invocations.set(token, { work, origin, admitted: false })
        work.origins.push(origin)
        result.push(token)
      }
      return Object.freeze(result)
    })
  }
  readInvocation(
    token: AuthorityOriginalSpellInvocation,
    draft: ScriptTransactionDraft,
  ): Omit<AuthorityOriginalSpellGoalReading, 'record'> {
    return this.#operation(draft, () => {
      const work = this.#work(draft),
        invocation = this.#invocations.get(token)
      check(invocation?.work === work, 'foreign, cloned or expired invocation')
      const origin = invocation.origin,
        source = this.#source(origin)
      return Object.freeze({
        definition: origin.definition,
        source,
        parent: this.#actor(origin.parent, true),
        target: this.#actor(origin.target, true),
      })
    })
  }
  stageAdmittedRun(token: AuthorityOriginalSpellInvocation, draft: ScriptTransactionDraft): AuthorityOriginalSpellRun {
    return this.#operation(draft, () => {
      const run = this.tryStageAdmittedRun(token, draft)
      check(run, 'native run pool exhausted')
      return run
    })
  }
  /** Native allocation refusal is an ordinary Item_Used outcome. It does not
   * poison the draft, capture references or refund a later ConsumeFood. */
  tryStageAdmittedRun(
    token: AuthorityOriginalSpellInvocation,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSpellRun | null {
    return this.#operation(draft, () => {
      const work = this.#work(draft),
        invocation = this.#invocations.get(token)
      check(invocation?.work === work && !invocation.admitted, 'invocation already admitted, foreign or expired')
      this.readInvocation(token, draft)
      check(
        invocation.origin.definition.id === 150 || (invocation.origin.definition.id === 189 && this.#options.timed),
        'timed189 run allocation requires its actual lifetime owner',
      )
      const slot = work.cells.findIndex(row => !row.active)
      if (slot < 0) return null
      const origin = invocation.origin
      check(origin.item, 'invocation source capability expired')
      const previous = work.cells[slot]!.fields,
        refs = this.#append(work, [
          { handle: origin.item.handle, previousSaved: saved(previous.source) },
          { handle: origin.parent.handle, previousSaved: saved(previous.parent) },
          { handle: origin.target.handle, previousSaved: saved(previous.target) },
          { handle: NULL, previousSaved: saved(previous.attacker) },
        ])
      const runToken: AuthorityOriginalSpellRun = Object.freeze({ profile: 'authority-original-spell-run-v1' })
      const run: Run = {
        token: runToken,
        origin,
        slot,
        allocation: work.created.length,
        retired: false,
        consumed: false,
        lifetime: origin.definition.id === 189 ? lifetime({ startedAtGameMs: null, deadline: null, timers: [] }) : null,
        fields: Object.freeze({
          definitionId: origin.definition.id,
          action: 0,
          flags: 1,
          sourceType: 9,
          itemTriggerMask: 0x1000,
          source: refs[0]!,
          parent: refs[1]!,
          target: refs[2]!,
          attacker: refs[3]!,
          sourceLocation: origin.sourceLocation,
          objectList: Object.freeze([]),
          summonedList: Object.freeze([]),
        }),
      }
      work.cells[slot] = { active: true, fields: run.fields }
      work.operations.push({ kind: 'allocate', expectedSlot: slot, fields: run.fields })
      invocation.admitted = true
      work.runs.push(run)
      work.created.push(run)
      this.#tickets.set(runToken, run)
      return runToken
    })
  }
  stageConsumed(item: ItemEntity, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const work = this.#work(draft),
        source = this.#pin(item, false)
      //4574D0 visits pool order, matches SOURCE or PARENT and recovers all
      // native455820 slots before457530 captures only a NULL SOURCE.
      const matches = work.runs
        .filter(
          run =>
            !run.retired &&
            (same(run.fields.source.currentHandle, source.handle) ||
              same(run.fields.parent.currentHandle, source.handle)),
        )
        .sort((a, b) => a.slot - b.slot)
      for (const run of matches) {
        check(
          run.fields.objectList.length === 0 && run.fields.summonedList.length === 0,
          'target-list recovery requires the genuine native recovery host',
        )
        this.#actor(run.origin.parent, true)
        this.#actor(run.origin.target, true)
        if (!run.consumed) this.#source(run.origin)
        const [reference] = this.#append(work, [{ handle: NULL, previousSaved: saved(run.fields.source) }])
        if (!run.consumed) work.newlyConsumed.push(run)
        run.fields = Object.freeze({ ...run.fields, source: reference!, sourceType: -1 })
        run.consumed = true
        work.cells[run.slot] = { active: true, fields: run.fields }
        work.operations.push({ kind: 'replace', key: run.key ?? { allocation: run.allocation! }, fields: run.fields })
      }
    })
  }
  /**453410 over this genuine same-draft bank. The numeric result is a native
   * slot observation, not a capability to mutate the matching run. Source
   * detachment and current End actions do not erase an active match. */
  findNoStack(
    excluded: AuthorityOriginalSpellRun | null,
    definitionId: number,
    target: AuthorityEntity | null,
    draft: ScriptTransactionDraft,
  ): number | null {
    return this.#operation(draft, () => {
      const work = this.#work(draft)
      check(
        Number.isInteger(definitionId) && definitionId >= 0 && definitionId < 223,
        'native definition identity required',
      )
      const omitted =
        excluded === null
          ? null
          : work.runs.find(run => run.token === excluded && !run.retired && this.#tickets.has(excluded))
      check(excluded === null || omitted, 'foreign, cloned, retired or expired excluded run')
      if (target === null) return null
      const pin = this.#pin(target, false),
        cells = work.cells,
        o = this.#options
      check(work.noStackPins.length < 512, 'bounded NoStack subject reservations required')
      work.noStackPins.push(pin)
      const selected = () => {
        check(
          this.#drafts.get(draft) === work &&
            work.phase === 'preparing' &&
            work.revision === this.#revision &&
            this.#pending.has(work),
          'NoStack bank invocation expired',
        )
        this.#actor(pin, false)
        assertDraft.call(o.scripts.engine, draft)
      }
      const fields = (slot: number) => {
        selected()
        check(
          Number.isInteger(slot) && slot >= 0 && slot < 512 && cells === work.cells,
          'actual NoStack physical slot required',
        )
        return cells[slot]!
      }
      const result = findOriginalSpellNoStack(
        {
          flags: slot => fields(slot).fields.flags,
          target: slot => fields(slot).fields.target.currentHandle,
          definitionId: slot => fields(slot).fields.definitionId,
          runId: slot => (fields(slot).active ? slot : -1),
          definitionFlags: id => {
            selected()
            const definition = o.content.definition(id)
            check(definition, 'NoStack fallback reached an unsupported native definition')
            return definition.flags
          },
          parent: slot => fields(slot).fields.parent.currentHandle,
        },
        omitted?.slot ?? -1,
        definitionId,
        pin.handle,
      )
      selected()
      return result
    })
  }
  stageRetire(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const work = this.#work(draft),
        run = work.runs.find(row => row.token === token)
      check(run && !run.retired, 'foreign, cloned or retired run')
      run.retired = true
      if (run.lifetime) {
        draft.cancelOriginalSpellEvents(run.slot, 1)
        run.lifetime = Object.freeze({
          ...run.lifetime,
          timers: Object.freeze(run.lifetime.timers.filter(row => row.mode !== 1)),
        })
        check(run.lifetime.timers.length === 0, 'retirement still owns an interrupt timer')
      }
      work.cells[run.slot] = { active: false, fields: retiredFields(run.fields) }
      work.operations.push({ kind: 'retire', target: run.key ?? { allocation: run.allocation! } })
    })
  }
  #timedRun(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): { work: Work; run: Run } {
    const work = this.#work(draft),
      run = work.runs.find(row => row.token === token)
    check(
      this.#options.timed &&
        run &&
        !run.retired &&
        run.origin.definition.id === 189 &&
        run.lifetime &&
        this.#tickets.has(token),
      'actual189 run lifetime owner required',
    )
    this.readStagedRun(token, draft)
    return { work, run }
  }
  #replace(work: Work, run: Run, fields: OriginalSpellRunFields): void {
    run.fields = Object.freeze(fields)
    work.cells[run.slot] = { active: true, fields: run.fields }
    work.operations.push({ kind: 'replace', key: run.key ?? { allocation: run.allocation! }, fields: run.fields })
  }
  #aptitude(actor: AuthorityEntity, draft: ScriptTransactionDraft): number {
    const timed = this.#options.timed!
    this.#pin(actor, true)
    const terms = readAuthorityResourceSourceAptitudeTerms(this.#options.resources, actor, draft)
    return evaluateOriginalSourceAptitude(terms, () => {
      const pose = draft.stationaryObjectPose(actor === this.#options.player ? actor.id : actor.sourcePath)
      check(pose.mapId === this.#options.map.id, 'spell aptitude left its current map')
      return readOriginalRouteTerrainAptitudeAdjustment(timed.terrain, pose.mapId, [pose.location[0], pose.location[1]])
    })
  }
  /**453FA0 fixed189 branch. Writes End/unresistable before fresh parent/target
   * stat reads, then performs4548D0's all-mode duplicate search. The result
   * reports successful enqueue; false requires the caller's normal retirement. */
  stageDuration(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): boolean {
    return this.#operation(draft, () => {
      const { work, run } = this.#timedRun(token, draft),
        read = this.readStagedRun(token, draft),
        old = run.fields
      check(
        run.consumed && old.action === 0 && old.flags === 5 && run.lifetime!.deadline === null,
        'processed consumed189 Begin required',
      )
      this.#replace(work, run, { ...old, action: 2 })
      this.#replace(work, run, { ...run.fields, flags: 0x15 })
      const parent = this.#aptitude(read.parent, draft),
        target = this.#aptitude(read.target, draft),
        plan = planOriginalFixedTechnologyDuration({
          runId: run.slot,
          action: 0,
          flags: 5,
          triggerCounter: 0,
          period: 60,
          parentAptitude: parent,
          targetAptitude: target,
        })
      check(
        plan && plan.delayMilliseconds === 480000,
        'selected Source duration must retain its exact480000ms interval',
      )
      const existing = draft.originalSpellEvents(run.slot)
      check(
        existing.length === run.lifetime!.timers.length &&
          existing.every(row =>
            run.lifetime!.timers.some(
              owned => owned.id === row.id && owned.dueMs === row.dueMs && owned.mode === row.event.mode,
            ),
          ),
        'unissued event reached the run lifetime owner',
      )
      if (existing.length) return false
      const startedAtGameMs = draft.gameClockMs(),
        deadline = originalSpellScheduledDeadline(
          readOriginalCalendarDateTimeAtElapsed(this.#options.timed!.calendar, startedAtGameMs),
          plan.delayMilliseconds,
        ),
        id = draft.enqueueHostEvent(
          { kind: 'original-spell', nativeType: 5, holderId: null, runId: run.slot, mode: 1 },
          plan.delayMilliseconds,
        )
      run.lifetime = lifetime({
        startedAtGameMs,
        deadline,
        timers: [{ id, dueMs: startedAtGameMs + plan.delayMilliseconds, mode: 1 }],
      })
      return true
    })
  }
  /**4571E0 ordinary enqueue after a processed rejected Begin. Repeated calls
   * are distinct; they do not refresh the old run or write native+148. */
  stageRejectedBegin(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const { run } = this.#timedRun(token, draft)
      check(
        run.consumed && run.fields.action === 0 && run.fields.flags === 5 && run.lifetime!.deadline === null,
        'processed rejected189 Begin required',
      )
      const id = draft.enqueueHostEvent(
        { kind: 'original-spell', nativeType: 5, holderId: null, runId: run.slot, mode: 2 },
        1000,
      )
      run.lifetime = lifetime({
        ...run.lifetime,
        timers: [...run.lifetime!.timers, { id, dueMs: draft.gameClockMs() + 1000, mode: 2 }],
      })
    })
  }
  /** Authenticate the actual popped scheduler row before consulting its run.
   * Duplicate native payloads remain distinguishable by issued event identity. */
  beginTimerDispatch(
    event: Readonly<ScriptSpellEvent>,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSpellTimerDispatch {
    return this.#operation(draft, () => {
      const selected = readScriptHostEventDispatch(this.#options.scripts.engine, draft, event)
      check(
        event.kind === 'original-spell' &&
          event.nativeType === 5 &&
          event.holderId === null &&
          (event.mode === 1 || event.mode === 2),
        'selected189 type5 mode required',
      )
      const work = this.#work(draft),
        run = work.runs.find(row => !row.retired && row.slot === event.runId && row.lifetime !== null),
        timing = run?.lifetime
      check(
        run && timing && run.origin.definition.id === 189 && run.consumed,
        'dispatched event has no actual189 lifetime owner',
      )
      const issued = timing.timers.find(row => row.id === selected.id)
      check(
        issued && issued.dueMs === selected.dueMs && issued.mode === event.mode && issued.dueMs <= draft.gameClockMs(),
        'dispatched timer differs from issued request',
      )
      this.readStagedRun(run.token, draft)
      let action: 2 | 4
      if (event.mode === 1) {
        check(
          run.fields.action === 2 && run.fields.flags === 0x15 && timing.startedAtGameMs !== null,
          'actual duration End required',
        )
        action = 2
      } else {
        check(
          run.fields.action === 0 && run.fields.flags === 5 && timing.deadline === null,
          'actual rejected Begin required',
        )
        const effects = run.origin.definition.effects
        check(
          originalSpellInterruptedAction(
            run.fields.action,
            effects.filter(e => e.actionIndex === 0).length,
            effects.filter(e => e.actionIndex === 2).length,
          ) === 4,
          'rejected189 must select empty EndCallback',
        )
        action = 4
        this.#replace(work, run, { ...run.fields, action })
      }
      const remaining = event.mode === 2 ? [] : timing.timers.filter(row => row.id !== selected.id)
      if (event.mode === 2) draft.cancelOriginalSpellEvents(run.slot)
      run.lifetime = lifetime({ ...timing, timers: remaining })
      work.noStackPins.push(run.origin.parent, run.origin.target)
      const claim: AuthorityOriginalSpellTimerDispatch = Object.freeze({}) as AuthorityOriginalSpellTimerDispatch,
        state: TimerDispatch = {
          owner: new WeakRef(this),
          work,
          run,
          event,
          id: selected.id,
          dueMs: selected.dueMs,
          action,
          processed: false,
          completed: false,
        }
      timerDispatches.set(claim, state)
      work.dispatched.push(state)
      return claim
    })
  }
  #dispatch(claim: AuthorityOriginalSpellTimerDispatch, draft: ScriptTransactionDraft): TimerDispatch {
    const state = timerDispatches.get(claim),
      work = this.#work(draft)
    check(
      state?.owner.deref() === this &&
        state.work === work &&
        !state.completed &&
        work.dispatched.includes(state) &&
        !state.run.retired,
      'foreign, completed or expired timer dispatch',
    )
    const current = readScriptHostEventDispatch(this.#options.scripts.engine, draft, state.event)
    check(current.id === state.id && current.dueMs === state.dueMs, 'timer callback invocation changed')
    return state
  }
  readTimerDispatch(
    claim: AuthorityOriginalSpellTimerDispatch,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalSpellStagedReading & { readonly token: AuthorityOriginalSpellRun } {
    return this.#operation(draft, () => {
      const token = this.#dispatch(claim, draft).run.token
      return Object.freeze({ ...this.readStagedRun(token, draft), token })
    })
  }
  stageTimerProcessing(claim: AuthorityOriginalSpellTimerDispatch, action: 2 | 4, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const state = this.#dispatch(claim, draft)
      check(action === state.action && !state.processed, 'timer processing action changed or repeated')
      this.#replace(state.work, state.run, { ...state.run.fields, action })
      this.#replace(state.work, state.run, { ...state.run.fields, flags: (state.run.fields.flags | 4) >>> 0 })
      state.processed = true
    })
  }
  finishTimerDispatch(claim: AuthorityOriginalSpellTimerDispatch, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const state = this.#dispatch(claim, draft)
      check(state.processed && state.run.fields.action === state.action, 'timer action was not processed')
      //453FA0's empty EndCallback writes final action2 before normal retirement.
      if (state.action === 4) this.#replace(state.work, state.run, { ...state.run.fields, action: 2 })
      this.stageRetire(state.run.token, draft)
      state.completed = true
    })
  }
  #validateTimers(runs: readonly Run[], events: readonly ScheduledScriptSpellEvent[], clockGameMs: number): void {
    const expected = new Map<string, { slot: number; dueMs: number; mode: 1 | 2 }>()
    for (const run of runs) {
      if (run.retired) continue
      const timing = run.lifetime
      check((run.origin.definition.id === 189) === (timing !== null), 'run lifetime/definition mismatch')
      if (!timing) continue
      check(this.#options.timed, 'actual run lifetime owner required')
      if (timing.startedAtGameMs !== null) {
        check(
          timing.startedAtGameMs <= clockGameMs && run.consumed && run.fields.action === 2 && run.fields.flags === 0x15,
          'timed189 phase/clock differs',
        )
        const deadline = originalSpellScheduledDeadline(
          readOriginalCalendarDateTimeAtElapsed(this.#options.timed.calendar, timing.startedAtGameMs),
          480000,
        )
        check(
          timing.deadline &&
            deadline.days === timing.deadline.days &&
            deadline.milliseconds === timing.deadline.milliseconds,
          'native deadline output differs',
        )
      } else
        check(run.fields.action === 0 && (run.fields.flags === 1 || run.fields.flags === 5), 'pending189 phase differs')
      const duration = timing.timers.filter(row => row.mode === 1)
      check(
        timing.startedAtGameMs === null ? duration.length === 0 : duration.length === 1,
        'timed189 requires its issued duration event',
      )
      for (const row of timing.timers) {
        check(
          !expected.has(row.id) &&
            (row.mode === 1
              ? row.dueMs === timing.startedAtGameMs! + 480000
              : run.fields.action === 0 && run.fields.flags === 5 && timing.deadline === null),
          'issued timer phase/deadline differs',
        )
        expected.set(row.id, { slot: run.slot, dueMs: row.dueMs, mode: row.mode })
      }
      if (run.fields.flags === 5)
        check(
          timing.timers.some(row => row.mode === 2),
          'processed189 Begin has no lifetime outcome',
        )
    }
    check(events.length === expected.size, 'unissued or missing timer at actual run lifetime owner')
    for (const event of events) {
      const row = expected.get(event.id)
      check(
        row &&
          event.event.kind === 'original-spell' &&
          event.event.nativeType === 5 &&
          event.event.holderId === null &&
          row.slot === event.event.runId &&
          row.mode === event.event.mode &&
          row.dueMs === event.dueMs,
        'timer does not match its actual run lifetime owner',
      )
    }
  }
  validateTimerQueue(draft: ScriptTransactionDraft): void {
    this.#live()
    const work = this.#drafts.get(draft)
    check(
      !work || work.dispatched.every(state => state.completed),
      'timer callback did not complete through its actual run owner',
    )
    this.#validateTimers(
      work?.runs ?? this.#runs,
      readScriptFinalizingSpellEvents(this.#options.scripts.engine, draft),
      finalizingClock.call(this.#options.scripts.engine, draft),
    )
  }
  /** Actual Begin writes action0 before setting processing flag4. The goal
   * host still owns admission, target validation and component execution. */
  stageBegin(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const work = this.#work(draft),
        run = work.runs.find(row => row.token === token)
      check(run && !run.retired && this.#tickets.has(token), 'foreign, cloned, retired or expired staged run')
      this.readStagedRun(token, draft)
      for (const fields of [
        Object.freeze({ ...run.fields, action: 0 }),
        Object.freeze({ ...run.fields, action: 0, flags: (run.fields.flags | 4) >>> 0 }),
      ]) {
        run.fields = fields
        work.cells[run.slot] = { active: true, fields }
        work.operations.push({ kind: 'replace', key: run.key ?? { allocation: run.allocation! }, fields })
      }
    })
  }
  stageEnd(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): void {
    this.#operation(draft, () => {
      const work = this.#work(draft),
        run = work.runs.find(row => row.token === token)
      check(run && !run.retired && this.#tickets.has(token), 'foreign, cloned, retired or expired staged run')
      this.readStagedRun(token, draft)
      //451070 writes End action2, then4510F0 sets processing4 even when a
      // cancelled goal never entered Begin. Preserve both native writes.
      for (const fields of [
        Object.freeze({ ...run.fields, action: 2 }),
        Object.freeze({ ...run.fields, action: 2, flags: (run.fields.flags | 4) >>> 0 }),
      ]) {
        run.fields = fields
        work.cells[run.slot] = { active: true, fields }
        work.operations.push({ kind: 'replace', key: run.key ?? { allocation: run.allocation! }, fields })
      }
    })
  }
  /** Planned data for the genuine same-draft goal host. This is not a published
   * pool key, an admission receipt or an independent allocation capability. */
  readStagedRun(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): AuthorityOriginalSpellStagedReading {
    return this.#operation(draft, () => {
      const work = this.#work(draft),
        run = work.runs.find(row => row.token === token)
      check(run && !run.retired && this.#tickets.has(token), 'foreign, cloned, retired or expired staged run')
      const parent = this.#actor(run.origin.parent, true),
        target = this.#actor(run.origin.target, true)
      const source = run.consumed ? null : this.#source(run.origin)
      return Object.freeze({
        slot: run.slot,
        fields: run.fields,
        definition: run.origin.definition,
        source,
        parent,
        target,
      })
    })
  }
  /** Five distinct native notification captures for a newly queued goal. The
   * selected object-target invocation leaves its target LOCATION zero. Fresh
   * zero saved storage is this modern216-slot goal profile's explicit policy;
   * it is not copied from the spell run's retained native reference bytes. */
  captureGoalStart(token: AuthorityOriginalSpellRun, draft: ScriptTransactionDraft): OriginalSpellGoalStart {
    return this.#operation(draft, () => {
      const work = this.#work(draft),
        run = work.runs.find(row => row.token === token)
      check(run && !run.retired && this.#tickets.has(token), 'foreign, cloned, retired or expired staged run')
      this.readStagedRun(token, draft)
      readOriginalItemSpellOrigin(run.origin.provenance, this.#options.merchant)
      const existing = work.goalStarts.get(token)
      if (existing) return existing
      const refs = this.#append(
        work,
        [run.origin.parent.handle, run.origin.target.handle, NULL, NULL, NULL].map(handle => ({
          handle,
          previousSaved: new Uint8Array(40),
        })),
      )
      const result: OriginalSpellGoalStart = Object.freeze({
        objects: Object.freeze([refs[0]!, refs[1]!, refs[2]!, refs[3]!, refs[4]!] as const),
        spellRunId: run.slot,
        capturedTargetLocation: NULL,
      })
      work.goalStarts.set(token, result)
      return result
    })
  }
  captures(draft: ScriptTransactionDraft): AuthorityRuntimeCaptureBatch | undefined {
    this.#live()
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    this.#before(work)
    return work.captures
  }
  /** A queued Begin/End/retire can change the pool without another capture or
   * item transaction. The outer world finalizer must still join that prefix.
   * Like captures(), this is a private-key inspection after the engine revokes
   * draft mutation authority. Unknown/copied keys grant no work; an existing
   * candidate still has to pass its owner, phase and revision guards. */
  hasDraftOperations(draft: ScriptTransactionDraft): boolean {
    this.#live()
    const work = this.#drafts.get(draft)
    if (!work) return false
    this.#before(work)
    return work.operations.length !== 0
  }
  prepareFinalizedWorld(
    draft: ScriptTransactionDraft,
    references: PreparedRuntimeReferences,
    registry: ReadonlyMap<string, Entity>,
  ): PreparedAuthorityOriginalSpellRuns | undefined {
    this.#live()
    const work = this.#drafts.get(draft)
    if (!work) return undefined
    check(!work.finalized && work.phase === 'preparing', 'world participant already sealed')
    this.#before(work)
    const pool = this.#pool.prepareBatch(work.operations),
      before = this.#runs,
      after = Object.freeze(
        work.runs
          .filter(run => !run.retired)
          .map(run => {
            const key = run.key ?? pool.result.allocated[run.allocation!]!
            return { ...run, key }
          }),
      )
    const review = (phase: 'before' | 'installed') => {
      this.#live()
      check(this.#pending.has(work) && work.revision === this.#revision, 'run world candidate expired')
      if (work.captures) assertAuthorityRuntimeReferenceCapturesJoined(references, work.captures)
      for (const run of after) {
        readOriginalItemSpellOrigin(run.origin.provenance, this.#options.merchant, {
          references: this.#options.references,
          manager: this.#options.manager,
          registry,
          allocations: references.allocations,
          phase,
        })
        if (!run.consumed) check(run.origin.item && run.origin.facet, 'live run source capability expired')
        for (const pin of [
          run.origin.parent,
          run.origin.target,
          ...(!run.consumed && run.origin.item ? [run.origin.item] : []),
        ]) {
          const actor = pin.actor.deref()
          check(actor && pin.lease.isCurrent(), 'prepared run allocation expired')
          const member = readAuthorityRuntimeReferenceCandidateMember(
            references.allocations,
            this.#options.references,
            this.#options.manager,
            registry,
            actor,
            phase,
          )
          check(
            member?.actor === actor &&
              member.row.active &&
              member.row.key === pin.key &&
              member.row.incarnation === pin.incarnation &&
              same(member.row.handle, pin.handle),
            'run allocation candidate differs from captured prefix',
          )
          if (pin === run.origin.parent || pin === run.origin.target)
            readAuthorityResourceActor(this.#options.resources, actor)
          else if (phase === 'before') {
            check(run.origin.facet, 'live source facet expired')
            readOriginalItemSpellSource(run.origin.facet, actor as ItemEntity)
          }
        }
      }
      if (phase === 'installed')
        for (const run of work.newlyConsumed)
          if (!run.retired) {
            const pin = run.origin.item,
              item = pin?.actor.deref(),
              view = item && itemView.call(this.#options.ownership, item.sourcePath)
            check(
              pin && item && pin.lease.isCurrent() && view?.entity === item && view.destroyed,
              'ConsumeFood source destruction was not committed',
            )
          }
    }
    work.finalized = true
    work.phase = 'sealed'
    let blocked: Error | null = null
    const current = () => {
      if (blocked) throw blocked
    }
    const stop = (error: unknown): never => {
      blocked ??= error instanceof Error ? error : new Error('Original spell run rollback failed')
      work.phase = 'failed'
      throw blocked
    }
    const preflightRollback = () => {
      current()
      try {
        if (work.phase === 'applied') {
          review('installed')
          pool.preflightRollback()
        } else check(work.phase === 'sealed', 'run undo is terminal')
      } catch (error) {
        stop(error)
      }
    }
    const rollback = () => {
      current()
      if (work.phase === 'undone' || work.phase === 'discarded') return
      preflightRollback()
      try {
        if (work.phase === 'applied') {
          pool.rollback()
          this.#runs = before
          this.#revision++
        } else pool.rollback()
        this.#release(work, 'undone')
      } catch (error) {
        stop(error)
      }
    }
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => {
        current()
        this.#before(work)
        review('before')
        pool.preflightApply()
      },
      apply: () => {
        current()
        review('installed')
        pool.apply()
        this.#runs = after
        work.phase = 'applied'
      },
      preflightRollback,
      rollback,
      publish: () => {
        current()
        check(work.phase === 'applied', 'unapplied run publication')
        pool.publish()
        this.#revision++
        this.#release(work, 'published')
      },
      discard: () => {
        current()
        check(work.phase !== 'failed' && work.phase !== 'applied', 'applied/failed run participant cannot discard')
        pool.discard()
        this.#release(work, 'discarded')
      },
    })
  }
  snapshot(): AuthorityOriginalSpellRunsSnapshot {
    this.#live()
    check(this.#pending.size === 0 && this.#restoring === null, 'cannot save prepared spell work')
    const pool = this.#pool.snapshot()
    check(pool.activeCount === this.#runs.length, 'run bindings differ from modeled pool')
    const runs = this.#runs
      .slice()
      .sort((a, b) => a.slot - b.slot)
      .map(run => {
        check(run.key && this.#pool.read(run.key).id === run.slot, 'run pool binding expired')
        this.#actor(run.origin.parent, true)
        this.#actor(run.origin.target, true)
        if (!run.consumed) this.#source(run.origin)
        const origin = readOriginalItemSpellOrigin(run.origin.provenance, this.#options.merchant).snapshot
        return Object.freeze({
          slot: run.slot,
          consumed: run.consumed,
          origin,
          parent: pinIdentity(run.origin.parent),
          target: pinIdentity(run.origin.target),
          lifetime: run.lifetime,
        })
      })
    return Object.freeze({
      version: 2,
      profile: 'authority-original-spell-runs-v2',
      contentIdentity: this.#options.content.identity,
      pool,
      runs: Object.freeze(runs),
    })
  }
  /** Authenticate a modern pending-run image against the SAME reference and
   * resource candidates as the outer checkpoint. Source history never grants
   * a live item; a consumed run retains only its historical origin capability. */
  prepareRestore(
    input: unknown,
    context: AuthorityOriginalSpellRunRestoreContext,
  ): PreparedAuthorityOriginalSpellRunRestore {
    this.#live()
    check(this.#pending.size === 0 && this.#restoring === null, 'another prepared spell transaction is outstanding')
    const o = this.#options,
      saved = data(input, ['version', 'profile', 'contentIdentity', 'pool', 'runs'])
    check(
      saved.version === 2 &&
        saved.profile === 'authority-original-spell-runs-v2' &&
        saved.contentIdentity === o.content.identity,
      'checkpoint spell identity differs',
    )
    const image = readOriginalSpellRunsSnapshot(saved.pool),
      candidateRows = readAuthorityRuntimeReferenceCandidate(
        context.references.allocations,
        o.references,
        o.manager,
        context.registry,
      ),
      byKey = new Map(candidateRows.map(row => [row.row.key, row])),
      bindings = rows(saved.runs)
    // Validate even an empty image's resource capability before accepting it.
    readAuthorityResourceActor(o.resources, o.player, undefined, context.resources)
    check(
      image.cells.every(cell => cell.id !== -1 || cell.flags === 0),
      'inactive run retains impossible native active flags',
    )
    check(bindings.length === image.activeCount, 'every active run requires an exact origin binding')
    const sourceContext = (phase: OriginalItemSpellOriginContext['phase']): OriginalItemSpellOriginContext => ({
      references: o.references,
      manager: o.manager,
      registry: context.registry,
      allocations: context.references.allocations,
      ...(context.universe ? { universe: context.universe } : {}),
      phase,
    })
    const pin = (identity: AuthorityOriginalSpellSavedActor, reference: OriginalSpellRunReference): ActorPin => {
      const member = byKey.get(identity.key),
        actor = member?.actor
      check(
        member?.row.active &&
          actor &&
          member.row.incarnation === identity.incarnation &&
          same(member.row.handle, identity.handle) &&
          same(reference.currentHandle, identity.handle) &&
          compareOriginalObjectIds(
            Buffer.from(reference.saved.rawObjectId, 'hex'),
            Buffer.from(member.row.currentObjectId, 'hex'),
          ) === 0,
        'saved actor reference is stale or belongs to another allocation',
      )
      readAuthorityResourceActor(o.resources, actor, undefined, context.resources)
      const lease = allocation.call(o.manager, actor as unknown as Entity)
      check(lease.isCurrent(), 'restored resource actor has no current lease')
      return Object.freeze({ actor: new WeakRef(actor), lease, ...identity })
    }
    const planned: Run[] = [],
      occupied = new Set<number>()
    for (const value of bindings) {
      const row = data(value, ['slot', 'consumed', 'origin', 'parent', 'target', 'lifetime'])
      check(
        typeof row.slot === 'number' &&
          Number.isInteger(row.slot) &&
          row.slot >= 0 &&
          row.slot < 512 &&
          !occupied.has(row.slot) &&
          typeof row.consumed === 'boolean',
        'saved run slot or consumption state invalid',
      )
      const cell = image.cells[row.slot]!
      check(
        cell.id === row.slot &&
          (cell.definitionId === 150 || (cell.definitionId === 189 && o.timed)) &&
          (cell.action === 0 || cell.action === 2) &&
          (cell.flags === 1 || cell.flags === 5 || (cell.definitionId === 189 && cell.flags === 0x15)) &&
          cell.itemTriggerMask === 0x1000 &&
          cell.objectList.length === 0 &&
          cell.summonedList.length === 0 &&
          same(cell.attacker.currentHandle, NULL) &&
          cell.attacker.saved.rawObjectId.slice(0, 4) === '0000' &&
          same(cell.attacker.saved.location, NULL) &&
          cell.attacker.saved.mapId === 0,
        'saved run requires an unsupported native phase, list or attacker context',
      )
      const provenance = restoreOrigin.call(o.merchant, row.origin, sourceContext('before')),
        originReading = readOriginalItemSpellOrigin(provenance, o.merchant, sourceContext('before')),
        history = originReading.snapshot,
        sourceMember = byKey.get(history.reference.key)
      check(
        history.reference.type === 'Food' &&
          originReading.facts.slots
            .slice(0, originReading.facts.slots.indexOf(10000) < 0 ? 5 : originReading.facts.slots.indexOf(10000))
            .includes(cell.definitionId) &&
          sourceMember,
        'saved source origin does not supply this item spell',
      )
      const definition = o.content.definition(cell.definitionId)
      check(definition, 'saved source definition unavailable')
      let item: ActorPin | null = null,
        facet: OriginalItemSpellSource | null = null
      if (row.consumed) {
        check(
          !context.destroyedSourceIds || context.destroyedSourceIds.has(history.sourceId),
          'consumed source is absent from validated ownership tombstones',
        )
        check(
          cell.sourceType === -1 &&
            same(cell.source.currentHandle, NULL) &&
            cell.source.saved.rawObjectId.slice(0, 4) === '0000' &&
            cell.source.saved.rawObjectId.slice(4) === sourceMember.row.currentObjectId.slice(4) &&
            same(cell.source.saved.location, NULL) &&
            cell.source.saved.mapId === 0,
          'consumed source fields differ from native NULL capture',
        )
      } else {
        const actor = sourceMember.actor
        check(
          cell.sourceType === 9 &&
            actor &&
            sourceMember.row.active &&
            same(cell.source.currentHandle, sourceMember.row.handle) &&
            compareOriginalObjectIds(
              Buffer.from(cell.source.saved.rawObjectId, 'hex'),
              Buffer.from(sourceMember.row.currentObjectId, 'hex'),
            ) === 0,
          'live source reference expired',
        )
        const lease = allocation.call(o.manager, actor as unknown as Entity)
        check(lease.isCurrent(), 'live restored source allocation expired')
        item = Object.freeze({
          actor: new WeakRef(actor),
          lease,
          key: sourceMember.row.key,
          incarnation: sourceMember.row.incarnation,
          handle: sourceMember.row.handle,
        })
        facet = itemFacet.call(o.merchant, actor as ItemEntity, context.universe)
        check(facet, 'live source no longer has genuine item-spell metadata')
      }
      const parent = pin(actorIdentity(row.parent), cell.parent),
        target = pin(actorIdentity(row.target), cell.target),
        origin: Origin = Object.freeze({
          item,
          facet,
          provenance,
          parent,
          target,
          definition,
          sourceLocation: cell.sourceLocation,
        }),
        token: AuthorityOriginalSpellRun = Object.freeze({ profile: 'authority-original-spell-run-v1' }),
        { id: _id, ...fields } = cell
      check(parent.actor.deref() === o.player, 'source-v1 UI parent must be the controlled player')
      planned.push({
        token,
        origin,
        slot: row.slot,
        fields: Object.freeze(fields),
        retired: false,
        consumed: row.consumed,
        lifetime: lifetime(row.lifetime),
      })
      occupied.add(row.slot)
    }
    check(
      image.cells.every((cell, slot) => cell.id === -1 || occupied.has(slot)),
      'saved active slot omitted its binding',
    )
    check(
      context.scriptRestore || planned.every(run => run.lifetime === null),
      'actual prepared script queue required by run lifetime owner',
    )
    // The reader copies the genuine private candidate, not transaction.candidate
    // (a public diagnostic clone). The enclosing Script transaction retains its
    // own commit/revision barrier; these frozen rows are only its queue witness.
    const timerSource = context.scriptRestore
      ? readScriptPreparedSpellQueue(o.scripts.engine, context.scriptRestore)
      : null
    const reviewTimers = () =>
      this.#validateTimers(planned, timerSource?.events ?? [], timerSource?.clockMs ?? o.scripts.engine.clockMs)
    reviewTimers()
    const pool = this.#pool.prepareRestore(image),
      keys = new Map(pool.result.map(key => [key.slot, key])),
      before = this.#runs,
      after = Object.freeze(
        planned
          .sort((a, b) => a.slot - b.slot)
          .map(run => {
            const key = keys.get(run.slot)
            check(key, 'restored pool key missing')
            const next = { ...run, key }
            this.#tickets.set(run.token, next)
            return next
          }),
      ),
      ticket = Object.freeze({}),
      revision = this.#revision
    this.#restoring = ticket
    let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded' | 'failed' = 'prepared',
      blocked: Error | null = null
    const current = () => {
      this.#live()
      if (blocked) throw blocked
    }
    const stop = (error: unknown): never => {
      blocked ??= error instanceof Error ? error : new Error('Original spell restore rollback failed')
      phase = 'failed'
      throw blocked
    }
    const review = (which: 'before' | 'installed', poolInstalled = which === 'installed') => {
      current()
      check(
        this.#restoring === ticket && this.#revision === revision && this.#runs === (poolInstalled ? after : before),
        'prepared spell restore expired',
      )
      reviewTimers()
      const currentRows = new Map(
        readAuthorityRuntimeReferenceCandidate(
          context.references.allocations,
          o.references,
          o.manager,
          context.registry,
          which,
        ).map(member => [member.row.key, member]),
      )
      readAuthorityResourceActor(o.resources, o.player, undefined, context.resources)
      for (const run of after) {
        const history = readOriginalItemSpellOrigin(run.origin.provenance, o.merchant, sourceContext(which)).snapshot
        if (which === 'installed' && run.consumed) {
          const source = currentRows.get(history.reference.key)
          if (source?.row.active && source.actor) {
            const view = itemView.call(o.ownership, history.sourceId)
            check(
              view?.entity === source.actor && view.destroyed,
              'restored consumed source destruction was not committed',
            )
          }
        }
        for (const actorPin of [
          run.origin.parent,
          run.origin.target,
          ...(!run.consumed && run.origin.item ? [run.origin.item] : []),
        ]) {
          const actor = actorPin.actor.deref()
          check(actor && actorPin.lease.isCurrent(), 'restored run allocation expired')
          const member = readAuthorityRuntimeReferenceCandidateMember(
            context.references.allocations,
            o.references,
            o.manager,
            context.registry,
            actor,
            which,
          )
          check(
            member?.row.active &&
              member.row.key === actorPin.key &&
              member.row.incarnation === actorPin.incarnation &&
              same(member.row.handle, actorPin.handle),
            'restored run allocation candidate changed',
          )
          if (actorPin === run.origin.parent || actorPin === run.origin.target)
            readAuthorityResourceActor(o.resources, actor, undefined, context.resources)
        }
      }
    }
    const preflightRollback = () => {
      current()
      try {
        check(phase === 'prepared' || phase === 'applied', 'spell restore undo is terminal')
        if (phase === 'applied') {
          review('installed')
          pool.preflightRollback()
        } else
          check(
            this.#restoring === ticket && this.#revision === revision && this.#runs === before,
            'unapplied spell restore baseline expired',
          )
      } catch (error) {
        stop(error)
      }
    }
    const prepared: PreparedAuthorityOriginalSpellRunRestore = Object.freeze({
      rollbackBarrier: true,
      runs: Object.freeze(after.map(run => Object.freeze({ slot: run.slot, token: run.token }))),
      preflightApply: () => {
        current()
        check(phase === 'prepared', 'spell restore apply is terminal')
        review('before')
        pool.preflightApply()
      },
      apply: () => {
        current()
        check(phase === 'prepared', 'spell restore apply is terminal')
        // References/resources already installed, while this pool is still old.
        review('installed', false)
        pool.apply()
        this.#runs = after
        phase = 'applied'
      },
      preflightRollback,
      rollback: () => {
        current()
        if (phase === 'undone' || phase === 'discarded') return
        preflightRollback()
        try {
          pool.rollback()
          this.#runs = before
          this.#revision++
          phase = 'undone'
          this.#restoring = null
          restoreReaders.delete(prepared)
        } catch (error) {
          stop(error)
        }
      },
      publish: () => {
        current()
        check(phase === 'applied', 'unapplied spell restore publication')
        pool.publish()
        this.#revision++
        phase = 'published'
        this.#restoring = null
        restoreReaders.delete(prepared)
      },
      discard: () => {
        current()
        check(phase !== 'applied' && phase !== 'failed', 'applied/failed spell restore cannot discard')
        pool.discard()
        if (this.#restoring === ticket) this.#restoring = null
        if (phase !== 'published') phase = 'discarded'
        restoreReaders.delete(prepared)
      },
    })
    const readBindings = () => {
      check(phase === 'prepared' || phase === 'applied', 'spell restore reader is terminal')
      review(phase === 'prepared' ? 'before' : 'installed')
      return prepared.runs
    }
    restoreReaders.set(
      prepared,
      Object.freeze({
        owner: new WeakRef(this),
        bindings: readBindings,
        read: (token: AuthorityOriginalSpellRun) => {
          readBindings()
          const run = after.find(run => run.token === token)
          check(run && this.#tickets.has(token), 'foreign, cloned or expired restored run')
          return Object.freeze({ slot: run.slot, fields: run.fields })
        },
      }),
    )
    return prepared
  }
  pending(): readonly AuthorityOriginalSpellRun[] {
    this.#live()
    return Object.freeze(this.#runs.map(run => run.token))
  }
  readForGoal(token: AuthorityOriginalSpellRun): AuthorityOriginalSpellGoalReading {
    this.#live()
    const run = this.#runs.find(row => row.token === token)
    check(run?.key && this.#tickets.has(token), 'foreign, cloned, retired or uncommitted run')
    readOriginalItemSpellOrigin(run.origin.provenance, this.#options.merchant)
    const parent = this.#actor(run.origin.parent, true),
      target = this.#actor(run.origin.target, true),
      source = run.consumed ? null : this.#source(run.origin)
    return Object.freeze({
      definition: run.origin.definition,
      record: this.#pool.read(run.key),
      source,
      parent,
      target,
    })
  }
  dispose(): void {
    if (this.#disposed) return
    for (const work of this.#pending) if (work.captures) discardCaptures.call(this.#options.references, work.captures)
    this.#pending.clear()
    this.#restoring = null
    this.#runs = Object.freeze([])
    this.#pool.dispose()
    this.#disposed = true
    this.#scope = null
  }
}

const sourceGoalParentExcluded = AuthorityOriginalSpellRuns.prototype.assertSourceGoalParentExcluded
const noStackFind = AuthorityOriginalSpellRuns.prototype.findNoStack
const timerQueueValidate = AuthorityOriginalSpellRuns.prototype.validateTimerQueue
export function validateAuthorityOriginalSpellTimerQueue(
  owner: AuthorityOriginalSpellRuns,
  draft: ScriptTransactionDraft,
): void {
  Reflect.apply(timerQueueValidate, owner, [draft])
}
export function findAuthorityOriginalSpellNoStack(
  owner: AuthorityOriginalSpellRuns,
  ...args: Parameters<AuthorityOriginalSpellRuns['findNoStack']>
): number | null {
  return Reflect.apply(noStackFind, owner, args)
}
const sourceActorParticipationExcluded = AuthorityOriginalSpellRuns.prototype.assertSourceActorParticipationExcluded
export function assertAuthoritySourceSpellActorParticipationExcluded(
  owner: AuthorityOriginalSpellRuns,
  ...args: Parameters<AuthorityOriginalSpellRuns['assertSourceActorParticipationExcluded']>
): void {
  Reflect.apply(sourceActorParticipationExcluded, owner, args)
}
export function assertAuthoritySourceSpellGoalParentExcluded(
  owner: AuthorityOriginalSpellRuns,
  expected: Parameters<AuthorityOriginalSpellRuns['assertSourceGoalParentExcluded']>[0],
  actor: AuthorityEntity,
): void {
  sourceGoalParentExcluded.call(owner, expected, actor)
}

const sourceItemRemovalApply = Reflect.apply,
  sourceItemRemovalExcluded = AuthorityOriginalSpellRuns.prototype.assertSourceItemRemovalExcluded
export function assertAuthoritySourceSpellItemRemovalExcluded(
  owner: AuthorityOriginalSpellRuns,
  ...args: Parameters<AuthorityOriginalSpellRuns['assertSourceItemRemovalExcluded']>
): void {
  sourceItemRemovalApply(sourceItemRemovalExcluded, owner, args)
}
