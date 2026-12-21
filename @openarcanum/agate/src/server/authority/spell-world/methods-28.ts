import {
  type AuthoritySourceDefenderReadScope,
} from '../AuthoritySourceDefenderInputs'
import {
  type OriginalSourcePcTurnCheckpoint,
} from '../OriginalSourcePcTurnCheckpoint'
import type {
  OriginalDirection,
} from '../../../shared/ai/OriginalLocomotion'
import type AuthorityOriginalFollowerAi from '../AuthorityOriginalFollowerAi'
import type {
  OriginalNpcRotationArtContent,
} from '../OriginalNpcRotationArtContent'
import type CharacterProgression from '../CharacterProgression'
import {
  hasOriginalPcDaggerAttackArt,
} from '../OriginalPcMotionContent'
import {
  type PcCorpseOperation,
} from '../AuthorityOriginalPcCorpse'
import type AuthorityOriginalPcCorpse from '../AuthorityOriginalPcCorpse'
import {
  type NpcCorpseOperation,
} from '../AuthorityOriginalNpcCorpse'
import {
  type NpcDestructionOperation,
  type NpcDestructionActor,
} from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcCorpse from '../AuthorityOriginalNpcCorpse'
import {
  type OriginalPcDeathCheckpoint,
} from '../OriginalPcDeathCheckpoint'
import {
  type default as OriginalCalendar,
} from '../OriginalCalendar'
import AuthorityBloodBirths, {
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import {
  type OriginalBloodGoalState,
} from '../OriginalBloodGoalRun'
import type {
  OriginalRetreatPathRequest,
} from '../OriginalRetreatPath'
import {
  type OriginalProjectileGoalState,
  type OriginalProjectileGoalContext,
} from '../OriginalProjectileGoalRun'
import {
  runSynchronousFrame,
} from '../CooperativeFrame'
import {
  type OriginalDamageAnimationContext,
} from '../OriginalDamageAnimationGoal'
import {
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import {
  maintainOriginalNpcDefenderEquipment,
  type OriginalNpcDefenderEquipmentObservation,
} from '../OriginalNpcDefenderEquipment'
import {
  readOriginalSocialNativeEquipmentFlags,
} from '../OriginalConversationState'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import {
  type OriginalBloodGoalCheckpoint,
} from '../OriginalNativeCombatCheckpoint'
import {
  createOriginalNpcReactionState,
  type OriginalNpcReactionState,
} from '../OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
  readOriginalNpcExperienceActor,
  type OriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  type AuthorityNativeNpcDamageApplication,
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import type AuthorityScripts from '../AuthorityScripts'
import {
  type OriginalStunGoalContext,
} from '../OriginalStunGoalRun'
import {
  readOriginalSocialNpcImpactFlags,
} from '../OriginalConversationState'
import {
  createOriginalNpcImpactMemory,
  type OriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import {
  reserveAuthorityProjectilePresentation,
  type AuthorityPendingProjectilePresentation,
} from '../AuthorityObjectLights'
import {
  type OriginalFidgetGoalContext,
} from '../OriginalFidgetGoalRun'
import {
  ORIGINAL_PROJECTILE_SERVER_NUMERICS,
} from '../../combat/OriginalProjectileTrajectory'
import {
  type OriginalDamageAnimFxRequest,
} from '../../combat/OriginalDamageEffects'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityOriginalActorPoseOperations,
} from '../AuthorityOriginalActorAnimation'
import {
  createOriginalSourceCombatState,
  type OriginalSourceCombatState,
  type OriginalSourceCombatWrite,
} from '../OriginalSourceActorWords'
import {
  type OriginalSourcePcCombatCheckpoint,
  type OriginalSourcePcFidgetCheckpoint,
} from '../OriginalSourcePcCombatCheckpoint'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from '../AuthorityOriginalNpcPlanningImage'
import type {
  OriginalGreedyPathRequest,
} from '../OriginalGreedyPath'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalNativeMeleeOperation,
} from '../AuthorityOriginalAttackNative'
import {
  type AuthorityPcFatigueOperation,
} from '../AuthoritySourcePcScriptDamage'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackPayload, {
  cancelAuthorityOriginalAttackPayload,
  readAuthorityOriginalAttackPayloadStatus,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackSchedulerWork,
} from '../AuthorityOriginalAttackPayload'
import {
  type default as AuthorityNativeRunningFatigue,
} from '../AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeRunningFatigueClaim,
  readAuthorityOriginalAttackNativeActivePlanning,
  readAuthorityOriginalAttackNativeBindings,
} from '../AuthorityOriginalAttackNative'
import {
  createOriginalPickupCounter,
  readOriginalPickupCounter,
  disposeOriginalPickupCounter,
} from '../OriginalPickupCounter'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import AuthorityOriginalNpcAgenda from '../AuthorityOriginalNpcAgenda'
import {
  type AuthorityOriginalNpcEquipmentOwnershipRestore,
} from '../AuthorityOriginalNpcEquipment'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
} from '../AuthorityOriginalNpcScriptMovement'
import {
  type OriginalSocialNpcEquipmentRestore,
} from '../OriginalConversationState'
import type {
  Transaction,
} from '../AuthorityTypes'
import AuthorityOriginalActorAnimation, {
  type PreparedAuthorityOriginalActorAnimation,
  cancelAuthorityOriginalActorAnimations,
  snapshotAuthorityOriginalActorAnimationShared,
  type AuthorityOriginalActorSourcePresentation,
} from '../AuthorityOriginalActorAnimation'
import {
  peekAuthorityOriginalCommittedPcGroundAid,
} from '../AuthorityOriginalCurrentAid'
import {
  assertAuthorityOriginalEditorBindings as assertEditor,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  type OriginalNpcMotionContent,
} from '../OriginalNpcMotionContent'
import {
  type OriginalNativeNpcArtContent,
} from '../OriginalActorArtContent'
import {
  readOriginalNpcHitArtClip,
  type OriginalNpcCombatArtContent,
} from '../OriginalNpcCombatArtContent'
import type {
  OriginalNpcEquipmentContent,
} from '../OriginalNpcEquipmentContent'
import {
  type OriginalRunNativePoint,
} from '../OriginalQueuedRun'
import type Entity from '../../../shared/entity/Entity'
import type {
  OwnershipTerrainFlags,
} from '../InventoryOwnership'
import type {
  ScriptTransactionDraft,
  ScriptCorpseDecayEvent,
  ScriptCombatFocusEvent,
} from '../../../shared/scripting/ScriptApi'
import {
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import AuthorityOriginalNpcPlanningBudget from '../AuthorityOriginalNpcPlanningBudget'
import OriginalAnimationScheduler, {
  readOriginalAnimationSchedulerClock,
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  snapshotOriginalAnimationScheduler,
  checkpointOriginalAnimationScheduler,
  type OriginalAnimationSchedulerView,
  type OriginalAnimationSchedulerCheckpoint,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
  type OriginalAnimationLane,
} from '../OriginalAnimationScheduler'
import type {
  OriginalNotificationReference,
} from '../OriginalNotificationReferences'
import {
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  type OriginalNativeMoveLocation,
} from '../OriginalNativeMoveRequest'
import DoorInteractions from '../DoorInteractions'
import {
  type OriginalPortalArtContent,
} from '../OriginalPortalArtContent'
import {
  type OriginalAttackGoalFrame,
  type OriginalAttackGoalState,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type {
  StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type {
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import AuthorityResources from '../AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences, {
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
} from '../AuthorityRuntimeReferences'
import type {
  AuthorityReferenceUniverse,
} from '../AuthorityReferenceUniverse'
import {
  assertAuthorityRuntimeReferenceCapturedUniverseJoined,
  assertAuthorityRuntimeReferenceCapturesCommitJoined,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalCurrentAidPresentation,
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers, {
  readAuthorityOriginalSourcePcFateState,
} from '../AuthorityOriginalSpellHealModifiers'
import type Flags from '../../../shared/Flags'
import {
  type OriginalDeathGoalContext,
} from '../OriginalDeathGoalRun'
import {
  type OriginalRouteTerrainCatalog,
} from '../OriginalItemBirthTerrain'
import type {
  OriginalFateChoice,
} from '../../combat/OriginalFate'
import AuthorityOriginalItemSpellBackend from '../AuthorityOriginalItemSpellBackend'
import AuthorityEyeCandyPool, {
  type AuthorityEyeCandyPublicationContext,
} from '../AuthorityEyeCandyPool'
import AuthorityOriginalSourceRestoreGeneration, {
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
} from '../AuthorityOriginalSpellCasting'
import type {
  OriginalOverlayPresentationState,
} from '../../../shared/render/OriginalOverlayPresentation'
import type {
  captureContentIdentity,
} from '../ContentIdentity'
import AuthorityOriginalPcMotionInputs from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion, {
  type OriginalNpcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalNpcMotion,
  snapshotAuthorityOriginalNpcQueuedMotion,
  type OriginalNpcMotionQueuedCheckpoint,
} from '../AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  type AuthorityOriginalNpcMotionItemFlagsContext,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  type OriginalPcMotionContent,
  type OriginalPcMotionContentReader,
} from '../OriginalPcMotionContent'
import type {
  AuthorityOriginalInventorySpeedGrant,
} from '../AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunSharedExternal,
  stepAuthorityOriginalNpcRunSharedExternal,
  type AuthorityOriginalNpcPickupTarget,
} from '../AuthorityOriginalNpcRunQueue'
import {
  snapshotAuthorityOriginalNpcRunShared,
  type OriginalNpcRunSharedSnapshot,
} from '../AuthorityOriginalNpcRunQueue'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import {
  type PreparedAuthorityOriginalNpcRouteRegistration,
} from '../AuthorityOriginalNpcRouteWorld'
import {
  NpcOwnerMap,
  animationApply,
  animationAssertDraft,
  animationFreeze,
  animationWeakDelete,
  animationWeakGet,
  animationWeakSet,
  budgetSnapshot,
  check,
  fail,
  normalApply,
  npcAppend,
  npcCaptureLive,
  npcCaptureWeakGet,
  npcChanged,
  npcEntries,
  npcOwnerGet,
  npcRunKeys,
  npcRunOptions,
  npcSize,
  snapshotNpcMotion,
  type ActiveCommittedProjectile,
  type AnimationRegistration,
  type AnimationRestore,
  type AnimationWork,
  type AttackWorldWorkStamp,
  type AuthorityOriginalAttackWorldWorkStamp,
  type AuthorityOriginalBloodAnimation,
  type AuthorityOriginalBloodAnimationServices,
  type AuthorityOriginalBloodPresentationFrame,
  type AuthorityOriginalDamageOverlayClaim,
  type AuthorityOriginalDefenderRayScene,
  type AuthorityOriginalInventoryNoGoalReading,
  type AuthorityOriginalInventorySpeedBindings,
  type AuthorityOriginalInventorySpeedReading,
  type AuthorityOriginalNpcRouteBindings,
  type AuthorityOriginalPcTurnMotionClaim,
  type AuthorityOriginalPortalFrameReading,
  type AuthorityOriginalProjectileGoalSubmission,
  type AuthorityOriginalProjectileMotion,
  type AuthorityOriginalProjectilePresentationFrame,
  type AuthorityOriginalProjectileRegistration,
  type AuthorityOriginalSourceRegistrationOperation,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSpellWorldOptions,
  type AuthorityOriginalSpellWorldRegistrationContext,
  type AuthorityOriginalSpellWorldRestoreContext,
  type BloodCell,
  type BloodRuntimeState,
  type Casting,
  type CommittedProjectile,
  type DamageCell,
  type DamageInvocation,
  type DeathCell,
  type FidgetCell,
  type Key,
  type NativeAttackRestore,
  type NativeGoalRosters,
  type NativePortalCell,
  type NativePortalRecord,
  type NativeRecipientCombatWord,
  type NormalRegistrationPrefix,
  type NpcAttackCell,
  type NpcAttackExternalCleanup,
  type NpcAttackSubmission,
  type NpcDeathRuntime,
  type NpcFidgetInterruption,
  type NpcKnockdownCell,
  type NpcMotionOwner,
  type NpcRegistrationCapturePin,
  type NpcRegistrationCaptureWork,
  type NpcRun,
  type Operation,
  type OriginalNpcWitnessScope,
  type OriginalPcMotionWorldCheckpoint,
  type Owned,
  type PcActionCell,
  type PcAttackCancellation,
  type PcCombatAidClaim,
  type PcCombatCommand,
  type PcFidgetInterruption,
  type PreparedAuthorityOriginalNpcCapturedUniverseWorld,
  type PreparedAuthorityOriginalNpcMovementWorld,
  type PreparedAuthorityOriginalNpcQueuedWorld,
  type ProjectileRegistration,
  type ProjectileSubmission,
  type Restore,
  type StandalonePcCheckpoint,
  type StunCell,
} from './support'
import AuthorityOriginalSpellWorld, {
  assertNpcRunQueue,
  attackLightAmbientRead,
  attackNativeMetadata,
  attackNativeOwners,
  nativeActorEquipmentRead,
  nativeAttackRestoreRead,
  npcMovementFinalize,
  readNpcRouteEditor,
  sourceDefenderBindingsRead,
} from '../AuthorityOriginalSpellWorld'

export function _m_sourceDefenderExperience(_self: AuthorityOriginalSpellWorld, server: AuthorityServer, target: AuthorityEntity, draft: ScriptTransactionDraft): number {
  animationApply(sourceDefenderBindingsRead, _self, [server, target, draft])
  const work = _self._p_animationWork,
    state =
      work?.draft.deref() === draft && ['preparing', 'sealed'].includes(work.phase)
        ? work.npcExperienceAfter
        : _self._p_npcExperience
  // Actors without a genuine experience ledger remain unsupported. An
  // immutable prototype pool is not a substitute for current experience.
  return readOriginalNpcExperienceActor(state, target.sourcePath).experiencePool
}

export function _m_snapshotNpcExperience(_self: AuthorityOriginalSpellWorld): OriginalNpcExperienceState | null {
  _self._p_scope()
  if (!_self._p_npcExperienceEnrolled || _self._p_sourceAttack) return null
  check(
    !_self._p_preparing && !_self._p_restore && !_self._p_animationWork && !_self._p_transitioning,
    'Source experience snapshot requires a committed World',
  )
  _self._p_pcCombatOwners()
  return _self._p_npcExperience
}

export function _m_sourceDefenderScreenOffset(_self: AuthorityOriginalSpellWorld, 
  server: AuthorityServer,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): readonly [number, number] | null {
  const b = animationApply(sourceDefenderBindingsRead, _self, [server, target, draft]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceDefenderInputBindings']
  >
  return b.motionOffset ?? _self._p_actorAnimation?.readPose(target, draft)?.screenOffset ?? null
}

export function _m_sourceNativeNpcFlags(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  if (!pair) return null
  check(pair.inputs === inputs && actor === pair.actor, 'actual primary Native actor flag reader required')
  return readOriginalSocialNativeEquipmentFlags(o.social, _self, actor, draft)
}

export function _m_npcWitnessSocialBindings(_self: AuthorityOriginalSpellWorld, social: AuthorityOriginalSpellWorldOptions['social']) {
  const { options: o } = _self._p_scope()
  check(_self._p_sourceAttack && social === o.social, 'actual paired Source witness/Social World required')
  return animationFreeze({ map: o.map, player: o.player, catalog: o.catalog, engine: o.scripts.engine })
}

export function _m_npcRecipientFleeGoalClaim(_self: AuthorityOriginalSpellWorld, payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) {
  const claim = _self._p_recipientFleeInvocation(payload, draft),
    pair = _self._p_sourceAttack!
  withAuthorityOriginalSourceAttackActiveInputs(pair.inputs, _self, draft, read =>
    check(
      read.actor() === claim.actor && read.target() === claim.source,
      'recipient flee request must retain its actual primary Source view',
    ),
  )
  return animationFreeze({ actor: claim.actor, target: claim.source, legacyNetworkFlags: claim.legacyNetworkFlags })
}

export function _m_sourceNpcImpactFlags(_self: AuthorityOriginalSpellWorld, 
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair && pair.inputs === inputs && target === o.target, 'actual Source NPC target flag reader required')
  return readOriginalSocialNpcImpactFlags(o.social, _self, target, draft)
}

export function _m_nativeDialogueCombatExitObservation(_self: AuthorityOriginalSpellWorld, server: AuthorityServer, native: AuthorityOriginalAttackNative) {
  _self._p_scope()
  const pair = _self._p_sourceAttack
  check(
    pair && pair.native === native && npcCaptureLive(pair.server) === server,
    'actual dialogue observation owner required',
  )
  return _self._p_dialogueCombatExitObservation
}

export function _m__p_damageActor(_self: AuthorityOriginalSpellWorld, id: string): AuthorityEntity {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack
  check(pair, 'actual Native damage roster required')
  if (id === o.player.sourcePath) return o.player
  if (id === o.target.sourcePath) return o.target
  check(id === pair.actor.sourcePath, 'damage actor is outside its actual Native roster')
  animationApply(attackNativeMetadata, _self, [pair.native])
  return pair.actor
}

export function _m_reserveAttackProjectilePresentation(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  owner: AuthorityProjectileBirths,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityPendingProjectilePresentation {
  const lights = _self._p_projectilePresentationLights(native, capture, owner, draft)
  return draft.guard(() => reserveAuthorityProjectilePresentation(lights, owner, id, draft))
}

export function _m__p_pcCombatOwners(_self: AuthorityOriginalSpellWorld) {
  const server = _self._p_pcCombatServer?.deref(),
    owners = _self._p_pcCombatServerOwners
  check(
    server && owners && _self._p_pcCombatServerRead(server, _self) === owners,
    'actual installed PC combat factory required',
  )
  return owners
}

export function _m_pcCombatInputOwners(_self: AuthorityOriginalSpellWorld) {
  _self._p_pcCombatOwners()
  const { options: o, owned } = _self._p_scope()
  return animationFreeze({
    resources: o.resources,
    player: o.player,
    motion: _self._p_pcMotion,
    inputs: _self._p_pcMotionInputs,
    currentAid: owned.aid,
  })
}

export function _m_pcCombatCommandMotion(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) {
  _self.assertPcCombatCommandBinding(owner, token, draft)
  _self._p_pcCombatOwners()
  const { options: o } = _self._p_scope()
  return animationFreeze({ motion: _self._p_pcMotion, inputs: _self._p_pcMotionInputs, actor: o.player })
}

export function _m_assertPcStrikeCleanupServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope(),
    inv = _self._p_pcStrikeInvocation
  check(
    inv?.external && parent === o.player && inv.draft === draft && inv.work.pcActionsAfter.includes(inv.cell),
    'actual external PC cleanup services required',
  )
  _self._p_pcAttackCancellationContext(inv.external, inv.work, inv.cell, draft)
  _self._p_assertPcAction(inv.cell, inv.work.plan.cells())
}

export function _m_assertPcCombatIntentionServices(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const inv = _self._p_pcCombatIntention
  check(inv && inv.actor === parent && inv.draft === draft, 'actual active PC combat intention services required')
  inv.validate()
}

export function _m_assertPcRelocationIdle(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, motion: AuthorityOriginalPcMotion): void {
  const { options: o } = _self._p_scope()
  check(parent === o.player && motion === _self._p_pcMotion, 'relocation requires its actual PC motion owner')
  check(
    !_self._p_animationWork && !_self._p_animationRestore && !_self._p_pcActions.length,
    'finish the active Source PC action before travelling',
  )
}

export function _m_pcStrikeReleaseStatus(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
  const { options: o } = _self._p_scope()
  check(parent === o.player, 'actual PC strike observer required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return _self._p_pcStrikeReleaseReadings.get(draft)
}

export function _m_assertPcStrikeDodge(_self: AuthorityOriginalSpellWorld, target: AuthorityEntity, draft: ScriptTransactionDraft): void {
  const { options: o } = _self._p_scope()
  if (_self._p_sourceAttack) check(target === o.target, 'actual paired NPC Dodge target required')
  _self._p_assertPcStrikeTarget(target, draft)
}

export function _m_sourcePcFateState(_self: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft?: ScriptTransactionDraft) {
  const { options: o, owned } = _self._p_scope()
  check(parent === o.player, 'actual Source PC Fate state actor required')
  return readAuthorityOriginalSourcePcFateState(owned.modifiers, parent, draft)
}

export function _m_sourceAttackNativeLightAmbient(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) {
  const owners = animationApply(attackNativeOwners, _self, [native]) as ReturnType<
    AuthorityOriginalSpellWorld['sourceAttackNativeOwners']
  >
  readAuthorityOriginalAttackNativeActivePlanning(native, draft)
  return animationApply(attackLightAmbientRead, owners.lights, []) as ReturnType<AuthorityObjectLights['readAmbient']>
}

export function _m__p_attackRow(_self: AuthorityOriginalSpellWorld, payload: AuthorityOriginalAttackPayload) {
  _self._p_scope()
  const row = _self._p_sourceAttack
  check(row && row.payload === payload, 'foreign private Attack payload')
  return row
}

export function _m__p_assertPortalDoorOwner(_self: AuthorityOriginalSpellWorld, doors: DoorInteractions): void {
  check(
    _self._p_options && _self._p_sourceAttack && _self._p_portalDoors === doors,
    'actual bound Native Portal Door owner required',
  )
}

export function _m_pcCorpseOwner(_self: AuthorityOriginalSpellWorld): AuthorityOriginalPcCorpse | null {
  const pair = _self._p_sourceAttack,
    server = pair ? npcCaptureLive(pair.server) : _self._p_pcCombatServer?.deref()
  return server
    ? (require('../AuthorityServer') as typeof import('../AuthorityServer')).readAuthorityPcCorpseOwner(server, _self)
    : null
}

export function _m_npcCorpseOwner(_self: AuthorityOriginalSpellWorld): AuthorityOriginalNpcCorpse | null {
  const pair = _self._p_sourceAttack,
    server = pair && npcCaptureLive(pair.server)
  check(pair && server, 'actual NPC corpse Source Server required')
  return (require('../AuthorityServer') as typeof import('../AuthorityServer')).readAuthorityNpcCorpseOwner(
    server,
    _self,
  )
}

export function _m__p_npcDeathCalendar(_self: AuthorityOriginalSpellWorld): OriginalCalendar {
  const { options: o } = _self._p_scope(),
    pair = _self._p_sourceAttack,
    server = pair && npcCaptureLive(pair.server)
  check(pair && server, 'actual NPC death Calendar factory required')
  return (require('../AuthorityServer') as typeof import('../AuthorityServer')).readAuthorityNativeNpcDamageOwners(
    server,
    _self,
    o.target,
  ).calendar
}

export function _m__p_npcDeathTerrain(_self: AuthorityOriginalSpellWorld): OriginalRouteTerrainCatalog {
  const pair = _self._p_sourceAttack,
    server = pair && npcCaptureLive(pair.server)
  check(pair && server, 'actual NPC death Terrain factory required')
  return pair.readTerrain(server, _self, pair.actor)
}

export function _m__p_retainPcKnockdownServices(_self: AuthorityOriginalSpellWorld, w: AnimationWork, draft: ScriptTransactionDraft): void {
  if (_self._p_sourceAttack || w.pcStationaryServices) return
  const { options: o } = _self._p_scope()
  _self._p_pcCombatOwners()
  w.pcStationaryServices = (
    require('../AuthorityServer') as typeof import('../AuthorityServer')
  ).readAuthorityServerPcCombatModeServices(_self._p_pcCombatServer!.deref()!, _self, o.player, draft, 'knockdown')
}

export function _m__p_npcAttackContributions(_self: AuthorityOriginalSpellWorld, data: OriginalInitializedActorGoalData, state: OriginalAttackGoalState): number {
  let count = 0
  for (const frame of state.frames) count += _self._p_npcAttackContribution(data, state, frame.goal)
  return count
}

export function _m_readDefenderRayScene(_self: AuthorityOriginalSpellWorld, 
  editor: AuthorityEditorSpellAdmissionWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDefenderRayScene {
  const claim = _self._p_defenderRay
  check(claim && claim.grant === grant && claim.draft === draft, 'actual active defender ray claim required')
  claim.validate()
  check(_self._p_scope().options.admission === editor, 'defender ray belongs to another Editor')
  return claim.scene
}

export function _m_pcItemUseReading(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): Readonly<Record<string, unknown>> | null {
  const { options: o } = _self._p_scope()
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  const value = _self._p_pcItemReadings.get(draft)
  return value ? animationFreeze(JSON.parse(JSON.stringify(value))) : null
}

export function _m_defenderReleaseReading(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): Readonly<Record<string, unknown>> | null {
  const { options: o } = _self._p_scope()
  check(_self._p_sourceAttack, 'actual paired defender release World required')
  animationApply(animationAssertDraft, o.scripts.engine, [draft])
  return (
    (animationApply(animationWeakGet, _self._p_defenderReleaseReadings, [draft]) as
      | Readonly<Record<string, unknown>>
      | undefined) ?? null
  )
}

export function _m__p_projectileState(_self: AuthorityOriginalSpellWorld, p: CommittedProjectile, w?: AnimationWork): OriginalProjectileGoalState {
  return (
    (animationApply(npcOwnerGet, w ? w.projectileStatesAfter : _self._p_projectileStates, [p]) as
      | OriginalProjectileGoalState
      | undefined) ?? p.initialState
  )
}

export function _m__p_bloodRuntime(_self: AuthorityOriginalSpellWorld, b: BloodCell, w?: AnimationWork): BloodRuntimeState {
  return (
    (animationApply(npcOwnerGet, w ? w.bloodStatesAfter : _self._p_bloodStates, [b]) as BloodRuntimeState | undefined) ??
    animationFreeze({ goal: b.initialState, decays: animationFreeze([]) })
  )
}

export function _m__p_releaseNewBlood(_self: AuthorityOriginalSpellWorld, w: AnimationWork, published: boolean): void {
  if (!published) {
    const o = _self._p_scope().options
    for (const b of w.newBlood) disposeManagerSpatialAllocation(o.manager, b.stamp)
  }
  w.newBlood.length = 0
}

export function _m__p_disposeActorPlanningAllocation(_self: AuthorityOriginalSpellWorld, f: Readonly<{ stamp: EntityPlanningAllocationStamp }>): void {
  const manager = _self._p_options!.manager,
    current = animationApply(animationWeakGet, _self._p_actorPlanningRegistrations, [f.stamp]) as
      | { stamp: EntityPlanningAllocationStamp }
      | undefined
  if (current) disposeManagerPlanningAllocation(manager, current.stamp)
  animationApply(animationWeakDelete, _self._p_actorPlanningRegistrations, [f.stamp])
  disposeManagerPlanningAllocation(manager, f.stamp)
}

export function _m_maintainNativeActorEquipment(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): import('../OriginalNpcDefenderEquipment').OriginalNpcDefenderEquipmentObservation {
  animationApply(nativeActorEquipmentRead, _self, [native, draft])
  const payload = require('../AuthorityOriginalAttackPayload') as typeof import('../AuthorityOriginalAttackPayload')
  return payload.maintainAuthorityOriginalAttackPayloadEquipment(_self._p_sourceAttack!.payload, kind, target, draft)
}

export function _m_cancelSourceAttack(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft): void {
  check(
    !_self._p_nativeAttackRestore && !_self._p_nativeAttackRestorePreparing,
    'Native attack restoration reserves the World',
  )
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Source operation owner required')
  cancelAuthorityOriginalAttackPayload(row.payload, draft)
}

export function _m_sourceAttackBudget(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Native budget observation required')
  _self._p_animationCommitted()
  check(_self._p_npcPlanningBudget, 'actual common budget retired')
  return budgetSnapshot.call(_self._p_npcPlanningBudget)
}

export function _m_sourceAttackStatus(_self: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
  _self._p_scope()
  const row = _self._p_sourceAttack
  check(row && row.native === native, 'actual paired Source operation owner required')
  return readAuthorityOriginalAttackPayloadStatus(row.payload)
}

export function _m_prepareNativeAttackRestore(_self: AuthorityOriginalSpellWorld, 
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  input: unknown,
  budgetImage: unknown,
  projectileRestore?: AuthorityProjectileBirthRestore,
  bloodRestore?: AuthorityBloodBirthRestore,
): PreparedAuthorityOriginalSourceBinding {
  return _self._p_prepareNativeCombatRestore(native, generation, input, budgetImage, projectileRestore, bloodRestore)
}

export function _m_attackPayloadRestoreReading(_self: AuthorityOriginalSpellWorld, 
  payload: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
) {
  const pair = _self._p_sourceAttack
  check(pair && pair.payload === payload, 'actual attack restore payload required')
  return animationApply(nativeAttackRestoreRead, _self, [pair.native, generation, phase]) as ReturnType<
    AuthorityOriginalSpellWorld['nativeAttackRestoreReading']
  >
}

export function _m__p_prepareCorpseFlagsMember(_self: AuthorityOriginalSpellWorld, w: NativeAttackRestore, npc: boolean): PreparedAuthoritySpatialMoves {
  const o = _self._p_scope().options
  return _self._p_prepareCorpseFlags(
    w.generation,
    npc ? o.target : o.player,
    npc ? w.image.npcDeath?.corpseApplied === true : w.image.pcDeath?.corpseApplied === true,
    () => _self._p_nativeAttackRestore === w,
    npc ? (w.beforeRosters.npcDeath ?? undefined) : undefined,
  )
}

export function _m__p_npcRows(_self: AuthorityOriginalSpellWorld): readonly NpcMotionOwner[] {
  const entries = npcEntries(_self._p_npcMotions),
    rows: NpcMotionOwner[] = []
  for (let i = 0; i < entries.length; i++) npcAppend(rows, entries[i]![1])
  return rows
}

export function _m__p_npcSole(_self: AuthorityOriginalSpellWorld): NpcMotionOwner | null {
  const rows = _self._p_npcRows()
  check(rows.length <= 1, 'multi-actor movement requires its cohort API')
  return rows[0] ?? null
}

export function _m__p_runForQueue(_self: AuthorityOriginalSpellWorld, queue: AuthorityOriginalNpcRunQueue): NpcRun {
  const run = animationApply(npcOwnerGet, _self._p_npcRuns, [queue]) as NpcRun | undefined
  check(run && _self._p_npcRow(run.options.actor)?.run === run, 'NPC queue is not owned by _self Source World')
  return run
}

export function _m__p_runForSubject(_self: AuthorityOriginalSpellWorld, subject: string): NpcRun | null {
  const rows = _self._p_npcRows()
  let found: NpcRun | null = null
  for (let i = 0; i < rows.length; i++)
    if (rows[i]!.actor.sourcePath === subject) {
      check(!found, 'duplicate movement Source subject')
      found = rows[i]!.run
    }
  return found
}

export function _m__p_animationOwners(_self: AuthorityOriginalSpellWorld): AuthorityOriginalSourceRestoreOwners {
  const { options: o } = _self._p_scope()
  return animationFreeze({
    manager: o.manager,
    map: o.map,
    player: o.player,
    target: o.target,
    resources: o.resources,
    scripts: o.scripts,
  })
}

export function _m__p_npcCaptureOwnerJoin(_self: AuthorityOriginalSpellWorld, work: NpcRegistrationCaptureWork, phase: 'before' | 'installed' | 'rollback-complete'): void {
  const references = npcCaptureLive(work.references)
  check(references && work.batch, 'actual native NPC capture owner phase required')
  if (work.joined) {
    check(!work.prepared, 'duplicate NPC capture writers')
    assertAuthorityRuntimeReferenceCapturedUniverseJoined(references, work.joined, work.batch, phase)
  } else if (work.prepared)
    assertAuthorityRuntimeReferenceCapturesCommitJoined(references, work.prepared, work.batch, phase)
}

export function _m_npcRunCaptures(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): AuthorityRuntimeCaptureBatch | undefined {
  _self._p_scope()
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  if (!work) return undefined
  check(work.phase === 'preparing', 'NPC capture prefix already finalized')
  _self._p_npcCaptureNativePins(work)
  return work.batch
}

export function _m_withNpcRunCapturedUniverse<T>(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
  references: PreparedRuntimeReferences,
  body: () => T,
): T {
  const work = animationApply(npcCaptureWeakGet, _self._p_npcCaptureDrafts, [draft]) as
    | NpcRegistrationCaptureWork
    | undefined
  check(work && work.joined === references, 'foreign or expired NPC captured Universe receipt')
  return _self._p_withNpcCapturedUniverse(work, body)
}

export function _m__p_animationRunOwner(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  grant: object,
): OriginalAnimationScheduler {
  const core = _self._p_animationOwner('run', queue, grant),
    actual = _self._p_runForQueue(queue),
    tuple = npcRunOptions(expected)
  for (const key of npcRunKeys) check(tuple[key] === actual.options[key], 'foreign shared Run supplier tuple')
  return core
}

export function _m_npcRunSchedulerClock(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  grant: object,
) {
  _self._p_animationRunOwner(queue, expected, grant)
  return animationFreeze(_self._p_animationCommitted().clock)
}

export function _m_assertActorAnimationSchedulerBinding(_self: AuthorityOriginalSpellWorld, owner: AuthorityOriginalActorAnimation, grant: object): void {
  const core = _self._p_animationOwner('turn', owner, grant)
  check(
    !_self._p_animationWork && !_self._p_animationRestore && readOriginalAnimationSchedulerCells(core).length === 0,
    'fresh common Actor binding required',
  )
}

export function _m__p_animationCommitted(_self: AuthorityOriginalSpellWorld) {
  const core = _self._p_animation
  check(
    core && !_self._p_animationWork && !_self._p_animationRestore,
    'committed animation observation requires a quiescent owner',
  )
  return { core, clock: readOriginalAnimationSchedulerClock(core), cells: readOriginalAnimationSchedulerCells(core) }
}

export function _m_castingAnimationClock(_self: AuthorityOriginalSpellWorld, casting: AuthorityOriginalSpellCasting, grant: object) {
  _self._p_animationOwner('spell', casting, grant)
  const { clock } = _self._p_animationCommitted()
  return animationFreeze({ epoch: _self._p_animationEpoch, ...clock })
}

export function _m_animationSchedulerSnapshot(_self: AuthorityOriginalSpellWorld): OriginalAnimationSchedulerCheckpoint | null {
  _self._p_assertAttackCheckpointIdle()
  _self._p_scope()
  if (!_self._p_animation) return null
  const { core } = _self._p_animationCommitted()
  return npcSize(_self._p_npcRuns)
    ? checkpointOriginalAnimationScheduler(core)
    : snapshotOriginalAnimationScheduler(core)
}

export function _m_animationSchedulerView(_self: AuthorityOriginalSpellWorld): OriginalAnimationSchedulerView | null {
  _self._p_scope()
  if (!_self._p_animation) return null
  const { core } = _self._p_animationCommitted()
  return readOriginalAnimationSchedulerView(core)
}

export function _m_captureCastingAnimationRegistration(_self: AuthorityOriginalSpellWorld, casting: AuthorityOriginalSpellCasting, grant: object): object {
  _self._p_animationOwner('spell', casting, grant)
  const draft = _self._p_animationWork?.draft.deref(),
    token = animationFreeze({})
  animationApply(animationWeakSet, _self._p_animationRegistrationProofs, [
    token,
    _self._p_captureAnimationRegistration(draft),
  ])
  return token
}

export function _m_followerTurnActive(_self: AuthorityOriginalSpellWorld, id: string): boolean {
  return (
    _self._p_actorRotationEnrollments.get(id)?.kind === 'follower' && Boolean(_self._p_actorAnimation?.hasRetainedTurn(id))
  )
}

export function _m_cancelActorAnimations(_self: AuthorityOriginalSpellWorld, actorId: string, draft: ScriptTransactionDraft): number {
  const { options: o } = _self._p_scope()
  animationAssertDraft.call(o.scripts.engine, draft)
  check(_self._p_actorAnimation, 'force-cancellation requires its actual enrolled Actor owner')
  return cancelAuthorityOriginalActorAnimations(_self._p_actorAnimation, actorId, draft)
}

export function _m__p_independentNpcHitFrame(_self: AuthorityOriginalSpellWorld, content: OriginalNpcCombatArtContent, aid: number, startedAt: number, clock: number) {
  if (clock < startedAt || clock - startedAt >= 32000) return null
  const clip = readOriginalNpcHitArtClip(content, aid)
  if (!clip) return null
  const frame = Math.floor(((clock - startedAt) * clip.rawFps) / 1000)
  return frame < clip.framesPerRotation ? { clip, aid: (clip.requestedAid | (frame << 14)) >>> 0 } : null
}

export function _m_prepareActorAnimationFinalizedWorld(_self: AuthorityOriginalSpellWorld, 
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalActorAnimation | undefined {
  return _self._p_actorAnimation?.prepareFinalizedWorld(draft)
}

export function _m_peekPcGroundAid(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity): number | null {
  const o = _self._p_options
  if (!o || actor !== o.player || !_self._p_pcMotion) return null
  const { owned } = _self._p_scope()
  return peekAuthorityOriginalCommittedPcGroundAid(owned.aid, actor)
}

export function _m_peekActorAnimationAid(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity): number | null {
  return _self._p_actorRotationEnrollments.get(actor.sourcePath)?.kind === 'follower'
    ? null
    : (_self._p_actorAnimation?.readWord(actor) ?? null)
}

export function _m_readActorAnimationPose(_self: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
  return _self._p_actorRotationEnrollments.get(actor.sourcePath)?.kind === 'follower'
    ? null
    : (_self._p_actorAnimation?.readPose(actor, draft) ?? null)
}

export function _m_actorAnimationSnapshot(_self: AuthorityOriginalSpellWorld) {
  return _self._p_actorAnimation
    ? _self._p_animation
      ? snapshotAuthorityOriginalActorAnimationShared(_self._p_actorAnimation)
      : _self._p_actorAnimation.snapshot()
    : null
}

export function _m_readNpcRunQueuePolicy(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcRunQueuePolicy {
  assertNpcRunQueue.call(_self, queue, expected, draft, 'live')
  return _self._p_runForQueue(queue).policy
}

export function _m_readNpcRunCasting(_self: AuthorityOriginalSpellWorld, 
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): AuthorityOriginalSpellCasting {
  assertNpcRunQueue.call(_self, queue, expected, null, 'live')
  check(_self._p_casting, 'NPC animation pump needs the retained Casting owner')
  return _self._p_casting
}

export function _m_assertNpcRouteCastingGoalPolicy(_self: AuthorityOriginalSpellWorld, expected: AuthorityOriginalNpcRouteBindings): void {
  readNpcRouteEditor.call(_self, expected)
  const { owned } = _self._p_scope()
  check(_self._p_casting, 'the actual Source casting policy is not bound')
  castingGoalPolicy(_self._p_casting, owned.backend)
}

export function _m_npcMotionCheckpointSnapshot(_self: AuthorityOriginalSpellWorld): OriginalNpcMotionIdleCheckpoint | OriginalNpcMotionQueuedCheckpoint | null {
  return _self._p_read(() => {
    const row = _self._p_npcSole()
    return row
      ? row.run
        ? snapshotAuthorityOriginalNpcQueuedMotion(row.motion)
        : snapshotNpcMotion.call(row.motion)
      : null
  })
}

export function _m_npcRunCheckpointSnapshot(_self: AuthorityOriginalSpellWorld): OriginalNpcRunSharedSnapshot | null {
  return _self._p_read(() => {
    const row = _self._p_npcSole()
    return row?.run ? snapshotAuthorityOriginalNpcRunShared(row.run.queue) : null
  })
}

export function _m_prepareNpcQueuedFinalizedWorld(_self: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft): PreparedAuthorityOriginalNpcQueuedWorld | undefined {
  _self._p_npcSole()
  const prepared = npcMovementFinalize.call(_self, draft)
  if (!prepared) return undefined
  check(prepared.rows.length === 1, 'legacy finalizer cannot select from a cohort')
  const row = prepared.rows[0]!
  return animationFreeze({ queue: row.queue, route: row.route, motion: row.motion })
}

export function _m__p_normalPrefix(_self: AuthorityOriginalSpellWorld, cap: AuthorityOriginalSourceRegistrationPrefix): NormalRegistrationPrefix {
  const w = _self._p_normalRegistration
  check(
    w && w.cap === cap && _self._p_options === w.options && _self._p_owned === w.owned && _self._p_npcMotions === w.root,
    'normal registration prefix is foreign or expired',
  )
  return w
}

export function _m_assertRegistrationOperation(_self: AuthorityOriginalSpellWorld, 
  cap: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
): void {
  const w = _self._p_normalPrefix(cap),
    f = w.frame
  check(f && f.active && f.operation === operation, 'normal registration operation is absent or expired')
  if (f.failed) throw f.fault
}

export function _m_reviewRegistrationCurrentSupplier<T>(_self: AuthorityOriginalSpellWorld, cap: AuthorityOriginalSourceRegistrationPrefix, body: () => T): T {
  const w = _self._p_normalPrefix(cap)
  check(w.frame, 'normal registration requires a fresh supplier operation')
  return _self.reviewRegistrationSupplier(cap, w.frame.operation, body)
}

export function _m__p_normalOperation<T>(_self: AuthorityOriginalSpellWorld, work: Restore, body: () => T): T {
  const w = work.normalPrefix
  if (!w) return body()
  if (w.frame?.active) return body()
  return _self.withRegistrationSuppliers(w.cap, () => body())
}

export function _m__p_enter(_self: AuthorityOriginalSpellWorld, action: () => void): void {
  check(!_self._p_transitioning && !_self._p_preparing, 'source world restore transition is nonreentrant')
  _self._p_transitioning = true
  try {
    action()
  } finally {
    _self._p_transitioning = false
  }
}
