import {
  type AuthoritySourceDefenderReadScope,
} from './AuthoritySourceDefenderInputs'
import {
  type OriginalSourcePcTurnCheckpoint,
} from './OriginalSourcePcTurnCheckpoint'
import type {
  OriginalDirection,
} from '../../shared/ai/OriginalLocomotion'
import type AuthorityOriginalFollowerAi from './AuthorityOriginalFollowerAi'
import type {
  OriginalNpcRotationArtContent,
} from './OriginalNpcRotationArtContent'
import type CharacterProgression from './CharacterProgression'
import {
  hasOriginalPcDaggerAttackArt,
} from './OriginalPcMotionContent'
import {
  type PcCorpseOperation,
} from './AuthorityOriginalPcCorpse'
import type AuthorityOriginalPcCorpse from './AuthorityOriginalPcCorpse'
import {
  type NpcCorpseOperation,
} from './AuthorityOriginalNpcCorpse'
import {
  type NpcDestructionOperation,
  type NpcDestructionActor,
} from './AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcDestruction from './AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcCorpse from './AuthorityOriginalNpcCorpse'
import {
  type OriginalPcDeathCheckpoint,
} from './OriginalPcDeathCheckpoint'
import {
  type default as OriginalCalendar,
} from './OriginalCalendar'
import AuthorityBloodBirths, {
  type AuthorityBloodBirthRestore,
} from './AuthorityBloodBirths'
import {
  type OriginalBloodGoalState,
} from './OriginalBloodGoalRun'
import type {
  OriginalRetreatPathRequest,
} from './OriginalRetreatPath'
import {
  type OriginalProjectileGoalState,
  type OriginalProjectileGoalContext,
} from './OriginalProjectileGoalRun'
import {
  runSynchronousFrame,
} from './CooperativeFrame'
import {
  type OriginalDamageAnimationContext,
} from './OriginalDamageAnimationGoal'
import {
  type OriginalAnimEyeCandyContent,
} from './OriginalAnimEyeCandyContent'
import {
  maintainOriginalNpcDefenderEquipment,
  type OriginalNpcDefenderEquipmentObservation,
} from './OriginalNpcDefenderEquipment'
import {
  readOriginalSocialNativeEquipmentFlags,
} from './OriginalConversationState'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import {
  type AuthorityProjectileBirthRestore,
} from './AuthorityProjectileBirths'
import {
  type OriginalBloodGoalCheckpoint,
} from './OriginalNativeCombatCheckpoint'
import {
  createOriginalNpcReactionState,
  type OriginalNpcReactionState,
} from './OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
  readOriginalNpcExperienceActor,
  type OriginalNpcExperienceState,
} from './OriginalNpcExperience'
import {
  type OriginalDamagePreparation,
} from '../combat/OriginalDamagePreparation'
import {
  type AuthorityNativeNpcDamageApplication,
  type default as AuthorityNativeNpcDamage,
} from './AuthorityNativeNpcDamage'
import type AuthorityScripts from './AuthorityScripts'
import {
  type OriginalStunGoalContext,
} from './OriginalStunGoalRun'
import {
  readOriginalSocialNpcImpactFlags,
} from './OriginalConversationState'
import {
  createOriginalNpcImpactMemory,
  type OriginalNpcImpactMemory,
} from './OriginalNpcImpactMemory'
import type {
  OriginalCombatContext,
} from '../combat/OriginalCombatContext'
import {
  withAuthorityOriginalSourceAttackActiveInputs,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from './AuthorityOriginalSourceAttackInputs'
import {
  reserveAuthorityProjectilePresentation,
  type AuthorityPendingProjectilePresentation,
} from './AuthorityObjectLights'
import {
  type OriginalFidgetGoalContext,
} from './OriginalFidgetGoalRun'
import {
  ORIGINAL_PROJECTILE_SERVER_NUMERICS,
} from '../combat/OriginalProjectileTrajectory'
import {
  type OriginalDamageAnimFxRequest,
} from '../combat/OriginalDamageEffects'
import type AuthoritySourcePcScriptDamage from './AuthoritySourcePcScriptDamage'
import {
  readAuthorityOriginalActorPoseOperations,
} from './AuthorityOriginalActorAnimation'
import {
  createOriginalSourceCombatState,
  type OriginalSourceCombatState,
  type OriginalSourceCombatWrite,
} from './OriginalSourceActorWords'
import {
  type OriginalSourcePcCombatCheckpoint,
  type OriginalSourcePcFidgetCheckpoint,
} from './OriginalSourcePcCombatCheckpoint'
import type {
  AuthorityOriginalNpcPlanningReservation,
} from './AuthorityOriginalNpcPlanningImage'
import type {
  OriginalGreedyPathRequest,
} from './OriginalGreedyPath'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from './AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalNativeMeleeOperation,
} from './AuthorityOriginalAttackNative'
import {
  type AuthorityPcFatigueOperation,
} from './AuthoritySourcePcScriptDamage'
import type {
  AuthorityServer,
} from './AuthorityServer'
import AuthorityObjectLights from './AuthorityObjectLights'
import {
  type PreparedSourceGroundOrder,
} from './AuthoritySourceGroundOrder'
import type AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackPayload, {
  cancelAuthorityOriginalAttackPayload,
  readAuthorityOriginalAttackPayloadStatus,
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackSchedulerWork,
} from './AuthorityOriginalAttackPayload'
import {
  type default as AuthorityNativeRunningFatigue,
} from './AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative, {
  readAuthorityOriginalAttackNativeRunningFatigueClaim,
  readAuthorityOriginalAttackNativeActivePlanning,
  readAuthorityOriginalAttackNativeBindings,
} from './AuthorityOriginalAttackNative'
import {
  createOriginalPickupCounter,
  readOriginalPickupCounter,
  disposeOriginalPickupCounter,
} from './OriginalPickupCounter'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import AuthorityOriginalNpcAgenda from './AuthorityOriginalNpcAgenda'
import {
  type AuthorityOriginalNpcEquipmentOwnershipRestore,
} from './AuthorityOriginalNpcEquipment'
import type {
  AuthorityOriginalNpcScriptMovementRoot,
} from './AuthorityOriginalNpcScriptMovement'
import {
  type OriginalSocialNpcEquipmentRestore,
} from './OriginalConversationState'
import type {
  Transaction,
} from './AuthorityTypes'
import AuthorityOriginalActorAnimation, {
  type PreparedAuthorityOriginalActorAnimation,
  cancelAuthorityOriginalActorAnimations,
  snapshotAuthorityOriginalActorAnimationShared,
  type AuthorityOriginalActorSourcePresentation,
} from './AuthorityOriginalActorAnimation'
import {
  peekAuthorityOriginalCommittedPcGroundAid,
} from './AuthorityOriginalCurrentAid'
import {
  assertAuthorityOriginalEditorBindings as assertEditor,
} from './AuthorityEditorSpellAdmissionWorld'
import {
  type OriginalNpcMotionContent,
} from './OriginalNpcMotionContent'
import {
  type OriginalNativeNpcArtContent,
} from './OriginalActorArtContent'
import {
  readOriginalNpcHitArtClip,
  type OriginalNpcCombatArtContent,
} from './OriginalNpcCombatArtContent'
import type {
  OriginalNpcEquipmentContent,
} from './OriginalNpcEquipmentContent'
import {
  type OriginalRunNativePoint,
} from './OriginalQueuedRun'
import type Entity from '../../shared/entity/Entity'
import type {
  OwnershipTerrainFlags,
} from './InventoryOwnership'
import type {
  ScriptTransactionDraft,
  ScriptCorpseDecayEvent,
  ScriptCombatFocusEvent,
} from '../../shared/scripting/ScriptApi'
import {
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import AuthorityOriginalNpcPlanningBudget from './AuthorityOriginalNpcPlanningBudget'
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
} from './OriginalAnimationScheduler'
import type {
  OriginalNotificationReference,
} from './OriginalNotificationReferences'
import {
  type OriginalInitializedActorGoalData,
} from './OriginalActorGoalData'
import {
  type OriginalNativeMoveLocation,
} from './OriginalNativeMoveRequest'
import DoorInteractions from './DoorInteractions'
import {
  type OriginalPortalArtContent,
} from './OriginalPortalArtContent'
import {
  type OriginalAttackGoalFrame,
  type OriginalAttackGoalState,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalId,
} from './OriginalAttackGoalRun'
import {
  types,
} from 'node:util'
import AuthorityOriginalPcMotion from './AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from './AuthorityEditorSpellAdmissionWorld'
import type {
  StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type {
  PreparedAuthoritySpatialMoves,
} from './AuthoritySpatialOperations'
import AuthorityResources from './AuthorityResources'
import type {
  AuthorityEntity,
  ItemEntity,
} from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
} from './AuthorityRuntimeReferences'
import type {
  AuthorityReferenceUniverse,
} from './AuthorityReferenceUniverse'
import {
  assertAuthorityRuntimeReferenceCapturedUniverseJoined,
  assertAuthorityRuntimeReferenceCapturesCommitJoined,
  type PreparedRuntimeReferences,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from './AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalCurrentAidPresentation,
} from './AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers, {
  readAuthorityOriginalSourcePcFateState,
} from './AuthorityOriginalSpellHealModifiers'
import type Flags from '../../shared/Flags'
import {
  type OriginalDeathGoalContext,
} from './OriginalDeathGoalRun'
import {
  type OriginalRouteTerrainCatalog,
} from './OriginalItemBirthTerrain'
import type {
  OriginalFateChoice,
} from '../combat/OriginalFate'
import AuthorityOriginalItemSpellBackend from './AuthorityOriginalItemSpellBackend'
import AuthorityEyeCandyPool, {
  type AuthorityEyeCandyPublicationContext,
} from './AuthorityEyeCandyPool'
import AuthorityOriginalSourceRestoreGeneration, {
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
} from './AuthorityOriginalSpellCasting'
import type {
  OriginalOverlayPresentationState,
} from '../../shared/render/OriginalOverlayPresentation'
import type {
  captureContentIdentity,
} from './ContentIdentity'
import AuthorityOriginalPcMotionInputs from './AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion, {
  type OriginalNpcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalNpcMotion,
  snapshotAuthorityOriginalNpcQueuedMotion,
  type OriginalNpcMotionQueuedCheckpoint,
} from './AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  type AuthorityOriginalNpcMotionItemFlagsContext,
} from './AuthorityOriginalNpcMotionInputs'
import {
  type OriginalPcMotionContent,
  type OriginalPcMotionContentReader,
} from './OriginalPcMotionContent'
import type {
  AuthorityOriginalInventorySpeedGrant,
} from './AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueuePolicy,
  readAuthorityOriginalNpcRunSharedExternal,
  stepAuthorityOriginalNpcRunSharedExternal,
  type AuthorityOriginalNpcPickupTarget,
} from './AuthorityOriginalNpcRunQueue'
import {
  snapshotAuthorityOriginalNpcRunShared,
  type OriginalNpcRunSharedSnapshot,
} from './AuthorityOriginalNpcRunQueue'
import type AuthorityOriginalNpcRouteWorld from './AuthorityOriginalNpcRouteWorld'
import {
  type PreparedAuthorityOriginalNpcRouteRegistration,
} from './AuthorityOriginalNpcRouteWorld'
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
} from './spell-world/support'
import * as _M from './spell-world/methods-index'
export * from './spell-world/support'

import {
  bindSpellWorldTail1,
  accountNpcRun,
  arbitrateNpcRunPriority,
  assertNpcRouteCastingGoalPolicy,
  assertNpcRouteSceneryEffectTargetsExcluded,
  assertNpcRouteSceneryGoalPolicy,
  assertNpcRunQueue,
  assertSpeechFacingWriters,
  attackActionMode,
  attackNativeMetadata,
  attackNativeOwners,
  bindNpcRouteSourceServer,
  damageOverlayClaim,
  nativeAttackRestoreRead,
  nativeCombatCheckpoint,
  nativeCombatRestoreState,
  nativeDamageActorEnrollment,
  nativeMeleeDamageOwners,
  nativeMeleeScriptClaim,
  nativeTargetOrdinaryHeldWeight,
  npcMovementFinalize,
  npcPcMeleeDamageOwners,
  presentNpcRunMutedSound,
  readNpcPlanningOwners,
  readNpcRouteEditor,
  readNpcRunCasting,
  readNpcRunQueueInitialState,
  readNpcRunQueuePolicy,
  sourceAttackCurrentAidOwner,
} from './spell-world/tail-1'
import {
  bindSpellWorldTail2,
  bloodAnimationStatus,
  bloodAnimationWorld,
  defenderReleaseReading,
  nativeActorEquipmentRead,
  nativeSelfMeleeCombatClaim,
  nativeSelfMeleeDamageClaim,
  npcCorpseCleanup,
  npcCorpseOwner,
  npcDeathLeaderClaim,
  npcDeathStatus,
  npcResponseState,
  npcSelfMeleeDamageClaim,
  pcAttackRequestStatus,
  pcCombatCommandMotion,
  pcCombatInputOwners,
  pcCombatIntentionStatus,
  pcCombatModeStatus,
  pcCorpseCleanup,
  pcCorpseOwner,
  pcFatigueOperation,
  pcHealingTail,
  pcItemUseStatus,
  pcRunningFatigueClaim,
  pcSelfMeleeDamageOwners,
  pcStrikeCleanupServices,
  pcStrikeDamageClaim,
  pcStrikeExperienceClaim,
  pcStrikeReleaseStatus,
  pcStrikeServices,
  pcTheftScriptClaim,
  pcTheftTurnClaim,
  projectileFlightStatus,
  projectileMotionWorld,
  projectilePresentationFrame,
  requestPcItemUse,
  reserveAttackProjectilePresentation,
  sourceDefenderBindingsRead,
  sourcePcLockpickSkill,
  sourcePcPathParameters,
  sourcePcPlanningOwners,
  sourcePcStationaryRestore,
  sourcePcUnarmedAttackParameters,
  stageAttackProjectileArt,
} from './spell-world/tail-2'
export * from './spell-world/tail-1'
export * from './spell-world/tail-2'

export default class AuthorityOriginalSpellWorld {
  _p_nativeRetaliation: {
    readonly server: AuthorityServer
    readonly native: AuthorityOriginalAttackNative
    readonly draft: ScriptTransactionDraft
    readonly actor: AuthorityEntity
    readonly validate: () => void
    flag: {
      before: number
      after: number
      operation: 'equipment-all' | 'equipment-weapon' | 'tactical-throw' | 'retreat-start' | 'retreat-clear'
    } | null
  } | null = null
  _p_sourceCombat: OriginalSourceCombatState = createOriginalSourceCombatState()
  _p_npcImpactMemory: OriginalNpcImpactMemory = createOriginalNpcImpactMemory()
  _p_npcImpactMemoryInitial: OriginalNpcImpactMemory = this._p_npcImpactMemory
  _p_npcWitnessMode: {
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    source: AuthorityEntity
    validate: () => void
    slot: 13 | 14 | null
    flag: { before: number; after: number; operation?: 'clear-override' } | null
    nativeStatus: { before: number; after: number } | null
  } | null = null
  _p_nativeFleeReset: {
    work: AnimationWork
    draft: ScriptTransactionDraft
    native: AuthorityOriginalAttackNative
    token: AuthorityOriginalAttackCallback
    actor: AuthorityEntity
    validate: () => void
    slot: 14 | null
    flag: { before: number; after: number } | null
    word: { before: number; after: number } | null
  } | null = null
  _p_nativeMeleeAi: {
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    source: AuthorityEntity
    slot: 15 | 16 | null
    validate: () => void
    combat: NativeRecipientCombatWord | null
    fleeRequest: boolean
  } | null = null
  readonly _p_defenderReleaseReadings = new WeakMap<ScriptTransactionDraft, Readonly<Record<string, unknown>>>()
  _p_npcReactions: OriginalNpcReactionState = createOriginalNpcReactionState()
  _p_npcReactionsInitial: OriginalNpcReactionState = this._p_npcReactions
  _p_npcExperience: OriginalNpcExperienceState = createOriginalNpcExperienceState()
  _p_npcExperienceInitial: OriginalNpcExperienceState = this._p_npcExperience
  _p_npcExperienceEnrolled = false
  _p_npcAiCombatInvocation: Readonly<{
    work: AnimationWork
    projectile: CommittedProjectile
    actor: AuthorityEntity
    source: AuthorityEntity
    draft: ScriptTransactionDraft
    slot: 15 | 16
    validate: () => void
  }> | null = null
  _p_npcModeInvocation: {
    readonly work: AnimationWork
    readonly projectile: CommittedProjectile
    readonly actor: AuthorityEntity
    readonly source: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    slot: 13 | 14 | null
  } | null = null
  _p_npcDamageInvocation: {
    readonly work: AnimationWork
    readonly projectile: CommittedProjectile
    readonly actor: AuthorityEntity
    readonly source: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    readonly context: OriginalCombatContext
  } | null = null
  _p_npcDamageApplicationInvocation: {
    readonly work: AnimationWork
    readonly projectile: CommittedProjectile
    readonly draft: ScriptTransactionDraft
    readonly context: OriginalCombatContext
    readonly prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>
    readonly coordinator: AuthorityNativeNpcDamage
    readonly critterFlags: number
    readonly read: AuthorityOriginalSourceAttackReadScope
    readonly afterSetters: (application: AuthorityNativeNpcDamageApplication) => void
  } | null = null
  _p_npcDefaultDeath: Readonly<{
    native: AuthorityOriginalAttackNative
    coordinator: AuthorityNativeNpcDamage
    token: object
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    work: AnimationWork
  }> | null = null
  _p_npcDeathLeaderWrite: Readonly<{
    social: AuthorityOriginalSpellWorldOptions['social']
    actor: AuthorityEntity
    draft: ScriptTransactionDraft
  }> | null = null
  _p_options: AuthorityOriginalSpellWorldOptions | null
  _p_owned: Owned | null = null
  /** Native460E70 initializes one word per actual Source World. Keep both
   * capabilities private: modern per-client UI has no native GUI writer.
   * This transient service is not restored from game-state checkpoints. */
  readonly _p_pickupCounter = createOriginalPickupCounter()
  _p_normalRegistration: NormalRegistrationPrefix | null = null
  _p_preparing: object | null = null
  _p_restore: Restore | null = null
  _p_npcAgendaRestore: Readonly<{
    work: Restore
    owner: AuthorityOriginalNpcAgenda
    root: AuthorityOriginalNpcScriptMovementRoot
    token: object
    generation: AuthorityOriginalSourceRestoreGeneration
    transaction: Transaction
    proof: OriginalSocialNpcEquipmentRestore
  }> | null = null
  _p_npcEquipmentRestore: Readonly<{
    work: Restore
    owner: AuthorityOriginalNpcEquipment
    root: AuthorityOriginalNpcScriptMovementRoot
    token: AuthorityOriginalNpcEquipmentOwnershipRestore
    generation: AuthorityOriginalSourceRestoreGeneration
    transaction: Transaction
    proof: OriginalSocialNpcEquipmentRestore
  }> | null = null
  _p_transitioning = false
  _p_reads = 0
  _p_pcStunInvocation: Readonly<{
    token: object
    work: AnimationWork
    cell: StunCell
    context: OriginalStunGoalContext
    draft: ScriptTransactionDraft
  }> | null = null
  _p_pcStunAidClaim: Readonly<{
    operation: 'begin' | 'advance' | 'cleanup'
    owner: AuthorityOriginalCurrentAid
    token: object
    work: AnimationWork
    cell: StunCell
    content: OriginalPcMotionContent
    beforeWord: number
    afterWord: number
    draft: ScriptTransactionDraft
  }> | null = null
  _p_pcFidgetInvocation: Readonly<{
    token: object
    work: AnimationWork
    cell: FidgetCell
    context: OriginalFidgetGoalContext
    draft: ScriptTransactionDraft
    external?: PcFidgetInterruption
  }> | null = null
  _p_pcFidgetInterruption: PcFidgetInterruption | null = null
  _p_dialogueAdmission = false
  _p_dialogueHostility = false
  _p_dialogueCombatExit = false
  _p_sourceDialogueCombatExit: {
    readonly token: object
    readonly server: AuthorityServer
    readonly player: AuthorityEntity
    readonly draft: ScriptTransactionDraft
  } | null = null
  _p_dialogueActors = false
  _p_dialogueSpeech = false
  _p_dialogueCombatExitObservation: Readonly<{
    result: 0 | 1
    profile: string | null
    followers: readonly string[]
    nearby: readonly string[]
    focusReads: readonly Readonly<{ id: string; focus: string | null }>[]
    checks: readonly Readonly<{ id: string; operation: string; value: 0 | 1 }>[]
  }> | null = null
  _p_pcFidgetAidClaim: Readonly<{
    operation: 'reset' | 'advance' | 'cleanup'
    owner: AuthorityOriginalCurrentAid
    token: object
    work: AnimationWork
    cell: FidgetCell
    content: OriginalPcMotionContent
    beforeWord: number
    afterWord: number
    draft: ScriptTransactionDraft
  }> | null = null
  _p_pcCombatExitInvocation: Readonly<{ work: AnimationWork; draft: ScriptTransactionDraft; token: object }> | null = null
  _p_pcDefaultDeath: Readonly<{
    native: AuthorityOriginalAttackNative | null
    coordinator: AuthoritySourcePcScriptDamage
    token: object
    draft: ScriptTransactionDraft
  }> | null = null
  _p_pcCombatExitRewinds = new WeakMap<
    ScriptTransactionDraft,
    Readonly<{
      token: object
      native: AuthorityOriginalAttackNative
      revision: number
      combat: OriginalSourceCombatState
      fidgets: readonly FidgetCell[]
      deaths: readonly DeathCell[]
    }>
  >()
  _p_pcCombatExitAidClaim: Readonly<{
    owner: AuthorityOriginalCurrentAid
    beforeWord: number
    afterWord: number
    expectedWord: number
  }> | null = null
  _p_pcCombatAidClaim: PcCombatAidClaim | null = null
  _p_pcMotionContent: OriginalPcMotionContent | null = null
  _p_pcCombatModeAvailable = false
  _p_pcCombatServer: WeakRef<AuthorityServer> | null = null
  readonly _p_pcCombatServerRead = (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .readAuthorityServerPcCombatOwners
  _p_pcCombatServerOwners: ReturnType<typeof import('./AuthorityServer').readAuthorityServerPcCombatOwners> | null = null
  _p_pcStationaryRestore: {
    readonly work: Restore
    readonly image: StandalonePcCheckpoint
    readonly deathKey: object | null
  } | null = null
  _p_pcTurnInvocation: {
    token: object
    work: AnimationWork
    cell: PcActionCell
    draft: ScriptTransactionDraft
    context: OriginalAttackGoalContext | null
    cleanup: boolean
    external?: PcAttackCancellation
  } | null = null
  _p_pcTurnWord: Readonly<{ token: object; beforeWord: number; afterWord: number; direction: OriginalDirection }> | null =
    null
  _p_pcTurnCancellation: PcAttackCancellation | null = null
  _p_pcCombatCommandReservation: object | null = null
  _p_pcCombatCommandInvocation: Readonly<{
    work: AnimationWork
    draft: ScriptTransactionDraft
    command: PcCombatCommand
  }> | null = null
  _p_pcCombatCommandAidClaim: Readonly<{
    owner: AuthorityOriginalCurrentAid
    beforeWord: number
    afterWord: number
  }> | null = null
  _p_pcMotionInputs: AuthorityOriginalPcMotionInputs | null = null
  _p_pcMotion: AuthorityOriginalPcMotion | null = null
  _p_npcMotions = new NpcOwnerMap<AuthorityEntity, NpcMotionOwner>()
  readonly _p_npcRegistrationPolicy = Object.freeze({
    profile: 'fresh-source-animation-registration-enabled-v1',
    disabled: false,
  } as const)
  _p_npcCaptureReading = false
  _p_npcCaptureDrafts = new WeakMap<ScriptTransactionDraft, NpcRegistrationCaptureWork>()
  _p_npcCapturePending = new Set<NpcRegistrationCaptureWork>()
  _p_npcRuns = new NpcOwnerMap<AuthorityOriginalNpcRunQueue, NpcRun>()
  _p_npcSnapshotBudget: OriginalNpcRunSharedSnapshot['budget'] | null = null
  _p_npcMovementMode: 'legacy' | 'cohort' | null = null
  _p_npcEnrollmentClosed = false
  _p_npcExternalOrder: readonly AuthorityOriginalNpcRunQueue[] = animationFreeze([])
  /** Fresh model worlds never import original native animation cells. This
   * closes only the declared retained writers; it is not a registry inference. */
  readonly _p_speechFacingBootstrap = Object.freeze({ profile: 'fresh-source-unimported-speech-goals-v1' as const })
  _p_actorAnimation: AuthorityOriginalActorAnimation | null = null
  _p_followerTurnPoseClaim: Readonly<{
    owner: AuthorityOriginalFollowerAi
    id: string
    word: number
    draft: ScriptTransactionDraft
  }> | null = null
  // Resolve at instance construction, after module initialization. A static
  // Server import would execute its World prototype routes before this class
  // exists. Retain the defining factory for this World's complete lifetime.
  readonly _p_sourceDialogueScope = (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .withAuthoritySourceDialogueNpc
  readonly _p_sourceDialoguePlayerScope = (require('./AuthorityServer') as typeof import('./AuthorityServer'))
    .withAuthoritySourceDialoguePlayer
  _p_dialogueWalking: {
    readonly token: object
    readonly owner: AuthorityOriginalPcMotion
    readonly draft: ScriptTransactionDraft
    readonly review: () => void
  } | null = null
  readonly _p_sourceDialogueSpellAbsent = AuthorityOriginalSpellCasting.prototype.assertDialogueSpellAbsent
  _p_npcDestructionPartySeals = new WeakMap<ScriptTransactionDraft, Map<string, () => void>>()
  _p_npcDestructionOwner: WeakRef<AuthorityOriginalNpcDestruction> | null = null
  _p_npcImpactFlagClaim: {
    readonly social: AuthorityOriginalSpellWorldOptions['social']
    readonly actor: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    readonly before: number
    readonly after: number
    readonly operation: 'clear-override' | 'combat-mode' | 'equipment-all' | 'equipment-weapon' | 'tactical-throw'
  } | null = null
  /** Only the synchronous433440 call inside the actual projectile notification
   * may share its already-reviewed Source input lease. Never reopen that owner
   * recursively or retain its ports after the request returns. */
  _p_npcImpactFacing: {
    readonly owner: AuthorityOriginalActorAnimation
    readonly actor: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    readonly read: AuthorityOriginalSourceAttackReadScope
    readonly work: AnimationWork
    readonly projectile: CommittedProjectile
  } | null = null
  _p_npcImmediateAiInputs: {
    readonly owner: AuthorityOriginalActorAnimation
    readonly actor: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    readonly read: AuthorityOriginalSourceAttackReadScope
    readonly work: AnimationWork
    readonly projectile: CommittedProjectile
  } | null = null
  readonly _p_actorRotationEnrollments = new Map<
    string,
    {
      readonly actor: AuthorityEntity
      readonly initialCurrentAid: number
      readonly screenOffset: readonly [number, number]
    } & (
      | {
          readonly kind: 'motion'
          readonly inputs: AuthorityOriginalNpcMotionInputs
          readonly content: OriginalNpcMotionContent
        }
      | {
          readonly kind: 'native-impact'
          readonly inputs: AuthorityOriginalSourceAttackInputs
          readonly content: OriginalNativeNpcArtContent
          readonly metadata: OriginalNpcEquipmentContent
        }
      | {
          readonly kind: 'follower'
          readonly owner: AuthorityOriginalFollowerAi
          readonly server: WeakRef<AuthorityServer>
          readonly content: OriginalNpcRotationArtContent
          readonly metadata: OriginalNpcEquipmentContent
        }
      | {
          readonly kind: 'source-defender'
          readonly server: WeakRef<AuthorityServer>
          readonly content: OriginalNativeNpcArtContent
          readonly metadata: OriginalNpcEquipmentContent
        }
    )
  >()
  _p_sourceNpcScriptRotation: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    draft: ScriptTransactionDraft
  }> | null = null
  _p_npcCriticalTurnInterrupt: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    key: OriginalAnimationCellKey
    priority: number
    draft: ScriptTransactionDraft
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_enrollingActor: string | null = null
  _p_actorAnimationServer: WeakRef<AuthorityServer> | null = null
  _p_actorAnimationServerRead: typeof import('./AuthorityServer').readAuthorityOriginalSpeechFacingOwners | null = null
  _p_npcRunFinalizingDraft: ScriptTransactionDraft | null = null
  _p_attackBinding = false
  _p_portalDoors: DoorInteractions | null = null
  _p_portalArt: OriginalPortalArtContent | null = null
  _p_portalRecords: readonly NativePortalRecord[] = animationFreeze([])
  _p_sourceAttack: {
    readonly native: AuthorityOriginalAttackNative
    readonly payload: AuthorityOriginalAttackPayload
    readonly actor: AuthorityEntity
    readonly actorId: string
    readonly inputs: ReturnType<typeof readAuthorityOriginalAttackNativeBindings>['inputs']
    readonly grant: object
    readonly server: WeakRef<AuthorityServer>
    readonly readServer: typeof import('./AuthorityServer').readAuthorityOriginalSourceAttackFactoryOwners
    readonly readTerrain: typeof import('./AuthorityServer').readAuthorityOriginalSourceAttackInitialTerrain
    readonly readMotionContent: typeof import('./AuthorityServer').readAuthorityOriginalSourceAttackInitialMotionContent
    readonly readWeaponContent: typeof import('./AuthorityServer').readAuthorityOriginalSourceWeaponEyeCandyContent
    readonly readDamageContent: typeof import('./AuthorityServer').readAuthorityOriginalSourceDamageEyeCandyContent
    readonly readDamageCoordinator: typeof import('./AuthorityServer').readAuthoritySourcePcCombatDamageCoordinator
    readonly readSoundPolicy: typeof import('./AuthorityServer').readAuthorityOriginalSourceAttackSoundPolicy
    readonly readProjectileBirths: typeof import('./AuthorityServer').readAuthorityOriginalSourceProjectileBirthOwner
    readonly planning: Readonly<{
      crossing: typeof import('./AuthorityServer').captureAuthorityServerAttackCrossingRefresh
      capture: typeof import('./AuthorityServer').captureAuthorityServerAttackPlanningServices
      read: typeof import('./AuthorityServer').readAuthorityServerAttackPlanningServices
      assert: typeof import('./AuthorityServer').assertAuthorityServerAttackPlanningServices
      scenery: typeof import('./AuthorityServer').assertAuthorityServerAttackPlanningSceneryGoalPolicy
      dispose: typeof import('./AuthorityServer').disposeAuthorityServerAttackPlanningServices
    }>
    readonly assertServerMetadata: typeof import('./AuthorityServer').assertAuthorityOriginalSourceAttackFactoryMetadata
  } | null = null
  readonly _p_attackProcessingGate = Object.freeze({
    profile: 'fresh-headless-native-processing-gate-v1' as const,
    value: 0 as const,
  })
  // World-owned module policy, matching005B50CC's file initializer1. Runtime
  // original-game option changes are not inferred from that static witness.
  readonly _p_npcSpellChoiceGate = Object.freeze({
    profile: 'headless-npc-spell-choice-enabled-v1' as const,
    enabled: true as const,
  })
  /** Modern server authority does not enter the original peer packet runtime.
   * Keep4A2BA0's legacy net/thread words distinct from410060's mode. */
  readonly _p_attackRangedEnvironment = Object.freeze({
    profile: 'authoritative-server-no-legacy-peer-runtime-v1' as const,
    multiplayerFlags: 0 as const,
    activeThreads: 0 as const,
    trajectory: ORIGINAL_PROJECTILE_SERVER_NUMERICS,
  })
  /** Headless authority has no legacy GUI callback or autonomous local-PC
   * input. PC attacks are client commands; this is an explicit server policy,
   * not a fabricated read of the retail auto_attack configuration. */
  readonly _p_impactPcPolicy = Object.freeze({
    profile: 'authoritative-client-commanded-pc-combat-v1' as const,
    autoAttack: false,
    localTurnActorEnabled: false,
    damageCallback: null,
    combatTaunts: false,
    //421B00 reads the original configuration default ASCII"0" at59BCF8.
    violenceFilter: 0 as const,
  })
  readonly _p_attackActionAccounting = Object.freeze({
    profile: 'fresh-source-native-attack-action-accounting-v1' as const,
    active: false as const,
  })
  readonly _p_attackSearchImages = new WeakMap<
    AuthorityOriginalAttackPlanningCapture,
    {
      readonly work: WeakRef<AnimationWork>
      readonly native: WeakRef<AuthorityOriginalAttackNative>
      readonly image: AuthorityOriginalNpcPlanningReservation
    }
  >()
  readonly _p_attackWorldWorkStamps = new WeakMap<AuthorityOriginalAttackWorldWorkStamp, AttackWorldWorkStamp>()
  _p_casting: AuthorityOriginalSpellCasting | null = null
  readonly _p_pcDeathPolicy = animationFreeze({ forceNormalDeath: 0 as const, staticBlood: 0 as const })
  _p_npcKnockdown: NpcKnockdownCell | null = null
  _p_npcCriticalRequest: Readonly<{
    kind: 'knockdown' | 'stun'
    token: object
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    read: AuthorityOriginalSourceAttackReadScope
    context: OriginalCombatContext
    validate: () => void
  }> | null = null
  _p_npcKnockdownInvocation: {
    work: AnimationWork
    cell: NpcKnockdownCell
    draft: ScriptTransactionDraft
    context: OriginalAttackGoalContext | null
    operation: 'begin' | 'advance' | 'cleanup' | null
  } | null = null
  _p_defenderKnockdownWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    screenOffset?: readonly [number, number]
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderStunWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    screenOffset?: readonly [number, number]
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_npcStunInvocation: {
    work: AnimationWork
    cell: StunCell
    context: OriginalStunGoalContext
    draft: ScriptTransactionDraft
    operation: 'begin' | 'update' | 'cleanup'
  } | null = null
  _p_npcDeath: NpcDeathRuntime | null = null
  readonly _p_npcFocusCompletions = new WeakMap<AnimationWork, { before: NpcDeathRuntime; after: NpcDeathRuntime }[]>()
  readonly _p_npcCorpsePartySeals = new WeakMap<ScriptTransactionDraft, () => void>()
  _p_npcDeathInvocation: Readonly<{
    work: AnimationWork
    cell: DeathCell
    context: OriginalDeathGoalContext
    draft: ScriptTransactionDraft
  }> | null = null
  _p_deaths: readonly DeathCell[] = animationFreeze([])
  _p_pcDeathInvocation: Readonly<{
    token: object
    work: AnimationWork
    cell: DeathCell
    context: OriginalDeathGoalContext
    draft: ScriptTransactionDraft
  }> | null = null
  _p_pcDeathHandoff: Readonly<{
    token: object
    work: AnimationWork
    cell: DeathCell
    draft: ScriptTransactionDraft
    previousCell: object
    word: number
  }> | null = null
  _p_pcDeathCleanup: Readonly<{ work: AnimationWork; draft: ScriptTransactionDraft; before: PcActionCell }> | null = null
  _p_pcDeathAidClaim: Readonly<{
    operation: 'select' | 'begin' | 'advance' | 'cleanup'
    owner: AuthorityOriginalCurrentAid
    token: object
    work: AnimationWork
    cell: DeathCell
    content: OriginalPcMotionContent
    beforeWord: number
    afterWord: number
    expectedWord: number
    draft: ScriptTransactionDraft
  }> | null = null
  _p_stuns: readonly StunCell[] = animationFreeze([])
  _p_fidgets: readonly FidgetCell[] = animationFreeze([])
  _p_pcActions: readonly PcActionCell[] = animationFreeze([])
  _p_pcRunningFatigueInvocation: Readonly<{
    token: object
    native: AuthorityOriginalAttackNative | null
    owner: AuthoritySourcePcScriptDamage
    draft: ScriptTransactionDraft
    beforeDamage: number
    requestedDamage: number
    work: AnimationWork
    payload: PcActionCell
    context: OriginalAttackGoalContext
    review(): void
  }> | null = null
  // Explicit headless registration policy, not a guessed retail preference.
  // The request preference grants neither execution nor checkpoint admission.
  readonly _p_pcActionPolicy = animationFreeze({ profile: 'headless-pc-action-registration-v1', alwaysRun: false })
  _p_pcStrikeInvocation: {
    token: object
    work: AnimationWork
    cell: PcActionCell
    draft: ScriptTransactionDraft
    context: OriginalAttackGoalContext | null
    targetRead: AuthoritySourceDefenderReadScope | null
    operation: 'facing' | 'select' | 'begin' | 'advance' | 'standing' | 'cleanup' | null
    external?: PcAttackCancellation
  } | null = null
  _p_pcKnockdownInvocation: {
    token: object
    work: AnimationWork
    cell: PcActionCell
    draft: ScriptTransactionDraft
    context: OriginalAttackGoalContext | null
    operation: 'begin' | 'advance' | 'cleanup' | null
    external?: PcAttackCancellation
  } | null = null
  _p_pcProneTransition: Readonly<{
    token: object
    work: AnimationWork
    row: PcActionCell
    draft: ScriptTransactionDraft
    word: number
    mode: 'prone' | 'handoff'
    previousCell: object | null
  }> | null = null
  _p_pcIncomingKnockdown: Readonly<{
    work: AnimationWork
    draft: ScriptTransactionDraft
    attacker: AuthorityEntity
    context: OriginalCombatContext
    validate: () => void
  }> | null = null
  _p_pcKnockdownCancellation: PcAttackCancellation | null = null
  _p_pcFatigueCleanup: Readonly<{
    work: AnimationWork
    draft: ScriptTransactionDraft
    before: PcActionCell
    review: () => void
  }> | null = null
  _p_pcKnockdownAidClaim: Readonly<{
    owner: AuthorityOriginalCurrentAid
    token: object
    beforeWord: number
    afterWord: number
    expectedWord: number
  }> | null = null
  _p_pcAttackCancellation: PcAttackCancellation | null = null
  _p_pcMoveCancellation: PcAttackCancellation | null = null
  _p_pcStrikeDamage: {
    draft: ScriptTransactionDraft
    context: OriginalCombatContext
    prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>
    coordinator: AuthorityNativeNpcDamage
    critterFlags: number
    validate: () => void
    readPcLeader: () => string | null
    beforeSetters: () => void
    afterSetters: (a: AuthorityNativeNpcDamageApplication) => void
  } | null = null
  _p_pcSelfMeleeDamage: {
    token: object
    releaseToken: object
    draft: ScriptTransactionDraft
    work: AnimationWork
    row: PcActionCell
    context: OriginalCombatContext
    coordinator: AuthoritySourcePcScriptDamage
    claimed: boolean
    validate: () => void
    weaponFlags: () => number
    criticalEffects: () => void
    difficulty: () => number
    knockdown: () => void
  } | null = null
  _p_pcStrikeReleaseReadings = new WeakMap<ScriptTransactionDraft, unknown>()
  _p_pcStrikeAi: {
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    source: AuthorityEntity | null
    slot: 15 | 16 | null
    validate: () => void
    equipment: ReturnType<typeof maintainOriginalNpcDefenderEquipment> | null
    tactical: boolean
    flag: { before: number; after: number; operation: 'equipment-all' | 'equipment-weapon' | 'tactical-throw' } | null
  } | null = null
  _p_pcStrikeExperience: {
    draft: ScriptTransactionDraft
    token: object
    credit: number
    amount: number
    consumed: boolean
    validate: () => void
  } | null = null
  _p_pcStrikeRecipientFacing: {
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    draft: ScriptTransactionDraft
    work: AnimationWork
    read: AuthorityOriginalSourceAttackReadScope
    validate: () => void
  } | null = null
  _p_pcStrikeWordClaim: Readonly<{
    owner: AuthorityOriginalCurrentAid
    token: object
    beforeWord: number
    afterWord: number
    expectedWord: number
  }> | null = null
  _p_pcAttackRequestReservation: object | null = null
  _p_pcCombatIntention: Readonly<{ actor: AuthorityEntity; draft: ScriptTransactionDraft; validate: () => void }> | null =
    null
  _p_pcAttackRequestInvocation: Readonly<{
    token: object
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
  }> | null = null
  _p_npcAttackCells: readonly NpcAttackCell[] = animationFreeze([])
  _p_defenderRay: Readonly<{
    grant: object
    draft: ScriptTransactionDraft
    scene: AuthorityOriginalDefenderRayScene
    validate: () => void
  }> | null = null
  _p_pcItemLight: Readonly<{
    grant: object
    draft: ScriptTransactionDraft
    scene: AuthorityOriginalDefenderRayScene
    validate: () => void
  }> | null = null
  _p_pcTheftHook: Readonly<{
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    target: AuthorityEntity
    validate: () => void
  }> | null = null
  _p_pcTheftResponse: Readonly<{
    work: AnimationWork
    draft: ScriptTransactionDraft
    actor: AuthorityEntity
    source: AuthorityEntity
    validate: () => void
    canAct: () => boolean
    turnDirection: number | null
  }> | null = null
  readonly _p_pcItemReadings = new WeakMap<ScriptTransactionDraft, Record<string, unknown>>()
  _p_defenderFacing: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderAttackBodyWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    screenOffset?: readonly [number, number]
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderSelectionWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderCombatExitWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderCombatExitInvocation: Readonly<{
    token: object
    work: AnimationWork
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
  }> | null = null
  _p_npcDeathTurnInterrupt: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    key: OriginalAnimationCellKey
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_defenderDeathWord: Readonly<{
    grant: object
    owner: AuthorityOriginalActorAnimation
    actor: AuthorityEntity
    word: number
    draft: ScriptTransactionDraft
    read: AuthorityOriginalSourceAttackReadScope
    work: AnimationWork
    validate: () => void
  }> | null = null
  _p_damageCells: readonly DamageCell[] = animationFreeze([])
  _p_damageContent: OriginalAnimEyeCandyContent | null = null
  readonly _p_damageOverlayGrant = animationFreeze({})
  _p_damageInvocation: DamageInvocation | null = null
  _p_bloodServer: WeakRef<AuthorityServer> | null = null
  _p_bloodServiceReader: typeof import('./AuthorityServer').readAuthorityOriginalBloodAnimationServices | null = null
  _p_bloodServiceIdentity: AuthorityOriginalBloodAnimationServices | null = null
  _p_blood: readonly BloodCell[] = animationFreeze([])
  _p_bloodStates = new NpcOwnerMap<BloodCell, BloodRuntimeState>()
  _p_projectileRegistration: ProjectileRegistration | null = null
  _p_projectiles: readonly CommittedProjectile[] = animationFreeze([])
  _p_projectileStates = new NpcOwnerMap<CommittedProjectile, OriginalProjectileGoalState>()
  _p_projectileDefaultDelay: number | null = null
  readonly _p_actorPlanningRegistrations = new WeakMap<
    EntityPlanningAllocationStamp,
    { readonly stamp: EntityPlanningAllocationStamp; readonly registry: ReadonlyMap<string, Entity> }
  >()
  _p_animation: OriginalAnimationScheduler | null = null
  _p_animationWork: AnimationWork | null = null
  _p_npcPlanningBudget: AuthorityOriginalNpcPlanningBudget | null = null
  _p_animationRevision = 0
  _p_animationEpoch = 1
  _p_requestPlanningGround: {
    readonly work: AnimationWork
    readonly native: AuthorityOriginalAttackNative
    readonly draft: ScriptTransactionDraft
    readonly ground: PreparedSourceGroundOrder
  } | null = null
  _p_runningFatigueInvocation: {
    readonly native: AuthorityOriginalAttackNative
    readonly owner: AuthorityNativeRunningFatigue
    readonly token: AuthorityOriginalAttackCallback
    readonly draft: ScriptTransactionDraft
    readonly claim: ReturnType<typeof readAuthorityOriginalAttackNativeRunningFatigueClaim>
  } | null = null
  _p_nativeMeleeScript: {
    native: AuthorityOriginalAttackNative
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    claim: ReturnType<typeof readAuthorityOriginalNativeMeleeOperation>
    takingDamage?: true
  } | null = null
  _p_npcSelfMeleeDamage: {
    draft: ScriptTransactionDraft
    work: AnimationWork
    row: NpcAttackCell
    context: OriginalCombatContext
    prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>
    coordinator: AuthorityNativeNpcDamage
    read: AuthorityOriginalSourceAttackReadScope
    critterFlags: number
    claimed: boolean
    validate: () => void
    readPcLeader: () => string | null
    afterSetters: (a: AuthorityNativeNpcDamageApplication) => void
  } | null = null
  _p_npcSelfMeleeAi: {
    draft: ScriptTransactionDraft
    work: AnimationWork
    row: NpcAttackCell
    actor: AuthorityEntity
    source: AuthorityEntity | null
    slot: 15 | 16 | null
    validate: () => void
  } | null = null
  _p_npcPcMeleeDamage: {
    token: object
    draft: ScriptTransactionDraft
    work: AnimationWork
    row: NpcAttackCell
    context: OriginalCombatContext
    read: AuthorityOriginalSourceAttackReadScope
    coordinator: AuthoritySourcePcScriptDamage
    validate: () => void
    criticalEffects: () => void
  } | null = null
  _p_nativeMeleeDamage: {
    native: AuthorityOriginalAttackNative
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    claim: ReturnType<typeof readAuthorityOriginalNativeMeleeOperation>
    coordinator: import('./AuthoritySourcePcScriptDamage').default
  } | null = null
  _p_nativeSelfMeleeDamage: {
    native: AuthorityOriginalAttackNative
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    claim: ReturnType<typeof readAuthorityOriginalNativeMeleeOperation>
    owner: AuthorityNativeRunningFatigue
    prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>
    critterFlags: number
  } | null = null
  _p_nativeSelfMeleeAi: {
    native: AuthorityOriginalAttackNative
    token: AuthorityOriginalAttackCallback
    draft: ScriptTransactionDraft
    claim: ReturnType<typeof readAuthorityOriginalNativeMeleeOperation>
    focus: AuthorityEntity | null
    slot: 15 | 16 | null
  } | null = null
  _p_nextAnimationEpoch = 2
  _p_animationRestore: AnimationRestore | null = null
  _p_nativeAttackRestore: NativeAttackRestore | null = null
  _p_restoredProneKeys = new WeakMap<NativeAttackRestore, object>()
  _p_pcRecoveryWake: {
    readonly work: AnimationWork
    readonly draft: ScriptTransactionDraft
    readonly review: () => void
    bodyCell: object | null
    fall: PcActionCell | null
    prone: boolean
    word: number | null
    retired: boolean
  } | null = null
  _p_nativeAttackRestorePreparing: object | null = null
  _p_nativeAttackRestoreTransitioning = false
  readonly _p_retiredNativeAttackRestores = new WeakSet<object>()
  _p_animationDraining = false
  _p_animationFailure: unknown = null
  _p_castingAnimationGrant: object | null = null
  _p_actorAnimationGrant: object | null = null
  readonly _p_animationRegistrationProofs = new WeakMap<object, AnimationRegistration>()
  readonly _p_animationRegistrations = new WeakMap<AuthorityOriginalSourceRestoreGeneration, AnimationRegistration>()
  _p_actorItemFlags: {
    readonly draft: WeakRef<ScriptTransactionDraft>
    readonly inputs: ReadonlySet<AuthorityOriginalNpcMotionInputs>
    phase: 'prepared' | 'applied' | 'undone' | 'published'
  } | null = null
  _p_npcRouteSourceServer: AuthorityServer | null = null
  _p_npcRouteSourceProof: typeof import('./AuthorityServer').assertAuthorityOriginalNpcRouteSourceServerPolicy | null =
    null
  _p_loadingPcMotion: object | null = null
  _p_pcMotionReader: OriginalPcMotionContentReader | null = null
  constructor(options: AuthorityOriginalSpellWorldOptions) {
    const field = Object.getOwnPropertyDescriptor(options, 'pcMotion')
    check(!field || Object.hasOwn(field, 'value'), 'PC motion option must be own DATA')
    const supplied = field?.value
    if (supplied !== undefined) {
      check(
        supplied &&
          typeof supplied === 'object' &&
          !types.isProxy(supplied) &&
          [Object.prototype, null].includes(Object.getPrototypeOf(supplied)) &&
          Reflect.ownKeys(supplied).length === 1 &&
          Object.getOwnPropertyDescriptor(supplied, 'profile')?.value === 'selected-source-pc16086-private-walk-v1',
        'explicit selected PC motion profile required',
      )
      check(
        !types.isProxy(options.admission) &&
          Object.getPrototypeOf(options.admission) === AuthorityEditorSpellAdmissionWorld.prototype,
        'runtime PC motion requires genuine Editor source occupancy admission',
      )
      // Prove the existing genuine owner before allocating or mutating any
      // new Aid/Pool/Backend. Native history admission retains its old scope.
      assertEditor(
        options.admission as AuthorityEditorSpellAdmissionWorld,
        options.manager,
        options.map,
        options.player,
        options.scripts,
        options.resources,
      )
    }
    const o = Object.freeze({
      ...options,
      ...(supplied === undefined
        ? {}
        : { pcMotion: Object.freeze({ profile: 'selected-source-pc16086-private-walk-v1' as const }) }),
    })
    this._p_options = o
    let aid: AuthorityOriginalCurrentAid | undefined,
      modifiers: AuthorityOriginalSpellHealModifiers | undefined,
      pool: AuthorityEyeCandyPool | undefined,
      backend: AuthorityOriginalItemSpellBackend | undefined
    try {
      aid = new AuthorityOriginalCurrentAid({
        manager: o.manager,
        map: o.map,
        player: o.player,
        target: o.target,
        scripts: o.scripts,
        resources: o.resources,
        content: o.lightContent,
        ...(o.pcMotion
          ? {
              pcCurrentAid: {
                profile: 'selected-source-pc16086-current-aid-v1' as const,
                lights: o.overlayLights,
                maps: o.maps,
              },
            }
          : {}),
      })
      // Refuse unsupported scale/terrain before source profile activation.
      readAuthorityOriginalCurrentAidPresentation(aid, o.player)
      readAuthorityOriginalCurrentAidPresentation(aid, o.target)
      modifiers = new AuthorityOriginalSpellHealModifiers({
        manager: o.manager,
        map: o.map,
        player: o.player,
        engine: o.scripts.engine,
        resources: o.resources,
        progression: o.progression,
        social: o.social,
        campaign: o.campaign,
        content: o.content,
        catalog: o.catalog,
        ...(o.pcMotion ? { currentAid: aid } : {}),
      })
      pool = new AuthorityEyeCandyPool({
        map: o.map,
        actors: [
          { id: '0', entity: o.player },
          { id: o.target.sourcePath, entity: o.target },
        ],
        spell: o.eyeCandyContent,
        epoch: o.epoch,
        assertDraft: draft => o.scripts.engine.assertDraft(draft),
        originalEmptyOverlays: o.lightContent,
        originalCurrentWords: {
          profile: 'selected-source-salve-current-words-v1',
          maps: o.maps,
          currentAid: aid,
          resources: o.resources,
          scripts: o.scripts,
          lights: o.overlayLights,
        },
      })
      backend = new AuthorityOriginalItemSpellBackend({ ...o, currentAid: aid, modifiers, overlayPool: pool })
      this._p_owned = Object.freeze({ aid, modifiers, pool, backend })
    } catch (error) {
      disposeOriginalPickupCounter(this._p_pickupCounter.counter)
      backend?.dispose()
      pool?.clear()
      modifiers?.dispose()
      aid?.dispose()
      this._p_options = null
      throw error
    }
  }
  _p_scope(): { options: AuthorityOriginalSpellWorldOptions; owned: Owned } {
    check(this._p_options && this._p_owned, 'world disposed')
    return { options: this._p_options, owned: this._p_owned }
  }
  /** Defining private identity tuple only. No Source read, attack admission,
   * mutable logical projection, cell or writer permission is minted. */
  sourceAttackInputOwners() { return _M._m_sourceAttackInputOwners(this) }
  sourceDefenderInputBindings(server: AuthorityServer, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceDefenderInputBindings(this, server, target, draft) }
  sourceDefenderExperience(server: AuthorityServer, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceDefenderExperience(this, server, target, draft) }
  snapshotNpcExperience() { return _M._m_snapshotNpcExperience(this) }
  validateNpcExperience(input: unknown) { return _M._m_validateNpcExperience(this, input) }
  _p_prepareNpcExperienceRestore(input: unknown, work: Restore) { return _M._m__p_prepareNpcExperienceRestore(this, input, work) }
  sourceDefenderScreenOffset(server: AuthorityServer, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceDefenderScreenOffset(this, server, target, draft) }
  /** Genuine identity tuple for independent Source dialogue inputs. Detached
   * metadata grants no Native role, admission verdict or actor writer. */
  sourceDialogueInputOwners() { return _M._m_sourceDialogueInputOwners(this) }
  sourceAttackTargetInputMetadata(inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity) { return _M._m_sourceAttackTargetInputMetadata(this, inputs, target) }
  nativeTargetHeldGold(inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft) { return _M._m_nativeTargetHeldGold(this, inputs, target, item, draft) }
  nativeTargetOrdinaryHeldWeight(inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft) { return _M._m_nativeTargetOrdinaryHeldWeight(this, inputs, target, item, draft) }
  npcImpactSocialEnrollment(social: AuthorityOriginalSpellWorldOptions['social']) { return _M._m_npcImpactSocialEnrollment(this, social) }
  nativeEquipmentSocialEnrollment(social: AuthorityOriginalSpellWorldOptions['social']) { return _M._m_nativeEquipmentSocialEnrollment(this, social) }
  nativeEquipmentFlagClaim(social: AuthorityOriginalSpellWorldOptions['social'], actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_nativeEquipmentFlagClaim(this, social, actor, draft) }
  sourceNativeNpcFlags(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourceNativeNpcFlags(this, inputs, actor, draft) }
  npcImpactFlagClaim(social: AuthorityOriginalSpellWorldOptions['social'], actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_npcImpactFlagClaim(this, social, actor, draft) }
  npcWitnessSocialBindings(social: AuthorityOriginalSpellWorldOptions['social']) { return _M._m_npcWitnessSocialBindings(this, social) }
  npcWitnessFlagClaim(social: AuthorityOriginalSpellWorldOptions['social'], actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_npcWitnessFlagClaim(this, social, actor, draft) }
  npcRecipientNativeStatusClaim(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_npcRecipientNativeStatusClaim(this, native, draft) }
  stageNpcRecipientNativeStatusPresentation(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_stageNpcRecipientNativeStatusPresentation(this, native, draft) }
  npcRecipientCombatClaim(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_npcRecipientCombatClaim(this, native, draft) }
  stageNpcRecipientCombatPresentation(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_stageNpcRecipientCombatPresentation(this, native, draft) }
  _p_recipientFleeInvocation(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) { return _M._m__p_recipientFleeInvocation(this, payload, draft) }
  npcRecipientFleeInvocation(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) {
    return this._p_recipientFleeInvocation(payload, draft)
  }
  npcRecipientFleeGoalClaim(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) { return _M._m_npcRecipientFleeGoalClaim(this, payload, draft) }
  npcRecipientCleanupPolicy(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_npcRecipientCleanupPolicy(this, native, token, draft) }
  npcRecipientCleanupMotionContent(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_npcRecipientCleanupMotionContent(this, native, token, draft) }
  npcCombatScriptClaim(scripts: AuthorityScripts, draft: ScriptTransactionDraft) { return _M._m_npcCombatScriptClaim(this, scripts, draft) }
  /**4AF170's mode2 ->4AABE0(mode0,NULL). The actual selected flee callback
   * remains the mutation owner; this role grants neither a new callback nor
   * a recipient/damage invocation. Mode0 deliberately retains focus fields. */
  resetNativeFleeMode(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_resetNativeFleeMode(this, native, token, draft) }
  nativeFleeResetWordClaim(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_nativeFleeResetWordClaim(this, native, token, draft) }
  npcDamageScriptClaim(scripts: AuthorityScripts, draft: ScriptTransactionDraft) { return _M._m_npcDamageScriptClaim(this, scripts, draft) }
  nativeNpcDamageClaim(native: AuthorityOriginalAttackNative, coordinator: AuthorityNativeNpcDamage, context: OriginalCombatContext, prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>, draft: ScriptTransactionDraft) { return _M._m_nativeNpcDamageClaim(this, native, coordinator, context, prepared, draft) }
  sourceNpcImpactFlags(inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourceNpcImpactFlags(this, inputs, target, draft) }
  sourceNpcExperience(inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourceNpcExperience(this, inputs, target, draft) }
  /** 45DDA0 is a Social/Party read, not a null inferred from NPC type.
   * Retain the actual candidate through the enclosing native transaction. */
  sourceAttackTargetPcLeader(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceAttackTargetPcLeader(this, native, target, draft) }
  sourceActorWords(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourceActorWords(this, resources, actor, draft) }
  pcTheftScriptClaim(scripts: AuthorityScripts, draft: ScriptTransactionDraft) { return _M._m_pcTheftScriptClaim(this, scripts, draft) }
  pcTheftTurnClaim(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) { return _M._m_pcTheftTurnClaim(this, payload, draft) }
  npcResponseState() { return _M._m_npcResponseState(this) }
  /** Independent4AD800 execution for a real Source NPC and controlled PC.
   * This is NPC admission only, not567460's complete dialogue lifecycle. */
  prepareSourceDialogueNpcAdmission(server: AuthorityServer, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareSourceDialogueNpcAdmission(this, server, speaker, listener, draft) }
  /** Actual4AD800 for the declared Native defender and controlled listener.
   * This is only NPC admission, not567460's complete opening lifecycle. */
  prepareNativeDialogueAdmission(server: AuthorityServer, native: AuthorityOriginalAttackNative, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareNativeDialogueAdmission(this, server, native, speaker, listener, draft) }
  /**412FD0's reached4AE120 read for the real declared NPC and controlled PC.
   * Every branch uses current Source/Resource/Social owners. WillKos22 stages
   * its actual script in the same draft; unsupported reached operations fault.
   * Invisible/concealed perception and KOS allegiance retain explicit faults. */
  /** Real4AE120 inputs for independent Source conversations. These facts do
   * not authorize missing KOS, allegiance, concealment or perception effects. */
  readSourceDialogueHostility(server: AuthorityServer, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readSourceDialogueHostility(this, server, speaker, listener, draft) }
  readNativeDialogueHostility(server: AuthorityServer, native: AuthorityOriginalAttackNative, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readNativeDialogueHostility(this, server, native, speaker, listener, draft) }
  _p_readDialogueHostility(speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft, ports: Readonly<{ review(): void; prefix(): void; field(who: AuthorityEntity, key: number): number; life(who: AuthorityEntity): Readonly<{ hitPoints: number; fatiguePoints: number }>; at(who: AuthorityEntity): Readonly<{ low: number; high: number }> }>) { return _M._m__p_readDialogueHostility(this, speaker, listener, draft, ports) }
  assertNativeDialogueVicinityServices(server: AuthorityServer, native: AuthorityOriginalAttackNative, player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertNativeDialogueVicinityServices(this, server, native, player, draft) }
  /** Diagnostic of the last completed read, not a current verdict, committed
   * permission, saved state or capability. It contains detached scalar DATA. */
  nativeDialogueCombatExitObservation(server: AuthorityServer, native: AuthorityOriginalAttackNative) { return _M._m_nativeDialogueCombatExitObservation(this, server, native) }
  /** The same original eligibility query, with independent Source roles.
   * A successful read does not grant a stance writer or an animation cleanup. */
  canSourceDialoguePlayerExitCombat(server: AuthorityServer, player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_canSourceDialoguePlayerExitCombat(this, server, player, draft) }
  assertSourceDialogueVicinityServices(server: AuthorityServer, player: AuthorityEntity, draft: ScriptTransactionDraft, token: object) { return _M._m_assertSourceDialogueVicinityServices(this, server, player, draft, token) }
  /**4B3D90 for the actual controlled PC. Retail440FF0's TIG window is
   * replaced explicitly by the server's approved interest-region policy.
   * Current Ground/Reference, Social, Resource and reaction owners supply
   * every reached operand; this decision grants no combat-mode write. */
  canNativeDialoguePlayerExitCombat(server: AuthorityServer, native: AuthorityOriginalAttackNative, player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_canNativeDialoguePlayerExitCombat(this, server, native, player, draft) }
  _p_canDialoguePlayerExitCombat(server: AuthorityServer, player: AuthorityEntity, draft: ScriptTransactionDraft, native: AuthorityOriginalAttackNative | null, sourceToken: object | null) { return _M._m__p_canDialoguePlayerExitCombat(this, server, player, draft, native, sourceToken) }
  /** Independent player-side owners. The caller still owes NPC admission,
   * DLG preparation and the rest of567460; these operations mint no page. */
  prepareSourceDialoguePlayerInterruption(server: AuthorityServer, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareSourceDialoguePlayerInterruption(this, server, player, speaker, draft) }
  _p_prepareSourcePlayerInterruption(player: AuthorityEntity, draft: ScriptTransactionDraft, review: () => void, walking: (token: object) => void) { return _M._m__p_prepareSourcePlayerInterruption(this, player, draft, review, walking) }
  sourceDialogueWalkingClaim(owner: AuthorityOriginalPcMotion, token: object, draft: ScriptTransactionDraft) { return _M._m_sourceDialogueWalkingClaim(this, owner, token, draft) }
  sourceDialoguePcMotionOwners(owner: AuthorityOriginalPcMotion, draft?: ScriptTransactionDraft) { return _M._m_sourceDialoguePcMotionOwners(this, owner, draft) }
  requestSourceDialoguePlayerTurn(server: AuthorityServer, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_requestSourceDialoguePlayerTurn(this, server, player, speaker, draft) }
  /**567460's actual player424070(3,0,1). The opening coordinator must first
   * complete liveness, speaker admission, combat-exit eligibility and DLG
   * preparation. This operation grants neither a page nor a facing write. */
  prepareNativeDialoguePlayerInterruption(server: AuthorityServer, native: AuthorityOriginalAttackNative, player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareNativeDialoguePlayerInterruption(this, server, native, player, draft) }
  _p_prepareDialoguePlayerInterruption(player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_prepareDialoguePlayerInterruption(this, player, draft) }
  /**441B20 ->433440 for the real controlled PC and declared speaker. It
   * queues goal53; no instantaneous pose or public direction is substituted. */
  requestNativeDialoguePlayerTurn(server: AuthorityServer, native: AuthorityOriginalAttackNative, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_requestNativeDialoguePlayerTurn(this, server, native, player, speaker, draft) }
  _p_requestDialoguePlayerTurn(player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_requestDialoguePlayerTurn(this, player, speaker, draft) }
  prepareSourceDialogueActors(server: AuthorityServer, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareSourceDialogueActors(this, server, player, speaker, draft) }
  prepareSourceDialogueSpeechFacing(server: AuthorityServer, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareSourceDialogueSpeechFacing(this, server, speaker, listener, draft) }
  /**567460's ordered actor preparation, after the opening owner has prepared
   * its actual DLG/application. No page/session permission is produced here.
   * Reached concealment effects still require their defining Source writers. */
  prepareNativeDialogueActors(server: AuthorityServer, native: AuthorityOriginalAttackNative, player: AuthorityEntity, speaker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareNativeDialogueActors(this, server, native, player, speaker, draft) }
  /**568540's physical speaker prelude for the actual declared NPC and PC.
   * The private page/bubble/audio owner remains responsible for presentation;
   * this stages only the original dead/header8/interruption/queued-turn order. */
  prepareNativeDialogueSpeechFacing(server: AuthorityServer, native: AuthorityOriginalAttackNative, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_prepareNativeDialogueSpeechFacing(this, server, native, speaker, listener, draft) }
  sourcePcTurnMotionClaim(motion: AuthorityOriginalPcMotion, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcTurnMotionClaim(this, motion, token, draft) }
  _p_pcTurnContext(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, c: OriginalAttackGoalContext, external?: PcAttackCancellation) { return _M._m__p_pcTurnContext(this, w, row, draft, c, external) }
  _p_stepPcTurn(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) { return _M._m__p_stepPcTurn(this, w, row, draft, external) }
  _p_cancelPcTurnCell(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_cancelPcTurnCell(this, w, row, draft) }
  /** Read the actual original4AAB00 state. A saved focus is observation only;
   * construction still requires the paired Server/Native and a live draft. */
  nativeFightFocus(server: AuthorityServer, native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) { return _M._m_nativeFightFocus(this, server, native, draft) }
  /** Hybrid AI's provoked fighting action, using the real ordinary Native
   * request owner. This is not a forged animation callback or a KOS query. */
  requestNativeRetaliation(server: AuthorityServer, native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_requestNativeRetaliation(this, server, native, draft) }
  sourceCombatState(draft?: ScriptTransactionDraft) { return _M._m_sourceCombatState(this, draft) }
  stageSourceCombat(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, field: OriginalSourceCombatWrite, value: number, draft: ScriptTransactionDraft) { return _M._m_stageSourceCombat(this, native, token, field, value, draft) }
  /** PC metadata remains owned by the PC capture. The NPC's sealed ART
   * catalog is never widened merely because its target is a Human PC. */
  /** Native selectAttack may draw the recovering PC without changing its
   * current frame. The actual common allocation, not an animation number,
   * supplies the retained body identity for the canonical word owner. */
  _p_pcCombatEntryBody(w: AnimationWork, aid: number) { return _M._m__p_pcCombatEntryBody(this, w, aid) }
  sourceAttackPcCombatArt(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, aid: number, draft: ScriptTransactionDraft) { return _M._m_sourceAttackPcCombatArt(this, native, token, aid, draft) }
  sourcePcAidWriteClaim(owner: AuthorityOriginalCurrentAid, native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_sourcePcAidWriteClaim(this, owner, native, token, draft) }
  stageSourcePcCombatAid(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, aid: number, draft: ScriptTransactionDraft) { return _M._m_stageSourcePcCombatAid(this, native, token, aid, draft) }
  /** Actual existing CurrentAid owner identity only, available before Native
   * pairing. This grants no actor enrollment, word value or setter permission. */
  sourceAttackCurrentAidOwner(): AuthorityOriginalCurrentAid {
    return this._p_scope().owned.aid
  }
  nativePcAidRestoreReading(owner: AuthorityOriginalCurrentAid, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_nativePcAidRestoreReading(this, owner, generation, phase) }
  nativePcFateRestoreReading(owner: AuthorityOriginalSpellHealModifiers, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_nativePcFateRestoreReading(this, owner, generation, phase) }
  nativePcMotionRestoreReading(owner: AuthorityOriginalPcMotion, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_nativePcMotionRestoreReading(this, owner, generation, phase) }
  /** One real Source producer and one shared physical Attack payload. Pairing
   * alone exposes no script/public attack action and changes no save shape. */
  bindSourceAttack(native: AuthorityOriginalAttackNative, server: AuthorityServer) { return _M._m_bindSourceAttack(this, native, server) }
  attackPayloadOwners(payload: AuthorityOriginalAttackPayload) { return _M._m_attackPayloadOwners(this, payload) }
  /** Last no-provider close after actual Input suppliers have returned. The
   * genuine full Source/Reference/AI review must precede this metadata fence. */
  assertSourceAttackNativeMetadata(native: AuthorityOriginalAttackNative) { return _M._m_assertSourceAttackNativeMetadata(this, native) }
  /** Actual selected restore owners, including the distinct healer Source
   * target. A caller-supplied target or saved actor ID cannot select this tuple. */
  sourceAttackRestoreOwners(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackRestoreOwners(this, native) }
  /** The Native factory, CurrentAid and raw Source light owner already agree
   * before this startup-only enrollment can append an FX recipient. */
  nativeDamageActorEnrollment(pool: AuthorityEyeCandyPool, grant: object, content: OriginalAnimEyeCandyContent) { return _M._m_nativeDamageActorEnrollment(this, pool, grant, content) }
  _p_damageActor(id: string) { return _M._m__p_damageActor(this, id) }
  sourceAttackOwnedOverlayBits(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity) { return _M._m_sourceAttackOwnedOverlayBits(this, inputs, actor) }
  assertDamageOverlayBinding(pool: AuthorityEyeCandyPool, grant: object, content: OriginalAnimEyeCandyContent): void { this._p_assertDamageOverlayBinding(pool, grant, content) } assertDamageOverlayActor(pool: AuthorityEyeCandyPool, grant: object, actor: AuthorityEntity, effectId: string, definitionId: number, foreIndex: number, prefix: 'before' | 'current' | 'restore') { return _M._m_assertDamageOverlayActor(this, pool, grant, actor, effectId, definitionId, foreIndex, prefix) }
  damageOverlayRestoreReading(pool: AuthorityEyeCandyPool, grant: object, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_damageOverlayRestoreReading(this, pool, grant, generation, phase) }
  publishDamageOverlayRestore(pool: AuthorityEyeCandyPool, grant: object, generation: AuthorityOriginalSourceRestoreGeneration) { return _M._m_publishDamageOverlayRestore(this, pool, grant, generation) }
  _p_assertDamageOverlayBinding(pool: AuthorityEyeCandyPool, grant: object, content: OriginalAnimEyeCandyContent) { return _M._m__p_assertDamageOverlayBinding(this, pool, grant, content) }
  damageOverlayClaim(pool: AuthorityEyeCandyPool, grant: object, draft: ScriptTransactionDraft) { return _M._m_damageOverlayClaim(this, pool, grant, draft) }
  _p_assertDamageCell(cell: DamageCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertDamageCell(this, cell, cells) }
  _p_damageContext(work: AnimationWork, cell: DamageCell, draft: ScriptTransactionDraft, context?: OriginalDamageAnimationContext) { return _M._m__p_damageContext(this, work, cell, draft, context) }
  _p_allocateDamageEffect(work: AnimationWork, request: OriginalDamageAnimFxRequest, draft: ScriptTransactionDraft, review: () => void) { return _M._m__p_allocateDamageEffect(this, work, request, draft, review) }
  _p_primaryGoalSlots(work: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_primaryGoalSlots(this, work, actor, draft) }
  _p_afterPrimaryDamageInterrupt(work: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft, validate: () => void) { return _M._m__p_afterPrimaryDamageInterrupt(this, work, actor, draft, validate) }
  /** Original4234F0/423300 views of the actual PC's current common slots.
   * Numeric results grant no cleanup role; each payload and allocation is
   * joined again before inspecting its native flags and ROOT header. */
  _p_pcDamageGoalSlots(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_pcDamageGoalSlots(this, w, draft) }
  /**4B3F50/4B3F80's real CanAct false return on an impacted unconscious PC.
   * Reaching the transport, flag, ART or music tail still needs its own owner. */
  _p_unconsciousPcImpactCombatEntry(w: AnimationWork, draft: ScriptTransactionDraft, validate: () => void) { return _M._m__p_unconsciousPcImpactCombatEntry(this, w, draft, validate) }
  /** Read actual physical PC slots; each payload retains its defining owner.
   * A selected damage callback alone may supply its real post-cleanup view. */
  _p_pcGoalSlots(w: AnimationWork | null, draft: ScriptTransactionDraft, damage?: Readonly<{ cell: DamageCell; state: DamageCell['state'] }>) { return _M._m__p_pcGoalSlots(this, w, draft, damage) }
  _p_afterPcDamageInterrupt(w: AnimationWork, cell: DamageCell, draft: ScriptTransactionDraft, validate: () => void) { return _M._m__p_afterPcDamageInterrupt(this, w, cell, draft, validate) }
  _p_stepDamageEffect(work: AnimationWork, cell: DamageCell, draft: ScriptTransactionDraft) { return _M._m__p_stepDamageEffect(this, work, cell, draft) }
  _p_releaseDamageAllocations(work: AnimationWork, published: boolean) { return _M._m__p_releaseDamageAllocations(this, work, published) }
  sourceDamageStatus(native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) { return _M._m_sourceDamageStatus(this, native, draft) }
  /** Metadata-only identity join for the distinct Native path materializer.
   * Does not borrow Run/Speech policy or infer Scenery-goal absence. */
  sourceAttackPlanningOwners(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackPlanningOwners(this, native) }
  /** Read-only PC goal57 content. Authenticate the actual World/Server/Native
   * pair before inspecting the asset; numeric AIDs grant no animation writer,
   * scheduler cell or mutable content enrollment. Legacy v2 content refuses. */
  sourcePcStunArt(native: AuthorityOriginalAttackNative, aid: number) { return _M._m_sourcePcStunArt(this, native, aid) }
  /** Read-only death31 ART. Join the real World/Native pair before reading
   * any supplied AID. This grants neither fatal damage nor a frame writer. */
  sourcePcDeathArt(native: AuthorityOriginalAttackNative, aid: number) { return _M._m_sourcePcDeathArt(this, native, aid) }
  /** Controlled PC search identity, backed by its actual installed Server.
   * An optional Native peer contributes observations, never PC execution. */
  sourcePcPlanningOwners(parent: AuthorityEntity) { return _M._m_sourcePcPlanningOwners(this, parent) }
  captureSourceAttackPlanningServices(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_captureSourceAttackPlanningServices(this, native, capture, draft) }
  /** Native-specific read-only writer conjunct. Actual initial/current Scenery
   * arrays and flags still belong to Editor/Ground; no Run owner is borrowed. */
  assertSourceAttackSceneryGoalPolicy(native: AuthorityOriginalAttackNative) { return _M._m_assertSourceAttackSceneryGoalPolicy(this, native) }
  stageNativeRunningFatigue(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_stageNativeRunningFatigue(this, native, token, draft) }
  nativeRunningFatigueClaim(native: AuthorityOriginalAttackNative, owner: AuthorityNativeRunningFatigue, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_nativeRunningFatigueClaim(this, native, owner, token, draft) }
  sourceAttackNativeOwners(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackNativeOwners(this, native) }
  /** Metadata-only exclusive CurrentAid/native pair; no Source, value or grant. */
  assertAttackPresentationBindings(native: AuthorityOriginalAttackNative, aid: AuthorityOriginalCurrentAid, actor: AuthorityEntity, references: AuthorityRuntimeReferences) { return _M._m_assertAttackPresentationBindings(this, native, aid, actor, references) }
  assertSourceAttackInputPoseBinding(inputs: AuthorityOriginalSourceAttackInputs, native: AuthorityOriginalAttackNative, actor: AuthorityEntity) { return _M._m_assertSourceAttackInputPoseBinding(this, inputs, native, actor) }
  sourceAttackPoseProjection(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourceAttackPoseProjection(this, inputs, actor, draft) }
  peekSourceAttackPose(actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_peekSourceAttackPose(this, actor, draft) }
  stageAttackPresentation(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, expected?: 'word' | 'offset' | 'location') { return _M._m_stageAttackPresentation(this, native, token, draft, expected) }
  /** Actual server frame completion. The client consumes the committed public
   * pose; pixel clipping/redraw never supplies server movement permission. */
  stageAttackFrameInvalidation(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_stageAttackFrameInvalidation(this, native, token, draft) }
  stageAttackCrossingRefresh(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, phase: 'check' | 'refresh') { return _M._m_stageAttackCrossingRefresh(this, native, token, draft, phase) }
  sourceAttackPublicPose() { return _M._m_sourceAttackPublicPose(this) }
  hasAttackPresentation(draft: ScriptTransactionDraft) { return _M._m_hasAttackPresentation(this, draft) }
  _p_prepareAttackPresentation(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_prepareAttackPresentation(this, w, draft) }
  /** Route through the defining World to keep the Native entry module free of
   * the Editor/Casting initialization cycle. All roles come from this pair. */
  /** Construct and execute the genuine complete image here; a caller cannot
   * supply a fake .search implementation or a parallel planning budget. */
  /** Original4B7C90 returns before actor/current-action reads when5FC22C is
   * clear. This fresh Source model owns an explicit inactive gate; mode0 or
   * realtime do not imply it. No active/native-save import writer exists. */
  stopSourceAttackAction(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft,): void { animationApply(attackActionMode, this, [native, capture, draft]) } /** Resolve only the actual selected Native body's sealed Server content. * No planning snapshot is fabricated after its ordered CURRENT_AID write. */ sourceAttackWeaponEyeCandyContent(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_sourceAttackWeaponEyeCandyContent(this, native, token, draft) }
  sourceAttackMotionContent(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_sourceAttackMotionContent(this, native, capture, draft) }
  /** 4B6D70 reads actual5FC22C;4246D0 compares that result with zero.
   * Source constructor owns this gate independently of realtime/run mode. */
  sourceAttackActionMode(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_sourceAttackActionMode(this, native, capture, draft) }
  /**410060's processing/window gate is an explicit fresh authoritative-world
   * state, independent of realtime and4B6D70. No original window-mode import or
   * writer exists in this Source profile. Only the actual selected body reads. */
  sourceAttackProcessingMode(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_sourceAttackProcessingMode(this, native, capture, draft) }
  _p_projectilePresentationLights(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, owner: AuthorityProjectileBirths, draft: ScriptTransactionDraft) { return _M._m__p_projectilePresentationLights(this, native, capture, owner, draft) }
  reserveAttackProjectilePresentation(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, owner: AuthorityProjectileBirths, id: string, draft: ScriptTransactionDraft) { return _M._m_reserveAttackProjectilePresentation(this, native, capture, owner, id, draft) }
  stageAttackProjectileArt(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, presentation: AuthorityPendingProjectilePresentation, owner: AuthorityProjectileBirths, id: string, aid: number, draft: ScriptTransactionDraft) { return _M._m_stageAttackProjectileArt(this, native, capture, presentation, owner, id, aid, draft) }
  sourceAttackRangedEnvironment(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_sourceAttackRangedEnvironment(this, native, capture, draft) }
  searchSourceAttackNativePath(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, request: OriginalGreedyPathRequest | OriginalRetreatPathRequest, draft: ScriptTransactionDraft) { return _M._m_searchSourceAttackNativePath(this, native, capture, request, draft) }
  sourceAttackNativeObjectColor(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativeObjectColor(this, native, target, draft) }
  /** Reversed observer/subject pair reached by release4C8430. The ordinary
   * Editor perception owner is valid only for this actual stationary physical
   * prefix; private Native pose deltas cannot masquerade as committed geometry. */
  sourceAttackPerceptionRay(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, observer: AuthorityEntity, subject: AuthorityEntity, kind: 'sight' | 'hearing', draft: ScriptTransactionDraft) { return _M._m_sourceAttackPerceptionRay(this, native, token, observer, subject, kind, draft) }
  /** Audio admission is immutable Server metadata. Reading it after a native
   * ART write must not create a new spatial planning snapshot of the old pose. */
  sourceAttackNativeSoundPolicy(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativeSoundPolicy(this, native, draft) }
  stageNativePcDodge(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_stageNativePcDodge(this, native, token, draft) }
  /**4A9650 for a selected Source NPC release against the controlled PC. The
   * Native owner retains the actual context throughout this synchronous call;
   * neither a context image nor the World's public phase can authorize it. */
  notifyNativeAttack(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_notifyNativeAttack(this, native, token, draft) }
  _p_nativeMeleeSource(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft, operation: 'event' | 'damage' | 'effects') { return _M._m__p_nativeMeleeSource(this, native, token, draft, operation) }
  invokeNativeMeleeEvent(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_invokeNativeMeleeEvent(this, native, token, draft) }
  nativeMeleeScriptClaim(scripts: AuthorityScripts, draft: ScriptTransactionDraft) { return _M._m_nativeMeleeScriptClaim(this, scripts, draft) }
  applyNativeMeleeDamage(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_applyNativeMeleeDamage(this, native, token, draft) }
  _p_nativeMeleeItemTails(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m__p_nativeMeleeItemTails(this, native, token, draft) }
  /** The secondary NPC's own common release owns self-hit damage. Neither
   * a PC strike invocation nor the primary Native callback can mint it. */
  npcSelfMeleeDamageClaim(coordinator: AuthorityNativeNpcDamage, context: OriginalCombatContext, prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>, draft: ScriptTransactionDraft) { return _M._m_npcSelfMeleeDamageClaim(this, coordinator, context, prepared, draft) }
  /** A player critical miss retains its own selected release and original
   * victim. It cannot borrow the primary Native or an NPC damage claim. */
  pcSelfMeleeDamageOwners(coordinator: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_pcSelfMeleeDamageOwners(this, coordinator, token, draft) }
  /** Only the currently selected secondary NPC release can mint this damage
   * route. Its Input still belongs to the actual primary metadata actor. */
  npcPcMeleeDamageOwners(coordinator: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_npcPcMeleeDamageOwners(this, coordinator, token, draft) }
  nativeMeleeDamageOwners(native: AuthorityOriginalAttackNative, coordinator: import('./AuthoritySourcePcScriptDamage').default, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_nativeMeleeDamageOwners(this, native, coordinator, token, draft) }
  applyPcIncomingMeleeKnockdown(native: AuthorityOriginalAttackNative, coordinator: AuthoritySourcePcScriptDamage, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_applyPcIncomingMeleeKnockdown(this, native, coordinator, token, draft) }
  _p_applyNativeSelfMelee(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m__p_applyNativeSelfMelee(this, native, token, draft) }
  /**4A84F0/4A8570 on the actual self-hit recipient. The executing common
   * attack goal has priority3; its original early return precedes equipment,
   * injury recovery and target selection. No recurrence/heartbeat is added. */
  _p_runNativeSelfMeleeAi(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m__p_runNativeSelfMeleeAi(this, native, token, draft) }
  nativeSelfMeleeCombatClaim(scripts: AuthorityScripts, draft: ScriptTransactionDraft) { return _M._m_nativeSelfMeleeCombatClaim(this, scripts, draft) }
  nativeSelfMeleeDamageClaim(native: AuthorityOriginalAttackNative, owner: AuthorityNativeRunningFatigue, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_nativeSelfMeleeDamageClaim(this, native, owner, token, draft) }
  renderNativeMeleeHit(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_renderNativeMeleeHit(this, native, token, draft) }
  sourceAttackNativePcDodge(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativePcDodge(this, native, target, draft) }
  /** Controlled-PC facts from its own Source/effect/progression owner. This
   * does not borrow the NPC Native pair or admit an item-use common goal. */
  sourcePcLockpickSkill(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourcePcLockpickSkill(this, parent, draft) }
  /** PC-owned425BF0/4257E0 facts, not a search or motion grant. No NPC Native
   * capture/AI packet can supply this reader's controlled actor or stats. */
  sourcePcPathParameters(parent: AuthorityEntity, flags: number, mode: 0 | 1, draft: ScriptTransactionDraft) { return _M._m_sourcePcPathParameters(this, parent, flags, mode, draft) }
  /** PC-owned attack inputs. This read grants no common slot, pose or damage
   * mutation. A future strike callback must consume the genuine World again;
   * copying this numeric result cannot replace its Source or inventory owner. */
  sourcePcUnarmedAttackParameters(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourcePcUnarmedAttackParameters(this, parent, draft) }
  _p_sourcePcMeleeParameters(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_sourcePcMeleeParameters(this, parent, draft) }
  hasSourcePcDaggerArt(): boolean {
    return !this._p_sourceAttack && !!this._p_pcMotionContent && hasOriginalPcDaggerAttackArt(this._p_pcMotionContent)
  }
  pcCombatModeStatus(parent: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_pcCombatModeStatus(this, parent, draft) }
  /** Actual4B3F50/4B3F20 from a player command. It owns its PC word claim and
   * common idle allocation; the observed NPC provides no execution authority. */
  setPcCombatMode(parent: AuthorityEntity, enabled: boolean, draft: ScriptTransactionDraft) { return _M._m_setPcCombatMode(this, parent, enabled, draft) }
  assertPcCombatCommandBinding(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_assertPcCombatCommandBinding(this, owner, token, draft) }
  assertPcCombatCommandServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcCombatCommandServices(this, parent, draft) }
  /** Actual post-startup PC factory, independent of an observed NPC. */
  bindPcCombatServer(server: AuthorityServer) { return _M._m_bindPcCombatServer(this, server) }
  _p_pcCombatOwners() { return _M._m__p_pcCombatOwners(this) }
  pcCombatInputOwners() { return _M._m_pcCombatInputOwners(this) }
  pcCombatCommandMotion(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_pcCombatCommandMotion(this, owner, token, draft) }
  assertPcFidgetServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcFidgetServices(this, parent, draft) }
  assertPcKnockdownServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcKnockdownServices(this, parent, draft) }
  sourcePcCombatCommandAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcCombatCommandAidClaim(this, owner, token, draft) }
  _p_stagePcCombatCommandAid(aid: number, draft: ScriptTransactionDraft) { return _M._m__p_stagePcCombatCommandAid(this, aid, draft) }
  /** Original4352C0 construction. The real PC, its resources, References and
   * common allocator own this path and its later event-driven callbacks;
   * the selected NPC Native/Input pair supplies no permission here. */
  requestPcItemUse(parent: AuthorityEntity, item: ItemEntity | null, target: AuthorityEntity | null, skill: number, adjustment: number, draft: ScriptTransactionDraft) { return _M._m_requestPcItemUse(this, parent, item, target, skill, adjustment, draft) }
  _p_preparePcActionGoal(w: AnimationWork, parent: AuthorityEntity, goal: 4 | 7 | 18 | 40, draft: ScriptTransactionDraft) { return _M._m__p_preparePcActionGoal(this, w, parent, goal, draft) }
  _p_assertPcActionConstructorPose(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_assertPcActionConstructorPose(this, w, draft) }
  _p_arbitratePcAction(w: AnimationWork, parent: AuthorityEntity, priority: number, secondary: number, forced: 0 | 1, draft: ScriptTransactionDraft) { return _M._m__p_arbitratePcAction(this, w, parent, priority, secondary, forced, draft) }
  /** Original4341C0 Walk and433C80 RunTo from the actual PC. Request
   * construction and selected movement callbacks retain separate invocations. */
  _p_pcFatigueOwners(native: AuthorityOriginalAttackNative | null) { return _M._m__p_pcFatigueOwners(this, native) }
  _p_pcMovementFatigue(w: AnimationWork, payload: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft, value: number, review: () => void) { return _M._m__p_pcMovementFatigue(this, w, payload, c, draft, value, review) }
  pcRunningFatigueClaim(native: AuthorityOriginalAttackNative | null, owner: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_pcRunningFatigueClaim(this, native, owner, token, draft) }
  /**45D5A0's ordered tail, owned by the actual absolute setter. A running
   * caller marks its current frame; external requests clean noncurrent cells.
   * The caller keeps the original callback on the stack until it returns. */
  assertPcUnconsciousClock(motion: AuthorityOriginalPcMotion, native: AuthorityOriginalAttackNative | null, draft: ScriptTransactionDraft) { return _M._m_assertPcUnconsciousClock(this, motion, native, draft) }
  pcFatigueOperation(native: AuthorityOriginalAttackNative | null, owner: AuthoritySourcePcScriptDamage, token: object, operation: AuthorityPcFatigueOperation, draft: ScriptTransactionDraft) { return _M._m_pcFatigueOperation(this, native, owner, token, operation, draft) }
  /**4B58C0's final4B80E0 returns before changing accounting when the
   * genuine local-turn owner is inactive. No numeric caller grants this read. */
  pcHealingTail(native: AuthorityOriginalAttackNative | null, owner: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_pcHealingTail(this, native, owner, token, draft) }
  /**4B4390 changes FT without calling434DE0. An actual retained62 can
   * observe the positive FT at42E460 and replace its frame with63. A retired
   * prone body needs a separate original wake owner; no new goal is issued. */
  assertPcDamageWakeBody(native: AuthorityOriginalAttackNative, owner: AuthoritySourcePcScriptDamage, draft: ScriptTransactionDraft) { return _M._m_assertPcDamageWakeBody(this, native, owner, draft) }
  /**45E610 and4B58C0 call434DE0 after a genuine positive transition. */
  requestPcRecoveryGetUp(native: AuthorityOriginalAttackNative | null, owner: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_requestPcRecoveryGetUp(this, native, owner, token, draft) }
  requestPcMove(parent: AuthorityEntity, location: OriginalNativeMoveLocation, value: number, run: boolean, draft: ScriptTransactionDraft) { return _M._m_requestPcMove(this, parent, location, value, run, draft) }
  pcMoveStatus(parent: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_pcMoveStatus(this, parent, draft) }
  _p_cancelPcMoveCell(w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_cancelPcMoveCell(this, w, before, draft) }
  requestPcAttack(parent: AuthorityEntity, target: AuthorityEntity | null, sound: number, draft: ScriptTransactionDraft) { return _M._m_requestPcAttack(this, parent, target, sound, draft) }
  assertPcAttackRequestServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcAttackRequestServices(this, parent, draft) }
  assertPcStrikeServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcStrikeServices(this, parent, draft) }
  /** External44E2C0 has no selected PC event. Retain its actual allocation,
   * request, Work and Draft instead of borrowing an event execution claim. */
  _p_pcAttackCancellationContext(external: PcAttackCancellation, w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_pcAttackCancellationContext(this, external, w, row, draft) }
  assertPcStrikeCleanupServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcStrikeCleanupServices(this, parent, draft) }
  _p_assertPcStrikeExecution(parent: AuthorityEntity, draft: ScriptTransactionDraft): void { animationApply(this._p_pcStrikeInvocation?.external ? pcStrikeCleanupServices : pcStrikeServices, this, [ parent, draft, ]) } /** Actual attack, permitted idle and separately owned foreground effects. This projection * grants no effect interruption; its payload, actor, Reference and common * allocation are checked before new-action admission or cancellation. */ _p_pcActionGoalSlots(primary: PcActionCell | undefined, cells: readonly OriginalAnimationCellView[], damage: readonly DamageCell[], fidgets?: readonly FidgetCell[]) { return _M._m__p_pcActionGoalSlots(this, primary, cells, damage, fidgets) }
  /** Native44E4D0(type=actual attack ROOT, replacement=-1) at a command boundary.
   * An accepted PC event must finish first; the command coordinator must wait
   * for it rather than claiming that suspended execution as an external call. */
  cancelPcAttack(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_cancelPcAttack(this, parent, draft) }
  /** Shared defining reverse cleanup AFTER its caller's actual priority
   * arbitration. This helper performs no new request/type/priority scan. */
  _p_cancelPcAttackCell(w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_cancelPcAttackCell(this, w, before, draft) }
  sourcePcStrikeAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcStrikeAidClaim(this, owner, token, draft) }
  _p_stagePcStrikeWord(aid: number, draft: ScriptTransactionDraft) { return _M._m__p_stagePcStrikeWord(this, aid, draft) }
  /** Genuine PC18/19 execution. Unimplemented reached operations fail inside
   * the transaction; no NPC execution token or copied combat input is used. */
  _p_stepPcStrike(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) { return _M._m__p_stepPcStrike(this, w, row, draft, external) }
  _p_executePcStrike(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external: PcAttackCancellation | undefined, targetRead: AuthoritySourceDefenderReadScope | null) { return _M._m__p_executePcStrike(this, w, row, draft, external, targetRead) }
  /** Private command admission never borrows a selected strike callback.
   * The retained original action decides when its target is in strike range. */
  pcCombatIntentionStatus(parent: AuthorityEntity, draft: ScriptTransactionDraft, admitNextAttack = true, selected?: AuthorityEntity) { return _M._m_pcCombatIntentionStatus(this, parent, draft, admitNextAttack, selected) }
  assertPcCombatIntentionServices(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcCombatIntentionServices(this, parent, draft) }
  assertPcRelocationIdle(parent: AuthorityEntity, motion: AuthorityOriginalPcMotion) { return _M._m_assertPcRelocationIdle(this, parent, motion) }
  pcAttackRequestStatus(parent: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_pcAttackRequestStatus(this, parent, draft) }
  pcStrikeDamageClaim(coordinator: AuthorityNativeNpcDamage, context: OriginalCombatContext, prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>, draft: ScriptTransactionDraft) { return _M._m_pcStrikeDamageClaim(this, coordinator, context, prepared, draft) }
  pcStrikeReleaseStatus(parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_pcStrikeReleaseStatus(this, parent, draft) }
  pcStrikeExperienceClaim(progression: CharacterProgression, token: object, draft: ScriptTransactionDraft) { return _M._m_pcStrikeExperienceClaim(this, progression, token, draft) }
  _p_releaseIndependentNpcMelee(target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_releaseIndependentNpcMelee(this, target, draft) }
  assertIndependentNpcMelee(target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    check(!this._p_sourceAttack, 'actual independent PC strike release required')
    this._p_assertPcStrikeTarget(target, draft)
  }
  assertPcStrikeDodge(target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcStrikeDodge(this, target, draft) }
  _p_assertPcStrikeTarget(target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_assertPcStrikeTarget(this, target, draft) }
  _p_releasePcStrike(w: AnimationWork, row: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft) { return _M._m__p_releasePcStrike(this, w, row, c, draft) }
  /** Exact shared44D520 insertion/capture path for genuine PC18/40 requests. */
  _p_registerPcAction(w: AnimationWork, parent: AuthorityEntity, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft) { return _M._m__p_registerPcAction(this, w, parent, data, draft) }

  _p_assertPcAction(row: PcActionCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertPcAction(this, row, cells) }
  /** Shared original11/12 callbacks. Each call retains its defining action,
   * frame, World and draft; no copied Portal handle grants Use permission. */
  _p_pcActionPortalCallbacks(w: AnimationWork, payload: PcActionCell, draft: ScriptTransactionDraft, validate: (c: OriginalAttackGoalContext) => void, pins: () => PcActionCell['pins'], geometry: () => AuthorityOriginalNpcPlanningReservation) { return _M._m__p_pcActionPortalCallbacks(this, w, payload, draft, validate, pins, geometry) }

  _p_pcActionVaultCallbacks(w: AnimationWork, payload: PcActionCell, draft: ScriptTransactionDraft, validate: (c: OriginalAttackGoalContext) => void) { return _M._m__p_pcActionVaultCallbacks(this, w, payload, draft, validate) }
  /** Physical common61/14 service. Only defining World callbacks can mint its
   * call-local token; action, common cell and transaction remain distinct. */
  _p_stepPcActionMotion(w: AnimationWork, payload: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft, begin: boolean | 'vault' | 'turn', cleanup: boolean, validate: (c: OriginalAttackGoalContext) => void) { return _M._m__p_stepPcActionMotion(this, w, payload, c, draft, begin, cleanup, validate) }
  /** One genuine common event micro-boundary. Original40/8 control and path
   * planning are installed first; reached motion/skill/cleanup operations still
   * report their exact missing callback instead of fabricating success. */
  _p_stepPcItemUse(w: AnimationWork, payload: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) { return _M._m__p_stepPcItemUse(this, w, payload, draft, external) }
  _p_releasePcActions(w: AnimationWork, published: boolean) { return _M._m__p_releasePcActions(this, w, published) }
  pcItemUseStatus(parent: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_pcItemUseStatus(this, parent, draft) }
  sourceAttackNativeUseFate(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, target: AuthorityEntity, choice: 2 | 3, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativeUseFate(this, native, token, target, choice, draft) }
  sourcePcFateState(parent: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_sourcePcFateState(this, parent, draft) }
  /** Internal authoritative command port. Client commands/UI and selected
   * flag checkpoint serialization are subsequent integration work. */
  sourcePcFateCommand(parent: AuthorityEntity, choice: OriginalFateChoice, operation: 'select' | 'cancel', draft: ScriptTransactionDraft) { return _M._m_sourcePcFateCommand(this, parent, choice, operation, draft) }
  stageAttackNativeObjectColor(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft, before: Readonly<{ word: number; color: number | null }>, after: Readonly<{ word: number; color: number | null }>) { return _M._m_stageAttackNativeObjectColor(this, native, target, draft, before, after) }
  sourceAttackNativeLightAmbient(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativeLightAmbient(this, native, draft) }
  sourceAttackNativePointLight(native: AuthorityOriginalAttackNative, target: AuthorityEntity, targetLocation: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativePointLight(this, native, target, targetLocation, draft) }
  sourceAttackNativeRay(native: AuthorityOriginalAttackNative, target: AuthorityEntity, targetLocation: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft) { return _M._m_sourceAttackNativeRay(this, native, target, targetLocation, draft) }
  _p_attackRow(payload: AuthorityOriginalAttackPayload) { return _M._m__p_attackRow(this, payload) }
  assertAttackPayloadCurrent(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft, phase: string) { return _M._m_assertAttackPayloadCurrent(this, payload, draft, phase) }
  /** Private common Work identity only. Capture does not schedule, reserve
   * a budget or extend a callback token; no actor operation is granted. */
  captureAttackWorldWork(payload: AuthorityOriginalAttackPayload, scheduler: AuthorityOriginalAttackSchedulerWork, draft: ScriptTransactionDraft) { return _M._m_captureAttackWorldWork(this, payload, scheduler, draft) }
  assertAttackWorldWork(cap: AuthorityOriginalAttackWorldWorkStamp, payload: AuthorityOriginalAttackPayload, scheduler: AuthorityOriginalAttackSchedulerWork, draft: ScriptTransactionDraft, rewound: boolean) { return _M._m_assertAttackWorldWork(this, cap, payload, scheduler, draft, rewound) }
  releaseAttackWorldWork(cap: AuthorityOriginalAttackWorldWorkStamp): void { animationApply(animationWeakDelete, this._p_attackWorldWorkStamps, [cap]) } /** An early participant can fail before the finalized World participant * starts. Prove the actual common receipt and every retained roster still * belong to their original prefix; this is distinct from completed undo. */ assertAttackWorldWorkUninstalled(cap: AuthorityOriginalAttackWorldWorkStamp, payload: AuthorityOriginalAttackPayload, scheduler: AuthorityOriginalAttackSchedulerWork, draft: ScriptTransactionDraft) { return _M._m_assertAttackWorldWorkUninstalled(this, cap, payload, scheduler, draft) }
  attackSchedulerWork(payload: AuthorityOriginalAttackPayload, draft: ScriptTransactionDraft) { return _M._m_attackSchedulerWork(this, payload, draft) }
  attackCommonGoal(payload: AuthorityOriginalAttackPayload, id: string, draft: ScriptTransactionDraft) { return _M._m_attackCommonGoal(this, payload, id, draft) }
  _p_findFidget(records: readonly FidgetCell[], key: OriginalAnimationCellKey): FidgetCell | undefined {
    for (let i = 0; i < records.length; i++) if (records[i]!.common.key === key) return records[i]
  }
  _p_assertPortalDoorOwner(doors: DoorInteractions) { return _M._m__p_assertPortalDoorOwner(this, doors) }
  assertPortalDoorOwner(doors: DoorInteractions): void { this._p_assertPortalDoorOwner(doors) } /** Callback-free canonical scalar projection. The Door/Ground readers own * their allocation/source proofs; this peeks only committed instance data. */ portalFrame(doors: DoorInteractions, entity: AuthorityEntity) { return _M._m_portalFrame(this, doors, entity) }
  portalFrameProjections(doors: DoorInteractions, draft: ScriptTransactionDraft) { return _M._m_portalFrameProjections(this, doors, draft) }
  _p_reviewPortal(p: NativePortalRecord) { return _M._m__p_reviewPortal(this, p) }
  /** SCR88 ->4EEF80 ->4F08F0. Uses the same instance-owned frame/flag words
   * as scheduled Portal tasks, without allocating or interrupting a task. */
  readScriptPortalAid(scripts: AuthorityScripts, id: string, draft: ScriptTransactionDraft) { return _M._m_readScriptPortalAid(this, scripts, id, draft) }
  toggleScriptPortalFrames(scripts: AuthorityScripts, id: string, draft: ScriptTransactionDraft) { return _M._m_toggleScriptPortalFrames(this, scripts, id, draft) }
  _p_portalImages(records: readonly NativePortalRecord[], cells: readonly OriginalAnimationCellView[]) { return _M._m__p_portalImages(this, records, cells) }
  queueSourcePortal(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_queueSourcePortal(this, native, token, draft) }
  _p_queuePortalFromFrame(w: AnimationWork, frame: OriginalAttackGoalFrame, draft: ScriptTransactionDraft) { return _M._m__p_queuePortalFromFrame(this, w, frame, draft) }
  /** Scalar operands for the actual Use/MoveNear callback. Type/LOCATION and
   * flags do not require a population-wide collision image. This reservation
   * grants no collision query, permission, Source target role or writer. */
  sourcePortalOperands(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_sourcePortalOperands(this, native, token, draft) }
  sourcePortalCanClose(native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_sourcePortalCanClose(this, native, token, draft) }
  _p_stepPortal(w: AnimationWork, p: NativePortalRecord, payload: NativePortalCell, draft: ScriptTransactionDraft) { return _M._m__p_stepPortal(this, w, p, payload, draft) }
  pcCorpseCleanup(owner: AuthorityOriginalPcCorpse, operation: PcCorpseOperation, draft: ScriptTransactionDraft) { return _M._m_pcCorpseCleanup(this, owner, operation, draft) }
  assertPcCorpseAidRegistration(owner: AuthorityOriginalPcCorpse, aid: AuthorityOriginalCurrentAid, generation: AuthorityOriginalSourceRestoreGeneration, draft: ScriptTransactionDraft) { return _M._m_assertPcCorpseAidRegistration(this, owner, aid, generation, draft) }
  pcCorpseOwner() { return _M._m_pcCorpseOwner(this) }
  bindNpcDestruction(server: import('./AuthorityServer').AuthorityServer, owner: AuthorityOriginalNpcDestruction, actors: readonly NpcDestructionActor[]) { return _M._m_bindNpcDestruction(this, server, owner, actors) }
  npcDestructionRoster(server: import('./AuthorityServer').AuthorityServer) { return _M._m_npcDestructionRoster(this, server) }
  assertNpcDestructionRoster(server: import('./AuthorityServer').AuthorityServer, actors: readonly NpcDestructionActor[]) { return _M._m_assertNpcDestructionRoster(this, server, actors) }
  npcDestructionCleanup(owner: AuthorityOriginalNpcDestruction, operation: NpcDestructionOperation, draft: ScriptTransactionDraft, pc?: string) { return _M._m_npcDestructionCleanup(this, owner, operation, draft, pc) }
  npcCorpseOwner() { return _M._m_npcCorpseOwner(this) }
  npcCorpseCleanup(owner: AuthorityOriginalNpcCorpse, operation: NpcCorpseOperation, draft: ScriptTransactionDraft, pc?: string) { return _M._m_npcCorpseCleanup(this, owner, operation, draft, pc) }
  assertNpcCorpseAidRegistration(owner: AuthorityOriginalNpcCorpse, aid: AuthorityOriginalCurrentAid, generation: AuthorityOriginalSourceRestoreGeneration, draft: ScriptTransactionDraft) { return _M._m_assertNpcCorpseAidRegistration(this, owner, aid, generation, draft) }
  /**4B4320/435BD0 under the caller's actual post-interrupt lease. A selected
   * damage tail can observe an existing compatible goal; constructing a new
   * one additionally requires completed physical retirement. */
  _p_afterNpcAnimationInterrupt(w: AnimationWork, actor: AuthorityEntity, read: AuthorityOriginalSourceAttackReadScope, draft: ScriptTransactionDraft, selected: () => void, missing: (name: string) => (...args: unknown[]) => never) { return _M._m__p_afterNpcAnimationInterrupt(this, w, actor, read, draft, selected, missing) }
  _p_npcFidgetContext(w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, c?: OriginalFidgetGoalContext, external?: NpcFidgetInterruption) { return _M._m__p_npcFidgetContext(this, w, f, draft, c, external) }
  _p_stepNpcFidget(w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, external?: NpcFidgetInterruption) { return _M._m__p_stepNpcFidget(this, w, f, draft, external) }
  /** Ordinary4B3F20 on the separately declared defender. The projectile death
   * prefix calls the same adapter with its existing consumed Input lease. */
  leaveDefenderCombatMode(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_leaveDefenderCombatMode(this, native, draft) }
  _p_leaveDefenderCombatMode(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope, validate: () => void) { return _M._m__p_leaveDefenderCombatMode(this, native, draft, read, validate) }
  readDefenderCombatExitWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderCombatExitWordClaim(this, owner, grant, draft) }
  _p_interruptDefenderExitFidget(w: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft, validate: () => void) { return _M._m__p_interruptDefenderExitFidget(this, w, actor, draft, validate) }
  acceptsDefenderCombatExitWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsDefenderCombatExitWordRead(this, inputs, actor, draft, observed, current) }
  /**45DA20 for the separately declared defender, within its actual projectile
   * damage frame. All default operations must finish before Resources accepts
   * dead HP; an unsupported reached operation poisons that same draft. */
  processNpcDeath(native: AuthorityOriginalAttackNative, coordinator: AuthorityNativeNpcDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_processNpcDeath(this, native, coordinator, token, draft) }
  _p_interruptDefenderForDeath(w: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope, validate: () => void) { return _M._m__p_interruptDefenderForDeath(this, w, actor, draft, read, validate) }
  npcDeathTurnClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_npcDeathTurnClaim(this, owner, grant, draft) }
  acceptsNpcDeathTurnRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsNpcDeathTurnRead(this, inputs, actor, draft, observed, current) }
  _p_registerNpcDeath(w: AnimationWork, actor: AuthorityEntity, animation: number, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope, validate: () => void) { return _M._m__p_registerNpcDeath(this, w, actor, animation, draft, read, validate) }
  _p_npcDeathCalendar() { return _M._m__p_npcDeathCalendar(this) }
  _p_npcDeathTerrain() { return _M._m__p_npcDeathTerrain(this) }
  _p_assertNpcDeath(f: DeathCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertNpcDeath(this, f, cells) }
  _p_npcDeathContext(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft, c?: OriginalDeathGoalContext) { return _M._m__p_npcDeathContext(this, w, f, draft, c) }
  _p_stageNpcDeathWord(w: AnimationWork, f: DeathCell, c: OriginalDeathGoalContext, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope, operation: 'select' | 'begin' | 'advance' | 'cleanup', aid: number) { return _M._m__p_stageNpcDeathWord(this, w, f, c, draft, read, operation, aid) }
  readDefenderDeathWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderDeathWordClaim(this, owner, grant, draft) }
  acceptsDefenderDeathWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsDefenderDeathWordRead(this, inputs, actor, draft, observed, current) }
  _p_stepNpcDeath(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) { return _M._m__p_stepNpcDeath(this, w, f, draft) }
  _p_releaseNpcDeaths(w: AnimationWork, published: boolean): void {
    if (!published) for (const row of w.newNpcDeaths) this._p_disposeActorPlanningAllocation(row)
    w.newNpcDeaths.length = 0
  }
  _p_applyNpcDeathBlood(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) { return _M._m__p_applyNpcDeathBlood(this, w, f, draft) }
  npcDeathStatus(native: AuthorityOriginalAttackNative) { return _M._m_npcDeathStatus(this, native) }
  validateNpcDeathQueues(draft: ScriptTransactionDraft) { return _M._m_validateNpcDeathQueues(this, draft) }
  dispatchNpcCombatFocus(event: Readonly<ScriptCombatFocusEvent>, draft: ScriptTransactionDraft) { return _M._m_dispatchNpcCombatFocus(this, event, draft) }
  discardNpcCombatFocus(event: Readonly<ScriptCombatFocusEvent>, draft: ScriptTransactionDraft) { return _M._m_discardNpcCombatFocus(this, event, draft) }
  /** Only the two authenticated type26 host-event paths above may append a
   * focus-only transition. Registration can join this exact private chain
   * after an earlier due focus callback in the same corpse-expiry frame. */
  _p_completeNpcFocus(work: AnimationWork, before: NpcDeathRuntime, requests: readonly NpcDeathRuntime['focusRequests'][number][]) { return _M._m__p_completeNpcFocus(this, work, before, requests) }
  _p_stageNpcDeathLeader(social: AuthorityOriginalSpellWorldOptions['social'], actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_stageNpcDeathLeader(this, social, actor, draft) }
  npcDeathLeaderClaim(social: AuthorityOriginalSpellWorldOptions['social'], actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_npcDeathLeaderClaim(this, social, actor, draft) }
  /**45DA20 for the actual active PC damage frame. Active spell participation
   * faults until its cancellation writer is joined; an empty bank is checked
   * against the actual512cells, goal allocations and overlay pool. */
  processPcDeath(native: AuthorityOriginalAttackNative | null, coordinator: AuthoritySourcePcScriptDamage, token: object, draft: ScriptTransactionDraft) { return _M._m_processPcDeath(this, native, coordinator, token, draft) }
  nativePcUnconsciousResourceRestore(resources: AuthorityResources, player: AuthorityEntity, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativePcUnconsciousResourceRestore(this, resources, player, raw, clockMs, character) }
  nativePcDeathResourceRestore(resources: AuthorityResources, player: AuthorityEntity, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativePcDeathResourceRestore(this, resources, player, raw, clockMs, character) }
  nativeNpcDeathResourceRestore(resources: AuthorityResources, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativeNpcDeathResourceRestore(this, resources, raw, clockMs, character) }
  assertPcDeathBinding(owner: AuthorityOriginalCurrentAid, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) { return _M._m_assertPcDeathBinding(this, owner, native, token, draft) }
  /** Actual4B3F20/4B3F80 PC exit. Headless UI/audio policy is independent
   * of the controlled player. Reached gameplay effects retain their owners. */
  leavePcCombatMode(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_leavePcCombatMode(this, native, draft) }
  assertPcCombatExitBinding(owner: AuthorityOriginalCurrentAid, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) { return _M._m_assertPcCombatExitBinding(this, owner, native, token, draft) }
  assertPcCombatExitRewoundBinding(owner: AuthorityOriginalCurrentAid, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) { return _M._m_assertPcCombatExitRewoundBinding(this, owner, native, token, draft) }
  sourcePcCombatExitAidClaim(owner: AuthorityOriginalCurrentAid, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcCombatExitAidClaim(this, owner, native, token, draft) }
  /**4B3F80 preserves FallDown/GetUp on exit. Only the actual dying body may use
   * this branch; ordinary combat exit still requires its standing content. */
  _p_pcCombatExitArt(aid: number, draft: ScriptTransactionDraft) { return _M._m__p_pcCombatExitArt(this, aid, draft) }
  _p_stagePcCombatExitAid(aid: number, draft: ScriptTransactionDraft) { return _M._m__p_stagePcCombatExitAid(this, aid, draft) }
  _p_assertPcStationaryPose(draft: ScriptTransactionDraft) { return _M._m__p_assertPcStationaryPose(this, draft) }
  /**435080 on the actual controlled Source PC. This trusted host constructor
   * admits original death animation DATA, not a resource/death mutation. */
  requestPcDeathAnimation(native: AuthorityOriginalAttackNative, animation: number, draft: ScriptTransactionDraft) { return _M._m_requestPcDeathAnimation(this, native, animation, draft) }
  _p_queueStandalonePcDeath(animation: number, draft: ScriptTransactionDraft) { return _M._m__p_queueStandalonePcDeath(this, animation, draft) }
  _p_registerPcDeath(w: AnimationWork, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft) { return _M._m__p_registerPcDeath(this, w, data, draft) }
  _p_allocatePcDeath(w: AnimationWork, data: OriginalInitializedActorGoalData, fallOrigin?: DeathCell['fallOrigin']) { return _M._m__p_allocatePcDeath(this, w, data, fallOrigin) }
  sourcePcDeathHandoffClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcDeathHandoffClaim(this, owner, token, draft) }
  _p_assertPcDeath(f: DeathCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertPcDeath(this, f, cells) }
  _p_pcDeathContext(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft, c?: OriginalDeathGoalContext) { return _M._m__p_pcDeathContext(this, w, f, draft, c) }
  sourcePcDeathAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcDeathAidClaim(this, owner, token, draft) }
  _p_stagePcDeathWord(aid: number, draft: ScriptTransactionDraft, operation: 'select' | 'begin' | 'advance' | 'cleanup') { return _M._m__p_stagePcDeathWord(this, aid, draft, operation) }
  _p_stepPcDeath(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) { return _M._m__p_stepPcDeath(this, w, f, draft) }
  _p_releaseDeaths(w: AnimationWork, published: boolean): void {
    if (!published) for (const row of w.newDeaths) this._p_disposeActorPlanningAllocation(row)
    w.newDeaths.length = 0
  }
  sourcePcDeathStatus(native: AuthorityOriginalAttackNative) { return _M._m_sourcePcDeathStatus(this, native) }
  /** Committed death DATA for the coordinated restore join. Authenticate the
   * genuine tuple before consulting Resource, Calendar, Reference or ART owners.
   * Capture alone cannot install a corpse or reconstruct private provenance. */
  sourcePcDeathCheckpoint(native: AuthorityOriginalAttackNative | null) { return _M._m_sourcePcDeathCheckpoint(this, native) }
  sourceNpcDeathCheckpoint(native: AuthorityOriginalAttackNative) { return _M._m_sourceNpcDeathCheckpoint(this, native) }
  /** 4B4390's reached40 branch, under the actual melee damage coordinator.
   * Empty worn slots are the currently captured PC profile; a worn effect
   * cannot be suppressed or inferred from the damage flag. */
  applyPcMeleeStun(native: AuthorityOriginalAttackNative, coordinator: import('./AuthoritySourcePcScriptDamage').default, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) { return _M._m_applyPcMeleeStun(this, native, coordinator, token, draft) }
  _p_pcKnockdownCancellationContext(external: PcAttackCancellation, w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_pcKnockdownCancellationContext(this, external, w, row, draft) }
  _p_reviewPcActionInterruption(w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_reviewPcActionInterruption(this, w, before, draft) }
  /** The actual incoming damage or event8 invocation owns interruption of
   * this noncurrent PC cell. Each uses its defining original cleanup. */
  _p_interruptPcAction(w: AnimationWork, before: PcActionCell, draft: ScriptTransactionDraft) { return _M._m__p_interruptPcAction(this, w, before, draft) }
  _p_assertNpcKnockdown(f: NpcKnockdownCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertNpcKnockdown(this, f, cells) }
  /** Priority arbitration under this exact PC19 critical damage request.
   * Each old goal keeps its own interpreter, word claim and allocation. */
  _p_interruptNpcCriticalGoals(w: AnimationWork, priority: number, header8: number, forced: 0 | 1) { return _M._m__p_interruptNpcCriticalGoals(this, w, priority, header8, forced) }
  _p_requestNpcPcStrikeKnockdown(w: AnimationWork, pcRow: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft, context: OriginalCombatContext, validate: () => void, read: AuthorityOriginalSourceAttackReadScope, worn: (id: string, slot: number) => AuthorityEntity | null) { return _M._m__p_requestNpcPcStrikeKnockdown(this, w, pcRow, c, draft, context, validate, read, worn) }
  _p_npcKnockdownContext(w: AnimationWork, f: NpcKnockdownCell, draft: ScriptTransactionDraft, c?: OriginalAttackGoalContext) { return _M._m__p_npcKnockdownContext(this, w, f, draft, c) }
  readNpcKnockdownWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readNpcKnockdownWordClaim(this, owner, grant, draft) }
  acceptsNpcKnockdownWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsNpcKnockdownWordRead(this, inputs, actor, draft, observed, current) }
  _p_stepNpcKnockdown(w: AnimationWork, f: NpcKnockdownCell, draft: ScriptTransactionDraft) { return _M._m__p_stepNpcKnockdown(this, w, f, draft) }
  _p_releaseNpcKnockdowns(w: AnimationWork, published: boolean) { return _M._m__p_releaseNpcKnockdowns(this, w, published) }
  _p_requestPcIncomingKnockdown(attacker: AuthorityEntity, context: OriginalCombatContext, draft: ScriptTransactionDraft, validate: () => void, worn: (slot: AuthorityOriginalSourceAttackWornSlot) => AuthorityEntity | null, itemSpell: (item: AuthorityEntity) => number) { return _M._m__p_requestPcIncomingKnockdown(this, attacker, context, draft, validate, worn, itemSpell) }
  /** Reached only by the once-consumed private player self-damage claim.
   * 435A90 marks the executing19;44D4E0 then performs a fresh priority3 scan.
   * No cleanup/free may recurse into the release that is still on the stack. */
  _p_requestPcSelfKnockdown(w: AnimationWork, row: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft, live: () => void, mark: (flags: number) => void, registered: (cell: PcActionCell | null) => void) { return _M._m__p_requestPcSelfKnockdown(this, w, row, c, draft, live, mark, registered) }
  _p_pcKnockdownContext(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, c?: OriginalAttackGoalContext, external?: PcAttackCancellation) { return _M._m__p_pcKnockdownContext(this, w, row, draft, c, external) }
  sourcePcKnockdownAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcKnockdownAidClaim(this, owner, token, draft) }
  _p_transferPcProneWord(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, mode: 'prone' | 'handoff', previousCell: object | null = null) { return _M._m__p_transferPcProneWord(this, w, row, draft, mode, previousCell) }
  _p_pcRetainsProneLife(draft: ScriptTransactionDraft) { return _M._m__p_pcRetainsProneLife(this, draft) }
  _p_stagePcKnockdownWord(aid: number, draft: ScriptTransactionDraft) { return _M._m__p_stagePcKnockdownWord(this, aid, draft) }
  _p_retainPcKnockdownServices(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_retainPcKnockdownServices(this, w, draft) }
  _p_stepPcKnockdown(w: AnimationWork, row: PcActionCell, draft: ScriptTransactionDraft, external?: PcAttackCancellation) { return _M._m__p_stepPcKnockdown(this, w, row, draft, external) }
  _p_requestNpcPcStrikeStun(w: AnimationWork, pcRow: PcActionCell, c: OriginalAttackGoalContext, draft: ScriptTransactionDraft, context: OriginalCombatContext, validate: () => void, read: AuthorityOriginalSourceAttackReadScope) { return _M._m__p_requestNpcPcStrikeStun(this, w, pcRow, c, draft, context, validate, read) }
  _p_registerNpcStun(w: AnimationWork, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope) { return _M._m__p_registerNpcStun(this, w, data, draft, read) }
  _p_assertStun(f: StunCell, cells: readonly OriginalAnimationCellView[]): void {
    if (f.actor.deref() === this._p_scope().options.player) this._p_assertPcStun(f, cells)
    else this._p_assertNpcStun(f, cells)
  }
  _p_assertNpcStun(f: StunCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertNpcStun(this, f, cells) }
  _p_npcStunContext(w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft, c?: OriginalStunGoalContext) { return _M._m__p_npcStunContext(this, w, f, draft, c) }
  readNpcStunWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readNpcStunWordClaim(this, owner, grant, draft) }
  acceptsNpcStunWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsNpcStunWordRead(this, inputs, actor, draft, observed, current) }
  _p_stepNpcStun(w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft) { return _M._m__p_stepNpcStun(this, w, f, draft) }
  _p_registerPcStun(w: AnimationWork, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft) { return _M._m__p_registerPcStun(this, w, data, draft) }
  _p_assertPcStun(f: StunCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertPcStun(this, f, cells) }
  _p_pcStunContext(w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft, c?: OriginalStunGoalContext) { return _M._m__p_pcStunContext(this, w, f, draft, c) }
  sourcePcStunAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcStunAidClaim(this, owner, token, draft) }
  _p_stagePcStunWord(aid: number, draft: ScriptTransactionDraft, operation: 'begin' | 'advance' | 'cleanup') { return _M._m__p_stagePcStunWord(this, aid, draft, operation) }
  _p_stepPcStun(w: AnimationWork, f: StunCell, draft: ScriptTransactionDraft) { return _M._m__p_stepPcStun(this, w, f, draft) }
  _p_releasePcStuns(w: AnimationWork, published: boolean) { return _M._m__p_releasePcStuns(this, w, published) }
  sourcePcStunStatus(native: AuthorityOriginalAttackNative) { return _M._m_sourcePcStunStatus(this, native) }
  _p_pcFidgetContext(w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, c?: OriginalFidgetGoalContext, external?: PcFidgetInterruption) { return _M._m__p_pcFidgetContext(this, w, f, draft, c, external) }
  _p_interruptPcFidget(w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft) { return _M._m__p_interruptPcFidget(this, w, f, draft) }
  sourcePcFidgetAidClaim(owner: AuthorityOriginalCurrentAid, token: object, draft: ScriptTransactionDraft) { return _M._m_sourcePcFidgetAidClaim(this, owner, token, draft) }
  _p_stagePcFidgetReset(aid: number, draft: ScriptTransactionDraft, operation: 'reset' | 'advance' | 'cleanup' = 'reset') { return _M._m__p_stagePcFidgetReset(this, aid, draft, operation) }
  _p_stepPcFidget(w: AnimationWork, f: FidgetCell, draft: ScriptTransactionDraft, external?: PcFidgetInterruption) { return _M._m__p_stepPcFidget(this, w, f, draft, external) }
  _p_stageNpcCorpse(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) { return _M._m__p_stageNpcCorpse(this, w, f, draft) }
  _p_prepareNpcCorpse(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_prepareNpcCorpse(this, w, draft) }
  _p_stagePcCorpse(w: AnimationWork, f: DeathCell, draft: ScriptTransactionDraft) { return _M._m__p_stagePcCorpse(this, w, f, draft) }
  _p_preparePcCorpse(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_preparePcCorpse(this, w, draft) }
  _p_preparePcStrikePresentation(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_preparePcStrikePresentation(this, w, draft) }
  _p_preparePcCombatCommandPresentation(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_preparePcCombatCommandPresentation(this, w, draft) }
  _p_preparePcStationaryPresentation(w: AnimationWork, draft: ScriptTransactionDraft, kind: 'fidget' | 'stun' | 'death' | 'combat-exit' | 'knockdown') { return _M._m__p_preparePcStationaryPresentation(this, w, draft, kind) }
  _p_assertFidget(f: FidgetCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertFidget(this, f, cells) }
  _p_assertFidgetOperands(f: FidgetCell) { return _M._m__p_assertFidgetOperands(this, f) }
  _p_releaseNewFidgets(w: AnimationWork, published: boolean) { return _M._m__p_releaseNewFidgets(this, w, published) }
  _p_stageNpcAttackSubmission(w: AnimationWork, p: CommittedProjectile, draft: ScriptTransactionDraft, c: OriginalProjectileGoalContext, actor: AuthorityEntity, target: AuthorityEntity, data: OriginalInitializedActorGoalData, read: AuthorityOriginalSourceAttackReadScope) { return _M._m__p_stageNpcAttackSubmission(this, w, p, draft, c, actor, target, data, read) }
  _p_stagePcImpactNpcAttackSubmission(w: AnimationWork, draft: ScriptTransactionDraft, actor: AuthorityEntity, target: AuthorityEntity, data: OriginalInitializedActorGoalData, read: AuthorityOriginalSourceAttackReadScope) { return _M._m__p_stagePcImpactNpcAttackSubmission(this, w, draft, actor, target, data, read) }
  /** Both private producers authenticate their defining invocation before this
   * common allocation. The retained victim is a real Reference and lease. */
  _p_allocateNpcAttackSubmission(w: AnimationWork, draft: ScriptTransactionDraft, actor: AuthorityEntity, target: AuthorityEntity, data: OriginalInitializedActorGoalData, read: AuthorityOriginalSourceAttackReadScope) { return _M._m__p_allocateNpcAttackSubmission(this, w, draft, actor, target, data, read) }
  _p_assertNpcAttackSubmission(w: AnimationWork, row: NpcAttackSubmission, draft: ScriptTransactionDraft) { return _M._m__p_assertNpcAttackSubmission(this, w, row, draft) }
  _p_defenderGoalPriority(w: AnimationWork, actor: AuthorityEntity) { return _M._m__p_defenderGoalPriority(this, w, actor) }
  /** Defining payloads, native flags, depth and physical slot order back
   * both priority and435BD0 idle queries. A lane label alone is insufficient. */
  _p_defenderGoalSlots(w: AnimationWork | null, actor: AuthorityEntity, draft = w?.draft.deref()) { return _M._m__p_defenderGoalSlots(this, w, actor, draft) }
  _p_defenderAttackConflict(w: AnimationWork, actor: AuthorityEntity, data: OriginalInitializedActorGoalData) { return _M._m__p_defenderAttackConflict(this, w, actor, data) }
  _p_defenderHeader12Zero(w: AnimationWork, actor: AuthorityEntity) { return _M._m__p_defenderHeader12Zero(this, w, actor) }
  /**424070 over the genuine NPC slots reached by a subsequent PC impact.
   * The selected PC release stays in flight. Header8 effects retain their
   * allocations; goal2 and53 use their separate defining cleanup owners. */
  _p_interruptPcImpactGoals(w: AnimationWork, actor: AuthorityEntity, draft: ScriptTransactionDraft, read: AuthorityOriginalSourceAttackReadScope, validate: () => void) { return _M._m__p_interruptPcImpactGoals(this, w, actor, draft, read, validate) }
  /**424070 for this actual deferred NPC Attack18 request. Noncurrent goal2
   * cleanup participates in the selected projectile's complete transaction. */
  _p_interruptDefenderForAttack(w: AnimationWork, p: CommittedProjectile, c: OriginalProjectileGoalContext, actor: AuthorityEntity, draft: ScriptTransactionDraft, validate: () => void) { return _M._m__p_interruptDefenderForAttack(this, w, p, c, actor, draft, validate) }
  _p_joinNpcAttackSubmission(w: AnimationWork, row: NpcAttackSubmission, draft: ScriptTransactionDraft) { return _M._m__p_joinNpcAttackSubmission(this, w, row, draft) }
  /**44C840/44C8F0 and44C9A0. The admitted frames inherit native+70=0;
   * no defender callback currently owns a write to that per-frame flag word.
   * This count is derived on restore, after actual operand/Core restoration. */
  _p_npcAttackContribution(data: OriginalInitializedActorGoalData, state: OriginalAttackGoalState, goal: OriginalAttackGoalId) { return _M._m__p_npcAttackContribution(this, data, state, goal) }
  _p_npcAttackContributions(data: OriginalInitializedActorGoalData, state: OriginalAttackGoalState) { return _M._m__p_npcAttackContributions(this, data, state) }
  _p_assertNpcAttackCell(row: NpcAttackCell, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertNpcAttackCell(this, row, cells) }
  /**423560 saves the actor before44E2C0/44CF20 clears its physical slot.
   * Those captured operands retain their genuine allocation leases until the
   * whole transaction publishes, even if435BD0 reuses the freed slot. */
  _p_assertNpcAttackOperands(row: NpcAttackCell) { return _M._m__p_assertNpcAttackOperands(this, row) }
  _p_stepNpcAttack(w: AnimationWork, row: NpcAttackCell, draft: ScriptTransactionDraft, external?: NpcAttackExternalCleanup) { return _M._m__p_stepNpcAttack(this, w, row, draft, external) }
  /** Query permission ends with the synchronous defining callback. The Editor
   * independently retains its consumed Ground/Reference/fact fences. */
  readDefenderRayScene(editor: AuthorityEditorSpellAdmissionWorld, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderRayScene(this, editor, grant, draft) }
  readPcItemLightScene(editor: AuthorityEditorSpellAdmissionWorld, grant: object, draft: ScriptTransactionDraft) { return _M._m_readPcItemLightScene(this, editor, grant, draft) }
  pcItemUseReading(draft: ScriptTransactionDraft) { return _M._m_pcItemUseReading(this, draft) }
  /** Completed kernel DATA only. Read inside its actual live draft; this is
   * neither a commit receipt nor actor/animation/AI mutation permission. */
  defenderReleaseReading(draft: ScriptTransactionDraft) { return _M._m_defenderReleaseReading(this, draft) }
  /** The selected42C0F0 callback owns this exact word; callers cannot supply
   * an actor, AID, Source reader or replacement registration to the writer. */
  readDefenderFacingClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderFacingClaim(this, owner, grant, draft) }
  /** Only the executing42B9C0 invocation can mint this exact word claim. */
  readDefenderSelectionWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderSelectionWordClaim(this, owner, grant, draft) }
  acceptsDefenderSelectionWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsDefenderSelectionWordRead(this, inputs, actor, draft, observed, current) }
  readDefenderAttackBodyWordClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readDefenderAttackBodyWordClaim(this, owner, grant, draft) }
  acceptsDefenderAttackBodyWordRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsDefenderAttackBodyWordRead(this, inputs, actor, draft, observed, current) }
  readDefenderScreenOffset(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_readDefenderScreenOffset(this, inputs, actor, draft) }
  acceptsDefenderScreenOffsetRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, field: 3 | 4, observed: number, current: number) { return _M._m_acceptsDefenderScreenOffsetRead(this, inputs, actor, draft, field, observed, current) }
  _p_releaseNpcAttackSubmissions(w: AnimationWork, published = false) { return _M._m__p_releaseNpcAttackSubmissions(this, w, published) }
  _p_assertProjectileSubmission(w: AnimationWork, p: ProjectileSubmission, draft: ScriptTransactionDraft) { return _M._m__p_assertProjectileSubmission(this, w, p, draft) }
  prepareProjectileRegistration(draft: ScriptTransactionDraft, transactions: import('./AuthorityItemTransactions').default, value: import('./AuthorityItemTransactions').AuthorityItemFinalCandidate | null) { return _M._m_prepareProjectileRegistration(this, draft, transactions, value) }
  readProjectileRegistration(cap: AuthorityOriginalProjectileRegistration, transactions: import('./AuthorityItemTransactions').default, draft: ScriptTransactionDraft) { return _M._m_readProjectileRegistration(this, cap, transactions, draft) }
  assertProjectileAidRegistration(cap: AuthorityOriginalProjectileRegistration, aid: AuthorityOriginalCurrentAid, generation: AuthorityOriginalSourceRestoreGeneration, draft: ScriptTransactionDraft, phase: AuthorityOriginalSourceRestorePhase = 'before') { return _M._m_assertProjectileAidRegistration(this, cap, aid, generation, draft, phase) }
  assertProjectileModifierRegistration(cap: AuthorityOriginalProjectileRegistration, modifiers: AuthorityOriginalSpellHealModifiers, generation: AuthorityOriginalSourceRestoreGeneration, draft: ScriptTransactionDraft, phase: AuthorityOriginalSourceRestorePhase = 'before') { return _M._m_assertProjectileModifierRegistration(this, cap, modifiers, generation, draft, phase) }
  assertProjectileMotionRegistration(cap: AuthorityOriginalProjectileRegistration, motion: AuthorityOriginalPcMotion, generation: AuthorityOriginalSourceRestoreGeneration, draft: ScriptTransactionDraft, phase: AuthorityOriginalSourceRestorePhase = 'before') { return _M._m_assertProjectileMotionRegistration(this, cap, motion, generation, draft, phase) }
  assertProjectilePlanningRegistration(cap: AuthorityOriginalProjectileRegistration, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_assertProjectilePlanningRegistration(this, cap, native, capture, draft) }
  prepareProjectileBindings(cap: AuthorityOriginalProjectileRegistration, draft: ScriptTransactionDraft, references: PreparedRuntimeReferences, ground: PreparedSourceGroundOrder) { return _M._m_prepareProjectileBindings(this, cap, draft, references, ground) }
  _p_assertCommittedProjectile(p: CommittedProjectile, cells: readonly OriginalAnimationCellView[]) { return _M._m__p_assertCommittedProjectile(this, p, cells) }
  _p_activeProjectile(p: CommittedProjectile): asserts p is ActiveCommittedProjectile {
    check(p.common, 'retired projectile history has no executable common allocation')
  }
  sourceProjectileStatus(native: AuthorityOriginalAttackNative) { return _M._m_sourceProjectileStatus(this, native) }
  /** Shared original witness behavior. Authenticate the real World/Input/
   * Native tuple before any additional actor supplier. Perception and mode
   * changes retain their defining owners and the current transaction. */
  _p_nativeWitnessServices(w: AnimationWork, draft: ScriptTransactionDraft, ports: OriginalNpcWitnessScope) { return _M._m__p_nativeWitnessServices(this, w, draft, ports) }
  _p_projectileState(p: CommittedProjectile, w?: AnimationWork) { return _M._m__p_projectileState(this, p, w) }
  _p_projectileContext(w: AnimationWork, p: CommittedProjectile, draft: ScriptTransactionDraft, c?: OriginalProjectileGoalContext) { return _M._m__p_projectileContext(this, w, p, draft, c) }
  _p_stepProjectile(w: AnimationWork, p: CommittedProjectile, draft: ScriptTransactionDraft, externalDestroy = false) { return _M._m__p_stepProjectile(this, w, p, draft, externalDestroy) }
  destroySourceProjectile(native: AuthorityOriginalAttackNative, id: string, draft: ScriptTransactionDraft) { return _M._m_destroySourceProjectile(this, native, id, draft) }
  /** An impact packet is mutable data. Only this World's currently executing
   * initialized impact, exact Native pair and factory coordinator may use the
   * Resource writer. Authenticate these identities before packet inspection. */
  sourceProjectileImpactDamageOwners(native: AuthorityOriginalAttackNative, coordinator: AuthoritySourcePcScriptDamage, context: OriginalCombatContext, draft: ScriptTransactionDraft) { return _M._m_sourceProjectileImpactDamageOwners(this, native, coordinator, context, draft) }
  bindBloodAnimationServer(server: AuthorityServer) { return _M._m_bindBloodAnimationServer(this, server) }
  _p_bloodServices() { return _M._m__p_bloodServices(this) }
  _p_bloodRuntime(b: BloodCell, w?: AnimationWork) { return _M._m__p_bloodRuntime(this, b, w) }
  _p_bloodState(b: BloodCell, w?: AnimationWork): OriginalBloodGoalState {
    return this._p_bloodRuntime(b, w).goal
  }
  _p_setBloodGoal(w: AnimationWork, b: BloodCell, goal: OriginalBloodGoalState): void { w.bloodStatesAfter = npcChanged(w.bloodStatesAfter, b, animationFreeze({ ...this._p_bloodRuntime(b, w), goal })) } _p_assertBloodCell(b: BloodCell, cells: readonly OriginalAnimationCellView[], w?: AnimationWork) { return _M._m__p_assertBloodCell(this, b, cells, w) }
  _p_releaseNewBlood(w: AnimationWork, published: boolean) { return _M._m__p_releaseNewBlood(this, w, published) }
  /**432D90's explicit goal0 request after the actual pending birth. This does
   * not impersonate the caller's future fatal-damage/death transaction. */
  requestBloodAnimation(owner: AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft) { return _M._m_requestBloodAnimation(this, owner, id, draft) }
  bloodAnimationWorld(grant: AuthorityOriginalBloodAnimation, owner: AuthorityBloodBirths, draft: ScriptTransactionDraft) { return _M._m_bloodAnimationWorld(this, grant, owner, draft) }
  _p_stepBlood(w: AnimationWork, b: BloodCell, draft: ScriptTransactionDraft, decay?: Readonly<ScriptCorpseDecayEvent>) { return _M._m__p_stepBlood(this, w, b, draft, decay) }
  requestBloodDecay(owner: AuthorityBloodBirths, id: string, draft: ScriptTransactionDraft) { return _M._m_requestBloodDecay(this, owner, id, draft) }
  dispatchBloodDecay(event: Readonly<ScriptCorpseDecayEvent>, draft: ScriptTransactionDraft) { return _M._m_dispatchBloodDecay(this, event, draft) }
  discardBloodDecay(event: Readonly<ScriptCorpseDecayEvent>, draft: ScriptTransactionDraft) { return _M._m_discardBloodDecay(this, event, draft) }
  validateBloodDecayQueue(draft: ScriptTransactionDraft, rewindPcDeath = false) { return _M._m_validateBloodDecayQueue(this, draft, rewindPcDeath) }
  bloodPresentationFrame(grant: AuthorityOriginalBloodAnimation, owner: AuthorityBloodBirths, draft: ScriptTransactionDraft, lights: AuthorityObjectLights) { return _M._m_bloodPresentationFrame(this, grant, owner, draft, lights) }
  _p_prepareBloodFrame(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_prepareBloodFrame(this, w, draft) }
  bloodAnimationStatus() { return _M._m_bloodAnimationStatus(this) }
  projectileMotionWorld(grant: AuthorityOriginalProjectileMotion, owner: AuthorityProjectileBirths, draft: ScriptTransactionDraft) { return _M._m_projectileMotionWorld(this, grant, owner, draft) }
  projectilePresentationFrame(grant: AuthorityOriginalProjectileMotion, owner: AuthorityProjectileBirths, draft: ScriptTransactionDraft, lights: AuthorityObjectLights) { return _M._m_projectilePresentationFrame(this, grant, owner, draft, lights) }
  /** One actual death may inherit FallDown or interrupt GetUp. Join its
   * verified PC tape to the projectile's one spatial receipt. */
  _p_projectilePcDeathFacts(w: AnimationWork, draft: ScriptTransactionDraft) { return _M._m__p_projectilePcDeathFacts(this, w, draft) }
  _p_bindProjectilePcDeathGround(w: AnimationWork, draft: ScriptTransactionDraft, ground: PreparedSourceGroundOrder) { return _M._m__p_bindProjectilePcDeathGround(this, w, draft, ground) }
  _p_prepareProjectileMotion(w: AnimationWork, draft: ScriptTransactionDraft, actorPresentation: readonly AuthorityOriginalActorSourcePresentation[] = []) { return _M._m__p_prepareProjectileMotion(this, w, draft, actorPresentation) }
  projectileFlightStatus(native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) { return _M._m_projectileFlightStatus(this, native, draft) }
  _p_disposeActorPlanningAllocation(f: Readonly<{ stamp: EntityPlanningAllocationStamp }>) { return _M._m__p_disposeActorPlanningAllocation(this, f) }
  registerSourceProjectile(payload: AuthorityOriginalAttackPayload, native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, value: object, draft: ScriptTransactionDraft) { return _M._m_registerSourceProjectile(this, payload, native, token, value, draft) }
  sourceProjectileSubmission(payload: AuthorityOriginalAttackPayload, native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, value: object, draft: ScriptTransactionDraft) { return _M._m_sourceProjectileSubmission(this, payload, native, token, value, draft) }
  registerSourceFidget(payload: AuthorityOriginalAttackPayload, native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, value: object, draft: ScriptTransactionDraft) { return _M._m_registerSourceFidget(this, payload, native, token, value, draft) }
  /**44D520/44D730 insertion shared by the independently authenticated Native
   * callback and the captured defender post-interrupt invocation. This private
   * method grants no constructor/arbitration permission to external callers. */
  _p_registerFidget(w: AnimationWork, actor: AuthorityEntity, data: OriginalInitializedActorGoalData, draft: ScriptTransactionDraft) { return _M._m__p_registerFidget(this, w, actor, data, draft) }
  sourceFidgetStatus(native: AuthorityOriginalAttackNative, draft?: ScriptTransactionDraft) { return _M._m_sourceFidgetStatus(this, native, draft) }
  sourceMoveAdmission(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_sourceMoveAdmission(this, native, draft) }
  requestSourceMove(native: AuthorityOriginalAttackNative, location: Readonly<{ low: number; high: number }>, value: number, draft: ScriptTransactionDraft) { return _M._m_requestSourceMove(this, native, location, value, draft) }
  requestPlanningGround(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_requestPlanningGround(this, native, draft) }
  pcDeathPlanningGround(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_pcDeathPlanningGround(this, native, draft) }
  planSourceRetreat(native: AuthorityOriginalAttackNative, target: AuthorityEntity, distance: number, draft: ScriptTransactionDraft) { return _M._m_planSourceRetreat(this, native, target, distance, draft) }
  nativeActorEquipmentBindings(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_nativeActorEquipmentBindings(this, native, draft) }
  maintainNativeActorEquipment(native: AuthorityOriginalAttackNative, kind: 'all' | 'weapon', target: AuthorityEntity | null, draft: ScriptTransactionDraft) { return _M._m_maintainNativeActorEquipment(this, native, kind, target, draft) }
  requestSourceUseObject(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_requestSourceUseObject(this, native, target, draft) }
  requestSourceRunTo(native: AuthorityOriginalAttackNative, location: Readonly<{ low: number; high: number }>, draft: ScriptTransactionDraft) { return _M._m_requestSourceRunTo(this, native, location, draft) }
  requestSourceFlee(native: AuthorityOriginalAttackNative, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_requestSourceFlee(this, native, target, draft) }
  querySourcePortalPermission(native: AuthorityOriginalAttackNative, portal: AuthorityEntity, rotation: number, draft: ScriptTransactionDraft) { return _M._m_querySourcePortalPermission(this, native, portal, rotation, draft) }
  requestSourceAttack(native: AuthorityOriginalAttackNative, target: AuthorityEntity | null, sound: number, draft: ScriptTransactionDraft) { return _M._m_requestSourceAttack(this, native, target, sound, draft) }
  cancelSourceAttack(native: AuthorityOriginalAttackNative, draft: ScriptTransactionDraft) { return _M._m_cancelSourceAttack(this, native, draft) }
  /** Quiescent committed image of the SAME common search budget. This is
   * inspection only and cannot reserve, replace or import a budget. */
  sourceAttackBudget(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackBudget(this, native) }
  sourceAttackStatus(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackStatus(this, native) }
  /** Detached execution diagnostics. Unlike the full combat checkpoint this
   * reads no projectile body roster, PC restore state or remembered-party
   * References. It grants no callback, mutation or restore capability. */
  sourceAttackExecutionView(native: AuthorityOriginalAttackNative) { return _M._m_sourceAttackExecutionView(this, native) }
  /** Complete committed native combat DATA for the coordinated Source restore,
   * including the private PC death result and its actual goal31 payload. */
  nativeCombatCheckpoint(native: AuthorityOriginalAttackNative, births: AuthorityProjectileBirths) { return _M._m_nativeCombatCheckpoint(this, native, births) }
  /** Restore all supported native goal lanes through this World's common
   * scheduler and their actual body/reference/content owners. Actor/overlay
   * presentation still joins separately in the complete outer transaction. */
  prepareNativeAttackRestore(native: AuthorityOriginalAttackNative, generation: AuthorityOriginalSourceRestoreGeneration, input: unknown, budgetImage: unknown, projectileRestore?: AuthorityProjectileBirthRestore, bloodRestore?: AuthorityBloodBirthRestore) { return _M._m_prepareNativeAttackRestore(this, native, generation, input, budgetImage, projectileRestore, bloodRestore) }
  _p_prepareNativeCombatRestore(native: AuthorityOriginalAttackNative, generation: AuthorityOriginalSourceRestoreGeneration, input: unknown, budgetImage: unknown, projectileRestore?: AuthorityProjectileBirthRestore, bloodRestore?: AuthorityBloodBirthRestore, parent?: Restore) { return _M._m__p_prepareNativeCombatRestore(this, native, generation, input, budgetImage, projectileRestore, bloodRestore, parent) }
  nativeAttackRestoreReading(native: AuthorityOriginalAttackNative, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_nativeAttackRestoreReading(this, native, generation, phase) }
  nativeCombatRestoreState(native: AuthorityOriginalAttackNative, generation: AuthorityOriginalSourceRestoreGeneration, phase: 'installed' | 'rollback-complete') { return _M._m_nativeCombatRestoreState(this, native, generation, phase) }
  attackPayloadRestoreReading(payload: AuthorityOriginalAttackPayload, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_attackPayloadRestoreReading(this, payload, generation, phase) }
  _p_prepareCorpseFlagsRestore(w: NativeAttackRestore) { return _M._m__p_prepareCorpseFlagsRestore(this, w) }
  _p_prepareCorpseFlagsMember(w: NativeAttackRestore, npc: boolean) { return _M._m__p_prepareCorpseFlagsMember(this, w, npc) }
  _p_prepareCorpseFlags(generation: AuthorityOriginalSourceRestoreGeneration, actor: AuthorityEntity, afterCorpse: boolean, reviewOwner: () => boolean, npcDeath?: NpcDeathRuntime) { return _M._m__p_prepareCorpseFlags(this, generation, actor, afterCorpse, reviewOwner, npcDeath) }
  _p_nativeRosterPrefix(w: NativeAttackRestore) { return _M._m__p_nativeRosterPrefix(this, w) }
  _p_installNativeRosters(value: NativeGoalRosters) { return _M._m__p_installNativeRosters(this, value) }
  _p_disposeNativeRosters(value: NativeGoalRosters) { return _M._m__p_disposeNativeRosters(this, value) }
  _p_prepareRestoredNativeRosters(w: NativeAttackRestore) { return _M._m__p_prepareRestoredNativeRosters(this, w) }
  _p_restoreBloodCell(owner: AuthorityBloodBirths, actor: AuthorityEntity, saved: OriginalBloodGoalCheckpoint, common: OriginalAnimationCellView | null, spatial: EntitySpatialAllocationStamp[]) { return _M._m__p_restoreBloodCell(this, owner, actor, saved, common, spatial) }
  _p_verifyRestoredNativeRosters(w: NativeAttackRestore) { return _M._m__p_verifyRestoredNativeRosters(this, w) }
  _p_nativeAttackRestoreStep(token: object, operation: Operation | 'rollbackComplete') { return _M._m__p_nativeAttackRestoreStep(this, token, operation) }
  _p_assertAttackCheckpointIdle() { return _M._m__p_assertAttackCheckpointIdle(this) }
  /** Raw fresh681A0 operand only. It does not certify4348E0, insertion,
   * item targeting or a goal. Retained Load preserves this owner and word. */
  readPickupCounter(): number {
    this._p_scope()
    return readOriginalPickupCounter(this._p_pickupCounter.counter)
  }
  /** Stop revokes before asynchronous teardown. Idempotent even after dispose;
   * no controller or state setter escapes to UI, scripts or checkpoint data. */
  retirePickupCounter(): void { disposeOriginalPickupCounter(this._p_pickupCounter.counter) } /** Constructor4356C0's Npc branch and effect42AA70 each consume a fresh * operand through the actual Queue/World/draft join. The constructor checks * !=0 only for nativeNpc16; the effect always checks !=0. Callers must apply * those distinct native locations; this method grants no pickup action. */ readNpcPickupCounter(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft) { return _M._m_readNpcPickupCounter(this, queue, expected, draft) }
  get pool(): AuthorityEyeCandyPool {
    return this._p_scope().owned.pool
  }
  get backend(): AuthorityOriginalItemSpellBackend {
    return this._p_scope().owned.backend
  }
  readPrivateInventoryItemUseEligibility(target: AuthorityEntity, spellId: 150 | 189 = 150) { return _M._m_readPrivateInventoryItemUseEligibility(this, target, spellId) }
  readPrivateInventoryItemUseEligibilities(requests: readonly { target: AuthorityEntity; spellId: 150 | 189 }[]) { return _M._m_readPrivateInventoryItemUseEligibilities(this, requests) }
  /** Retain the actual Source controller. The world does not take over its
   * disposal; its fixed goal/restore policy becomes part of route admission. */
  bindSourceCasting(casting: AuthorityOriginalSpellCasting) { return _M._m_bindSourceCasting(this, casting) }
  _p_npcRows() { return _M._m__p_npcRows(this) }
  _p_npcSole() { return _M._m__p_npcSole(this) }
  _p_npcRow(actor: AuthorityEntity): NpcMotionOwner | null {
    return animationApply(npcOwnerGet, this._p_npcMotions, [actor]) ?? null
  }
  _p_runForQueue(queue: AuthorityOriginalNpcRunQueue) { return _M._m__p_runForQueue(this, queue) }
  _p_runForSubject(subject: string) { return _M._m__p_runForSubject(this, subject) }
  npcMotionFor(actor: AuthorityEntity): AuthorityOriginalNpcMotion | null {
    this._p_scope()
    return this._p_npcRow(actor)?.motion ?? null
  }
  npcMovementRows() { return _M._m_npcMovementRows(this) }
  _p_animationOwner(lane: OriginalAnimationLane, owner: object, grant: object) { return _M._m__p_animationOwner(this, lane, owner, grant) }
  _p_animationOwners() { return _M._m__p_animationOwners(this) }
  _p_animationNextRevision(): number {
    check(this._p_animationRevision < Number.MAX_SAFE_INTEGER, 'animation revision exhausted')
    return ++this._p_animationRevision
  }
  _p_animationDraft(draft: ScriptTransactionDraft) { return _M._m__p_animationDraft(this, draft) }
  _p_animationAdapter(lane: OriginalAnimationLane, owner: object, draft: ScriptTransactionDraft, grant: object) { return _M._m__p_animationAdapter(this, lane, owner, draft, grant) }
  _p_animationSubject(parent: OriginalNotificationReference, generation?: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase = 'before') { return _M._m__p_animationSubject(this, parent, generation, phase) }
  assertCastingAnimationSchedulerBinding(casting: AuthorityOriginalSpellCasting, grant: object) { return _M._m_assertCastingAnimationSchedulerBinding(this, casting, grant) }
  castingAnimationSchedulerWork(casting: AuthorityOriginalSpellCasting, draft: ScriptTransactionDraft, grant: object) { return _M._m_castingAnimationSchedulerWork(this, casting, draft, grant) }
  _p_npcCapturePin(actor: AuthorityEntity, item = false) { return _M._m__p_npcCapturePin(this, actor, item) }
  _p_npcCaptureNativePins(work: NpcRegistrationCaptureWork) { return _M._m__p_npcCaptureNativePins(this, work) }
  _p_npcCaptureClosePin(pin: NpcRegistrationCapturePin, manager: AuthorityOriginalNpcRunQueueOptions['manager'], registry: AuthorityOriginalNpcRunQueueOptions['manager']['entities']) { return _M._m__p_npcCaptureClosePin(this, pin, manager, registry) }
  _p_npcCaptureSupplierReview(work: NpcRegistrationCaptureWork, extra: readonly NpcRegistrationCapturePin[] = []) { return _M._m__p_npcCaptureSupplierReview(this, work, extra) }
  _p_npcCaptureNativeJoin(work: NpcRegistrationCaptureWork, phase: 'before' | 'installed' | 'rollback-complete') { return _M._m__p_npcCaptureNativeJoin(this, work, phase) }
  _p_npcCaptureOwnerJoin(work: NpcRegistrationCaptureWork, phase: 'before' | 'installed' | 'rollback-complete') { return _M._m__p_npcCaptureOwnerJoin(this, work, phase) }
  /** Only uninstalled/published or natively attested undone extended work can
   * use release-only teardown. Held DATA failures must not strand preparation
   * reservations, but an unproved installed owner still remains a barrier. */
  _p_releaseNpcExtendedCaptures(work: NpcRegistrationCaptureWork) { return _M._m__p_releaseNpcExtendedCaptures(this, work) }
  _p_releaseNpcCaptures(work: NpcRegistrationCaptureWork) { return _M._m__p_releaseNpcCaptures(this, work) }
  _p_npcCaptureWork(draft: ScriptTransactionDraft) { return _M._m__p_npcCaptureWork(this, draft) }
  /** Genuine Queue-only443EB0 registration sub-operation. One World prefix
   * preserves append order across actual actors; no separate batch can replace
   * an earlier NPC constructor's lazy ObjectID/cache changes. Previous bytes
   * come from genuine private Queue registration scratch, not caller DTOs.
   * Its explicit modern-zeroed profile is NOT retail stack-byte provenance. */
  appendNpcRunRegistrationCaptures(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, target: AuthorityOriginalNpcPickupTarget, draft: ScriptTransactionDraft) { return _M._m_appendNpcRunRegistrationCaptures(this, queue, expected, target, draft) }
  /** Host finalization after draft mutation is revoked. This private-key
   * observation grants no caller capture or allocation authority. */
  npcRunCaptures(draft: ScriptTransactionDraft) { return _M._m_npcRunCaptures(this, draft) }
  /** Owns the real Reference receipt through the enlisted outer tail. Server
   * adds ONLY this combined participant before Queue/Route/Motion; it must not
   * separately discard the raw receipt before rollback-complete is attested. */
  prepareNpcRunCaptureFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_prepareNpcRunCaptureFinalizedWorld(this, draft) }
  /** Initial Universe construction reaches Source suppliers BEFORE its
   * joined Reference receipt exists. Forward this call-local fence into the
   * defining factory; a whole-body before/after check cannot replace it. */
  withNpcRunCaptureSuppliers<T>(draft: ScriptTransactionDraft, body: (review: AuthorityRuntimeReferenceCaptureSupplierReview | undefined) => T) { return _M._m_withNpcRunCaptureSuppliers(this, draft, body) }
  /** The real Source ItemCandidate's unchanged registration owns this
   * Universe. It consumes the SAME cumulative native443EB0 prefix, never a
   * synthetic current-ID copy or a second capture-only Reference writer. */
  prepareNpcRunCapturedUniverseFinalizedWorld(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>, universe: AuthorityReferenceUniverse, registration: StagedEntityRegistration) { return _M._m_prepareNpcRunCapturedUniverseFinalizedWorld(this, draft, registry, universe, registration) }
  _p_withNpcCapturedUniverse<T>(work: NpcRegistrationCaptureWork, body: () => T) { return _M._m__p_withNpcCapturedUniverse(this, work, body) }
  /** External Input/light/Source metadata preparation and lifecycle calls must
   * use this exact joined Work scope; never a cached earlier validation. */
  withNpcRunCapturedUniverse<T>(draft: ScriptTransactionDraft, references: PreparedRuntimeReferences, body: () => T) { return _M._m_withNpcRunCapturedUniverse(this, draft, references, body) }
  /** Native metadata only: no new Source review or persistent approval. */
  matchesNpcRunCapturedRouteRevision(route: AuthorityOriginalNpcRouteWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft, references: AuthorityRuntimeReferences, expected: object) { return _M._m_matchesNpcRunCapturedRouteRevision(this, route, actor, draft, references, expected) }
  _p_animationRunOwner(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, grant: object) { return _M._m__p_animationRunOwner(this, queue, expected, grant) }
  assertNpcRunSchedulerBinding(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, grant: object) { return _M._m_assertNpcRunSchedulerBinding(this, queue, expected, grant) }
  npcRunSchedulerWork(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft, grant: object) { return _M._m_npcRunSchedulerWork(this, queue, expected, draft, grant) }
  npcRunSchedulerClock(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, grant: object) { return _M._m_npcRunSchedulerClock(this, queue, expected, grant) }
  npcRunSchedulerSnapshot(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, grant: object) { return _M._m_npcRunSchedulerSnapshot(this, queue, expected, grant) }
  npcRunSchedulerRestore(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, generation: AuthorityOriginalSourceRestoreGeneration, owners: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, grant: object) { return _M._m_npcRunSchedulerRestore(this, queue, expected, generation, owners, phase, grant) }
  captureNpcRunSchedulerRegistration(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, grant: object, draft?: ScriptTransactionDraft) { return _M._m_captureNpcRunSchedulerRegistration(this, queue, expected, grant, draft) }
  assertNpcRunSchedulerRegistration(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, proof: object, generation: AuthorityOriginalSourceRestoreGeneration, owners: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, grant: object) { return _M._m_assertNpcRunSchedulerRegistration(this, queue, expected, proof, generation, owners, phase, grant) }
  assertActorAnimationSchedulerBinding(owner: AuthorityOriginalActorAnimation, grant: object) { return _M._m_assertActorAnimationSchedulerBinding(this, owner, grant) }
  actorAnimationSchedulerWork(owner: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft, grant: object) { return _M._m_actorAnimationSchedulerWork(this, owner, draft, grant) }
  _p_animationCommitted() { return _M._m__p_animationCommitted(this) }
  castingAnimationClock(casting: AuthorityOriginalSpellCasting, grant: object) { return _M._m_castingAnimationClock(this, casting, grant) }
  castingAnimationSnapshot(casting: AuthorityOriginalSpellCasting, grant: object, native?: AuthorityOriginalAttackNative) { return _M._m_castingAnimationSnapshot(this, casting, grant, native) }
  /** Called only before scheduled SCR in the accepted Source clock draft. */
  stageAnimationClock(elapsed: number, paused: boolean, draft: ScriptTransactionDraft) { return _M._m_stageAnimationClock(this, elapsed, paused, draft) }
  prepareAnimationFinalizedWorld(draft: ScriptTransactionDraft, actorFrame?: PreparedAuthorityOriginalActorAnimation) { return _M._m_prepareAnimationFinalizedWorld(this, draft, actorFrame) }
  animationSchedulerSnapshot() { return _M._m_animationSchedulerSnapshot(this) }
  /** Detached diagnostics grant no restore capability. */
  animationSchedulerView() { return _M._m_animationSchedulerView(this) }
  usesSharedAnimationScheduler(): boolean {
    this._p_scope()
    return this._p_animation !== null
  }
  _p_captureAnimationRegistration(draft?: ScriptTransactionDraft) { return _M._m__p_captureAnimationRegistration(this, draft) }
  _p_animationRegistrationReading(generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, draft?: ScriptTransactionDraft) { return _M._m__p_animationRegistrationReading(this, generation, expected, phase, draft) }
  captureCastingAnimationRegistration(casting: AuthorityOriginalSpellCasting, grant: object) { return _M._m_captureCastingAnimationRegistration(this, casting, grant) }
  assertCastingAnimationRegistration(casting: AuthorityOriginalSpellCasting, proof: object, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, grant: object) { return _M._m_assertCastingAnimationRegistration(this, casting, proof, generation, expected, phase, grant) }
  _p_animationRestoreReading(generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase) { return _M._m__p_animationRestoreReading(this, generation, expected, phase) }
  castingAnimationRestore(casting: AuthorityOriginalSpellCasting, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, grant: object) { return _M._m_castingAnimationRestore(this, casting, generation, expected, phase, grant) }
  actorAnimationSchedulerRestore(owner: AuthorityOriginalActorAnimation, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners, phase: AuthorityOriginalSourceRestorePhase, grant: object, draft?: ScriptTransactionDraft) { return _M._m_actorAnimationSchedulerRestore(this, owner, generation, expected, phase, grant, draft) }
  _p_prepareAnimationRestore(value: unknown, generation: AuthorityOriginalSourceRestoreGeneration, budgetImage?: unknown, externalAfter: readonly AuthorityOriginalNpcRunQueue[] = animationFreeze([]), pcTurns: readonly OriginalSourcePcTurnCheckpoint[] = animationFreeze([]), pcFidgets: readonly OriginalSourcePcFidgetCheckpoint[] = animationFreeze([]), death?: Extract<StandalonePcCheckpoint, { version: 4 }>) { return _M._m__p_prepareAnimationRestore(this, value, generation, budgetImage, externalAfter, pcTurns, pcFidgets, death) }
  /** One fixed lane route per selected event; a yielded native process retains
   * the exclusive in-flight event across genuine committed Script drafts. */
  _p_stepAnimationEvent(draft: ScriptTransactionDraft) { return _M._m__p_stepAnimationEvent(this, draft) }
  /** Host-only finite boundary: the genuine current draft can execute the
   * actual queue head, never a caller-supplied cell or callback. */
  stepAnimationSchedulerEvent(draft: ScriptTransactionDraft) {
    return this._p_stepAnimationEvent(draft)
  }
  drainAnimationScheduler(): Readonly<{ operations: number; events: number }> {
    return runSynchronousFrame(this._p_animationSchedulerBoundarySteps())
  }
  animationSchedulerBoundaries(): Generator<void, Readonly<{ operations: number; events: number }>, void> {
    return this._p_animationSchedulerBoundarySteps()
  }
  _p_commitAnimationBoundary(body: (draft: ScriptTransactionDraft) => void, scriptId: string) { return _M._m__p_commitAnimationBoundary(this, body, scriptId) }
  /** Yield only after the complete Script/world receipt has published. The
   * selected event and accepted clock remain owned by this same pump across
   * jobs; no transaction or callback scope survives a yielded boundary. */
  *_p_animationSchedulerBoundarySteps(): Generator<void, Readonly<{ operations: number; events: number }>, void> {
    const core = this._p_animation
    check(
      core && !this._p_animationWork && !this._p_animationRestore && !this._p_animationDraining,
      'common animation drain is not quiescent',
    )
    this._p_scope()
    this._p_animationDraining = true
    let operations = 0,
      events = 0
    try {
      for (;;) {
        const state = readOriginalAnimationSchedulerView(core)
        check(state.phase === 'pumping', 'accept common animation clock before draining')
        if (state.inFlight === null && this._p_npcExternalOrder.length) {
          const run = this._p_runForQueue(this._p_npcExternalOrder[0]!)
          check(
            readAuthorityOriginalNpcRunSharedExternal(run.queue, this),
            'retained external head lost its actual Queue process',
          )
          check(operations < 4096, 'common animation host-operation ceiling reached')
          this._p_commitAnimationBoundary(draft => {
            stepAuthorityOriginalNpcRunSharedExternal(run.queue, draft)
          }, 'engine:original-animation-external-run')
          operations++
          yield
          continue
        }
        const next = state.inFlight
          ? state.inFlight
          : state.pumpEvents < 501 && state.main[0] && state.main[0].dueNative <= state.clockNative
            ? state.main[0]
            : null
        if (!next) {
          // Kernel work uses its bounded host quota; invoked SCR retains its
          // independent instruction and participant limits.
          this._p_commitAnimationBoundary(draft => {
            this._p_animationDraft(draft).plan.finishPump()
          }, 'engine:animation-pump-close')
          break
        }
        check(operations < 4096, 'common animation host-operation ceiling reached')
        this._p_commitAnimationBoundary(draft => {
          const result = this._p_stepAnimationEvent(draft)
          check(result && result.eventId === next.eventId, 'selected common queue head changed')
        }, 'engine:original-animation')
        if (!state.inFlight) events++
        operations++
        yield
      }
      return animationFreeze({ operations, events })
    } catch (error) {
      const failed = this._p_animationWork as AnimationWork | null
      if (failed?.phase === 'applied') this._p_animationFailure = error
      throw error
    } finally {
      this._p_animationDraining = false
    }
  }
  /** Null in the unchanged default/content-only profile, including after its
   * content load. The explicit runtime profile retains the genuine owner. */
  get pcMotion(): AuthorityOriginalPcMotion | null {
    this._p_scope()
    return this._p_pcMotion
  }
  /** Immutable clip identity; runtime authority requires the constructor opt-in. */
  get pcMotionContentIdentity(): string | null {
    this._p_scope()
    return this._p_pcMotionContent?.identity ?? null
  }
  async loadPcMotionContent(capture: ReturnType<typeof captureContentIdentity>) { return _M._m_loadPcMotionContent(this, capture) }
  /** Trusted host opt-in after source ART and the exact NPC inputs are loaded.
   * The world retains these SAME owners through source registrations/restores. */
  bindNpcMotion(motion: AuthorityOriginalNpcMotion, inputs: AuthorityOriginalNpcMotionInputs, actor: AuthorityEntity, config?: Readonly<{ profile: 'source-critter-motion-v1' }>) { return _M._m_bindNpcMotion(this, motion, inputs, actor, config) }
  get npcMotion(): AuthorityOriginalNpcMotion | null {
    this._p_scope()
    return this._p_npcSole()?.motion ?? null
  }
  /** Enroll the same genuine Source Input/content owners before publication.
   * The word lease is separate from the globally ordered animation slots. */
  enrollActorAnimationRotation(actor: AuthorityEntity, inputs: AuthorityOriginalNpcMotionInputs, content: OriginalNpcMotionContent) { return _M._m_enrollActorAnimationRotation(this, actor, inputs, content) }
  /** A defending NPC uses its actual attack-input/Source tuple. No unrelated
   * Human movement profile or speech enrollment is promoted to this role. */
  enrollNativeTargetRotation(native: AuthorityOriginalAttackNative, content: OriginalNativeNpcArtContent) { return _M._m_enrollNativeTargetRotation(this, native, content) }
  enrollSourceNpcBody(server: AuthorityServer, actor: AuthorityEntity, content: OriginalNativeNpcArtContent) { return _M._m_enrollSourceNpcBody(this, server, actor, content) }
  setSourceNpcScriptRotation(actorId: string, requested: number, draft: ScriptTransactionDraft) { return _M._m_setSourceNpcScriptRotation(this, actorId, requested, draft) }
  readSourceNpcScriptRotationClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readSourceNpcScriptRotationClaim(this, owner, grant, draft) }
  readNpcCriticalTurnClaim(owner: AuthorityOriginalActorAnimation, grant: object, draft: ScriptTransactionDraft) { return _M._m_readNpcCriticalTurnClaim(this, owner, grant, draft) }
  acceptsNpcCriticalTurnRead(inputs: AuthorityOriginalSourceAttackInputs, actor: AuthorityEntity, draft: ScriptTransactionDraft, observed: number, current: number) { return _M._m_acceptsNpcCriticalTurnRead(this, inputs, actor, draft, observed, current) }
  /** The shared native queue borrows the genuine hybrid's idle pose. Its word
   * bank is a queue cache, never a second CurrentAid/Ground provider. */
  enrollFollowerRotation(server: AuthorityServer, owner: AuthorityOriginalFollowerAi, id: string) { return _M._m_enrollFollowerRotation(this, server, owner, id) }
  followerTurnActive(id: string) { return _M._m_followerTurnActive(this, id) }
  assertFollowerSpeechSpellAbsent(owner: AuthorityOriginalFollowerAi, id: string, definition: 58, draft: ScriptTransactionDraft) { return _M._m_assertFollowerSpeechSpellAbsent(this, owner, id, definition, draft) }
  readFollowerTurnSeed(owner: AuthorityOriginalActorAnimation, id: string, draft: ScriptTransactionDraft) { return _M._m_readFollowerTurnSeed(this, owner, id, draft) }
  prepareFollowerTurnPoses(owner: AuthorityOriginalActorAnimation, draft: ScriptTransactionDraft) { return _M._m_prepareFollowerTurnPoses(this, owner, draft) }
  assertFollowerTurnPoseClaim(owner: AuthorityOriginalFollowerAi, id: string, word: number, draft: ScriptTransactionDraft) { return _M._m_assertFollowerTurnPoseClaim(this, owner, id, word, draft) }
  _p_nativeRotationRoster(native: AuthorityOriginalAttackNative) { return _M._m__p_nativeRotationRoster(this, native) }
  /** Identity-only join for Native CurrentAid planning. Actual Source reads
   * precede this passive supplement; it cannot enroll another provider. */
  assertNativeTargetRotationPlanning(owner: AuthorityOriginalActorAnimation, native: AuthorityOriginalAttackNative, aid: AuthorityOriginalCurrentAid, actor: AuthorityEntity) { return _M._m_assertNativeTargetRotationPlanning(this, owner, native, aid, actor) }
  /** Read-only independent PC planner join. Every word still belongs to the
   * real enrolled actor registry; none is supplied by a fabricated Native. */
  assertPcRotationPlanning(owner: AuthorityOriginalActorAnimation, aid: AuthorityOriginalCurrentAid, actors: readonly AuthorityEntity[]) { return _M._m_assertPcRotationPlanning(this, owner, aid, actors) }
  assertPcLocationSceneryGoalPolicy(server: AuthorityServer) { return _M._m_assertPcLocationSceneryGoalPolicy(this, server) }
  bindActorAnimationSourceServer(server: AuthorityServer) { return _M._m_bindActorAnimationSourceServer(this, server) }
  /** Identity-only access for private committed words, including the genuine
   * installed/rewound Source generation. No Source, Ground or resource calls. */
  readActorAnimationOwners(owner: AuthorityOriginalActorAnimation) { return _M._m_readActorAnimationOwners(this, owner) }
  reviewActorAnimationActor(owner: AuthorityOriginalActorAnimation, id: string, draft?: ScriptTransactionDraft, purpose: 'turn' | 'presentation' = 'turn') { return _M._m_reviewActorAnimationActor(this, owner, id, draft, purpose) }
  /** Restore consumes an existing word enrollment, never a new gameplay
   * admission. Runtime AI/Casting/Runs have their own genuine prepared restore
   * reservations here; their ordinary live predicates cannot be called. The
   * actual Source generation and subsequent Input binding own physical review. */
  readActorAnimationRestoreEnrollment(owner: AuthorityOriginalActorAnimation, id: string, generation: AuthorityOriginalSourceRestoreGeneration, expected: AuthorityOriginalSourceRestoreOwners) { return _M._m_readActorAnimationRestoreEnrollment(this, owner, id, generation, expected) }
  readActorAnimationExternalSlots(owner: AuthorityOriginalActorAnimation) { return _M._m_readActorAnimationExternalSlots(this, owner) }
  /** Defining private world identity only, not an animation query/grant. */
  assertInventorySpeedBindings(expected: AuthorityOriginalInventorySpeedBindings) { return _M._m_assertInventorySpeedBindings(this, expected) }
  /** Immutable learned-degree seeds from this genuine Source PC. Runtime
   * learning uses the progression overlay without rewriting these Source cells. */
  capturePcExpertiseSource(actor: AuthorityEntity, resources: AuthorityResources) { return _M._m_capturePcExpertiseSource(this, actor, resources) }
  /** Canonical Social/Campaign/Progression query, not a caller stat DTO. The
   * admitted expertise-only rows cannot change either primary attribute. */
  readPcExpertiseStat(actor: AuthorityEntity, stat: 0 | 4, draft?: ScriptTransactionDraft) { return _M._m_readPcExpertiseStat(this, actor, stat, draft) }
  readPcEffectCarryState(actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readPcEffectCarryState(this, actor, draft) }
  readCritterEffectCarryState(actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readCritterEffectCarryState(this, actor, draft) }
  /** Current DF[17..24] and raw stat23 overlay from the one genuine ordered
   * progression ledger. Source cells remain immutable construction evidence. */
  readPcTechnicalState(actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_readPcTechnicalState(this, actor, draft) }
  /** Crafting UI admission uses the actual conscious PC and its private idle
   * pose. Client readiness and inventory coordinates cannot grant this role. */
  assertPcSchematicAction(actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcSchematicAction(this, actor, draft) }
  stagePcTechnicalPurchase(actor: AuthorityEntity, kind: 'discipline' | 'skill', id: string, draft: ScriptTransactionDraft) { return _M._m_stagePcTechnicalPurchase(this, actor, kind, id, draft) }
  /** Native423300's real not-found path over this private common216 pool.
   * A matching slot is explicitly outside this first finite adapter until its
   * actual payload owner implements436F30's bit80 write. No Equipment token,
   * lane number, public snapshot or movement roster substitutes for this pool. */
  assertInventoryNoAnimationGoal(expected: AuthorityOriginalInventorySpeedBindings, actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertInventoryNoAnimationGoal(this, expected, actor, draft) }
  /** Genuine generic Run writer identity only. This does not notify a slot,
   * authorize independent motion, or replace the reached Effects query. */
  supportsInventoryRunRecipient(actor: AuthorityEntity): boolean {
    return this._p_inventoryRunRecipient(actor)
  }
  _p_inventoryRunRecipient(actor: AuthorityEntity) { return _M._m__p_inventoryRunRecipient(this, actor) }
  /**466D60 ->436FA0: select the actual eligible ROOT with header8 zero.
   * Header8 effects are observed through their defining payloads and skipped.
   * A selected writer still needs its actual Run/release owner. The private Effects invocation is
   * admitted before Source suppliers, and Source/slot/allocation close again
   * before the caller may append605D0/601F0 to its real journal. */
  stageInventorySpeedChanged(grant: AuthorityOriginalInventorySpeedGrant, actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_stageInventorySpeedChanged(this, grant, actor, draft) }
  actorAnimationHasHeader8ZeroGoal(actorId: string, draft?: ScriptTransactionDraft): boolean {
    this._p_scope()
    return this._p_actorAnimation?.hasHeader8ZeroGoal(actorId, draft) ?? false
  }
  /** Native destruction's force-cancellation, distinct from priority-based
   * interruption. Requires a genuine enrolled Actor lane; it grants no live
   * Critter destruction or corpse authority to its caller. */
  cancelActorAnimations(actorId: string, draft: ScriptTransactionDraft) { return _M._m_cancelActorAnimations(this, actorId, draft) }
  stageIndependentNpcHit(actor: AuthorityEntity, coordinator: unknown, draft: ScriptTransactionDraft) { return _M._m_stageIndependentNpcHit(this, actor, coordinator, draft) }
  _p_independentNpcHitFrame(content: OriginalNpcCombatArtContent, aid: number, startedAt: number, clock: number) { return _M._m__p_independentNpcHitFrame(this, content, aid, startedAt, clock) }
  independentNpcHitClock(): number {
    return this._p_animation ? readOriginalAnimationSchedulerClock(this._p_animation).clockNative : 0
  }
  independentNpcHitFrameChanged(before: number) { return _M._m_independentNpcHitFrameChanged(this, before) }
  interruptActorAnimation(actorId: string, priority: number, secondary: number, forced: number, draft: ScriptTransactionDraft) { return _M._m_interruptActorAnimation(this, actorId, priority, secondary, forced, draft) }
  requestActorAnimationTurn(actorId: string | null, requested: number, draft: ScriptTransactionDraft) { return _M._m_requestActorAnimationTurn(this, actorId, requested, draft) }
  prepareActorAnimationFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_prepareActorAnimationFinalizedWorld(this, draft) }
  /** Committed PC word for Ground facts, including ordinary movement. This
   * never reads a pending draft and grants no PC writer or motion permission. */
  peekPcGroundAid(actor: AuthorityEntity) { return _M._m_peekPcGroundAid(this, actor) }
  peekActorAnimationAid(actor: AuthorityEntity) { return _M._m_peekActorAnimationAid(this, actor) }
  readActorAnimationPose(actor: AuthorityEntity, draft?: ScriptTransactionDraft) { return _M._m_readActorAnimationPose(this, actor, draft) }
  /** Public presentation of the separately enrolled defender. The actual
   * canonical word selects a byte-verified catalog clip; it exposes no goal,
   * target or mutable Source data and grants no gameplay operation. */
  readActorAnimationBody(actor: AuthorityEntity) { return _M._m_readActorAnimationBody(this, actor) }
  /** Explicit committed lifecycle for the separately declared Source defender.
   * Corpse state belongs to its death transaction, never its HP or frame alone. */
  readActorAnimationLifecycle(actor: AuthorityEntity) { return _M._m_readActorAnimationLifecycle(this, actor) }
  readActorAnimationPoseOperations(draft: ScriptTransactionDraft, receipt: PreparedAuthorityOriginalActorAnimation) {
    check(this._p_actorAnimation, 'actual actor pose owner required')
    return readAuthorityOriginalActorPoseOperations(this._p_actorAnimation, this, draft, receipt)
  }
  drainActorAnimation(): Readonly<{ operations: number; events: number }> {
    check(!this._p_animation, 'shared Source world requires the common animation drain')
    return this._p_actorAnimation?.drainCurrent() ?? Object.freeze({ operations: 0, events: 0 })
  }
  actorAnimationSnapshot() { return _M._m_actorAnimationSnapshot(this) }
  _p_prepareActorAnimationBinding(generation: AuthorityOriginalSourceRestoreGeneration, target: AuthorityEntity, image: unknown, clock: Readonly<{ clockNative: number; pumpRemainder: number }>, ownershipFlags?: OwnershipTerrainFlags, mode: 'restore' | 'registration' = 'restore', preparedRegistry?: PreparedAuthorityOriginalSourceBinding, draft?: ScriptTransactionDraft) { return _M._m__p_prepareActorAnimationBinding(this, generation, target, image, clock, ownershipFlags, mode, preparedRegistry, draft) }
  /** Private Source ownership is established here, before cold initialization.
   * A caller-created Queue, copied capsule or a Motion binding alone cannot
   * authorize Source operations. The Route and Planner remain caller-owned. */
  bindNpcRunQueue(input: AuthorityOriginalNpcRunQueueOptions) { return _M._m_bindNpcRunQueue(this, input) }
  /** No ScriptDraft/Resource/current-word reads here: common receipts call
   * this after draft revocation and during physical apply/undo. Queue proves
   * its exact private Work and phase independently. */
  assertNpcRunQueue(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft | null, phase: AuthorityOriginalNpcRunQueuePhase) { return _M._m_assertNpcRunQueue(this, queue, expected, draft, phase) }
  /** Native568540 outer priority3 is a no-op only in this genuine closed
   * writer universe. A turn-required request still needs real priority2+53. */
  assertSpeechFacingWriters(expected: Pick< AuthorityOriginalSpellWorldOptions, 'manager' | 'maps' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'social' | 'admission' > & { readonly casting: AuthorityOriginalSpellCasting; readonly pool: AuthorityEyeCandyPool }, actor: AuthorityEntity) { return _M._m_assertSpeechFacingWriters(this, expected, actor) }
  /** Explicit fresh Source writer universe; no imported native slot registry. */
  _p_npcRunWriterPolicy(run: NpcRun) { return _M._m__p_npcRunWriterPolicy(this, run) }
  arbitrateNpcRunPriority(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, actorId: string, priority: 2, secondary: 0, forced: 1, draft: ScriptTransactionDraft) { return _M._m_arbitrateNpcRunPriority(this, queue, expected, actorId, priority, secondary, forced, draft) }
  /** Genuine Source cohort query for native233D0. This does not enroll AI,
   * create a scheduler plan, or authorize a caller-supplied numeric slot. */
  readNpcActorPriority(actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readNpcActorPriority(this, actor, draft) }
  /** Defining-owner join used by Queue reads and their passive readonly guard.
   * Unknown same-subject owners refuse; lane numbers are never frame authority. */
  readNpcRunActorPriority(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft, phase: AuthorityOriginalNpcRunQueuePhase) { return _M._m_readNpcRunActorPriority(this, queue, expected, draft, phase) }
  /**Finite native4341C0 producer for the retained, authenticated Source
   * movement actor. It does not enroll event10, invent agenda gates, move the
   * actor, supply a clock or drain events. Actual agenda invokes it only after
   * its genuine Heartbeat/default and native admission checks. */
  requestNpcAgendaMove(actor: AuthorityEntity, target: OriginalRunNativePoint, opaque7: 1 | 3, draft: ScriptTransactionDraft) { return _M._m_requestNpcAgendaMove(this, actor, target, opaque7, draft) }
  /** Genuine4356C0 producer used by the recurring Host after native admission.
   * Uses the paired common allocator/captures/event5/retained target owner. */
  requestNpcPickup(actor: AuthorityEntity, target: AuthorityEntity | null, draft: ScriptTransactionDraft) { return _M._m_requestNpcPickup(this, actor, target, draft) }
  /**424070 priority3/secondary0/forced1 for the actual recurring pickup
   * producer's present closed Source writer universe. A live future Run stack
   * is synchronously canceled, reverse-cleaned and freed in this draft. Unknown
   * same-actor owners/selected Core state refuse; no goal15 is allocated here. */
  arbitrateNpcAgendaPickupPriority(actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_arbitrateNpcAgendaPickupPriority(this, actor, draft) }
  readNpcRunQueueInitialState(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions) { return _M._m_readNpcRunQueueInitialState(this, queue, expected) }
  readNpcRunQueuePolicy(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft) { return _M._m_readNpcRunQueuePolicy(this, queue, expected, draft) }
  /** Fresh image005E34FC starts0 in PE BSS. This owned fresh-Source
   * policy has no later-retail-runtime/import claim, setter or load writer. */
  readNpcRunRegistrationEnabled(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft) { return _M._m_readNpcRunRegistrationEnabled(this, queue, expected, draft) }
  /** Native4B6D70 is exactly DAT005FC22C (pinned primary), independent
   * of animation mode0. The existing private Source accounting policy owns it. */
  readNpcRunCombatMode(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft) { return _M._m_readNpcRunCombatMode(this, queue, expected, draft) }
  /** 4B7790/4B7CD0 return1, and 4B7C90 returns, before actor/AP reads when
   * 005FC22C is clear. This is explicit owned Source policy, not a claim that
   * mode0 implies that gate in the original process. No activation/import or
   * checkpoint writer exists for a bound Queue in this profile. */
  accountNpcRun(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft, operation: 'admit' | 'debit' | 'stop', cost: number) { return _M._m_accountNpcRun(this, queue, expected, draft, operation, cost) }
  /** Pump obtains the privately retained clock owner, never a supplied clock
   * callback. Casting separately proves its empty-cell profile before use. */
  readNpcRunCasting(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions) { return _M._m_readNpcRunCasting(this, queue, expected) }
  /** Return only the actual retained Editor after authenticating the complete
   * owner tuple. This identity check deliberately avoids stat/current-word
   * reads: a collision receipt also needs it while Motion is pending. */
  readNpcRouteEditor(expected: AuthorityOriginalNpcRouteBindings) { return _M._m_readNpcRouteEditor(this, expected) }

  /** Identity-only planning supplement join. It deliberately does not invoke
   * ordinary Motion/Aid/Inputs/Backend reads or source policy suppliers. */
  readNpcPlanningOwners(expected: AuthorityOriginalNpcRouteBindings) { return _M._m_readNpcPlanningOwners(this, expected) }
  /** Authenticate the real retained runtime FX writer's closed target set.
   * This deliberately makes no claim about a Scenery's initial native goals. */
  assertNpcRouteSceneryEffectTargetsExcluded(expected: AuthorityOriginalNpcRouteBindings) { return _M._m_assertNpcRouteSceneryEffectTargetsExcluded(this, expected) }
  /** One additional writer-policy conjunct. Initial Scenery bootstrap,
   * overlays and current flags remain the route reader's separate obligation. */
  assertNpcRouteCastingGoalPolicy(expected: AuthorityOriginalNpcRouteBindings) { return _M._m_assertNpcRouteCastingGoalPolicy(this, expected) }
  /** Actual Source Server binds once after its finite writer roster is loaded.
   * An arbitrary object, copied profile or currently empty registry cannot bind. */
  bindNpcRouteSourceServer(server: AuthorityServer) { return _M._m_bindNpcRouteSourceServer(this, server) }
  assertNpcRouteSceneryGoalPolicy(expected: AuthorityOriginalNpcRouteBindings) { return _M._m_assertNpcRouteSceneryGoalPolicy(this, expected) }
  presentNpcRunMutedSound(queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions, draft: ScriptTransactionDraft, soundId: number) { return _M._m_presentNpcRunMutedSound(this, queue, expected, draft, soundId) }
  /** Explicit server mode0 policy. This is a genuine private World pairing,
   * not a caller boolean or a claim to capture native process globals. */
  _p_npcRotationMode0(selected?: AuthorityEntity) { return _M._m__p_npcRotationMode0(this, selected) }
  /** One actual42C440 ordinary callback, including its final equal-at-entry0.
   * Goal35 scheduling/30ms debt and42C650 cleanup are deliberately caller-owned. */
  stageNpcRotationStep(requested: number, draft: ScriptTransactionDraft) { return _M._m_stageNpcRotationStep(this, requested, draft) }
  /** Goal35 cleanup, separate from the ordinary one-octant callback and the
   * parent movement goal's frame/offset reset. Same genuine World pairing. */
  stageNpcRotationCleanup(requested: number, draft: ScriptTransactionDraft) { return _M._m_stageNpcRotationCleanup(this, requested, draft) }
  /** Same-registry inventory writes keep the current Resource epoch and motion
   * owners. Only the exact sealed item draft may replace captured Flags edges;
   * existing word/read reservations retain their own transaction lifetimes. */
  prepareItemFlagsFinalizedWorld(context: Omit<AuthorityOriginalNpcMotionItemFlagsContext, 'references'>) { return _M._m_prepareItemFlagsFinalizedWorld(this, context) }
  npcMotionCheckpointSnapshot() { return _M._m_npcMotionCheckpointSnapshot(this) }
  npcRunCheckpointSnapshot() { return _M._m_npcRunCheckpointSnapshot(this) }
  npcMovementCheckpointSnapshot() { return _M._m_npcMovementCheckpointSnapshot(this) }
  /** Legacy sole-owner path. Cohorts use one aggregate preparation. */
  prepareNpcMotionFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_prepareNpcMotionFinalizedWorld(this, draft) }
  prepareNpcQueuedFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_prepareNpcQueuedFinalizedWorld(this, draft) }
  /** Prepare dirty actors in actual first Work-touch order, retaining each
   * Queue -> Route -> Motion boundary before the one physical frame. */
  prepareNpcMovementFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_prepareNpcMovementFinalizedWorld(this, draft) }
  // Receipt closures are created outside preparation's lexical scope so an
  // escaped participant retains the World only through its WeakRef.
  static _p_npcRotationReceipt(
    owner: WeakRef<AuthorityOriginalSpellWorld>,
    prepared: PreparedAuthorityOriginalNpcMotion,
    actor?: AuthorityEntity,
  ): PreparedAuthorityOriginalNpcMotion {
    let terminal = false
    const step = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      // Successful release remains idempotent even after its World is gone.
      // Failed publication/undo keeps the original live-world barrier intact.
      if (terminal) {
        check(operation === 'discard', 'NPC rotation receipt is terminal')
        return
      }
      const value = owner.deref()
      check(value, 'NPC rotation world expired')
      value._p_npcRotationMode0(actor)
      prepared[operation]()
      if (operation === 'publish' || operation === 'rollback' || operation === 'discard') terminal = true
    }
    return Object.freeze({
      rollbackBarrier: true,
      get movementOperations() {
        return prepared.movementOperations
      },
      get lightOperations() {
        return prepared.lightOperations
      },
      preflightApply: () => step('preflightApply'),
      apply: () => step('apply'),
      preflightRollback: () => step('preflightRollback'),
      rollback: () => step('rollback'),
      publish: () => step('publish'),
      discard: () => step('discard'),
    })
  }
  _p_read<T>(action: (owned: Owned) => T) { return _M._m__p_read(this, action) }
  _p_sourcePcTurns() { return _M._m__p_sourcePcTurns(this) }
  _p_sourcePcCombatCheckpoint(death?: OriginalPcDeathCheckpoint) { return _M._m__p_sourcePcCombatCheckpoint(this, death) }
  sourcePcStationaryRestore(owner: AuthorityOriginalCurrentAid | AuthorityOriginalPcMotion, generation: AuthorityOriginalSourceRestoreGeneration) { return _M._m_sourcePcStationaryRestore(this, owner, generation) }
  /** Rebuild pins ONLY from the actual outer Source generation. The saved
   * numeric self does not choose or construct a player allocation. */
  _p_prepareSourcePcTurnBinding(generation: AuthorityOriginalSourceRestoreGeneration, rows: readonly OriginalSourcePcTurnCheckpoint[], restoring: boolean, withCombatIdle = false, withDeath = false) { return _M._m__p_prepareSourcePcTurnBinding(this, generation, rows, restoring, withCombatIdle, withDeath) }
  /** A same-epoch registry replacement renews the leases of retained
   * standalone action operands and the death goal or completed body. */
  _p_prepareSourcePcActionRegistration(generation: AuthorityOriginalSourceRestoreGeneration) { return _M._m__p_prepareSourcePcActionRegistration(this, generation) }
  _p_prepareSourcePcCombatBinding(generation: AuthorityOriginalSourceRestoreGeneration, saved: OriginalSourcePcCombatCheckpoint, restoring: boolean) { return _M._m__p_prepareSourcePcCombatBinding(this, generation, saved, restoring) }
  _p_prepareSourcePcStationaryBinding(generation: AuthorityOriginalSourceRestoreGeneration, turns: readonly OriginalSourcePcTurnCheckpoint[], restoring: boolean, stance?: OriginalSourcePcCombatCheckpoint, withDeath = false) { return _M._m__p_prepareSourcePcStationaryBinding(this, generation, turns, restoring, stance, withDeath) }
  _p_assertStandaloneDeathScheduler(image: Extract<StandalonePcCheckpoint, { version: 4 }>, view: OriginalAnimationSchedulerView) { return _M._m__p_assertStandaloneDeathScheduler(this, image, view) }
  assertStandalonePcDeathCheckpointable() { return _M._m_assertStandalonePcDeathCheckpointable(this) }
  _p_prepareStandalonePcDeathBinding(work: Restore, generation: AuthorityOriginalSourceRestoreGeneration, image: StandalonePcCheckpoint, deathKey: object | null, bloodRestore?: AuthorityBloodBirthRestore) { return _M._m__p_prepareStandalonePcDeathBinding(this, work, generation, image, deathKey, bloodRestore) }
  _p_pcCheckpointSnapshot(owned: Owned) { return _M._m__p_pcCheckpointSnapshot(this, owned) }
  /** JSON state only; the genuine retained owners authenticate stopped idle. */
  pcMotionCheckpointSnapshot(): OriginalPcMotionWorldCheckpoint | null {
    return this._p_read(owned => this._p_pcCheckpointSnapshot(owned))
  }
  snapshot() { return _M._m_snapshot(this) }
  /** The revoked draft is only an opaque private finalizer key. The host must
   * join both returned participants around ONE common reference/light prefix. */
  preparePcMotionFinalizedWorld(draft: ScriptTransactionDraft) { return _M._m_preparePcMotionFinalizedWorld(this, draft) }
  currentPresentation(context: AuthorityEyeCandyPublicationContext): OriginalOverlayPresentationState {
    return this._p_read(owned => owned.pool.currentWordPresentation(context))
  }
  _p_npcRunRestoreBinding(route: PreparedAuthorityOriginalNpcRouteRegistration, queue: PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void }) { return _M._m__p_npcRunRestoreBinding(this, route, queue) }
  _p_joinNpcRunMotionCheckpoint(run: NpcRun, image: OriginalNpcMotionQueuedCheckpoint, generation: AuthorityOriginalSourceRestoreGeneration) { return _M._m__p_joinNpcRunMotionCheckpoint(this, run, image, generation) }
  prepareRestore(image: unknown, context: AuthorityOriginalSpellWorldRestoreContext) { return _M._m_prepareRestore(this, image, context) }
  _p_normalPrefix(cap: AuthorityOriginalSourceRegistrationPrefix) { return _M._m__p_normalPrefix(this, cap) }
  /** Authenticate the real same-epoch Source transaction before any retained
   * native operand supplier is consulted. Numeric generations grant nothing. */
  _p_bloodRegistrationWork(generation: AuthorityOriginalSourceRestoreGeneration) { return _M._m__p_bloodRegistrationWork(this, generation) }
  readNativeRegistration(payload: AuthorityOriginalAttackPayload, generation: AuthorityOriginalSourceRestoreGeneration, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_readNativeRegistration(this, payload, generation, phase) }
  _p_prepareNativeRegistration(work: Restore) { return _M._m__p_prepareNativeRegistration(this, work) }
  _p_normalNative(w: NormalRegistrationPrefix) { return _M._m__p_normalNative(this, w) }
  /** Dispatch observation only: a held target still selects the genuine normal
   * registration owner, including goal16. No Source/provider or phase grant. */
  hasRetainedNpcPickupTarget() { return _M._m_hasRetainedNpcPickupTarget(this) }
  prepareRegistrationPrefix(registration: StagedEntityRegistration, registry: ReadonlyMap<string, Entity>) { return _M._m_prepareRegistrationPrefix(this, registration, registry) }
  assertRegistrationQueuePrefix(cap: AuthorityOriginalSourceRegistrationPrefix, queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions) { return _M._m_assertRegistrationQueuePrefix(this, cap, queue, expected) }
  assertRegistrationQueueWorld(cap: AuthorityOriginalSourceRegistrationPrefix, queue: AuthorityOriginalNpcRunQueue, expected: AuthorityOriginalNpcRunQueueOptions) { return _M._m_assertRegistrationQueueWorld(this, cap, queue, expected) }
  readRegistrationRouteEditor(cap: AuthorityOriginalSourceRegistrationPrefix, operation: AuthorityOriginalSourceRegistrationOperation, route: AuthorityOriginalNpcRouteWorld, expected: AuthorityOriginalNpcRouteBindings) { return _M._m_readRegistrationRouteEditor(this, cap, operation, route, expected) }
  assertRegistrationGeneration(cap: AuthorityOriginalSourceRegistrationPrefix, context: import('./AuthorityOriginalSourceRestore').AuthorityOriginalSourceRegistrationContext) { return _M._m_assertRegistrationGeneration(this, cap, context) }
  assertRegistrationOperation(cap: AuthorityOriginalSourceRegistrationPrefix, operation: AuthorityOriginalSourceRegistrationOperation) { return _M._m_assertRegistrationOperation(this, cap, operation) }
  reviewRegistrationSupplier<T>(cap: AuthorityOriginalSourceRegistrationPrefix, operation: AuthorityOriginalSourceRegistrationOperation, body: () => T) { return _M._m_reviewRegistrationSupplier(this, cap, operation, body) }
  /** Only a genuine native Map read may omit the World post-close. Fixed
   * binding operations keep independent full pre/post closes in the same operation;
   * neither request accepts a caller body or supplied operands. */
  _p_registrationNativeMap(cap: AuthorityOriginalSourceRegistrationPrefix, operation: AuthorityOriginalSourceRegistrationOperation, request: AuthorityRuntimeReferenceRegistrationNativeMapRequest) { return _M._m__p_registrationNativeMap(this, cap, operation, request) }
  reviewRegistrationCurrentSupplier<T>(cap: AuthorityOriginalSourceRegistrationPrefix, body: () => T) { return _M._m_reviewRegistrationCurrentSupplier(this, cap, body) }
  withRegistrationSuppliers<T>(cap: AuthorityOriginalSourceRegistrationPrefix, body: (operation: AuthorityOriginalSourceRegistrationOperation, review: AuthorityRuntimeReferenceCaptureSupplierReview,) => T) { return _M._m_withRegistrationSuppliers(this, cap, body) }
  bindRegistrationReferences(cap: AuthorityOriginalSourceRegistrationPrefix, references: PreparedRuntimeReferences) { return _M._m_bindRegistrationReferences(this, cap, references) }
  completeRegistrationPrefix(cap: AuthorityOriginalSourceRegistrationPrefix) { return _M._m_completeRegistrationPrefix(this, cap) }
  disposeRegistrationPrefix(cap: AuthorityOriginalSourceRegistrationPrefix) { return _M._m_disposeRegistrationPrefix(this, cap) }
  _p_normalOperation<T>(work: Restore, body: () => T) { return _M._m__p_normalOperation(this, work, body) }
  /** Same-epoch QUIESCENT runtime registration only. Existing committed runs
   * and words continue; this does not adopt any outstanding source draft. */
  prepareRegistration(context: AuthorityOriginalSpellWorldRegistrationContext, prefix?: AuthorityOriginalSourceRegistrationPrefix) { return _M._m_prepareRegistration(this, context, prefix) }
  _p_prepareNormalRegistration(context: AuthorityOriginalSpellWorldRegistrationContext, prefix: AuthorityOriginalSourceRegistrationPrefix) { return _M._m__p_prepareNormalRegistration(this, context, prefix) }
  _p_receipt(work: Restore, keys: readonly Key[], beforeKeys: readonly Key[] = []) { return _M._m__p_receipt(this, work, keys, beforeKeys) }
  assertNpcEquipmentRestore(owner: AuthorityOriginalNpcEquipment, token: AuthorityOriginalNpcEquipmentOwnershipRestore, generation: AuthorityOriginalSourceRestoreGeneration, transaction: Transaction, proof: object) { return _M._m_assertNpcEquipmentRestore(this, owner, token, generation, transaction, proof) }
  assertNpcAgendaRestore(owner: AuthorityOriginalNpcAgenda, root: AuthorityOriginalNpcScriptMovementRoot, token: object, generation: AuthorityOriginalSourceRestoreGeneration, transaction: Transaction, proof: OriginalSocialNpcEquipmentRestore, phase: AuthorityOriginalSourceRestorePhase) { return _M._m_assertNpcAgendaRestore(this, owner, root, token, generation, transaction, proof, phase) }
  _p_release(work: Restore) { return _M._m__p_release(this, work) }
  _p_enter(action: () => void) { return _M._m__p_enter(this, action) }
  _p_step(work: Restore, key: Key, operation: Operation, order: readonly Key[]) { return _M._m__p_step(this, work, key, operation, order) }
  _p_tail(work: Restore) { return _M._m__p_tail(this, work) }
  _p_discard(work: Restore) { return _M._m__p_discard(this, work) }
  _p_releasePrepared(work: Restore) { return _M._m__p_releasePrepared(this, work) }
  /** Metadata-only teardown preflight; valid after the actual Server stops. */
  assertNpcMovementCanDispose() { return _M._m_assertNpcMovementCanDispose(this) }
  dispose() { return _M._m_dispose(this) }
}

bindSpellWorldTail1(AuthorityOriginalSpellWorld)
bindSpellWorldTail2(AuthorityOriginalSpellWorld)
