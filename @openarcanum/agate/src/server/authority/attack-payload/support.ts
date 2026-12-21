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
import type AuthorityOriginalAttackPayload from '../AuthorityOriginalAttackPayload'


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
  completeEquipment(result: import('../OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation): void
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
export interface Pin {
  readonly entity: WeakRef<AuthorityEntity>
  readonly id: string
  readonly path: string
  readonly handle: OriginalAttackHandle
  readonly stamp: EntityPlanningAllocationStamp
}
export interface Pins {
  readonly rows: readonly Pin[]
  disposed: boolean
}
export interface Cell {
  readonly common: OriginalAnimationCellView
  readonly state: OriginalAttackGoalState
  readonly target: WeakRef<AuthorityEntity> | null
  readonly targetId: string | null
  readonly pins: Pins
  readonly pendingInitial: boolean
  readonly goalFlags: 0
}
export interface State {
  readonly revision: number
  readonly cell: Cell | null
  readonly activeGoals: number
}
export interface AttackRestore {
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
export interface Work {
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
export interface Scope {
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
    result: import('../OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation | null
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
export interface PlanningWork {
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
export const planningWorks = new WeakMap<AuthorityOriginalAttackPayloadPlanningWork, PlanningWork>()
export interface FidgetGoal {
  readonly scope: Scope
  readonly actor: WeakRef<AuthorityEntity>
  readonly data: OriginalInitializedActorGoalData
  registered: boolean
}
export interface ProjectileGoal {
  readonly scope: WeakRef<Scope>
  readonly id: string
  readonly reference: AuthorityPendingProjectileReference
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  data: OriginalInitializedActorGoalData
  operandsWritten: boolean
  weaponWritten: boolean
  submitted: boolean
}
export interface Goal {
  readonly scope: Scope
  readonly frame: OriginalAttackGoalFrame
  readonly goalFlags: 0
  target: AuthorityEntity | null
  added: boolean
  completed: boolean
}
export const movementGoals = new WeakMap<object, { readonly scope: Scope; readonly common: OriginalAnimationCellView }>()
export const apply = Reflect.apply,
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
export const scopes = new WeakMap<object, Scope>(),
  goals = new WeakMap<object, Goal>(),
  fidgetGoals = new WeakMap<object, FidgetGoal>(),
  projectileGoals = new WeakMap<object, ProjectileGoal>()
export const nullHandle = freeze({ low: 0, high: 0 })
export let payloadInvocation: (owner: AuthorityOriginalAttackPayload, b: Scope) => void,
  payloadRequestReading: (b: Scope) => AuthorityOriginalAttackRequestReading,
  payloadCallbackReading: (b: Scope) => AuthorityOriginalAttackCallbackReading
export function fail(detail: string): never {
  throw Object.assign(new Error('Original Source Attack payload: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD',
  })
}
export function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
export function integer(v: unknown, min = 0, max = 0xffffffff): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded native scalar required')
  return v
}
export function append<T>(a: T[], value: T): void {
  const d = create(null)
  d.value = value
  d.enumerable = true
  d.configurable = true
  d.writable = true
  define(a, String(a.length), d)
}
export function live<T extends object>(ref: WeakRef<T>): T | undefined {
  return apply(deref, ref, [])
}
export function same(a: OriginalAttackHandle, b: OriginalAttackHandle): boolean {
  return a.low === b.low && a.high === b.high
}
export function scope(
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
export function close(b: Scope): void {
  b.active = false
  if (b.token) {
    apply(weakDelete, scopes, [b.token])
    b.token = null
  }
}
/** Private storage/dispatch for one ACTUAL Source actor. World privately pairs
 * the genuine Native/Input producer before any request can enter. Constructor
 * shape, numeric frames and this class identity confer no Source admission. */

export function bindAttackPayloadCallbacks(
  inv: typeof payloadInvocation,
  req: typeof payloadRequestReading,
  cb: typeof payloadCallbackReading,
): void {
  payloadInvocation = inv
  payloadRequestReading = req
  payloadCallbackReading = cb
}
