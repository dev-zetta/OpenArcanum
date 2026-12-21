import AuthorityRenderState from '../AuthorityRenderState'
import Manager from '../../../shared/entity/Manager'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readAuthorityOriginalPcKnockdownAidWork,
} from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  readOriginalBloodDecays,
  validateOriginalBloodDecayQueue,
} from '../OriginalBloodCheckpoint'
import {
  readAuthorityResourceFinalizingOriginalPcDeath,
} from '../AuthorityResources'
import {
  validateOriginalPcDeathDecayQueue,
} from '../OriginalPcDeathCheckpoint'
import {
  readAuthorityOriginalPcCombatExitAidWork,
} from '../AuthorityOriginalCurrentAid'
import {
  dispatchOriginalCorpseDecay,
} from '../../combat/OriginalCorpseDecay'
import {
  scheduleOriginalCorpseDecay,
} from '../../combat/OriginalCritterDeath'
import {
  readOriginalCalendarDateTimeAtElapsed,
} from '../OriginalCalendar'
import {
  originalItemDecayGameSeconds,
} from '../AuthorityOriginalItemDecay'
import AuthorityBloodBirths, {
  readAuthorityPendingBloodAllocation,
  readAuthorityPendingBloodBirth,
  readAuthorityBloodSourceMember,
  readAuthorityCommittedBloodArt,
  readAuthorityBloodAnimationArt,
  stageAuthorityBloodAnimationArt,
  prepareAuthorityBloodAnimation,
  readAuthorityBloodAnimationFlags,
  stageAuthorityBloodDestroyed,
  assertAuthorityBloodDestructionProfile,
} from '../AuthorityBloodBirths'
import {
  reserveAuthorityPendingBloodReference,
  readAuthorityPendingBloodReference,
  captureAuthorityPendingBloodGoalNotification,
} from '../AuthorityRuntimeReferences'
import {
  createOriginalBloodGoalRun,
  stepOriginalBloodGoalRun,
  interruptOriginalBloodGoalRun,
  type OriginalBloodGoalContext,
  type OriginalBloodGoalHost,
} from '../OriginalBloodGoalRun'
import {
  patchOriginalBloodGoalArt,
} from '../OriginalActorGoalData'
import type {
  OriginalRetreatPathResult,
} from '../OriginalRetreatPath'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  readAuthorityPendingProjectileAllocation,
  prepareAuthorityProjectileMotion,
  readAuthorityCommittedProjectileCombat,
} from '../AuthorityProjectileBirths'
import {
  destroyOriginalScenery,
} from '../../combat/OriginalProjectileDestruction'
import {
  type OriginalStunGoalState,
} from '../OriginalStunGoalRun'
import {
  ORIGINAL_FIDGET_GOAL_HEADER,
} from '../../combat/OriginalFidget'
import {
  readOriginalSocialCurrentInterlocutor,
} from '../OriginalConversationState'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  createOriginalFidgetGoalRun,
} from '../OriginalFidgetGoalRun'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  originalCurrentAidAnimation,
} from '../../../shared/entity/OriginalCurrentAid'
import {
  continueOriginalActorAfterInterrupt,
} from '../../combat/OriginalActorPostInterrupt'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import {
  copyAuthoritySpatialMove,
} from '../AuthoritySpatialOperations'
import AuthorityOriginalAttackPayload, {
  requestAuthorityOriginalAttackPayload,
  snapshotAuthorityOriginalAttackPayload,
  planAuthorityOriginalAttackPayloadRetreat,
  requestAuthorityOriginalMovePayload,
  requestAuthorityOriginalRunToPayload,
  readAuthorityOriginalFidgetRegistration,
  readAuthorityOriginalProjectileRegistration,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  bindAuthorityOriginalAttackRequestPlanningGroundRewind,
  readAuthorityOriginalAttackNativePlanningWorldServices,
  peekAuthorityOriginalAttackNativeActorState,
  assertAuthorityOriginalAttackNativeCanDispose,
} from '../AuthorityOriginalAttackNative'

import {
  type AuthorityOriginalActorSourcePresentation,
} from '../AuthorityOriginalActorAnimation'
import {
  decideOriginalActorGoalInterrupt,
} from '../OriginalActorGoalSlots'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
  ScriptCorpseDecayEvent,
} from '../../../shared/scripting/ScriptApi'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  captureManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  assertScriptFinalizingDraft,
  assertScriptHostEventDispatch,
  assertScriptHostEventDiscard,
  readScriptFinalizingCorpseDecayEvents,
} from '../../../shared/scripting/ScriptEngine'
import {
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  type OriginalAnimationSchedulerView,
  type OriginalAnimationCellView,
  type OriginalAnimationSavedCell,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationWrites,
} from '../OriginalNotificationReferences'
import {
  initializeOriginalActorGoalData,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  readOriginalAttackGoalState,
  type OriginalAttackGoalState,
} from '../OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import {
  prepareAuthorityWorldCommit,
} from '../AuthorityWorldCommit'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import {
  assertAuthorityPendingProjectileReferenceOwner,
  captureAuthorityPendingProjectileGoalNotification,
} from '../AuthorityRuntimeReferences'
import {
  readAuthorityOriginalPcDeathAidWork,
  peekAuthorityOriginalCurrentAid,
} from '../AuthorityOriginalCurrentAid'
import {
  bindAuthorityOriginalPcDeathPlanningGroundRewind,
} from '../AuthorityOriginalAttackNative'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  assertAuthoritySourceActorEffectTargetsExcluded,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import {
  assertAuthoritySourceCastingActorGoalsExcluded,
} from '../AuthorityOriginalSpellCasting'
import {
  readOriginalNpcMovementSnapshot,
  type OriginalNpcMovementSnapshot,
} from '../OriginalNpcMovementCheckpoint'
export { readOriginalNpcMovementSnapshot, type OriginalNpcMovementSnapshot } from '../OriginalNpcMovementCheckpoint'
import type { captureContentIdentity } from '../ContentIdentity'
import AuthorityOriginalPcMotionInputs, {
  readAuthorityOriginalPcMotionInputs,
  prepareAuthorityOriginalPcInputRegistration as prepareInputRegistration,
  prepareAuthorityOriginalPcInputRestore as prepareInputRestore,
} from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion, {
  assertAuthorityOriginalNpcMotionBindings,
  readOriginalNpcMotionIdleCheckpoint,
  type OriginalNpcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalNpcMotion,
  type OriginalNpcMotionRotationResult,
  readOriginalNpcMotionQueuedCheckpoint,
  snapshotAuthorityOriginalNpcQueuedMotion,
  prepareAuthorityOriginalNpcQueuedMotionRestore,
  type OriginalNpcMotionQueuedCheckpoint,
} from '../AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  type AuthorityOriginalNpcMotionItemFlagsContext,
  type PreparedAuthorityOriginalNpcMotionItemFlags,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  captureOriginalPcMotionContentReader,
  loadOriginalPcMotionContent,
  assertOriginalPcMotionContentBindings,
  readOriginalPcCombatStandArt,
  readOriginalPcCombatStandDelta,
  readOriginalPcStunArt,
  readOriginalPcStunDelta,
  readOriginalPcDeathArt,
  readOriginalPcDeathDelta,
  type OriginalPcMotionContent,
  type OriginalPcMotionContentReader,
} from '../OriginalPcMotionContent'
import type { AuthorityOriginalInventorySpeedGrant } from '../AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  assertAuthorityOriginalNpcRunQueueBindings,
  initializeAuthorityOriginalNpcRunQueue,
  hasAuthorityOriginalNpcRunRetainedPickupTarget,
  reserveAuthorityOriginalNpcRunRegistrationPrefix,
  completeAuthorityOriginalNpcRunRegistrationPrefix,
  reviewAuthorityOriginalNpcRunRegistrationPrefix,
  captureAuthorityOriginalNpcRunRegistrationOperands,
  reserveAuthorityOriginalNpcRunRegistration,
  type PreparedAuthorityOriginalNpcRunRegistration,
  disposeAuthorityOriginalNpcRunQueue,
  prepareAuthorityOriginalNpcRunQueueFinalizedWorld,
  readAuthorityOriginalNpcRunQueueStatus,
  assertAuthorityOriginalNpcRunQueueGoalPolicy,
  readAuthorityOriginalNpcRunGoalSlot,
  readAuthorityOriginalNpcRunMotionIntrinsics,
  captureAuthorityOriginalNpcRunMotionCapsule,
  assertAuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueInitialState,
  type AuthorityOriginalNpcRunQueuePolicy,
  type AuthorityOriginalNpcRunMotionCapsule,
  type AuthorityOriginalNpcRunMotionIntrinsics,
  notifyAuthorityOriginalNpcRunInventoryChanged,
  isAuthorityOriginalNpcRunInventoryFlags,
  isAuthorityOriginalNpcRunEquipmentFlags,
  isAuthorityOriginalNpcRunControlRequest,
  isAuthorityOriginalNpcRunPickupRequest,
  isAuthorityOriginalNpcRunPickupEffect,
  type PreparedAuthorityOriginalNpcRunQueue,
  type AuthorityOriginalNpcRunSchedulerRegistration,
  bindAuthorityOriginalNpcRunAnimationScheduler,
  stepAuthorityOriginalNpcRunSharedEvent,
  readAuthorityOriginalNpcRunSharedExternal,
  stepAuthorityOriginalNpcRunSharedExternal,
  requestAuthorityOriginalNpcMoveNearShared,
  requestAuthorityOriginalNpcPickupShared,
  interruptAuthorityOriginalNpcRunUnselectedShared,
  readAuthorityOriginalNpcPickupTargetForCapture,
  readAuthorityOriginalNpcPickupRegistrationCaptureInputs,
  ORIGINAL_NPC_PICKUP_REGISTRATION_SCRATCH_PROFILE,
  type AuthorityOriginalNpcPickupTarget,
  readAuthorityOriginalNpcRunPrioritySlot,
  readAuthorityOriginalNpcRunQueueActorPriority,
} from '../AuthorityOriginalNpcRunQueue'
import {
  snapshotAuthorityOriginalNpcRunShared,
  prepareAuthorityOriginalNpcRunSharedRestore,
  readAuthorityOriginalNpcRunRestoreState,
  readOriginalNpcRunSharedSnapshot,
  type OriginalNpcRunSharedSnapshot,
} from '../AuthorityOriginalNpcRunQueue'
import {
  assertAuthorityOriginalNpcMotionRunQueueBindings,
  bindAuthorityOriginalNpcMotionRunQueue,
  hasAuthorityOriginalNpcNativeRunDraftOperations,
  assertAuthorityOriginalNpcMotionCanDispose,
} from '../AuthorityOriginalNpcMotion'
import { assertAuthorityOriginalNpcPlannerCanDispose } from '../AuthorityOriginalNpcPlannerInputs'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import {
  assertAuthorityOriginalNpcRouteCanDispose,
  assertAuthorityOriginalNpcRouteBindings,
  prepareAuthorityOriginalNpcRouteFinalizedWorld,
  reserveAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRegistration,
  type PreparedAuthorityOriginalNpcRouteRead,
} from '../AuthorityOriginalNpcRouteWorld'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  animationApply,
  animationAssertDraft,
  animationFreeze,
  animationReferenceHandle,
  animationReferenceResolve,
  check,
  npcAppend,
  npcCaptureLive,
  npcChanged,
  type AnimationWork,
  type AuthorityOriginalBloodAnimation,
  type AuthorityOriginalBloodAnimationServices,
  type AuthorityOriginalBloodPresentationFrame,
  type AuthorityOriginalProjectileGoalSubmission,
  type AuthorityOriginalProjectileMotion,
  type AuthorityOriginalProjectilePresentationFrame,
  type BloodCell,
  type BloodMotion,
  type FidgetCell,
  type ProjectileSubmission,
} from './support'
import {
  attackNativeOwners,
  attackPresentationGroundRead,
  attackPresentationInvalidate,
  attackPresentationLightFrame,
  attackPresentationLightPrefix,
  attackPresentationPoolFinalize,
  attackSpatialPrepare,
  bloodAnimationWorld,
  bloodLightDestruction,
  bloodLightFrame,
  fidgetCapture,
  fidgetDestroyed,
  pcCombatExit,
  pcCorpseOwner,
  projectileLightFrame,
  projectileMotionWorld,
} from '../AuthorityOriginalSpellWorld'

export function _m_destroySourceProjectile(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, id: string, draft: ScriptTransactionDraft): void {
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired projectile destruction caller required')
  const o = _self._p_scope().options
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  draft.guard(() => {
    check(typeof id === 'string', 'projectile identity required')
    const p = _self._p_projectiles.find(p => p.initialState.actorId === id)
    check(p, 'actual owned projectile required')
    const owner = p.owner.deref(),
      actor = p.actor.deref()
    check(owner && actor, 'projectile owner expired')
    if (readAuthorityCommittedProjectileCombat(owner, actor).destroyed) return
    const w = _self._p_animationDraft(draft)
    if (w.projectileMotions.some(row => row.projectile === p && row.destroyed)) return
    check(_self._p_projectileState(p, w).active, 'live projectile animation required')
    _self._p_stepProjectile(w, p, draft, true)
  })
}

export function _m_sourceProjectileImpactDamageOwners(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  coordinator: AuthoritySourcePcScriptDamage,
  context: OriginalCombatContext,
  draft: ScriptTransactionDraft,
) {
  const pair = _self._p_sourceAttack,
    w = _self._p_animationWork
  check(
    pair && pair.native === native && w && w.phase === 'preparing' && w.draft.deref() === draft,
    'actual active projectile damage World/Native/draft required',
  )
  const row = w.activeProjectileMotion,
    operation = row?.impact
  check(
    row && w.projectileMotions.includes(row) && operation && operation.applying && operation.context === context,
    'actual initialized projectile damage operation required',
  )
  const server = npcCaptureLive(pair.server)
  check(
    server && pair.readDamageCoordinator(server, _self, pair.actor) === coordinator,
    'actual factory PC damage coordinator required',
  )
  const scope = _self._p_projectileContext(w, row.projectile, draft),
    o = scope.options
  check(
    scope.pair === pair && w.activeProjectileMotion === row && row.impact === operation,
    'projectile damage operation changed',
  )
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    scripts: o.scripts,
    resources: o.resources,
    ownership: o.ownership,
    attacker: pair.actor,
    weapon: operation.weapon,
    inputs: pair.inputs,
  })
}

export function _m_bindBloodAnimationServer(_self: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  check(
    !_self._p_bloodServer &&
      !_self._p_animationWork &&
      !_self._p_animationRestore &&
      !_self._p_preparing &&
      !_self._p_restore &&
      !_self._p_transitioning,
    'quiescent Source blood binding required',
  )
  const read = (require('../AuthorityServer') as typeof import('../AuthorityServer'))
      .readAuthorityOriginalBloodAnimationServices,
    services = read(server, _self),
    o = _self._p_scope().options
  check(
    _self._p_animation &&
      services.world === _self &&
      services.manager === o.manager &&
      services.map === o.map &&
      services.maps === o.maps &&
      services.player === o.player &&
      services.scripts === o.scripts &&
      services.references === o.references &&
      services.lights === o.overlayLights,
    'actual Source blood world tuple required',
  )
  _self._p_bloodServer = new WeakRef(server)
  _self._p_bloodServiceReader = read
  _self._p_bloodServiceIdentity = services
}

export function _m__p_bloodServices(_self: AuthorityOriginalSpellWorld): AuthorityOriginalBloodAnimationServices {
  const server = _self._p_bloodServer?.deref(),
    read = _self._p_bloodServiceReader
  check(server && read, 'actual Source blood services are not bound')
  const b = read(server, _self),
    o = _self._p_scope().options
  check(
    b === _self._p_bloodServiceIdentity &&
      b.world === _self &&
      b.manager === o.manager &&
      b.map === o.map &&
      b.maps === o.maps &&
      b.scripts === o.scripts &&
      b.references === o.references &&
      b.lights === o.overlayLights,
    'Source blood services changed',
  )
  return b
}

export function _m__p_assertBloodCell(_self: AuthorityOriginalSpellWorld, b: BloodCell, cells: readonly OriginalAnimationCellView[], w?: AnimationWork): void {
  const services = _self._p_bloodServices(),
    actor = b.actor.deref()
  check(
    actor &&
      b.owner.deref() === services.owner &&
      actor.map === services.map &&
      actor.sourcePath === b.initialState.actorId,
    'actual retained blood allocation required',
  )
  assertManagerSpatialAllocation(services.manager, b.stamp, actor as unknown as Entity)
  b.assertMember()
  const pending = !!w?.newBlood.includes(b),
    registered = services.manager.entities.get(actor.id) === actor
  check(pending || registered, 'committed blood registry changed')
  if (!pending) {
    const member = readAuthorityBloodSourceMember(services.owner, actor)
    check(member?.active, 'actual committed blood source lineage required')
    member.assertCurrent()
    check(
      animationApply(animationReferenceResolve, services.references, [b.data.self])?.entity === actor,
      'blood Reference changed',
    )
  }
  const cell = b.common ? cells.find(c => c.key === b.common!.key) : undefined,
    state = _self._p_bloodState(b, w),
    freed = (!!b.common && !!w?.bloodFreed.has(b.common.key)) || !state.active
  if (freed)
    check(
      !cell && !cells.some(c => c.lane === 'blood' && c.subject === actor.sourcePath),
      'retired blood retains a common slot',
    )
  else
    check(
      b.common &&
        cell &&
        cell.lane === 'blood' &&
        cell.subject === actor.sourcePath &&
        cell.slot === b.common.slot &&
        cell.generation === b.common.generation &&
        cell.allocationSerial === b.common.allocationSerial,
      'blood payload/common allocation changed',
    )
}

export function _m_requestBloodAnimation(_self: AuthorityOriginalSpellWorld, owner: AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft): 0 | 1 {
  return draft.guard(() => {
    const services = _self._p_bloodServices(),
      o = _self._p_scope().options
    check(
      owner === services.owner &&
        _self._p_attackRangedEnvironment.multiplayerFlags === 0 &&
        !_self._p_attackActionAccounting.active,
      'actual offline realtime blood constructor required',
    )
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
    const allocation = readAuthorityPendingBloodAllocation(owner, id, draft, o.manager, o.maps),
      pending = readAuthorityPendingBloodBirth(owner, id, draft)
    check(allocation.entity.map === o.map && !allocation.destroyed, 'actual live same-map pending blood required')
    const reference = reserveAuthorityPendingBloodReference(o.references, owner, id, draft),
      reserved = readAuthorityPendingBloodReference(o.references, reference, draft),
      w = _self._p_animationDraft(draft)
    check(!w.plan.cells(id).length, 'blood already has a goal')
    const key = w.plan.allocate('blood', id)
    if (!key) return 0
    const data = patchOriginalBloodGoalArt(
        initializeOriginalActorGoalData(reserved.row.handle, 0),
        pending.currentAid,
      ),
      notifications: OriginalNotificationWrites[] = []
    npcAppend(notifications, captureAuthorityPendingBloodGoalNotification(o.references, reference, draft))
    for (let i = 1; i < 5; i++) {
      const low = data.knownWords[2 + 2 * i],
        high = data.knownWords[3 + 2 * i]
      check(low !== undefined && high !== undefined, 'blood notification handle DATA missing')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const common = w.plan.cell(key),
      clock = w.plan.view().clockNative,
      stamp = captureManagerSpatialAllocation(o.manager, allocation.entity),
      cell: BloodCell = animationFreeze({
        owner: new WeakRef(owner),
        actor: new WeakRef(allocation.entity as unknown as AuthorityEntity),
        stamp,
        common,
        data,
        notifications: animationFreeze(notifications),
        assertMember: allocation.member.assertCurrent,
        initialState: createOriginalBloodGoalRun(id, data, clock, w.plan.readScratch(key).frameIntervalMs),
      })
    npcAppend(w.newBlood, cell)
    w.bloodAfter = animationFreeze([...w.bloodAfter, cell])
    w.plan.schedule(key, cell.initialState.dueNative)
    _self._p_assertBloodCell(cell, w.plan.cells(), w)
    return 1
  })
}

export function _m_bloodAnimationWorld(_self: AuthorityOriginalSpellWorld, 
  grant: AuthorityOriginalBloodAnimation,
  owner: AuthorityBloodBirths,
  draft: ScriptTransactionDraft,
) {
  const services = _self._p_bloodServices(),
    w = _self._p_animationWork
  check(
    w &&
      w.draft.deref() === draft &&
      ['preparing', 'sealed', 'applied'].includes(w.phase) &&
      services.owner === owner,
    'actual retained blood callback World required',
  )
  const row = w.bloodMotions.find(row => row.grant === grant),
    actor = row?.cell.actor.deref()
  check(row && actor && w.bloodAfter.includes(row.cell), 'actual blood callback grant required')
  _self._p_assertBloodCell(row.cell, w.receipt?.cells ?? w.plan.cells(), w)
  return animationFreeze({
    actor,
    manager: services.manager,
    engine: services.scripts.engine,
    phase: w.phase,
    role: row.role,
    active: w.activeBloodMotion === row && row.bodyActive,
  })
}

export function _m__p_stepBlood(_self: AuthorityOriginalSpellWorld, w: AnimationWork, b: BloodCell, draft: ScriptTransactionDraft, decay?: Readonly<ScriptCorpseDecayEvent>) {
  const key = () => {
      check(b.common, 'active blood requires its actual common allocation')
      return b.common.key
    },
    services = _self._p_bloodServices(),
    o = _self._p_scope().options,
    actor = b.actor.deref()
  check(actor && !w.newBlood.includes(b), 'only committed blood can execute a native event')
  _self._p_assertBloodCell(b, w.plan.cells(), w)
  if (!decay) {
    const selected = w.plan.peekDue()
    check(
      selected?.continuation && selected.key === key() && selected.lane === 'blood',
      'actual selected blood event required',
    )
  } else assertScriptHostEventDispatch(o.scripts.engine, draft, decay)
  // Duplicate native requests remain distinct timers. Their callbacks share
  // this body's pending destruction tape, so the second43CCA0 sees the first
  // Destroyed write instead of repeating hooks, removal or physical writes.
  const retained = decay ? w.bloodMotions.find(row => row.cell === b && row.role === 'destroy') : undefined,
    grant = retained?.grant ?? (animationFreeze({}) as AuthorityOriginalBloodAnimation),
    row: BloodMotion = retained ?? {
      grant,
      cell: b,
      role: decay ? 'destroy' : 'frame',
      changed: false,
      bodyActive: false,
    }
  if (!retained) npcAppend(w.bloodMotions, row)
  check(!w.activeBloodMotion && !row.bodyActive, 'blood callback reentry refused')
  w.activeBloodMotion = row
  let context: OriginalBloodGoalContext | null = null
  const live = () => {
      check(
        _self._p_animationWork === w &&
          w.draft.deref() === draft &&
          w.phase === 'preparing' &&
          w.activeBloodMotion === row,
        'actual executing blood callback required',
      )
      _self._p_assertBloodCell(b, w.plan.cells(), w)
    },
    validate = (c: OriginalBloodGoalContext) => {
      live()
      check(
        c.state.actorId === b.initialState.actorId &&
          c.data.goalType === 0 &&
          c.data.self.low === b.data.self.low &&
          c.data.self.high === b.data.self.high,
        'actual initialized blood callback DATA required',
      )
      if (context) check(context.state === c.state && context.data === c.data, 'blood callback DATA changed')
      else context = c
    },
    body = <T>(c: OriginalBloodGoalContext, fn: () => T): T => {
      validate(c)
      check(
        c.state.process?.phase === 'callback' && (c.state.currentState === 1 || c.state.currentState === 4),
        'actual blood begin/update callback required',
      )
      row.bodyActive = true
      try {
        return fn()
      } finally {
        row.bodyActive = false
      }
    },
    current = () => readAuthorityCommittedBloodArt(services.owner, actor),
    install = (aid: number) => {
      stageAuthorityBloodAnimationArt(services.owner, _self, grant, draft, aid)
      animationApply(attackPresentationInvalidate, services.lights, [actor, draft])
      row.changed = true
    },
    missing = (operation: string): never => {
      throw Object.assign(
        new Error(
          'Original blood goal0: unsupported ' + operation + ' at state ' + _self._p_bloodState(b, w).currentState,
        ),
        { code: 'UNSUPPORTED_ORIGINAL_BLOOD_ANIMATION' },
      )
    },
    host: OriginalBloodGoalHost = {
      guard: fn => draft.guard(fn),
      validateActor: id => {
        live()
        check(id === b.initialState.actorId, 'actual blood actor required')
      },
      validate,
      recover: (c, r) => {
        validate(c)
        check(
          r.params[0] === 0 &&
            animationApply(animationReferenceResolve, o.references, [c.data.self])?.entity === actor,
          'blood operand0 Reference recovery failed',
        )
        return 1
      },
      needsGetUp: c => {
        validate(c)
        check(actor.base.type === 'Scenery', '45D730 Scenery type gate required')
        return 0
      },
      concealed: c => {
        validate(c)
        check(actor.base.type === 'Scenery', '426E80 Scenery type gate required')
        return 0
      },
      beginAnimation: c =>
        body(c, () => {
          if (actor.spell?.flags.has('Stoned')) return 0
          const before = current(),
            requested = c.data.knownWords[18]!
          const aid = requested === 0xffffffff ? (before.aid & 0xfff83fff) >>> 0 : requested
          //43F710 sees this actual selected callback, so NoAutoAnimate does
          //not run423FF0 or schedule a second automatic Scenery goal.
          check(
            actor.scenery?.flags.has('NoAutoAnimate') && w.plan.view().inFlight,
            'actual explicit NoAutoAnimate blood callback required',
          )
          install(aid)
          const art = readAuthorityBloodAnimationArt(services.owner, _self, grant, draft)
          check(art.fps > 0, 'native blood ART division requires positive FPS')
          c.state.frameIntervalMs = Math.floor(1000 / art.fps)
          w.plan.stageBloodFrameInterval(key(), c.state.frameIntervalMs)
          c.state.flags = ((c.state.flags & 0xfffffff3) | 0x10) >>> 0
          return 1
        }),
      updateAnimation: c =>
        body(c, () => {
          if (actor.spell?.flags.has('Stoned')) return 0
          const art = current(),
            frame = (art.aid >>> 14) & 31
          check(art.framesPerRotation > 0 && frame < art.framesPerRotation, 'actual blood ART frame required')
          if (frame === art.framesPerRotation - 1) {
            check(art.aid >>> 28 === 4, '502700 terminal family read required')
            c.state.flags = (c.state.flags & 0xffffffef) >>> 0
            return 0
          }
          if (frame === art.actionFrame - 1) c.state.flags = (c.state.flags | 4) >>> 0
          const aid = ((art.aid & 0xfff83fff) | ((frame + 1) << 14)) >>> 0
          install(aid)
          const next = readAuthorityBloodAnimationArt(services.owner, _self, grant, draft)
          check(next.motion.x === 0 && next.motion.y === 0, 'blood ART motion requires its native offset writer')
          return 1
        }),
      debitAction: (c, cost) => {
        validate(c)
        check(
          cost === 4 && !_self._p_attackActionAccounting.active && !_self._p_impactPcPolicy.localTurnActorEnabled,
          'actual disabled local turn accounting required',
        )
        check(actor !== o.player, '433270 ignored controlled-slot query required')
        return 1
      },
      cleanupRoot: (c, argument) => {
        validate(c)
        check(
          argument === 1 &&
            actor.base.type === 'Scenery' &&
            _self._p_attackProcessingGate.value === 0 &&
            _self._p_attackRangedEnvironment.multiplayerFlags === 0,
          'actual offline Scenery cleanup required',
        )
        return c.state.flags & 0x8000 ? 0 : 1
      },
      resetPathOnPop: c => {
        validate(c)
        w.plan.resetBloodPathOnPop(key())
      },
      resetPathOnTerminate: c => {
        validate(c)
        w.plan.resetBloodPathOnTerminate(key())
      },
      goalRemoved: c => {
        validate(c)
      },
      rawInterruptMode: () => _self._p_attackProcessingGate.value,
      cancelAnimationEvents: () => {
        live()
        w.plan.cancelEvents(key())
      },
      freeSlot: () => {
        live()
        if (w.plan.view().inFlight) w.plan.finishEvent(key())
        w.plan.release(key())
        w.bloodFreed.add(key())
      },
      afterInterrupt: () => {
        live()
        continueOriginalActorAfterInterrupt({
          guard: fn => draft.guard(fn),
          sourceId: () => b.initialState.actorId,
          objectType: () => 3,
          localTurnActorEnabled: () => missing('Critter local turn'),
          combatMode: () => missing('Critter combat'),
          critterFlags2: () => missing('Critter flags'),
          startFidget: () => missing('Critter idle'),
        })
      },
      budgetInterrupt: () => missing('callback budget interruption'),
    }
  const destroy = () => {
    check(decay && row.role === 'destroy', 'blood destruction requires its real decay event')
    assertScriptHostEventDispatch(o.scripts.engine, draft, decay)
    const ground = animationApply(attackPresentationGroundRead, services.ground, [b.data.self])
    check(ground.facts.type === 3, 'actual blood Scenery Ground required')
    let processing = 0
    const flags = () => {
        row.bodyActive = true
        try {
          const names = readAuthorityBloodAnimationFlags(services.owner, _self, grant, draft)
          return ((ground.facts.baseFlags & 0xfffffffe) | (names.includes('Destroyed') ? 1 : 0)) >>> 0
        } finally {
          row.bodyActive = false
        }
      },
      owned = () => {
        row.bodyActive = true
        try {
          assertAuthorityBloodDestructionProfile(services.owner, _self, grant, draft)
        } finally {
          row.bodyActive = false
        }
      }
    destroyOriginalScenery({
      guard: fn => draft.guard(fn),
      editorMode: () => {
        live()
        check(_self._p_attackProcessingGate.value === 0, 'actual offline blood destruction required')
        return false
      },
      objectFlags: flags,
      objectType: () => 3,
      destroyHook: () => {
        owned()
        const binding = draft.attachmentBinding(b.initialState.actorId + '#2')
        return (
          !binding ||
          draft.invoke({
            scriptId: binding.scriptId,
            attachmentId: binding.id,
            attachmentPoint: 2,
            triggererId: b.initialState.actorId,
            attacheeId: b.initialState.actorId,
            extraId: null,
            playerId: o.player.id,
          })
        )
      },
      processingAllowed: () => {
        live()
        check(_self._p_attackRangedEnvironment.multiplayerFlags === 0, 'actual offline blood destruction world required')
        return true
      },
      multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
      notifyRemoteDestruction: () => missing('4ED9E0 remote destruction'),
      enterProcessing: () => {
        processing++
      },
      redrawBeforeDestruction: () => {
        live()
      },
      cancelAnimations: () => {
        let state = interruptOriginalBloodGoalRun(_self._p_bloodState(b, w), w.plan.view().clockNative)
        for (let i = 0; i < 8 && state.process; i++) {
          context = null
          _self._p_setBloodGoal(w, b, state)
          state = stepOriginalBloodGoalRun(state, w.plan.view().clockNative, 'current', host).state
        }
        _self._p_setBloodGoal(w, b, state)
        check(!state.active && !state.process, 'blood cancellation did not finish')
        context = null
        return 1
      },
      stopSpells: () => {
        owned()
        const { owned: words } = _self._p_scope()
        check(_self._p_casting, 'actual blood spell owner required')
        assertAuthoritySourceCastingActorGoalsExcluded(
          _self._p_casting,
          words.backend,
          {
            manager: o.manager,
            map: o.map,
            player: o.player,
            scripts: o.scripts,
            references: o.references,
            resources: o.resources,
          },
          actor,
        )
        assertAuthoritySourceActorEffectTargetsExcluded(
          words.pool,
          o.map,
          {
            profile: 'selected-source-salve-current-words-v1',
            maps: o.maps,
            currentAid: words.aid,
            resources: o.resources,
            scripts: o.scripts,
            lights: o.overlayLights,
          },
          actor,
        )
      },
      notifyDestroyed: () => {
        const callback = Object.getOwnPropertyDescriptor(o, 'objectDestroyed')
        if (!callback) return
        check(
          Object.hasOwn(callback, 'value') &&
            typeof callback.value === 'function' &&
            !types.isProxy(callback.value) &&
            !types.isAsyncFunction(callback.value),
          'synchronous game-module destruction callback required',
        )
        const value = animationApply(callback.value, undefined, [
          b.initialState.actorId,
          { location: ground.pose.location, offset: ground.facts.screenOffset },
          draft,
        ])
        live()
        return value
      },
      releasePresentation: () => {
        row.bodyActive = true
        try {
          animationApply(bloodLightDestruction, services.lights, [_self, grant, services.owner, actor, draft])
          row.changed = true
        } finally {
          row.bodyActive = false
        }
      },
      setObjectFlags: value => {
        check(value === (flags() | 1) >>> 0, 'exact blood Destroyed write required')
        row.bodyActive = true
        try {
          stageAuthorityBloodDestroyed(services.owner, _self, grant, draft)
          row.changed = true
        } finally {
          row.bodyActive = false
        }
      },
      leaveProcessing: () => {
        check(processing > 0, 'blood destruction processing underflow')
        processing--
      },
    })
    check(processing === 0, 'blood destruction processing scope leaked')
  }
  try {
    if (decay) {
      const result = dispatchOriginalCorpseDecay(
        {
          guard: fn => draft.guard(fn),
          objectType: id => {
            live()
            check(id === b.initialState.actorId, 'actual blood decay target required')
            return 3
          },
          isDead: () => missing('Critter decay life read'),
          spillInventory: () => missing('Critter corpse inventory spill'),
          destroy: id => {
            check(id === b.initialState.actorId, 'actual blood destruction target required')
            destroy()
          },
          nullTargetDiagnostic: () => missing('null blood timer'),
          livingCritterDiagnostic: () => missing('living Critter timer'),
        },
        decay.holderId,
      )
      check(result === 1, 'blood decay callback failed')
      return animationFreeze({ status: 'ended' as const, state: _self._p_bloodState(b, w), operation: 'decay24' })
    }
    let result = stepOriginalBloodGoalRun(_self._p_bloodState(b, w), w.plan.view().clockNative, 'current', host)
    _self._p_setBloodGoal(w, b, result.state)
    if (result.state.process?.phase === 'post-interrupt' && !result.state.active) {
      context = null
      result = stepOriginalBloodGoalRun(result.state, w.plan.view().clockNative, 'current', host)
      _self._p_setBloodGoal(w, b, result.state)
    }
    if (result.status === 'scheduled') {
      w.plan.schedule(key(), result.state.dueNative)
      w.plan.finishEvent(key())
    }
    return result
  } finally {
    row.bodyActive = false
    w.activeBloodMotion = null
  }
}

export function _m_requestBloodDecay(_self: AuthorityOriginalSpellWorld, owner: AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft): 0 | 1 {
  return draft.guard(() => {
    const services = _self._p_bloodServices(),
      w = _self._p_animationWork,
      o = _self._p_scope().options
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
    check(
      services.owner === owner && services.calendar && w && w.phase === 'preparing' && w.draft.deref() === draft,
      'actual Source blood decay constructor required',
    )
    const b = w.newBlood.find(row => row.initialState.actorId === id),
      allocation = readAuthorityPendingBloodAllocation(owner, id, draft, o.manager, o.maps)
    check(
      b && b.actor.deref() === (allocation.entity as unknown) && !allocation.destroyed,
      'actual successful blood goal constructor required',
    )
    _self._p_assertBloodCell(b, w.plan.cells(), w)
    return scheduleOriginalCorpseDecay(
      {
        guard: fn => draft.guard(fn),
        isPrototype: () => 0,
        objectType: () => 3,
        gameSeconds: () =>
          originalItemDecayGameSeconds(
            readOriginalCalendarDateTimeAtElapsed(services.calendar!, draft.gameClockMs()),
          ),
        schedule: (event, delay) => {
          draft.enqueueHostEvent(
            {
              kind: 'original-corpse-decay',
              nativeType: 24,
              holderId: id,
              scheduledAtSeconds: event.scheduledAtSeconds,
            },
            delay,
          )
          const current = _self._p_bloodRuntime(b, w),
            decay = animationFreeze({
              dueMs: draft.gameClockMs() + delay,
              scheduledAtSeconds: event.scheduledAtSeconds,
            })
          w.bloodStatesAfter = npcChanged(
            w.bloodStatesAfter,
            b,
            animationFreeze({ goal: current.goal, decays: readOriginalBloodDecays([...current.decays, decay]) }),
          )
          return 1
        },
      },
      id,
    ) === 0
      ? 0
      : 1
  })
}

export function _m_dispatchBloodDecay(_self: AuthorityOriginalSpellWorld, event: Readonly<ScriptCorpseDecayEvent>, draft: ScriptTransactionDraft): void {
  const services = _self._p_bloodServices()
  assertScriptHostEventDispatch(services.scripts.engine, draft, event)
  draft.guard(() => {
    check(event.kind === 'original-corpse-decay' && event.nativeType === 24, 'actual type24 event required')
    const b = _self._p_blood.find(row => row.initialState.actorId === event.holderId)
    check(b, 'corpse decay target requires its actual Source lifecycle owner')
    const w = _self._p_animationDraft(draft),
      before = _self._p_bloodRuntime(b, w),
      index = before.decays.findIndex(
        d => d.scheduledAtSeconds === event.scheduledAtSeconds && d.dueMs <= draft.gameClockMs(),
      )
    check(index >= 0, 'dispatched blood timer lost its actual request')
    _self._p_stepBlood(w, b, draft, event)
    const current = _self._p_bloodRuntime(b, w)
    check(current.decays === before.decays, 'blood callback changed its decay requests')
    w.bloodStatesAfter = npcChanged(
      w.bloodStatesAfter,
      b,
      animationFreeze({ goal: current.goal, decays: animationFreeze(current.decays.filter((_, i) => i !== index)) }),
    )
  })
}

export function _m_discardBloodDecay(_self: AuthorityOriginalSpellWorld, event: Readonly<ScriptCorpseDecayEvent>, draft: ScriptTransactionDraft): void {
  const services = _self._p_bloodServices()
  assertScriptHostEventDiscard(services.scripts.engine, draft, event)
  draft.guard(() => {
    check(event.kind === 'original-corpse-decay' && event.nativeType === 24, 'actual discarded type24 required')
    if (event.holderId === null) return
    const b = _self._p_blood.find(row => row.initialState.actorId === event.holderId),
      actor = b?.actor.deref()
    check(b && actor, 'discarded blood timer requires its actual retained body')
    readAuthorityCommittedBloodArt(services.owner, actor)
    check(actor.base.flags.has('Destroyed'), 'only an actual destroyed blood tombstone can discard its timer')
    const w = _self._p_animationDraft(draft),
      before = _self._p_bloodRuntime(b, w),
      index = before.decays.findIndex(
        d => d.scheduledAtSeconds === event.scheduledAtSeconds && d.dueMs <= draft.gameClockMs(),
      )
    _self._p_assertBloodCell(b, w.plan.cells(), w)
    check(
      index >= 0 && !before.goal.active && !before.goal.process,
      'discarded blood timer lost its actual ended request',
    )
    w.bloodStatesAfter = npcChanged(
      w.bloodStatesAfter,
      b,
      animationFreeze({ goal: before.goal, decays: animationFreeze(before.decays.filter((_, i) => i !== index)) }),
    )
  })
}

export function _m_validateBloodDecayQueue(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, rewindPcDeath = false): void {
  const o = _self._p_scope().options,
    events = readScriptFinalizingCorpseDecayEvents(o.scripts.engine, draft),
    w = _self._p_animationWork,
    rows = w?.draft.deref() === draft ? w.bloodAfter : _self._p_blood
  const npcDeath = w?.draft.deref() === draft ? w.npcDeathAfter : _self._p_npcDeath,
    npcId = npcDeath?.actorId ?? null,
    pc = events.filter(row => row.event.holderId === o.player.id),
    record = readAuthorityResourceFinalizingOriginalPcDeath(o.resources, o.player, draft)
  if (rewindPcDeath) {
    check(
      !_self._p_sourceAttack && _self._p_pcCombatServer && record && events.length === 0,
      'standalone living checkpoint cannot retain corpse or blood timers',
    )
    return
  }
  validateOriginalPcDeathDecayQueue(
    record,
    o.player.id,
    pc,
    clock => {
      const calendar = _self._p_bloodServices().calendar
      check(calendar, 'actual PC death Calendar required')
      const at = readOriginalCalendarDateTimeAtElapsed(calendar, clock)
      return { seconds: originalItemDecayGameSeconds(at), second: Math.floor((at.milliseconds >>> 0) / 1000) % 60 }
    },
    _self.pcCorpseOwner()?.consumed(draft) ?? false,
  )
  if (rows.length || events.some(row => row.event.holderId !== o.player.id && row.event.holderId !== npcId)) {
    const services = _self._p_bloodServices()
    validateOriginalBloodDecayQueue(
      rows.map(b => ({
        id: b.initialState.actorId,
        decays: _self._p_bloodRuntime(b, w?.draft.deref() === draft ? w : undefined).decays,
      })),
      events.filter(row => row.event.holderId !== o.player.id && row.event.holderId !== npcId),
      clock => {
        check(services.calendar, 'blood decay requires its actual calendar')
        return originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(services.calendar, clock))
      },
    )
  }
}

export function _m_bloodPresentationFrame(_self: AuthorityOriginalSpellWorld, 
  grant: AuthorityOriginalBloodAnimation,
  owner: AuthorityBloodBirths,
  draft: ScriptTransactionDraft,
  lights: AuthorityObjectLights,
): AuthorityOriginalBloodPresentationFrame {
  const authority = _self.bloodAnimationWorld(grant, owner, draft),
    w = _self._p_animationWork!,
    row = w.bloodMotions.find(r => r.grant === grant),
    frame = row?.presentation,
    services = _self._p_bloodServices()
  check(
    frame &&
      frame.actor === authority.actor &&
      services.lights === lights &&
      frame.references === services.references &&
      frame.registry === services.manager.entities &&
      !authority.active,
    'actual sealed blood presentation frame required',
  )
  return frame
}

export function _m__p_prepareBloodFrame(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): PreparedAuthoritySpatialMoves | undefined {
  const changed = w.bloodMotions.filter(row => row.changed)
  if (!changed.length) return undefined
  check(
    changed.length === 1 &&
      !w.attackPresentation &&
      !w.pcAttackPresentation.length &&
      !w.pcFidgetPresentation.length &&
      !w.pcCombatExitPresentation.length &&
      !w.pcDeathPresentation.length &&
      !(w.pcStunPresentation.length || w.pcKnockdownPresentation.length) &&
      !w.projectileMotions.some(row => row.changed),
    'blood frame requires its own actual common callback',
  )
  const row = changed[0]!,
    services = _self._p_bloodServices(),
    prepared = prepareAuthorityBloodAnimation(services.owner, _self, row.grant, draft),
    handle = animationApply(animationReferenceHandle, services.references, [prepared.actor])
  check(handle, 'actual blood frame Reference required')
  const ground = animationApply(attackPresentationGroundRead, services.ground, [handle]),
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    prefix: AuthorityOriginalBloodPresentationFrame['prefix'][number][] = [],
    participants: PreparedAuthoritySpatialMoves[] = [prepared.physical]
  try {
    let facts = ground.facts
    for (const step of prepared.steps) {
      check(facts.type === 3 && facts.currentArtId === step.before.aid, 'blood Ground/current-AID prefix differs')
      const from = animationFreeze({
          map: services.map,
          location: ground.pose.location,
          offset: facts.screenOffset,
          parent: null,
          facts,
        }),
        next = animationFreeze({
          ...facts,
          currentArtId: step.after.aid,
          ...(step.kind === 'destroy' ? { baseFlags: (facts.baseFlags | 1) >>> 0 } : {}),
        })
      npcAppend(
        operations,
        animationFreeze({
          kind: step.kind === 'destroy' ? ('destroy' as const) : ('facts' as const),
          actor: prepared.actor,
          from,
          to: animationFreeze({ ...from, facts: next }),
        }),
      )
      facts = next
      if (step.kind === 'destroy') {
        npcAppend(prefix, animationFreeze({ kind: 'remove-owner-lights' as const }))
        npcAppend(prefix, animationFreeze({ kind: 'mask-render' as const, mask: 0x89ffffff }))
      } else npcAppend(prefix, animationFreeze({ kind: 'mask-render' as const, mask: 0xf7ffffff }))
    }
    npcAppend(participants, animationApply(attackSpatialPrepare, services.spatial, [operations]))
    check(!row.presentation, 'blood presentation prepared twice')
    row.presentation = animationFreeze({
      actor: prepared.actor,
      references: services.references,
      registry: services.manager.entities,
      operations: animationFreeze([]),
      prefix: animationFreeze(prefix),
      actorInvalidations: animationFreeze([]),
    })
    npcAppend(
      participants,
      animationApply(bloodLightFrame, services.lights, [_self, row.grant, services.owner, draft]),
    )
    const pool = animationApply(attackPresentationPoolFinalize, _self._p_scope().owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    for (let i = participants.length - 1; i >= 0; i--) participants[i]!.discard()
    throw error
  }
}

export function _m_bloodAnimationStatus(_self: AuthorityOriginalSpellWorld) {
  const services = _self._p_bloodServices()
  check(!_self._p_animationWork && !_self._p_animationRestore, 'finish blood frame before observing status')
  const { cells } = _self._p_animationCommitted()
  return animationFreeze(
    _self._p_blood.map(b => {
      _self._p_assertBloodCell(b, cells)
      const actor = b.actor.deref()!,
        state = _self._p_bloodState(b)
      return animationFreeze({
        id: b.initialState.actorId,
        state,
        currentAid: readAuthorityCommittedBloodArt(services.owner, actor).aid,
        cell:
          state.active && b.common
            ? animationFreeze({
                slot: b.common.slot,
                generation: b.common.generation,
                allocationSerial: b.common.allocationSerial,
              })
            : null,
        decays: _self._p_bloodRuntime(b).decays,
        notifications: b.notifications,
      })
    }),
  )
}

export function _m_projectileMotionWorld(_self: AuthorityOriginalSpellWorld, 
  grant: AuthorityOriginalProjectileMotion,
  owner: AuthorityProjectileBirths,
  draft: ScriptTransactionDraft,
) {
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork,
    pair = _self._p_sourceAttack
  check(
    w && pair && w.draft.deref() === draft && ['preparing', 'sealed', 'applied'].includes(w.phase),
    'actual retained projectile motion World required',
  )
  const row = w.projectileMotions.find(m => m.grant === grant),
    p = row?.projectile,
    actor = p?.actor.deref()
  check(
    row && p && actor && p.owner.deref() === owner && _self._p_projectiles.includes(p),
    'actual retained projectile motion grant required',
  )
  _self._p_assertCommittedProjectile(p, w.receipt?.cells ?? w.plan.cells())
  return animationFreeze({
    actor,
    manager: o.manager,
    engine: o.scripts.engine,
    phase: w.phase,
    active: w.activeProjectileMotion === row,
  })
}

export function _m_projectilePresentationFrame(_self: AuthorityOriginalSpellWorld, 
  grant: AuthorityOriginalProjectileMotion,
  owner: AuthorityProjectileBirths,
  draft: ScriptTransactionDraft,
  lights: AuthorityObjectLights,
): AuthorityOriginalProjectilePresentationFrame {
  const authority = animationApply(projectileMotionWorld, _self, [grant, owner, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['projectileMotionWorld']
    >,
    w = _self._p_animationWork!,
    row = w.projectileMotions.find(row => row.grant === grant),
    frame = row?.presentation,
    o = _self._p_scope().options
  check(
    frame &&
      frame.actor === authority.actor &&
      o.overlayLights === lights &&
      frame.references === o.references &&
      frame.registry === o.manager.entities &&
      !authority.active,
    'actual sealed projectile presentation frame required',
  )
  return frame
}

export function _m__p_projectilePcDeathFacts(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
): Parameters<AuthoritySpatialJournal['prepare']>[0] {
  const handoff = w.pcDeathPresentation[0],
    cleanup = w.pcKnockdownPresentation[0]
  if (!handoff && !cleanup) {
    check(!w.pcCombatExitPresentation.length, 'projectile combat exit requires its actual death')
    return animationFreeze([])
  }
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    death = w.newDeaths[0],
    exit = w.pcCombatExit,
    exitTape = w.pcCombatExitPresentation
  check(
    pair &&
      death &&
      w.newDeaths.length === 1 &&
      !w.pcCorpse &&
      !w.pcCombatCommand &&
      !w.pcFidgetPresentation.length &&
      !w.pcStrikePresentation.length &&
      !w.pcStunPresentation.length,
    'projectile PC death requires its exclusive actual PC tape',
  )
  let word: ReturnType<typeof readAuthorityOriginalPcDeathAidWork>
  const step = handoff ?? cleanup!
  if (handoff) {
    word = readAuthorityOriginalPcDeathAidWork(owned.aid, _self, draft)
    check(
      death.fallOrigin &&
        w.pcDeathPresentation.length === 1 &&
        !cleanup &&
        step.cell === death.key &&
        !handoff.semantic &&
        step.beforeWord === step.afterWord &&
        step.afterWord === death.fallOrigin.aid &&
        word?.cell === death.key,
      'projectile PC death requires its actual unchanged fallen-body handoff',
    )
  } else {
    word = readAuthorityOriginalPcKnockdownAidWork(owned.aid, _self, draft)
    const before = w.pcActionsBefore.find(row => row.common.key === step.cell)
    check(
      exit &&
        cleanup?.cleanup &&
        cleanup.semantic &&
        w.pcKnockdownPresentation.length === 1 &&
        !w.pcDeathPresentation.length &&
        !death.fallOrigin &&
        death.state.frameAid === 0xffffffff &&
        before?.kind === 'knockdown' &&
        before.state.frames.length === 1 &&
        before.state.frames[0]!.goal === 63 &&
        word?.cell === before.common.key &&
        !w.pcActionsAfter.some(row => row.common.key === before.common.key) &&
        !w.plan.cells().some(row => row.key === before.common.key) &&
        originalCurrentAidAnimation(step.afterWord) === 0 &&
        ((step.afterWord >>> 14) & 31) === 0 &&
        (step.afterWord & 1) === 0,
      'projectile GetUp death requires its actual retired63 cleanup',
    )
    _self._p_assertPcAction(before, w.beforeCells)
  }
  check(word && word.afterWord === step.afterWord, 'projectile PC word lost its actual canonical receipt')
  if (exit) {
    const actual = readAuthorityOriginalPcCombatExitAidWork(owned.aid, _self, draft)
    check(
      exit.native === pair.native &&
        exitTape.length === 2 &&
        exitTape.every(entry => entry.cell === exit.token && entry.nativeStepsBefore === 0) &&
        exit.beforeWord === word.beforeWord &&
        exitTape[0]!.beforeWord === word.beforeWord &&
        exitTape[1]!.afterWord === step.beforeWord &&
        actual?.cell === exit.token &&
        actual.beforeWord === word.beforeWord &&
        actual.afterWord === word.afterWord &&
        (word.afterWord & 1) === 0 &&
        (_self.sourceCombatState(draft).pcCritterFlags & 0x40000) === 0,
      'projectile death lost its genuine complete combat exit',
    )
  } else
    check(!exitTape.length && word.beforeWord === step.beforeWord, 'projectile death cannot borrow a PC word prefix')
  _self._p_assertPcDeath(death, w.plan.cells())
  const services = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    handle = animationApply(animationReferenceHandle, o.references, [o.player])
  check(
    handle && animationApply(animationReferenceResolve, o.references, [handle])?.entity === o.player,
    'actual projectile-death PC Reference required',
  )
  const current = animationApply(attackPresentationGroundRead, services.ground, [handle])
  check(
    current.facts.currentArtId === word.beforeWord &&
      peekAuthorityOriginalCurrentAid(owned.aid, o.player) === word.beforeWord,
    'projectile-death PC Ground/canonical prefix differs',
  )
  if (cleanup)
    check(
      current.facts.screenOffset[0] === 0 && current.facts.screenOffset[1] === 0,
      'projectile GetUp cleanup requires its actual centered offset',
    )
  let from = animationFreeze({
    map: o.map,
    location: current.pose.location,
    offset: current.facts.screenOffset,
    parent: null,
    facts: current.facts,
  })
  const operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = []
  for (const entry of [...exitTape, step]) {
    check(from.facts.currentArtId === entry.beforeWord, 'ordered projectile-death PC tape differs')
    const to = animationFreeze({ ...from, facts: animationFreeze({ ...from.facts, currentArtId: entry.afterWord }) })
    npcAppend(operations, animationFreeze({ kind: 'facts' as const, actor: o.player, from, to }))
    from = to
  }
  return animationFreeze(operations)
}

export function _m__p_bindProjectilePcDeathGround(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
  ground: PreparedSourceGroundOrder,
): void {
  if (!w.pcCombatExit || !w.adapters.attack) return
  const native = _self._p_sourceAttack!.native
  check(!_self._p_requestPlanningGround, 'projectile death Ground finalization is nonreentrant')
  const claim = { work: w, native, draft, ground }
  _self._p_requestPlanningGround = claim
  try {
    bindAuthorityOriginalAttackRequestPlanningGroundRewind(native, _self, draft)
    bindAuthorityOriginalPcDeathPlanningGroundRewind(native, _self, draft)
  } finally {
    if (_self._p_requestPlanningGround === claim) _self._p_requestPlanningGround = null
  }
}

export function _m__p_prepareProjectileMotion(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  draft: ScriptTransactionDraft,
  actorPresentation: readonly AuthorityOriginalActorSourcePresentation[] = [],
): PreparedAuthoritySpatialMoves | undefined {
  const rows = w.projectileMotions.filter(m => m.changed)
  if (!rows.length) return undefined
  check(
    rows.length === 1 && !w.attackPresentation && !w.pcAttackPresentation.length && !w.pcFidgetPresentation.length,
    'projectile motion cannot absorb another native presentation frame',
  )
  const row = rows[0]!,
    p = row.projectile,
    authority = animationApply(projectileMotionWorld, _self, [row.grant, p.owner.deref()!, draft]) as ReturnType<
      AuthorityOriginalSpellWorld['projectileMotionWorld']
    >,
    pair = _self._p_sourceAttack!,
    owner = p.owner.deref()!,
    options = _self._p_scope().options,
    services = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    scope = {
      owner,
      options,
      services,
      actor: authority.actor,
      ground: animationApply(attackPresentationGroundRead, services.ground, [p.data.self]),
    },
    prepared = prepareAuthorityProjectileMotion(scope.owner, _self, row.grant, draft),
    participants: PreparedAuthoritySpatialMoves[] = [prepared.physical],
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0][number][] = [],
    lights: Parameters<AuthorityObjectLights['prepareSourceFrame']>[0]['operations'][number][] = [],
    prefix: AuthorityOriginalProjectilePresentationFrame['prefix'][number][] = []
  try {
    // Combat words have a physical owner but no pose/ART/light setters.
    // Leave unrelated overlay work to the ordinary Server finalizer.
    const pcFacts = _self._p_projectilePcDeathFacts(w, draft)
    if (!row.presentationChanged) {
      check(
        !actorPresentation.length && prepared.steps.every(step => step.kind === 'combat'),
        'projectile presentation tape lost its semantic invalidation',
      )
      if (pcFacts.length) {
        const ground = animationApply(attackSpatialPrepare, scope.services.spatial, [
          pcFacts,
        ]) as PreparedSourceGroundOrder
        npcAppend(participants, ground)
        _self._p_bindProjectilePcDeathGround(w, draft, ground)
        if (w.pcCombatExitPresentation.length) {
          check(
            animationApply(attackPresentationLightPrefix, scope.options.overlayLights, [draft]),
            'projectile death exit requires its semantic light prefix',
          )
          npcAppend(
            participants,
            animationApply(attackPresentationLightFrame, scope.options.overlayLights, [
              {
                references: scope.options.references,
                registry: scope.options.manager.entities,
                draft,
                operations: w.pcKnockdownPresentation[0]?.cleanup
                  ? [{ kind: 'offset', actor: scope.options.player, offset: animationFreeze([0, 0]) }]
                  : [],
              },
            ]),
          )
        }
        const pool = animationApply(attackPresentationPoolFinalize, _self._p_scope().owned.pool, [draft])
        if (pool) npcAppend(participants, pool)
        return prepareAuthorityWorldCommit(participants)
      }
      return prepared.physical
    }
    let facts = scope.ground.facts,
      removed = false
    for (const step of prepared.steps) {
      if (step.kind === 'combat') continue
      // Pure mask invalidations commute with earlier poses, but light-node
      // removal does not. Only this actual producer's pose-before-removal
      // tape can use the ordered projectile frame.
      check(
        step.kind === 'destroy' || !removed,
        'projectile pose after light removal requires sequential presentation',
      )
      if (step.kind === 'destroy') {
        removed = true
        npcAppend(prefix, animationFreeze({ kind: 'remove-owner-lights' as const }))
        npcAppend(prefix, animationFreeze({ kind: 'mask-render' as const, mask: 0x89ffffff }))
      } else
        npcAppend(
          prefix,
          animationFreeze({ kind: 'mask-render' as const, mask: step.kind === 'aid' ? 0xf7ffffff : 0xf9ffffff }),
        )
      const from = animationFreeze({
          map: scope.options.map,
          location: step.before.location,
          offset: step.before.offset,
          parent: null,
          facts,
        }),
        nextFacts = animationFreeze({
          ...facts,
          currentArtId: step.after.art.aid,
          screenOffset: step.after.offset,
          ...(step.kind === 'destroy' ? { baseFlags: (facts.baseFlags | 1) >>> 0 } : {}),
        })
      if (step.kind === 'destroy')
        npcAppend(
          operations,
          animationFreeze({
            kind: 'destroy' as const,
            actor: scope.actor,
            from,
            to: animationFreeze({ ...from, facts: nextFacts }),
          }),
        )
      else if (step.kind === 'aid')
        npcAppend(
          operations,
          animationFreeze({
            kind: 'facts' as const,
            actor: scope.actor,
            from,
            to: animationFreeze({ ...from, facts: nextFacts }),
          }),
        )
      else {
        // The first supported dry path keeps Base flags unchanged. A water
        // transition needs its complete ordered Ground-facts projection too.
        check(
          step.before.flags.length === step.after.flags.length &&
            step.before.flags.every((v, i) => v === step.after.flags[i]),
          'projectile Wading transition requires its Ground fact projection',
        )
        npcAppend(
          operations,
          animationFreeze({
            kind: 'move' as const,
            movement: copyAuthoritySpatialMove({
              actor: scope.actor,
              from: { map: scope.options.map, location: step.before.location, offset: step.before.offset },
              to: { map: scope.options.map, location: step.after.location, offset: step.after.offset },
              reason: 'original-frame',
            }),
          }),
        )
        npcAppend(
          lights,
          step.kind === 'move'
            ? animationFreeze({
                kind: 'move' as const,
                actor: scope.actor,
                mapId: scope.options.map.id!,
                location: step.after.location,
                offset: step.after.offset,
              })
            : animationFreeze({ kind: 'offset' as const, actor: scope.actor, offset: step.after.offset }),
        )
      }
      facts = nextFacts
    }
    const actorInvalidations: AuthorityOriginalProjectilePresentationFrame['actorInvalidations'][number][] = []
    if (w.pcCombatExitPresentation.length) {
      check(!actorPresentation.length, 'projectile death exit cannot absorb another defender pose')
      for (const _ of w.pcCombatExitPresentation)
        npcAppend(actorInvalidations, animationFreeze({ actor: options.player, mask: 0xf7ffffff as const }))
    }
    if (w.pcKnockdownPresentation[0]?.cleanup) {
      npcAppend(actorInvalidations, animationFreeze({ actor: options.player, mask: 0xf7ffffff as const }))
      npcAppend(actorInvalidations, animationFreeze({ actor: options.player, mask: 0xf9ffffff as const }))
      npcAppend(
        lights,
        animationFreeze({ kind: 'offset' as const, actor: options.player, offset: animationFreeze([0, 0] as const) }),
      )
    }
    for (const step of actorPresentation) {
      const actor = step.kind === 'word' ? step.actor : step.movement.actor
      check(
        actor === options.target && actor !== scope.actor,
        'combined projectile frame requires its actual defender pose writer',
      )
      if (step.kind === 'offset') {
        npcAppend(operations, animationFreeze({ kind: 'move' as const, movement: step.movement }))
        npcAppend(lights, animationFreeze({ kind: 'offset' as const, actor, offset: step.movement.to.offset }))
      }
      npcAppend(actorInvalidations, animationFreeze({ actor, mask: step.kind === 'word' ? 0xf7ffffff : 0xf9ffffff }))
    }
    for (const operation of pcFacts) npcAppend(operations, operation)
    const ground = animationApply(attackSpatialPrepare, scope.services.spatial, [
      operations,
    ]) as PreparedSourceGroundOrder
    npcAppend(participants, ground)
    _self._p_bindProjectilePcDeathGround(w, draft, ground)
    check(!row.presentation, 'projectile frame cannot be prepared twice')
    row.presentation = animationFreeze({
      actor: scope.actor,
      references: scope.options.references,
      registry: scope.options.manager.entities,
      operations: animationFreeze(lights),
      prefix: animationFreeze(prefix),
      actorInvalidations: animationFreeze(actorInvalidations),
    })
    npcAppend(
      participants,
      animationApply(projectileLightFrame, scope.options.overlayLights, [_self, row.grant, scope.owner, draft]),
    )
    const pool = animationApply(attackPresentationPoolFinalize, _self._p_scope().owned.pool, [draft])
    if (pool) npcAppend(participants, pool)
    return prepareAuthorityWorldCommit(participants)
  } catch (error) {
    for (let i = participants.length - 1; i >= 0; i--) participants[i]!.discard()
    throw error
  }
}

export function _m_projectileFlightStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) {
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired projectile observer required')
  const w = _self._p_animationWork
  if (draft) {
    animationApply(animationAssertDraft, _self._p_scope().options.scripts.engine, [draft])
    check(w && w.draft.deref() === draft && w.phase === 'preparing', 'actual projectile observation draft required')
  } else check(!w || w.phase === 'applied' || w.phase === 'published', 'installed projectile observation required')
  const staged = draft ? (w ?? undefined) : undefined,
    cells = staged
      ? staged.plan.cells()
      : w
        ? w.receipt!.cells
        : readOriginalAnimationSchedulerCells(_self._p_animation!),
    view = staged ? null : w ? w.receipt!.view : readOriginalAnimationSchedulerView(_self._p_animation!)
  return animationFreeze(
    _self._p_projectiles
      .filter(p => _self._p_projectileState(p, staged).active)
      .map(p => {
        _self._p_activeProjectile(p)
        _self._p_assertCommittedProjectile(p, cells)
        return animationFreeze({
          id: p.common.subject,
          state: _self._p_projectileState(p, staged),
          scratch: staged ? staged.plan.readScratch(p.common.key) : view!.physicalScratch[p.common.slot],
          defaultDelayMs: staged ? staged.projectileDelayAfter : _self._p_projectileDefaultDelay,
        })
      }),
  )
}

export function _m_registerSourceProjectile(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const pair = _self._p_sourceAttack
  check(pair && pair.payload === payload && pair.native === native, 'actual paired projectile caller required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  _self._p_attackRow(payload)
  return draft.guard(() => {
    const registration = readAuthorityOriginalProjectileRegistration(
        payload,
        token,
        native,
        _self,
        value,
        draft,
        false,
      ),
      { options: o } = _self._p_scope(),
      w = _self._p_animationWork
    check(
      w &&
        w.draft.deref() === draft &&
        w.phase === 'preparing' &&
        w.adapters.attack &&
        _self._p_animation &&
        !_self._p_animationRestore,
      'actual projectile common draft required',
    )
    check(_self._p_attackActionAccounting.active === false, 'projectile turn-event routing requires its actual owner')
    const services = readAuthorityOriginalAttackNativePlanningWorldServices(native, registration.capture, draft),
      owner = services.projectiles && npcCaptureLive(services.projectiles)
    check(owner, 'actual captured projectile birth owner required')
    _self._p_projectilePresentationLights(native, registration.capture, owner, draft)
    assertAuthorityPendingProjectileReferenceOwner(
      o.references,
      registration.reference,
      draft,
      owner,
      registration.id,
    )
    const allocation = readAuthorityPendingProjectileAllocation(owner, registration.id, draft, o.manager, o.maps)
    if (allocation.destroyed) return 0
    check(
      w.plan.cells(registration.id).length === 0,
      'existing projectile goals need their defining interruption owner',
    )
    const key = w.plan.allocate('projectile', registration.id)
    if (!key) return 0
    const data = registration.data,
      notifications: OriginalNotificationWrites[] = []
    //44D730 captures all five handle pairs AFTER DATA is copied. Self is a
    //genuine pending pool allocation; the other four use live/NULL owners.
    npcAppend(
      notifications,
      captureAuthorityPendingProjectileGoalNotification(o.references, registration.reference, draft),
    )
    for (let i = 1; i < 5; i++) {
      const low = data.knownWords[2 + i * 2],
        high = data.knownWords[3 + i * 2]
      check(low !== undefined && high !== undefined, 'projectile notification handle words missing')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const view = w.plan.view(),
      dueNative = view.clockNative + 5,
      eventId = w.plan.schedule(key, dueNative)
    const cell: ProjectileSubmission = animationFreeze({
      value,
      owner: new WeakRef(owner),
      reference: registration.reference,
      capture: new WeakRef(registration.capture),
      common: w.plan.cell(key),
      data,
      notifications: animationFreeze(notifications),
      clockNative: view.clockNative,
      dueNative,
      eventId,
      queue: view.phase === 'pumping' ? 'pending' : 'main',
      frameIntervalMs: w.plan.readScratch(key).frameIntervalMs,
    })
    _self._p_assertProjectileSubmission(w, cell, draft)
    //44C840: goal36 priority5/header8=0, header flags0 and initialized
    //scratch handle0 contribute one active goal. Retain it with its cell.
    npcAppend(w.projectileSubmissions, cell)
    return 1
  })
}

export function _m_sourceProjectileSubmission(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalProjectileGoalSubmission {
  const pair = _self._p_sourceAttack
  check(pair && pair.payload === payload && pair.native === native, 'actual paired projectile observer required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  const registration = readAuthorityOriginalProjectileRegistration(payload, token, native, _self, value, draft, true),
    w = _self._p_animationWork
  check(w && w.draft.deref() === draft && w.phase === 'preparing', 'actual projectile submission draft required')
  const p = w.projectileSubmissions.find(p => p.value === value)
  check(
    p &&
      p.data === registration.data &&
      p.common.subject === registration.id &&
      p.reference === registration.reference &&
      npcCaptureLive(p.capture) === registration.capture,
    'actual installed projectile DATA required',
  )
  _self._p_assertProjectileSubmission(w, p, draft)
  return animationFreeze({
    profile: 'native-projectile-goal36-submission-v1',
    id: p.common.subject,
    slot: p.common.slot,
    generation: p.common.generation,
    allocationSerial: p.common.allocationSerial,
    goalType: 36,
    flags: 1,
    currentState: 0,
    goalDepth: 0,
    activeGoalContribution: 1,
    stagedProjectileActiveGoals: w.projectileSubmissions.length,
    clockNative: p.clockNative,
    dueNative: p.dueNative,
    eventId: p.eventId,
    queue: p.queue,
    frameIntervalMs: p.frameIntervalMs,
    notifications: p.notifications,
    data: p.data,
    staged: true,
    sourceWorldJoined: false,
    executable: false,
  })
}

export function _m_registerSourceFidget(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const pair = _self._p_sourceAttack
  check(pair && pair.payload === payload && pair.native === native, 'actual paired fidget caller required')
  assertAuthorityOriginalAttackMutationCallback(token, native, _self, draft)
  _self._p_attackRow(payload)
  return draft.guard(() => {
    const registration = readAuthorityOriginalFidgetRegistration(payload, token, native, _self, value, draft),
      { options: o } = _self._p_scope(),
      w = _self._p_animationWork
    check(
      w && w.draft.deref() === draft && w.phase === 'preparing' && _self._p_animation && !_self._p_animationRestore,
      'actual fidget common draft required',
    )
    return _self._p_registerFidget(w, registration.actor, registration.data, draft)
  })
}

export function _m__p_registerFidget(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  actor: AuthorityEntity,
  data: OriginalInitializedActorGoalData,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const { options: o } = _self._p_scope()
  check(
    _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      _self._p_animation &&
      !_self._p_animationRestore,
    'actual preparing fidget insertion required',
  )
  // Fresh active World policy owns the offline branch of44D540/44D730.
  // Teardown/restore cannot enter this actual callback; turn queues have a
  // separate owner and are not approximated by this realtime route.
  check(_self._p_attackActionAccounting.active === false, 'fidget turn-event routing requires its actual owner')
  check(
    data.goalType === 2 && animationApply(animationReferenceResolve, o.references, [data.self])?.entity === actor,
    'actual initialized fidget actor required',
  )
  if (animationApply(fidgetDestroyed, o.references, [data.self])) return 0
  if (actor === o.target) {
    const actual = _self._p_defenderGoalSlots(w, actor)
    for (const slot of actual.slots)
      check(
        decideOriginalActorGoalInterrupt(slot, ORIGINAL_FIDGET_GOAL_HEADER.priority, 0, -1, actual.headers).action ===
          'keep-header8',
        'defender insertion requires completed arbitration or a retained secondary goal',
      )
  } else if (actor === o.player && _self._p_damageInvocation?.retired) {
    const q = _self._p_pcDamageGoalSlots(w, draft)
    for (const slot of q.slots)
      if ((slot.flags & 3) === 1 && slot.goalDepth >= 0)
        check(
          decideOriginalActorGoalInterrupt(slot, ORIGINAL_FIDGET_GOAL_HEADER.priority, 0, -1, q.headers).action ===
            'keep-header8',
          'PC post-damage insertion requires completed primary arbitration',
        )
  } else
    check(
      w.plan.cells(actor.sourcePath).length === 0,
      'existing actor goals must be interrupted by their defining owner',
    )
  const key = w.plan.allocate('fidget', actor.sourcePath)
  if (!key) return 0
  let stamp: EntityPlanningAllocationStamp | undefined
  try {
    stamp = captureManagerPlanningAllocation(o.manager, actor as unknown as Entity, o.manager.entities)
    const notifications: OriginalNotificationWrites[] = []
    for (let i = 0; i < 5; i++) {
      const low = data.knownWords[2 + i * 2],
        high = data.knownWords[3 + i * 2]
      check(low !== undefined && high !== undefined, 'notification requires initialized native handle words')
      npcAppend(notifications, animationApply(fidgetCapture, o.references, [animationFreeze({ low, high })]))
    }
    const state = createOriginalFidgetGoalRun(
        actor.sourcePath,
        data,
        w.plan.view().clockNative,
        w.plan.readScratch(key).frameIntervalMs,
      ),
      dueNative = state.dueNative,
      cell: FidgetCell = animationFreeze({
        state,
        common: w.plan.cell(key),
        actor: new WeakRef(actor),
        actorId: actor.sourcePath,
        stamp,
        data,
        notifications: animationFreeze(notifications),
        dueNative,
      })
    // Priority1/header8=0 contributes no44C840 active combat-goal count.
    // The allocator may reuse a freed physical Attack slot. Its new key,
    // generation, allocation serial and event belong only to goal2.
    _self._p_assertFidget(cell, w.plan.cells())
    w.plan.schedule(key, dueNative)
    npcAppend(w.newFidgets, cell)
    stamp = undefined
    const after: FidgetCell[] = []
    for (let i = 0; i < w.fidgetsAfter.length; i++) npcAppend(after, w.fidgetsAfter[i]!)
    npcAppend(after, cell)
    w.fidgetsAfter = animationFreeze(after)
    return 1
  } catch (error) {
    if (stamp) disposeManagerPlanningAllocation(o.manager, stamp)
    throw error
  }
}

export function _m_sourceFidgetStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) {
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired Source fidget observer required')
  const { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  if (draft) animationAssertDraft.call(o.scripts.engine, draft)
  check(
    !w || (draft && w.draft.deref() === draft && w.phase === 'preparing'),
    'pending fidget observation requires its actual draft',
  )
  const records = w ? w.fidgetsAfter : _self._p_fidgets,
    cells = w ? w.plan.cells() : readOriginalAnimationSchedulerCells(_self._p_animation!),
    view = w ? w.plan.view() : readOriginalAnimationSchedulerView(_self._p_animation!)
  return animationFreeze(
    records.map(f => {
      _self._p_assertFidget(f, cells)
      return animationFreeze({
        actorId: f.actorId,
        slot: f.common.slot,
        generation: f.common.generation,
        allocationSerial: f.common.allocationSerial,
        lane: f.common.lane,
        dueNative: f.state.dueNative,
        flags: f.state.flags,
        currentState: f.state.currentState,
        frameIntervalMs: f.state.frameIntervalMs,
        process: f.state.process,
        notifications: f.notifications,
        knownWords: f.data.knownWords,
        queued: view.main
          .concat(view.pending)
          .filter(
            e =>
              e.slot === f.common.slot &&
              e.generation === f.common.generation &&
              e.allocationSerial === f.common.allocationSerial,
          ).length,
      })
    }),
  )
}

export function _m_sourceMoveAdmission(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): 0 | 1 {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    pair = _self._p_sourceAttack,
    { options: o } = _self._p_scope()
  check(pair && pair.native === native && owners.player === o.player, 'actual paired Native movement reader required')
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, scope =>
    check(scope.actor() === pair.actor, 'actual movement actor input required'),
  )
  check(
    _self._p_attackActionAccounting.profile === 'fresh-source-native-attack-action-accounting-v1' &&
      !_self._p_attackActionAccounting.active,
    'active movement action accounting requires its actual owner',
  )
  return readOriginalSocialCurrentInterlocutor(o.social, pair.actor.sourcePath, draft) === null ? 1 : 0
}

export function _m_requestSourceMove(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  location: Readonly<{ low: number; high: number }>,
  value: number,
  draft: ScriptTransactionDraft,
): number {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native movement restoration reserves the World',
  )
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired movement owner required')
  return requestAuthorityOriginalMovePayload(row.payload, location, value, draft)
}

export function _m_requestPlanningGround(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedSourceGroundOrder {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    c = _self._p_requestPlanningGround,
    w = _self._p_animationWork
  check(
    pair &&
      pair.native === native &&
      c &&
      c.native === native &&
      c.draft === draft &&
      c.work === w &&
      w.phase === 'preparing' &&
      w.draft.deref() === draft &&
      w.adapters.attack &&
      !_self._p_animationRestore,
    'actual Native presentation Ground finalization required',
  )
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  return c.ground
}

export function _m_pcDeathPlanningGround(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedSourceGroundOrder {
  const ground = _self.requestPlanningGround(native, draft),
    { options: o } = _self._p_scope(),
    w = _self._p_animationWork
  check(
    w &&
      w.pcCombatExit &&
      w.pcCombatExitPresentation.length === 2 &&
      w.newDeaths.length === 1 &&
      w.deathsAfter.includes(w.newDeaths[0]!) &&
      w.newDeaths[0]!.actorId === o.player.sourcePath &&
      readAuthorityResourceFinalizingOriginalPcDeath(o.resources, o.player, draft)?.outcome === 'completed',
    'actual completed default-death PC exit Ground receipt required',
  )
  return ground
}

export function _m_planSourceRetreat(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  distance: number,
  draft: ScriptTransactionDraft,
): OriginalRetreatPathResult {
  _self._p_scope()
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native retreat planning restoration reserves the World',
  )
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Native retreat planner required')
  return planAuthorityOriginalAttackPayloadRetreat(row.payload, target, distance, draft)
}

export function _m_nativeActorEquipmentBindings(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): import('../OriginalNpcDefenderEquipment').OriginalNpcNativeEquipmentBindings {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'actual unreserved Native equipment actor required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const server = npcCaptureLive(pair.server)
  check(server, 'Native equipment Server expired')
  const factory = require('../AuthorityServer') as typeof import('../AuthorityServer')
  return factory.readAuthorityNativeActorEquipmentBindings(server, _self, pair.actor, draft)
}

export function _m_requestSourceUseObject(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native UseObject restoration reserves the World',
  )
  const pair = _self._p_sourceAttack
  check(pair?.native === native, 'actual paired UseObject owner required')
  return (
    require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
  ).requestAuthorityOriginalUseObjectPayload(pair.payload, target, draft)
}

export function _m_requestSourceRunTo(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  location: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): number {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native run-to restoration reserves the World',
  )
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired run-to owner required')
  return requestAuthorityOriginalRunToPayload(row.payload, location, draft)
}

export function _m_requestSourceFlee(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'actual unreserved Native flee request owner required',
  )
  return (
    require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
  ).requestAuthorityOriginalFleePayload(pair.payload, target, draft)
}

export function _m_querySourcePortalPermission(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  portal: AuthorityEntity,
  rotation: number,
  draft: ScriptTransactionDraft,
): number {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'actual unreserved Native Portal query owner required',
  )
  return (
    require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
  ).queryAuthorityOriginalPayloadPortalPermission(pair.payload, portal, rotation, draft)
}

export function _m_requestSourceAttack(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity | null,
  sound: number,
  draft: ScriptTransactionDraft,
): number {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native attack restoration reserves the World',
  )
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Source operation owner required')
  return requestAuthorityOriginalAttackPayload(row.payload, target, sound, draft)
}

export function _m_sourceAttackExecutionView(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative): Readonly<{
  actorWords: ReturnType<typeof peekAuthorityOriginalAttackNativeActorState>
  attack: ReturnType<typeof snapshotAuthorityOriginalAttackPayload>
  scheduler: OriginalAnimationSchedulerView
  npcAttacks: readonly Readonly<{
    cell: Readonly<{ slot: number; generation: number; allocationSerial: number; lane: string; subject: string }>
    state: OriginalAttackGoalState
  }>[]
  npcKnockdown: Readonly<{ cell: OriginalAnimationSavedCell; state: OriginalAttackGoalState }> | null
  npcStuns: readonly Readonly<{ cell: OriginalAnimationSavedCell; state: OriginalStunGoalState }>[]
}> {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired Source execution-view owner required')
  const quiescent = () => {
    check(
      !_self._p_animationWork &&
        !_self._p_animationRestore &&
        !_self._p_animationDraining &&
        !_self._p_animationFailure &&
        !_self._p_preparing &&
        !_self._p_restore &&
        !_self._p_transitioning,
      'finish Source transaction before execution inspection',
    )
    assertAuthorityOriginalAttackNativeCanDispose(native)
  }
  quiescent()
  animationApply(attackNativeOwners, _self, [native])
  const { core, cells } = _self._p_animationCommitted(),
    revision = _self._p_animationRevision,
    sourceAttacks = _self._p_npcAttackCells,
    knockdown = _self._p_npcKnockdown,
    stuns = _self._p_stuns,
    actorWords = peekAuthorityOriginalAttackNativeActorState(native, _self, pair.actor),
    attack = snapshotAuthorityOriginalAttackPayload(pair.payload),
    scheduler = readOriginalAnimationSchedulerView(core),
    npcAttacks = sourceAttacks.map(row => {
      _self._p_assertNpcAttackCell(row, cells)
      const c = row.common
      return animationFreeze({
        cell: animationFreeze({
          slot: c.slot,
          generation: c.generation,
          allocationSerial: c.allocationSerial,
          lane: c.lane,
          subject: c.subject,
        }),
        state: readOriginalAttackGoalState(row.state),
      })
    })
  if (attack.goal) {
    const cell = attack.goal.cell
    check(
      scheduler.cells.some(
        row =>
          row.slot === cell.slot &&
          row.generation === cell.generation &&
          row.allocationSerial === cell.allocationSerial &&
          row.lane === cell.lane &&
          row.subject === cell.subject,
      ),
      'execution payload lost its actual common allocation',
    )
  }
  quiescent()
  check(
    _self._p_sourceAttack === pair &&
      _self._p_npcAttackCells === sourceAttacks &&
      _self._p_animation === core &&
      _self._p_animationRevision === revision &&
      peekAuthorityOriginalAttackNativeActorState(native, _self, pair.actor) === actorWords,
    'Source execution view changed during inspection',
  )
  if (knockdown) _self._p_assertNpcKnockdown(knockdown, cells)
  check(
    _self._p_npcKnockdown === knockdown && _self._p_stuns === stuns,
    'execution physical state changed during inspection',
  )
  return animationFreeze({
    actorWords,
    attack,
    scheduler,
    npcAttacks,
    npcStuns: animationFreeze(
      stuns
        .filter(f => f.actor.deref() !== _self._p_options!.player)
        .map(f => {
          _self._p_assertNpcStun(f, cells)
          return animationFreeze({
            cell: animationFreeze({
              slot: f.common.slot,
              generation: f.common.generation,
              allocationSerial: f.common.allocationSerial,
              lane: f.common.lane,
              subject: f.common.subject,
            }),
            state: f.state,
          })
        }),
    ),
    npcKnockdown: knockdown
      ? animationFreeze({
          cell: animationFreeze({
            slot: knockdown.common.slot,
            generation: knockdown.common.generation,
            allocationSerial: knockdown.common.allocationSerial,
            lane: knockdown.common.lane,
            subject: knockdown.common.subject,
          }),
          state: readOriginalAttackGoalState(knockdown.state),
        })
      : null,
  })
}
