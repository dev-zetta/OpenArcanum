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
import {
  append,
  apply,
  check,
  close,
  fidgetGoals,
  freeze,
  goals,
  handleFor,
  integer,
  isProxy,
  live,
  movementGoals,
  nullHandle,
  payloadCallbackReading,
  payloadInvocation,
  payloadRequestReading,
  planningWorks,
  projectileGoals,
  same,
  scope,
  weakDelete,
  weakGet,
  weakSet,
  type AttackRestore,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackCallbackReading,
  type AuthorityOriginalAttackCommonGoal,
  type AuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackPort,
  type AuthorityOriginalAttackRequest,
  type AuthorityOriginalAttackRequestReading,
  type Cell,
  type FidgetGoal,
  type Goal,
  type Pins,
  type PlanningWork,
  type ProjectileGoal,
  type Scope,
  type State,
  type Work,
  bindAttackPayloadCallbacks,
} from './attack-payload/support'
import {
  _m__p_pins as __p_pinsImpl,
  _m__p_capture as __p_captureImpl,
  _m__p_disposePins as __p_disposePinsImpl,
  _m_prepareProjectileRegistrationPins as _prepareProjectileRegistrationPinsImpl,
  _m_prepareRegistrationBinding as _prepareRegistrationBindingImpl,
  _m__p_work as __p_workImpl,
  _m__p_release as __p_releaseImpl,
  _m__p_cell as __p_cellImpl,
  _m__p_invoke as __p_invokeImpl,
  _m__p_assertInvocation as __p_assertInvocationImpl,
  _m_request as _requestImpl,
  _m_requestRecipientFlee as _requestRecipientFleeImpl,
  _m_requestTheftTurn as _requestTheftTurnImpl,
  _m__p_requestTargetGoal as __p_requestTargetGoalImpl,
  _m__p_requestMovement as __p_requestMovementImpl,
  _m_maintainEquipment as _maintainEquipmentImpl,
  _m_planRetreat as _planRetreatImpl,
  _m_queryPortalPermission as _queryPortalPermissionImpl,
  _m__p_has as __p_hasImpl,
  _m__p_idleQuery as __p_idleQueryImpl,
  _m__p_projectileReference as __p_projectileReferenceImpl,
  _m__p_interruptProjectile as __p_interruptProjectileImpl,
  _m__p_prepareProjectile as __p_prepareProjectileImpl,
  _m__p_readProjectile as __p_readProjectileImpl,
  _m__p_writeProjectileOperands as __p_writeProjectileOperandsImpl,
  _m__p_projectileRegistration as __p_projectileRegistrationImpl,
  _m__p_submitProjectile as __p_submitProjectileImpl,
  _m__p_prepareFidget as __p_prepareFidgetImpl,
  _m__p_assertFidgetGoal as __p_assertFidgetGoalImpl,
  _m__p_addFidget as __p_addFidgetImpl,
  _m__p_deferFidget as __p_deferFidgetImpl,
  _m__p_prepare as __p_prepareImpl,
  _m__p_movement as __p_movementImpl,
  _m__p_retargetMovement as __p_retargetMovementImpl,
  _m__p_setMovementLocation as __p_setMovementLocationImpl,
  _m__p_conflicts as __p_conflictsImpl,
  _m__p_interrupt as __p_interruptImpl,
  _m__p_add as __p_addImpl,
  _m__p_freeContributions as __p_freeContributionsImpl,
  _m__p_host as __p_hostImpl,
} from './attack-payload/methods-1'
import {
  _m__p_advance as __p_advanceImpl,
  _m__p_recipientEvent as __p_recipientEventImpl,
  _m__p_drainCancellation as __p_drainCancellationImpl,
  _m_stepSelected as _stepSelectedImpl,
  _m_cancel as _cancelImpl,
  _m_prepareFinalizedWorld as _prepareFinalizedWorldImpl,
  _m_privateSlot as _privateSlotImpl,
  _m_notifyInventory as _notifyInventoryImpl,
  _m_capturePlanningWork as _capturePlanningWorkImpl,
  _m_captureRequestPlanningWork as _captureRequestPlanningWorkImpl,
  _m_assertPlanningWork as _assertPlanningWorkImpl,
  _m_planningWorkRollbackPhase as _planningWorkRollbackPhaseImpl,
  _m_assertMutationCallback as _assertMutationCallbackImpl,
  _m_assertBudgetMutationCallback as _assertBudgetMutationCallbackImpl,
  _m_assertExternalCleanupCallback as _assertExternalCleanupCallbackImpl,
  _m_recipientCleanupCallback as _recipientCleanupCallbackImpl,
  _m_status as _statusImpl,
  _m_checkpointState as _checkpointStateImpl,
  _m_prepareRestoreBinding as _prepareRestoreBindingImpl,
  _m__p_restoreStep as __p_restoreStepImpl,
  _m_assertCanDispose as _assertCanDisposeImpl,
  _m_readProjectileRegistration as _readProjectileRegistrationImpl,
} from './attack-payload/methods-2'
export {
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackCallbackReading,
  type AuthorityOriginalAttackCommonGoal,
  type AuthorityOriginalAttackPayloadPlanningWork,
  type AuthorityOriginalAttackPort,
  type AuthorityOriginalAttackRequest,
  type AuthorityOriginalAttackRequestReading,
  type AuthorityOriginalAttackSchedulerWork,
  type AuthorityOriginalAttackStep,
} from './attack-payload/support'

export default class AuthorityOriginalAttackPayload {
  readonly _p_world: WeakRef<AuthorityOriginalSpellWorld>
  readonly _p_pinRegistrations = new WeakMap<
    EntityPlanningAllocationStamp,
    { readonly registry: ReadonlyMap<string, Entity>; readonly stamp: EntityPlanningAllocationStamp }
  >()
  _p_state: State = freeze({ revision: 0, cell: null, activeGoals: 0 })
  _p_externalCleanup: Readonly<{
    work: Work
    cell: Cell
    recipient?: Readonly<{ event: OriginalAnimationDispatch; cell: OriginalAnimationCellView }>
  }> | null = null
  _p_pending: Work | null = null
  _p_busy = false
  _p_current: Scope | null = null
  _p_closed = false
  _p_restore: AttackRestore | null = null
  _p_restorePreparing: object | null = null
  _p_restoreTransitioning = false
  _p_registration: object | null = null
  readonly _p_retiredRestores = new WeakSet<object>()
  constructor(world: AuthorityOriginalSpellWorld) {
    this._p_world = new WeakRef(world)
  }
  _p_owners() {
    check(!this._p_closed, 'payload disposed')
    const world = live(this._p_world)
    check(world, 'World expired')
    return readAuthorityOriginalAttackPayloadOwners(world, this)
  }
  _p_review(w: Work, phase: Work['phase']): void {
    const o = this._p_owners()
    check(
      this._p_pending === w && w.phase === phase && this._p_state === (phase === 'applied' ? w.after : w.before),
      'payload reservation or phase changed',
    )
    assertAuthorityOriginalAttackPayloadCurrent(o.world, this, w.draft, phase)
    this._p_pins(w.before.cell?.pins)
    if (w.after.cell?.pins !== w.before.cell?.pins) this._p_pins(w.after.cell?.pins)
  }
  _p_pins(pins: Pins | undefined) {
    return __p_pinsImpl(this, pins)
  }
  _p_capture(w: Work, target: AuthorityEntity | null) {
    return __p_captureImpl(this, w, target)
  }
  _p_disposePins(p: Pins) {
    return __p_disposePinsImpl(this, p)
  }
  prepareProjectileRegistrationPins(world: AuthorityOriginalSpellWorld, grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration, transactions: import('./AuthorityItemTransactions').default, draft: ScriptTransactionDraft) {
    return _prepareProjectileRegistrationPinsImpl(this, world, grant, transactions, draft)
  }
  /** Renew the same operands through a genuine Source registry transaction.
   * Equal IDs and pooled objects cannot substitute their original leases. */
  prepareRegistrationBinding(generation: AuthorityOriginalSourceRestoreGeneration) {
    return _prepareRegistrationBindingImpl(this, generation)
  }
  _p_work(draft: ScriptTransactionDraft) {
    return __p_workImpl(this, draft)
  }
  _p_release(w: Work, published: boolean) {
    return __p_releaseImpl(this, w, published)
  }
  _p_cell(w: Work) {
    return __p_cellImpl(this, w)
  }
  _p_replace(w: Work, cell: Cell | null): void {
    w.after = freeze({ ...w.after, cell })
  }
  _p_invoke(w: Work, kind: 'request' | 'callback', target: AuthorityEntity | null, port: AuthorityOriginalAttackPort | null, c: OriginalAttackGoalContext | null, state: OriginalAttackGoalState | null, control?: number, soundId = -1, movement: Scope['movement'] = null, idle = false, retreatPlanning: Scope['retreatPlanning'] = null, equipment: Scope['equipment'] = null, flee = false, portalPermission: Scope['portalPermission'] = null, useObject: AuthorityEntity | null = null) {
    return __p_invokeImpl(this, w, kind, target, port, c, state, control, soundId, movement, idle, retreatPlanning, equipment, flee, portalPermission, useObject)
  }
  _p_assertInvocation(b: Scope) {
    return __p_assertInvocationImpl(this, b)
  }
  request(target: AuthorityEntity | null, soundId: number, draft: ScriptTransactionDraft) {
    return _requestImpl(this, target, soundId, draft)
  }
  /**434980 under the OTHER actor's selected melee release. This is a real
   * recipient request, not an unselected request token or Native VM callback. */
  requestRecipientFlee(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _requestRecipientFleeImpl(this, world, draft)
  }
  /**433440 under the actual selected PC theft notification. The constructor
   * owns a new Native53 cell; it does not mint an execution callback token. */
  requestTheftTurn(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _requestTheftTurnImpl(this, world, draft)
  }
  requestMovement(
    location: Readonly<{ low: number; high: number }>,
    value: number,
    draft: ScriptTransactionDraft,
  ): number {
    return this._p_requestMovement(location, value, 7, draft)
  }
  /**434980 at a genuine unselected host/AI request boundary. Admission uses
   * this actual Native owner before44D4E0 initializes/arbitrates goal25. The
   * constructor changes no reaction mode, just as the original routine. */
  requestFlee(target: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
    return this._p_requestTargetGoal(target, 25, draft)
  }
  /** Server-authored NPC Portal38 task. Endpoint omission is paired with the
   * NPC adapter's complete-edge search, independently of local input policy. */
  requestUseObject(target: AuthorityEntity, draft: ScriptTransactionDraft): 0 | 1 {
    return this._p_requestTargetGoal(target, 38, draft)
  }
  _p_requestTargetGoal(target: AuthorityEntity, goal: 25 | 38, draft: ScriptTransactionDraft) {
    return __p_requestTargetGoalImpl(this, target, goal, draft)
  }
  requestRunTo(location: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft): number {
    return this._p_requestMovement(location, -1, 4, draft)
  }
  _p_requestMovement(location: Readonly<{ low: number; high: number }>, value: number, goalType: 4 | 7, draft: ScriptTransactionDraft) {
    return __p_requestMovementImpl(this, location, value, goalType, draft)
  }
  /**4654F0/465170 at a real unselected request boundary. No VM callback is minted. */
  maintainEquipment(kind: 'all' | 'weapon', target: AuthorityEntity | null, draft: ScriptTransactionDraft) {
    return _maintainEquipmentImpl(this, kind, target, draft)
  }
  /**41F6C0 query at a real unselected request boundary. It does not mint a VM callback. */
  planRetreat(target: AuthorityEntity, distance: number, draft: ScriptTransactionDraft) {
    return _planRetreatImpl(this, target, distance, draft)
  }
  /** Authoritative4AEB70 query for NPC decision services. This is an actual
   * unselected request, not a synthesized animation callback or planner. */
  queryPortalPermission(portal: AuthorityEntity, rotation: number, draft: ScriptTransactionDraft) {
    return _queryPortalPermissionImpl(this, portal, rotation, draft)
  }
  _p_query(w: Work, id: string): AuthorityOriginalAttackCommonGoal | null {
    check(typeof id === 'string' && id.length > 0, 'actual Source subject required')
    return readAuthorityOriginalAttackCommonGoal(this._p_owners().world, this, id, w.draft)
  }
  _p_has(w: Work, id: string, goal: number) {
    return __p_hasImpl(this, w, id, goal)
  }
  /**435BD0 reads the actual common allocation and current private Root frame.
   * The numeric DTO below is never a slot/goal capability. Unknown same-subject
   * owners are refused by World's defining commonGoal join before metadata. */
  _p_idleQuery(b: Scope, id: string, kind: 'fidget' | 'main') {
    return __p_idleQueryImpl(this, b, id, kind)
  }
  _p_projectileReference(b: Scope, id: string, reference: AuthorityPendingProjectileReference, capture: AuthorityOriginalAttackPlanningCapture) {
    return __p_projectileReferenceImpl(this, b, id, reference, capture)
  }
  _p_projectile(
    b: Scope,
    id: string,
    reference: AuthorityPendingProjectileReference,
    capture: AuthorityOriginalAttackPlanningCapture,
  ) {
    const handle = this._p_projectileReference(b, id, reference, capture)
    check(this._p_query(b.work, id) === null, 'present projectile goal requires its actual payload and cleanup owner')
    return handle
  }
  _p_interruptProjectile(b: Scope, id: string, reference: AuthorityPendingProjectileReference, capture: AuthorityOriginalAttackPlanningCapture, priority: number, secondary: number, forced: 1) {
    return __p_interruptProjectileImpl(this, b, id, reference, capture, priority, secondary, forced)
  }
  _p_prepareProjectile(b: Scope, id: string, reference: AuthorityPendingProjectileReference, capture: AuthorityOriginalAttackPlanningCapture, goal: 36) {
    return __p_prepareProjectileImpl(this, b, id, reference, capture, goal)
  }
  _p_readProjectile(b: Scope, value: object) {
    return __p_readProjectileImpl(this, b, value)
  }
  _p_writeProjectileOperands(b: Scope, value: object, request: Readonly<OriginalProjectileStart>) {
    return __p_writeProjectileOperandsImpl(this, b, value, request)
  }
  _p_setProjectileWeaponValue(b: Scope, value: object, word: number): void {
    this._p_readProjectile(b, value)
    const g = apply(weakGet, projectileGoals, [value]) as ProjectileGoal
    check(g.operandsWritten && !g.weaponWritten, 'projectile weapon value must follow its actual operand patch once')
    g.data = patchOriginalProjectileGoalWeaponValue(g.data, word)
    g.weaponWritten = true
    this._p_readProjectile(b, value)
  }
  _p_projectileRegistration(b: Scope, value: object, submitted: boolean) {
    return __p_projectileRegistrationImpl(this, b, value, submitted)
  }
  _p_submitProjectile(b: Scope, value: object) {
    return __p_submitProjectileImpl(this, b, value)
  }
  _p_projectileSubmission(b: Scope, value: object): AuthorityOriginalProjectileGoalSubmission {
    this._p_projectileRegistration(b, value, true)
    return readAuthorityOriginalSourceProjectileSubmission(
      b.world,
      this,
      b.native,
      b.token! as AuthorityOriginalAttackCallback,
      value,
      b.work.draft,
    )
  }
  _p_prepareFidget(b: Scope, id: string, goal: 2) {
    return __p_prepareFidgetImpl(this, b, id, goal)
  }
  _p_assertFidgetGoal(b: Scope, value: object) {
    return __p_assertFidgetGoalImpl(this, b, value)
  }
  _p_readFidgetRegistration(b: Scope, value: object) {
    this._p_assertFidgetGoal(b, value)
    const r = apply(weakGet, fidgetGoals, [value]) as FidgetGoal
    return freeze({ actor: live(r.actor)!, data: r.data })
  }
  _p_addFidget(b: Scope, value: object) {
    return __p_addFidgetImpl(this, b, value)
  }
  _p_deferFidget(b: Scope) {
    return __p_deferFidgetImpl(this, b)
  }
  _p_goal(b: Scope, value: object): Goal {
    this._p_assertInvocation(b)
    const g =
      value && typeof value === 'object' && !isProxy(value)
        ? (apply(weakGet, goals, [value]) as Goal | undefined)
        : undefined
    check(g && g.scope === b && !g.completed, 'foreign or expired initialized goal')
    return g
  }
  _p_prepare(b: Scope, id: string, goal: 4 | 7 | 18) {
    return __p_prepareImpl(this, b, id, goal)
  }
  _p_movement(b: Scope, value: object) {
    return __p_movementImpl(this, b, value)
  }
  _p_compatibleMovement(b: Scope): object | null {
    this._p_assertInvocation(b)
    check(b.movement, 'actual movement request required')
    const found = this._p_query(b.work, this._p_owners().actor.sourcePath)
    if (!found || (found.rootGoal !== 7 && found.rootGoal !== 4)) return null
    const c = this._p_cell(b.work),
      value = freeze({})
    apply(weakSet, movementGoals, [value, { scope: b, common: c.common }])
    this._p_movement(b, value)
    return value
  }
  _p_enableExistingRunning(b: Scope, value: object): void {
    check(b.movement?.goalType === 4, 'actual433C80 compatible-slot request required')
    const c = this._p_movement(b, value),
      state = readOriginalAttackGoalState({ ...c.state, flags: (c.state.flags | 0x40) >>> 0 })
    this._p_replace(b.work, freeze({ ...c, state }))
  }
  _p_movementLocation(b: Scope, value: object): Readonly<{ low: number; high: number }> {
    const c = this._p_movement(b, value),
      at = c.state.frames[0]!.targetTile
    check(at, 'movement root LOCATION absent')
    return freeze({ ...at })
  }
  _p_retargetMovement(b: Scope, value: object, location: Readonly<{ low: number; high: number }>) {
    return __p_retargetMovementImpl(this, b, value, location)
  }
  _p_setMovementLocation(b: Scope, value: object, location: Readonly<{ low: number; high: number }>) {
    return __p_setMovementLocationImpl(this, b, value, location)
  }
  _p_setMovementValue(b: Scope, value: object, operand: number): void {
    const g = this._p_goal(b, value)
    check(
      b.movement && !g.added && g.frame.goal === 7 && operand === b.movement.value,
      'actual fresh movement frame40 required',
    )
    g.frame.rangeData = operand
  }
  _p_setTarget(b: Scope, value: object, id: string | null): void {
    const g = this._p_goal(b, value)
    check(!g.added && id === (b.target?.sourcePath ?? null), 'target differs from actual selected operand')
    g.target = b.target
    if (b.target) {
      const o = this._p_owners(),
        h = apply(handleFor, o.references, [b.target])
      check(h, 'actual target Reference required')
      g.frame.target = freeze({ low: h.low, high: h.high })
    } else g.frame.target = nullHandle
  }
  _p_conflicts(b: Scope, value: object, id: string) {
    return __p_conflictsImpl(this, b, value, id)
  }
  _p_interrupt(w: Work, id: string, priority: 2 | 3) {
    return __p_interruptImpl(this, w, id, priority)
  }
  _p_add(b: Scope, value: object) {
    return __p_addImpl(this, b, value)
  }
  _p_complete(b: Scope, value: object): 0 | 1 {
    const g = this._p_goal(b, value),
      w = b.work,
      c = this._p_cell(w)
    check(g.added && !g.completed && c.pendingInitial, 'actual incomplete goal-add tail required')
    w.scheduler.schedule(c.common.key, c.state.dueNative)
    g.completed = true
    this._p_replace(w, freeze({ ...c, pendingInitial: false }))
    return 1
  }
  /**44C840/44C8F0, with the genuine44C9A0 exclusion. These currently
   * admitted frames inherit initialized native+70 flags0 (DWORD index1C).
   * No callback may
   * invent another header or write that unmodeled native flag field. */
  _p_contribution(w: Work, state: OriginalAttackGoalState, goal: OriginalAttackGoalId): 0 | 1 {
    const cell = this._p_cell(w),
      header = readOriginalAttackGoalTable(goal).header,
      current = state.frames[state.frames.length - 1]
    check(cell.goalFlags === 0, 'native per-frame flag domain requires its actual owner')
    const excluded =
      (state.flags & 1) !== 0 &&
      current !== undefined &&
      ((readOriginalAttackGoalTable(current.goal).header[4]! & 1) !== 0 || (cell.goalFlags & 0x80) !== 0)
    return header[1]! > 1 && header[2] === 0 && !excluded ? 1 : 0
  }
  _p_addContribution(w: Work, c: OriginalAttackGoalContext): void {
    check(c.depth >= 0 && c.depth < 8 && c.state.frames[c.depth] === c.frame, 'actual added native frame required')
    const contribution = this._p_contribution(w, c.state, c.frame.goal)
    w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals + contribution })
  }
  _p_removeContribution(w: Work, c: OriginalAttackGoalContext): void {
    check(c.depth >= 0 && c.depth < 8 && c.state.frames[c.depth] === c.frame, 'actual removed native frame required')
    const contribution = this._p_contribution(w, c.state, c.frame.goal)
    check(w.after.activeGoals >= contribution, 'native active-goal contribution underflow')
    w.after = freeze({ ...w.after, activeGoals: w.after.activeGoals - contribution })
  }
  _p_freeContributions(w: Work) {
    return __p_freeContributionsImpl(this, w)
  }
  _p_host(w: Work) {
    return __p_hostImpl(this, w)
  }
  _p_advance(w: Work) {
    return __p_advanceImpl(this, w)
  }
  _p_retireCell(w: Work, c: Cell): void {
    check(
      !w.retiredCells.some(row => row.common.key === c.common.key),
      'common allocation already retired by this Work',
    )
    w.scheduler.release(c.common.key)
    append(w.retiredCells, c)
    this._p_replace(w, null)
  }
  _p_recipientEvent(w: Work) {
    return __p_recipientEventImpl(this, w)
  }
  _p_drainCancellation(w: Work) {
    return __p_drainCancellationImpl(this, w)
  }
  stepSelected(draft: ScriptTransactionDraft) {
    return _stepSelectedImpl(this, draft)
  }
  cancel(draft: ScriptTransactionDraft) {
    return _cancelImpl(this, draft)
  }
  prepareFinalizedWorld(draft: ScriptTransactionDraft) {
    return _prepareFinalizedWorldImpl(this, draft)
  }
  privateSlot(draft?: ScriptTransactionDraft) {
    return _privateSlotImpl(this, draft)
  }
  notifyInventory(grant: AuthorityOriginalInventorySpeedGrant, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _notifyInventoryImpl(this, grant, actor, draft)
  }
  capturePlanningWork(b: Scope) {
    return _capturePlanningWorkImpl(this, b)
  }
  captureRequestPlanningWork(b: Scope) {
    return _captureRequestPlanningWorkImpl(this, b)
  }
  assertPlanningWork(cap: AuthorityOriginalAttackPayloadPlanningWork, native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, rewound: boolean) {
    return _assertPlanningWorkImpl(this, cap, native, world, draft, rewound)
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
  planningWorkRollbackPhase(cap: AuthorityOriginalAttackPayloadPlanningWork, native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _planningWorkRollbackPhaseImpl(this, cap, native, world, draft)
  }
  assertMutationCallback(b: Scope) {
    return _assertMutationCallbackImpl(this, b)
  }
  /**423560 clears the native current index before its priority6 interrupt.
   * The common queue reservation still owns the retiring event. Authenticate
   * that reservation separately from an executing native table callback.
   * The initial transition is proved against the PRIVATE100-callback state;
   * subsequent cleanup must be an already-installed private budget phase. */
  assertBudgetMutationCallback(b: Scope) {
    return _assertBudgetMutationCallbackImpl(this, b)
  }
  /** Distinct private cancellation proof. It cannot stand in for a selected
   * event, and exists only while this actual owner drains cancel() or a
   * synchronous request's admitted priority interruption. */
  assertExternalCleanupCallback(b: Scope) {
    return _assertExternalCleanupCallbackImpl(this, b)
  }
  recipientCleanupCallback(b: Scope) {
    return _recipientCleanupCallbackImpl(this, b)
  }
  assertMutationOperation(b: Scope): void {
    this._p_assertInvocation(b)
    if (this._p_externalCleanup) apply(payloadExternalMutation, this, [b])
    else if (b.context?.state.process?.origin === 'budget') apply(payloadBudgetMutation, this, [b])
    else apply(payloadSelectedMutation, this, [b])
  }
  status() {
    return _statusImpl(this)
  }
  /** Committed DATA only. Restoring this image still needs fresh genuine
   * allocation pins and the World's restored scheduler generation. */
  checkpointState() {
    return _checkpointStateImpl(this)
  }
  prepareRestoreBinding(generation: AuthorityOriginalSourceRestoreGeneration) {
    return _prepareRestoreBindingImpl(this, generation)
  }
  _p_restoreStep(token: object, operation: AttackRestoreOperation) {
    return __p_restoreStepImpl(this, token, operation)
  }
  assertCanDispose() {
    return _assertCanDisposeImpl(this)
  }
  dispose(): void {
    apply(payloadDisposeCheck, this, [])
    if (this._p_state.cell) this._p_disposePins(this._p_state.cell.pins)
    this._p_state = freeze({ revision: 0, cell: null, activeGoals: 0 })
    this._p_closed = true
  }
  static _p_requestReading(b: Scope): AuthorityOriginalAttackRequestReading {
    const self = live(b.owner)!
    self._p_assertInvocation(b)
    const o = self._p_owners(),
      w = b.work,
      active = () => {
        check(b.active, 'native request expired')
        self._p_assertInvocation(b)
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
        return self._p_prepareFidget(b, id, goal)
      },
      addFidgetGoal: (value: object) => {
        active()
        return self._p_addFidget(b, value)
      },
      isFidgeting: (id: string) => {
        active()
        return self._p_idleQuery(b, id, 'fidget')
      },
      hasMainGoal: (id: string) => {
        active()
        return self._p_idleQuery(b, id, 'main')
      },
      compatibleMovement: () => {
        active()
        return self._p_compatibleMovement(b)
      },
      enableExistingRunning: (g: object) => {
        active()
        self._p_enableExistingRunning(b, g)
      },
      movementLocation: (g: object) => {
        active()
        return self._p_movementLocation(b, g)
      },
      retargetMovement: (g: object, at: Readonly<{ low: number; high: number }>) => {
        active()
        self._p_retargetMovement(b, g, at)
      },
      setMovementLocation: (g: object, at: Readonly<{ low: number; high: number }>) => {
        active()
        self._p_setMovementLocation(b, g, at)
      },
      setMovementValue: (g: object, value: number) => {
        active()
        self._p_setMovementValue(b, g, value)
      },
      commonGoal: (id: string) => {
        active()
        return self._p_query(w, id)
      },
      hasGoal: (id: string, g: number) => {
        active()
        return self._p_has(w, id, g)
      },
      prepareGoal: (id: string, g: 4 | 7 | 18) => {
        active()
        return self._p_prepare(b, id, g)
      },
      setGoalTarget: (g: object, id: string | null) => {
        active()
        self._p_setTarget(b, g, id)
      },
      setGoalSound: (value: object, sound: number) => {
        active()
        const g = self._p_goal(b, value)
        check(!g.added && !b.movement && g.frame.goal === 18, 'actual fresh Attack sound required')
        g.frame.soundId = integer(sound, -0x80000000, 0x7fffffff)
      },
      goalConflicts: (id: string, g: object) => {
        active()
        return self._p_conflicts(b, g, id)
      },
      canInterrupt: (id: string, p: 3, s: 0, f: 0) => {
        active()
        check(s === 0 && f === 0, 'unsupported local interruption arguments')
        return self._p_interrupt(w, id, p)
      },
      clearActorGoal: (id: string) => {
        active()
        check(!self._p_query(w, id), 'reached matching4364D0 requires its literal native mutation')
      },
      addGoal: (g: object) => {
        active()
        return self._p_add(b, g)
      },
      completeGoalAdd: (g: object) => {
        active()
        return self._p_complete(b, g)
      },
      lastGoal: () => {
        active()
        return w.after.cell ? apply(payloadSlot, self, [w.draft]) : null
      },
      setLastGoalFlags: (value: number) => {
        active()
        const c = self._p_cell(w)
        self._p_replace(w, freeze({ ...c, state: readOriginalAttackGoalState({ ...c.state, flags: integer(value) }) }))
      },
      close: () => close(b),
    })
  }
  readProjectileRegistration(token: AuthorityOriginalAttackCallback, native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, value: object, draft: ScriptTransactionDraft, submitted: boolean) {
    return _readProjectileRegistrationImpl(this, token, native, world, value, draft, submitted)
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
    return this._p_readFidgetRegistration(b, value)
  }
  static _p_callbackReading(b: Scope): AuthorityOriginalAttackCallbackReading {
    const self = live(b.owner)!
    self._p_assertInvocation(b)
    const o = self._p_owners(),
      w = b.work,
      c = self._p_cell(w),
      active = () => {
        check(b.active, 'native callback expired')
        self._p_assertInvocation(b)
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
        self._p_deferFidget(b)
      },
      prepareFidgetGoal: (id: string, goal: 2) => {
        active()
        return self._p_prepareFidget(b, id, goal)
      },
      assertFidgetGoal: (value: object) => {
        active()
        self._p_assertFidgetGoal(b, value)
      },
      addFidgetGoal: (value: object) => {
        active()
        return self._p_addFidget(b, value)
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
        return self._p_interruptProjectile(b, id, r, capture, p, s, f)
      },
      prepareProjectileGoal: (
        id: string,
        r: AuthorityPendingProjectileReference,
        capture: AuthorityOriginalAttackPlanningCapture,
        g: 36,
      ) => {
        active()
        return self._p_prepareProjectile(b, id, r, capture, g)
      },
      readProjectileGoal: (value: object) => {
        active()
        return self._p_readProjectile(b, value)
      },
      writeProjectileGoalOperands: (value: object, request: Readonly<OriginalProjectileStart>) => {
        active()
        self._p_writeProjectileOperands(b, value, request)
      },
      setProjectileGoalWeaponValue: (value: object, word: number) => {
        active()
        self._p_setProjectileWeaponValue(b, value, word)
      },
      submitProjectileGoal: (value: object) => {
        active()
        return self._p_submitProjectile(b, value)
      },
      readProjectileGoalSubmission: (value: object) => {
        active()
        return self._p_projectileSubmission(b, value)
      },
      isFidgeting: (id: string) => {
        active()
        return self._p_idleQuery(b, id, 'fidget')
      },
      hasMainGoal: (id: string) => {
        active()
        return self._p_idleQuery(b, id, 'main')
      },
      commonGoal: (id: string) => {
        active()
        return self._p_query(w, id)
      },
      hasGoal: (id: string, g: number) => {
        active()
        return self._p_has(w, id, g)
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
    bindAttackPayloadCallbacks(
      (owner, b) => owner._p_assertInvocation(b),
      b => AuthorityOriginalAttackPayload._p_requestReading(b),
      b => AuthorityOriginalAttackPayload._p_callbackReading(b),
    )
  }
}
export type AttackRestoreOperation =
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
export const payloadRunRequest = AuthorityOriginalAttackPayload.prototype.requestRunTo
export const payloadMoveRequest = AuthorityOriginalAttackPayload.prototype.requestMovement
export const payloadRequest = AuthorityOriginalAttackPayload.prototype.request,
  payloadStep = AuthorityOriginalAttackPayload.prototype.stepSelected,
  payloadCancel = AuthorityOriginalAttackPayload.prototype.cancel,
  payloadFinalize = AuthorityOriginalAttackPayload.prototype.prepareFinalizedWorld,
  payloadSlot = AuthorityOriginalAttackPayload.prototype.privateSlot,
  payloadInventory = AuthorityOriginalAttackPayload.prototype.notifyInventory,
  payloadStatus = AuthorityOriginalAttackPayload.prototype.status,
  payloadDisposeCheck = AuthorityOriginalAttackPayload.prototype.assertCanDispose,
  payloadDispose = AuthorityOriginalAttackPayload.prototype.dispose
export const payloadCheckpoint = AuthorityOriginalAttackPayload.prototype.checkpointState
export const payloadRestore = AuthorityOriginalAttackPayload.prototype.prepareRestoreBinding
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
export const payloadRecipientFlee = AuthorityOriginalAttackPayload.prototype.requestRecipientFlee
export function requestAuthorityOriginalRecipientFlee(
  owner: AuthorityOriginalAttackPayload,
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadRecipientFlee, owner, [world, draft])
}
export const payloadTheftTurn = AuthorityOriginalAttackPayload.prototype.requestTheftTurn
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

export const payloadSelectedMutation = AuthorityOriginalAttackPayload.prototype.assertMutationCallback,
  payloadExternalMutation = AuthorityOriginalAttackPayload.prototype.assertExternalCleanupCallback,
  payloadBudgetMutation = AuthorityOriginalAttackPayload.prototype.assertBudgetMutationCallback,
  payloadMutationCallback = AuthorityOriginalAttackPayload.prototype.assertMutationOperation
export const payloadRecipientCleanup = AuthorityOriginalAttackPayload.prototype.recipientCleanupCallback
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

export const payloadPlanningCapture = AuthorityOriginalAttackPayload.prototype.capturePlanningWork,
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

export const payloadFidgetRegistration = AuthorityOriginalAttackPayload.prototype.readFidgetRegistration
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

export const payloadProjectileRegistration = AuthorityOriginalAttackPayload.prototype.readProjectileRegistration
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

export const payloadAllocationLease = Manager.prototype.captureEntityAllocation,
  payloadProjectilePins = AuthorityOriginalAttackPayload.prototype.prepareProjectileRegistrationPins
export const payloadSourceRegistration = AuthorityOriginalAttackPayload.prototype.prepareRegistrationBinding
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

export const payloadRequestPlanning = AuthorityOriginalAttackPayload.prototype.captureRequestPlanningWork,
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
export const payloadEquipment = AuthorityOriginalAttackPayload.prototype.maintainEquipment
export function maintainAuthorityOriginalAttackPayloadEquipment(
  owner: AuthorityOriginalAttackPayload,
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): import('./OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation {
  return apply(payloadEquipment, owner, [kind, target, draft])
}

export const payloadFleeRequest = AuthorityOriginalAttackPayload.prototype.requestFlee
export function requestAuthorityOriginalFleePayload(
  payload: AuthorityOriginalAttackPayload,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadFleeRequest, payload, [target, draft]) as 0 | 1
}

export const payloadPortalPermission = AuthorityOriginalAttackPayload.prototype.queryPortalPermission
export function queryAuthorityOriginalPayloadPortalPermission(
  owner: AuthorityOriginalAttackPayload,
  portal: AuthorityEntity,
  rotation: number,
  draft: ScriptTransactionDraft,
): number {
  return apply(payloadPortalPermission, owner, [portal, rotation, draft]) as number
}

export const payloadUseObjectRequest = AuthorityOriginalAttackPayload.prototype.requestUseObject
export function requestAuthorityOriginalUseObjectPayload(
  owner: AuthorityOriginalAttackPayload,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return apply(payloadUseObjectRequest, owner, [target, draft]) as 0 | 1
}

export const payloadPlanningRollbackPhase = AuthorityOriginalAttackPayload.prototype.planningWorkRollbackPhase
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
