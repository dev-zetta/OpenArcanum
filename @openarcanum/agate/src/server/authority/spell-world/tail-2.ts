import {
  type OriginalDialogueAdmissionCode,
} from '../../dialogue/OriginalDialogueAdmission'
import type AuthorityOriginalPcCorpse from '../AuthorityOriginalPcCorpse'
import type AuthorityOriginalNpcCorpse from '../AuthorityOriginalNpcCorpse'
import {
  type AuthoritySourcePcDeathResult,
} from '../AuthoritySourcePcScriptDamage'
import {
  type OriginalPcDeathCheckpoint,
} from '../OriginalPcDeathCheckpoint'
import type {
  OriginalRetreatPathResult,
} from '../OriginalRetreatPath'
import AuthorityAmmo from '../AuthorityAmmo'
import {
  type OriginalNpcHostilityReason,
} from '../OriginalNpcHostility'
import {
  type OriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  type AuthorityNativeNpcDeathResult,
} from '../AuthorityNativeNpcDamage'
import type AuthorityScripts from '../AuthorityScripts'
import {
  type AuthorityPendingProjectilePresentation,
} from '../AuthorityObjectLights'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import type {
  AuthorityServer,
} from '../AuthorityServer'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder, {
  type PreparedSourceGroundOrder,
} from '../AuthoritySourceGroundOrder'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import AuthorityOriginalAttackPayload, {
  type AuthorityOriginalAttackCallback,
  type AuthorityOriginalAttackSchedulerWork,
} from '../AuthorityOriginalAttackPayload'
import {
  type default as AuthorityNativeRunningFatigue,
} from '../AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import AuthoritySourceObjectLocks from '../AuthoritySourceObjectLocks'
import type {
  ScriptTransactionDraft,
} from '../../../shared/scripting/ScriptApi'
import Manager from '../../../shared/entity/Manager'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import DoorInteractions from '../DoorInteractions'
import {
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type {
  AuthorityEntity,
  ItemEntity,
} from '../AuthorityTypes'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers from '../AuthorityOriginalSpellHealModifiers'
import AuthorityOriginalSourceRestoreGeneration, {
  type AuthorityOriginalSourceRestorePhase,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import {
  animationApply,
  type AuthorityOriginalAttackWorldWorkStamp,
  type AuthorityOriginalBloodPresentationFrame,
  type AuthorityOriginalDefenderRayScene,
  type AuthorityOriginalPcTurnMotionClaim,
  type AuthorityOriginalPortalFrameReading,
  type AuthorityOriginalProjectileGoalSubmission,
  type AuthorityOriginalProjectilePresentationFrame,
  type AuthorityOriginalProjectileRegistration,
  type AuthorityOriginalSpellWorldOptions,
} from './support'
import {
  nativeMeleeDamageOwners,
  nativeMeleeEffects,
  nativeMeleeScriptClaim,
} from './tail-1'

export function bindSpellWorldTail2(ctor: typeof AuthorityOriginalSpellWorld): void {
  nativeSelfMeleeDamageClaim = ctor.prototype.nativeSelfMeleeDamageClaim
  nativeSelfMeleeCombatClaim = ctor.prototype.nativeSelfMeleeCombatClaim
  nativeObjectColorRead = ctor.prototype.sourceAttackNativeObjectColor
  nativeObjectColorStage = ctor.prototype.stageAttackNativeObjectColor
  nativeLightAmbient = ctor.prototype.sourceAttackNativeLightAmbient
  reserveAttackProjectilePresentation = ctor.prototype.reserveAttackProjectilePresentation
  stageAttackProjectileArt = ctor.prototype.stageAttackProjectileArt
  projectileWorldRegister = ctor.prototype.registerSourceProjectile
  projectileWorldRead = ctor.prototype.sourceProjectileSubmission
  projectileRegistrationPrepare = ctor.prototype.prepareProjectileRegistration
  projectileRegistrationRead = ctor.prototype.readProjectileRegistration
  nativeRegistrationRead = ctor.prototype.readNativeRegistration
  projectileBindingsPrepare = ctor.prototype.prepareProjectileBindings
  projectileAidRegistration = ctor.prototype.assertProjectileAidRegistration
  projectileMotionRegistration = ctor.prototype.assertProjectileMotionRegistration
  projectilePlanningRegistrationAssert = ctor.prototype.assertProjectilePlanningRegistration
  projectileFlightStatus = ctor.prototype.projectileFlightStatus
  projectileMotionWorld = ctor.prototype.projectileMotionWorld
  projectilePresentationFrame = ctor.prototype.projectilePresentationFrame
  projectileDestruction = ctor.prototype.destroySourceProjectile
  projectileModifierRegistration = ctor.prototype.assertProjectileModifierRegistration
  nativeMoveRequest = ctor.prototype.requestSourceMove
  nativeMoveAdmission = ctor.prototype.sourceMoveAdmission
  defenderRaySceneRead = ctor.prototype.readDefenderRayScene
  defenderFacingClaimRead = ctor.prototype.readDefenderFacingClaim
  defenderSelectionWordClaimRead = ctor.prototype.readDefenderSelectionWordClaim
  defenderSelectionWordAccept = ctor.prototype.acceptsDefenderSelectionWordRead
  defenderAttackBodyWordClaimRead = ctor.prototype.readDefenderAttackBodyWordClaim
  defenderAttackBodyWordAccept = ctor.prototype.acceptsDefenderAttackBodyWordRead
  defenderOffsetRead = ctor.prototype.readDefenderScreenOffset
  defenderOffsetAccept = ctor.prototype.acceptsDefenderScreenOffsetRead
  npcWitnessBindingsRead = ctor.prototype.npcWitnessSocialBindings
  npcWitnessFlagRead = ctor.prototype.npcWitnessFlagClaim
  npcRecipientStatusClaim = ctor.prototype.npcRecipientNativeStatusClaim
  npcRecipientStatusPresentation = ctor.prototype.stageNpcRecipientNativeStatusPresentation
  defenderReleaseReading = ctor.prototype.defenderReleaseReading
  nativeRunToRequest = ctor.prototype.requestSourceRunTo
  nativeRunningFatigueStage = ctor.prototype.stageNativeRunningFatigue
  nativeRunningFatigueRead = ctor.prototype.nativeRunningFatigueClaim
  nativeRetreatPlan = ctor.prototype.planSourceRetreat
  nativeEquipmentEnrollment = ctor.prototype.nativeEquipmentSocialEnrollment
  nativeEquipmentClaim = ctor.prototype.nativeEquipmentFlagClaim
  nativeNpcFlagsRead = ctor.prototype.sourceNativeNpcFlags
  nativeActorEquipmentRead = ctor.prototype.nativeActorEquipmentBindings
  nativeActorEquipmentMaintain = ctor.prototype.maintainNativeActorEquipment
  nativeRequestGroundRead = ctor.prototype.requestPlanningGround
  pcDeathGroundRead = ctor.prototype.pcDeathPlanningGround
  npcRecipientCombatRead = ctor.prototype.npcRecipientCombatClaim
  npcRecipientCombatPresent = ctor.prototype.stageNpcRecipientCombatPresentation
  npcRecipientFleeRead = ctor.prototype.npcRecipientFleeGoalClaim
  npcRecipientFleeInvocationRead = ctor.prototype.npcRecipientFleeInvocation
  npcRecipientCleanupPolicyRead = ctor.prototype.npcRecipientCleanupPolicy
  npcRecipientCleanupMotionRead = ctor.prototype.npcRecipientCleanupMotionContent
  nativeFleeModeReset = ctor.prototype.resetNativeFleeMode
  nativeFleeResetClaim = ctor.prototype.nativeFleeResetWordClaim
  nativeFleeRequest = ctor.prototype.requestSourceFlee
  nativePortalQuery = ctor.prototype.querySourcePortalPermission
  nativePortalDoorOwner = ctor.prototype.assertPortalDoorOwner
  nativePortalFrameRead = ctor.prototype.portalFrame
  nativePortalProjectionRead = ctor.prototype.portalFrameProjections
  nativePortalQueue = ctor.prototype.queueSourcePortal
  nativeUseObjectRequest = ctor.prototype.requestSourceUseObject
  nativePortalCloseDecision = ctor.prototype.sourcePortalCanClose
  scriptPortalToggle = ctor.prototype.toggleScriptPortalFrames
  scriptPortalAid = ctor.prototype.readScriptPortalAid
  sourcePcLockpickSkill = ctor.prototype.sourcePcLockpickSkill
  pcItemLightScene = ctor.prototype.readPcItemLightScene
  pcItemReading = ctor.prototype.pcItemUseReading
  pcTheftScriptClaim = ctor.prototype.pcTheftScriptClaim
  pcTheftTurnClaim = ctor.prototype.pcTheftTurnClaim
  npcResponseState = ctor.prototype.npcResponseState
  nativeFightFocusRead = ctor.prototype.nativeFightFocus
  nativeRetaliationRequest = ctor.prototype.requestNativeRetaliation
  sourcePcPathParameters = ctor.prototype.sourcePcPathParameters
  sourcePcUnarmedAttackParameters = ctor.prototype.sourcePcUnarmedAttackParameters
  pcCombatCommandSet = ctor.prototype.setPcCombatMode
  pcCombatModeStatus = ctor.prototype.pcCombatModeStatus
  pcCombatCommandAidClaim = ctor.prototype.sourcePcCombatCommandAidClaim
  pcCombatCommandBinding = ctor.prototype.assertPcCombatCommandBinding
  pcCombatCommandServices = ctor.prototype.assertPcCombatCommandServices
  sourcePcStationaryRestore = ctor.prototype.sourcePcStationaryRestore
  pcCombatServerBind = ctor.prototype.bindPcCombatServer
  pcCombatCommandMotion = ctor.prototype.pcCombatCommandMotion
  pcFidgetServices = ctor.prototype.assertPcFidgetServices
  pcCombatInputOwners = ctor.prototype.pcCombatInputOwners
  pcKnockdownServices = ctor.prototype.assertPcKnockdownServices
  requestPcItemUse = ctor.prototype.requestPcItemUse
  pcItemUseStatus = ctor.prototype.pcItemUseStatus
  nativePortalOperands = ctor.prototype.sourcePortalOperands
  attackWorldUninstalled = ctor.prototype.assertAttackWorldWorkUninstalled
  sourcePcPlanningOwners = ctor.prototype.sourcePcPlanningOwners
  pcMeleeStun = ctor.prototype.applyPcMeleeStun
  pcStunClaim = ctor.prototype.sourcePcStunAidClaim
  pcStunStatus = ctor.prototype.sourcePcStunStatus
  bloodServerBind = ctor.prototype.bindBloodAnimationServer
  bloodAnimationWorld = ctor.prototype.bloodAnimationWorld
  bloodAnimationRequest = ctor.prototype.requestBloodAnimation
  bloodAnimationStatus = ctor.prototype.bloodAnimationStatus
  bloodDecayRequest = ctor.prototype.requestBloodDecay
  bloodDecayDispatch = ctor.prototype.dispatchBloodDecay
  bloodDecayDiscard = ctor.prototype.discardBloodDecay
  bloodDecayQueue = ctor.prototype.validateBloodDecayQueue
  bloodPresentationRead = ctor.prototype.bloodPresentationFrame
  pcDeathRequest = ctor.prototype.requestPcDeathAnimation
  pcDeathAidClaim = ctor.prototype.sourcePcDeathAidClaim
  pcDeathStatus = ctor.prototype.sourcePcDeathStatus
  pcDeathProcess = ctor.prototype.processPcDeath
  pcDeathBinding = ctor.prototype.assertPcDeathBinding
  pcDeathCheckpoint = ctor.prototype.sourcePcDeathCheckpoint
  pcDeathResourceRestore = ctor.prototype.nativePcDeathResourceRestore
  npcDeathProcess = ctor.prototype.processNpcDeath
  pcCombatExit = ctor.prototype.leavePcCombatMode
  pcCombatExitClaim = ctor.prototype.sourcePcCombatExitAidClaim
  pcCombatExitBinding = ctor.prototype.assertPcCombatExitBinding
  pcCombatExitRewound = ctor.prototype.assertPcCombatExitRewoundBinding
  pcCorpseCleanup = ctor.prototype.pcCorpseCleanup
  pcCorpseOwner = ctor.prototype.pcCorpseOwner
  corpseAidRegistration = ctor.prototype.assertPcCorpseAidRegistration
  defenderCombatExit = ctor.prototype.leaveDefenderCombatMode
  defenderCombatExitWordClaim = ctor.prototype.readDefenderCombatExitWordClaim
  defenderCombatExitRead = ctor.prototype.acceptsDefenderCombatExitWordRead
  npcDeathLeaderClaim = ctor.prototype.npcDeathLeaderClaim
  defenderDeathWordClaim = ctor.prototype.readDefenderDeathWordClaim
  defenderDeathWordRead = ctor.prototype.acceptsDefenderDeathWordRead
  npcDeathStatus = ctor.prototype.npcDeathStatus
  npcDeathQueueValidate = ctor.prototype.validateNpcDeathQueues
  npcCombatFocusDispatch = ctor.prototype.dispatchNpcCombatFocus
  npcDeathTurnClaimRead = ctor.prototype.npcDeathTurnClaim
  npcDeathTurnRead = ctor.prototype.acceptsNpcDeathTurnRead
  actorLifecycleRead = ctor.prototype.readActorAnimationLifecycle
  npcDeathCheckpoint = ctor.prototype.sourceNpcDeathCheckpoint
  npcDeathResourceRestore = ctor.prototype.nativeNpcDeathResourceRestore
  npcCorpseCleanup = ctor.prototype.npcCorpseCleanup
  npcCorpseOwner = ctor.prototype.npcCorpseOwner
  npcCorpseAidRegistration = ctor.prototype.assertNpcCorpseAidRegistration
  npcCombatFocusDiscard = ctor.prototype.discardNpcCombatFocus
  pcAttackRequest = ctor.prototype.requestPcAttack
  pcAttackRequestStatus = ctor.prototype.pcAttackRequestStatus
  pcAttackServices = ctor.prototype.assertPcAttackRequestServices
  pcStrikeAidClaim = ctor.prototype.sourcePcStrikeAidClaim
  pcStrikeServices = ctor.prototype.assertPcStrikeServices
  pcStrikeCleanupServices = ctor.prototype.assertPcStrikeCleanupServices
  pcAttackCancellation = ctor.prototype.cancelPcAttack
  pcStrikeDamageClaim = ctor.prototype.pcStrikeDamageClaim
  pcStrikeReleaseStatus = ctor.prototype.pcStrikeReleaseStatus
  pcStrikeExperienceClaim = ctor.prototype.pcStrikeExperienceClaim
  npcSelfMeleeDamageClaim = ctor.prototype.npcSelfMeleeDamageClaim
  nativePcFateRestoreRead = ctor.prototype.nativePcFateRestoreReading
  pcSelfMeleeDamageOwners = ctor.prototype.pcSelfMeleeDamageOwners
  pcKnockdownClaim = ctor.prototype.sourcePcKnockdownAidClaim
  pcIncomingMeleeKnockdown = ctor.prototype.applyPcIncomingMeleeKnockdown
  pcCombatIntentionStatus = ctor.prototype.pcCombatIntentionStatus
  pcCombatIntentionServices = ctor.prototype.assertPcCombatIntentionServices
  npcKnockdownWordClaim = ctor.prototype.readNpcKnockdownWordClaim
  npcKnockdownWordRead = ctor.prototype.acceptsNpcKnockdownWordRead
  npcStunWordClaim = ctor.prototype.readNpcStunWordClaim
  npcStunWordRead = ctor.prototype.acceptsNpcStunWordRead
  pcTurnMotionClaim = ctor.prototype.sourcePcTurnMotionClaim
  nativeDialogueVicinityClaim = ctor.prototype.assertNativeDialogueVicinityServices
  sourceDialogueVicinityClaim = ctor.prototype.assertSourceDialogueVicinityServices
  sourceDialogueCombatExitRead = ctor.prototype.canSourceDialoguePlayerExitCombat
  nativeDialogueHostilityRead = ctor.prototype.readNativeDialogueHostility
  nativeDialogueSpeechPrepare = ctor.prototype.prepareNativeDialogueSpeechFacing
  npcDestructionRosterRead = ctor.prototype.npcDestructionRoster
  npcDestructionRosterAssert = ctor.prototype.assertNpcDestructionRoster
  npcDestructionCleanupRun = ctor.prototype.npcDestructionCleanup
  npcDestructionWorldBind = ctor.prototype.bindNpcDestruction
  pcLocationRequest = ctor.prototype.requestPcMove
  pcLocationStatus = ctor.prototype.pcMoveStatus
  pcRunningFatigueClaim = ctor.prototype.pcRunningFatigueClaim
  pcFatigueOperation = ctor.prototype.pcFatigueOperation
  pcUnconsciousResourceRestore = ctor.prototype.nativePcUnconsciousResourceRestore
  pcUnconsciousClock = ctor.prototype.assertPcUnconsciousClock
  pcRecoveryGetUp = ctor.prototype.requestPcRecoveryGetUp
  pcHealingTail = ctor.prototype.pcHealingTail
  pcDamageWakeBody = ctor.prototype.assertPcDamageWakeBody
  sourceDialogueOwnersRead = ctor.prototype.sourceDialogueInputOwners
  sourceNpcAdmission = ctor.prototype.prepareSourceDialogueNpcAdmission
  sourceNpcNativeAdmission = ctor.prototype.prepareNativeDialogueAdmission
  pcDeathHandoffClaim = ctor.prototype.sourcePcDeathHandoffClaim
  sourcePlayerInterrupt = ctor.prototype.prepareSourceDialoguePlayerInterruption
  sourcePlayerTurn = ctor.prototype.requestSourceDialoguePlayerTurn
  sourceWalkingClaim = ctor.prototype.sourceDialogueWalkingClaim
  sourceDialogueMotionOwners = ctor.prototype.sourceDialoguePcMotionOwners
  sourceConversationHostility = ctor.prototype.readSourceDialogueHostility
  sourceConversationActors = ctor.prototype.prepareSourceDialogueActors
  sourceConversationSpeech = ctor.prototype.prepareSourceDialogueSpeechFacing
  pcRotationPlanning = ctor.prototype.assertPcRotationPlanning
  pcLocationSceneryPolicy = ctor.prototype.assertPcLocationSceneryGoalPolicy
  sourceDefenderBindingsRead = ctor.prototype.sourceDefenderInputBindings
  sourceDefenderExperienceRead = ctor.prototype.sourceDefenderExperience
  sourceDefenderOffsetRead = ctor.prototype.sourceDefenderScreenOffset
  sourceExperienceSnapshot = ctor.prototype.snapshotNpcExperience
  sourceExperienceValidate = ctor.prototype.validateNpcExperience
  sourceNpcBodyEnroll = ctor.prototype.enrollSourceNpcBody
  sourceNpcScriptRotate = ctor.prototype.setSourceNpcScriptRotation
  sourceNpcScriptRotationClaim = ctor.prototype.readSourceNpcScriptRotationClaim
  npcCriticalTurnClaim = ctor.prototype.readNpcCriticalTurnClaim
  npcCriticalTurnRead = ctor.prototype.acceptsNpcCriticalTurnRead
}

export function renderAuthorityOriginalNativeMeleeHit(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(nativeMeleeEffects, world, [native, token, draft])
}
export function readAuthorityNativeMeleeScriptClaim(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeMeleeScriptClaim']> {
  return animationApply(nativeMeleeScriptClaim, world, [scripts, draft])
}
export function readAuthorityNativeMeleeDamageOwners(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  coordinator: import('../AuthoritySourcePcScriptDamage').default,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeMeleeDamageOwners']> {
  return animationApply(nativeMeleeDamageOwners, world, [native, coordinator, token, draft])
}
export let nativeSelfMeleeDamageClaim!: typeof AuthorityOriginalSpellWorld.prototype.nativeSelfMeleeDamageClaim
export function readAuthorityNativeSelfMeleeDamageClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  owner: AuthorityNativeRunningFatigue,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeSelfMeleeDamageClaim']> {
  return animationApply(nativeSelfMeleeDamageClaim, world, [native, owner, token, draft])
}
export let nativeSelfMeleeCombatClaim!: typeof AuthorityOriginalSpellWorld.prototype.nativeSelfMeleeCombatClaim
export function readAuthorityNativeSelfMeleeCombatClaim(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeSelfMeleeCombatClaim']> {
  return animationApply(nativeSelfMeleeCombatClaim, world, [scripts, draft])
}

export const attackObjectColorRead = AuthorityObjectLights.prototype.readObjectColor,
  attackObjectColorStage = AuthorityObjectLights.prototype.stageObjectColor,
  attackLightAmbientRead = AuthorityObjectLights.prototype.readAmbient
export let nativeObjectColorRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeObjectColor
export let nativeObjectColorStage!: typeof AuthorityOriginalSpellWorld.prototype.stageAttackNativeObjectColor
export let nativeLightAmbient!: typeof AuthorityOriginalSpellWorld.prototype.sourceAttackNativeLightAmbient
export function readAuthorityOriginalSourceNativeObjectColor(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativeObjectColor']> {
  return animationApply(nativeObjectColorRead, world, [native, target, draft])
}
export function stageAuthorityOriginalSourceNativeObjectColor(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
  before: Readonly<{ word: number; color: number | null }>,
  after: Readonly<{ word: number; color: number | null }>,
): void {
  animationApply(nativeObjectColorStage, world, [native, target, draft, before, after])
}
export function readAuthorityOriginalSourceNativeLightAmbient(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceAttackNativeLightAmbient']> {
  return animationApply(nativeLightAmbient, world, [native, draft])
}

export let reserveAttackProjectilePresentation!: typeof AuthorityOriginalSpellWorld.prototype.reserveAttackProjectilePresentation
export let stageAttackProjectileArt!: typeof AuthorityOriginalSpellWorld.prototype.stageAttackProjectileArt
export function reserveAuthorityOriginalAttackProjectilePresentation(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['reserveAttackProjectilePresentation']>
): AuthorityPendingProjectilePresentation {
  return animationApply(reserveAttackProjectilePresentation, world, args)
}
export function stageAuthorityOriginalAttackProjectileArt(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['stageAttackProjectileArt']>
): ReturnType<AuthorityOriginalSpellWorld['stageAttackProjectileArt']> {
  return animationApply(stageAttackProjectileArt, world, args)
}

export let projectileWorldRegister!: typeof AuthorityOriginalSpellWorld.prototype.registerSourceProjectile
export let projectileWorldRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceProjectileSubmission
export function registerAuthorityOriginalSourceProjectile(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(projectileWorldRegister, world, [payload, native, token, value, draft])
}
export function readAuthorityOriginalSourceProjectileSubmission(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  value: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalProjectileGoalSubmission {
  return animationApply(projectileWorldRead, world, [payload, native, token, value, draft])
}

export let projectileRegistrationPrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareProjectileRegistration
export let projectileRegistrationRead!: typeof AuthorityOriginalSpellWorld.prototype.readProjectileRegistration
export let nativeRegistrationRead!: typeof AuthorityOriginalSpellWorld.prototype.readNativeRegistration
export function readAuthorityOriginalNativeRegistration(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['readNativeRegistration']> {
  return animationApply(nativeRegistrationRead, world, [payload, generation, phase])
}
export function prepareAuthorityOriginalProjectileRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareProjectileRegistration']>
): ReturnType<AuthorityOriginalSpellWorld['prepareProjectileRegistration']> {
  return animationApply(projectileRegistrationPrepare, world, args)
}
export function readAuthorityOriginalProjectileRegistrationWorld(
  world: AuthorityOriginalSpellWorld,
  cap: AuthorityOriginalProjectileRegistration,
  transactions: import('../AuthorityItemTransactions').default,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['readProjectileRegistration']> {
  return animationApply(projectileRegistrationRead, world, [cap, transactions, draft])
}

export const projectileAllocationLease = Manager.prototype.captureEntityAllocation
export let projectileBindingsPrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareProjectileBindings
export function prepareAuthorityOriginalProjectileBindings(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareProjectileBindings']>
): ReturnType<AuthorityOriginalSpellWorld['prepareProjectileBindings']> {
  return animationApply(projectileBindingsPrepare, world, args)
}

export let projectileAidRegistration!: typeof AuthorityOriginalSpellWorld.prototype.assertProjectileAidRegistration
export function assertAuthorityOriginalProjectileAidRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertProjectileAidRegistration']>
): void {
  animationApply(projectileAidRegistration, world, args)
}

export let projectileMotionRegistration!: typeof AuthorityOriginalSpellWorld.prototype.assertProjectileMotionRegistration
export function assertAuthorityOriginalProjectileMotionRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertProjectileMotionRegistration']>
): void {
  animationApply(projectileMotionRegistration, world, args)
}

export let projectilePlanningRegistrationAssert!: typeof AuthorityOriginalSpellWorld.prototype.assertProjectilePlanningRegistration
export function assertAuthorityOriginalProjectilePlanningRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertProjectilePlanningRegistration']>
): void {
  animationApply(projectilePlanningRegistrationAssert, world, args)
}

export let projectileFlightStatus!: typeof AuthorityOriginalSpellWorld.prototype.projectileFlightStatus
export function readAuthorityOriginalProjectileFlightStatus(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['projectileFlightStatus']> {
  return animationApply(projectileFlightStatus, world, [native, draft])
}

export let projectileMotionWorld!: typeof AuthorityOriginalSpellWorld.prototype.projectileMotionWorld
export const impactGroundRevision = AuthoritySourceGroundOrder.prototype.queryRevision,
  impactGroundQuery = AuthoritySourceGroundOrder.prototype.queryLoadedRows,
  impactReferenceRevision = AuthorityRuntimeReferences.prototype.allocationRevision,
  impactReferenceRow = AuthorityRuntimeReferences.prototype.allocationRow
export function readAuthorityOriginalProjectileMotionWorld(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['projectileMotionWorld']>
): ReturnType<AuthorityOriginalSpellWorld['projectileMotionWorld']> {
  return animationApply(projectileMotionWorld, world, args)
}

export let projectilePresentationFrame!: typeof AuthorityOriginalSpellWorld.prototype.projectilePresentationFrame
export const projectileLightFrame = AuthorityObjectLights.prototype.prepareProjectileFrame
export function readAuthorityOriginalProjectilePresentationFrame(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['projectilePresentationFrame']>
): AuthorityOriginalProjectilePresentationFrame {
  return animationApply(projectilePresentationFrame, world, args)
}

export const projectileLightDestruction = AuthorityObjectLights.prototype.stageProjectileDestruction
export let projectileDestruction!: typeof AuthorityOriginalSpellWorld.prototype.destroySourceProjectile
export function destroyAuthorityOriginalSourceProjectile(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['destroySourceProjectile']>
): void {
  animationApply(projectileDestruction, world, args)
}

export let projectileModifierRegistration!: typeof AuthorityOriginalSpellWorld.prototype.assertProjectileModifierRegistration
export function assertAuthorityOriginalProjectileModifierRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertProjectileModifierRegistration']>
): void {
  animationApply(projectileModifierRegistration, world, args)
}

export let nativeMoveRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceMove
export let nativeMoveAdmission!: typeof AuthorityOriginalSpellWorld.prototype.sourceMoveAdmission
export function requestAuthorityOriginalSourceMove(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  location: Readonly<{ low: number; high: number }>,
  value: number,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(nativeMoveRequest, world, [native, location, value, draft])
}
export function readAuthorityOriginalSourceMoveAdmission(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(nativeMoveAdmission, world, [native, draft])
}

export let defenderRaySceneRead!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderRayScene
export function readAuthorityOriginalDefenderRayScene(
  world: AuthorityOriginalSpellWorld,
  editor: AuthorityEditorSpellAdmissionWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDefenderRayScene {
  return animationApply(defenderRaySceneRead, world, [editor, grant, draft])
}
export let defenderFacingClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderFacingClaim
export function readAuthorityOriginalDefenderFacingClaim(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['readDefenderFacingClaim']> {
  return animationApply(defenderFacingClaimRead, world, [owner, grant, draft])
}
export let defenderSelectionWordClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderSelectionWordClaim
export function readAuthorityOriginalDefenderSelectionWordClaim(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['readDefenderSelectionWordClaim']> {
  return animationApply(defenderSelectionWordClaimRead, world, [owner, grant, draft])
}
export let defenderSelectionWordAccept!: typeof AuthorityOriginalSpellWorld.prototype.acceptsDefenderSelectionWordRead
export function acceptsAuthorityOriginalDefenderSelectionWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsDefenderSelectionWordRead']>
): boolean {
  return animationApply(defenderSelectionWordAccept, world, args)
}

export let defenderAttackBodyWordClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderAttackBodyWordClaim
export function readAuthorityOriginalDefenderAttackBodyWordClaim(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalActorAnimation,
  grant: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['readDefenderAttackBodyWordClaim']> {
  return animationApply(defenderAttackBodyWordClaimRead, world, [owner, grant, draft])
}
export let defenderAttackBodyWordAccept!: typeof AuthorityOriginalSpellWorld.prototype.acceptsDefenderAttackBodyWordRead
export function acceptsAuthorityOriginalDefenderAttackBodyWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsDefenderAttackBodyWordRead']>
): boolean {
  return animationApply(defenderAttackBodyWordAccept, world, args)
}
export let defenderOffsetRead!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderScreenOffset
export let defenderOffsetAccept!: typeof AuthorityOriginalSpellWorld.prototype.acceptsDefenderScreenOffsetRead
export function readAuthorityOriginalDefenderScreenOffset(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readDefenderScreenOffset']>
): ReturnType<AuthorityOriginalSpellWorld['readDefenderScreenOffset']> {
  return animationApply(defenderOffsetRead, world, args)
}
export function acceptsAuthorityOriginalDefenderScreenOffsetRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsDefenderScreenOffsetRead']>
): boolean {
  return animationApply(defenderOffsetAccept, world, args)
}

export let npcWitnessBindingsRead!: typeof AuthorityOriginalSpellWorld.prototype.npcWitnessSocialBindings
export let npcWitnessFlagRead!: typeof AuthorityOriginalSpellWorld.prototype.npcWitnessFlagClaim
export function readAuthorityNpcWitnessSocialBindings(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
): ReturnType<AuthorityOriginalSpellWorld['npcWitnessSocialBindings']> {
  return animationApply(npcWitnessBindingsRead, world, [social])
}
export function readAuthorityNpcWitnessFlagClaim(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcWitnessFlagClaim']> {
  return animationApply(npcWitnessFlagRead, world, [social, actor, draft])
}

export let npcRecipientStatusClaim!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientNativeStatusClaim
export let npcRecipientStatusPresentation!: typeof AuthorityOriginalSpellWorld.prototype.stageNpcRecipientNativeStatusPresentation
export function readAuthorityNpcRecipientNativeStatusClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientNativeStatusClaim']> {
  return animationApply(npcRecipientStatusClaim, world, [native, draft])
}
export function stageAuthorityNpcRecipientNativeStatusPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): void {
  animationApply(npcRecipientStatusPresentation, world, [native, draft])
}

export let defenderReleaseReading!: typeof AuthorityOriginalSpellWorld.prototype.defenderReleaseReading
export function readAuthorityOriginalDefenderReleaseReading(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['defenderReleaseReading']> {
  return animationApply(defenderReleaseReading, world, [draft])
}

export let nativeRunToRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceRunTo
/**433C80 for the actual Native actor. Destination DATA does not enroll a caller or another motion owner. */
export function requestAuthorityOriginalSourceRunTo(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  location: Readonly<{ low: number; high: number }>,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(nativeRunToRequest, world, [native, location, draft])
}

export let nativeRunningFatigueStage!: typeof AuthorityOriginalSpellWorld.prototype.stageNativeRunningFatigue
export let nativeRunningFatigueRead!: typeof AuthorityOriginalSpellWorld.prototype.nativeRunningFatigueClaim
export function stageAuthorityOriginalNativeRunningFatigue(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(nativeRunningFatigueStage, world, [native, token, draft])
}
export function readAuthorityNativeRunningFatigueClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  owner: AuthorityNativeRunningFatigue,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeRunningFatigueClaim']> {
  return animationApply(nativeRunningFatigueRead, world, [native, owner, token, draft])
}

export let nativeRetreatPlan!: typeof AuthorityOriginalSpellWorld.prototype.planSourceRetreat
export const nativeAiAmmoAmount = AuthorityAmmo.prototype.amount
export let nativeEquipmentEnrollment!: typeof AuthorityOriginalSpellWorld.prototype.nativeEquipmentSocialEnrollment
export let nativeEquipmentClaim!: typeof AuthorityOriginalSpellWorld.prototype.nativeEquipmentFlagClaim
export let nativeNpcFlagsRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceNativeNpcFlags
export function readAuthorityNativeEquipmentSocialEnrollment(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
): ReturnType<AuthorityOriginalSpellWorld['nativeEquipmentSocialEnrollment']> {
  return animationApply(nativeEquipmentEnrollment, world, [social])
}
export function readAuthorityNativeEquipmentFlagClaim(
  world: AuthorityOriginalSpellWorld,
  social: AuthorityOriginalSpellWorldOptions['social'],
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeEquipmentFlagClaim']> {
  return animationApply(nativeEquipmentClaim, world, [social, actor, draft])
}
export function readAuthorityOriginalSourceNativeNpcFlags(
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  return animationApply(nativeNpcFlagsRead, world, [inputs, actor, draft])
}
export let nativeActorEquipmentRead!: typeof AuthorityOriginalSpellWorld.prototype.nativeActorEquipmentBindings
export let nativeActorEquipmentMaintain!: typeof AuthorityOriginalSpellWorld.prototype.maintainNativeActorEquipment
export function readAuthorityOriginalNativeActorEquipmentBindings(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeActorEquipmentBindings']> {
  return animationApply(nativeActorEquipmentRead, world, [native, draft])
}
export function maintainAuthorityOriginalNativeActorEquipment(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  kind: 'all' | 'weapon',
  target: AuthorityEntity | null,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['maintainNativeActorEquipment']> {
  return animationApply(nativeActorEquipmentMaintain, world, [native, kind, target, draft])
}
export function planAuthorityOriginalSourceRetreat(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  distance: number,
  draft: ScriptTransactionDraft,
): OriginalRetreatPathResult {
  return animationApply(nativeRetreatPlan, world, [native, target, distance, draft])
}

export let nativeRequestGroundRead!: typeof AuthorityOriginalSpellWorld.prototype.requestPlanningGround
export function readAuthorityOriginalRequestPlanningGround(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedSourceGroundOrder {
  return animationApply(nativeRequestGroundRead, world, [native, draft])
}
export let pcDeathGroundRead!: typeof AuthorityOriginalSpellWorld.prototype.pcDeathPlanningGround
export function readAuthorityOriginalPcDeathPlanningGround(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): PreparedSourceGroundOrder {
  return animationApply(pcDeathGroundRead, world, [native, draft])
}

export let npcRecipientCombatRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientCombatClaim
export let npcRecipientCombatPresent!: typeof AuthorityOriginalSpellWorld.prototype.stageNpcRecipientCombatPresentation
export function readAuthorityNpcRecipientCombatClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientCombatClaim']> {
  return animationApply(npcRecipientCombatRead, world, [native, draft])
}
export function stageAuthorityNpcRecipientCombatPresentation(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): void {
  animationApply(npcRecipientCombatPresent, world, [native, draft])
}
export let npcRecipientFleeRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientFleeGoalClaim
export function readAuthorityNpcRecipientFleeGoalClaim(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientFleeGoalClaim']> {
  return animationApply(npcRecipientFleeRead, world, [payload, draft])
}
export let npcRecipientFleeInvocationRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientFleeInvocation
export let npcRecipientCleanupPolicyRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientCleanupPolicy
export let npcRecipientCleanupMotionRead!: typeof AuthorityOriginalSpellWorld.prototype.npcRecipientCleanupMotionContent
export function readAuthorityNpcRecipientFleeInvocation(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientFleeInvocation']> {
  return animationApply(npcRecipientFleeInvocationRead, world, [payload, draft])
}
export function readAuthorityNpcRecipientCleanupPolicy(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientCleanupPolicy']> {
  return animationApply(npcRecipientCleanupPolicyRead, world, [native, token, draft])
}
export function readAuthorityNpcRecipientCleanupMotionContent(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['npcRecipientCleanupMotionContent']> {
  return animationApply(npcRecipientCleanupMotionRead, world, [native, token, draft])
}

export let nativeFleeModeReset!: typeof AuthorityOriginalSpellWorld.prototype.resetNativeFleeMode
export let nativeFleeResetClaim!: typeof AuthorityOriginalSpellWorld.prototype.nativeFleeResetWordClaim
export function resetAuthorityOriginalNativeFleeMode(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): void {
  animationApply(nativeFleeModeReset, world, [native, token, draft])
}
export function readAuthorityOriginalNativeFleeResetWordClaim(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['nativeFleeResetWordClaim']> {
  return animationApply(nativeFleeResetClaim, world, [native, token, draft])
}

export let nativeFleeRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceFlee
export function requestAuthorityOriginalSourceFlee(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(nativeFleeRequest, world, [native, target, draft]) as 0 | 1
}
export let nativePortalQuery!: typeof AuthorityOriginalSpellWorld.prototype.querySourcePortalPermission
export function queryAuthorityOriginalSourcePortalPermission(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  portal: AuthorityEntity,
  rotation: number,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(nativePortalQuery, world, [native, portal, rotation, draft]) as number
}

export let nativePortalDoorOwner!: typeof AuthorityOriginalSpellWorld.prototype.assertPortalDoorOwner
export let nativePortalFrameRead!: typeof AuthorityOriginalSpellWorld.prototype.portalFrame
export let nativePortalProjectionRead!: typeof AuthorityOriginalSpellWorld.prototype.portalFrameProjections
export let nativePortalQueue!: typeof AuthorityOriginalSpellWorld.prototype.queueSourcePortal
export function assertAuthorityOriginalPortalDoorOwner(
  world: AuthorityOriginalSpellWorld,
  doors: DoorInteractions,
): void {
  animationApply(nativePortalDoorOwner, world, [doors])
}
export function readAuthorityOriginalPortalFrame(
  world: AuthorityOriginalSpellWorld,
  doors: DoorInteractions,
  entity: AuthorityEntity,
): AuthorityOriginalPortalFrameReading | null {
  return animationApply(nativePortalFrameRead, world, [doors, entity])
}
export function readAuthorityOriginalPortalFrameProjections(
  world: AuthorityOriginalSpellWorld,
  doors: DoorInteractions,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['portalFrameProjections']> {
  return animationApply(nativePortalProjectionRead, world, [doors, draft])
}
export function queueAuthorityOriginalSourcePortal(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(nativePortalQueue, world, [native, token, draft])
}

export let nativeUseObjectRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceUseObject
export let nativePortalCloseDecision!: typeof AuthorityOriginalSpellWorld.prototype.sourcePortalCanClose
export let scriptPortalToggle!: typeof AuthorityOriginalSpellWorld.prototype.toggleScriptPortalFrames
export let scriptPortalAid!: typeof AuthorityOriginalSpellWorld.prototype.readScriptPortalAid
export function readAuthorityOriginalScriptPortalAid(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  id: string,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(scriptPortalAid, world, [scripts, id, draft]) as number
}
export let sourcePcLockpickSkill!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcLockpickSkill
export let pcItemLightScene!: typeof AuthorityOriginalSpellWorld.prototype.readPcItemLightScene
export let pcItemReading!: typeof AuthorityOriginalSpellWorld.prototype.pcItemUseReading
export let pcTheftScriptClaim!: typeof AuthorityOriginalSpellWorld.prototype.pcTheftScriptClaim
export let pcTheftTurnClaim!: typeof AuthorityOriginalSpellWorld.prototype.pcTheftTurnClaim
export let npcResponseState!: typeof AuthorityOriginalSpellWorld.prototype.npcResponseState
export function readAuthorityOriginalNpcResponseState(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['npcResponseState']> {
  return animationApply(npcResponseState, world, [])
}
export let nativeFightFocusRead!: typeof AuthorityOriginalSpellWorld.prototype.nativeFightFocus
export let nativeRetaliationRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestNativeRetaliation
export function readAuthorityOriginalNativeFightFocus(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  draft?: ScriptTransactionDraft,
): boolean {
  return animationApply(nativeFightFocusRead, world, [server, native, draft])
}
export function requestAuthorityOriginalNativeRetaliation(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  draft: ScriptTransactionDraft,
): boolean {
  return animationApply(nativeRetaliationRequest, world, [server, native, draft])
}
export function readAuthorityPcTheftTurnClaim(
  world: AuthorityOriginalSpellWorld,
  payload: AuthorityOriginalAttackPayload,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['pcTheftTurnClaim']> {
  return animationApply(pcTheftTurnClaim, world, [payload, draft])
}
export function readAuthorityPcTheftScriptClaim(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['pcTheftScriptClaim']> {
  return animationApply(pcTheftScriptClaim, world, [scripts, draft])
}
export function readAuthorityOriginalPcItemLightScene(
  world: AuthorityOriginalSpellWorld,
  editor: AuthorityEditorSpellAdmissionWorld,
  grant: object,
  draft: ScriptTransactionDraft,
): AuthorityOriginalDefenderRayScene {
  return animationApply(pcItemLightScene, world, [editor, grant, draft])
}
export function readAuthorityOriginalPcItemUseReading(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['pcItemUseReading']> {
  return animationApply(pcItemReading, world, [draft])
}
export const pcItemScriptCapture = ScriptEngine.prototype.captureNativePlanningState,
  pcItemScriptAssert = ScriptEngine.prototype.assertNativePlanningTransactionState,
  pcItemScriptRelease = ScriptEngine.prototype.releaseNativePlanningState,
  pcItemSetLocked = AuthoritySourceObjectLocks.prototype.setLocked,
  pcItemSetJammed = AuthoritySourceObjectLocks.prototype.setJammed,
  pcItemBlitFlagNames = Object.freeze(projectOriginalFlags('BLIT_FLAGS', 0x003fffff))
export function readAuthorityOriginalSourcePcLockpickSkill(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcLockpickSkill']> {
  return animationApply(sourcePcLockpickSkill, world, [parent, draft])
}
export let sourcePcPathParameters!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcPathParameters
export function readAuthorityOriginalSourcePcPathParameters(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  flags: number,
  mode: 0 | 1,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcPathParameters']> {
  return animationApply(sourcePcPathParameters, world, [parent, flags, mode, draft])
}
export let sourcePcUnarmedAttackParameters!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcUnarmedAttackParameters
export function readAuthorityOriginalSourcePcUnarmedAttackParameters(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcUnarmedAttackParameters']> {
  return animationApply(sourcePcUnarmedAttackParameters, world, [parent, draft])
}
export let pcCombatCommandSet!: typeof AuthorityOriginalSpellWorld.prototype.setPcCombatMode
export let pcCombatModeStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcCombatModeStatus
export let pcCombatCommandAidClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcCombatCommandAidClaim
export let pcCombatCommandBinding!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCombatCommandBinding
export let pcCombatCommandServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCombatCommandServices
export let sourcePcStationaryRestore!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcStationaryRestore
export function readAuthorityOriginalSourcePcStationaryRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcStationaryRestore']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcStationaryRestore']> {
  return animationApply(sourcePcStationaryRestore, world, args)
}
export let pcCombatServerBind!: typeof AuthorityOriginalSpellWorld.prototype.bindPcCombatServer
export let pcCombatCommandMotion!: typeof AuthorityOriginalSpellWorld.prototype.pcCombatCommandMotion
export let pcFidgetServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcFidgetServices
export let pcCombatInputOwners!: typeof AuthorityOriginalSpellWorld.prototype.pcCombatInputOwners
export function readAuthorityOriginalPcCombatInputOwners(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['pcCombatInputOwners']> {
  return animationApply(pcCombatInputOwners, world, [])
}
export function bindAuthorityOriginalPcCombatServer(world: AuthorityOriginalSpellWorld, server: AuthorityServer): void {
  animationApply(pcCombatServerBind, world, [server])
}
export function readAuthorityOriginalPcCombatCommandMotion(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcCombatCommandMotion']>
): ReturnType<AuthorityOriginalSpellWorld['pcCombatCommandMotion']> {
  return animationApply(pcCombatCommandMotion, world, args)
}
export function assertAuthorityOriginalPcFidgetServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcFidgetServices']>
): void {
  animationApply(pcFidgetServices, world, args)
}
export let pcKnockdownServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcKnockdownServices
export function assertAuthorityOriginalPcKnockdownServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcKnockdownServices']>
): void {
  animationApply(pcKnockdownServices, world, args)
}
export function setAuthorityOriginalPcCombatMode(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  enabled: boolean,
  draft: ScriptTransactionDraft,
): boolean {
  return animationApply(pcCombatCommandSet, world, [parent, enabled, draft])
}
export function readAuthorityOriginalPcCombatMode(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['pcCombatModeStatus']> {
  return animationApply(pcCombatModeStatus, world, [parent, draft])
}
export function readAuthorityOriginalPcCombatCommandAidClaim(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalCurrentAid,
  token: object,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcCombatCommandAidClaim']> {
  return animationApply(pcCombatCommandAidClaim, world, [owner, token, draft])
}
export function assertAuthorityOriginalPcCombatCommandBinding(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalCurrentAid,
  token: object,
  draft: ScriptTransactionDraft,
): void {
  animationApply(pcCombatCommandBinding, world, [owner, token, draft])
}
export function assertAuthorityOriginalPcCombatCommandServices(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  animationApply(pcCombatCommandServices, world, [parent, draft])
}
export let requestPcItemUse!: typeof AuthorityOriginalSpellWorld.prototype.requestPcItemUse
export let pcItemUseStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcItemUseStatus
export function requestAuthorityOriginalSourcePcItemUse(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  item: ItemEntity | null,
  target: AuthorityEntity | null,
  skill: number,
  adjustment: number,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(requestPcItemUse, world, [parent, item, target, skill, adjustment, draft])
}
export function readAuthorityOriginalSourcePcItemUseStatus(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['pcItemUseStatus']> {
  return animationApply(pcItemUseStatus, world, [parent, draft])
}
export function toggleAuthorityOriginalScriptPortalFrames(
  world: AuthorityOriginalSpellWorld,
  scripts: AuthorityScripts,
  id: string,
  draft: ScriptTransactionDraft,
): void {
  animationApply(scriptPortalToggle, world, [scripts, id, draft])
}
export function requestAuthorityOriginalSourceUseObject(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(nativeUseObjectRequest, world, [native, target, draft])
}
export let nativePortalOperands!: typeof AuthorityOriginalSpellWorld.prototype.sourcePortalOperands
export const nativePortalScriptCapture = ScriptEngine.prototype.captureNativePlanningState
export const nativePortalScriptAssert = ScriptEngine.prototype.assertNativePlanningState
export const nativePortalScriptRelease = ScriptEngine.prototype.releaseNativePlanningState
export function readAuthorityOriginalNativePortalOperands(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourcePortalOperands']> {
  return animationApply(nativePortalOperands, world, [native, token, draft])
}
export function canAuthorityOriginalSourcePortalClose(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  token: AuthorityOriginalAttackCallback,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return animationApply(nativePortalCloseDecision, world, [native, token, draft])
}

export let attackWorldUninstalled!: typeof AuthorityOriginalSpellWorld.prototype.assertAttackWorldWorkUninstalled
export function assertAuthorityOriginalAttackWorldWorkUninstalled(
  world: AuthorityOriginalSpellWorld,
  cap: AuthorityOriginalAttackWorldWorkStamp,
  payload: AuthorityOriginalAttackPayload,
  scheduler: AuthorityOriginalAttackSchedulerWork,
  draft: ScriptTransactionDraft,
): void {
  animationApply(attackWorldUninstalled, world, [cap, payload, scheduler, draft])
}

export let sourcePcPlanningOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcPlanningOwners
export function readAuthorityOriginalSourcePcPlanningOwners(
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
): ReturnType<AuthorityOriginalSpellWorld['sourcePcPlanningOwners']> {
  return animationApply(sourcePcPlanningOwners, world, [parent])
}

export let pcMeleeStun!: typeof AuthorityOriginalSpellWorld.prototype.applyPcMeleeStun
export let pcStunClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcStunAidClaim
export let pcStunStatus!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcStunStatus
export function applyAuthorityOriginalPcMeleeStun(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['applyPcMeleeStun']>
): void {
  animationApply(pcMeleeStun, world, args)
}
export function readAuthorityOriginalPcStunAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcStunAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcStunAidClaim']> {
  return animationApply(pcStunClaim, world, args)
}
export function readAuthorityOriginalPcStunStatus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcStunStatus']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcStunStatus']> {
  return animationApply(pcStunStatus, world, args)
}

export let bloodServerBind!: typeof AuthorityOriginalSpellWorld.prototype.bindBloodAnimationServer
export let bloodAnimationWorld!: typeof AuthorityOriginalSpellWorld.prototype.bloodAnimationWorld
export let bloodAnimationRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestBloodAnimation
export let bloodAnimationStatus!: typeof AuthorityOriginalSpellWorld.prototype.bloodAnimationStatus
export function bindAuthorityOriginalBloodAnimationServer(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
): void {
  animationApply(bloodServerBind, world, [server])
}
export function readAuthorityOriginalBloodAnimationWorld(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['bloodAnimationWorld']>
): ReturnType<AuthorityOriginalSpellWorld['bloodAnimationWorld']> {
  return animationApply(bloodAnimationWorld, world, args)
}
export function requestAuthorityOriginalBloodAnimation(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestBloodAnimation']>
): 0 | 1 {
  return animationApply(bloodAnimationRequest, world, args)
}
export function readAuthorityOriginalBloodAnimationStatus(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['bloodAnimationStatus']> {
  return animationApply(bloodAnimationStatus, world, [])
}

export let bloodDecayRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestBloodDecay
export let bloodDecayDispatch!: typeof AuthorityOriginalSpellWorld.prototype.dispatchBloodDecay
export let bloodDecayDiscard!: typeof AuthorityOriginalSpellWorld.prototype.discardBloodDecay
export let bloodDecayQueue!: typeof AuthorityOriginalSpellWorld.prototype.validateBloodDecayQueue
export let bloodPresentationRead!: typeof AuthorityOriginalSpellWorld.prototype.bloodPresentationFrame
export const bloodLightDestruction = AuthorityObjectLights.prototype.stageBloodDestruction
export const bloodLightFrame = AuthorityObjectLights.prototype.prepareBloodFrame
export function requestAuthorityOriginalBloodDecay(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestBloodDecay']>
): 0 | 1 {
  return animationApply(bloodDecayRequest, world, args)
}
export function dispatchAuthorityOriginalBloodDecay(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['dispatchBloodDecay']>
): void {
  animationApply(bloodDecayDispatch, world, args)
}
export function discardAuthorityOriginalBloodDecay(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['discardBloodDecay']>
): void {
  animationApply(bloodDecayDiscard, world, args)
}
export function validateAuthorityOriginalBloodDecayQueue(
  world: AuthorityOriginalSpellWorld,
  draft: ScriptTransactionDraft,
  rewindPcDeath = false,
): void {
  animationApply(bloodDecayQueue, world, [draft, rewindPcDeath])
}
export function readAuthorityOriginalBloodPresentationFrame(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['bloodPresentationFrame']>
): AuthorityOriginalBloodPresentationFrame {
  return animationApply(bloodPresentationRead, world, args)
}

export let pcDeathRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestPcDeathAnimation
export let pcDeathAidClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcDeathAidClaim
export let pcDeathStatus!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcDeathStatus
export let pcDeathProcess!: typeof AuthorityOriginalSpellWorld.prototype.processPcDeath
export let pcDeathBinding!: typeof AuthorityOriginalSpellWorld.prototype.assertPcDeathBinding
export let pcDeathCheckpoint!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcDeathCheckpoint
export function snapshotAuthorityOriginalPcDeath(
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): OriginalPcDeathCheckpoint {
  return animationApply(pcDeathCheckpoint, world, [native])
}
export let pcDeathResourceRestore!: typeof AuthorityOriginalSpellWorld.prototype.nativePcDeathResourceRestore
export function readAuthorityOriginalPcDeathResourceRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['nativePcDeathResourceRestore']>
): ReturnType<AuthorityOriginalSpellWorld['nativePcDeathResourceRestore']> {
  return animationApply(pcDeathResourceRestore, world, args)
}
export function processAuthorityOriginalPcDeath(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['processPcDeath']>
): AuthoritySourcePcDeathResult {
  return animationApply(pcDeathProcess, world, args)
}
export let npcDeathProcess!: typeof AuthorityOriginalSpellWorld.prototype.processNpcDeath
export function processAuthorityOriginalNpcDeath(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['processNpcDeath']>
): AuthorityNativeNpcDeathResult {
  return animationApply(npcDeathProcess, world, args)
}
export function assertAuthorityOriginalPcDeathBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcDeathBinding']>
): void {
  animationApply(pcDeathBinding, world, args)
}
export function requestAuthorityOriginalPcDeathAnimation(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestPcDeathAnimation']>
): 0 | 1 {
  return animationApply(pcDeathRequest, world, args)
}
export function readAuthorityOriginalPcDeathAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcDeathAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcDeathAidClaim']> {
  return animationApply(pcDeathAidClaim, world, args)
}
export function readAuthorityOriginalPcDeathStatus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcDeathStatus']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcDeathStatus']> {
  return animationApply(pcDeathStatus, world, args)
}

export let pcCombatExit!: typeof AuthorityOriginalSpellWorld.prototype.leavePcCombatMode
export let pcCombatExitClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcCombatExitAidClaim
export let pcCombatExitBinding!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCombatExitBinding
export function leaveAuthorityOriginalPcCombatMode(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['leavePcCombatMode']>
): void {
  animationApply(pcCombatExit, world, args)
}
export function readAuthorityOriginalPcCombatExitAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcCombatExitAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcCombatExitAidClaim']> {
  return animationApply(pcCombatExitClaim, world, args)
}
export function assertAuthorityOriginalPcCombatExitBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcCombatExitBinding']>
): void {
  animationApply(pcCombatExitBinding, world, args)
}
export let pcCombatExitRewound!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCombatExitRewoundBinding
export function assertAuthorityOriginalPcCombatExitRewoundBinding(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcCombatExitRewoundBinding']>
): void {
  animationApply(pcCombatExitRewound, world, args)
}

export let pcCorpseCleanup!: typeof AuthorityOriginalSpellWorld.prototype.pcCorpseCleanup
export let pcCorpseOwner!: typeof AuthorityOriginalSpellWorld.prototype.pcCorpseOwner
export function performAuthorityPcCorpseCleanup(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcCorpseCleanup']>
): number | void {
  return Reflect.apply(pcCorpseCleanup, world, args)
}
export function readAuthorityOriginalPcCorpseOwner(
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalPcCorpse | null {
  return Reflect.apply(pcCorpseOwner, world, [])
}

export let corpseAidRegistration!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCorpseAidRegistration
export function assertAuthorityPcCorpseAidRegistration(
  owner: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcCorpseAidRegistration']>
): void {
  Reflect.apply(corpseAidRegistration, owner, args)
}

export let defenderCombatExit!: typeof AuthorityOriginalSpellWorld.prototype.leaveDefenderCombatMode
export let defenderCombatExitWordClaim!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderCombatExitWordClaim
export let defenderCombatExitRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsDefenderCombatExitWordRead
export function leaveAuthorityOriginalDefenderCombatMode(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['leaveDefenderCombatMode']>
): void {
  animationApply(defenderCombatExit, world, args)
}
export function readAuthorityOriginalDefenderCombatExitWordClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readDefenderCombatExitWordClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readDefenderCombatExitWordClaim']> {
  return animationApply(defenderCombatExitWordClaim, world, args)
}
export function acceptsAuthorityOriginalDefenderCombatExitWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsDefenderCombatExitWordRead']>
): boolean {
  return animationApply(defenderCombatExitRead, world, args)
}

export let npcDeathLeaderClaim!: typeof AuthorityOriginalSpellWorld.prototype.npcDeathLeaderClaim
export function readAuthorityOriginalNpcDeathLeaderClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcDeathLeaderClaim']>
): ReturnType<AuthorityOriginalSpellWorld['npcDeathLeaderClaim']> {
  return animationApply(npcDeathLeaderClaim, world, args)
}

export let defenderDeathWordClaim!: typeof AuthorityOriginalSpellWorld.prototype.readDefenderDeathWordClaim
export let defenderDeathWordRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsDefenderDeathWordRead
export let npcDeathStatus!: typeof AuthorityOriginalSpellWorld.prototype.npcDeathStatus
export function readAuthorityOriginalDefenderDeathWordClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readDefenderDeathWordClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readDefenderDeathWordClaim']> {
  return animationApply(defenderDeathWordClaim, world, args)
}
export function acceptsAuthorityOriginalDefenderDeathWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsDefenderDeathWordRead']>
): boolean {
  return animationApply(defenderDeathWordRead, world, args)
}
export function readAuthorityOriginalNpcDeathStatus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcDeathStatus']>
): ReturnType<AuthorityOriginalSpellWorld['npcDeathStatus']> {
  return animationApply(npcDeathStatus, world, args)
}

export let npcDeathQueueValidate!: typeof AuthorityOriginalSpellWorld.prototype.validateNpcDeathQueues
export let npcCombatFocusDispatch!: typeof AuthorityOriginalSpellWorld.prototype.dispatchNpcCombatFocus
export function validateAuthorityOriginalNpcDeathQueues(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['validateNpcDeathQueues']>
): void {
  animationApply(npcDeathQueueValidate, world, args)
}
export function dispatchAuthorityOriginalNpcCombatFocus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['dispatchNpcCombatFocus']>
): void {
  animationApply(npcCombatFocusDispatch, world, args)
}

export let npcDeathTurnClaimRead!: typeof AuthorityOriginalSpellWorld.prototype.npcDeathTurnClaim
export let npcDeathTurnRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsNpcDeathTurnRead
export function readAuthorityOriginalNpcDeathTurnClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcDeathTurnClaim']>
): ReturnType<AuthorityOriginalSpellWorld['npcDeathTurnClaim']> {
  return animationApply(npcDeathTurnClaimRead, world, args)
}
export function acceptsAuthorityOriginalNpcDeathTurnRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsNpcDeathTurnRead']>
): boolean {
  return animationApply(npcDeathTurnRead, world, args)
}

export let actorLifecycleRead!: typeof AuthorityOriginalSpellWorld.prototype.readActorAnimationLifecycle
export function readAuthorityOriginalActorAnimationLifecycle(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readActorAnimationLifecycle']>
): ReturnType<AuthorityOriginalSpellWorld['readActorAnimationLifecycle']> {
  return animationApply(actorLifecycleRead, world, args)
}

export let npcDeathCheckpoint!: typeof AuthorityOriginalSpellWorld.prototype.sourceNpcDeathCheckpoint
export let npcDeathResourceRestore!: typeof AuthorityOriginalSpellWorld.prototype.nativeNpcDeathResourceRestore
export function snapshotAuthorityOriginalNpcDeath(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourceNpcDeathCheckpoint']>
): ReturnType<AuthorityOriginalSpellWorld['sourceNpcDeathCheckpoint']> {
  return animationApply(npcDeathCheckpoint, world, args)
}
export function readAuthorityOriginalNpcDeathResourceRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['nativeNpcDeathResourceRestore']>
): ReturnType<AuthorityOriginalSpellWorld['nativeNpcDeathResourceRestore']> {
  return animationApply(npcDeathResourceRestore, world, args)
}

export let npcCorpseCleanup!: typeof AuthorityOriginalSpellWorld.prototype.npcCorpseCleanup
export let npcCorpseOwner!: typeof AuthorityOriginalSpellWorld.prototype.npcCorpseOwner
export let npcCorpseAidRegistration!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcCorpseAidRegistration
export function performAuthorityNpcCorpseCleanup(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcCorpseCleanup']>
): ReturnType<AuthorityOriginalSpellWorld['npcCorpseCleanup']> {
  return Reflect.apply(npcCorpseCleanup, world, args)
}
export function readAuthorityOriginalNpcCorpseOwner(
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalNpcCorpse | null {
  return Reflect.apply(npcCorpseOwner, world, [])
}
export function assertAuthorityNpcCorpseAidRegistration(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertNpcCorpseAidRegistration']>
): void {
  Reflect.apply(npcCorpseAidRegistration, world, args)
}

export let npcCombatFocusDiscard!: typeof AuthorityOriginalSpellWorld.prototype.discardNpcCombatFocus
export function discardAuthorityOriginalNpcCombatFocus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['discardNpcCombatFocus']>
): void {
  animationApply(npcCombatFocusDiscard, world, args)
}

export let pcAttackRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestPcAttack
export let pcAttackRequestStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcAttackRequestStatus
export let pcAttackServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcAttackRequestServices
export const pcAttackRequestGroundRows = AuthoritySourceGroundOrder.prototype.queryLoadedRows
export function requestAuthorityOriginalSourcePcAttack(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestPcAttack']>
): number {
  return animationApply(pcAttackRequest, world, args)
}
export function readAuthorityOriginalSourcePcAttackRequest(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcAttackRequestStatus']>
): ReturnType<AuthorityOriginalSpellWorld['pcAttackRequestStatus']> {
  return animationApply(pcAttackRequestStatus, world, args)
}
export function assertAuthorityOriginalPcAttackRequestServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcAttackRequestServices']>
): void {
  animationApply(pcAttackServices, world, args)
}

export let pcStrikeAidClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcStrikeAidClaim
export let pcStrikeServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcStrikeServices
export let pcStrikeCleanupServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcStrikeCleanupServices
export function readAuthorityOriginalPcStrikeAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcStrikeAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcStrikeAidClaim']> {
  return animationApply(pcStrikeAidClaim, world, args)
}
export function assertAuthorityOriginalPcStrikeServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcStrikeServices']>
): void {
  animationApply(pcStrikeServices, world, args)
}
export function assertAuthorityOriginalPcStrikeCleanupServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcStrikeCleanupServices']>
): void {
  animationApply(pcStrikeCleanupServices, world, args)
}
export let pcAttackCancellation!: typeof AuthorityOriginalSpellWorld.prototype.cancelPcAttack
export function cancelAuthorityOriginalSourcePcAttack(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['cancelPcAttack']>
): 0 | 1 {
  return animationApply(pcAttackCancellation, world, args)
}

export let pcStrikeDamageClaim!: typeof AuthorityOriginalSpellWorld.prototype.pcStrikeDamageClaim
export let pcStrikeReleaseStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcStrikeReleaseStatus
export function readAuthorityOriginalPcStrikeDamageClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcStrikeDamageClaim']>
): ReturnType<AuthorityOriginalSpellWorld['pcStrikeDamageClaim']> {
  return animationApply(pcStrikeDamageClaim, world, args)
}
export function readAuthorityOriginalPcStrikeRelease(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcStrikeReleaseStatus']>
): ReturnType<AuthorityOriginalSpellWorld['pcStrikeReleaseStatus']> {
  return animationApply(pcStrikeReleaseStatus, world, args)
}
export let pcStrikeExperienceClaim!: typeof AuthorityOriginalSpellWorld.prototype.pcStrikeExperienceClaim
export function readAuthorityOriginalPcStrikeExperienceClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcStrikeExperienceClaim']>
): ReturnType<AuthorityOriginalSpellWorld['pcStrikeExperienceClaim']> {
  return animationApply(pcStrikeExperienceClaim, world, args)
}

export let npcSelfMeleeDamageClaim!: typeof AuthorityOriginalSpellWorld.prototype.npcSelfMeleeDamageClaim
export function readAuthorityOriginalNpcSelfMeleeDamageClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcSelfMeleeDamageClaim']>
): ReturnType<AuthorityOriginalSpellWorld['npcSelfMeleeDamageClaim']> {
  return animationApply(npcSelfMeleeDamageClaim, world, args)
}

export let nativePcFateRestoreRead!: typeof AuthorityOriginalSpellWorld.prototype.nativePcFateRestoreReading
export function readAuthorityOriginalNativePcFateRestore(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalSpellHealModifiers,
  generation: AuthorityOriginalSourceRestoreGeneration,
  phase: AuthorityOriginalSourceRestorePhase,
): ReturnType<AuthorityOriginalSpellWorld['nativePcFateRestoreReading']> {
  return animationApply(nativePcFateRestoreRead, world, [owner, generation, phase])
}

export let pcSelfMeleeDamageOwners!: typeof AuthorityOriginalSpellWorld.prototype.pcSelfMeleeDamageOwners
export function readAuthorityPcSelfMeleeDamageOwners(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcSelfMeleeDamageOwners']>
): ReturnType<AuthorityOriginalSpellWorld['pcSelfMeleeDamageOwners']> {
  return animationApply(pcSelfMeleeDamageOwners, world, args)
}

export let pcKnockdownClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcKnockdownAidClaim
export function readAuthorityOriginalPcKnockdownAidClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcKnockdownAidClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcKnockdownAidClaim']> {
  return animationApply(pcKnockdownClaim, world, args)
}

export let pcIncomingMeleeKnockdown!: typeof AuthorityOriginalSpellWorld.prototype.applyPcIncomingMeleeKnockdown
export function applyAuthorityOriginalPcIncomingMeleeKnockdown(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['applyPcIncomingMeleeKnockdown']>
): void {
  return animationApply(pcIncomingMeleeKnockdown, world, args)
}
export let pcCombatIntentionStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcCombatIntentionStatus
export let pcCombatIntentionServices!: typeof AuthorityOriginalSpellWorld.prototype.assertPcCombatIntentionServices
export function readAuthorityOriginalPcCombatIntention(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcCombatIntentionStatus']>
): ReturnType<AuthorityOriginalSpellWorld['pcCombatIntentionStatus']> {
  return animationApply(pcCombatIntentionStatus, world, args)
}
export function assertAuthorityOriginalPcCombatIntentionServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcCombatIntentionServices']>
): void {
  return animationApply(pcCombatIntentionServices, world, args)
}

export let npcKnockdownWordClaim!: typeof AuthorityOriginalSpellWorld.prototype.readNpcKnockdownWordClaim
export let npcKnockdownWordRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsNpcKnockdownWordRead
export function readAuthorityOriginalNpcKnockdownWordClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readNpcKnockdownWordClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readNpcKnockdownWordClaim']> {
  return animationApply(npcKnockdownWordClaim, world, args)
}
export function acceptsAuthorityOriginalNpcKnockdownWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsNpcKnockdownWordRead']>
): boolean {
  return animationApply(npcKnockdownWordRead, world, args)
}

export let npcStunWordClaim!: typeof AuthorityOriginalSpellWorld.prototype.readNpcStunWordClaim
export let npcStunWordRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsNpcStunWordRead
export function readAuthorityOriginalNpcStunWordClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readNpcStunWordClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readNpcStunWordClaim']> {
  return animationApply(npcStunWordClaim, world, args)
}
export function acceptsAuthorityOriginalNpcStunWordRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsNpcStunWordRead']>
): boolean {
  return animationApply(npcStunWordRead, world, args)
}

export let pcTurnMotionClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcTurnMotionClaim
export let nativeDialogueVicinityClaim!: typeof AuthorityOriginalSpellWorld.prototype.assertNativeDialogueVicinityServices
export let sourceDialogueVicinityClaim!: typeof AuthorityOriginalSpellWorld.prototype.assertSourceDialogueVicinityServices
export let sourceDialogueCombatExitRead!: typeof AuthorityOriginalSpellWorld.prototype.canSourceDialoguePlayerExitCombat
export function assertAuthoritySourceDialogueVicinityServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertSourceDialogueVicinityServices']>
): void {
  animationApply(sourceDialogueVicinityClaim, world, args)
}
export function canAuthoritySourceDialoguePlayerExitCombat(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['canSourceDialoguePlayerExitCombat']>
): 0 | 1 {
  return animationApply(sourceDialogueCombatExitRead, world, args)
}
export let nativeDialogueHostilityRead!: typeof AuthorityOriginalSpellWorld.prototype.readNativeDialogueHostility
export let nativeDialogueSpeechPrepare!: typeof AuthorityOriginalSpellWorld.prototype.prepareNativeDialogueSpeechFacing
export function prepareAuthorityOriginalNativeDialogueSpeechFacing(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareNativeDialogueSpeechFacing']>
): void {
  animationApply(nativeDialogueSpeechPrepare, world, args)
}
export function readAuthorityOriginalNativeDialogueHostility(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readNativeDialogueHostility']>
): OriginalNpcHostilityReason {
  return animationApply(nativeDialogueHostilityRead, world, args)
}
export function assertAuthorityNativeDialogueVicinityServices(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertNativeDialogueVicinityServices']>
): void {
  animationApply(nativeDialogueVicinityClaim, world, args)
}
export function readAuthorityOriginalPcTurnMotionClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcTurnMotionClaim']>
): AuthorityOriginalPcTurnMotionClaim {
  return animationApply(pcTurnMotionClaim, world, args)
}

export let npcDestructionRosterRead!: typeof AuthorityOriginalSpellWorld.prototype.npcDestructionRoster
export let npcDestructionRosterAssert!: typeof AuthorityOriginalSpellWorld.prototype.assertNpcDestructionRoster
export let npcDestructionCleanupRun!: typeof AuthorityOriginalSpellWorld.prototype.npcDestructionCleanup
export function readAuthorityNpcDestructionRoster(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcDestructionRoster']>
) {
  return animationApply(npcDestructionRosterRead, world, args)
}
export function assertAuthorityNpcDestructionRoster(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertNpcDestructionRoster']>
): void {
  animationApply(npcDestructionRosterAssert, world, args)
}
export function performAuthorityNpcDestructionCleanup(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['npcDestructionCleanup']>
) {
  return animationApply(npcDestructionCleanupRun, world, args)
}

export let npcDestructionWorldBind!: typeof AuthorityOriginalSpellWorld.prototype.bindNpcDestruction
export function bindAuthorityNpcDestructionWorld(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['bindNpcDestruction']>
): void {
  animationApply(npcDestructionWorldBind, world, args)
}

export let pcLocationRequest!: typeof AuthorityOriginalSpellWorld.prototype.requestPcMove
export let pcLocationStatus!: typeof AuthorityOriginalSpellWorld.prototype.pcMoveStatus
export let pcRunningFatigueClaim!: typeof AuthorityOriginalSpellWorld.prototype.pcRunningFatigueClaim
export function readAuthorityOriginalPcRunningFatigueClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcRunningFatigueClaim']>
): ReturnType<AuthorityOriginalSpellWorld['pcRunningFatigueClaim']> {
  return animationApply(pcRunningFatigueClaim, world, args)
}
export function requestAuthorityOriginalSourcePcMove(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestPcMove']>
): 0 | 1 {
  return animationApply(pcLocationRequest, world, args)
}
export function readAuthorityOriginalSourcePcMoveStatus(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcMoveStatus']>
): ReturnType<AuthorityOriginalSpellWorld['pcMoveStatus']> {
  return animationApply(pcLocationStatus, world, args)
}

export let pcFatigueOperation!: typeof AuthorityOriginalSpellWorld.prototype.pcFatigueOperation
export function performAuthorityOriginalPcFatigueOperation(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcFatigueOperation']>
): void {
  animationApply(pcFatigueOperation, world, args)
}

export let pcUnconsciousResourceRestore!: typeof AuthorityOriginalSpellWorld.prototype.nativePcUnconsciousResourceRestore
export function readAuthorityOriginalPcUnconsciousResourceRestore(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['nativePcUnconsciousResourceRestore']>
): ReturnType<AuthorityOriginalSpellWorld['nativePcUnconsciousResourceRestore']> {
  return animationApply(pcUnconsciousResourceRestore, world, args)
}

export let pcUnconsciousClock!: typeof AuthorityOriginalSpellWorld.prototype.assertPcUnconsciousClock
export function assertAuthorityOriginalPcUnconsciousClock(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcUnconsciousClock']>
): void {
  animationApply(pcUnconsciousClock, world, args)
}

export let pcRecoveryGetUp!: typeof AuthorityOriginalSpellWorld.prototype.requestPcRecoveryGetUp
export function requestAuthorityOriginalPcRecoveryGetUp(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestPcRecoveryGetUp']>
): 0 | 1 {
  return animationApply(pcRecoveryGetUp, world, args)
}

export let pcHealingTail!: typeof AuthorityOriginalSpellWorld.prototype.pcHealingTail
export function assertAuthorityOriginalPcHealingTail(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['pcHealingTail']>
): void {
  animationApply(pcHealingTail, world, args)
}

export let pcDamageWakeBody!: typeof AuthorityOriginalSpellWorld.prototype.assertPcDamageWakeBody
export function assertAuthorityOriginalPcDamageWakeBody(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcDamageWakeBody']>
): void {
  animationApply(pcDamageWakeBody, world, args)
}

export let sourceDialogueOwnersRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceDialogueInputOwners
export let sourceNpcAdmission!: typeof AuthorityOriginalSpellWorld.prototype.prepareSourceDialogueNpcAdmission
export let sourceNpcNativeAdmission!: typeof AuthorityOriginalSpellWorld.prototype.prepareNativeDialogueAdmission
export function readAuthorityOriginalSourceDialogueOwners(
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalSpellWorld['sourceDialogueInputOwners']> {
  return animationApply(sourceDialogueOwnersRead, world, [])
}
export function prepareAuthoritySourceDialogueNpcAdmission(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareSourceDialogueNpcAdmission']>
): OriginalDialogueAdmissionCode {
  return animationApply(sourceNpcAdmission, world, args)
}

export let pcDeathHandoffClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourcePcDeathHandoffClaim
export function readAuthorityOriginalPcDeathHandoffClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourcePcDeathHandoffClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourcePcDeathHandoffClaim']> {
  return animationApply(pcDeathHandoffClaim, world, args)
}

export let sourcePlayerInterrupt!: typeof AuthorityOriginalSpellWorld.prototype.prepareSourceDialoguePlayerInterruption
export let sourcePlayerTurn!: typeof AuthorityOriginalSpellWorld.prototype.requestSourceDialoguePlayerTurn
export let sourceWalkingClaim!: typeof AuthorityOriginalSpellWorld.prototype.sourceDialogueWalkingClaim
export let sourceDialogueMotionOwners!: typeof AuthorityOriginalSpellWorld.prototype.sourceDialoguePcMotionOwners
export function readAuthoritySourceDialoguePcMotionOwners(
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalPcMotion,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceDialoguePcMotionOwners']> {
  return animationApply(sourceDialogueMotionOwners, world, [owner, draft])
}
export function readAuthoritySourceDialogueWalkingClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['sourceDialogueWalkingClaim']>
): ReturnType<AuthorityOriginalSpellWorld['sourceDialogueWalkingClaim']> {
  return animationApply(sourceWalkingClaim, world, args)
}
export function prepareAuthoritySourceDialoguePlayerInterruption(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareSourceDialoguePlayerInterruption']>
): 0 | 1 {
  return animationApply(sourcePlayerInterrupt, world, args)
}
export function requestAuthoritySourceDialoguePlayerTurn(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['requestSourceDialoguePlayerTurn']>
): ReturnType<AuthorityOriginalSpellWorld['requestSourceDialoguePlayerTurn']> {
  return animationApply(sourcePlayerTurn, world, args)
}

export let sourceConversationHostility!: typeof AuthorityOriginalSpellWorld.prototype.readSourceDialogueHostility
export let sourceConversationActors!: typeof AuthorityOriginalSpellWorld.prototype.prepareSourceDialogueActors
export let sourceConversationSpeech!: typeof AuthorityOriginalSpellWorld.prototype.prepareSourceDialogueSpeechFacing
export function readAuthoritySourceDialogueHostility(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readSourceDialogueHostility']>
): OriginalNpcHostilityReason {
  return animationApply(sourceConversationHostility, world, args)
}
export function prepareAuthoritySourceDialogueActors(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareSourceDialogueActors']>
): void {
  animationApply(sourceConversationActors, world, args)
}
export function prepareAuthoritySourceDialogueSpeechFacing(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['prepareSourceDialogueSpeechFacing']>
): void {
  animationApply(sourceConversationSpeech, world, args)
}

export let pcRotationPlanning!: typeof AuthorityOriginalSpellWorld.prototype.assertPcRotationPlanning
export let pcLocationSceneryPolicy!: typeof AuthorityOriginalSpellWorld.prototype.assertPcLocationSceneryGoalPolicy
export function assertAuthorityOriginalPcRotationPlanning(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['assertPcRotationPlanning']>
): void {
  animationApply(pcRotationPlanning, world, args)
}
export function assertAuthorityOriginalPcLocationSceneryGoalPolicy(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
): void {
  animationApply(pcLocationSceneryPolicy, world, [server])
}

export let sourceDefenderBindingsRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceDefenderInputBindings
export let sourceDefenderExperienceRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceDefenderExperience
export let sourceDefenderOffsetRead!: typeof AuthorityOriginalSpellWorld.prototype.sourceDefenderScreenOffset
export function readAuthorityOriginalSourceDefenderInputBindings(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityOriginalSpellWorld['sourceDefenderInputBindings']> {
  return animationApply(sourceDefenderBindingsRead, world, [server, target, draft])
}
export function readAuthorityOriginalSourceDefenderExperience(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return animationApply(sourceDefenderExperienceRead, world, [server, target, draft])
}
export function readAuthorityOriginalSourceDefenderScreenOffset(
  world: AuthorityOriginalSpellWorld,
  server: AuthorityServer,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): readonly [number, number] | null {
  return animationApply(sourceDefenderOffsetRead, world, [server, target, draft])
}

export let sourceExperienceSnapshot!: typeof AuthorityOriginalSpellWorld.prototype.snapshotNpcExperience
export let sourceExperienceValidate!: typeof AuthorityOriginalSpellWorld.prototype.validateNpcExperience
export function snapshotAuthorityOriginalSourceNpcExperience(
  world: AuthorityOriginalSpellWorld,
): OriginalNpcExperienceState | null {
  return animationApply(sourceExperienceSnapshot, world, [])
}
export function validateAuthorityOriginalSourceNpcExperience(
  world: AuthorityOriginalSpellWorld,
  input: unknown,
): OriginalNpcExperienceState | null {
  return animationApply(sourceExperienceValidate, world, [input])
}
export let sourceNpcBodyEnroll!: typeof AuthorityOriginalSpellWorld.prototype.enrollSourceNpcBody
export let sourceNpcScriptRotate!: typeof AuthorityOriginalSpellWorld.prototype.setSourceNpcScriptRotation
export let sourceNpcScriptRotationClaim!: typeof AuthorityOriginalSpellWorld.prototype.readSourceNpcScriptRotationClaim
export function enrollAuthoritySourceNpcBody(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['enrollSourceNpcBody']>
): void {
  animationApply(sourceNpcBodyEnroll, world, args)
}
export function setAuthoritySourceNpcScriptRotation(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['setSourceNpcScriptRotation']>
): void {
  animationApply(sourceNpcScriptRotate, world, args)
}
export function readAuthoritySourceNpcScriptRotationClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readSourceNpcScriptRotationClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readSourceNpcScriptRotationClaim']> {
  return animationApply(sourceNpcScriptRotationClaim, world, args)
}

export let sourceNpcBodyServerRead: typeof import('../AuthorityServer').readAuthoritySourceNpcBodyOwners | undefined
export function readAuthoritySourceNpcBodyOwners(
  ...args: Parameters<typeof import('../AuthorityServer').readAuthoritySourceNpcBodyOwners>
): ReturnType<typeof import('../AuthorityServer').readAuthoritySourceNpcBodyOwners> {
  return (sourceNpcBodyServerRead ??= (require('../AuthorityServer') as typeof import('../AuthorityServer'))
    .readAuthoritySourceNpcBodyOwners)(...args)
}

export let npcCriticalTurnClaim!: typeof AuthorityOriginalSpellWorld.prototype.readNpcCriticalTurnClaim
export let npcCriticalTurnRead!: typeof AuthorityOriginalSpellWorld.prototype.acceptsNpcCriticalTurnRead
export function readAuthorityOriginalNpcCriticalTurnClaim(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['readNpcCriticalTurnClaim']>
): ReturnType<AuthorityOriginalSpellWorld['readNpcCriticalTurnClaim']> {
  return animationApply(npcCriticalTurnClaim, world, args)
}
export function acceptsAuthorityOriginalNpcCriticalTurnRead(
  world: AuthorityOriginalSpellWorld,
  ...args: Parameters<AuthorityOriginalSpellWorld['acceptsNpcCriticalTurnRead']>
): boolean {
  return animationApply(npcCriticalTurnRead, world, args)
}
