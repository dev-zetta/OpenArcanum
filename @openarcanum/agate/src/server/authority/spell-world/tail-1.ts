import {
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import type {
  OriginalRetreatPathRequest,
} from '../OriginalRetreatPath'
import {
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import {
  type OriginalNativeCombatCheckpoint,
} from '../OriginalNativeCombatCheckpoint'
import {
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import type AuthorityScripts from '../AuthorityScripts'
import type {
  OriginalCombatContext,
} from '../../combat/OriginalCombatContext'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  type OriginalSourceCombatState,
  type OriginalSourceCombatWrite,
  type OriginalSourceActorWords,
} from '../OriginalSourceActorWords'
import type {
  OriginalGreedyPathRequest,
} from '../OriginalGreedyPath'
import type {
  AuthorityServerAttackPlanningServices,
} from '../AuthorityServer'
import type {
  AuthorityOriginalAttackPlanningCapture,
} from '../AuthorityOriginalAttackNative'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import {
  readAuthorityPartyPlacementPhysical,
} from '../AuthorityPartyPlacement'
import type {
  AuthorityOriginalSourceAttackPoseProjection,
} from '../AuthorityOriginalSourceAttackInputs'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackPayload, {
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackSchedulerWork,
  type AuthorityOriginalAttackCommonGoal,
} from '../AuthorityOriginalAttackPayload'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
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
import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import type Entity from '../../../shared/entity/Entity'
import type {
  PreparedScriptParticipant,
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import type {
  OriginalNotificationReference,
} from '../OriginalNotificationReferences'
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
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import type {
  AuthorityReferenceUniverse,
} from '../AuthorityReferenceUniverse'
import {
  type PreparedRuntimeReferences,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import type {
  OriginalFateChoice,
} from '../../combat/OriginalFate'
import AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'
import AuthorityOriginalSourceRestoreGeneration, {
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
import {
  type OriginalNpcMovementSnapshot,
} from '../OriginalNpcMovementCheckpoint'
import AuthorityOriginalPcMotionInputs from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalNpcMotion from '../AuthorityOriginalNpcMotion'
import type {
  AuthorityOriginalInventorySpeedGrant,
} from '../AuthorityOriginalInventorySpeed'
import AuthorityOriginalNpcRunQueue, {
  type AuthorityOriginalNpcRunQueueOptions,
  type AuthorityOriginalNpcRunQueuePhase,
  type AuthorityOriginalNpcRunQueueInitialState,
  type AuthorityOriginalNpcRunQueuePolicy,
  type AuthorityOriginalNpcPickupTarget,
} from '../AuthorityOriginalNpcRunQueue'
import type AuthorityOriginalNpcRouteWorld from '../AuthorityOriginalNpcRouteWorld'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  animationApply,
  animationFreeze,
  check,
  normalApply,
  type AuthorityOriginalAttackWorldWorkStamp,
  type AuthorityOriginalDamageOverlayClaim,
  type AuthorityOriginalInventoryNoGoalReading,
  type AuthorityOriginalInventorySpeedBindings,
  type AuthorityOriginalInventorySpeedReading,
  type AuthorityOriginalNpcRouteBindings,
  type AuthorityOriginalSourceRegistrationOperation,
  type AuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSpellWorldOptions,
  type PreparedAuthorityOriginalNpcCapturedUniverseWorld,
  type PreparedAuthorityOriginalNpcMovementWorld,
} from './support'

export function bindSpellWorldTail1(ctor: typeof AuthorityOriginalSpellWorld): void {
  pickupCounterRead = ctor.prototype.readPickupCounter
  npcPickupCounterRead = ctor.prototype.readNpcPickupCounter
  pickupCounterRetire = ctor.prototype.retirePickupCounter
  readNpcRouteEditor = ctor.prototype.readNpcRouteEditor
  assertNpcRouteSceneryEffectTargetsExcluded = ctor.prototype.assertNpcRouteSceneryEffectTargetsExcluded
  assertNpcRouteCastingGoalPolicy = ctor.prototype.assertNpcRouteCastingGoalPolicy
  assertNpcRunQueue = ctor.prototype.assertNpcRunQueue
  prepareLegacyNpcWorld = ctor.prototype.prepareNpcMotionFinalizedWorld
  readNpcRunQueueInitialState = ctor.prototype.readNpcRunQueueInitialState
  readNpcRunQueuePolicy = ctor.prototype.readNpcRunQueuePolicy
  accountNpcRun = ctor.prototype.accountNpcRun
  readNpcRunCasting = ctor.prototype.readNpcRunCasting
  disposeNpcRunWorld = ctor.prototype.dispose
  arbitrateNpcRunPriority = ctor.prototype.arbitrateNpcRunPriority
  bindNpcRouteSourceServer = ctor.prototype.bindNpcRouteSourceServer
  assertNpcRouteSceneryGoalPolicy = ctor.prototype.assertNpcRouteSceneryGoalPolicy
  presentNpcRunMutedSound = ctor.prototype.presentNpcRunMutedSound
  readNpcPlanningOwners = ctor.prototype.readNpcPlanningOwners
  assertSpeechFacingWriters = ctor.prototype.assertSpeechFacingWriters
  actorAnimationRestoreEnrollment = ctor.prototype.readActorAnimationRestoreEnrollment
  actorAnimationOwners = ctor.prototype.readActorAnimationOwners
  actorAnimationActor = ctor.prototype.reviewActorAnimationActor
  actorAnimationExternal = ctor.prototype.readActorAnimationExternalSlots
  commonAnimationRoute0 = ctor.prototype.assertCastingAnimationSchedulerBinding
  sourceAttackInputOwnersRead = ctor.prototype.sourceAttackInputOwners
  sourceAttackTargetInputMetadataRead = ctor.prototype.sourceAttackTargetInputMetadata
  npcImpactSocialEnrollmentRead = ctor.prototype.npcImpactSocialEnrollment
  npcImpactFlagClaimRead = ctor.prototype.npcImpactFlagClaim
  sourceNpcImpactFlagsRead = ctor.prototype.sourceNpcImpactFlags
  npcCombatScriptClaimRead = ctor.prototype.npcCombatScriptClaim
  npcDamageScriptClaimRead = ctor.prototype.npcDamageScriptClaim
  nativeNpcDamageClaimRead = ctor.prototype.nativeNpcDamageClaim
  nativeTargetRotationPlanning = ctor.prototype.assertNativeTargetRotationPlanning
  sourceAttackTargetPcLeaderRead = ctor.prototype.sourceAttackTargetPcLeader
  sourceNpcExperienceRead = ctor.prototype.sourceNpcExperience
  nativeTargetGoldHeld = ctor.prototype.nativeTargetHeldGold
  nativeTargetOrdinaryHeldWeight = ctor.prototype.nativeTargetOrdinaryHeldWeight
  commonAnimationRoute1 = ctor.prototype.castingAnimationSchedulerWork
  commonAnimationRoute2 = ctor.prototype.castingAnimationClock
  commonAnimationRoute3 = ctor.prototype.castingAnimationSnapshot
  commonAnimationRoute4 = ctor.prototype.castingAnimationRestore
  commonAnimationRoute5 = ctor.prototype.captureCastingAnimationRegistration
  commonAnimationRoute6 = ctor.prototype.assertCastingAnimationRegistration
  commonAnimationRoute7 = ctor.prototype.assertActorAnimationSchedulerBinding
  commonAnimationRoute8 = ctor.prototype.actorAnimationSchedulerWork
  commonAnimationRoute9 = ctor.prototype.actorAnimationSchedulerRestore
  commonAnimationRoute10 = ctor.prototype.assertNpcRunSchedulerBinding
  commonAnimationRoute11 = ctor.prototype.npcRunSchedulerWork
  commonAnimationRoute12 = ctor.prototype.npcRunSchedulerClock
  commonAnimationRunCheckpoint = ctor.prototype.npcRunSchedulerSnapshot
  commonAnimationRunRestore = ctor.prototype.npcRunSchedulerRestore
  commonAnimationRoute13 = ctor.prototype.captureNpcRunSchedulerRegistration
  commonAnimationRoute14 = ctor.prototype.assertNpcRunSchedulerRegistration
  commonAnimationRoute15 = ctor.prototype.stageAnimationClock
  commonAnimationRoute16 = ctor.prototype.drainAnimationScheduler
  commonAnimationBoundarySteps = ctor.prototype.animationSchedulerBoundaries
  commonAnimationRoute17 = ctor.prototype.prepareAnimationFinalizedWorld
  commonAnimationRoute18 = ctor.prototype.animationSchedulerSnapshot
  commonAnimationStep = ctor.prototype.stepAnimationSchedulerEvent
  sourceAttackOverlayBits = ctor.prototype.sourceAttackOwnedOverlayBits
  nativeDamageActorEnrollment = ctor.prototype.nativeDamageActorEnrollment
  damageOverlayActorAssert = ctor.prototype.assertDamageOverlayActor
  damageOverlayRestoreRead = ctor.prototype.damageOverlayRestoreReading
  damageOverlayRestorePublish = ctor.prototype.publishDamageOverlayRestore
  nativePcAidRestoreRead = ctor.prototype.nativePcAidRestoreReading
  nativePcMotionRestoreRead = ctor.prototype.nativePcMotionRestoreReading
  damageOverlayAssert = ctor.prototype.assertDamageOverlayBinding
  damageOverlayClaim = ctor.prototype.damageOverlayClaim
  nativeDamageStatus = ctor.prototype.sourceDamageStatus
  commonAnimationView = ctor.prototype.animationSchedulerView
  originalNpcAgendaMove = ctor.prototype.requestNpcAgendaMove
  npcAgendaPickupPriority = ctor.prototype.arbitrateNpcAgendaPickupPriority
  npcMovementDisposeCheck = ctor.prototype.assertNpcMovementCanDispose
  npcMovementRowsRead = ctor.prototype.npcMovementRows
  npcMovementSnapshot = ctor.prototype.npcMovementCheckpointSnapshot
  npcMovementFinalize = ctor.prototype.prepareNpcMovementFinalizedWorld
  npcMotionReadFor = ctor.prototype.npcMotionFor
  npcActorPriority = ctor.prototype.readNpcActorPriority
  npcRunActorPriority = ctor.prototype.readNpcRunActorPriority
  npcEquipmentRestoreRead = ctor.prototype.assertNpcEquipmentRestore
  npcAgendaRestoreRead = ctor.prototype.assertNpcAgendaRestore
  npcRegistrationCapture = ctor.prototype.appendNpcRunRegistrationCaptures
  npcRegistrationCaptureRead = ctor.prototype.npcRunCaptures
  npcRegistrationCaptureFinalize = ctor.prototype.prepareNpcRunCaptureFinalizedWorld
  npcRunRegistrationEnabled = ctor.prototype.readNpcRunRegistrationEnabled
  npcRunCombatMode = ctor.prototype.readNpcRunCombatMode
  npcPickupRequest = ctor.prototype.requestNpcPickup
  npcCapturedRouteRevision = ctor.prototype.matchesNpcRunCapturedRouteRevision
  npcCapturedUniverseFinalize = ctor.prototype.prepareNpcRunCapturedUniverseFinalizedWorld
  npcCapturedUniverseWith = ctor.prototype.withNpcRunCapturedUniverse
  npcCaptureSuppliers = ctor.prototype.withNpcRunCaptureSuppliers
  normalRetainedPickup = ctor.prototype.hasRetainedNpcPickupTarget
  normalPrepare = ctor.prototype.prepareRegistrationPrefix
  normalWith = ctor.prototype.withRegistrationSuppliers
  normalGeneration = ctor.prototype.assertRegistrationGeneration
  normalRouteEditor = ctor.prototype.readRegistrationRouteEditor
  normalQueueWorld = ctor.prototype.assertRegistrationQueueWorld
  normalQueuePrefix = ctor.prototype.assertRegistrationQueuePrefix
  normalOperation = ctor.prototype.assertRegistrationOperation
  normalSupplier = ctor.prototype.reviewRegistrationSupplier
  normalCurrent = ctor.prototype.reviewRegistrationCurrentSupplier
  normalBind = ctor.prototype.bindRegistrationReferences
  normalComplete = ctor.prototype.completeRegistrationPrefix
  normalDispose = ctor.prototype.disposeRegistrationPrefix
  inventorySpeedChanged = ctor.prototype.stageInventorySpeedChanged
  inventoryNoAnimationGoal = ctor.prototype.assertInventoryNoAnimationGoal
  inventorySpeedBindings = ctor.prototype.assertInventorySpeedBindings
  attackWorldBind = ctor.prototype.bindSourceAttack
  attackWorldOwners = ctor.prototype.attackPayloadOwners
  attackNativeOwners = ctor.prototype.sourceAttackNativeOwners
  attackWorldWork = ctor.prototype.attackSchedulerWork
  attackWorldCurrent = ctor.prototype.assertAttackPayloadCurrent
  attackWorldGoal = ctor.prototype.attackCommonGoal
  attackWorldRequest = ctor.prototype.requestSourceAttack
  attackWorldCancel = ctor.prototype.cancelSourceAttack
  attackWorldStatus = ctor.prototype.sourceAttackStatus
  attackExecutionView = ctor.prototype.sourceAttackExecutionView
  attackRestoreOwners = ctor.prototype.sourceAttackRestoreOwners
  nativeAttackRestorePrepare = ctor.prototype.prepareNativeAttackRestore
  nativeAttackRestoreRead = ctor.prototype.nativeAttackRestoreReading
  attackPayloadRestoreRead = ctor.prototype.attackPayloadRestoreReading
  nativeCombatRestoreState = ctor.prototype.nativeCombatRestoreState
  attackPcDodge = ctor.prototype.sourceAttackNativePcDodge
  attackUseFate = ctor.prototype.sourceAttackNativeUseFate
  pcFateCommand = ctor.prototype.sourcePcFateCommand
  pcFateState = ctor.prototype.sourcePcFateState
  nativeSoundPolicy = ctor.prototype.sourceAttackNativeSoundPolicy
  nativePcDodge = ctor.prototype.stageNativePcDodge
  projectileImpactDamageOwners = ctor.prototype.sourceProjectileImpactDamageOwners
  nativeCombatCheckpoint = ctor.prototype.nativeCombatCheckpoint
  sourceAttackCurrentAidOwner = ctor.prototype.sourceAttackCurrentAidOwner
  attackPresentationPair = ctor.prototype.assertAttackPresentationBindings
  attackPresentationPose = ctor.prototype.peekSourceAttackPose
  attackPresentationStage = ctor.prototype.stageAttackPresentation
  attackPresentationHasFrame = ctor.prototype.hasAttackPresentation
  attackNativeMetadata = ctor.prototype.assertSourceAttackNativeMetadata
  attackNativeRay = ctor.prototype.sourceAttackNativeRay
  attackPoseRead = ctor.prototype.sourceAttackPoseProjection
  attackPoseBinding = ctor.prototype.assertSourceAttackInputPoseBinding
  attackWorldPlanningCapture = ctor.prototype.captureAttackWorldWork
  attackWorldPlanningAssert = ctor.prototype.assertAttackWorldWork
  attackWorldPlanningRelease = ctor.prototype.releaseAttackWorldWork
  nativeAttackSceneryPolicy = ctor.prototype.assertSourceAttackSceneryGoalPolicy
  nativeAttackPlanningOwners = ctor.prototype.sourceAttackPlanningOwners
  nativeAttackPlanningServices = ctor.prototype.captureSourceAttackPlanningServices
  pcDeathArtRead = ctor.prototype.sourcePcDeathArt
  pcStunArtRead = ctor.prototype.sourcePcStunArt
  attackNativeSearch = ctor.prototype.searchSourceAttackNativePath
  attackStopAction = ctor.prototype.stopSourceAttackAction
  attackBudgetRead = ctor.prototype.sourceAttackBudget
  pcSourceWrite = ctor.prototype.stageSourcePcCombatAid
  pcSourceClaim = ctor.prototype.sourcePcAidWriteClaim
  pcCombatArt = ctor.prototype.sourceAttackPcCombatArt
  attackWeaponContent = ctor.prototype.sourceAttackWeaponEyeCandyContent
  attackMotionContent = ctor.prototype.sourceAttackMotionContent
  attackActionMode = ctor.prototype.sourceAttackActionMode
  attackProcessingMode = ctor.prototype.sourceAttackProcessingMode
  attackRangedEnvironment = ctor.prototype.sourceAttackRangedEnvironment
  attackFrameInvalidation = ctor.prototype.stageAttackFrameInvalidation
  attackPublicPose = ctor.prototype.sourceAttackPublicPose
  attackCrossingWorldRefresh = ctor.prototype.stageAttackCrossingRefresh
  sourceCombatRead = ctor.prototype.sourceCombatState
  sourceCombatStage = ctor.prototype.stageSourceCombat
  sourceActorWordsRead = ctor.prototype.sourceActorWords
  dialogueActorInterrupt = ctor.prototype.prepareNativeDialoguePlayerInterruption
  dialogueActorTurn = ctor.prototype.requestNativeDialoguePlayerTurn
  dialogueActorsPrepare = ctor.prototype.prepareNativeDialogueActors
  fidgetWorldRegister = ctor.prototype.registerSourceFidget
  pcFidgetClaimRead = ctor.prototype.sourcePcFidgetAidClaim
  attackNativePointLight = ctor.prototype.sourceAttackNativePointLight
  attackPerceptionRead = ctor.prototype.sourceAttackPerceptionRay
  npcPcMeleeDamageOwners = ctor.prototype.npcPcMeleeDamageOwners
  nativeAttackNotification = ctor.prototype.notifyNativeAttack
  nativeMeleeEvent = ctor.prototype.invokeNativeMeleeEvent
  nativeMeleeDamage = ctor.prototype.applyNativeMeleeDamage
  nativeMeleeEffects = ctor.prototype.renderNativeMeleeHit
  nativeMeleeScriptClaim = ctor.prototype.nativeMeleeScriptClaim
  nativeMeleeDamageOwners = ctor.prototype.nativeMeleeDamageOwners
}


export let pickupCounterRead!: typeof AuthorityOriginalSpellWorld.prototype.readPickupCounter
export let npcPickupCounterRead!: typeof AuthorityOriginalSpellWorld.prototype.readNpcPickupCounter
export let pickupCounterRetire!: typeof AuthorityOriginalSpellWorld.prototype.retirePickupCounter
/** Diagnostic raw operand; this scalar alone grants no Source action. */
export function readAuthorityOriginalPickupCounter(world: AuthorityOriginalSpellWorld): number {
  return animationApply(pickupCounterRead, world, [])
}
/** Actual constructor/effect operand seam, never a cached boolean approval. */
export function readAuthorityOriginalNpcPickupCounter(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(npcPickupCounterRead, world, [queue, expected, draft])
}
/** Called synchronously by Server.stop before its first await. */
export function retireAuthorityOriginalPickupCounter(world: AuthorityOriginalSpellWorld): void {
  animationApply(pickupCounterRetire, world, [])
}

// Capture after class initialization. Consumers may import this binding through
// the Motion/World cycle without reading a class prototype during module setup.
export let readNpcRouteEditor!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRouteEditor
export let assertNpcRouteSceneryEffectTargetsExcluded!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRouteSceneryEffectTargetsExcluded
export let assertNpcRouteCastingGoalPolicy!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRouteCastingGoalPolicy
export let assertNpcRunQueue!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRunQueue
export let prepareLegacyNpcWorld!: typeof AuthorityOriginalSpellWorld.prototype.prepareNpcMotionFinalizedWorld
export let readNpcRunQueueInitialState!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunQueueInitialState
export let readNpcRunQueuePolicy!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunQueuePolicy
export let accountNpcRun!: typeof AuthorityOriginalSpellWorld.prototype.accountNpcRun
export let readNpcRunCasting!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunCasting
export let disposeNpcRunWorld!: typeof AuthorityOriginalSpellWorld.prototype.dispose
export function assertAuthorityOriginalNpcRunQueueWorld(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft | null,
  phase: AuthorityOriginalNpcRunQueuePhase,
): void {
  assertNpcRunQueue.call(world, queue, expected, draft, phase)
}
export function readAuthorityOriginalNpcRunQueueInitialState(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): AuthorityOriginalNpcRunQueueInitialState {
  return readNpcRunQueueInitialState.call(world, queue, expected)
}
export function readAuthorityOriginalNpcRunQueuePolicy(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): AuthorityOriginalNpcRunQueuePolicy {
  return readNpcRunQueuePolicy.call(world, queue, expected, draft)
}
export function accountAuthorityOriginalNpcRun(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  operation: 'admit' | 'debit' | 'stop',
  cost: number,
): 1 {
  return accountNpcRun.call(world, queue, expected, draft, operation, cost)
}
export function readAuthorityOriginalNpcRunCasting(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
): AuthorityOriginalSpellCasting {
  return readNpcRunCasting.call(world, queue, expected)
}
export function readAuthorityOriginalNpcRouteEditor(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): AuthorityEditorSpellAdmissionWorld {
  return readNpcRouteEditor.call(world, expected)
}
export function assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): void {
  assertNpcRouteSceneryEffectTargetsExcluded.call(world, expected)
}
export function assertAuthorityOriginalNpcRouteCastingGoalPolicy(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): void {
  assertNpcRouteCastingGoalPolicy.call(world, expected)
}

export let arbitrateNpcRunPriority!: typeof AuthorityOriginalSpellWorld.prototype.arbitrateNpcRunPriority
export function arbitrateAuthorityOriginalNpcRunPriority(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  actorId: string,
  priority: 2,
  secondary: 0,
  forced: 1,
  draft: ScriptTransactionDraft,
): 1 {
  return arbitrateNpcRunPriority.call(world, queue, expected, actorId, priority, secondary, forced, draft)
}

export let bindNpcRouteSourceServer!: typeof AuthorityOriginalSpellWorld.prototype.bindNpcRouteSourceServer
export let assertNpcRouteSceneryGoalPolicy!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRouteSceneryGoalPolicy
export let presentNpcRunMutedSound!: typeof AuthorityOriginalSpellWorld.prototype.presentNpcRunMutedSound
export function bindAuthorityOriginalNpcRouteSourceServer(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
): void {
  bindNpcRouteSourceServer.call(world, server)
}
export function assertAuthorityOriginalNpcRouteSceneryGoalPolicy(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): void {
  assertNpcRouteSceneryGoalPolicy.call(world, expected)
}
export function presentAuthorityOriginalNpcRunMutedSound(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  soundId: number,
): void {
  presentNpcRunMutedSound.call(world, queue, expected, draft, soundId)
}

export const planningWorldDescriptor = Object.getOwnPropertyDescriptor,
  planningWorldPrototype = Object.getPrototypeOf,
  planningWorldKeys = Reflect.ownKeys,
  planningWorldFreeze = Object.freeze
export let readNpcPlanningOwners!: typeof AuthorityOriginalSpellWorld.prototype.readNpcPlanningOwners
export function readAuthorityOriginalNpcPlanningOwners(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): Readonly<{
  pcMotion: AuthorityOriginalPcMotion | null
  npcMotion: AuthorityOriginalNpcMotion | null
  currentAid: AuthorityOriginalCurrentAid
  pcInputs: AuthorityOriginalPcMotionInputs | null
  currentAidContent: AuthorityOriginalSpellWorldOptions['lightContent']
}> {
  return readNpcPlanningOwners.call(world, expected)
}

export let assertSpeechFacingWriters!: typeof AuthorityOriginalSpellWorld.prototype.assertSpeechFacingWriters
export function assertAuthorityOriginalSpeechFacingWriters(
  world: AuthorityOriginalSpellWorld,
  expected: Parameters<AuthorityOriginalSpellWorld['assertSpeechFacingWriters']>[0],
  actor: AuthorityEntity,
): void {
  assertSpeechFacingWriters.call(world, expected, actor)
}

export const actorAnimationMapGet = Map.prototype.get
export let actorAnimationRestoreEnrollment!: typeof AuthorityOriginalSpellWorld.prototype.readActorAnimationRestoreEnrollment
export let actorAnimationOwners!: typeof AuthorityOriginalSpellWorld.prototype.readActorAnimationOwners
export let actorAnimationActor!: typeof AuthorityOriginalSpellWorld.prototype.reviewActorAnimationActor
export let actorAnimationExternal!: typeof AuthorityOriginalSpellWorld.prototype.readActorAnimationExternalSlots
export const actorAnimationApply = Reflect.apply
export function readAuthorityOriginalActorAnimationOwners(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
): ReturnType<AuthorityOriginalSpellWorld['readActorAnimationOwners']> {
  return actorAnimationApply(actorAnimationOwners, world, [owner])
}
export function reviewAuthorityOriginalActorAnimationActor(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  id: string,
  draft?: ScriptTransactionDraft,
  purpose: 'turn' | 'presentation' = 'turn',
): ReturnType<AuthorityOriginalSpellWorld['reviewActorAnimationActor']> {
  return actorAnimationApply(actorAnimationActor, world, [owner, id, draft, purpose])
}
export function readAuthorityOriginalActorAnimationExternalSlots(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
): ReturnType<AuthorityOriginalSpellWorld['readActorAnimationExternalSlots']> {
  return actorAnimationApply(actorAnimationExternal, world, [owner])
}

export function readAuthorityOriginalActorAnimationRestoreEnrollment(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  id: string,
  generation: AuthorityOriginalSourceRestoreGeneration,
  expected: AuthorityOriginalSourceRestoreOwners,
): ReturnType<AuthorityOriginalSpellWorld['readActorAnimationRestoreEnrollment']> {
  return actorAnimationApply(actorAnimationRestoreEnrollment, world, [owner, id, generation, expected])
}

// Fixed defining-module routes into the private common animation owner.
export let commonAnimationRoute0!: typeof AuthorityOriginalSpellWorld.prototype.assertCastingAnimationSchedulerBinding
export let sourceAttackInputOwnersRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackInputOwners
export let sourceAttackTargetInputMetadataRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackTargetInputMetadata
export let npcImpactSocialEnrollmentRead!: typeof AuthorityOriginalSpellWorld.prototype.npcImpactSocialEnrollment
export let npcImpactFlagClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.npcImpactFlagClaim
export let sourceNpcImpactFlagsRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceNpcImpactFlags
export let npcCombatScriptClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.npcCombatScriptClaim
export let npcDamageScriptClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.npcDamageScriptClaim
export function readAuthorityNpcDamageScriptClaim(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcDamageScriptClaim']> {
  return animationApply(npcDamageScriptClaimRead, world, [scripts, draft])
}
export let nativeNpcDamageClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.nativeNpcDamageClaim
export function readAuthorityNativeNpcDamageClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  coordinator: AuthorityNativeNpcDamage,
  context: OriginalCombatContext,
  prepared: Extract<OriginalDamagePreparation, { status: 'prepared' }>,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeNpcDamageClaim']> {
  return animationApply(nativeNpcDamageClaimRead, world, [native, coordinator, context, prepared, draft])
}
export function readAuthorityNpcCombatScriptClaim(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcCombatScriptClaim']> {
  return animationApply(npcCombatScriptClaimRead, world, [scripts, draft])
}
export let nativeTargetRotationPlanning!: typeof AuthorityOriginalSpellWorld.prototype.assertNativeTargetRotationPlanning
export function assertAuthorityOriginalNativeTargetRotationPlanning(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): void {
  animationApply(nativeTargetRotationPlanning, world, [owner, native, aid, actor])
}
export function readAuthorityOriginalNpcImpactSocialEnrollment(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
): ReturnType<AuthorityOriginalSpellWorld['npcImpactSocialEnrollment']> {
  return animationApply(npcImpactSocialEnrollmentRead, world, [social])
}
export function readAuthorityOriginalNpcImpactFlagClaim(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcImpactFlagClaim']> {
  return animationApply(npcImpactFlagClaimRead, world, [social, actor, draft])
}
export function readAuthorityOriginalSourceNpcImpactFlags(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return animationApply(sourceNpcImpactFlagsRead, world, [inputs, target, draft])
}
export let sourceAttackTargetPcLeaderRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackTargetPcLeader
export let sourceNpcExperienceRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceNpcExperience
export function readAuthorityOriginalSourceNpcExperience(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return animationApply(sourceNpcExperienceRead, world, [inputs, target, draft])
}
export function readAuthorityOriginalSourceAttackInputOwners(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackInputOwners']> {
  return animationApply(sourceAttackInputOwnersRead, world, [])
}
export function readAuthorityOriginalSourceAttackTargetInputMetadata(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackTargetInputMetadata']> {
  return animationApply(sourceAttackTargetInputMetadataRead, world, [inputs, target])
}
export let nativeTargetGoldHeld!: typeof AuthorityOriginalSpellWorld.prototype.nativeTargetHeldGold
export function readAuthorityOriginalNativeTargetHeldGold(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['nativeTargetHeldGold']>
): void {
  animationApply(nativeTargetGoldHeld, world, args)
}
export let nativeTargetOrdinaryHeldWeight!: typeof AuthorityOriginalSpellWorld.prototype.nativeTargetOrdinaryHeldWeight
export function readAuthorityOriginalNativeTargetOrdinaryHeldWeight(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['nativeTargetOrdinaryHeldWeight']>
): number {
  return animationApply(nativeTargetOrdinaryHeldWeight, world, args)
}
export function readAuthorityOriginalSourceAttackTargetPcLeader(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): string | null {
  return animationApply(sourceAttackTargetPcLeaderRead, world, [native, target, draft])
}
export function assertAuthorityOriginalCastingAnimationSchedulerBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertCastingAnimationSchedulerBinding']>
): ReturnType<AuthorityOriginalSpellWorld['assertCastingAnimationSchedulerBinding']> {
  return animationApply(commonAnimationRoute0, world, args)
}
export let commonAnimationRoute1!: typeof AuthorityOriginalSpellWorld.prototype.castingAnimationSchedulerWork
export function readAuthorityOriginalCastingAnimationSchedulerWork(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['castingAnimationSchedulerWork']>
): ReturnType<AuthorityOriginalSpellWorld['castingAnimationSchedulerWork']> {
  return animationApply(commonAnimationRoute1, world, args)
}
export let commonAnimationRoute2!: typeof AuthorityOriginalSpellWorld.prototype.castingAnimationClock
export function readAuthorityOriginalCastingAnimationClock(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['castingAnimationClock']>
): ReturnType<AuthorityOriginalSpellWorld['castingAnimationClock']> {
  return animationApply(commonAnimationRoute2, world, args)
}
export let commonAnimationRoute3!: typeof AuthorityOriginalSpellWorld.prototype.castingAnimationSnapshot
export function readAuthorityOriginalCastingAnimationSnapshot(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['castingAnimationSnapshot']>
): ReturnType<AuthorityOriginalSpellWorld['castingAnimationSnapshot']> {
  return animationApply(commonAnimationRoute3, world, args)
}
export let commonAnimationRoute4!: typeof AuthorityOriginalSpellWorld.prototype.castingAnimationRestore
export function readAuthorityOriginalCastingAnimationRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['castingAnimationRestore']>
): ReturnType<AuthorityOriginalSpellWorld['castingAnimationRestore']> {
  return animationApply(commonAnimationRoute4, world, args)
}
export let commonAnimationRoute5!: typeof AuthorityOriginalSpellWorld.prototype.captureCastingAnimationRegistration
export function captureAuthorityOriginalCastingAnimationRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['captureCastingAnimationRegistration']>
): ReturnType<AuthorityOriginalSpellWorld['captureCastingAnimationRegistration']> {
  return animationApply(commonAnimationRoute5, world, args)
}
export let commonAnimationRoute6!: typeof AuthorityOriginalSpellWorld.prototype.assertCastingAnimationRegistration
export function assertAuthorityOriginalCastingAnimationRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertCastingAnimationRegistration']>
): ReturnType<AuthorityOriginalSpellWorld['assertCastingAnimationRegistration']> {
  return animationApply(commonAnimationRoute6, world, args)
}
export let commonAnimationRoute7!: typeof AuthorityOriginalSpellWorld.prototype.assertActorAnimationSchedulerBinding
export function assertAuthorityOriginalActorAnimationSchedulerBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertActorAnimationSchedulerBinding']>
): ReturnType<AuthorityOriginalSpellWorld['assertActorAnimationSchedulerBinding']> {
  return animationApply(commonAnimationRoute7, world, args)
}
export let commonAnimationRoute8!: typeof AuthorityOriginalSpellWorld.prototype.actorAnimationSchedulerWork
export function readAuthorityOriginalActorAnimationSchedulerWork(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['actorAnimationSchedulerWork']>
): ReturnType<AuthorityOriginalSpellWorld['actorAnimationSchedulerWork']> {
  return animationApply(commonAnimationRoute8, world, args)
}
export let commonAnimationRoute9!: typeof AuthorityOriginalSpellWorld.prototype.actorAnimationSchedulerRestore
export function readAuthorityOriginalActorAnimationSchedulerRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['actorAnimationSchedulerRestore']>
): ReturnType<AuthorityOriginalSpellWorld['actorAnimationSchedulerRestore']> {
  return animationApply(commonAnimationRoute9, world, args)
}
export let commonAnimationRoute10!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRunSchedulerBinding
export function assertAuthorityOriginalNpcRunSchedulerBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertNpcRunSchedulerBinding']>
): ReturnType<AuthorityOriginalSpellWorld['assertNpcRunSchedulerBinding']> {
  return animationApply(commonAnimationRoute10, world, args)
}
export let commonAnimationRoute11!: typeof AuthorityOriginalSpellWorld.prototype.npcRunSchedulerWork
export function readAuthorityOriginalNpcRunSchedulerWork(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcRunSchedulerWork']>
): ReturnType<AuthorityOriginalSpellWorld['npcRunSchedulerWork']> {
  return animationApply(commonAnimationRoute11, world, args)
}
export let commonAnimationRoute12!: typeof AuthorityOriginalSpellWorld.prototype.npcRunSchedulerClock
export function readAuthorityOriginalNpcRunSchedulerClock(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcRunSchedulerClock']>
): ReturnType<AuthorityOriginalSpellWorld['npcRunSchedulerClock']> {
  return animationApply(commonAnimationRoute12, world, args)
}
export let commonAnimationRunCheckpoint!: typeof AuthorityOriginalSpellWorld.prototype.npcRunSchedulerSnapshot
export function readAuthorityOriginalNpcRunSchedulerSnapshot(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcRunSchedulerSnapshot']>
): ReturnType<AuthorityOriginalSpellWorld['npcRunSchedulerSnapshot']> {
  return animationApply(commonAnimationRunCheckpoint, world, args)
}
export let commonAnimationRunRestore!: typeof AuthorityOriginalSpellWorld.prototype.npcRunSchedulerRestore
export function readAuthorityOriginalNpcRunSchedulerRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcRunSchedulerRestore']>
): ReturnType<AuthorityOriginalSpellWorld['npcRunSchedulerRestore']> {
  return animationApply(commonAnimationRunRestore, world, args)
}
export let commonAnimationRoute13!: typeof AuthorityOriginalSpellWorld.prototype.captureNpcRunSchedulerRegistration
export function captureAuthorityOriginalNpcRunSchedulerRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['captureNpcRunSchedulerRegistration']>
): ReturnType<AuthorityOriginalSpellWorld['captureNpcRunSchedulerRegistration']> {
  return animationApply(commonAnimationRoute13, world, args)
}
export let commonAnimationRoute14!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcRunSchedulerRegistration
export function assertAuthorityOriginalNpcRunSchedulerRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertNpcRunSchedulerRegistration']>
): ReturnType<AuthorityOriginalSpellWorld['assertNpcRunSchedulerRegistration']> {
  return animationApply(commonAnimationRoute14, world, args)
}
export let commonAnimationRoute15!: typeof AuthorityOriginalSpellWorld.prototype.stageAnimationClock
export function stageAuthorityOriginalAnimationClock(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['stageAnimationClock']>
): ReturnType<AuthorityOriginalSpellWorld['stageAnimationClock']> {
  return animationApply(commonAnimationRoute15, world, args)
}
export let commonAnimationRoute16!: typeof AuthorityOriginalSpellWorld.prototype.drainAnimationScheduler
export function drainAuthorityOriginalAnimationScheduler(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['drainAnimationScheduler']>
): ReturnType<AuthorityOriginalSpellWorld['drainAnimationScheduler']> {
  return animationApply(commonAnimationRoute16, world, args)
}
export let commonAnimationBoundarySteps!: typeof AuthorityOriginalSpellWorld.prototype.animationSchedulerBoundaries
export function iterateAuthorityOriginalAnimationScheduler(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['animationSchedulerBoundaries']> {
  return animationApply(commonAnimationBoundarySteps, world, [])
}
export let commonAnimationRoute17!: typeof AuthorityOriginalSpellWorld.prototype.prepareAnimationFinalizedWorld
export function prepareAuthorityOriginalAnimationFinalizedWorld(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareAnimationFinalizedWorld']>
): ReturnType<AuthorityOriginalSpellWorld['prepareAnimationFinalizedWorld']> {
  return animationApply(commonAnimationRoute17, world, args)
}
export let commonAnimationRoute18!: typeof AuthorityOriginalSpellWorld.prototype.animationSchedulerSnapshot
export function snapshotAuthorityOriginalAnimationScheduler(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['animationSchedulerSnapshot']>
): ReturnType<AuthorityOriginalSpellWorld['animationSchedulerSnapshot']> {
  return animationApply(commonAnimationRoute18, world, args)
}
export let commonAnimationStep!: typeof AuthorityOriginalSpellWorld.prototype.stepAnimationSchedulerEvent
export function stepAuthorityOriginalAnimationEvent(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['stepAnimationSchedulerEvent']> {
  return animationApply(commonAnimationStep, world, [draft])
}
export const nativeOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
export let sourceAttackOverlayBits!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackOwnedOverlayBits
export function readAuthorityOriginalSourceAttackOwnedOverlayBits(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
): number | undefined {
  return animationApply(sourceAttackOverlayBits, world, [inputs, actor])
}
export let nativeDamageActorEnrollment!: typeof AuthorityOriginalSpellWorld.prototype.nativeDamageActorEnrollment
export function readAuthorityOriginalNativeDamageActorEnrollment(
  world: AuthorityOriginalSpellWorld,
  pool: AuthorityEyeCandyPool,
  grant: object,
  content: OriginalAnimEyeCandyContent,
): ReturnType<AuthorityOriginalSpellWorld['nativeDamageActorEnrollment']> {
  return animationApply(nativeDamageActorEnrollment, world, [pool, grant, content])
}
export let damageOverlayActorAssert!: typeof AuthorityOriginalSpellWorld.prototype.assertDamageOverlayActor
export function assertAuthorityOriginalDamageOverlayActor(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertDamageOverlayActor']>
): void {
  animationApply(damageOverlayActorAssert, world, args)
}
export let damageOverlayRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.damageOverlayRestoreReading
export let damageOverlayRestorePublish!: typeof AuthorityOriginalSpellWorld.prototype.publishDamageOverlayRestore
export function publishAuthorityOriginalDamageOverlayRestore(
  world: AuthorityOriginalSpellWorld,
  pool: AuthorityEyeCandyPool,
  grant: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
): void {
  animationApply(damageOverlayRestorePublish, world, [pool, grant, generation])
}
export function readAuthorityOriginalDamageOverlayRestore(
  world: AuthorityOriginalSpellWorld,
  pool: AuthorityEyeCandyPool,
  grant: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['damageOverlayRestoreReading']> {
  return animationApply(damageOverlayRestoreRead, world, [pool, grant, generation, phase])
}
export let nativePcAidRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.nativePcAidRestoreReading
export function readAuthorityOriginalNativePcAidRestore(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['nativePcAidRestoreReading']> {
  return animationApply(nativePcAidRestoreRead, world, [owner, generation, phase])
}
export let nativePcMotionRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.nativePcMotionRestoreReading
export function readAuthorityOriginalNativePcMotionRestore(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalPcMotion,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['nativePcMotionRestoreReading']> {
  return animationApply(nativePcMotionRestoreRead, world, [owner, generation, phase])
}
export let damageOverlayAssert!: typeof AuthorityOriginalSpellWorld.prototype.assertDamageOverlayBinding
export let damageOverlayClaim!: typeof AuthorityOriginalSpellWorld.prototype.damageOverlayClaim
export let nativeDamageStatus!: typeof AuthorityOriginalSpellWorld.prototype.sourceDamageStatus
export function assertAuthorityOriginalDamageOverlayBinding(
  world: AuthorityOriginalSpellWorld,
  pool: AuthorityEyeCandyPool,
  grant: object,
  content: OriginalAnimEyeCandyContent,
): void {
  animationApply(damageOverlayAssert, world, [pool, grant, content])
}
export function readAuthorityOriginalDamageOverlayClaim(
  world: AuthorityOriginalSpellWorld,
  pool: AuthorityEyeCandyPool,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDamageOverlayClaim {
  return animationApply(damageOverlayClaim, world, [pool, grant, draft])
}
export function readAuthorityOriginalSourceDamageAnimationStatus(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceDamageStatus']> {
  return animationApply(nativeDamageStatus, world, [native, draft])
}
export let commonAnimationView!: typeof AuthorityOriginalSpellWorld.prototype.animationSchedulerView
export function readAuthorityOriginalAnimationView(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['animationSchedulerView']> {
  return animationApply(commonAnimationView, world, [])
}

export let originalNpcAgendaMove!: typeof AuthorityOriginalSpellWorld.prototype.requestNpcAgendaMove
export let npcAgendaPickupPriority!: typeof AuthorityOriginalSpellWorld.prototype.arbitrateNpcAgendaPickupPriority
export function arbitrateAuthorityOriginalNpcAgendaPickupPriority(
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(npcAgendaPickupPriority, world, [actor, draft])
}
export function requestAuthorityOriginalNpcAgendaMove(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestNpcAgendaMove']>
): ReturnType<AuthorityOriginalSpellWorld['requestNpcAgendaMove']> {
  return animationApply(originalNpcAgendaMove, world, args)
}

export let npcMovementDisposeCheck!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcMovementCanDispose
export let npcMovementRowsRead!: typeof AuthorityOriginalSpellWorld.prototype.npcMovementRows
export let npcMovementSnapshot!: typeof AuthorityOriginalSpellWorld.prototype.npcMovementCheckpointSnapshot
export let npcMovementFinalize!: typeof AuthorityOriginalSpellWorld.prototype.prepareNpcMovementFinalizedWorld
export let npcMotionReadFor!: typeof AuthorityOriginalSpellWorld.prototype.npcMotionFor
export function assertAuthorityOriginalNpcMovementCanDispose(world: AuthorityOriginalSpellWorld): void {
  animationApply(npcMovementDisposeCheck, world, [])
}
export function readAuthorityOriginalNpcMovementRows(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['npcMovementRows']> {
  return animationApply(npcMovementRowsRead, world, [])
}
export function snapshotAuthorityOriginalNpcMovement(
  world: AuthorityOriginalSpellWorld,
): OriginalNpcMovementSnapshot | null {
  return animationApply(npcMovementSnapshot, world, [])
}
export function prepareAuthorityOriginalNpcMovementFinalizedWorld(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): PreparedAuthorityOriginalNpcMovementWorld | undefined {
  return animationApply(npcMovementFinalize, world, [draft])
}
export function readAuthorityOriginalNpcMotionFor(
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalNpcMotion | null {
  return animationApply(npcMotionReadFor, world, [actor])
}

export let npcActorPriority!: typeof AuthorityOriginalSpellWorld.prototype.readNpcActorPriority
export let npcRunActorPriority!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunActorPriority
export function readAuthorityOriginalNpcActorPriority(
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(npcActorPriority, world, [actor, draft])
}
export function readAuthorityOriginalNpcRunActorPriority(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
  phase: AuthorityOriginalNpcRunQueuePhase,
): number {
  return animationApply(npcRunActorPriority, world, [queue, expected, draft, phase])
}

export let npcEquipmentRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcEquipmentRestore
export const npcEquipmentRestoreApply = Reflect.apply
export function assertAuthorityOriginalNpcEquipmentWorldRestore(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalNpcEquipment,
  token: AuthorityOriginalNpcEquipmentOwnershipRestore,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: Transaction,
  proof: object,
): void {
  npcEquipmentRestoreApply(npcEquipmentRestoreRead, world, [owner, token, generation, transaction, proof])
}

export let npcAgendaRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcAgendaRestore
export function assertAuthorityOriginalNpcAgendaWorldRestore(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalNpcAgenda,
  root: AuthorityOriginalNpcScriptMovementRoot,
  token: object,
  generation: AuthorityOriginalSourceRestoreGeneration,
  transaction: Transaction,
  proof: OriginalSocialNpcEquipmentRestore,
  phase: AuthorityOriginalSourceRestorePhase,
): void {
  Reflect.apply(npcAgendaRestoreRead, world, [owner, root, token, generation, transaction, proof, phase])
}

export const npcCapturePrepare = AuthorityRuntimeReferences.prototype.prepareCaptures,
  npcCaptureDiscard = AuthorityRuntimeReferences.prototype.discardCaptures,
  npcCaptureHandle = AuthorityRuntimeReferences.prototype.handleFor
export let npcRegistrationCapture!: typeof AuthorityOriginalSpellWorld.prototype.appendNpcRunRegistrationCaptures
export let npcRegistrationCaptureRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRunCaptures
export let npcRegistrationCaptureFinalize!: typeof AuthorityOriginalSpellWorld.prototype.prepareNpcRunCaptureFinalizedWorld
export function appendAuthorityOriginalNpcRunRegistrationCaptures(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  target: AuthorityOriginalNpcPickupTarget,
  draft: ScriptTransactionDraft,
): readonly OriginalNotificationReference[] {
  return animationApply(npcRegistrationCapture, world, [queue, expected, target, draft])
}
export function readAuthorityOriginalNpcRunCaptures(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): AuthorityRuntimeCaptureBatch | undefined {
  return animationApply(npcRegistrationCaptureRead, world, [draft])
}
export function prepareAuthorityOriginalNpcRunCaptureFinalizedWorld(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): PreparedAuthoritySpatialMoves | undefined {
  return animationApply(npcRegistrationCaptureFinalize, world, [draft])
}

export let npcRunRegistrationEnabled!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunRegistrationEnabled
export function readAuthorityOriginalNpcRunRegistrationEnabled(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(npcRunRegistrationEnabled, world, [queue, expected, draft])
}

export let npcRunCombatMode!: typeof AuthorityOriginalSpellWorld.prototype.readNpcRunCombatMode
export function readAuthorityOriginalNpcRunCombatMode(
  world: AuthorityOriginalSpellWorld,
  queue: AuthorityOriginalNpcRunQueue,
  expected: AuthorityOriginalNpcRunQueueOptions,
  draft: ScriptTransactionDraft,
): 0 {
  return animationApply(npcRunCombatMode, world, [queue, expected, draft])
}

export let npcPickupRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestNpcPickup
export function requestAuthorityOriginalNpcPickup(
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(npcPickupRequest, world, [actor, target, draft])
}

export let npcCapturedRouteRevision!: typeof AuthorityOriginalSpellWorld.prototype.matchesNpcRunCapturedRouteRevision
export let npcCapturedUniverseFinalize!: typeof AuthorityOriginalSpellWorld.prototype.prepareNpcRunCapturedUniverseFinalizedWorld
export let npcCapturedUniverseWith!: typeof AuthorityOriginalSpellWorld.prototype.withNpcRunCapturedUniverse
export let npcCaptureSuppliers!: typeof AuthorityOriginalSpellWorld.prototype.withNpcRunCaptureSuppliers
export function prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  registry: ReadonlyMap<string, Entity>,
  universe: AuthorityReferenceUniverse,
  registration: StagedEntityRegistration,
): PreparedAuthorityOriginalNpcCapturedUniverseWorld | undefined {
  return animationApply(npcCapturedUniverseFinalize, world, [draft, registry, universe, registration])
}
export function withAuthorityOriginalNpcRunCapturedUniverse<T>(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  references: PreparedRuntimeReferences,
  body: () => T,
): T {
  return animationApply(npcCapturedUniverseWith, world, [draft, references, body])
}
export function matchesAuthorityOriginalNpcRunCapturedRouteRevision(
  world: AuthorityOriginalSpellWorld,
  route: AuthorityOriginalNpcRouteWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  references: AuthorityRuntimeReferences,
  expected: object,
): boolean {
  return animationApply(npcCapturedRouteRevision, world, [route, actor, draft, references, expected])
}

export function withAuthorityOriginalNpcRunCaptureSuppliers<T>(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  body: (review: AuthorityRuntimeReferenceCaptureSupplierReview | undefined) => T,
): T {
  return animationApply(npcCaptureSuppliers, world, [draft, body])
}

export let normalRetainedPickup!: typeof AuthorityOriginalSpellWorld.prototype.hasRetainedNpcPickupTarget
export function hasAuthorityOriginalSourceRetainedNpcPickupTarget(world: AuthorityOriginalSpellWorld): boolean {
  return normalApply(normalRetainedPickup, world, [])
}

export let normalPrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareRegistrationPrefix
export let normalWith!: typeof AuthorityOriginalSpellWorld.prototype.withRegistrationSuppliers
export let normalGeneration!: typeof AuthorityOriginalSpellWorld.prototype.assertRegistrationGeneration
export let normalRouteEditor!: typeof AuthorityOriginalSpellWorld.prototype.readRegistrationRouteEditor
export let normalQueueWorld!: typeof AuthorityOriginalSpellWorld.prototype.assertRegistrationQueueWorld
export let normalQueuePrefix!: typeof AuthorityOriginalSpellWorld.prototype.assertRegistrationQueuePrefix
export let normalOperation!: typeof AuthorityOriginalSpellWorld.prototype.assertRegistrationOperation
export let normalSupplier!: typeof AuthorityOriginalSpellWorld.prototype.reviewRegistrationSupplier
export let normalCurrent!: typeof AuthorityOriginalSpellWorld.prototype.reviewRegistrationCurrentSupplier
export let normalBind!: typeof AuthorityOriginalSpellWorld.prototype.bindRegistrationReferences
export let normalComplete!: typeof AuthorityOriginalSpellWorld.prototype.completeRegistrationPrefix
export let normalDispose!: typeof AuthorityOriginalSpellWorld.prototype.disposeRegistrationPrefix
export function prepareAuthorityOriginalSourceRegistrationPrefix(
  world: AuthorityOriginalSpellWorld,
  registration: StagedEntityRegistration,
  registry: ReadonlyMap<string, Entity>,
): AuthorityOriginalSourceRegistrationPrefix {
  return normalApply(normalPrepare, world, [registration, registry])
}
export function withAuthorityOriginalSourceRegistrationSuppliers<T>(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  body: (
    operation: AuthorityOriginalSourceRegistrationOperation,
    review: AuthorityRuntimeReferenceCaptureSupplierReview,
  ) => T,
): T {
  return normalApply(normalWith, world, [prefix, body])
}
export function assertAuthorityOriginalSourceRegistrationQueuePrefix(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  queue: AuthorityOriginalNpcRunQueue,
  options: AuthorityOriginalNpcRunQueueOptions,
): void {
  normalApply(normalQueuePrefix, world, [prefix, queue, options])
}
export function assertAuthorityOriginalSourceRegistrationOperation(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
): void {
  normalApply(normalOperation, world, [prefix, operation])
}
export function reviewAuthorityOriginalSourceRegistrationSupplier<T>(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
  body: () => T,
): T {
  return normalApply(normalSupplier, world, [prefix, operation, body])
}
export function reviewAuthorityOriginalSourceRegistrationCurrentSupplier<T>(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  body: () => T,
): T {
  return normalApply(normalCurrent, world, [prefix, body])
}
export function bindAuthorityOriginalSourceRegistrationReferences(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  references: PreparedRuntimeReferences,
): void {
  normalApply(normalBind, world, [prefix, references])
}
export function completeAuthorityOriginalSourceRegistrationPrefix(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): void {
  normalApply(normalComplete, world, [prefix])
}
export function disposeAuthorityOriginalSourceRegistrationPrefix(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): void {
  normalApply(normalDispose, world, [prefix])
}

export function assertAuthorityOriginalSourceRegistrationQueueWorld(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  queue: AuthorityOriginalNpcRunQueue,
  options: AuthorityOriginalNpcRunQueueOptions,
): void {
  normalApply(normalQueueWorld, world, [prefix, queue, options])
}

export function readAuthorityOriginalSourceRegistrationRouteEditor(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  operation: AuthorityOriginalSourceRegistrationOperation,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteBindings,
): AuthorityEditorSpellAdmissionWorld {
  return normalApply(normalRouteEditor, world, [prefix, operation, route, expected])
}

export function assertAuthorityOriginalSourceRegistrationGeneration(
  world: AuthorityOriginalSpellWorld,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  context: import('../AuthorityOriginalSourceRestore').AuthorityOriginalSourceRegistrationContext,
): void {
  normalApply(normalGeneration, world, [prefix, context])
}

export let inventorySpeedChanged!: typeof AuthorityOriginalSpellWorld.prototype.stageInventorySpeedChanged
export function stageAuthorityOriginalInventorySpeedChanged(
  world: AuthorityOriginalSpellWorld,
  grant: AuthorityOriginalInventorySpeedGrant,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalInventorySpeedReading {
  return animationApply(inventorySpeedChanged, world, [grant, actor, draft])
}
export let inventoryNoAnimationGoal!: typeof AuthorityOriginalSpellWorld.prototype.assertInventoryNoAnimationGoal
export function assertAuthorityOriginalInventoryNoAnimationGoal(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalInventorySpeedBindings,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalInventoryNoGoalReading {
  return animationApply(inventoryNoAnimationGoal, world, [expected, actor, draft])
}

export let inventorySpeedBindings!: typeof AuthorityOriginalSpellWorld.prototype.assertInventorySpeedBindings
export function assertAuthorityOriginalInventorySpeedBindings(
  world: AuthorityOriginalSpellWorld,
  expected: AuthorityOriginalInventorySpeedBindings,
): void {
  animationApply(inventorySpeedBindings, world, [expected])
}

export let attackWorldBind!: typeof AuthorityOriginalSpellWorld.prototype.bindSourceAttack
export let attackWorldOwners!: typeof AuthorityOriginalSpellWorld.prototype.attackPayloadOwners
export let attackNativeOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeOwners
export let attackWorldWork!: typeof AuthorityOriginalSpellWorld.prototype.attackSchedulerWork
export let attackWorldCurrent!: typeof AuthorityOriginalSpellWorld.prototype.assertAttackPayloadCurrent
export let attackWorldGoal!: typeof AuthorityOriginalSpellWorld.prototype.attackCommonGoal
export let attackWorldRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceAttack
export let attackWorldCancel!: typeof AuthorityOriginalSpellWorld.prototype.cancelSourceAttack
export let attackWorldStatus!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackStatus
export let attackExecutionView!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackExecutionView
export let attackRestoreOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackRestoreOwners
export function readAuthorityOriginalSourceAttackRestoreOwners(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): AuthorityOriginalSourceRestoreOwners {
  return animationApply(attackRestoreOwners, world, [native])
}
export let nativeAttackRestorePrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareNativeAttackRestore
export let nativeAttackRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.nativeAttackRestoreReading
export let attackPayloadRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.attackPayloadRestoreReading
export let nativeCombatRestoreState!: typeof AuthorityOriginalSpellWorld.prototype.nativeCombatRestoreState
export function readAuthorityOriginalNativeCombatRestoreState(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: 'installed' | 'rollback-complete',
): ReturnType<AuthorityOriginalSpellWorld['nativeCombatRestoreState']> {
  return animationApply(nativeCombatRestoreState, world, [native, generation, phase])
}
export function prepareAuthorityOriginalNativeAttackRestore(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  image: unknown,
  budget: unknown,
  projectileRestore?: AuthorityProjectileBirthRestore,
  bloodRestore?: AuthorityBloodBirthRestore,
): PreparedAuthorityOriginalSourceBinding {
  return animationApply(nativeAttackRestorePrepare, world, [
    native,
    generation,
    image,
    budget,
    projectileRestore,
    bloodRestore,
  ])
}
export function prepareAuthorityOriginalNativeCombatRestore(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  image: unknown,
  budget: unknown,
  projectileRestore?: AuthorityProjectileBirthRestore,
  bloodRestore?: AuthorityBloodBirthRestore,
): PreparedAuthorityOriginalSourceBinding {
  return animationApply(nativeAttackRestorePrepare, world, [
    native,
    generation,
    image,
    budget,
    projectileRestore,
    bloodRestore,
  ])
}
export function readAuthorityOriginalNativeAttackRestore(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['nativeAttackRestoreReading']> {
  return animationApply(nativeAttackRestoreRead, world, [native, generation, phase])
}
export function readAuthorityOriginalAttackPayloadRestore(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['attackPayloadRestoreReading']> {
  return animationApply(attackPayloadRestoreRead, world, [payload, generation, phase])
}
export let attackPcDodge!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativePcDodge
export let attackUseFate!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeUseFate
export let pcFateCommand!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcFateCommand
export let pcFateState!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcFateState
export function performAuthorityOriginalSourceFateCommand(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  choice: OriginalFateChoice,
  operation: 'select' | 'cancel',
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcFateCommand']> {
  return animationApply(pcFateCommand, world, [parent, choice, operation, draft])
}
export function readAuthorityOriginalSourceFateState(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcFateState']> {
  return animationApply(pcFateState, world, [parent, draft])
}
export function useAuthorityOriginalSourceAttackFate(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  target: AuthorityEntity,
  choice: 2 | 3,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativeUseFate']> {
  return animationApply(attackUseFate, world, [native, token, target, choice, draft])
}
export function readAuthorityOriginalSourceAttackPcDodge(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativePcDodge']> {
  return animationApply(attackPcDodge, world, [native, target, draft])
}
export function bindAuthorityOriginalSourceAttack(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  server: AuthorityServer,
): void {
  animationApply(attackWorldBind, world, [native, server])
}
export function readAuthorityOriginalAttackPayloadOwners(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
): ReturnType<AuthorityOriginalSpellWorld['attackPayloadOwners']> {
  return animationApply(attackWorldOwners, world, [payload])
}
export function readAuthorityOriginalSourceAttackNativeOwners(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativeOwners']> {
  return animationApply(attackNativeOwners, world, [native])
}
export let nativeSoundPolicy!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeSoundPolicy
export function readAuthorityOriginalNativeSoundPolicy(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): 'server-muted-v1' {
  return animationApply(nativeSoundPolicy, world, [native, draft])
}
export let nativePcDodge!: typeof AuthorityOriginalSpellWorld.prototype.stageNativePcDodge
export function stageAuthorityOriginalNativePcDodge(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(nativePcDodge, world, [native, token, draft])
}
export let projectileImpactDamageOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourceProjectileImpactDamageOwners
export function readAuthorityOriginalProjectileImpactDamageOwners(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  coordinator: AuthoritySourcePcScriptDamage,
  context: OriginalCombatContext,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceProjectileImpactDamageOwners']> {
  return animationApply(projectileImpactDamageOwners, world, [native, coordinator, context, draft])
}
export function readAuthorityOriginalAttackSchedulerWork(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackSchedulerWork {
  return animationApply(attackWorldWork, world, [payload, draft])
}
export function assertAuthorityOriginalAttackPayloadCurrent(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
  phase: string,
): void {
  animationApply(attackWorldCurrent, world, [payload, draft, phase])
}
export function readAuthorityOriginalAttackCommonGoal(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackCommonGoal | null {
  return animationApply(attackWorldGoal, world, [payload, id, draft])
}
export function requestAuthorityOriginalSourceAttack(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity | null,
  sound: number,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(attackWorldRequest, world, [native, target, sound, draft])
}
export function cancelAuthorityOriginalSourceAttack(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackWorldCancel, world, [native, draft])
}
export function readAuthorityOriginalSourceAttackStatus(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackStatus']> {
  return animationApply(attackWorldStatus, world, [native])
}
export function readAuthorityOriginalSourceAttackExecutionView(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackExecutionView']> {
  return animationApply(attackExecutionView, world, [native])
}
export let nativeCombatCheckpoint!: typeof AuthorityOriginalSpellWorld.prototype.nativeCombatCheckpoint
export function snapshotAuthorityOriginalNativeCombat(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  births: AuthorityProjectileBirths,
): OriginalNativeCombatCheckpoint {
  return animationApply(nativeCombatCheckpoint, world, [native, births])
}

export let sourceAttackCurrentAidOwner!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackCurrentAidOwner
export function readAuthorityOriginalSourceAttackCurrentAidOwner(
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalCurrentAid {
  return animationApply(sourceAttackCurrentAidOwner, world, [])
}

export const attackPresentationOwn = Object.getOwnPropertyDescriptor,
  attackPresentationHas = Object.hasOwn,
  attackPresentationPoolFinalize = AuthorityEyeCandyPool.prototype.prepareFinalizedWorld,
  attackPresentationLightMove = AuthorityObjectLights.prototype.prepareMoves,
  attackPresentationLightPrefix = AuthorityObjectLights.prototype.hasOverlayLightOperations,
  attackPresentationGroundDiscard = AuthoritySourceGroundOrder.prototype.discard,
  attackPresentationInvalidate = AuthorityObjectLights.prototype.stageOverlayWordInvalidation,
  attackPositionInvalidate = AuthorityObjectLights.prototype.stageOverlayPositionInvalidation,
  attackPositionSynchronizedLights = AuthorityObjectLights.prototype.requireSynchronizedPositionLights,
  attackPresentationLightFrame = AuthorityObjectLights.prototype.prepareSourceFrame,
  attackPresentationLightCursor = AuthorityObjectLights.prototype.captureSourceFramePrefix,
  attackPresentationGroundRead = AuthoritySourceGroundOrder.prototype.read,
  attackPresentationGroundStage = AuthoritySourceGroundOrder.prototype.stage,
  attackPresentationGroundPrepare = AuthoritySourceGroundOrder.prototype.prepare
export let attackPresentationPair!: typeof AuthorityOriginalSpellWorld.prototype.assertAttackPresentationBindings
export let attackPresentationPose!: typeof AuthorityOriginalSpellWorld.prototype.peekSourceAttackPose
export let attackPresentationStage!: typeof AuthorityOriginalSpellWorld.prototype.stageAttackPresentation
export let attackPresentationHasFrame!: typeof AuthorityOriginalSpellWorld.prototype.hasAttackPresentation
export function assertAuthorityOriginalAttackPresentationBindings(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  animationApply(attackPresentationPair, world, [native, aid, actor, references])
}
export function peekAuthorityOriginalSourceAttackPose(
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['peekSourceAttackPose']> {
  return animationApply(attackPresentationPose, world, [actor, draft])
}
export function stageAuthorityOriginalAttackWordPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackPresentationStage, world, [native, token, draft, 'word'])
}
export function stageAuthorityOriginalAttackOffsetPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackPresentationStage, world, [native, token, draft, 'offset'])
}
export function hasAuthorityOriginalAttackPresentation(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): boolean {
  return animationApply(attackPresentationHasFrame, world, [draft])
}

/** Normalize only genuine defining prepared receipts. Optional Script hooks
 * remain optional at their producer; this adapter supplies no operation proof. */
export function attackPresentationParticipant(value: PreparedScriptParticipant): PreparedAuthoritySpatialMoves {
  const before = value.preflightApply,
    install = value.apply,
    undoBefore = value.preflightRollback,
    undo = value.rollback,
    publish = value.publish,
    discard = value.discard
  return animationFreeze({
    preflightApply() {
      if (before) animationApply(before, value, [])
    },
    apply() {
      animationApply(install, value, [])
    },
    preflightRollback() {
      if (undoBefore) animationApply(undoBefore, value, [])
    },
    rollback() {
      animationApply(undo, value, [])
    },
    publish() {
      if (publish) animationApply(publish, value, [])
    },
    discard() {
      if (discard) animationApply(discard, value, [])
    },
  })
}

export let attackNativeMetadata!: typeof AuthorityOriginalSpellWorld.prototype.assertSourceAttackNativeMetadata
/** Metadata-only final close; not Source/actor/action or absence-of-writer proof. */
export function assertAuthorityOriginalSourceAttackNativeMetadata(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): void {
  animationApply(attackNativeMetadata, world, [native])
}

export let attackNativeRay!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeRay
export function traceAuthorityOriginalSourceAttackNativeRay(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  targetLocation: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativeRay']> {
  return animationApply(attackNativeRay, world, [native, target, targetLocation, draft])
}

export let attackPoseRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackPoseProjection
export let attackPoseBinding!: typeof AuthorityOriginalSpellWorld.prototype.assertSourceAttackInputPoseBinding
export const attackPlacementRead = readAuthorityPartyPlacementPhysical
export const attackSpatialPrepare = AuthoritySpatialJournal.prototype.prepare
export function readAuthorityOriginalSourceAttackPoseProjection(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): AuthorityOriginalSourceAttackPoseProjection {
  return animationApply(attackPoseRead, world, [inputs, actor, draft])
}
export function assertAuthorityOriginalSourceAttackInputPoseBinding(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  native: AuthorityOriginalAttackNative,
  actor: AuthorityEntity,
): void {
  animationApply(attackPoseBinding, world, [inputs, native, actor])
}
export function stageAuthorityOriginalAttackLocationPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackPresentationStage, world, [native, token, draft, 'location'])
}

export type AttackInputPoseRoutes = Pick<
  typeof import('../AuthorityOriginalSourceAttackInputs'),
  'bindAuthorityOriginalSourceAttackInputPose' | 'retireAuthorityOriginalSourceAttackInputPoseBinding'
>
export let attackPerceptionRoute:
  | typeof import('../AuthorityEditorSpellAdmissionWorld').readAuthorityOriginalNpcAgendaPerception
  | undefined
export function attackPerceptionTrace(
  owner: AuthorityEditorSpellAdmissionWorld,
  input: Parameters<AuthorityEditorSpellAdmissionWorld['npcAgendaPerception']>[0],
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityEditorSpellAdmissionWorld['npcAgendaPerception']> {
  // Editor can be the entry module in the real import cycle. Resolve its
  // defining export only during an operation, after class initialization.
  const route = (attackPerceptionRoute ??= (
    require('../AuthorityEditorSpellAdmissionWorld') as typeof import('../AuthorityEditorSpellAdmissionWorld')
  ).readAuthorityOriginalNpcAgendaPerception)
  return route(owner, input, draft)
}
export let attackInputPoseBindingRoutes:
  | Readonly<{
      bind: AttackInputPoseRoutes['bindAuthorityOriginalSourceAttackInputPose']
      retire: AttackInputPoseRoutes['retireAuthorityOriginalSourceAttackInputPoseBinding']
    }>
  | undefined
export function attackInputPoseRoutes(): NonNullable<typeof attackInputPoseBindingRoutes> {
  if (!attackInputPoseBindingRoutes) {
    const m = require('../AuthorityOriginalSourceAttackInputs') as AttackInputPoseRoutes
    attackInputPoseBindingRoutes = animationFreeze({
      bind: m.bindAuthorityOriginalSourceAttackInputPose,
      retire: m.retireAuthorityOriginalSourceAttackInputPoseBinding,
    })
  }
  return attackInputPoseBindingRoutes
}

export function stageAuthorityOriginalAttackMutationPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackPresentationStage, world, [native, token, draft])
}

export const attackPresentationLightOrderedMove = AuthorityObjectLights.prototype.prepareSourceMoves

export let attackWorldPlanningCapture!: typeof AuthorityOriginalSpellWorld.prototype.captureAttackWorldWork
export let attackWorldPlanningAssert!: typeof AuthorityOriginalSpellWorld.prototype.assertAttackWorldWork
export let attackWorldPlanningRelease!: typeof AuthorityOriginalSpellWorld.prototype.releaseAttackWorldWork
export function captureAuthorityOriginalAttackWorldWork(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackWorldWorkStamp {
  return animationApply(attackWorldPlanningCapture, world, [payload, scheduler, draft])
}
export function assertAuthorityOriginalAttackWorldWork(
  world: AuthorityOriginalSpellWorld,
  cap: AuthorityOriginalAttackWorldWorkStamp,
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
  rewound: boolean,
): void {
  animationApply(attackWorldPlanningAssert, world, [cap, payload, scheduler, draft, rewound])
}
export function releaseAuthorityOriginalAttackWorldWork(
  world: AuthorityOriginalSpellWorld,
  cap: AuthorityOriginalAttackWorldWorkStamp,
): void {
  animationApply(attackWorldPlanningRelease, world, [cap])
}

export interface AuthorityOriginalAttackPlanningServices {
  readonly server: WeakRef<AuthorityServer>
  readonly token: AuthorityServerAttackPlanningServices
  readonly read: typeof import('../AuthorityServer').readAuthorityServerAttackPlanningServices
  readonly assert: typeof import('../AuthorityServer').assertAuthorityServerAttackPlanningServices
  readonly scenery: typeof import('../AuthorityServer').assertAuthorityServerAttackPlanningSceneryGoalPolicy
  readonly dispose: typeof import('../AuthorityServer').disposeAuthorityServerAttackPlanningServices
}
export let nativeAttackSceneryPolicy!: typeof AuthorityOriginalSpellWorld.prototype.assertSourceAttackSceneryGoalPolicy
export function assertAuthorityOriginalSourceAttackSceneryGoalPolicy(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): void {
  animationApply(nativeAttackSceneryPolicy, world, [native])
}
export let nativeAttackPlanningOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackPlanningOwners
export let nativeAttackPlanningServices!: typeof AuthorityOriginalSpellWorld.prototype.captureSourceAttackPlanningServices
export function readAuthorityOriginalAttackPlanningOwners(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackPlanningOwners']> {
  return animationApply(nativeAttackPlanningOwners, world, [native])
}
export let pcDeathArtRead!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcDeathArt
export function readAuthorityOriginalPcDeathArt(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: number,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcDeathArt']> {
  return animationApply(pcDeathArtRead, world, [native, aid])
}
export let pcStunArtRead!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcStunArt
export function readAuthorityOriginalPcStunArt(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  aid: number,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcStunArt']> {
  return animationApply(pcStunArtRead, world, [native, aid])
}
export function captureAuthorityOriginalAttackPlanningServices(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalAttackPlanningServices {
  return animationApply(nativeAttackPlanningServices, world, [native, capture, draft])
}

export const attackSearchHandle = AuthorityRuntimeReferences.prototype.handleFor,
  attackSearchPolicy = Object.freeze({ npcSearchCountLimit: 10, npcSearchElapsedLimit: 250 })
export let attackNativeSearch!: typeof AuthorityOriginalSpellWorld.prototype.searchSourceAttackNativePath
export function searchAuthorityOriginalAttackNativePath(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  request: OriginalGreedyPathRequest | OriginalRetreatPathRequest,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['searchSourceAttackNativePath']> {
  return animationApply(attackNativeSearch, world, [native, capture, request, draft])
}

export let attackStopAction!: typeof AuthorityOriginalSpellWorld.prototype.stopSourceAttackAction
export function stopAuthorityOriginalAttackAction(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackStopAction, world, [native, capture, draft])
}

export let attackBudgetRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackBudget
export function readAuthorityOriginalAttackSearchBudget(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackBudget']> {
  return animationApply(attackBudgetRead, world, [native])
}

export let pcSourceWrite!: typeof AuthorityOriginalSpellWorld.prototype.stageSourcePcCombatAid
export let pcSourceClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcAidWriteClaim
export function stageAuthorityOriginalSourcePcCombatWord(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  aid: number,
  draft: ScriptTransactionDraft,
): void {
  animationApply(pcSourceWrite, world, [native, token, aid, draft])
}
export function readAuthorityOriginalSourcePcAidWriteClaim(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcAidWriteClaim']> {
  return animationApply(pcSourceClaim, world, [owner, native, token, draft])
}

export let pcCombatArt!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackPcCombatArt
export function readAuthorityOriginalSourcePcCombatArt(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  aid: number,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackPcCombatArt']> {
  return animationApply(pcCombatArt, world, [native, token, aid, draft])
}

export let attackWeaponContent!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackWeaponEyeCandyContent
export function readAuthorityOriginalAttackWeaponEyeCandyContent(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackWeaponEyeCandyContent']> {
  return animationApply(attackWeaponContent, world, [native, token, draft])
}
export let attackMotionContent!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackMotionContent
export function readAuthorityOriginalAttackMotionContent(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackMotionContent']> {
  return animationApply(attackMotionContent, world, [native, capture, draft])
}
export let attackActionMode!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackActionMode
export function readAuthorityOriginalAttackActionMode(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 0 {
  return animationApply(attackActionMode, world, [native, capture, draft])
}

export let attackProcessingMode!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackProcessingMode
export function readAuthorityOriginalAttackProcessingMode(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): 0 {
  return animationApply(attackProcessingMode, world, [native, capture, draft])
}
export let attackRangedEnvironment!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackRangedEnvironment
export function readAuthorityOriginalAttackRangedEnvironment(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackRangedEnvironment']> {
  return animationApply(attackRangedEnvironment, world, [native, capture, draft])
}

export let attackFrameInvalidation!: typeof AuthorityOriginalSpellWorld.prototype.stageAttackFrameInvalidation
export let attackPublicPose!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackPublicPose
export function stageAuthorityOriginalAttackFrameInvalidation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackFrameInvalidation, world, [native, token, draft])
}
export function readAuthorityOriginalSourceAttackPublicPose(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackPublicPose']> {
  return animationApply(attackPublicPose, world, [])
}

export let attackCrossingWorldRefresh!: typeof AuthorityOriginalSpellWorld.prototype.stageAttackCrossingRefresh
export function stageAuthorityOriginalAttackCrossingRefresh(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): void {
  animationApply(attackCrossingWorldRefresh, world, [native, token, draft, phase])
}

export let sourceCombatRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceCombatState
export let sourceCombatStage!: typeof AuthorityOriginalSpellWorld.prototype.stageSourceCombat
export let sourceActorWordsRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceActorWords
export let dialogueActorInterrupt!: typeof AuthorityOriginalSpellWorld.prototype.prepareNativeDialoguePlayerInterruption
export let dialogueActorTurn!: typeof AuthorityOriginalSpellWorld.prototype.requestNativeDialoguePlayerTurn
export let dialogueActorsPrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareNativeDialogueActors
export function prepareAuthorityOriginalSourceDialogueActors(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareNativeDialogueActors']>
): void {
  animationApply(dialogueActorsPrepare, world, args)
}
export function readAuthorityOriginalSourceCombatState(
  world: AuthorityOriginalSpellWorld,
  draft?: ScriptTransactionDraft,
): OriginalSourceCombatState {
  return animationApply(sourceCombatRead, world, [draft])
}
export function stageAuthorityOriginalSourceCombatState(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  field: OriginalSourceCombatWrite,
  value: number,
  draft: ScriptTransactionDraft,
): void {
  animationApply(sourceCombatStage, world, [native, token, field, value, draft])
}
export function readAuthorityOriginalSourceActorWords(
  world: AuthorityOriginalSpellWorld,
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceActorWords {
  return animationApply(sourceActorWordsRead, world, [resources, actor, draft])
}

export let fidgetWorldRegister!: typeof AuthorityOriginalSpellWorld.prototype.registerSourceFidget
export const fidgetDestroyed = AuthorityRuntimeReferences.prototype.isDestroyed
export const fidgetCapture = AuthorityRuntimeReferences.prototype.captureGoalNotification
export const fidgetPeek = AuthorityRuntimeReferences.prototype.peekCritterGoalNotification
export function registerAuthorityOriginalSourceFidget(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(fidgetWorldRegister, world, [payload, native, token, value, draft])
}
export let pcFidgetClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcFidgetAidClaim
export function readAuthorityOriginalPcFidgetAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcFidgetAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcFidgetAidClaim']> {
  return animationApply(pcFidgetClaimRead, world, args)
}

export const attackPointLightRead = AuthorityObjectLights.prototype.readPointLight
export let attackNativePointLight!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativePointLight
export function readAuthorityOriginalSourceAttackNativePointLight(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  targetLocation: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativePointLight']> {
  return animationApply(attackNativePointLight, world, [native, target, targetLocation, draft])
}
export let attackPerceptionRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackPerceptionRay
export function readAuthorityOriginalSourceAttackPerceptionRay(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  observer: AuthorityEntity,
  subject: AuthorityEntity,
  kind: 'sight' | 'hearing',
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackPerceptionRay']> {
  return animationApply(attackPerceptionRead, world, [native, token, observer, subject, kind, draft])
}
export let npcPcMeleeDamageOwners!: typeof AuthorityOriginalSpellWorld.prototype.npcPcMeleeDamageOwners
export function readAuthorityNpcPcMeleeDamageOwners(
  world: AuthorityOriginalSpellWorld,
  coordinator: AuthoritySourcePcScriptDamage,
  token: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcPcMeleeDamageOwners']> {
  return animationApply(npcPcMeleeDamageOwners, world, [coordinator, token, draft])
}
export let nativeAttackNotification!: typeof AuthorityOriginalSpellWorld.prototype.notifyNativeAttack
export function notifyAuthorityOriginalNativeAttack(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['notifyNativeAttack']> {
  return animationApply(nativeAttackNotification, world, [native, token, draft])
}
export let nativeMeleeEvent!: typeof AuthorityOriginalSpellWorld.prototype.invokeNativeMeleeEvent
export let nativeMeleeDamage!: typeof AuthorityOriginalSpellWorld.prototype.applyNativeMeleeDamage
export let nativeMeleeEffects!: typeof AuthorityOriginalSpellWorld.prototype.renderNativeMeleeHit
export let nativeMeleeScriptClaim!: typeof AuthorityOriginalSpellWorld.prototype.nativeMeleeScriptClaim
export let nativeMeleeDamageOwners!: typeof AuthorityOriginalSpellWorld.prototype.nativeMeleeDamageOwners
export function invokeAuthorityOriginalNativeMeleeEvent(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(nativeMeleeEvent, world, [native, token, draft])
}
export function applyAuthorityOriginalNativeMeleeDamage(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(nativeMeleeDamage, world, [native, token, draft])
}
