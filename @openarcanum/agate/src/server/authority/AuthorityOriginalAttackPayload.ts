import type { OriginalRetreatPathResult } from './OriginalRetreatPath'
import { sourceNpcPortalTaskFlags } from './SourceNpcPortalApproach'
// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine, { assertScriptFinalizingDraft } from '../../shared/scripting/ScriptEngine'
import type Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import { readAuthorityOriginalNativeRegistration } from './AuthorityOriginalSpellWorld'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity } from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  assertAuthorityPendingProjectileReferenceOwner,
  readAuthorityPendingProjectileReference,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityPendingProjectileReference,
} from './AuthorityRuntimeReferences'
import type AuthorityOriginalSourceRestoreGeneration from './AuthorityOriginalSourceRestore'
import type { PreparedAuthorityOriginalSourceBinding } from './AuthorityOriginalSourceRestore'
import { readAuthorityOriginalAttackPayloadRestore } from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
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
} from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import {
  requestAuthorityOriginalAttackNative,
  executeAuthorityOriginalAttackNative,
  readAuthorityOriginalAttackNativePlanningWorldServices,
  readAuthorityOriginalAttackNativeProjectileRecipient,
  type AuthorityOriginalAttackPlanningCapture,
} from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalInventorySpeedGrant } from './AuthorityOriginalInventorySpeed'
// World/Speed pair through their defining routes after module initialization.
// An eager Speed value import would capture World routes during its own cycle.
type SpeedRoutes = Pick<
  typeof import('./AuthorityOriginalInventorySpeed'),
  | 'assertAuthorityOriginalInventorySpeedGrant'
  | 'retainAuthorityOriginalInventorySpeedGrant'
  | 'releaseAuthorityOriginalInventorySpeedGrant'
>
let speedRoutes: SpeedRoutes | null = null
function speed(): SpeedRoutes {
  if (!speedRoutes) {
    const m = require('./AuthorityOriginalInventorySpeed') as typeof import('./AuthorityOriginalInventorySpeed')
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
} from './OriginalAttackGoalRun'
import { ORIGINAL_FIDGET_GOAL_HEADER } from '../combat/OriginalFidget'
import { ORIGINAL_PROJECTILE_GOAL_HEADER } from '../combat/OriginalProjectileLifecycle'
import type { OriginalProjectileStart } from '../combat/OriginalRangedAttack'
import {
  initializeOriginalActorGoalData,
  createOriginalAttackRequestFrame,
  patchOriginalTurnGoalDirection,
  patchOriginalUseObjectGoalTarget,
  patchOriginalFleeGoalTarget,
  patchOriginalProjectileGoalOperands,
  patchOriginalProjectileGoalWeaponValue,
  type OriginalInitializedActorGoalData,
} from './OriginalActorGoalData'
import { requestOriginalQueuedTurn, createOriginalQueuedRunState } from './OriginalQueuedRun'
import {
  interruptOriginalActorGoalSlots,
  decideOriginalActorGoalInterrupt,
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
} from './OriginalActorGoalSlots'
import type {
  OriginalAnimationCellKey,
  OriginalAnimationCellView,
  OriginalAnimationDispatch,
  OriginalAnimationClock,
  OriginalAnimationPhysicalScratch,
} from './OriginalAnimationScheduler'
import type { OriginalAttackPayloadCheckpoint } from './OriginalNativeCombatCheckpoint'

declare const requestBrand: unique symbol, callbackBrand: unique symbol
export interface AuthorityOriginalAttackRequest {
  readonly [requestBrand]: true
}
export interface AuthorityOriginalAttackCallback {
  readonly [callbackBrand]: true
}
export type AuthorityOriginalAttackPort =
  | 'setUseRange'
  | 'copyUseTarget'
  | 'portalCanClose'
  | 'queuePortalAnimation'
  | 'portalUse'
  | 'portalValid'
  | 'portalPermissionProbe'
  | 'portalActorPermission'
  | 'portalPermissionFeedback'
  | 'portalPostUsePermission'
  | 'beginFidget'
  | 'updateFidget'
  | 'continueFidget'
  | 'debitFidget'
  | 'enableRunning'
  | 'planRunningLocation'
  | 'planFlee'
  | 'faceFleeTarget'
  | 'stopFleeAction'
  | 'targetValid'
  | 'continuation'
  | 'needsGetUp'
  | 'concealed'
  | 'inAttackRange'
  | 'nearTarget'
  | 'atTargetLocation'
  | 'pathPause'
  | 'updateAttack'
  | 'faceTarget'
  | 'selectAttack'
  | 'beginAttack'
  | 'release'
  | 'rangedTail'
  | 'standing'
  | 'finish'
  | 'repeatAttack'
  | 'cleanupRoot'
  | 'resetPathOnPop'
  | 'resetPathOnTerminate'
  | 'goalAdded'
  | 'goalRemoved'
  | 'rawInterruptMode'
  | 'afterInterrupt'
  | 'budgetInterrupt'
  | 'planNearObject'
  | 'planApproach'
  | 'approachSound'
  | 'usesRangedWeapon'
  | 'updateApproachTarget'
  | 'updateMoveTarget'
  | 'nextTileInterrupt'
  | 'moveUpdate'
  | 'sceneryContext'
  | 'classifyBlocker'
  | 'blockerInteractable'
  | 'moveBegin'
  | 'debitMotion'
  | 'interactionAllowed'
  | 'cleanupMotion'
  | 'planLocation'
  | 'selectPathTurn'
  | 'turnUpdate'
  | 'cleanupTurn'
  | 'updateLocationPath'
  | 'legacyNetworkFlags'
  | 'randomDelayMs'
export interface AuthorityOriginalAttackCommonGoal {
  readonly cell: OriginalAnimationCellView
  readonly flags: number
  readonly depth: number
  readonly rootGoal: number
  readonly currentGoal: number
}
export interface AuthorityOriginalAttackSchedulerWork {
  readonly clock: OriginalAnimationClock
  allocate(actorId: string, goal: OriginalAttackGoalFrame['goal']): OriginalAnimationCellView | null
  cell(key: OriginalAnimationCellKey): OriginalAnimationCellView
  readScratch(key: OriginalAnimationCellKey): OriginalAnimationPhysicalScratch
  stageScratch(key: OriginalAnimationCellKey, value: OriginalAnimationPhysicalScratch): void
  schedule(key: OriginalAnimationCellKey, dueNative: number): number
  cancelEvents(key: OriginalAnimationCellKey): number
  release(key: OriginalAnimationCellKey): void
  selected(): OriginalAnimationDispatch | null
  finishEvent(key: OriginalAnimationCellKey): void
}
export interface AuthorityOriginalAttackStep {
  readonly status: 'continued' | 'scheduled' | 'ended'
  readonly operation: string | number | null
}
export interface AuthorityOriginalAttackRequestReading {
  readonly actor: AuthorityEntity
  readonly target: AuthorityEntity | null
  readonly actorId: string
  readonly targetId: string | null
  readonly soundId: number
  readonly movement: Readonly<{
    location: Readonly<{ low: number; high: number }>
    value: number
    goalType: 4 | 7
  }> | null
  readonly idle: boolean
  readonly flee: boolean
  readonly useObject: AuthorityEntity | null
  readonly portalPermission: Readonly<{ portal: AuthorityEntity; rotation: number }> | null
  completePortalPermission(code: number): void
  readonly retreatDistance: number | null
  readonly equipmentKind: 'all' | 'weapon' | null
  completeEquipment(result: import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation): void
  completeRetreatPlanning(result: OriginalRetreatPathResult): void
  prepareFidgetGoal(actorId: string, goal: 2): object | null
  addFidgetGoal(value: object): 0 | 1
  isFidgeting(actorId: string): 0 | 1
  hasMainGoal(actorId: string): 0 | 1
  compatibleMovement(): object | null
  enableExistingRunning(goal: object): void
  movementLocation(goal: object): Readonly<{ low: number; high: number }>
  retargetMovement(goal: object, location: Readonly<{ low: number; high: number }>): void
  setMovementLocation(goal: object, location: Readonly<{ low: number; high: number }>): void
  setMovementValue(goal: object, value: number): void
  commonGoal(actorId: string): AuthorityOriginalAttackCommonGoal | null
  hasGoal(actorId: string, goal: number): boolean
  prepareGoal(actorId: string, goal: 4 | 7 | 18): object | null
  setGoalTarget(goal: object, targetId: string | null): void
  setGoalSound(goal: object, soundId: number): void
  goalConflicts(actorId: string, goal: object): 0 | 1
  canInterrupt(actorId: string, priority: 3, secondary: 0, forced: 0): 0 | 1
  clearActorGoal(actorId: string): void
  addGoal(goal: object): 0 | 1
  completeGoalAdd(goal: object): 0 | 1
  lastGoal(): AuthorityOriginalAttackCommonGoal | null
  setLastGoalFlags(value: number): void
  close(): void
}
export interface AuthorityOriginalAttackCallbackReading {
  readonly actor: AuthorityEntity
  readonly target: AuthorityEntity | null
  readonly actorId: string
  readonly targetId: string | null
  readonly context: OriginalAttackGoalContext | null
  readonly state: OriginalAttackGoalState
  readonly cell: OriginalAnimationCellView
  readonly event: OriginalAnimationDispatch | null
  readonly port: AuthorityOriginalAttackPort
  readonly control: number | undefined
  deferNativeFidget(): void
  prepareFidgetGoal(actorId: string, goal: 2): object | null
  interruptProjectile(
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
    priority: 4,
    secondary: 0,
    forced: 1,
  ): 0 | 1
  prepareProjectileGoal(
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
    goal: 36,
  ): object | null
  readProjectileGoal(value: object): OriginalInitializedActorGoalData
  writeProjectileGoalOperands(value: object, request: Readonly<OriginalProjectileStart>): void
  setProjectileGoalWeaponValue(value: object, word: number): void
  submitProjectileGoal(value: object): 0 | 1
  readProjectileGoalSubmission(value: object): AuthorityOriginalProjectileGoalSubmission
  assertFidgetGoal(value: object): void
  addFidgetGoal(value: object): 0 | 1
  isFidgeting(actorId: string): 0 | 1
  hasMainGoal(actorId: string): 0 | 1
  commonGoal(actorId: string): AuthorityOriginalAttackCommonGoal | null
  hasGoal(actorId: string, goal: number): boolean
  readScratch(): OriginalAnimationPhysicalScratch
  stageScratch(value: OriginalAnimationPhysicalScratch): void
  setPathWordCE0(value: 0): void
  slotFlags(): number
  setSlotFlags(value: number): void
  close(): void
}
interface Pin {
  readonly entity: WeakRef<AuthorityEntity>
  readonly id: string
  readonly path: string
  readonly handle: OriginalAttackHandle
  readonly stamp: EntityPlanningAllocationStamp
}
interface Pins {
  readonly rows: readonly Pin[]
  disposed: boolean
}
interface Cell {
  readonly common: OriginalAnimationCellView
  readonly state: OriginalAttackGoalState
  readonly target: WeakRef<AuthorityEntity> | null
  readonly targetId: string | null
  readonly pins: Pins
  readonly pendingInitial: boolean
  readonly goalFlags: 0
}
interface State {
  readonly revision: number
  readonly cell: Cell | null
  readonly activeGoals: number
}
interface AttackRestore {
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly before: State
  readonly image: OriginalAttackPayloadCheckpoint
  readonly common: OriginalAnimationCellView | null
  readonly operands: readonly {
    readonly entity: AuthorityEntity
    readonly path: string
    readonly handle: OriginalAttackHandle
    readonly lease: EntityAllocationLease
  }[]
  readonly target: AuthorityEntity | null
  after: State | null
  phase: 'prepared' | 'applied' | 'undone'
}
interface Work {
  readonly token: object
  readonly draft: ScriptTransactionDraft
  readonly before: State
  after: State
  readonly scheduler: AuthorityOriginalAttackSchedulerWork
  readonly newPins: Pins[]
  readonly retiredCells: Cell[]
  readonly grants: Set<AuthorityOriginalInventorySpeedGrant>
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  guardApplied: boolean
  lastOperation: string | number | null
  postFidget: Cell | null
}
interface Scope {
  token: object | null
  readonly owner: WeakRef<AuthorityOriginalAttackPayload>
  readonly native: AuthorityOriginalAttackNative
  readonly world: AuthorityOriginalSpellWorld
  readonly work: Work
  readonly kind: 'request' | 'callback'
  readonly idle: boolean
  readonly flee: boolean
  readonly useObject: AuthorityEntity | null
  readonly portalPermission: {
    readonly portal: AuthorityEntity
    readonly rotation: number
    result: number | null
  } | null
  readonly retreatPlanning: { readonly distance: number; result: OriginalRetreatPathResult | null } | null
  readonly equipment: {
    readonly kind: 'all' | 'weapon'
    result: import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation | null
  } | null
  readonly target: AuthorityEntity | null
  readonly soundId: number
  readonly movement: Readonly<{
    location: Readonly<{ low: number; high: number }>
    value: number
    goalType: 4 | 7
  }> | null
  readonly context: OriginalAttackGoalContext | null
  readonly actorState: OriginalAttackGoalState | null
  readonly port: AuthorityOriginalAttackPort | null
  readonly control: number | undefined
  active: boolean
}
declare const payloadPlanningBrand: unique symbol
export interface AuthorityOriginalAttackPayloadPlanningWork {
  readonly [payloadPlanningBrand]: true
}
interface PlanningWork {
  readonly owner: WeakRef<AuthorityOriginalAttackPayload>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly work: WeakRef<Work>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly origin: 'callback' | 'request'
  readonly common: WeakRef<OriginalAnimationCellKey> | null
  readonly worldWork: AuthorityOriginalAttackWorldWorkStamp
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly actorId: string
}
const planningWorks = new WeakMap<AuthorityOriginalAttackPayloadPlanningWork, PlanningWork>()
interface FidgetGoal {
  readonly scope: Scope
  readonly actor: WeakRef<AuthorityEntity>
  readonly data: OriginalInitializedActorGoalData
  registered: boolean
}
interface ProjectileGoal {
  readonly scope: WeakRef<Scope>
  readonly id: string
  readonly reference: AuthorityPendingProjectileReference
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  data: OriginalInitializedActorGoalData
  operandsWritten: boolean
  weaponWritten: boolean
  submitted: boolean
}
interface Goal {
  readonly scope: Scope
  readonly frame: OriginalAttackGoalFrame
  readonly goalFlags: 0
  target: AuthorityEntity | null
  added: boolean
  completed: boolean
}
const movementGoals = new WeakMap<object, { readonly scope: Scope; readonly common: OriginalAnimationCellView }>()
const apply = Reflect.apply,
  freeze = Object.freeze,
  define = Object.defineProperty,
  create = Object.create,
  isProxy = types.isProxy,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  weakDelete = WeakMap.prototype.delete,
  deref = WeakRef.prototype.deref,
  setAdd = Set.prototype.add,
  setEach = Set.prototype.forEach,
  setClear = Set.prototype.clear,
  assertDraft = ScriptEngine.prototype.assertDraft,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve
const scopes = new WeakMap<object, Scope>(),
  goals = new WeakMap<object, Goal>(),
  fidgetGoals = new WeakMap<object, FidgetGoal>(),
  projectileGoals = new WeakMap<object, ProjectileGoal>()
const nullHandle = freeze({ low: 0, high: 0 })
let payloadInvocation: (owner: AuthorityOriginalAttackPayload, b: Scope) => void,
  payloadRequestReading: (b: Scope) => AuthorityOriginalAttackRequestReading,
  payloadCallbackReading: (b: Scope) => AuthorityOriginalAttackCallbackReading
function fail(detail: string): never {
  throw Object.assign(new Error('Original Source Attack payload: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD',
  })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function integer(v: unknown, min = 0, max = 0xffffffff): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded native scalar required')
  return v
}
function append<T>(a: T[], value: T): void {
  const d = create(null)
  d.value = value
  d.enumerable = true
  d.configurable = true
  d.writable = true
  define(a, String(a.length), d)
}
function live<T extends object>(ref: WeakRef<T>): T | undefined {
  return apply(deref, ref, [])
}
function same(a: OriginalAttackHandle, b: OriginalAttackHandle): boolean {
  return a.low === b.low && a.high === b.high
}
function scope(
  token: object,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  kind: 'request' | 'callback',
): Scope {
  const b =
    token && typeof token === 'object' && !isProxy(token)
      ? (apply(weakGet, scopes, [token]) as Scope | undefined)
      : undefined
  check(
    b && b.active && b.kind === kind && b.native === native && b.world === world && b.work.draft === draft,
    'foreign, cloned or expired native invocation',
  )
  const owner = live(b.owner)
  check(owner, 'payload owner expired')
  payloadInvocation(owner, b)
  return b
}
function close(b: Scope): void {
  b.active = false
  if (b.token) {
    apply(weakDelete, scopes, [b.token])
    b.token = null
  }
}
/** Private storage/dispatch for one ACTUAL Source actor. World privately pairs
 * the genuine Native/Input producer before any request can enter. Constructor
 * shape, numeric frames and this class identity confer no Source admission. */
export default class AuthorityOriginalAttackPayload {
  readonly #world: WeakRef<AuthorityOriginalSpellWorld>
  readonly #pinRegistrations = new WeakMap<
    EntityPlanningAllocationStamp,
    { readonly registry: ReadonlyMap<string, Entity>; readonly stamp: EntityPlanningAllocationStamp }
  >()
  #state: State = freeze({ revision: 0, cell: null, activeGoals: 0 })
  #externalCleanup: Readonly<{
    work: Work
    cell: Cell
    recipient?: Readonly<{ event: OriginalAnimationDispatch; cell: OriginalAnimationCellView }>
  }> | null = null
  #pending: Work | null = null
  #busy = false
  #current: Scope | null = null
  #closed = false
  #restore: AttackRestore | null = null
  #restorePreparing: object | null = null
  #restoreTransitioning = false
  #registration: object | null = null
  readonly #retiredRestores = new WeakSet<object>()
  constructor(world: AuthorityOriginalSpellWorld) {
    this.#world = new WeakRef(world)
  }
  #owners() {
    check(!this.#closed, 'payload disposed')
    const world = live(this.#world)
    check(world, 'World expired')
    return readAuthorityOriginalAttackPayloadOwners(world, this)
  }
  #review(w: Work, phase: Work['phase']): void {
    const o = this.#owners()
    check(
      this.#pending === w && w.phase === phase && this.#state === (phase === 'applied' ? w.after : w.before),
      'payload reservation or phase changed',
    )
    assertAuthorityOriginalAttackPayloadCurrent(o.world, this, w.draft, phase)
    this.#pins(w.before.cell?.pins)
    if (w.after.cell?.pins !== w.before.cell?.pins) this.#pins(w.after.cell?.pins)
  }
  #pins(pins: Pins | undefined): void {
    if (!pins) return
    check(!pins.disposed, 'retained native operands disposed')
    const o = this.#owners(),
      registry = o.manager.entities
    for (let i = 0; i < pins.rows.length; i++) {
      const p = pins.rows[i]!,
        e = live(p.entity)
      check(e && e.id === p.id && e.sourcePath === p.path, 'retained operand identity changed')
      assertManagerPlanningAllocation(
        o.manager,
        (apply(weakGet, this.#pinRegistrations, [p.stamp]) as { stamp: EntityPlanningAllocationStamp } | undefined)
          ?.stamp ?? p.stamp,
        e as unknown as Entity,
        registry,
      )
      const row = apply(resolve, o.references, [p.handle])
      check(row?.entity === e && same(row.handle, p.handle), 'retained native Reference changed')
    }
    const after = this.#owners()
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
        (apply(weakGet, this.#pinRegistrations, [p.stamp]) as { stamp: EntityPlanningAllocationStamp } | undefined)
          ?.stamp ?? p.stamp,
        e as unknown as Entity,
        registry,
      )
    }
  }
  #capture(w: Work, target: AuthorityEntity | null): Pins {
    const o = this.#owners(),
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
      this.#pins(pins)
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
  #disposePins(p: Pins): void {
    if (p.disposed) return
    p.disposed = true
    const o = this.#owners(),
      errors: unknown[] = []
    for (let i = 0; i < p.rows.length; i++)
      try {
        const key = p.rows[i]!.stamp,
          current = apply(weakGet, this.#pinRegistrations, [key]) as
            | { stamp: EntityPlanningAllocationStamp }
            | undefined
        if (current) disposeManagerPlanningAllocation(o.manager, current.stamp)
        apply(weakDelete, this.#pinRegistrations, [key])
        disposeManagerPlanningAllocation(o.manager, key)
      } catch (e) {
        append(errors, e)
      }
    if (errors.length) throw new AggregateError(errors, 'Attack operand cleanup failed')
  }
  prepareProjectileRegistrationPins(
    world: AuthorityOriginalSpellWorld,
    grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration,
    transactions: import('./AuthorityItemTransactions').default,
    draft: ScriptTransactionDraft,
  ) {
    const o = this.#owners(),
      w = this.#pending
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
    this.#pins(pins)
    const rows = pins.rows.map(p => {
      const entity = live(p.entity)
      check(entity, 'actual registration operand required')
      return {
        pin: p,
        entity,
        before: apply(weakGet, this.#pinRegistrations, [p.stamp]) as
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
        this.#pins(pins)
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
          for (const r of rows) apply(weakSet, this.#pinRegistrations, [r.pin.stamp, r.after!])
          applied = true
          this.#pins(pins)
        } catch (error) {
          if (applied) {
            for (const r of rows) {
              if (r.before) apply(weakSet, this.#pinRegistrations, [r.pin.stamp, r.before])
              else apply(weakDelete, this.#pinRegistrations, [r.pin.stamp])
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
        if (applied) this.#pins(pins)
      },
      rollback: () => {
        close()
        if (!applied) return
        for (const r of rows) {
          if (r.before) apply(weakSet, this.#pinRegistrations, [r.pin.stamp, r.before])
          else apply(weakDelete, this.#pinRegistrations, [r.pin.stamp])
          disposeManagerPlanningAllocation(o.manager, r.after!.stamp)
          r.after = undefined
        }
        applied = false
      },
      publish: () => {
        close()
        check(applied, 'registered operands were not installed')
        this.#pins(pins)
        for (const r of rows) disposeManagerPlanningAllocation(o.manager, r.before?.stamp ?? r.pin.stamp)
        terminal = true
      },
      discard: () => {
        if (applied && !terminal) fail('undo projectile operand registration before discard')
        terminal = true
      },
    })
  }
  /** Renew the same operands through a genuine Source registry transaction.
   * Equal IDs and pooled objects cannot substitute their original leases. */
  prepareRegistrationBinding(
    generation: AuthorityOriginalSourceRestoreGeneration,
  ): PreparedAuthorityOriginalSourceBinding {
    const world = live(this.#world)
    check(world, 'World expired')
    const source = readAuthorityOriginalNativeRegistration(world, this, generation, 'before'),
      o = this.#owners(),
      before = this.#state,
      pins = before.cell?.pins
    check(
      !this.#registration &&
        !this.#restore &&
        !this.#restorePreparing &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#busy &&
        !this.#current,
      'quiescent Attack required for Source registration',
    )
    this.#pins(pins)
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
        before: apply(weakGet, this.#pinRegistrations, [pin.stamp]) as
          | { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp }
          | undefined,
        after: undefined as { registry: ReadonlyMap<string, Entity>; stamp: EntityPlanningAllocationStamp } | undefined,
      }
    })
    const token = freeze({})
    this.#registration = token
    let applied = false,
      undone = false,
      terminal = false
    const close = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
      check(
        !terminal &&
          this.#registration === token &&
          this.#state === before &&
          !this.#pending &&
          !this.#busy &&
          !this.#current,
        'Attack registration prefix changed',
      )
      const s = readAuthorityOriginalNativeRegistration(world, this, generation, phase)
      check(
        s.registry === source.registry && s.beforeRegistry === source.beforeRegistry,
        'Attack registration generation changed',
      )
      return s
    }
    const rewind = () => {
      for (const row of rows) {
        if (row.before) apply(weakSet, this.#pinRegistrations, [row.pin.stamp, row.before])
        else apply(weakDelete, this.#pinRegistrations, [row.pin.stamp])
        if (row.after) disposeManagerPlanningAllocation(o.manager, row.after.stamp)
        row.after = undefined
      }
    }
    const release = () => {
      this.#registration = null
      terminal = true
    }
    return freeze({
      preflightApply: () => {
        check(!applied && !undone, 'Attack registration apply replay')
        close('before')
        this.#pins(pins)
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
          for (const row of rows) apply(weakSet, this.#pinRegistrations, [row.pin.stamp, row.after!])
          this.#pins(pins)
          applied = true
        } catch (error) {
          rewind()
          throw error
        }
      },
      preflightRollback: () => {
        if (applied) {
          close('installed')
          this.#pins(pins)
        }
      },
      rollback: () => {
        check(!terminal && !undone, 'Attack registration undo replay')
        if (applied) {
          close('installed')
          this.#pins(pins)
          rewind()
          applied = false
        }
        undone = true
      },
      rollbackComplete: () => {
        check(undone, 'Attack registration outer undo required')
        close('rollback-complete')
        this.#pins(pins)
        release()
      },
      publish: () => {
        check(applied && !undone, 'Attack registration publication before apply')
        close('publication')
        this.#pins(pins)
        for (const row of rows) disposeManagerPlanningAllocation(o.manager, row.before?.stamp ?? row.pin.stamp)
        release()
      },
      discard: () => {
        if (terminal || undone) return
        check(!applied && this.#state === before, 'undo Attack registration before discard')
        release()
      },
    })
  }
  #work(draft: ScriptTransactionDraft): Work {
    check(!this.#registration, 'Source registration reserves Attack operands')
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'Attack payload is reserved for restore',
    )
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    const old = this.#pending
    if (old) {
      check(old.draft === draft && old.phase === 'preparing', 'another Attack draft is pending')
      return old
    }
    const scheduler = readAuthorityOriginalAttackSchedulerWork(o.world, this, draft),
      w: Work = {
        token: freeze({}),
        draft,
        before: this.#state,
        after: this.#state,
        scheduler,
        newPins: [],
        retiredCells: [],
        grants: new Set(),
        phase: 'preparing',
        guardApplied: false,
        lastOperation: null,
        postFidget: null,
      }
    this.#pending = w
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: () => this.#review(w, 'sealed'),
        apply: () => {
          this.#review(w, 'sealed')
          w.guardApplied = true
        },
        rollback() {},
        discard: () => {
          if (this.#pending === w) {
            check(w.phase !== 'applied', 'undo applied Attack before discard')
            this.#release(w, false)
          }
        },
        publish() {},
      })
    } catch (error) {
      this.#pending = null
      throw error
    }
    return w
  }
  #release(w: Work, published: boolean): void {
    const keep = published ? w.after.cell?.pins : w.before.cell?.pins,
      errors: unknown[] = [],
      o = this.#owners()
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
          this.#disposePins(w.newPins[i]!)
        } catch (e) {
          append(errors, e)
        }
    if (published && w.before.cell?.pins && w.before.cell.pins !== keep)
      try {
        this.#disposePins(w.before.cell.pins)
      } catch (e) {
        append(errors, e)
      }
    this.#pending = null
    w.phase = published ? 'published' : 'discarded'
    if (errors.length) throw new AggregateError(errors, 'Attack Work release failed')
  }
  #cell(w: Work): Cell {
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
  #replace(w: Work, cell: Cell | null): void {
    w.after = freeze({ ...w.after, cell })
  }
  #invoke(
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
    const o = this.#owners()
    check(!this.#current, 'native callback is not reentrant')
    const b: Scope = {
        token: null,
        owner: new WeakRef(this),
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
    this.#current = b
    try {
      return kind === 'request'
        ? requestAuthorityOriginalAttackNative(o.native, token as AuthorityOriginalAttackRequest, w.draft)
        : executeAuthorityOriginalAttackNative(o.native, token as AuthorityOriginalAttackCallback, port!, w.draft)
    } finally {
      close(b)
      this.#current = null
    }
  }
  #assertInvocation(b: Scope): void {
    const o = this.#owners()
    check(
      this.#current === b &&
        this.#pending === b.work &&
        b.work.phase === 'preparing' &&
        this.#busy &&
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
    this.#pins(b.work.after.cell?.pins)
  }
  request(target: AuthorityEntity | null, soundId: number, draft: ScriptTransactionDraft): number {
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'Attack payload is reserved for restore',
    )
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'Attack request is not reentrant')
      integer(soundId, -0x80000000, 0x7fffffff)
      check(
        target === null || (target && typeof target === 'object' && !isProxy(target)),
        'actual target allocation required',
      )
      this.#busy = true
      try {
        const w = this.#work(draft),
          result = this.#invoke(w, 'request', target, null, null, null, undefined, soundId)
        check(typeof result === 'number' && (result === 0 || result === 1), 'native request result required')
        check(!w.after.cell?.pendingInitial, 'native goal registration was not completed')
        return result
      } finally {
        this.#busy = false
      }
    })
  }
  /**434980 under the OTHER actor's selected melee release. This is a real
   * recipient request, not an unselected request token or Native VM callback. */
  requestRecipientFlee(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): 0 | 1 {
    const o = this.#owners()
    check(
      o.world === world && !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'actual unreserved Native flee recipient required',
    )
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      const routes = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        claim = routes.readAuthorityNpcRecipientFleeGoalClaim(world, this, draft)
      check(
        claim.actor === o.actor && claim.legacyNetworkFlags === 0,
        'actual offline recipient flee constructor required',
      )
      this.#busy = true
      try {
        const w = this.#work(draft),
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
            routes.readAuthorityNpcRecipientFleeInvocation(world, this, draft)
            const found = this.#query(w, o.actor.sourcePath)
            if (!found) return []
            const c = this.#cell(w)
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
            const invocation = routes.readAuthorityNpcRecipientFleeInvocation(world, this, draft),
              found = this.#query(w, o.actor.sourcePath),
              c = this.#cell(w),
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
                !this.#current &&
                !this.#externalCleanup,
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
            this.#externalCleanup = freeze({
              work: w,
              cell: c,
              recipient: freeze({ event: invocation.selected, cell: invocation.selectedCell }),
            })
            try {
              this.#replace(
                w,
                freeze({ ...c, state: interruptOriginalAttackGoalRun(s, w.scheduler.clock.clockNative) }),
              )
              this.#drainCancellation(w)
              return 1
            } finally {
              this.#externalCleanup = null
            }
          },
        })
        if (interrupted === 0) return 0
        const data = patchOriginalFleeGoalTarget(initial, freeze({ ...target })),
          frame = createOriginalAttackRequestFrame(data),
          common = w.scheduler.allocate(o.actor.sourcePath, frame.goal)
        if (!common) return 0
        const pins = this.#capture(w, claim.target),
          scratch = w.scheduler.readScratch(common.key),
          state = createOriginalAttackGoalRun(
            o.actor.sourcePath,
            frame,
            w.scheduler.clock.clockNative,
            scratch.frameIntervalMs,
          )
        this.#replace(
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
        w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + this.#contribution(w, state, 25) })
        w.scheduler.schedule(common.key, state.dueNative)
        //436CB0 ->436D50: the exact newly registered slot receives400h.
        this.#replace(
          w,
          freeze({
            ...this.#cell(w),
            state: readOriginalAttackGoalState({ ...state, flags: (state.flags | 0x400) >>> 0 }),
            pendingInitial: false,
          }),
        )
        const close = routes.readAuthorityNpcRecipientFleeGoalClaim(world, this, draft)
        check(
          close.actor === claim.actor && close.target === claim.target && close.legacyNetworkFlags === 0,
          'recipient flee claim changed during registration',
        )
        this.#pins(pins)
        w.lastOperation = 'recipient-flee-goal25'
        return 1
      } finally {
        this.#busy = false
      }
    })
  }
  /**433440 under the actual selected PC theft notification. The constructor
   * owns a new Native53 cell; it does not mint an execution callback token. */
  requestTheftTurn(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const o = this.#owners()
    check(
      o.world === world && !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'actual unreserved theft turn recipient required',
    )
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      const route = (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'))
          .readAuthorityPcTheftTurnClaim,
        opening = route(world, this, draft),
        live = () => {
          const current = route(world, this, draft)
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
      this.#busy = true
      try {
        const w = this.#work(draft),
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
            const goal = this.#query(w, o.actor.sourcePath)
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
            pins = this.#capture(w, null),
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
          this.#replace(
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
          w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + this.#contribution(w, state, 53) })
          this.#pins(pins)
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
        this.#busy = false
      }
    })
  }
  requestMovement(
    location: Readonly<{ low: number; high: number }>,
    value: number,
    draft: ScriptTransactionDraft,
  ): number {
    return this.#requestMovement(location, value, 7, draft)
  }
  /**434980 at a genuine unselected host/AI request boundary. Admission uses
   * this actual Native owner before44D4E0 initializes/arbitrates goal25. The
   * constructor changes no reaction mode, just as the original routine. */
  requestFlee(target: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
    return this.#requestTargetGoal(target, 25, draft)
  }
  /** Server-authored NPC Portal38 task. Endpoint omission is paired with the
   * NPC adapter's complete-edge search, independently of local input policy. */
  requestUseObject(target: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
    return this.#requestTargetGoal(target, 38, draft)
  }
  #requestTargetGoal(target: AuthorityEntity, goal: 25 | 38, draft: ScriptTransactionDraft): 0 | 1 {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(
        !this.#busy &&
          !this.#restore &&
          !this.#restorePreparing &&
          !this.#restoreTransitioning &&
          !this.#externalCleanup,
        'Native target request is busy or reserved',
      )
      check(target && typeof target === 'object' && !isProxy(target), 'actual target allocation required')
      this.#busy = true
      try {
        const w = this.#work(draft)
        check(w.scheduler.selected() === null, 'direct target request requires an unselected common boundary')
        const admitted = this.#invoke(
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
            const found = this.#query(w, o.actor.sourcePath)
            if (!found) return []
            const c = this.#cell(w)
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
            const previous = this.#externalCleanup,
              c = w.after.cell
            if (c) this.#externalCleanup = freeze({ work: w, cell: c })
            try {
              return this.#interrupt(w, o.actor.sourcePath, 3)
            } finally {
              this.#externalCleanup = previous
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
        const pins = this.#capture(w, target),
          scratch = w.scheduler.readScratch(common.key),
          state = createOriginalAttackGoalRun(
            o.actor.sourcePath,
            frame,
            w.scheduler.clock.clockNative,
            scratch.frameIntervalMs,
          )
        this.#replace(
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
        w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + this.#contribution(w, state, goal) })
        w.scheduler.schedule(common.key, state.dueNative)
        const flags = (state.flags | 0x400) >>> 0
        this.#replace(
          w,
          freeze({
            ...this.#cell(w),
            state: readOriginalAttackGoalState({
              ...state,
              flags: goal === 38 ? sourceNpcPortalTaskFlags(flags) : flags,
            }),
            pendingInitial: false,
          }),
        )
        this.#pins(pins)
        w.lastOperation = goal === 25 ? 'request-flee-goal25' : 'request-use-object-goal38'
        return 1
      } finally {
        this.#busy = false
      }
    })
  }
  requestRunTo(location: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft): number {
    return this.#requestMovement(location, -1, 4, draft)
  }
  #requestMovement(
    location: Readonly<{ low: number; high: number }>,
    value: number,
    goalType: 4 | 7,
    draft: ScriptTransactionDraft,
  ): number {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(
        !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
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
      this.#busy = true
      try {
        const w = this.#work(draft),
          result = this.#invoke(w, 'request', null, null, null, null, undefined, -1, movement)
        check(result === 0 || result === 1, 'native movement return required')
        check(!w.after.cell?.pendingInitial, 'movement goal registration incomplete')
        return result
      } finally {
        this.#busy = false
      }
    })
  }
  /**4654F0/465170 at a real unselected request boundary. No VM callback is minted. */
  maintainEquipment(
    kind: 'all' | 'weapon',
    target: AuthorityEntity | null,
    draft: ScriptTransactionDraft,
  ): import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(
        !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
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
      this.#busy = true
      try {
        const w = this.#work(draft)
        check(w.scheduler.selected() === null, 'equipment request cannot impersonate a selected callback')
        this.#invoke(w, 'request', target, null, null, null, undefined, -1, null, false, null, equipment)
        check(equipment.result, 'actual Native equipment result required')
        return equipment.result
      } finally {
        this.#busy = false
      }
    })
  }
  /**41F6C0 query at a real unselected request boundary. It does not mint a VM callback. */
  planRetreat(target: AuthorityEntity, distance: number, draft: ScriptTransactionDraft): OriginalRetreatPathResult {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(
        !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
        'Native retreat planning is busy or reserved',
      )
      check(target && typeof target === 'object' && !isProxy(target), 'actual retreat target allocation required')
      const planning = {
        distance: integer(distance, -0x80000000, 0x7fffffff),
        result: null as OriginalRetreatPathResult | null,
      }
      this.#busy = true
      try {
        const w = this.#work(draft)
        check(w.scheduler.selected() === null, 'request planning cannot impersonate a selected event')
        this.#invoke(w, 'request', target, null, null, null, undefined, -1, null, false, planning)
        check(planning.result, 'actual Native retreat planning result required')
        return planning.result
      } finally {
        this.#busy = false
      }
    })
  }
  /** Authoritative4AEB70 query for NPC decision services. This is an actual
   * unselected request, not a synthesized animation callback or planner. */
  queryPortalPermission(portal: AuthorityEntity, rotation: number, draft: ScriptTransactionDraft): number {
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(
        !this.#busy && !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
        'Native Portal query is busy or reserved',
      )
      check(portal && typeof portal === 'object' && !isProxy(portal), 'actual Portal allocation required')
      const query = { portal, rotation: integer(rotation, 0, 7), result: null as number | null }
      this.#busy = true
      try {
        const w = this.#work(draft)
        check(w.scheduler.selected() === null, 'Portal request cannot impersonate a selected event')
        this.#invoke(w, 'request', null, null, null, null, undefined, -1, null, false, null, null, false, query)
        check(query.result !== null, 'actual Native Portal permission result required')
        return query.result
      } finally {
        this.#busy = false
      }
    })
  }
  #query(w: Work, id: string): AuthorityOriginalAttackCommonGoal | null {
    check(typeof id === 'string' && id.length > 0, 'actual Source subject required')
    return readAuthorityOriginalAttackCommonGoal(this.#owners().world, this, id, w.draft)
  }
  #has(w: Work, id: string, goal: number): boolean {
    integer(goal, 0, 0x56)
    const found = this.#query(w, id)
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
  /**435BD0 reads the actual common allocation and current private Root frame.
   * The numeric DTO below is never a slot/goal capability. Unknown same-subject
   * owners are refused by World's defining commonGoal join before metadata. */
  #idleQuery(b: Scope, id: string, kind: 'fidget' | 'main'): 0 | 1 {
    this.#assertInvocation(b)
    const o = this.#owners(),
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
    const found = this.#query(w, id)
    if (!found) {
      // World's defining common join scanned this exact subject. A matching
      // unsupported payload throws there; the NPC's root cannot answer for PC.
      const answer =
        kind === 'fidget'
          ? findOriginalActorCompatibleGoal([], handle, 2, [ORIGINAL_FIDGET_GOAL_HEADER])
          : findOriginalActorHeader8ZeroGoal([], handle, [ORIGINAL_FIDGET_GOAL_HEADER])
      this.#assertInvocation(b)
      check(
        apply(resolve, o.references, [handle])?.entity === actor && this.#query(w, id) === null,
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
      this.#assertInvocation(b)
      const after = this.#query(w, id)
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
      this.#assertInvocation(b)
      const after = this.#query(w, id)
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
    const root = (b.context?.state ?? this.#cell(w).state).frames[0]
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
    this.#assertInvocation(b)
    const after = this.#query(w, id)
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
  #projectileReference(
    b: Scope,
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
  ) {
    this.#assertInvocation(b)
    const o = this.#owners()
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
    this.#assertInvocation(b)
    return reading.row.handle
  }
  #projectile(
    b: Scope,
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
  ) {
    const handle = this.#projectileReference(b, id, reference, capture)
    check(this.#query(b.work, id) === null, 'present projectile goal requires its actual payload and cleanup owner')
    return handle
  }
  #interruptProjectile(
    b: Scope,
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
    priority: number,
    secondary: number,
    forced: 1,
  ): 0 | 1 {
    const handle = this.#projectile(b, id, reference, capture),
      result = interruptOriginalActorGoalSlots(handle, priority, secondary, forced, {
        guard: body => b.work.draft.guard(body),
        slots: () => {
          this.#projectile(b, id, reference, capture)
          return []
        },
        interrupt: () => fail('present projectile slot lacks its actual interruption/cleanup owner'),
      })
    this.#projectile(b, id, reference, capture)
    return result
  }
  #prepareProjectile(
    b: Scope,
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
    goal: 36,
  ): object | null {
    check(goal === 36, 'actual projectile goal36 required')
    const handle = this.#projectile(b, id, reference, capture),
      data = initializeOriginalActorGoalData(freeze({ low: handle.low, high: handle.high }), goal)
    // Actual44D3B0 writes DATA before its second424070 arbitration. There is
    // no notification capture here, and no physical/common slot is allocated.
    if (
      this.#interruptProjectile(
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
    this.#projectile(b, id, reference, capture)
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
  #readProjectile(b: Scope, value: object): OriginalInitializedActorGoalData {
    this.#assertInvocation(b)
    const g =
      value && typeof value === 'object' && !isProxy(value)
        ? (apply(weakGet, projectileGoals, [value]) as ProjectileGoal | undefined)
        : undefined
    const capture = g && live(g.capture)
    check(
      g && live(g.scope) === b && capture && !g.submitted,
      'foreign, submitted or expired initialized projectile goal',
    )
    const handle = this.#projectile(b, g.id, g.reference, capture)
    check(same(handle, g.data.self), 'initialized projectile self Reference changed')
    return g.data
  }
  #writeProjectileOperands(b: Scope, value: object, request: Readonly<OriginalProjectileStart>): void {
    this.#readProjectile(b, value)
    const g = apply(weakGet, projectileGoals, [value]) as ProjectileGoal,
      o = this.#owners()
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
    this.#readProjectile(b, value)
  }
  #setProjectileWeaponValue(b: Scope, value: object, word: number): void {
    this.#readProjectile(b, value)
    const g = apply(weakGet, projectileGoals, [value]) as ProjectileGoal
    check(g.operandsWritten && !g.weaponWritten, 'projectile weapon value must follow its actual operand patch once')
    g.data = patchOriginalProjectileGoalWeaponValue(g.data, word)
    g.weaponWritten = true
    this.#readProjectile(b, value)
  }
  #projectileRegistration(b: Scope, value: object, submitted: boolean) {
    this.#assertInvocation(b)
    const g =
      value && typeof value === 'object' && !isProxy(value)
        ? (apply(weakGet, projectileGoals, [value]) as ProjectileGoal | undefined)
        : undefined
    const capture = g && live(g.capture)
    check(
      g && live(g.scope) === b && capture && g.submitted === submitted && g.operandsWritten && g.weaponWritten,
      'actual completed projectile DATA required',
    )
    const handle = this.#projectileReference(b, g.id, g.reference, capture)
    check(same(handle, g.data.self), 'projectile registration self Reference changed')
    if (!submitted) check(this.#query(b.work, g.id) === null, 'projectile DATA already has a common goal')
    return freeze({ id: g.id, reference: g.reference, capture, data: g.data })
  }
  #submitProjectile(b: Scope, value: object): 0 | 1 {
    this.#projectileRegistration(b, value, false)
    const result = registerAuthorityOriginalSourceProjectile(
      b.world,
      this,
      b.native,
      b.token! as AuthorityOriginalAttackCallback,
      value,
      b.work.draft,
    )
    this.#assertInvocation(b)
    if (result === 1) (apply(weakGet, projectileGoals, [value]) as ProjectileGoal).submitted = true
    return result
  }
  #projectileSubmission(b: Scope, value: object): AuthorityOriginalProjectileGoalSubmission {
    this.#projectileRegistration(b, value, true)
    return readAuthorityOriginalSourceProjectileSubmission(
      b.world,
      this,
      b.native,
      b.token! as AuthorityOriginalAttackCallback,
      value,
      b.work.draft,
    )
  }
  #prepareFidget(b: Scope, id: string, goal: 2): object | null {
    this.#assertInvocation(b)
    const o = this.#owners()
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
          this.#assertInvocation(b)
          check(this.#query(b.work, id) === null, 'present actor goal needs its actual fidget interruption backend')
          return []
        },
        interrupt: () => fail('present fidget constructor slot lacks its defining physical cleanup owner'),
      },
    )
    if (result === 0) return null
    this.#assertInvocation(b)
    check(
      apply(resolve, o.references, [handle])?.entity === actor && this.#query(b.work, id) === null,
      'fidget constructor prefix changed during arbitration',
    )
    const value = freeze({})
    apply(weakSet, fidgetGoals, [
      value,
      { scope: b, actor: new WeakRef(actor), data, registered: false } satisfies FidgetGoal,
    ])
    return value
  }
  #assertFidgetGoal(b: Scope, value: object): void {
    this.#assertInvocation(b)
    const data =
      value && typeof value === 'object' && !isProxy(value)
        ? (apply(weakGet, fidgetGoals, [value]) as FidgetGoal | undefined)
        : undefined
    check(
      data && data.scope === b && data.data.goalType === 2 && !data.registered,
      'actual same-invocation initialized fidget goal required',
    )
    const o = this.#owners(),
      actor = live(data.actor)
    check(actor && (actor === o.actor || actor === b.target), 'fidget goal actor expired')
    const handle = apply(handleFor, o.references, [actor])
    check(
      handle &&
        same(handle, data.data.self) &&
        apply(resolve, o.references, [handle])?.entity === actor &&
        this.#query(b.work, actor.sourcePath) === null,
      'initialized fidget goal Reference/common prefix changed',
    )
  }
  #readFidgetRegistration(b: Scope, value: object) {
    this.#assertFidgetGoal(b, value)
    const r = apply(weakGet, fidgetGoals, [value]) as FidgetGoal
    return freeze({ actor: live(r.actor)!, data: r.data })
  }
  #addFidget(b: Scope, value: object): 0 | 1 {
    this.#assertFidgetGoal(b, value)
    const f = apply(weakGet, fidgetGoals, [value]) as FidgetGoal,
      o = this.#owners()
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
      result = this.#add(b, value) === 0 ? 0 : this.#complete(b, value)
    } else
      result = registerAuthorityOriginalSourceFidget(
        b.world,
        this,
        b.native,
        b.token! as AuthorityOriginalAttackCallback,
        value,
        b.work.draft,
      )
    this.#assertInvocation(b)
    if (result === 1) f.registered = true
    return result
  }
  #deferFidget(b: Scope): void {
    this.#assertInvocation(b)
    const w = b.work,
      c = this.#cell(w),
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
        event.subject === this.#owners().actor.sourcePath &&
        w.postFidget === null,
      'actual same-event single idle continuation required',
    )
    // Close the Source cursor first. #advance retires this exact old event,
    // then executes the genuine435BD0 request in the same transaction.
    w.postFidget = c
  }
  #goal(b: Scope, value: object): Goal {
    this.#assertInvocation(b)
    const g =
      value && typeof value === 'object' && !isProxy(value)
        ? (apply(weakGet, goals, [value]) as Goal | undefined)
        : undefined
    check(g && g.scope === b && !g.completed, 'foreign or expired initialized goal')
    return g
  }
  #prepare(b: Scope, id: string, goal: 4 | 7 | 18): object | null {
    const o = this.#owners()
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
    if (goal === 7 && this.#interrupt(b.work, id, 2) === 0) return null
    apply(weakSet, goals, [
      record,
      { scope: b, frame: f, goalFlags: 0, target: null, added: false, completed: false } satisfies Goal,
    ])
    return record
  }
  #movement(b: Scope, value: object): Cell {
    this.#assertInvocation(b)
    const c = this.#cell(b.work),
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
  #compatibleMovement(b: Scope): object | null {
    this.#assertInvocation(b)
    check(b.movement, 'actual movement request required')
    const found = this.#query(b.work, this.#owners().actor.sourcePath)
    if (!found || (found.rootGoal !== 7 && found.rootGoal !== 4)) return null
    const c = this.#cell(b.work),
      value = freeze({})
    apply(weakSet, movementGoals, [value, { scope: b, common: c.common }])
    this.#movement(b, value)
    return value
  }
  #enableExistingRunning(b: Scope, value: object): void {
    check(b.movement?.goalType === 4, 'actual433C80 compatible-slot request required')
    const c = this.#movement(b, value),
      state = readOriginalAttackGoalState({ ...c.state, flags: (c.state.flags | 0x40) >>> 0 })
    this.#replace(b.work, freeze({ ...c, state }))
  }
  #movementLocation(b: Scope, value: object): Readonly<{ low: number; high: number }> {
    const c = this.#movement(b, value),
      at = c.state.frames[0]!.targetTile
    check(at, 'movement root LOCATION absent')
    return freeze({ ...at })
  }
  #retargetMovement(b: Scope, value: object, location: Readonly<{ low: number; high: number }>): void {
    const c = this.#movement(b, value)
    check(
      location.low === b.movement!.location.low && location.high === b.movement!.location.high,
      'actual movement target required',
    )
    const state = structuredClone(c.state)
    state.frames[0]!.targetTile = freeze({ ...location })
    this.#replace(b.work, freeze({ ...c, state: readOriginalAttackGoalState(state) }))
    const scratch = b.work.scheduler.readScratch(c.common.key)
    b.work.scheduler.stageScratch(c.common.key, {
      ...scratch,
      path: { ...scratch.path, flags: (scratch.path.flags | 4) >>> 0 },
    })
  }
  #setMovementLocation(b: Scope, value: object, location: Readonly<{ low: number; high: number }>): void {
    const g = this.#goal(b, value)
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
  #setMovementValue(b: Scope, value: object, operand: number): void {
    const g = this.#goal(b, value)
    check(
      b.movement && !g.added && g.frame.goal === 7 && operand === b.movement.value,
      'actual fresh movement frame40 required',
    )
    g.frame.rangeData = operand
  }
  #setTarget(b: Scope, value: object, id: string | null): void {
    const g = this.#goal(b, value)
    check(!g.added && id === (b.target?.sourcePath ?? null), 'target differs from actual selected operand')
    g.target = b.target
    if (b.target) {
      const o = this.#owners(),
        h = apply(handleFor, o.references, [b.target])
      check(h, 'actual target Reference required')
      g.frame.target = freeze({ low: h.low, high: h.high })
    } else g.frame.target = nullHandle
  }
  #conflicts(b: Scope, value: object, id: string): 0 | 1 {
    const o = this.#owners()
    check(id === o.actor.sourcePath, 'foreign duplicate subject')
    const g = this.#goal(b, value),
      found = this.#query(b.work, id)
    if (!found || !this.#has(b.work, id, 18)) return 0
    const c = this.#cell(b.work),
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
  #interrupt(w: Work, id: string, priority: 2 | 3): 0 | 1 {
    const o = this.#owners()
    check(id === o.actor.sourcePath && (priority === 2 || priority === 3), 'unsupported interruption tuple')
    const found = this.#query(w, id)
    if (!found) return 1
    const c = this.#cell(w),
      s = c.state
    check(!s.process, 'selected Attack callback needs its actual synchronous priority path')
    const top = s.frames[s.frames.length - 1]!
    const metadata: import('./OriginalActorGoalSlots').OriginalActorGoalHeader[] = []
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
    const parent = this.#current,
      previous = this.#externalCleanup
    if (parent) {
      this.#assertInvocation(parent)
      check(
        parent.kind === 'request' && parent.work === w && !previous && !w.scheduler.selected(),
        'actual request interruption at an unselected boundary required',
      )
      this.#externalCleanup = freeze({ work: w, cell: c })
      this.#current = null
    }
    try {
      this.#replace(w, freeze({ ...c, state: interruptOriginalAttackGoalRun(s, w.scheduler.clock.clockNative) }))
      this.#drainCancellation(w)
      return 1
    } finally {
      if (parent) {
        const child = this.#current
        this.#current = parent
        this.#externalCleanup = previous
        check(child === null, 'request cleanup child did not close')
      }
    }
  }
  #add(b: Scope, value: object): 0 | 1 {
    const g = this.#goal(b, value),
      w = b.work,
      o = this.#owners()
    check(!g.added && !w.after.cell, 'existing same-actor allocation must be interrupted')
    const common = w.scheduler.allocate(o.actor.sourcePath, g.frame.goal)
    if (!common) return 0
    const pins = this.#capture(w, g.target),
      scratch = w.scheduler.readScratch(common.key),
      s = createOriginalAttackGoalRun(
        o.actor.sourcePath,
        g.frame,
        w.scheduler.clock.clockNative,
        scratch.frameIntervalMs,
      )
    g.added = true
    this.#replace(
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
    w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + this.#contribution(w, s, g.frame.goal) })
    return 1
  }
  #complete(b: Scope, value: object): 0 | 1 {
    const g = this.#goal(b, value),
      w = b.work,
      c = this.#cell(w)
    check(g.added && !g.completed && c.pendingInitial, 'actual incomplete goal-add tail required')
    w.scheduler.schedule(c.common.key, c.state.dueNative)
    g.completed = true
    this.#replace(w, freeze({ ...c, pendingInitial: false }))
    return 1
  }
  /**44C840/44C8F0, with the genuine44C9A0 exclusion. These currently
   * admitted frames inherit initialized native+70 flags0 (DWORD index1C).
   * No callback may
   * invent another header or write that unmodeled native flag field. */
  #contribution(w: Work, state: OriginalAttackGoalState, goal: OriginalAttackGoalId): 0 | 1 {
    const cell = this.#cell(w),
      header = readOriginalAttackGoalTable(goal).header,
      current = state.frames[state.frames.length - 1]
    check(cell.goalFlags === 0, 'native per-frame flag domain requires its actual owner')
    const excluded =
      (state.flags & 1) !== 0 &&
      current !== undefined &&
      ((readOriginalAttackGoalTable(current.goal).header[4]! & 1) !== 0 || (cell.goalFlags & 0x80) !== 0)
    return header[1]! > 1 && header[2] === 0 && !excluded ? 1 : 0
  }
  #addContribution(w: Work, c: OriginalAttackGoalContext): void {
    check(c.depth >= 0 && c.depth < 8 && c.state.frames[c.depth] === c.frame, 'actual added native frame required')
    const contribution = this.#contribution(w, c.state, c.frame.goal)
    w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + contribution })
  }
  #removeContribution(w: Work, c: OriginalAttackGoalContext): void {
    check(c.depth >= 0 && c.depth < 8 && c.state.frames[c.depth] === c.frame, 'actual removed native frame required')
    const contribution = this.#contribution(w, c.state, c.frame.goal)
    check(w.after.activeGoals >= contribution, 'native active-goal contribution underflow')
    w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals - contribution })
  }
  #freeContributions(w: Work): void {
    const state = this.#cell(w).state
    //44CF20 retires every surviving frame in ascending native stack order.
    // Reverse callback cleanup does not perform these44C8F0 operations.
    if (state.flags & 1)
      for (let index = 0; index < state.frames.length; index++) {
        const contribution = this.#contribution(w, state, state.frames[index]!.goal)
        check(w.after.activeGoals >= contribution, 'native surviving-frame contribution underflow')
        w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals - contribution })
      }
    check(w.after.activeGoals === 0, 'native surviving-frame contributions were not fully retired')
  }
  #host(w: Work): OriginalAttackGoalHost {
    const cell = this.#cell(w),
      target = cell.target ? live(cell.target) : null
    check(target !== undefined, 'retained target expired')
    const op = (
        name: AuthorityOriginalAttackPort,
        c: OriginalAttackGoalContext | null,
        state?: OriginalAttackGoalState,
        control?: number,
      ) => this.#invoke(w, 'callback', target, name, c, c?.state ?? state ?? cell.state, control),
      number = (value: unknown) => integer(value, -0x80000000, 0x7fffffff)
    const source = (name: AuthorityOriginalAttackPort) => (c: OriginalAttackGoalContext) => number(op(name, c))
    return {
      guard: body => w.draft.guard(body),
      validateActor: id => {
        check(id === this.#owners().actor.sourcePath, 'foreign actor')
        this.#pins(cell.pins)
      },
      validate: c => {
        check(c.state.actorId === this.#owners().actor.sourcePath, 'foreign callback context')
        this.#pins(cell.pins)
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
        const current = this.#cell(w)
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
        check(id === this.#owners().actor.sourcePath, 'foreign native delay actor')
        return number(op('legacyNetworkFlags', null))
      },
      randomDelayMs: (id, minimum, maximum) => {
        check(
          id === this.#owners().actor.sourcePath && minimum === 0 && maximum === 300,
          'actual native random-delay tuple required',
        )
        return number(op('randomDelayMs', null))
      },
      resetPathOnPop: (_c, control) => {
        const current = this.#cell(w),
          scratch = w.scheduler.readScratch(current.common.key),
          path = { ...scratch.path }
        if ((control & 0x01000000) === 0) path.maximumSteps = 0
        if (control & 0x02000000) path.flags = 1
        w.scheduler.stageScratch(current.common.key, { ...scratch, path })
      },
      resetPathOnTerminate: () => {
        const current = this.#cell(w),
          scratch = w.scheduler.readScratch(current.common.key)
        w.scheduler.stageScratch(current.common.key, {
          ...scratch,
          path: { ...scratch.path, ownerDepth: -1, flags: (scratch.path.flags | 1) >>> 0 },
        })
      },
      goalAdded: c => this.#addContribution(w, c),
      goalRemoved: c => this.#removeContribution(w, c),
      rawInterruptMode: () => number(op('rawInterruptMode', null)),
      cancelAnimationEvents: () => {
        w.scheduler.cancelEvents(this.#cell(w).common.key)
      },
      freeSlot: () => {
        this.#freeContributions(w)
      },
      afterInterrupt: () => {
        check(op('afterInterrupt', null) === undefined, 'void native tail required')
      },
      budgetInterrupt: c => {
        check(op('budgetInterrupt', c) === undefined, 'void native budget operation required')
      },
    }
  }
  #advance(w: Work): Readonly<{ status: 'continued' | 'scheduled' | 'ended'; operation: string | number | null }> {
    const c = this.#cell(w),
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
        this.#host(w),
      )
    w.lastOperation = result.operation
    this.#replace(w, freeze({ ...c, state: result.state }))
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
      this.#retireCell(w, c)
      w.postFidget = null
      if (idle) {
        check(w.scheduler.selected() === null && !w.after.cell, 'old Native event must retire before idle constructor')
        const added = this.#invoke(w, 'request', null, null, null, null, undefined, -1, null, true)
        check(added === 0 || added === 1, 'original idle request result required')
        if (added === 1) check(!this.#cell(w).pendingInitial, 'complete original idle insertion required')
      }
    }
    return freeze({
      status: result.status === 'continued' ? 'continued' : result.status === 'scheduled' ? 'scheduled' : 'ended',
      operation: result.operation,
    })
  }
  #retireCell(w: Work, c: Cell): void {
    check(
      !w.retiredCells.some(row => row.common.key === c.common.key),
      'common allocation already retired by this Work',
    )
    w.scheduler.release(c.common.key)
    append(w.retiredCells, c)
    this.#replace(w, null)
  }
  #recipientEvent(w: Work): OriginalAnimationDispatch {
    const proof = this.#externalCleanup
    check(proof?.work === w && proof.recipient, 'actual recipient cancellation required')
    const o = this.#owners(),
      invocation = (
        require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      ).readAuthorityNpcRecipientFleeInvocation(o.world, this, w.draft),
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
  #drainCancellation(w: Work): void {
    for (let i = 0; i < 32; i++) {
      const c = this.#cell(w)
      if (!c.state.process) {
        check(!c.state.active, 'interruption did not terminate')
        break
      }
      if (this.#externalCleanup?.recipient) this.#recipientEvent(w)
      const p = c.state.process,
        result = stepOriginalAttackGoalRun(c.state, p.animationMs, p.scheduleBase, this.#host(w))
      this.#replace(w, freeze({ ...c, state: result.state }))
      if (this.#externalCleanup?.recipient) this.#recipientEvent(w)
      if (result.status === 'ended') {
        if (!this.#externalCleanup?.recipient)
          check(!w.scheduler.selected(), 'external interruption cannot free an executing event')
        this.#retireCell(w, c)
        if (this.#externalCleanup?.recipient) this.#recipientEvent(w)
        return
      }
    }
    check(w.after.cell === null, 'bounded native cancellation did not finish')
  }
  stepSelected(draft: ScriptTransactionDraft): AuthorityOriginalAttackStep {
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'Attack payload is reserved for restore',
    )
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'Attack dispatch is not reentrant')
      this.#busy = true
      try {
        return this.#advance(this.#work(draft))
      } finally {
        this.#busy = false
      }
    })
  }
  cancel(draft: ScriptTransactionDraft): void {
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'Attack payload is reserved for restore',
    )
    const o = this.#owners()
    apply(assertDraft, o.scripts.engine, [draft])
    draft.guard(() => {
      check(!this.#busy, 'Attack cancellation is not reentrant')
      this.#busy = true
      try {
        const w = this.#work(draft)
        check(
          !this.#externalCleanup && !w.scheduler.selected(),
          'external Attack cleanup requires an unselected scheduler boundary',
        )
        if (w.after.cell) this.#externalCleanup = freeze({ work: w, cell: w.after.cell })
        this.#interrupt(w, o.actor.sourcePath, 3)
      } finally {
        this.#externalCleanup = null
        this.#busy = false
      }
    })
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft): PreparedScriptParticipant | undefined {
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'Attack payload is reserved for restore',
    )
    const w = this.#pending
    if (!w) return undefined
    check(w.draft === draft && !this.#busy && !this.#current, 'finish actual native operation before finalization')
    assertScriptFinalizingDraft(this.#owners().scripts.engine, draft)
    check(!w.after.cell?.pendingInitial && !w.postFidget, 'incomplete native registration or idle tail')
    this.#review(w, 'preparing')
    w.after = freeze({ ...w.after, revision: w.before.revision + 1 })
    w.phase = 'sealed'
    const call = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      if (name === 'discard') {
        if (this.#pending === w) {
          check(w.phase !== 'applied', 'undo payload first')
          this.#release(w, false)
        }
        return
      }
      if (name === 'preflightApply' || name === 'apply') {
        this.#review(w, 'sealed')
        if (name === 'apply') {
          check(w.guardApplied, 'actual enlisted Attack guard required')
          this.#state = w.after
          w.phase = 'applied'
        }
        return
      }
      if (name === 'publish') {
        this.#review(w, 'applied')
        this.#release(w, true)
        return
      }
      check(this.#pending === w && (w.phase === 'sealed' || w.phase === 'applied'), 'payload undo phase changed')
      if (name === 'rollback') {
        this.#state = w.before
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
  privateSlot(draft?: ScriptTransactionDraft): AuthorityOriginalAttackCommonGoal | null {
    const w = this.#pending
    check(!w || (draft === w.draft && w.phase === 'preparing'), 'ordinary Attack observation while pending')
    const c = w ? w.after.cell : this.#state.cell
    if (!c) return null
    const active = this.#current?.context?.state ?? c.state
    return freeze({
      cell: c.common,
      flags: active.flags,
      depth: active.frames.length - 1,
      rootGoal: active.frames[0]?.goal ?? -1,
      currentGoal: active.frames[active.frames.length - 1]?.goal ?? -1,
    })
  }
  notifyInventory(
    grant: AuthorityOriginalInventorySpeedGrant,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    const o = this.#owners()
    speed().assertAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, true)
    return draft.guard(() => {
      const b = this.#current
      check(
        actor === o.actor &&
          b?.active &&
          b.kind === 'callback' &&
          b.port === 'release' &&
          b.context &&
          this.#pending === b.work &&
          b.work.draft === draft &&
          b.work.phase === 'preparing',
        'inventory notification is not this actual release Work',
      )
      this.#assertInvocation(b)
      const c = this.#cell(b.work),
        event = b.work.scheduler.selected()
      check(event?.continuation && event.key === c.common.key, 'release event changed')
      const numeric = readOriginalAttackReleaseScope(b.context)
      speed().retainAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, b.work.token)
      apply(setAdd, b.work.grants, [grant])
      stageOriginalAttackInventoryFlags(numeric, b.context)
      speed().assertAuthorityOriginalInventorySpeedGrant(grant, o.world, actor, draft, true)
      this.#assertInvocation(b)
    })
  }
  capturePlanningWork(b: Scope): AuthorityOriginalAttackPayloadPlanningWork {
    apply(payloadMutationCallback, this, [b])
    const w = b.work,
      c = this.#cell(w),
      world = live(this.#world)
    check(world, 'World expired')
    const worldWork = captureAuthorityOriginalAttackWorldWork(world, this, w.scheduler, w.draft),
      cap = freeze({}) as AuthorityOriginalAttackPayloadPlanningWork
    apply(weakSet, planningWorks, [
      cap,
      {
        owner: new WeakRef(this),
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
  captureRequestPlanningWork(b: Scope): AuthorityOriginalAttackPayloadPlanningWork {
    this.#assertInvocation(b)
    check(
      b.active &&
        b.kind === 'request' &&
        (b.retreatPlanning !== null) !== (b.portalPermission !== null) &&
        b.work.scheduler.selected() === null,
      'actual unselected Native planning request required',
    )
    const world = live(this.#world)
    check(world, 'World expired')
    const w = b.work,
      worldWork = captureAuthorityOriginalAttackWorldWork(world, this, w.scheduler, w.draft),
      cap = freeze({}) as AuthorityOriginalAttackPayloadPlanningWork
    apply(weakSet, planningWorks, [
      cap,
      {
        owner: new WeakRef(this),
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
        actorId: this.#owners().actor.sourcePath,
      } satisfies PlanningWork,
    ])
    return cap
  }
  assertPlanningWork(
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
        live(r.owner) === this &&
        live(r.native) === native &&
        live(r.world) === world &&
        live(r.draft) === draft &&
        !this.#closed &&
        live(this.#world) === world,
      'foreign or retired payload planning Work',
    )
    const o = this.#owners()
    check(o.native === native, 'payload planning Native pair changed')
    if (rewound)
      check(
        (this.#pending === w || this.#pending === null) &&
          (w.phase === 'undone' || w.phase === 'discarded') &&
          this.#state === w.before,
        'payload planning Work is not actually rewound',
      )
    else
      check(
        this.#pending === w &&
          (w.phase === 'preparing' || w.phase === 'sealed' || w.phase === 'applied') &&
          this.#state === (w.phase === 'applied' ? w.after : w.before),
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
    assertAuthorityOriginalAttackWorldWork(world, r.worldWork, this, w.scheduler, draft, rewound)
    check(
      !this.#closed && live(this.#world) === world && o.native === native,
      'payload planning metadata retired during close',
    )
  }
  releasePlanningWork(cap: AuthorityOriginalAttackPayloadPlanningWork): void {
    const r =
      cap && typeof cap === 'object' && !isProxy(cap)
        ? (apply(weakGet, planningWorks, [cap]) as PlanningWork | undefined)
        : undefined
    if (!r) return
    check(live(r.owner) === this, 'foreign payload planning Work release')
    apply(weakDelete, planningWorks, [cap])
    const world = live(r.world)
    if (world) releaseAuthorityOriginalAttackWorldWork(world, r.worldWork)
  }
  planningWorkRollbackPhase(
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
        live(row.owner) === this &&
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
    apply(payloadPlanningAssert, this, [cap, native, world, draft, phase !== 'sealed'])
    if (phase !== 'sealed') return 'rewound'
    check(
      this.#pending === w && w.phase === 'sealed' && this.#state === w.before,
      'actual uninstalled Payload prefix required',
    )
    const routes = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    routes.assertAuthorityOriginalAttackWorldWorkUninstalled(world, row.worldWork, this, w.scheduler, draft)
    return 'uninstalled'
  }
  assertMutationCallback(b: Scope): void {
    this.#assertInvocation(b)
    const o = this.#owners(),
      w = b.work,
      c = this.#cell(w),
      event = w.scheduler.selected()
    check(
      b.active &&
        this.#current === b &&
        this.#pending === w &&
        w.phase === 'preparing' &&
        this.#busy &&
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
  /**423560 clears the native current index before its priority6 interrupt.
   * The common queue reservation still owns the retiring event. Authenticate
   * that reservation separately from an executing native table callback.
   * The initial transition is proved against the PRIVATE100-callback state;
   * subsequent cleanup must be an already-installed private budget phase. */
  assertBudgetMutationCallback(b: Scope): void {
    this.#assertInvocation(b)
    const o = this.#owners(),
      w = b.work,
      c = this.#cell(w),
      event = w.scheduler.selected(),
      context = b.context,
      p = context?.state.process,
      before = c.state.process
    check(
      b.active &&
        this.#current === b &&
        this.#pending === w &&
        w.phase === 'preparing' &&
        this.#busy &&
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
  /** Distinct private cancellation proof. It cannot stand in for a selected
   * event, and exists only while this actual owner drains cancel() or a
   * synchronous request's admitted priority interruption. */
  assertExternalCleanupCallback(b: Scope): void {
    this.#assertInvocation(b)
    const proof = this.#externalCleanup,
      o = this.#owners(),
      w = b.work,
      c = this.#cell(w)
    if (proof?.recipient) {
      check(apply(payloadRecipientCleanup, this, [b]), 'actual recipient cleanup role required')
      return
    }
    check(
      proof &&
        proof.work === w &&
        proof.cell.common.key === c.common.key &&
        b.active &&
        this.#current === b &&
        this.#pending === w &&
        this.#busy &&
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
  recipientCleanupCallback(b: Scope): boolean {
    this.#assertInvocation(b)
    const proof = this.#externalCleanup
    if (!proof?.recipient) return false
    const w = b.work,
      c = this.#cell(w),
      o = this.#owners()
    check(
      proof.work === w &&
        proof.cell.common.key === c.common.key &&
        b.active &&
        b.kind === 'callback' &&
        this.#current === b &&
        this.#busy &&
        c.state.process?.origin === 'external' &&
        ((b.port === 'rawInterruptMode' && !b.context) ||
          (b.context?.state.process?.origin === 'external' &&
            (b.port === 'cleanupRoot' || b.port === 'cleanupMotion' || b.port === 'cleanupTurn'))) &&
        b.native === o.native &&
        b.world === o.world,
      'actual recipient external cleanup callback required',
    )
    this.#recipientEvent(w)
    return true
  }
  assertMutationOperation(b: Scope): void {
    this.#assertInvocation(b)
    if (this.#externalCleanup) apply(payloadExternalMutation, this, [b])
    else if (b.context?.state.process?.origin === 'budget') apply(payloadBudgetMutation, this, [b])
    else apply(payloadSelectedMutation, this, [b])
  }
  status(): Readonly<{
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
    this.#owners()
    const c = this.#state.cell
    return freeze({
      active: c !== null,
      pending: this.#pending !== null,
      revision: this.#state.revision,
      activeGoals: this.#state.activeGoals,
      slot: c?.common.slot ?? null,
      allocationSerial: c?.common.allocationSerial ?? null,
      rootGoal: c?.state.frames[0]?.goal ?? null,
      flags: c?.state.flags ?? null,
      dueNative: c?.state.dueNative ?? null,
    })
  }
  /** Committed DATA only. Restoring this image still needs fresh genuine
   * allocation pins and the World's restored scheduler generation. */
  checkpointState(): OriginalAttackPayloadCheckpoint {
    check(!this.#registration, 'finish Source registration before Attack capture')
    check(
      !this.#restore && !this.#restorePreparing && !this.#restoreTransitioning,
      'finish Attack restore before checkpoint capture',
    )
    const owners = this.#owners(),
      before = this.#state
    check(
      !this.#pending && !this.#busy && !this.#current && !this.#externalCleanup,
      'finish Attack transaction before checkpoint capture',
    )
    const c = before.cell
    this.#pins(c?.pins)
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
    const after = this.#owners()
    this.#pins(c?.pins)
    check(
      this.#state === before &&
        !this.#pending &&
        !this.#busy &&
        !this.#current &&
        after.world === owners.world &&
        after.native === owners.native &&
        after.actor === owners.actor &&
        after.references === owners.references,
      'Attack checkpoint changed during capture',
    )
    return freeze({ revision: before.revision, activeGoals: before.activeGoals, goal })
  }
  prepareRestoreBinding(generation: AuthorityOriginalSourceRestoreGeneration): PreparedAuthorityOriginalSourceBinding {
    check(!this.#registration, 'Source registration reserves Attack operands')
    check(
      !this.#restore &&
        !this.#restorePreparing &&
        !this.#restoreTransitioning &&
        !this.#pending &&
        !this.#busy &&
        !this.#current &&
        !this.#externalCleanup &&
        !this.#closed,
      'quiescent Attack payload required for restore',
    )
    const token = freeze({})
    this.#restorePreparing = token
    try {
      const o = this.#owners(),
        before = this.#state,
        r = readAuthorityOriginalAttackPayloadRestore(o.world, this, generation, 'before'),
        image = r.image,
        g = image.goal
      check(
        r.source.references === o.references && image.activeGoals <= 8 && !g?.pendingInitial,
        'incomplete or excessive native Attack registration',
      )
      this.#pins(before.cell?.pins)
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
        this.#restorePreparing === token && !this.#restore && !this.#pending && this.#state === before,
        'Attack changed during restore preparation',
      )
      this.#restore = {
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
      if (this.#restorePreparing === token) this.#restorePreparing = null
    }
    const owner = new WeakRef(this),
      step = (operation: AttackRestoreOperation) => {
        const value = live(owner)
        check(value, 'Attack restore owner expired')
        value.#restoreStep(token, operation)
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
  #restoreStep(token: object, operation: AttackRestoreOperation): void {
    check(!this.#restorePreparing && !this.#restoreTransitioning, 'Attack restore transition is nonreentrant')
    this.#restoreTransitioning = true
    try {
      const w = this.#restore
      if (!w) {
        check(operation === 'discard' && this.#retiredRestores.has(token), 'Attack restore expired')
        return
      }
      check(w.token === token, 'foreign Attack restore')
      const review = (phase: 'before' | 'installed' | 'publication' | 'rollback-complete') => {
          const o = this.#owners(),
            r = readAuthorityOriginalAttackPayloadRestore(o.world, this, w.generation, phase)
          check(
            r.image === w.image &&
              this.#state === (w.phase === 'applied' ? w.after : w.before) &&
              !this.#pending &&
              !this.#busy &&
              !this.#current,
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
          if (w.phase === 'applied') this.#pins(w.after?.cell?.pins)
          else if (phase === 'before' || phase === 'rollback-complete') this.#pins(w.before.cell?.pins)
          return o
        },
        release = (published: boolean) => {
          if (!published && w.after?.cell) this.#disposePins(w.after.cell.pins)
          if (published && w.before.cell && w.before.cell.pins !== w.after?.cell?.pins)
            this.#disposePins(w.before.cell.pins)
          this.#retiredRestores.add(token)
          this.#restore = null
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
          if (cell) this.#pins(pins)
          w.after = freeze({ revision: w.image.revision, activeGoals: w.image.activeGoals, cell })
          this.#state = w.after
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
        this.#state = w.before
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
        this.#state === w.before &&
          w.after === null &&
          !this.#pending &&
          !this.#busy &&
          !this.#current &&
          !this.#closed,
        'prepared Attack restore private prefix changed',
      )
      release(false)
    } finally {
      this.#restoreTransitioning = false
    }
  }
  assertCanDispose(): void {
    check(
      !this.#registration &&
        !this.#restore &&
        !this.#restorePreparing &&
        !this.#restoreTransitioning &&
        !this.#busy &&
        !this.#pending &&
        !this.#current,
      'finish Attack operation and rollback/discard before disposal',
    )
  }
  dispose(): void {
    apply(payloadDisposeCheck, this, [])
    if (this.#state.cell) this.#disposePins(this.#state.cell.pins)
    this.#state = freeze({ revision: 0, cell: null, activeGoals: 0 })
    this.#closed = true
  }
  static #requestReading(b: Scope): AuthorityOriginalAttackRequestReading {
    const self = live(b.owner)!
    self.#assertInvocation(b)
    const o = self.#owners(),
      w = b.work,
      active = () => {
        check(b.active, 'native request expired')
        self.#assertInvocation(b)
      }
    return freeze({
      actor: o.actor,
      target: b.target,
      actorId: o.actor.sourcePath,
      targetId: b.target?.sourcePath ?? null,
      soundId: b.soundId,
      movement: b.movement,
      idle: b.idle,
      flee: b.flee,
      useObject: b.useObject,
      portalPermission: b.portalPermission
        ? freeze({ portal: b.portalPermission.portal, rotation: b.portalPermission.rotation })
        : null,
      completePortalPermission: (code: number) => {
        active()
        check(
          b.kind === 'request' &&
            b.portalPermission &&
            b.portalPermission.result === null &&
            w.scheduler.selected() === null,
          'actual one-shot Portal permission result required',
        )
        b.portalPermission.result = integer(code, 0, 5)
      },
      retreatDistance: b.retreatPlanning?.distance ?? null,
      equipmentKind: b.equipment?.kind ?? null,
      completeEquipment: (result: import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation) => {
        active()
        check(
          b.kind === 'request' &&
            b.equipment &&
            b.equipment.result === null &&
            w.scheduler.selected() === null &&
            Object.isFrozen(result) &&
            result.kind === b.equipment.kind,
          'actual one-shot equipment result required',
        )
        b.equipment.result = result
      },
      completeRetreatPlanning: (result: OriginalRetreatPathResult) => {
        active()
        check(
          b.kind === 'request' &&
            b.retreatPlanning &&
            b.retreatPlanning.result === null &&
            w.scheduler.selected() === null,
          'actual one-shot request planning result required',
        )
        check(
          result &&
            typeof result === 'object' &&
            !isProxy(result) &&
            Array.isArray(result.target) &&
            !isProxy(result.target) &&
            result.target.length === 2 &&
            Array.isArray(result.writtenDirections) &&
            !isProxy(result.writtenDirections) &&
            result.writtenDirections.length <= 100,
          'bounded native retreat result required',
        )
        b.retreatPlanning.result = freeze({
          count: integer(result.count),
          partialCount: integer(result.partialCount, -0x80000000, 0x7fffffff),
          target: freeze([integer(result.target[0]), integer(result.target[1])] as const),
          flags: integer(result.flags),
          writtenDirections: freeze(result.writtenDirections.map(v => integer(v, 0, 7))),
        })
      },
      prepareFidgetGoal: (id: string, goal: 2) => {
        active()
        return self.#prepareFidget(b, id, goal)
      },
      addFidgetGoal: (value: object) => {
        active()
        return self.#addFidget(b, value)
      },
      isFidgeting: (id: string) => {
        active()
        return self.#idleQuery(b, id, 'fidget')
      },
      hasMainGoal: (id: string) => {
        active()
        return self.#idleQuery(b, id, 'main')
      },
      compatibleMovement: () => {
        active()
        return self.#compatibleMovement(b)
      },
      enableExistingRunning: (g: object) => {
        active()
        self.#enableExistingRunning(b, g)
      },
      movementLocation: (g: object) => {
        active()
        return self.#movementLocation(b, g)
      },
      retargetMovement: (g: object, at: Readonly<{ low: number; high: number }>) => {
        active()
        self.#retargetMovement(b, g, at)
      },
      setMovementLocation: (g: object, at: Readonly<{ low: number; high: number }>) => {
        active()
        self.#setMovementLocation(b, g, at)
      },
      setMovementValue: (g: object, value: number) => {
        active()
        self.#setMovementValue(b, g, value)
      },
      commonGoal: (id: string) => {
        active()
        return self.#query(w, id)
      },
      hasGoal: (id: string, g: number) => {
        active()
        return self.#has(w, id, g)
      },
      prepareGoal: (id: string, g: 4 | 7 | 18) => {
        active()
        return self.#prepare(b, id, g)
      },
      setGoalTarget: (g: object, id: string | null) => {
        active()
        self.#setTarget(b, g, id)
      },
      setGoalSound: (value: object, sound: number) => {
        active()
        const g = self.#goal(b, value)
        check(!g.added && !b.movement && g.frame.goal === 18, 'actual fresh Attack sound required')
        g.frame.soundId = integer(sound, -0x80000000, 0x7fffffff)
      },
      goalConflicts: (id: string, g: object) => {
        active()
        return self.#conflicts(b, g, id)
      },
      canInterrupt: (id: string, p: 3, s: 0, f: 0) => {
        active()
        check(s === 0 && f === 0, 'unsupported local interruption arguments')
        return self.#interrupt(w, id, p)
      },
      clearActorGoal: (id: string) => {
        active()
        check(!self.#query(w, id), 'reached matching4364D0 requires its literal native mutation')
      },
      addGoal: (g: object) => {
        active()
        return self.#add(b, g)
      },
      completeGoalAdd: (g: object) => {
        active()
        return self.#complete(b, g)
      },
      lastGoal: () => {
        active()
        return w.after.cell ? apply(payloadSlot, self, [w.draft]) : null
      },
      setLastGoalFlags: (value: number) => {
        active()
        const c = self.#cell(w)
        self.#replace(w, freeze({ ...c, state: readOriginalAttackGoalState({ ...c.state, flags: integer(value) }) }))
      },
      close: () => close(b),
    })
  }
  readProjectileRegistration(
    token: AuthorityOriginalAttackCallback,
    native: AuthorityOriginalAttackNative,
    world: AuthorityOriginalSpellWorld,
    value: object,
    draft: ScriptTransactionDraft,
    submitted: boolean,
  ) {
    const b = scope(token, native, world, draft, 'callback')
    check(live(b.owner) === this, 'foreign projectile registration owner')
    return this.#projectileRegistration(b, value, submitted)
  }
  readFidgetRegistration(
    token: AuthorityOriginalAttackCallback,
    native: AuthorityOriginalAttackNative,
    world: AuthorityOriginalSpellWorld,
    value: object,
    draft: ScriptTransactionDraft,
  ) {
    const b = scope(token, native, world, draft, 'callback')
    check(live(b.owner) === this, 'foreign fidget registration owner')
    return this.#readFidgetRegistration(b, value)
  }
  static #callbackReading(b: Scope): AuthorityOriginalAttackCallbackReading {
    const self = live(b.owner)!
    self.#assertInvocation(b)
    const o = self.#owners(),
      w = b.work,
      c = self.#cell(w),
      active = () => {
        check(b.active, 'native callback expired')
        self.#assertInvocation(b)
      },
      state = b.context?.state ?? b.actorState!
    const readScratch = () => {
        active()
        return freeze({ ...w.scheduler.readScratch(c.common.key), frameIntervalMs: state.frameIntervalMs })
      },
      stageScratch = (value: OriginalAnimationPhysicalScratch) => {
        active()
        check(b.context, 'actor-only port cannot replace native timing')
        w.scheduler.stageScratch(c.common.key, value)
        state.frameIntervalMs = value.frameIntervalMs
      }
    return freeze({
      actor: o.actor,
      target: b.target,
      actorId: o.actor.sourcePath,
      targetId: b.target?.sourcePath ?? null,
      context: b.context,
      state,
      cell: c.common,
      event: w.scheduler.selected(),
      port: b.port!,
      control: b.control,
      deferNativeFidget: () => {
        active()
        self.#deferFidget(b)
      },
      prepareFidgetGoal: (id: string, goal: 2) => {
        active()
        return self.#prepareFidget(b, id, goal)
      },
      assertFidgetGoal: (value: object) => {
        active()
        self.#assertFidgetGoal(b, value)
      },
      addFidgetGoal: (value: object) => {
        active()
        return self.#addFidget(b, value)
      },
      interruptProjectile: (
        id: string,
        r: AuthorityPendingProjectileReference,
        capture: AuthorityOriginalAttackPlanningCapture,
        p: 4,
        s: 0,
        f: 1,
      ) => {
        active()
        check(p === 4 && s === 0 && f === 1, 'actual435870 interruption tuple required')
        return self.#interruptProjectile(b, id, r, capture, p, s, f)
      },
      prepareProjectileGoal: (
        id: string,
        r: AuthorityPendingProjectileReference,
        capture: AuthorityOriginalAttackPlanningCapture,
        g: 36,
      ) => {
        active()
        return self.#prepareProjectile(b, id, r, capture, g)
      },
      readProjectileGoal: (value: object) => {
        active()
        return self.#readProjectile(b, value)
      },
      writeProjectileGoalOperands: (value: object, request: Readonly<OriginalProjectileStart>) => {
        active()
        self.#writeProjectileOperands(b, value, request)
      },
      setProjectileGoalWeaponValue: (value: object, word: number) => {
        active()
        self.#setProjectileWeaponValue(b, value, word)
      },
      submitProjectileGoal: (value: object) => {
        active()
        return self.#submitProjectile(b, value)
      },
      readProjectileGoalSubmission: (value: object) => {
        active()
        return self.#projectileSubmission(b, value)
      },
      isFidgeting: (id: string) => {
        active()
        return self.#idleQuery(b, id, 'fidget')
      },
      hasMainGoal: (id: string) => {
        active()
        return self.#idleQuery(b, id, 'main')
      },
      commonGoal: (id: string) => {
        active()
        return self.#query(w, id)
      },
      hasGoal: (id: string, g: number) => {
        active()
        return self.#has(w, id, g)
      },
      readScratch,
      stageScratch,
      setPathWordCE0: (value: 0) => {
        check(value === 0, 'nativeCE0 zero required')
        const scratch = readScratch()
        stageScratch({ ...scratch, path: { ...scratch.path, maximumSteps: 0 } })
      },
      slotFlags: () => {
        active()
        return state.flags
      },
      setSlotFlags: (value: number) => {
        active()
        check(b.context, 'actor-only port cannot write a VM frame')
        state.flags = integer(value)
      },
      close: () => close(b),
    })
  }
  static {
    payloadInvocation = (owner, b) => owner.#assertInvocation(b)
    payloadRequestReading = b => AuthorityOriginalAttackPayload.#requestReading(b)
    payloadCallbackReading = b => AuthorityOriginalAttackPayload.#callbackReading(b)
  }
}
type AttackRestoreOperation =
  'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'rollbackComplete' | 'publish' | 'discard'
export function readAuthorityOriginalAttackRequest(
  token: AuthorityOriginalAttackRequest,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackRequestReading {
  return payloadRequestReading(scope(token, native, world, draft, 'request'))
}
export function readAuthorityOriginalAttackCallback(
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackCallbackReading {
  return payloadCallbackReading(scope(token, native, world, draft, 'callback'))
}
const payloadRunRequest = AuthorityOriginalAttackPayload.prototype.requestRunTo
const payloadMoveRequest = AuthorityOriginalAttackPayload.prototype.requestMovement
const payloadRequest = AuthorityOriginalAttackPayload.prototype.request,
  payloadStep = AuthorityOriginalAttackPayload.prototype.stepSelected,
  payloadCancel = AuthorityOriginalAttackPayload.prototype.cancel,
  payloadFinalize = AuthorityOriginalAttackPayload.prototype.prepareFinalizedWorld,
  payloadSlot = AuthorityOriginalAttackPayload.prototype.privateSlot,
  payloadInventory = AuthorityOriginalAttackPayload.prototype.notifyInventory,
  payloadStatus = AuthorityOriginalAttackPayload.prototype.status,
  payloadDisposeCheck = AuthorityOriginalAttackPayload.prototype.assertCanDispose,
  payloadDispose = AuthorityOriginalAttackPayload.prototype.dispose
const payloadCheckpoint = AuthorityOriginalAttackPayload.prototype.checkpointState
const payloadRestore = AuthorityOriginalAttackPayload.prototype.prepareRestoreBinding
export function prepareAuthorityOriginalAttackPayloadRestore(
  owner: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  return apply(payloadRestore, owner, [generation])
}
export function snapshotAuthorityOriginalAttackPayload(
  owner: AuthorityOriginalAttackPayload,
): OriginalAttackPayloadCheckpoint {
  return apply(payloadCheckpoint, owner, [])
}
export function requestAuthorityOriginalMovePayload(
  owner: AuthorityOriginalAttackPayload,
  location: Readonly<{ low: number; high: number }>,
  value: number,
  draft: ScriptTransactionDraft,
): number {
  return apply(payloadMoveRequest, owner, [location, value, draft])
}
export function requestAuthorityOriginalAttackPayload(
  owner: AuthorityOriginalAttackPayload,
  target: AuthorityEntity | null,
  sound: number,
  draft: ScriptTransactionDraft,
): number {
  return apply(payloadRequest, owner, [target, sound, draft])
}
const payloadRecipientFlee = AuthorityOriginalAttackPayload.prototype.requestRecipientFlee
export function requestAuthorityOriginalRecipientFlee(
  owner: AuthorityOriginalAttackPayload,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadRecipientFlee, owner, [world, draft])
}
const payloadTheftTurn = AuthorityOriginalAttackPayload.prototype.requestTheftTurn
export function requestAuthorityOriginalPcTheftTurn(
  owner: AuthorityOriginalAttackPayload,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackPayload['requestTheftTurn']> {
  return apply(payloadTheftTurn, owner, [world, draft])
}
export function stepAuthorityOriginalAttackPayload(
  owner: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackPayload['stepSelected']> {
  return apply(payloadStep, owner, [draft])
}
export function cancelAuthorityOriginalAttackPayload(
  owner: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): void {
  apply(payloadCancel, owner, [draft])
}
export function prepareAuthorityOriginalAttackPayloadFinalizedWorld(
  owner: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): PreparedScriptParticipant | undefined {
  return apply(payloadFinalize, owner, [draft])
}
export function readAuthorityOriginalAttackPayloadSlot(
  owner: AuthorityOriginalAttackPayload,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalAttackCommonGoal | null {
  return apply(payloadSlot, owner, [draft])
}
export function notifyAuthorityOriginalAttackInventory(
  owner: AuthorityOriginalAttackPayload,
  grant: AuthorityOriginalInventorySpeedGrant,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  apply(payloadInventory, owner, [grant, actor, draft])
}
export function assertAuthorityOriginalAttackPayloadCanDispose(owner: AuthorityOriginalAttackPayload): void {
  apply(payloadDisposeCheck, owner, [])
}
export function disposeAuthorityOriginalAttackPayload(owner: AuthorityOriginalAttackPayload): void {
  apply(payloadDispose, owner, [])
}

export function readAuthorityOriginalAttackPayloadStatus(
  owner: AuthorityOriginalAttackPayload,
): ReturnType<AuthorityOriginalAttackPayload['status']> {
  return apply(payloadStatus, owner, [])
}

const payloadSelectedMutation = AuthorityOriginalAttackPayload.prototype.assertMutationCallback,
  payloadExternalMutation = AuthorityOriginalAttackPayload.prototype.assertExternalCleanupCallback,
  payloadBudgetMutation = AuthorityOriginalAttackPayload.prototype.assertBudgetMutationCallback,
  payloadMutationCallback = AuthorityOriginalAttackPayload.prototype.assertMutationOperation
const payloadRecipientCleanup = AuthorityOriginalAttackPayload.prototype.recipientCleanupCallback
export function isAuthorityOriginalRecipientFleeCleanup(
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  const b = scope(token, native, world, draft, 'callback'),
    owner = live(b.owner)
  check(owner, 'payload recipient cleanup owner expired')
  return apply(payloadRecipientCleanup, owner, [b]) as boolean
}
/** Private invocation/cell proof only. The genuine Native owner computes and
 * stages its own state; no incoming value or callback DTO is admitted here. */
export function assertAuthorityOriginalAttackMutationCallback(
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  const b = scope(token, native, world, draft, 'callback'),
    owner = live(b.owner)
  check(owner, 'payload owner expired')
  apply(payloadMutationCallback, owner, [b])
}

const payloadPlanningCapture = AuthorityOriginalAttackPayload.prototype.capturePlanningWork,
  payloadPlanningAssert = AuthorityOriginalAttackPayload.prototype.assertPlanningWork,
  payloadPlanningRelease = AuthorityOriginalAttackPayload.prototype.releasePlanningWork
export function captureAuthorityOriginalAttackPayloadPlanningWork(
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPayloadPlanningWork {
  const b = scope(token, native, world, draft, 'callback'),
    owner = live(b.owner)
  check(owner, 'payload planning owner expired')
  return apply(payloadPlanningCapture, owner, [b])
}
export function assertAuthorityOriginalAttackPayloadPlanningWork(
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
    owner = r && live(r.owner)
  check(owner, 'foreign or retired payload planning Work')
  apply(payloadPlanningAssert, owner, [cap, native, world, draft, rewound])
}
export function releaseAuthorityOriginalAttackPayloadPlanningWork(
  cap: AuthorityOriginalAttackPayloadPlanningWork,
): void {
  const r =
      cap && typeof cap === 'object' && !isProxy(cap)
        ? (apply(weakGet, planningWorks, [cap]) as PlanningWork | undefined)
        : undefined,
    owner = r && live(r.owner)
  if (owner) apply(payloadPlanningRelease, owner, [cap])
  else if (r) apply(weakDelete, planningWorks, [cap])
}

const payloadFidgetRegistration = AuthorityOriginalAttackPayload.prototype.readFidgetRegistration
export function readAuthorityOriginalFidgetRegistration(
  payload: AuthorityOriginalAttackPayload,
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  value: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackPayload['readFidgetRegistration']> {
  return apply(payloadFidgetRegistration, payload, [token, native, world, value, draft])
}

const payloadProjectileRegistration = AuthorityOriginalAttackPayload.prototype.readProjectileRegistration
export function readAuthorityOriginalProjectileRegistration(
  payload: AuthorityOriginalAttackPayload,
  token: AuthorityOriginalAttackCallback,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  value: object,
  draft: ScriptTransactionDraft,
  submitted: boolean,
): ReturnType<AuthorityOriginalAttackPayload['readProjectileRegistration']> {
  return apply(payloadProjectileRegistration, payload, [token, native, world, value, draft, submitted])
}

const payloadAllocationLease = Manager.prototype.captureEntityAllocation,
  payloadProjectilePins = AuthorityOriginalAttackPayload.prototype.prepareProjectileRegistrationPins
const payloadSourceRegistration = AuthorityOriginalAttackPayload.prototype.prepareRegistrationBinding
export function prepareAuthorityOriginalAttackRegistration(
  payload: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  return apply(payloadSourceRegistration, payload, [generation])
}
export function prepareAuthorityOriginalAttackProjectileRegistrationPins(
  payload: AuthorityOriginalAttackPayload,
  ...args: Parameters<AuthorityOriginalAttackPayload['prepareProjectileRegistrationPins']>
): ReturnType<AuthorityOriginalAttackPayload['prepareProjectileRegistrationPins']> {
  return apply(payloadProjectilePins, payload, args)
}

/** Actual paired Native433C80 queue request; no external goal record is admitted. */
export function requestAuthorityOriginalRunToPayload(
  owner: AuthorityOriginalAttackPayload,
  location: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): number {
  return apply(payloadRunRequest, owner, [location, draft])
}

const payloadRequestPlanning = AuthorityOriginalAttackPayload.prototype.captureRequestPlanningWork,
  payloadRetreatPlanning = AuthorityOriginalAttackPayload.prototype.planRetreat
export function captureAuthorityOriginalAttackPayloadRequestPlanningWork(
  token: AuthorityOriginalAttackRequest,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPayloadPlanningWork {
  const b = scope(token, native, world, draft, 'request'),
    owner = live(b.owner)
  check(owner, 'request planning owner expired')
  return apply(payloadRequestPlanning, owner, [b])
}
export function planAuthorityOriginalAttackPayloadRetreat(
  owner: AuthorityOriginalAttackPayload,
  target: AuthorityEntity,
  distance: number,
  draft: ScriptTransactionDraft,
): OriginalRetreatPathResult {
  return apply(payloadRetreatPlanning, owner, [target, distance, draft])
}
const payloadEquipment = AuthorityOriginalAttackPayload.prototype.maintainEquipment
export function maintainAuthorityOriginalAttackPayloadEquipment(
  owner: AuthorityOriginalAttackPayload,
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation {
  return apply(payloadEquipment, owner, [kind, target, draft])
}

const payloadFleeRequest = AuthorityOriginalAttackPayload.prototype.requestFlee
export function requestAuthorityOriginalFleePayload(
  payload: AuthorityOriginalAttackPayload,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadFleeRequest, payload, [target, draft]) as 0 | 1
}

const payloadPortalPermission = AuthorityOriginalAttackPayload.prototype.queryPortalPermission
export function queryAuthorityOriginalPayloadPortalPermission(
  owner: AuthorityOriginalAttackPayload,
  portal: AuthorityEntity,
  rotation: number,
  draft: ScriptTransactionDraft,
): number {
  return apply(payloadPortalPermission, owner, [portal, rotation, draft]) as number
}

const payloadUseObjectRequest = AuthorityOriginalAttackPayload.prototype.requestUseObject
export function requestAuthorityOriginalUseObjectPayload(
  owner: AuthorityOriginalAttackPayload,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadUseObjectRequest, owner, [target, draft]) as 0 | 1
}

const payloadPlanningRollbackPhase = AuthorityOriginalAttackPayload.prototype.planningWorkRollbackPhase
export function readAuthorityOriginalAttackPayloadPlanningRollbackPhase(
  cap: AuthorityOriginalAttackPayloadPlanningWork,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalAttackPayload['planningWorkRollbackPhase']> {
  const row =
      cap && typeof cap === 'object' && !isProxy(cap)
        ? (apply(weakGet, planningWorks, [cap]) as PlanningWork | undefined)
        : undefined,
    owner = row && live(row.owner)
  check(owner, 'actual retained Payload planning work required')
  return apply(payloadPlanningRollbackPhase, owner, [cap, native, world, draft])
}
export function assertAuthorityOriginalAttackPayloadPlanningUninstalled(
  cap: AuthorityOriginalAttackPayloadPlanningWork,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): void {
  check(
    readAuthorityOriginalAttackPayloadPlanningRollbackPhase(cap, native, world, draft) === 'uninstalled',
    'actual uninstalled Payload prefix required',
  )
}
