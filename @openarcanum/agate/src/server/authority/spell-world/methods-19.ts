import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRenderState from '../AuthorityRenderState'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import {
  readOriginalNpcThreatMode,
} from '../../combat/OriginalNpcImpactReaction'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  createOriginalProjectileGoalRun,
  type OriginalProjectileGoalContext,
} from '../OriginalProjectileGoalRun'
import {
  originalSpellRotationBetween,
} from '../OriginalSpellGeometry'
import {
  readAuthorityCommittedProjectileArt,
  readAuthorityCommittedProjectileCombat,
} from '../AuthorityProjectileBirths'
import {
  ORIGINAL_IMPACT_ALERT_RADII,
} from '../../combat/OriginalImpactNotification'
import {
  reactOriginalNpcToThreat,
  readOriginalNpcThreatState,
  readOriginalNpcGroupStrength,
  shouldOriginalNpcFlee,
  type OriginalNpcThreatReactionHost,
} from '../../combat/OriginalNpcImpactReaction'
import {
  originalNpcHpPercentage,
} from '../OriginalNpcRecovery'
import {
  changeOriginalNpcCombatMode,
  type OriginalNpcCombatModeHost,
} from '../../combat/OriginalNpcCombatMode'
import {
  ensureOriginalNpcReactionActor,
  readOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
} from '../OriginalNpcReactionState'
import {
  invokeAuthorityNpcCombatEvent,
} from '../AuthorityScripts'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialActor,
  originalSocialArray,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import {
  originalNpcProtection,
} from '../../combat/OriginalNpcRelations'
import {
  stageOriginalSocialNpcWitnessFlags,
} from '../OriginalConversationState'
import {
  readOriginalNpcWitnessField,
  readOriginalNpcWitnessAid,
  readOriginalNpcWitnessLocation,
} from '../OriginalNpcWitnessFields'
import {
  captureAuthorityResourcePlanningLife,
  assertAuthorityResourcePlanningLife,
  discardAuthorityResourcePlanningLife,
  readAuthorityResourcePlanningSourcePerception,
} from '../AuthorityResources'
import {
  originalCritterSightDistance,
  originalCritterHearingDistance,
  originalCritterFacesDirection,
  type OriginalCritterPerceptionHost,
} from '../../combat/OriginalCritterPerception'
import {
  acceptsAuthorityOriginalActorAttackOffsetRead,
} from '../AuthorityOriginalActorAnimation'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  prepareAuthorityOriginalAttackProjectileRegistrationPins,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative, {
  bindAuthorityOriginalAttackNativeProjectileGroundRewind,
  readAuthorityOriginalAttackNativeFinalizedRelease,
  peekAuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'

import AuthorityOriginalActorAnimation, {
  acceptsAuthorityOriginalActorAttackSelectionRead,
  acceptsAuthorityOriginalActorAttackBodyRead,
} from '../AuthorityOriginalActorAnimation'
import {
  assertAuthorityOriginalEditorBindings as assertEditor,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
} from '../AuthorityAi'
import type Entity from '../../../shared/entity/Entity'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  captureManagerPlanningAllocationFromLease,
  readManagerNativeRegistration,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  assertScriptFinalizingDraft,
} from '../../../shared/scripting/ScriptEngine'
import {
  readOriginalAnimationSchedulerCells,
  type OriginalAnimationCellView,
} from '../OriginalAnimationScheduler'
import AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import {
  readAuthorityResourceSourceNpcLevel,
} from '../AuthorityResources'
import type {
  AuthorityEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityPendingProjectileReference,
  assertAuthorityPendingProjectileReferenceOwner,
} from '../AuthorityRuntimeReferences'
import {
  type PreparedRuntimeReferences,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers from '../AuthorityOriginalSpellHealModifiers'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestorePhase,
} from '../AuthorityOriginalSourceRestore'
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
  animationReferenceResolve,
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  check,
  normalBaseFlagNames,
  npcAppend,
  npcCaptureLive,
  type AnimationWork,
  type AuthorityOriginalDefenderRayScene,
  type AuthorityOriginalProjectileGoalSubmission,
  type AuthorityOriginalProjectileRegistration,
  type CommittedProjectile,
  type DamageCell,
  type DeathCell,
  type FidgetCell,
  type NpcAttackSubmission,
  type NpcKnockdownCell,
  type NpcRegistrationCapturePin,
  type OriginalNpcWitnessScope,
  type OriginalNpcWitnessTrace,
  type ProjectileSubmission,
} from './support'
import {
  attackNativeOwners,
  attackPerceptionTrace,
  attackPresentationGroundRead,
  impactReferenceRow,
  projectileAllocationLease,
  sourceAttackTargetInputMetadataRead,
} from '../AuthorityOriginalSpellWorld'

export function _m_readPcItemLightScene(_self: AuthorityOriginalSpellWorld, 
  editor: AuthorityEditorSpellAdmissionWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDefenderRayScene {
  const claim = _self._p_pcItemLight
  check(claim && claim.grant === grant && claim.draft === draft, 'actual active PC item point-light claim required')
  claim.validate()
  const { options: o } = _self._p_scope()
  check(
    o.admission === editor && claim.scene.actor === o.player && claim.scene.references === o.references,
    'actual PC item Editor and actor tuple required',
  )
  return claim.scene
}

export function _m_readDefenderFacingClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number }> {
  const claim = _self._p_defenderFacing
  check(
    claim && claim.owner === owner && claim.grant === grant && claim.draft === draft,
    'actual active defender facing claim required',
  )
  claim.validate()
  check(_self._p_actorAnimation === owner && claim.work === _self._p_animationWork, 'defender facing owner changed')
  return animationFreeze({ actor: claim.actor, word: claim.word })
}

export function _m_readDefenderSelectionWordClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number }> {
  const claim = _self._p_defenderSelectionWord
  check(
    claim && claim.owner === owner && claim.grant === grant && claim.draft === draft,
    'actual active defender selection-word claim required',
  )
  claim.validate()
  check(_self._p_actorAnimation === owner && claim.work === _self._p_animationWork, 'defender selection word owner changed')
  return animationFreeze({ actor: claim.actor, word: claim.word })
}

export function _m_acceptsDefenderSelectionWordRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender selection Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorAttackSelectionRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m_readDefenderAttackBodyWordClaim(_self: AuthorityOriginalSpellWorld, 
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): Readonly<{ actor: AuthorityEntity; word: number; screenOffset?: readonly [number, number] }> {
  const claim = _self._p_defenderAttackBodyWord
  check(
    claim && claim.owner === owner && claim.grant === grant && claim.draft === draft,
    'actual active defender attack-body word claim required',
  )
  claim.validate()
  check(_self._p_actorAnimation === owner && claim.work === _self._p_animationWork, 'defender body word owner changed')
  return animationFreeze({
    actor: claim.actor,
    word: claim.word,
    ...(claim.screenOffset ? { screenOffset: claim.screenOffset } : {}),
  })
}

export function _m_acceptsDefenderAttackBodyWordRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender body Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorAttackBodyRead(owner, _self, actor, draft, observed, current)
  )
}

export function _m_readDefenderScreenOffset(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): readonly [number, number] | null {
  const pair = _self._p_sourceAttack
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender offset Input/actor pair required',
  )
  return _self._p_actorAnimation?.readPose(actor, draft)?.screenOffset ?? null
}

export function _m_acceptsDefenderScreenOffsetRead(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  field: 3 | 4,
  observed: number,
  current: number,
): boolean {
  const pair = _self._p_sourceAttack,
    owner = _self._p_actorAnimation,
    w = _self._p_animationWork
  check(
    pair && pair.inputs === inputs && _self._p_options?.target === actor,
    'actual defender offset Input/actor pair required',
  )
  return !!(
    owner &&
    w &&
    w.draft.deref() === draft &&
    w.phase === 'preparing' &&
    acceptsAuthorityOriginalActorAttackOffsetRead(owner, _self, actor, draft, field, observed, current)
  )
}

export function _m__p_releaseNpcAttackSubmissions(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published = false): void {
  const failures: unknown[] = []
  for (let i = w.npcAttackSubmissions.length - 1; i >= 0; i--) {
    const row = w.npcAttackSubmissions[i]!
    if (published && w.npcAttacksAfter.some(cell => cell.pins === row.pins)) continue
    for (let j = row.pins.length - 1; j >= 0; j--)
      try {
        _self._p_disposeActorPlanningAllocation(row.pins[j]!)
      } catch (error) {
        npcAppend(failures, error)
      }
  }
  w.npcAttackSubmissions.length = 0
  // Existing cells keep their actual allocation leases through every undo.
  // Release retired leases only after the full common/derived publication.
  if (published)
    for (const row of w.npcAttacksBefore)
      if (!w.npcAttacksAfter.some(cell => cell.pins === row.pins))
        for (let i = row.pins.length - 1; i >= 0; i--)
          try {
            _self._p_disposeActorPlanningAllocation(row.pins[i]!)
          } catch (error) {
            npcAppend(failures, error)
          }
  if (failures.length) throw new AggregateError(failures, 'Defender attack submission lifetime release failed')
}

export function _m__p_assertProjectileSubmission(_self: AuthorityOriginalSpellWorld, w: AnimationWork, p: ProjectileSubmission, draft: ScriptTransactionDraft): void {
  const pair = _self._p_sourceAttack,
    owner = npcCaptureLive(p.owner),
    capture = npcCaptureLive(p.capture),
    { options: o } = _self._p_scope()
  check(
    pair && owner && capture && w === _self._p_animationWork && w.draft.deref() === draft && w.phase === 'preparing',
    'actual collecting projectile submission required',
  )
  _self._p_projectilePresentationLights(pair.native, capture, owner, draft)
  assertAuthorityPendingProjectileReferenceOwner(o.references, p.reference, draft, owner, p.common.subject)
  const reference = readAuthorityPendingProjectileReference(o.references, p.reference, draft),
    cell = w.plan.cell(p.common.key)
  check(
    cell.lane === 'projectile' &&
      cell.subject === p.common.subject &&
      cell.slot === p.common.slot &&
      cell.generation === p.common.generation &&
      cell.allocationSerial === p.common.allocationSerial,
    'projectile common allocation changed',
  )
  check(
    p.data.goalType === 36 &&
      p.data.self.low === reference.row.handle.low &&
      p.data.self.high === reference.row.handle.high,
    'projectile submission Reference changed',
  )
  const view = w.plan.view(),
    queue = p.queue === 'pending' ? view.pending : view.main,
    event = queue.find(e => e.eventId === p.eventId)
  check(
    event &&
      event.slot === cell.slot &&
      event.generation === cell.generation &&
      event.allocationSerial === cell.allocationSerial &&
      event.dueNative === p.dueNative,
    'projectile submission event changed',
  )
}

export function _m_prepareProjectileRegistration(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
  transactions: import('../AuthorityItemTransactions').default,
  value: import('../AuthorityItemTransactions').AuthorityItemFinalCandidate | null,
): AuthorityOriginalProjectileRegistration | undefined {
  const w = _self._p_animationWork
  if (!w || w.projectileSubmissions.length === 0) return undefined
  const { options: o, owned } = _self._p_scope(),
    pair = _self._p_sourceAttack
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  check(
    pair && w.draft.deref() === draft && w.phase === 'preparing' && !_self._p_projectileRegistration && value,
    'actual completed projectile World draft required',
  )
  check(_self._p_npcRows().length === 0, 'projectile admission requires the actual Native roster')
  _self._p_nativeRotationRoster(pair.native)
  const release = readAuthorityOriginalAttackNativeFinalizedRelease(pair.native, _self, draft) as {
    readonly callbackReturn: number
    readonly projectileSubmissionReadings: readonly AuthorityOriginalProjectileGoalSubmission[]
  }
  check(
    release.callbackReturn === 1 && release.projectileSubmissionReadings.length === w.projectileSubmissions.length,
    'actual completed firing/submission sequence required',
  )
  const api = require('../AuthorityItemTransactions') as typeof import('../AuthorityItemTransactions'),
    candidate = api.readAuthorityItemFinalCandidate(value, transactions)
  check(
    candidate.draft === draft && candidate.registration.entities.length === w.projectileSubmissions.length,
    'actual sole projectile allocation batch required',
  )
  for (let i = 0; i < w.projectileSubmissions.length; i++) {
    const p = w.projectileSubmissions[i]!,
      read = release.projectileSubmissionReadings[i]!,
      cell = w.plan.cell(p.common.key)
    check(
      p.common.subject === read.id &&
        p.data === read.data &&
        cell.lane === 'projectile' &&
        cell.slot === read.slot &&
        cell.generation === read.generation &&
        cell.allocationSerial === read.allocationSerial,
      'completed projectile DATA/common allocation differs',
    )
    const actor = candidate.entityRegistry
    check(
      actor.get(p.common.subject) && candidate.registration.entities.includes(actor.get(p.common.subject)!),
      'submitted projectile is absent from actual registration',
    )
  }
  const cap = animationFreeze({}) as AuthorityOriginalProjectileRegistration
  _self._p_projectileRegistration = {
    bindingsPrepared: false,
    cap,
    draft,
    work: w,
    options: o,
    owned,
    pair,
    transactions,
    value,
    registration: candidate.registration,
    registry: candidate.entityRegistry,
  }
  return cap
}

export function _m_readProjectileRegistration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  transactions: import('../AuthorityItemTransactions').default,
  draft: ScriptTransactionDraft,
) {
  const g = _self._p_projectileRegistration
  check(
    g &&
      g.cap === cap &&
      g.transactions === transactions &&
      g.draft === draft &&
      _self._p_options === g.options &&
      _self._p_owned === g.owned &&
      _self._p_sourceAttack === g.pair &&
      _self._p_animationWork === g.work &&
      ['preparing', 'sealed', 'applied', 'undone', 'published'].includes(g.work.phase),
    'actual Native/common projectile registration required',
  )
  const o = _self._p_options!
  const reading = readManagerNativeRegistration(o.manager, g.registration, g.registry)
  check(reading.entityRegistry === g.registry, 'projectile registration Manager association changed')
  return animationFreeze({ registration: g.registration, registry: g.registry, value: g.value })
}

export function _m_assertProjectileAidRegistration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  aid: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalSourceRestorePhase = 'before',
): void {
  const g = _self._p_projectileRegistration,
    o = _self._p_options,
    owned = _self._p_owned
  check(
    g &&
      o &&
      owned &&
      g.cap === cap &&
      g.draft === draft &&
      g.work === _self._p_animationWork &&
      ['preparing', 'sealed', 'applied', 'undone', 'published'].includes(g.work.phase) &&
      _self._p_owned === g.owned &&
      _self._p_options === g.options &&
      _self._p_sourceAttack === g.pair &&
      owned.aid === aid,
    'actual Native/AID registration owners required',
  )
  const reading = readAuthorityOriginalSourceRestore(
    generation,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      scripts: o.scripts,
    },
    phase,
  )
  check(
    reading.mode === 'registration' &&
      reading.registration === g.registration &&
      reading.registry === g.registry &&
      reading.resourceEpoch === reading.beforeResourceEpoch,
    'actual same-epoch Native Source registration generation required',
  )
}

export function _m_assertProjectileModifierRegistration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  modifiers: AuthorityOriginalSpellHealModifiers,
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalSourceRestorePhase = 'before',
): void {
  const g = _self._p_projectileRegistration,
    o = _self._p_options,
    owned = _self._p_owned
  check(
    g &&
      o &&
      owned &&
      g.cap === cap &&
      g.draft === draft &&
      g.work === _self._p_animationWork &&
      ['preparing', 'sealed', 'applied', 'undone', 'published'].includes(g.work.phase) &&
      _self._p_owned === g.owned &&
      _self._p_options === g.options &&
      _self._p_sourceAttack === g.pair &&
      owned.modifiers === modifiers,
    'actual Native/modifier registration owners required',
  )
  const reading = readAuthorityOriginalSourceRestore(
    generation,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      scripts: o.scripts,
    },
    phase,
  )
  check(
    reading.mode === 'registration' &&
      reading.registration === g.registration &&
      reading.registry === g.registry &&
      reading.resourceEpoch === reading.beforeResourceEpoch,
    'actual same-epoch Native modifier registration required',
  )
}

export function _m_assertProjectileMotionRegistration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  motion: AuthorityOriginalPcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalSourceRestorePhase = 'before',
): void {
  const g = _self._p_projectileRegistration,
    o = _self._p_options
  check(
    g &&
      o &&
      g.cap === cap &&
      g.draft === draft &&
      g.work === _self._p_animationWork &&
      _self._p_pcMotion === motion &&
      _self._p_options === g.options &&
      _self._p_owned === g.owned &&
      _self._p_sourceAttack === g.pair,
    'actual Native/PC motion registration owners required',
  )
  const reading = readAuthorityOriginalSourceRestore(
    generation,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      target: o.target,
      resources: o.resources,
      scripts: o.scripts,
    },
    phase,
  )
  check(
    reading.mode === 'registration' &&
      reading.registration === g.registration &&
      reading.registry === g.registry &&
      reading.resourceEpoch === reading.beforeResourceEpoch,
    'actual same-epoch Native motion registration required',
  )
}

export function _m_assertProjectilePlanningRegistration(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): void {
  const g = _self._p_projectileRegistration,
    o = _self._p_options,
    pair = _self._p_sourceAttack
  check(
    g &&
      o &&
      pair &&
      g.cap === cap &&
      g.draft === draft &&
      g.work === _self._p_animationWork &&
      g.work.phase === 'preparing' &&
      _self._p_options === g.options &&
      _self._p_owned === g.owned &&
      pair === g.pair &&
      pair.native === native,
    'actual Native projectile planning registration required',
  )
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  _self.readProjectileRegistration(cap, g.transactions, draft)
  check(
    g.work.projectileSubmissions.some(p => p.capture.deref() === capture),
    'actual completed projectile planning capture required',
  )
}

export function _m_prepareProjectileBindings(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalProjectileRegistration,
  draft: ScriptTransactionDraft,
  references: PreparedRuntimeReferences,
  ground: PreparedSourceGroundOrder,
) {
  const g = _self._p_projectileRegistration,
    { options: o } = _self._p_scope()
  check(
    g && g.cap === cap && g.draft === draft && !g.bindingsPrepared,
    'actual unbound projectile registration required',
  )
  assertScriptFinalizingDraft(o.scripts.engine, draft)
  _self.readProjectileRegistration(cap, g.transactions, draft)
  const pair = _self._p_sourceAttack!
  const payload = prepareAuthorityOriginalAttackProjectileRegistrationPins(
    pair.payload,
    _self,
    cap,
    g.transactions,
    draft,
  )
  const before = _self._p_projectiles,
    after: CommittedProjectile[] = [...before],
    made: CommittedProjectile[] = []
  const retainedActors: {
    stamp: EntityPlanningAllocationStamp
    actor: AuthorityEntity
    verify: (cells: readonly OriginalAnimationCellView[]) => void
    before: { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> } | undefined
    lease: ReturnType<Manager['captureEntityAllocation']>
    after: { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> } | undefined
  }[] = []
  const retain = (
    goal: FidgetCell | DeathCell | DamageCell | NpcKnockdownCell | NpcAttackSubmission['pins'][number],
    verify: (cells: readonly OriginalAnimationCellView[]) => void,
  ) => {
    verify(g.work.plan.cells())
    const actor = goal.actor.deref()
    check(actor, 'actual retained animation registration actor required')
    npcAppend(retainedActors, {
      stamp: goal.stamp,
      actor,
      verify,
      before: animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [goal.stamp]) as
        | { stamp: EntityPlanningAllocationStamp; registry: ReadonlyMap<string, Entity> }
        | undefined,
      lease: animationApply(projectileAllocationLease, o.manager, [actor]) as ReturnType<
        Manager['captureEntityAllocation']
      >,
      after: undefined,
    })
  }
  for (const row of g.work.deathsAfter) retain(row, cells => _self._p_assertPcDeath(row, cells))
  if (g.work.npcDeathAfter?.goal) {
    const row = g.work.npcDeathAfter.goal
    retain(row, cells => _self._p_assertNpcDeath(row, cells))
  }
  if (g.work.npcKnockdownAfter) {
    const row = g.work.npcKnockdownAfter
    retain(row, cells => _self._p_assertNpcKnockdown(row, cells))
  }
  for (const row of g.work.pcActionsAfter)
    for (const pin of row.pins) retain(pin, cells => _self._p_assertPcAction(row, cells))
  for (const row of g.work.npcAttacksAfter)
    for (const pin of row.pins) retain(pin, cells => _self._p_assertNpcAttackCell(row, cells))
  for (let i = 0; i < g.work.fidgetsAfter.length; i++) {
    const f = g.work.fidgetsAfter[i]!
    retain(f, cells => _self._p_assertFidget(f, cells))
  }
  for (let i = 0; i < g.work.damageAfter.length; i++) {
    const d = g.work.damageAfter[i]!
    retain(d, cells => _self._p_assertDamageCell(d, cells))
  }
  try {
    const captures = new Set(g.work.projectileSubmissions.map(p => p.capture.deref()))
    for (const capture of captures) {
      check(capture, 'actual projectile planning capture expired')
      bindAuthorityOriginalAttackNativeProjectileGroundRewind(
        pair.native,
        _self,
        cap,
        capture,
        draft,
        ground,
        references,
      )
    }
    const rows = readAuthorityRuntimeReferenceCandidate(references.allocations, o.references, o.manager, g.registry)
    for (const p of g.work.projectileSubmissions) {
      const row = rows.find(r => r.actor?.sourcePath === p.common.subject)
      check(
        row?.actor &&
          row.row.active &&
          row.row.typeId === 4 &&
          row.row.handle.low === p.data.self.low &&
          row.row.handle.high === p.data.self.high,
        'actual candidate projectile Reference required',
      )
      const stamp = captureManagerSpatialAllocation(o.manager, row.actor as unknown as Entity),
        cell: CommittedProjectile = animationFreeze({
          owner: p.owner,
          initialState: createOriginalProjectileGoalRun(p.common.subject, p.data, p.clockNative, p.frameIntervalMs),
          common: p.common,
          actor: new WeakRef(row.actor),
          stamp,
          data: p.data,
          notifications: p.notifications,
          dueNative: p.dueNative,
        })
      npcAppend(made, cell)
      npcAppend(after, cell)
    }
  } catch (error) {
    for (const p of made) disposeManagerSpatialAllocation(o.manager, p.stamp)
    payload.discard()
    throw error
  }
  g.bindingsPrepared = true
  const installed = animationFreeze(after)
  let applied = false,
    published = false,
    closed = false
  const close = () => {
    check(!closed && _self._p_projectileRegistration === g, 'projectile bindings retired')
    _self.readProjectileRegistration(cap, g.transactions, draft)
  }
  const renew = () => {
    for (const f of retainedActors) {
      f.after = {
        registry: g.registry,
        stamp: captureManagerPlanningAllocationFromLease(
          o.manager,
          f.actor as unknown as Entity,
          g.registry,
          f.lease,
        ),
      }
    }
    for (const f of retainedActors)
      animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [f.stamp, f.after!])
  }
  const rewind = () => {
    for (const f of retainedActors) {
      if (f.before) animationApply(animationWeakSet, _self._p_actorPlanningRegistrations, [f.stamp, f.before])
      else animationApply(animationWeakDelete, _self._p_actorPlanningRegistrations, [f.stamp])
      if (f.after) disposeManagerPlanningAllocation(o.manager, f.after.stamp)
      f.after = undefined
    }
  }
  const verify = () => {
    check(_self._p_projectiles === (applied ? installed : before), 'projectile committed roster changed')
    if (applied) {
      for (const f of retainedActors) f.verify(g.work.receipt!.cells)
      for (const p of installed) _self._p_assertCommittedProjectile(p, g.work.receipt!.cells)
    }
  }
  return animationFreeze({
    preflightApply: () => {
      close()
      check(!applied, 'projectile binding apply replay')
      payload.preflightApply()
      verify()
    },
    apply: () => {
      close()
      check(
        !applied && g.work.phase === 'applied' && o.manager.entities === g.registry,
        'actual common/registered projectile prefix required',
      )
      try {
        payload.apply()
        renew()
        _self._p_projectiles = installed
        applied = true
        verify()
      } catch (error) {
        _self._p_projectiles = before
        applied = false
        rewind()
        payload.rollback()
        throw error
      }
    },
    preflightRollback: () => {
      close()
      if (applied) {
        verify()
        payload.preflightRollback()
      }
    },
    rollback: () => {
      close()
      if (!applied) return
      verify()
      _self._p_projectiles = before
      applied = false
      rewind()
      payload.rollback()
    },
    publish: () => {
      close()
      check(applied, 'projectile bindings not installed')
      verify()
      payload.publish()
      for (const f of retainedActors) disposeManagerPlanningAllocation(o.manager, f.before?.stamp ?? f.stamp)
      published = true
    },
    discard: () => {
      if (closed) return
      check(!applied || published, 'undo projectile bindings before discard')
      payload.discard()
      if (!published) for (const p of made) disposeManagerSpatialAllocation(o.manager, p.stamp)
      closed = true
    },
  })
}

export function _m__p_assertCommittedProjectile(_self: AuthorityOriginalSpellWorld, p: CommittedProjectile, cells: readonly OriginalAnimationCellView[]): AuthorityEntity {
  const { options: o } = _self._p_scope(),
    actor = p.actor.deref(),
    pair = _self._p_sourceAttack,
    common = p.common,
    cell = common ? cells.find(c => c.key === common.key) : undefined
  check(actor && pair, 'actual retained projectile allocation required')
  const w = _self._p_animationWork,
    freed = w?.projectileFreed.has(p) || !_self._p_projectileState(p).active
  if (freed) {
    check(!cell, 'retired projectile retains a live common cell')
    if (!w) {
      const owner = p.owner.deref()
      check(
        owner && readAuthorityCommittedProjectileCombat(owner, actor).destroyed,
        'retired projectile has no owned Destroyed body',
      )
    }
  } else
    check(
      common &&
        cell &&
        cell.lane === 'projectile' &&
        cell.subject === actor.sourcePath &&
        cell.slot === common.slot &&
        cell.generation === common.generation &&
        cell.allocationSerial === common.allocationSerial,
      'actual committed projectile/common allocation required',
    )
  assertManagerSpatialAllocation(o.manager, p.stamp, actor as unknown as Entity)
  check(
    animationApply(animationReferenceResolve, o.references, [p.data.self])?.entity === actor,
    'actual committed projectile Reference required',
  )
  const operands: (AuthorityEntity | null)[] = []
  for (let i = 0; i < 5; i++) {
    const low = p.data.knownWords[2 + i * 2],
      high = p.data.knownWords[3 + i * 2],
      notification = p.notifications[i]
    check(
      low !== undefined &&
        high !== undefined &&
        notification &&
        notification.currentHandle.low === low &&
        notification.currentHandle.high === high,
      'committed projectile notification differs from its initialized operand',
    )
    const entity =
      low === 0 && high === 0
        ? null
        : (animationApply(animationReferenceResolve, o.references, [animationFreeze({ low, high })])?.entity as
            | AuthorityEntity
            | undefined)
    check(entity !== undefined, 'committed projectile operand Reference expired')
    npcAppend(operands, entity)
  }
  const recipient = operands[1]
  if (recipient === o.target) animationApply(sourceAttackTargetInputMetadataRead, _self, [pair.inputs, recipient])
  check(
    recipient &&
      operands[0] === actor &&
      (recipient === o.player || recipient === pair.actor || recipient === o.target) &&
      operands[2] === null &&
      operands[3] === recipient &&
      operands[4] === pair.actor,
    'committed projectile firing/recipient roles differ',
  )
  if (operands[1] === pair.actor) {
    const owner = p.owner.deref()
    check(
      owner && (readAuthorityCommittedProjectileCombat(owner, actor).flags & 8) !== 0,
      'self-recipient projectile lost its critical-miss provenance',
    )
  }
  return recipient
}

export function _m_sourceProjectileStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  const pair = _self._p_sourceAttack
  check(pair && pair.native === native, 'actual paired projectile observer required')
  const w = _self._p_animationWork
  check(
    !w || w.phase === 'applied' || w.phase === 'published',
    'projectile observer requires an installed common world',
  )
  const cells = w ? w.receipt!.cells : readOriginalAnimationSchedulerCells(_self._p_animation!)
  const active = _self._p_projectiles.filter(p => _self._p_projectileState(p).active)
  return animationFreeze(
    active.map(p => {
      _self._p_activeProjectile(p)
      _self._p_assertCommittedProjectile(p, cells)
      return animationFreeze({
        id: p.common.subject,
        slot: p.common.slot,
        generation: p.common.generation,
        allocationSerial: p.common.allocationSerial,
        handle: p.data.self,
        dueNative: _self._p_projectileState(p).dueNative,
        currentState: _self._p_projectileState(p).currentState,
        flags: _self._p_projectileState(p).flags,
        activeGoalContribution: _self._p_projectileState(p).rootPresent ? 1 : 0,
        worldProjectileActiveGoals: active.filter(p => _self._p_projectileState(p).rootPresent).length,
      })
    }),
  )
}

export function _m__p_nativeWitnessServices(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft, ports: OriginalNpcWitnessScope) {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    social = o.social
  const selected = () => {
    check(
      pair &&
        _self._p_sourceAttack === pair &&
        _self._p_animationWork === w &&
        w.phase === 'preparing' &&
        w.draft.deref() === draft,
      'actual native witness invocation required',
    )
    animationApply(animationAssertDraft, o.scripts.engine, [draft])
    ports.validate()
  }
  selected()
  check(pair && ports.read.actor() === pair.actor, 'actual paired Source witness Input required')
  animationApply(attackNativeOwners, _self, [pair.native])
  const {
      source: actor,
      target,
      witnessRows,
    } = { source: ports.source, target: ports.target, witnessRows: ports.rows },
    {
      entity,
      field,
      location: combatLocation,
      resources,
      links,
      npcFlags,
      critterFlags2,
      withSocialChange,
      unavailable,
      trace,
    } = ports
  check(
    [pair.actor, o.player, o.target].includes(actor) && [pair.actor, o.player, o.target].includes(target),
    'actual witness combatant identities required',
  )
  const witnessPins = new Map<string, { pin: NpcRegistrationCapturePin; open: boolean }>(),
    witnessField = (id: string | null, key: number): number => {
      const who = entity(id)
      if (who === actor || who === target) return field(id, key)
      const member = witnessRows.get(who.sourcePath)
      check(
        member &&
          member.actor === who &&
          member.row.active &&
          member.row.originKind === 'initial-source' &&
          member.row.type === 'Npc',
        'actual enumerated initial Source NPC witness required',
      )
      const reaction = w.npcReactionAfter.actors.find(row => row.id === who.sourcePath)
      if (key === 0xda && reaction) return reaction.critterFlags | 0
      let held = witnessPins.get(who.sourcePath)
      if (!held) {
        const pin = _self._p_npcCapturePin(who),
          row = { pin, open: true }
        held = row
        const close = () => {
          if (row.open) {
            row.open = false
            disposeManagerPlanningAllocation(o.manager, pin.allocation)
            disposeAuthorityRawPlanningData(pin.raw)
          }
        }
        try {
          draft.enlist({
            preflightApply: () => {
              check(
                row.open && _self._p_sourceAttack === pair && _self._p_animationWork === w && w.phase === 'sealed',
                'NPC witness read invocation expired',
              )
              assertManagerPlanningAllocation(o.manager, pin.allocation, who as unknown as Entity, o.manager.entities)
              const current = animationApply(impactReferenceRow, o.references, [member.row.handle]) as ReturnType<
                AuthorityRuntimeReferences['allocationRow']
              >
              check(
                current && current.actor === who && current.row.active && current.row.key === member.row.key,
                'NPC witness Reference changed',
              )
              assertAuthorityRawPlanningData(pin.raw)
            },
            apply() {},
            rollback: close,
            publish: close,
            discard: close,
          })
          witnessPins.set(who.sourcePath, row)
        } catch (error) {
          close()
          throw error
        }
      }
      check(held.open, 'NPC witness read expired')
      assertManagerPlanningAllocation(o.manager, held.pin.allocation, who as unknown as Entity, o.manager.entities)
      const value = readOriginalNpcWitnessField(held.pin.raw, who, key)
      assertAuthorityRawPlanningData(held.pin.raw)
      check(trace.witnessFields.length < 256, 'bounded NPC witness diagnostics required')
      trace.witnessFields.push({ id: who.sourcePath, field: key, value })
      return value
    },
    witnessResources = new Map<
      string,
      {
        proof: ReturnType<typeof captureAuthorityResourcePlanningLife>['proof']
        life: ReturnType<typeof captureAuthorityResourcePlanningLife>['rows'][number]
        open: boolean
      }
    >(),
    witnessTerms = (who: AuthorityEntity) => {
      selected()
      let held = witnessResources.get(who.sourcePath)
      if (!held) {
        const capture = captureAuthorityResourcePlanningLife(o.resources, draft, [who]),
          row = { proof: capture.proof, life: capture.rows[0]!, open: true }
        held = row
        const close = () => {
          if (row.open) {
            row.open = false
            discardAuthorityResourcePlanningLife(row.proof, o.resources)
          }
        }
        try {
          check(capture.rows[0]?.status === 'source-readonly', 'actual unbound Source witness Resource read required')
          draft.enlist({
            preflightApply: () => {
              check(
                row.open && _self._p_sourceAttack === pair && _self._p_animationWork === w && w.phase === 'sealed',
                'witness Resource invocation expired',
              )
              assertAuthorityResourcePlanningLife(row.proof, o.resources, draft)
            },
            apply() {},
            rollback: close,
            publish: close,
            discard: close,
          })
          witnessResources.set(who.sourcePath, row)
        } catch (error) {
          close()
          throw error
        }
      }
      check(held.open, 'witness Resource read expired')
      return readAuthorityResourcePlanningSourcePerception(o.resources, held.proof, draft, who)
    },
    witnessPerception = (
      from: string | null,
      to: string | null,
      kind: 'sight' | 'hearing',
      volume: 0 | 1 | 2,
    ): number => {
      const observer = entity(from),
        subject = entity(to)
      check(
        witnessRows.get(observer.sourcePath)?.actor === observer && (subject === actor || subject === target),
        'actual release witness perception pair required',
      )
      check(trace.perception.length < 128, 'bounded witness perception diagnostics required')
      const observed: (typeof trace.perception)[number] = {
        kind,
        observer: observer.sourcePath,
        subject: subject.sourcePath,
      }
      trace.perception.push(observed)
      const location = (who: AuthorityEntity) => {
          if (who === actor || who === target) return combatLocation(who)
          witnessField(who.sourcePath, 0x14f)
          const pin = witnessPins.get(who.sourcePath)!.pin,
            at = readOriginalNpcWitnessLocation(pin.raw, who)
          assertAuthorityRawPlanningData(pin.raw)
          return at
        },
        aid = (who: AuthorityEntity) => {
          if (who === actor || who === target) return field(who.sourcePath, 1) >>> 0
          witnessField(who.sourcePath, 0x14f)
          check(
            !_self._p_npcRow(who) && !_self._p_actorRotationEnrollments.has(who.sourcePath),
            'witness pose requires its independent Native owner',
          )
          const owned = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
              AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
            >,
            activity = captureAuthorityAiActivity(owned.ai, who)
          check(
            readAuthorityAiActivity(activity, owned.ai).managed === false,
            'component witness pose acquired an AI writer',
          )
          const pin = witnessPins.get(who.sourcePath)!.pin,
            result = readOriginalNpcWitnessAid(pin.raw, who)
          assertAuthorityRawPlanningData(pin.raw)
          draft.enlist({
            preflightApply: () => {
              check(readAuthorityAiActivity(activity, owned.ai).managed === false, 'witness AI pose writer changed')
            },
            apply() {},
            rollback() {},
          })
          return result
        },
        terms = (id: string | null) => {
          const who = entity(id)
          check(who === observer, 'actual witness stat actor required')
          const t = witnessTerms(who)
          observed.fatiguePoints = t.fatiguePoints
          observed.maxFatigue = t.maxFatigue
          observed.perception = t.perception
          return t
        },
        ray = (a: string | null, b: string | null, mode: 'sight' | 'hearing') => {
          check(entity(a) === observer && entity(b) === subject, 'actual witness ray pair required')
          selected()
          const owned = animationApply(attackNativeOwners, _self, [pair!.native]) as ReturnType<
              AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
            >,
            server = npcCaptureLive(pair!.server)
          check(
            server && owned.admission instanceof AuthorityEditorSpellAdmissionWorld,
            'actual witness geometry/terrain services required',
          )
          const terrain = pair!.readTerrain(server, _self, pair!.actor)
          assertEditor(owned.admission, owned.manager, owned.map, owned.player, owned.scripts, owned.resources)
          const result = attackPerceptionTrace(
            owned.admission,
            { parent: observer, target: subject, kind: mode, terrain },
            draft,
          )
          selected()
          observed.rayCost = result.cost
          observed.rayBlocked = result.blocker !== null
          return result
        },
        host: OriginalCritterPerceptionHost = {
          guard: body => draft.guard(body),
          critterFlags: id => witnessField(id, 0xda),
          spellFlags: id => witnessField(id, 0x14),
          objectFlags: id => field(id, 0x13),
          unconscious: id =>
            originalCritterIsUnconscious(entity(id), {
              guard: body => draft.guard(body),
              objectType: a => witnessField(a.sourcePath, 0x14f),
              critterFlags: a => witnessField(a.sourcePath, 0xda),
              currentFatigue: a => terms(a.sourcePath).fatiguePoints,
            }),
          minimumPerception: id => (terms(id).perception > 19 ? 1 : 0),
          perception: id => terms(id).perception,
          facesTarget: (a, b) => {
            check(entity(a) === observer && entity(b) === subject, 'actual witness facing pair required')
            const direction = originalSpellRotationBetween(location(observer), location(subject)),
              rotation = (aid(observer) >>> 11) & 7
            observed.direction = direction
            observed.rotation = rotation
            return originalCritterFacesDirection(direction, rotation)
          },
          prowling: id => {
            const type = witnessField(id, 0x14f)
            return (type === 15 || type === 16) && (witnessField(id, 0xda) & 1) !== 0
          },
          prowlingChance: unavailable('4C62E0 witness Prowling chance'),
          prowlingModifier: unavailable('4C8430 witness Prowling modifier'),
          distance: (a, b) => {
            const x = location(entity(a)),
              y = location(entity(b))
            return BigInt(Math.max(Math.abs(x.low - y.low), Math.abs(x.high - y.high)))
          },
          sightRay: (a, b) => {
            const result = ray(a, b, 'sight')
            return { cost: result.cost, blocked: result.blocker !== null }
          },
          soundPathCost: (a, b) => ray(a, b, 'hearing').cost,
          hearingAdjustment: index => {
            check(index === volume, 'actual witness loudness required')
            return ORIGINAL_IMPACT_ALERT_RADII[index as 0 | 1 | 2] - ORIGINAL_IMPACT_ALERT_RADII[0]
          },
        }
      return (observed.result =
        kind === 'sight'
          ? originalCritterSightDistance(from, to, host)
          : originalCritterHearingDistance(from, to, volume, host))
    },
    witnessLife = (who: AuthorityEntity) => {
      if (who === actor || who === target) {
        const r = resources(who)
        return { hitPoints: r.hitPoints, maxHitPoints: r.maxHitPoints }
      }
      witnessTerms(who)
      const held = witnessResources.get(who.sourcePath)!,
        row = held.life
      check(held.open && row.status === 'source-readonly', 'actual Source witness life reservation required')
      assertAuthorityResourcePlanningLife(held.proof, o.resources, draft)
      return { hitPoints: row.hitPoints, maxHitPoints: row.maxHitPoints }
    },
    witnessNativeField = (id: string | null, key: number): number => {
      const who = entity(id)
      if (key === 0x118) return npcFlags(id)
      // Both combatants use their actual Input projections, including
      // the Native actor's current DA/DB/AID, never Source seed words.
      if (who === actor || who === target) return field(id, key)
      if (key === 0xdb) return critterFlags2(id)
      if (key !== 0x13 && key !== 0x16 && key !== 0x11a) return witnessField(id, key)
      witnessField(id, 0x14f)
      const pin = witnessPins.get(who.sourcePath)!.pin,
        part = readAuthorityRawPlanningField(pin.raw, who, key === 0x11a ? 'npc' : 'base'),
        value =
          key === 0x13
            ? readAuthorityRawPlanningFlags(
                pin.raw,
                readAuthorityRawPlanningField(pin.raw, part, 'flags'),
                normalBaseFlagNames,
              )
            : readAuthorityRawPlanningField(pin.raw, part, key === 0x16 ? 'nameIndex' : 'aiData')
      check(typeof value === 'number' && Number.isInteger(value), 'actual witness integer component required')
      assertAuthorityRawPlanningData(pin.raw)
      return value
    },
    witnessSeed = (who: AuthorityEntity) => {
      const source = originalSocialActor(o.catalog, who.sourcePath)
      check(
        source.role === 'source' && source.type === 'Npc' && source.prototype === who.base.prototype,
        'actual witness reaction Source seed required',
      )
      return animationFreeze({
        id: who.sourcePath,
        critterFlags: originalSocialInt(source, 'CRITTER_FLAGS') >>> 0,
        combatFocusId: originalSocialReference(source, 'NPC_COMBAT_FOCUS'),
        fleeingFromId: originalSocialReference(source, 'CRITTER_FLEEING_FROM'),
      })
    },
    changeWitnessMode = (
      who: AuthorityEntity,
      from: AuthorityEntity,
      requestedMode: 1 | 2 | 3,
      observed: OriginalNpcWitnessTrace['threats'][number],
      role: 'witness' | 'recipient',
    ) => {
      selected()
      check(!_self._p_npcWitnessMode, 'native witness mode change is nonreentrant')
      const ensure = () => {
        w.npcReactionAfter = ensureOriginalNpcReactionActor(w.npcReactionAfter, witnessSeed(who))
        return readOriginalNpcReactionActor(w.npcReactionAfter, who.sourcePath)
      }
      const mode = {
        work: w,
        draft,
        actor: who,
        source: from,
        validate: () => {
          selected()
          if (role === 'recipient') {
            check(who === target && from === actor && who === pair!.actor, 'actual Native release recipient required')
            return
          }
          const pin = witnessPins.get(who.sourcePath)?.pin
          check(pin, 'actual witness DATA pin required')
          assertManagerPlanningAllocation(o.manager, pin.allocation, who as unknown as Entity, o.manager.entities)
          assertAuthorityRawPlanningData(pin.raw)
        },
        slot: null as 13 | 14 | null,
        flag: null as { before: number; after: number } | null,
        nativeStatus: null as { before: number; after: number } | null,
      }
      _self._p_npcWitnessMode = mode
      const live = () => {
          selected()
          check(
            _self._p_npcWitnessMode === mode && _self._p_npcReactions === w.npcReactionBefore,
            'witness mode invocation expired',
          )
        },
        withFlagChange = withSocialChange,
        host: OriginalNpcCombatModeHost = {
          guard: body => draft.guard(body),
          multiplayerFlags: () => _self._p_attackRangedEnvironment.multiplayerFlags,
          intField: witnessNativeField,
          setIntField: (member, key, value) => {
            live()
            check(entity(member) === who, 'actual witness mode word actor required')
            if (key === 0xda) {
              const before = witnessNativeField(member, 0xda) >>> 0
              check(
                ((before ^ value) & ~0x4010) === 0 && (value & 0x4010) !== 0x4010,
                'actual witness flee/surrender bits required',
              )
              if (before !== value) {
                if (who === pair!.actor) {
                  mode.nativeStatus = { before, after: value >>> 0 }
                  try {
                    ;(
                      require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
                    ).stageAuthorityOriginalNpcRecipientStatus(pair!.native, _self, draft)
                    const after = peekAuthorityOriginalAttackNativeActorState(pair!.native, _self, who, draft)
                    check(after.critterFlags === value >>> 0, 'Native recipient DA write was not observed')
                    trace.nativeStatusChanges.push({ before, after: after.critterFlags, revision: after.revision })
                  } finally {
                    mode.nativeStatus = null
                  }
                } else {
                  ensure()
                  w.npcReactionAfter = updateOriginalNpcReactionActor(w.npcReactionAfter, who.sourcePath, {
                    critterFlags: value,
                  })
                }
              }
            } else {
              const before = npcFlags(member)
              mode.flag = { before, after: value >>> 0 }
              observed.flags.push({ before, after: value >>> 0 })
              try {
                withFlagChange(() => stageOriginalSocialNpcWitnessFlags(social, _self, who, draft))
              } finally {
                mode.flag = null
              }
            }
            live()
          },
          setObjectField: (member, key, value) => {
            live()
            check(entity(member) === who && value === from.sourcePath, 'actual witness focus write required')
            ensure()
            w.npcReactionAfter = updateOriginalNpcReactionActor(
              w.npcReactionAfter,
              who.sourcePath,
              key === 0xe6 ? { fleeingFromId: value } : { combatFocusId: value },
            )
            observed.focus = value
            live()
          },
          leader: member => links(member).leaderId,
          leaderHasTrait: unavailable('4B0EE0 witness leader trait'),
          combatAiEnabled: () => {
            live()
            check(o.realtime === true, 'actual realtime witness combat AI required')
            return true
          },
          speechCallbackEnabled: () => false,
          canAct: unavailable('witness surrender capability'),
          surrenderSpeech: unavailable('witness surrender speech'),
          stopCombat: unavailable('witness combat stop'),
          combatScript: (member, source, event) => {
            live()
            check(
              entity(member) === who && entity(source) === from && mode.slot === null,
              'actual witness combat hook required',
            )
            mode.slot = event
            observed.scripts.push(event)
            try {
              invokeAuthorityNpcCombatEvent(o.scripts, _self, draft)
            } finally {
              mode.slot = null
            }
            live()
          },
          actorSound: unavailable('witness combat sound'),
          reaction: unavailable('witness PC reaction'),
          hostilityThreshold: unavailable('witness PC hostility threshold'),
          adjustReaction: unavailable('witness PC reaction writer'),
        }
      try {
        changeOriginalNpcCombatMode(host, who.sourcePath, requestedMode, from.sourcePath, false)
      } finally {
        _self._p_npcWitnessMode = null
      }
    },
    sourceThreat = (id: string | null, incoming: string | null, role: 'witness' | 'recipient' = 'witness') => {
      const who = entity(id),
        from = entity(incoming)
      check(
        !_self._p_npcWitnessMode &&
          (role === 'recipient'
            ? who === target && from === actor
            : witnessRows.get(who.sourcePath)?.actor === who &&
              who !== actor &&
              who !== target &&
              (from === actor || from === target)),
        'actual nonreentrant Source threat pair required',
      )
      check(trace.threats.length < 128, 'bounded witness threat diagnostics required')
      const observed: (typeof trace.threats)[number] = {
        actor: who.sourcePath,
        source: from.sourcePath,
        health: [],
        groups: [],
        flags: [],
        scripts: [],
      }
      trace.threats.push(observed)
      const health = (member: string | null) => {
          const actual = entity(member),
            r = witnessLife(actual),
            rating = originalNpcHpPercentage(r.hitPoints, r.maxHitPoints)
          observed.health.push({ id: actual.sourcePath, current: r.hitPoints, maximum: r.maxHitPoints, rating })
          return rating
        },
        group = (member: string | null) => {
          const result = readOriginalNpcGroupStrength(
            {
              guard: body => draft.guard(body),
              objectType: a => witnessNativeField(a, 0x14f),
              leader: a => links(a).leaderId,
              effectiveLevel: a => {
                const actual = entity(a)
                return actual === actor || actual === target
                  ? readAuthorityResourceSourceNpcLevel(o.resources, actual, draft)
                  : witnessTerms(actual).level
              },
              leaderGroup: unavailable('4AE0A0 witness ordered party statistics'),
            },
            member,
          )
          observed.groups.push({ id: entity(member).sourcePath, ...result })
          return result
        },
        current = () => w.npcReactionAfter.actors.find(row => row.id === who.sourcePath) ?? witnessSeed(who),
        native: OriginalNpcThreatReactionHost = {
          guard: body => draft.guard(body),
          isDead: a => originalCritterIsDead(witnessLife(entity(a)).hitPoints),
          currentState: a => {
            check(entity(a) === who, 'actual witness state actor required')
            const state = readOriginalNpcThreatState(
              {
                guard: body => draft.guard(body),
                intField: witnessNativeField,
                objectField: (_id, key) => {
                  const value = key === 0xe6 ? current().fleeingFromId : current().combatFocusId
                  if (value !== null) entity(value)
                  return value
                },
              },
              a,
            )
            observed.state = state
            return state
          },
          preferredTarget: unavailable('4AB0B0 witness existing-focus selection'),
          focusOutOfRange: unavailable('4AB030 witness pursuit'),
          canAct: unavailable('45D790 witness surrender capability'),
          speakSurrenderResponse: unavailable('413EA0 witness surrender speech'),
          requestSurrenderResponse: unavailable('434980 witness surrender goal'),
          selectThreatResponse: (a, b) => {
            check(entity(a) === who && entity(b) === from, 'actual witness threat-mode pair required')
            const flee = shouldOriginalNpcFlee(
              {
                guard: body => draft.guard(body),
                critterFlags: member => witnessNativeField(member, 0xda),
                spellFlags: member => witnessNativeField(member, 0x14),
                packet: member => {
                  const index = witnessNativeField(member, 0x11a),
                    row = o.catalog.aiPackets.rows.find(row => row.id === index)
                  check(row && row.values.length === 17, 'actual witness AI packet required')
                  return {
                    ownHealthThreshold: row.values[0]!,
                    groupStrengthDifference: row.values[1]!,
                    groupLevelDifference: row.values[2]!,
                    targetHealthThreshold: row.values[3]!,
                  }
                },
                healthRating: health,
                groupStrength: group,
              },
              a,
              b,
            )
            observed.selectedMode = flee ? 2 : 1
            changeWitnessMode(who, from, flee ? 2 : 1, observed, role)
          },
          addTurnBasedActor: member => {
            check(
              entity(member) === who && o.realtime === true && !_self._p_attackActionAccounting.active,
              'actual realtime witness turn gate required',
            )
          },
        }
      reactOriginalNpcToThreat(native, id, incoming)
      observed.complete = true
    },
    protection = (witness: string | null, subject: string | null): number => {
      const result = originalNpcProtection(
        {
          guard: body => draft.guard(body),
          intField: witnessField,
          leader: id => links(id).leaderId,
          pcLeader: id => links(id).pcLeaderId,
          reputationFaction: (id, _faction) => {
            selected()
            check(entity(id) === o.player, 'actual controlled-PC reputation reader required')
            links(id)
            assertOriginalSocialCatalog(o.catalog)
            const source = originalSocialActor(o.catalog, o.player.sourcePath)
            check(
              originalSocialArray(source, 'PC_REPUTATION_IDX') === null &&
                originalSocialArray(source, 'PC_REPUTATION_TS_IDX', 8) === null,
              'populated PC faction reputations require their lookup owner',
            )
            return 0
          },
        },
        witness,
        subject,
      )
      check(
        witness !== null && subject !== null && trace.protection.length < 128,
        'actual bounded witness protection operands required',
      )
      trace.protection.push({ witness, subject, result })
      return result
    }
  const currentState = (id: string | null) => {
      selected()
      entity(id)
      return readOriginalNpcThreatMode({ guard: body => draft.guard(body), intField: witnessNativeField }, id)
    },
    notifyFromObject = (id: string | null, mode: 2, source: string | null, quiet: 0) => {
      selected()
      const who = entity(id),
        from = entity(source)
      check(
        mode === 2 &&
          quiet === 0 &&
          witnessRows.get(who.sourcePath)?.actor === who &&
          who !== actor &&
          who !== target &&
          (from === actor || from === target),
        'actual neutral witness alarm pair required',
      )
      check(trace.threats.length < 128, 'bounded neutral witness diagnostics required')
      const observed: OriginalNpcWitnessTrace['threats'][number] = {
        actor: who.sourcePath,
        source: from.sourcePath,
        selectedMode: mode,
        health: [],
        groups: [],
        flags: [],
        scripts: [],
      }
      trace.threats.push(observed)
      changeWitnessMode(who, from, mode, observed, 'witness')
      observed.complete = true
    }
  return {
    field: witnessField,
    perception: witnessPerception,
    threat: sourceThreat,
    protection,
    currentState,
    notifyFromObject,
  }
}

export function _m__p_projectileContext(_self: AuthorityOriginalSpellWorld, 
  w: AnimationWork,
  p: CommittedProjectile,
  draft: ScriptTransactionDraft,
  c?: OriginalProjectileGoalContext,
) {
  _self._p_activeProjectile(p)
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    actor = p.actor.deref(),
    owner = p.owner.deref()
  check(
    pair &&
      actor &&
      owner &&
      _self._p_animationWork === w &&
      w.draft.deref() === draft &&
      w.phase === 'preparing' &&
      _self._p_projectiles.includes(p),
    'actual committed projectile/common draft required',
  )
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const recipient = _self._p_assertCommittedProjectile(p, w.plan.cells())
  const services = animationApply(attackNativeOwners, _self, [pair.native]) as ReturnType<
      AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
    >,
    ground = animationApply(attackPresentationGroundRead, services.ground, [p.data.self]),
    art = readAuthorityCommittedProjectileArt(owner, actor)
  check(
    actor.map === o.map &&
      ground.pose.mapId === o.map.id &&
      ground.facts.type === 4 &&
      ground.facts.currentArtId === art.aid,
    'actual projectile Source/ART/Ground owners required',
  )
  if (c)
    check(
      c.state.actorId === p.common.subject &&
        c.state.data.goalType === 36 &&
        c.state.data.self.low === p.data.self.low &&
        c.state.data.self.high === p.data.self.high,
      'actual projectile callback DATA required',
    )
  return { options: o, pair, actor, owner, services, ground, art, recipient }
}
