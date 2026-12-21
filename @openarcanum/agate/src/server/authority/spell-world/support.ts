import { resolveOriginalActorCrowding } from '../../combat/OriginalActorCrowding'
import { peekAuthorityOriginalSourcePcFatigueAid } from '../AuthorityOriginalCurrentAid'
import {
  readSourceDefenderArmor,
  withAuthoritySourceDefenderInputs,
  type AuthoritySourceDefenderReadScope,
} from '../AuthoritySourceDefenderInputs'
import {
  readOriginalSourcePcTurns,
  assertOriginalSourcePcTurnsScheduler,
  type OriginalSourcePcTurnCheckpoint,
} from '../OriginalSourcePcTurnCheckpoint'
import type { OriginalDirection } from '../../../shared/ai/OriginalLocomotion'
import type AuthorityOriginalFollowerAi from '../AuthorityOriginalFollowerAi'
import type { OriginalNpcRotationArtContent } from '../OriginalNpcRotationArtContent'
import { originalNpcScriptRotation } from '../OriginalNpcScriptRotation'
import {
  readAuthorityOriginalFollowerTurnActor,
  prepareAuthorityOriginalFollowerTurnPose,
} from '../AuthorityOriginalFollowerAi'
import {
  evaluateOriginalDialogueAdmission,
  type OriginalDialogueAdmissionCode,
} from '../../dialogue/OriginalDialogueAdmission'
import { canOriginalDialogueExitCombat, isOriginalDialogueNpcFighting } from '../../dialogue/OriginalDialogueCombatExit'
import { prepareOriginalDialogueActors } from '../../dialogue/OriginalDialogueActors'
import { readOriginalConcealment } from '../../combat/OriginalConcealment'
import { authorityDialogueVicinity } from '../AuthorityDialogueVicinity'
import { readOriginalNpcThreatMode } from '../../combat/OriginalNpcImpactReaction'
import {
  stageAuthorityOriginalActorStun,
  acceptsAuthorityOriginalActorStunRead,
} from '../AuthorityOriginalActorAnimation'
import {
  requestOriginalGetUp,
  requestOriginalKnockdown,
  runOriginalKnockdownWornHooks,
  beginOriginalKnockdownAnimation,
  beginOriginalGetUpAnimation,
  originalKnockdownConscious,
  updateOriginalKnockdownAnimation,
  type OriginalKnockdownAnimationHost,
} from '../../combat/OriginalKnockdown'
import { readOriginalPcKnockdownArt, readOriginalPcKnockdownDelta } from '../OriginalPcMotionContent'
import {
  stageAuthorityOriginalPcKnockdown,
  readAuthorityOriginalPcKnockdownAidWork,
} from '../AuthorityOriginalCurrentAid'
// SPDX-License-Identifier: GPL-3.0-or-later
import type CharacterProgression from '../CharacterProgression'
import { readTechnicalDegrees, type TechnicalDisciplineId } from '../../../shared/character/CharacterDisciplines'
import type { CharacterSkillId } from '../../../shared/character/CharacterSkills'
import { assertOriginalCharacterDisciplineBaseline } from '../OriginalCharacterSkillProfile'
import { admitOriginalNpcAi } from '../OriginalNpcAiEligibility'
import {
  readAuthorityResourceSourcePcDamageBonus,
  readAuthorityResourceSourcePcCriticalHitChart,
  readAuthorityResourcePhysicalActorWords,
} from '../AuthorityResources'
import { rollOriginalWeaponDamage } from '../../combat/OriginalRangedAttack'
import {
  hasOriginalPcDaggerAttackArt,
  readOriginalPcAttackArt,
  readOriginalPcAttackDelta,
} from '../OriginalPcMotionContent'
import { stageAuthorityOriginalPcStrike, readAuthorityOriginalPcStrikeAidWork } from '../AuthorityOriginalCurrentAid'
import { readAuthorityPcCorpseDeathNotification } from '../AuthorityRuntimeReferences'
import { readAuthorityPcCorpseOperation, type PcCorpseOperation } from '../AuthorityOriginalPcCorpse'
import type AuthorityOriginalPcCorpse from '../AuthorityOriginalPcCorpse'
import {
  readAuthorityNpcCorpseOperation,
  readAuthorityNpcCorpseDraftDestroyed,
  type NpcCorpseOperation,
} from '../AuthorityOriginalNpcCorpse'
import {
  readAuthorityNpcDestructionOperation,
  readAuthorityNpcDestructionInputProjection,
  type NpcDestructionOperation,
  type NpcDestructionActor,
} from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcDestruction from '../AuthorityOriginalNpcDestruction'
import type AuthorityOriginalNpcCorpse from '../AuthorityOriginalNpcCorpse'
import { readAuthorityNpcCorpseDeathNotification } from '../AuthorityRuntimeReferences'
import {
  readOriginalBloodBodiesCheckpoint,
  readOriginalBloodDecays,
  validateOriginalBloodDecayQueue,
  type OriginalBloodDecayCheckpoint,
  type OriginalBloodBodiesCheckpoint,
} from '../OriginalBloodCheckpoint'
import {
  assertAuthorityOriginalPcCombatExitPose,
  assertAuthorityOriginalPcDeathPose,
} from '../AuthorityOriginalPcMotion'
import {
  readAuthoritySourcePcDeathClaim,
  assertAuthoritySourcePcDeathWear,
  type AuthoritySourcePcDeathResult,
} from '../AuthoritySourcePcScriptDamage'
import {
  readAuthorityResourceFinalizingOriginalNpcDeath,
  readAuthorityResourceOriginalNpcDeath,
  readAuthorityResourceOriginalPcDeath,
  readAuthorityResourceFinalizingOriginalPcDeath,
  readAuthorityResourceOriginalPcDeathCheckpoint,
  readAuthorityResourcePreparedPcDeath,
} from '../AuthorityResources'
import {
  readOriginalPcDeathCheckpoint,
  validateOriginalPcDeathDecayQueue,
  type OriginalPcDeathCheckpoint,
} from '../OriginalPcDeathCheckpoint'
import { peekAuthorityOriginalNativePcDeathAid } from '../AuthorityOriginalCurrentAid'
import { assertAuthoritySourceDeathSpellCleanupExcluded } from '../AuthorityOriginalSpellCasting'
import {
  readOriginalPcUnarmedStandArt,
  readOriginalPcVaultArt,
  readOriginalPcMovementArt,
} from '../OriginalPcMotionContent'
import {
  stepOriginalActorRotation,
  cleanupOriginalActorRotation,
  planOriginalActorRotation,
} from '../OriginalActorRotation'
import { stageOriginalSpeechFacing } from '../OriginalSpeechFacing'
import { patchOriginalTurnGoalDirection, patchOriginalGetUpGoalArt } from '../OriginalActorGoalData'
import { stageAuthorityOriginalPcTurnRotation } from '../AuthorityOriginalPcMotion'
import { isOriginalPcActionStack } from '../OriginalPcActionStack'
import {
  stageAuthorityOriginalPcCombatCommandAid,
  readAuthorityOriginalPcCombatCommandAidWork,
} from '../AuthorityOriginalCurrentAid'
import { originalAttackCostFromWeaponSpeed } from '../../combat/OriginalAttackCost'
import {
  stageAuthorityOriginalPcCombatExitAid,
  readAuthorityOriginalPcCombatExitAidWork,
  readAuthorityOriginalPcCombatExitBody,
} from '../AuthorityOriginalCurrentAid'
import { dispatchOriginalCorpseDecay } from '../../combat/OriginalCorpseDecay'
import {
  removeOriginalCritter,
  resumeOriginalWaitingFollower,
  removeOriginalFollower,
} from '../../combat/OriginalCritterRemoval'
import {
  scheduleOriginalCorpseDecay,
  scheduleOriginalCombatFocusWipe,
  expireOriginalCombatFocus,
} from '../../combat/OriginalCritterDeath'
import { readOriginalCalendarDateTimeAtElapsed, type default as OriginalCalendar } from '../OriginalCalendar'
import { originalItemDecayGameSeconds } from '../AuthorityOriginalItemDecay'
import AuthorityBloodBirths, {
  createAuthorityBloodBirth,
  setAuthorityPendingBloodOffset,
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
  readAuthorityBloodRestoreImage,
  snapshotAuthorityBloodBodies,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import {
  readAuthorityBloodBirthNotification,
  reserveAuthorityPendingBloodReference,
  readAuthorityPendingBloodReference,
  captureAuthorityPendingBloodGoalNotification,
  type AuthorityPendingBloodReference,
} from '../AuthorityRuntimeReferences'
import {
  createOriginalBloodGoalRun,
  stepOriginalBloodGoalRun,
  interruptOriginalBloodGoalRun,
  type OriginalBloodGoalState,
  type OriginalBloodGoalContext,
  type OriginalBloodGoalHost,
} from '../OriginalBloodGoalRun'
import { patchOriginalBloodGoalArt } from '../OriginalActorGoalData'
import { originalSourceNpcCombatResourceProfile } from '../OriginalSourceNpcCombatProfiles'
import {
  captureAuthorityResourceCollisionLife,
  reviewAuthorityResourceCollisionLife,
  discardAuthorityResourceCollisionLife,
} from '../AuthorityResources'
import type { OriginalRetreatPathRequest, OriginalRetreatPathResult } from '../OriginalRetreatPath'
import {
  createOriginalProjectileGoalRun,
  stepOriginalProjectileGoalRun,
  interruptOriginalProjectileGoalRun,
  type OriginalProjectileGoalState,
  type OriginalProjectileGoalContext,
  type OriginalProjectileGoalHost,
} from '../OriginalProjectileGoalRun'
import { runSynchronousFrame } from '../CooperativeFrame'
import { createHash } from 'node:crypto'
import {
  createOriginalDamageAnimationGoal,
  stepOriginalDamageAnimationGoal,
  ORIGINAL_DAMAGE_ANIMATION_GOAL_TABLE,
  type OriginalDamageAnimationGoalState,
  type OriginalDamageAnimationContext,
  type OriginalDamageAnimationGoalHost,
} from '../OriginalDamageAnimationGoal'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyNativeFacts,
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import {
  decodeOriginalEyeCandyArtId,
  setOriginalEyeCandyArtScale,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import {
  originalProjectileAtGoal,
  orientOriginalProjectileTowardTarget,
  prepareOriginalProjectilePath,
  beginOriginalProjectileMove,
  updateOriginalProjectileMove,
  type OriginalProjectileMoveHost,
} from '../../combat/OriginalProjectileMove'
import {
  originalSpellStraightPath,
  originalSpellLocationXY,
  originalSpellLocationAt,
  originalSpellLocationInDirection,
  originalSpellRotationBetween,
  type OriginalSpellGeometryContext,
} from '../OriginalSpellGeometry'
import { originalSpellProjectileTraversal, type OriginalSpellAdmissionHost } from '../OriginalSpellAdmission'
import {
  runOriginalNpcImmediateAi,
  type OriginalNpcImmediateAiHost,
  type OriginalNpcAgendaContext,
  type OriginalNpcAgendaHandle,
} from '../OriginalNpcAgenda'
import {
  maintainOriginalNpcDefenderEquipment,
  type OriginalNpcDefenderEquipmentObservation,
} from '../OriginalNpcDefenderEquipment'
import {
  bindOriginalSocialNativeEquipmentWorld,
  readOriginalSocialNativeEquipmentFlags,
  stageOriginalSocialNativeEquipmentFlags,
} from '../OriginalConversationState'
import AuthorityAmmo, { readAuthorityAmmoOwnerIdentity } from '../AuthorityAmmo'
import { validateBoundOriginalSourceAttackMotionArt } from '../OriginalSourceAttackMotionContent'
import {
  selectOriginalNpcTargetDecision,
  originalNpcTargetEligible,
  originalNpcTargetVisible,
  chooseOriginalNpcTargetAction,
  runOriginalNpcFleeDecision,
} from '../OriginalNpcTargetDecision'
import { evaluateOriginalNpcHostility, type OriginalNpcHostilityReason } from '../OriginalNpcHostility'
import { readOriginalSocialNpcAgendaStat, readOriginalSocialNpcAgendaReaction } from '../OriginalConversationState'
import {
  dispatchOriginalNpcAction,
  runOriginalNpcFleeAction,
  runOriginalNpcFightingAction,
  runOriginalNpcRetreatAction,
  tryOriginalNpcTacticalThrow,
  originalNpcRawBasicSkill,
} from '../OriginalNpcActionDispatch'
import {
  prepareOriginalAttackGoalRequest,
  completeOriginalAttackGoalRequest,
  originalAttackTargetAlive,
  originalAttackContinuation,
  originalAttackIsRanged,
  originalAttackFinish,
  originalAttackAutoRepeat,
  selectOriginalAttackAid,
  type OriginalAttackRequestPreparation,
} from '../../combat/OriginalAttackCallbacks'
import { canContinueOriginalAttack } from '../../combat/OriginalAttackContinuation'
import { tryOriginalNpcRecovery } from '../OriginalNpcRecovery'
import {
  findOriginalNpcRecoveryHealingItem,
  tryOriginalNpcRecoveryEmptySpellPool,
  readOriginalNpcRecoveryZeroPoison,
  readOriginalNpcRecoveryWornItem,
} from '../OriginalNpcRecoveryQueries'
import { readOriginalSpellActorState, readOriginalSourceActorState } from '../OriginalSpellActorState'
import { orientOriginalProjectileArt } from '../../combat/OriginalProjectileArt'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  readAuthorityPendingProjectileAllocation,
  readAuthorityCommittedProjectileArt,
  readAuthorityProjectileMotionPose,
  stageAuthorityProjectileMotionArt,
  stageAuthorityProjectileMotionPose,
  prepareAuthorityProjectileMotion,
  readAuthorityCommittedProjectileCombat,
  readAuthorityProjectileMotionCombat,
  stageAuthorityProjectileMotionCombat,
  stageAuthorityProjectileDestroyed,
  assertAuthorityProjectileDestructionProfile,
} from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileBirthOwner,
  assertAuthorityProjectileReferenceBindings,
  snapshotAuthorityProjectileBodies,
  readAuthorityProjectileRestoreImage,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import {
  readOriginalNativeCombatCheckpoint,
  readOriginalBloodGoalCheckpoints,
  assertOriginalBloodGoalBodies,
  type OriginalBloodGoalCheckpoint,
  type OriginalNativeCombatCheckpoint,
  type OriginalNativeCombatReference,
  type OriginalProjectileBodiesCheckpoint,
} from '../OriginalNativeCombatCheckpoint'
import { destroyOriginalProjectile, destroyOriginalScenery } from '../../combat/OriginalProjectileDestruction'
import {
  notifyOriginalCombatImpact,
  ORIGINAL_IMPACT_ALERT_RADII,
  type OriginalImpactNotificationHost,
} from '../../combat/OriginalImpactNotification'
import {
  notifyOriginalNpcImpactTarget,
  rememberOriginalNpcHostileGroup,
  originalNpcActorsAreAllied,
  reactOriginalNpcToThreat,
  readOriginalNpcThreatState,
  readOriginalNpcGroupStrength,
  shouldOriginalNpcFlee,
  type OriginalNpcImpactReactionHost,
  type OriginalNpcHostilityHost,
  type OriginalNpcThreatReactionHost,
} from '../../combat/OriginalNpcImpactReaction'
import { originalNpcHpPercentage } from '../OriginalNpcRecovery'
import { changeOriginalNpcCombatMode, type OriginalNpcCombatModeHost } from '../../combat/OriginalNpcCombatMode'
import {
  createOriginalNpcReactionState,
  ensureOriginalNpcReactionActor,
  validateOriginalNpcReactionEnrollment,
  readOriginalNpcReactionState,
  readOriginalNpcReactionActor,
  updateOriginalNpcReactionActor,
  type OriginalNpcReactionState,
} from '../OriginalNpcReactionState'
import {
  createOriginalNpcExperienceState,
  readOriginalNpcExperienceState,
  readOriginalNpcExperienceActor,
  updateOriginalNpcExperiencePool,
  planOriginalNpcExperienceCredit,
  type OriginalNpcExperienceState,
} from '../OriginalNpcExperience'
import {
  invokeAuthorityNpcCombatEvent,
  invokeAuthorityNpcTakingDamage,
  invokeAuthorityPcTheftWitnessEvent,
} from '../AuthorityScripts'
import {
  prepareOriginalImpactDamage,
  type OriginalDamagePreparationHost,
  type OriginalDamagePreparation,
} from '../../combat/OriginalDamagePreparation'
import {
  resolveOriginalCriticalHitEffects,
  resolveOriginalCriticalMiss,
  originalConstitutionSavingThrow,
  type OriginalCriticalEffectsHost,
} from '../../combat/OriginalCriticalEffects'
import {
  applyAuthorityNativeNpcSelfMeleeDamage,
  applyAuthorityNativeNpcPcStrikeDamage,
  applyAuthorityNativeNpcProjectileDamage,
  readAuthorityNativeNpcDeathClaim,
  type AuthorityNativeNpcDamageApplication,
  type AuthorityNativeNpcDeathResult,
  type default as AuthorityNativeNpcDamage,
} from '../AuthorityNativeNpcDamage'
import { originalDamageResistance } from '../../combat/OriginalDamageResistance'
import {
  ORIGINAL_DAMAGE_RESISTANCE_ORDER,
  effectiveOriginalDamageResistance,
} from '../../../shared/character/OriginalCritterDamage'
import { prepareOriginalActorPath } from '../../combat/OriginalActorPathParameters'
import { foldOriginalResourceEffects } from '../../../shared/character/OriginalCritterResources'
import { runOriginalTakingDamageHook } from '../OriginalTakingDamage'
import type AuthorityScripts from '../AuthorityScripts'
import {
  readOriginalCombatMode,
  enterOriginalCombatMode,
  leaveOriginalCombatMode,
  originalItemCombatWeapon,
  withOriginalCombatShield,
  type OriginalCombatModeHost,
} from '../../combat/OriginalCombatMode'
import {
  requestOriginalStun,
  beginOriginalStunAnimation,
  updateOriginalStunAnimation,
  finishOriginalStunCycle,
  cleanupOriginalStunAnimation,
  type OriginalStunAnimationHost,
} from '../../combat/OriginalStun'
import {
  createOriginalStunGoalRun,
  stepOriginalStunGoalRun,
  ORIGINAL_STUN_RUN_TABLE,
  type OriginalStunGoalState,
  type OriginalStunGoalContext,
  type OriginalStunGoalHost,
} from '../OriginalStunGoalRun'
import { requestOriginalFidget, ORIGINAL_FIDGET_GOAL_HEADER } from '../../combat/OriginalFidget'
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
  originalCritterIsSleeping,
  originalCritterCanAct,
  originalCritterHasInvertedVision,
} from '../../../shared/scripting/OriginalCritterConditions'
import {
  stageOriginalSocialNativeDeathLeader,
  readOriginalSocialCurrentInterlocutor,
  captureOriginalSocialCombatLinks,
  readOriginalSocialCombatLinks,
  readOriginalSocialCombatNpcFlags,
  disposeOriginalSocialPlanningLeader,
  bindOriginalSocialNpcImpactWorld,
  readOriginalSocialNpcImpactFlags,
  stageOriginalSocialNpcImpactFlags,
  type OriginalSocialPlanningLeader,
} from '../OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  originalSocialInt,
  originalSocialActor,
  originalSocialArray,
  originalSocialReference,
} from '../../dialogue/OriginalSocialCatalog'
import { originalSocialIntCell } from '../../dialogue/OriginalSocialCatalog'
import { readOriginalSocialCampaignPrimaryStats } from '../OriginalConversationState'
import { createHash as expertiseSourceHash } from 'node:crypto'
import { originalEncumbranceLevel as effectEncumbranceLevel } from '../../../shared/character/OriginalEncumbrance'
import {
  createOriginalNpcImpactMemory,
  readOriginalNpcImpactMemory,
  readOriginalNpcImpactMemoryActor,
  writeOriginalNpcLastAttacker,
  appendOriginalNpcHostility,
  type OriginalNpcImpactMemory,
} from '../OriginalNpcImpactMemory'
import {
  retireOriginalCombatProjectile,
  type OriginalProjectileRetirementHost,
} from '../../combat/OriginalProjectileLifecycle'
import {
  admitOriginalAttackRange,
  beginOriginalAttackAnimation,
  updateOriginalAttackAnimation,
  notifyOriginalAttackEquipment,
  initializeOriginalCombatContext,
  type OriginalAttackBeginHost,
  type OriginalAttackUpdateHost,
  type OriginalCombatContextHost,
} from '../../combat/OriginalAttackAnimation'
import { originalAttackMoveFrameInterval } from '../../combat/OriginalAttackMoveTiming'
import { originalAttackNextTileInterrupt, type OriginalAttackNextTileHost } from '../../combat/OriginalAttackNextTile'
import { originalEffectiveCritterSpeed } from '../../../shared/character/OriginalCritterSpeed'
import {
  originalSourceNpcDexterity,
  originalSourceBackstabLevel,
  originalSourceCombatSkillFacts,
  originalNpcCombatSkillChance,
  readOriginalCombatSkillId,
} from '../../combat/OriginalSourceCombatSkill'
import {
  performOriginalCombatSkill,
  performOriginalDodge,
  type OriginalCombatSkillHost,
  type OriginalCombatSkillContext,
} from '../../combat/OriginalCombatSkill'
import { processOriginalMeleeAttack } from '../../combat/OriginalMeleeAttack'
import { selectOriginalActorAnimation } from '../../combat/OriginalActorAnimationSelection'
import { originalCritterArmorClass, originalNpcArmorClassStat } from '../../combat/OriginalArmorClass'
import {
  refreshOriginalPointObjectColor,
  refreshOriginalPortalObjectColor,
  originalObjectBrightness24,
} from '../OriginalObjectColor'
import { notifyOriginalTheftWitnesses } from '../../combat/OriginalTheftNotification'
import {
  readOriginalCombatGroup,
  readOriginalLeaderGroupStrength,
  readOriginalRecursiveFollowers,
} from '../OriginalPartyGroup'
import {
  captureAuthorityStaticReferenceRouteScope,
  assertAuthorityStaticReferenceRouteScope,
  queryAuthorityStaticReferenceRouteScopeRectangleRows,
  disposeAuthorityStaticReferenceRouteScope,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthorityResourceSourceEffectCount,
  readAuthorityResourceSourceSpecialFold,
  readAuthorityResourceSourceAptitudeTerms,
  readAuthorityResourceSourceNpcStrength,
  readAuthorityResourceSourceNpcPerception,
} from '../AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../../combat/OriginalSourceAptitude'
import { lookupOriginalActorSound } from '../OriginalActorSound'
import { releaseOriginalAttackFromFrame } from '../../combat/OriginalAttackRelease'
import { resolveOriginalAttack, type OriginalAttackResolutionHost } from '../../combat/OriginalAttackResolution'
import { originalAttackReleaseSound } from '../../combat/OriginalAttackItem'
import { consumeOriginalAmmo } from '../../trade/OriginalAmmunition'
import { qualifiesOriginalBackstab } from '../../combat/OriginalAttackBackstab'
import { notifyOriginalNpcWitnessAlarm } from '../../combat/OriginalNpcWitnessAlarm'
import { originalNpcProtection } from '../../combat/OriginalNpcRelations'
import { bindOriginalSocialNpcWitnessWorld, stageOriginalSocialNpcWitnessFlags } from '../OriginalConversationState'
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
import type { OriginalCombatContext } from '../../combat/OriginalCombatContext'
import { captureAuthorityItemSpatialState } from '../AuthorityItemSpatialOperations'
import {
  withAuthorityOriginalSourceAttackInputs,
  withAuthorityOriginalSourceAttackActiveInputs,
  assertAuthorityOriginalSourceAttackInputsClosed,
  type AuthorityOriginalSourceAttackWornSlot,
  type AuthorityOriginalSourceAttackReadScope,
} from '../AuthorityOriginalSourceAttackInputs'
import { originalWeaponRange } from '../../combat/OriginalWeaponRange'
import { originalAttackWeaponSkill } from '../../combat/OriginalAttackItem'
import { processOriginalProjectileStep, type OriginalRangedAttackHost } from '../../combat/OriginalRangedAttack'
import {
  reserveAuthorityProjectilePresentation,
  stageAuthorityProjectileArt,
  type AuthorityPendingProjectilePresentation,
} from '../AuthorityObjectLights'
import {
  readOriginalRouteTerrainExterior,
  readOriginalRouteTerrainAptitudeAdjustment,
} from '../OriginalItemBirthTerrain'
import {
  createOriginalFidgetGoalRun,
  stepOriginalFidgetGoalRun,
  interruptOriginalFidgetGoalRun,
  ORIGINAL_FIDGET_GOAL_TABLE,
  type OriginalFidgetGoalState,
  type OriginalFidgetGoalContext,
  type OriginalFidgetGoalHost,
} from '../OriginalFidgetGoalRun'
import {
  ORIGINAL_PROJECTILE_SERVER_NUMERICS,
  originalProjectileTrajectoryDirection,
} from '../../combat/OriginalProjectileTrajectory'
import { originalWeaponDamageRange, type OriginalWeaponDamageHost } from '../../combat/OriginalWeaponDamage'
import { originalItemAdjustedMagicValue } from '../../combat/OriginalArmorClass'
import { originalImpactSound } from '../../combat/OriginalImpactSound'
import { originalHitEffects } from '../../combat/OriginalHitEffects'
import { originalDamageEffects, type OriginalDamageAnimFxRequest } from '../../combat/OriginalDamageEffects'
import { startOriginalAttackWeaponEyeCandy } from '../../combat/OriginalAttackWeaponEffects'
import { originalActorSceneryArtRotation } from '../OriginalActorScenery'
import { readOriginalWeaponEyeCandyEntry } from '../OriginalWeaponEyeCandyContent'
import { applyAuthoritySourcePcProjectileDamage } from '../AuthoritySourcePcScriptDamage'
import type AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import {
  beginOriginalFidgetAnimation,
  updateOriginalFidgetAnimation,
  continueOriginalFidgetAnimation,
  type OriginalFidgetBeginHost,
  type OriginalFidgetUpdateHost,
} from '../../combat/OriginalFidgetAnimation'
import {
  originalAttackNextCritterFrame,
  originalAttackCleanupMovement,
  originalAttackContinueMovement,
} from '../../combat/OriginalAttackMoveUpdate'
import {
  originalCurrentAidArmor,
  originalCurrentAidAnimation,
  originalCurrentAidAnimationChange,
  originalCurrentAidSize,
  withOriginalCritterAidRotation,
} from '../../../shared/entity/OriginalCurrentAid'
import { originalAttackFaceTarget } from '../../combat/OriginalAttackFaceTarget'
import { originalAttackCleanup, originalAttackStandingWord } from '../../combat/OriginalAttackCleanup'
import { originalVaultInteractionAllowed } from '../../combat/OriginalVault'
import { readOriginalNpcAttackLifecycle } from '../OriginalNpcAttackLifecycle'
import { continueOriginalActorAfterInterrupt } from '../../combat/OriginalActorPostInterrupt'
import {
  interruptAuthorityOriginalActorCriticalTurn,
  acceptsAuthorityOriginalActorCriticalTurnRead,
  stageAuthorityOriginalActorScriptRotation,
  stageAuthorityOriginalActorKnockdown,
  acceptsAuthorityOriginalActorKnockdownRead,
  readAuthorityOriginalActorOwnedTurn,
  interruptAuthorityOriginalActorDeathTurn,
  acceptsAuthorityOriginalActorDeathTurnRead,
  stageAuthorityOriginalActorDeath,
  acceptsAuthorityOriginalActorDeathRead,
  stageAuthorityOriginalActorCombatExit,
  acceptsAuthorityOriginalActorCombatExitRead,
  stageAuthorityOriginalActorAttackOffset,
  readAuthorityOriginalActorPoseOperations,
  acceptsAuthorityOriginalActorAttackOffsetRead,
} from '../AuthorityOriginalActorAnimation'
import {
  bindOriginalSourceActorWordWorld,
  createOriginalSourceCombatState,
  type OriginalSourceCombatState,
  type OriginalSourceCombatWrite,
  type OriginalSourceActorWords,
} from '../OriginalSourceActorWords'
import {
  readOriginalSourcePcCombatCheckpoint,
  assertOriginalSourcePcCombatScheduler,
  assertOriginalSourcePcCombatTrigger,
  type OriginalSourcePcCombatCheckpoint,
  type OriginalSourcePcFidgetCheckpoint,
} from '../OriginalSourcePcCombatCheckpoint'
import { readAuthorityOriginalSourcePcStationaryAid } from '../AuthorityOriginalCurrentAid'
import type { AuthorityOriginalNpcPlanningReservation } from '../AuthorityOriginalNpcPlanningImage'
import { originalMoveNearObjectPath, originalMoveTarget } from '../../combat/OriginalMoveNearPath'
import {
  originalAttackAtTargetLocation,
  originalAttackNearTarget,
  originalAttackApproachSound,
  originalAttackUsesRangedWeapon,
} from '../../combat/OriginalAttackApproach'
import { originalAttackPlanApproach } from '../../combat/OriginalAttackPath'
import { initializeOriginalAttackPath } from '../../combat/OriginalAttackPathInitialization'
import { originalAttackProbePath, originalAttackLocationPath } from '../../combat/OriginalAttackProbePath'
import { originalActorCollisionFlags } from '../OriginalActorCollision'
import type { OriginalGreedyPathRequest } from '../OriginalGreedyPath'
import type { AuthorityServerAttackPlanningServices, AuthorityServerAttackPlanningOwners } from '../AuthorityServer'
import type { AuthorityOriginalAttackPlanningCapture } from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalAttackNativeFramePresentationClaim,
  readAuthorityOriginalAttackNativeCrossingClaim,
} from '../AuthorityOriginalAttackNative'
import { readAuthorityOriginalNativeReleaseNotification } from '../AuthorityOriginalAttackNative'
import {
  readAuthorityOriginalNativeMeleeOperation,
  resolveAuthorityOriginalNativeMeleeCritical,
  readAuthorityOriginalNativeMeleeField,
} from '../AuthorityOriginalAttackNative'
import { applyAuthorityNativeSelfMeleeDamage } from '../AuthorityNativeRunningFatigue'
import { readAuthorityResourceOriginalPcDamageState } from '../AuthorityResources'
import {
  applyAuthoritySourcePcRunningFatigue,
  readAuthoritySourcePcFatigueClaim,
  readAuthoritySourcePcRecoveryWakeClaim,
  readAuthoritySourcePcHealingClaim,
  assertAuthoritySourcePcScriptDamageCoordinator,
  type AuthorityPcFatigueOperation,
} from '../AuthoritySourcePcScriptDamage'
import {
  applyAuthoritySourcePcMeleeDamage,
  applyAuthoritySourcePcNpcMeleeDamage,
  applyAuthoritySourcePcSelfMeleeDamage,
} from '../AuthoritySourcePcScriptDamage'
import { readAuthorityOriginalPcArmorClass } from '../AuthorityOriginalPcArmorClass'
import { readAuthorityResourceSourceNpcDamageBonus } from '../AuthorityResources'
import { readInventoryOwnershipSourcePcDamageWearFingerprint } from '../InventoryOwnership'
import { originalUnarmedMaterialInjury, originalWeaponMaterialInjury } from '../../combat/OriginalWeaponDamage'
import {
  invokeAuthorityNativeMeleeEvent,
  invokeAuthorityNativeMeleeTakingDamage,
  invokeAuthorityNativeSelfMeleeCombat,
} from '../AuthorityScripts'
import { readOriginalNpcBodyPose } from '../../../shared/render/OriginalNpcBodyPose'
import { readOriginalNpcLifecycle, type OriginalNpcLifecycle } from '../../../shared/render/OriginalNpcLifecycle'
import {
  readOriginalNpcDeathCheckpoint,
  validateOriginalNpcDeathQueues,
  type OriginalNpcDeathCheckpoint,
} from '../OriginalNpcDeathCheckpoint'
import { readOriginalActorAnimationCheckpointWords } from '../OriginalActorAnimationPose'
import { readAuthorityResourcePreparedNpcDeath, assertAuthorityResourceNpcDeathCheckpoint } from '../AuthorityResources'
import {
  readBoundOriginalSourceAttackMotionClip,
  type OriginalSourceAttackMotionContent,
} from '../OriginalSourceAttackMotionContent'
import { readOriginalSourcePose } from '../../../shared/render/OriginalSourcePose'
import type { AuthorityServer } from '../AuthorityServer'
import AuthorityObjectLights, { type AuthorityObjectLightPrefixCursor } from '../AuthorityObjectLights'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from '../AuthoritySourceGroundOrder'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import {
  preparePartyPlacement,
  readAuthorityPartyPlacementPhysical,
  type PreparedPartyPlacement,
} from '../AuthorityPartyPlacement'
import { copyAuthoritySpatialMove } from '../AuthoritySpatialOperations'
import type { AuthorityOriginalSourceAttackPoseProjection } from '../AuthorityOriginalSourceAttackInputs'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import { readAuthorityRuntimeReferenceCandidateSelectedMember } from '../AuthorityRuntimeReferences'
import {
  bindAuthorityOriginalCurrentAidAttackNative,
  assertAuthorityOriginalCurrentAidMetadata,
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalAttackPayload, {
  requestAuthorityOriginalAttackPayload,
  stepAuthorityOriginalAttackPayload,
  cancelAuthorityOriginalAttackPayload,
  prepareAuthorityOriginalAttackPayloadFinalizedWorld,
  readAuthorityOriginalAttackPayloadSlot,
  readAuthorityOriginalAttackPayloadStatus,
  snapshotAuthorityOriginalAttackPayload,
  prepareAuthorityOriginalAttackPayloadRestore,
  prepareAuthorityOriginalAttackRegistration,
  planAuthorityOriginalAttackPayloadRetreat,
  requestAuthorityOriginalMovePayload,
  requestAuthorityOriginalRunToPayload,
  prepareAuthorityOriginalAttackProjectileRegistrationPins,
  notifyAuthorityOriginalAttackInventory,
  readAuthorityOriginalFidgetRegistration,
  readAuthorityOriginalProjectileRegistration,
  readAuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackMutationCallback,
  type AuthorityOriginalAttackCallback,
  assertAuthorityOriginalAttackPayloadCanDispose,
  disposeAuthorityOriginalAttackPayload,
  type AuthorityOriginalAttackSchedulerWork,
  type AuthorityOriginalAttackCommonGoal,
} from '../AuthorityOriginalAttackPayload'
import {
  applyAuthorityNativeRunningFatigue,
  type default as AuthorityNativeRunningFatigue,
} from '../AuthorityNativeRunningFatigue'
import AuthorityOriginalAttackNative, {
  bindAuthorityOriginalAttackRequestPlanningGroundRewind,
  readAuthorityOriginalAttackNativePlanningOrigin,
  readAuthorityOriginalAttackNativeRunningFatigueClaim,
  bindAuthorityOriginalAttackNativeProjectileGroundRewind,
  readAuthorityOriginalAttackNativeFinalizedRelease,
  readAuthorityOriginalAttackNativePlanningWorldServices,
  readAuthorityOriginalAttackNativePlanningWorldImage,
  readAuthorityOriginalAttackNativeActivePlanning,
  readAuthorityOriginalAttackNativeBindings,
  readAuthorityOriginalAttackNativeActorState,
  prepareAuthorityOriginalAttackNativeFinalizedWorld,
  prepareAuthorityOriginalAttackNativeRestore,
  peekAuthorityOriginalAttackNativeActorState,
  readAuthorityOriginalAttackNativeRestorePhysicalPose,
  readAuthorityOriginalAttackNativeCurrentMutation,
  type AuthorityOriginalAttackNativeMutation,
  assertAuthorityOriginalAttackNativeCanDispose,
  disposeAuthorityOriginalAttackNative,
} from '../AuthorityOriginalAttackNative'

import {
  createOriginalPickupCounter,
  readOriginalPickupCounter,
  disposeOriginalPickupCounter,
} from '../OriginalPickupCounter'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import AuthorityOriginalNpcAgenda, { bindAuthorityOriginalNpcAgendaRestore } from '../AuthorityOriginalNpcAgenda'
import { bindOriginalSocialNpcAgendaRestore } from '../OriginalConversationState'
import {
  bindAuthorityOriginalNpcEquipmentOwnershipRestore,
  type AuthorityOriginalNpcEquipmentOwnershipRestore,
} from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcScriptMovementRoot } from '../AuthorityOriginalNpcScriptMovement'
import {
  bindOriginalSocialNpcEquipmentRestore,
  type OriginalSocialNpcEquipmentRestore,
} from '../OriginalConversationState'
import type { Transaction } from '../AuthorityTypes'
import AuthorityOriginalActorAnimation, {
  type OriginalActorAnimationSnapshot,
  type PreparedAuthorityOriginalActorAnimation,
  readAuthorityOriginalActorAnimationHeader8Zero,
  requestAuthorityOriginalActorAnimationTurn,
  cancelAuthorityOriginalActorAnimations,
  bindAuthorityOriginalActorAnimationSharedScheduler,
  stepAuthorityOriginalActorAnimationSharedEvent,
  snapshotAuthorityOriginalActorAnimationShared,
  readAuthorityOriginalActorPresentationOperations,
  type AuthorityOriginalActorSourcePresentation,
  prepareAuthorityOriginalActorAnimationSharedRestore,
  prepareAuthorityOriginalActorAnimationSharedRegistration,
  readAuthorityOriginalActorAnimationPriority,
  readAuthorityOriginalActorAnimationAttackConflict,
  readAuthorityOriginalActorAnimationHeader12Zero,
  interruptAuthorityOriginalActorAnimation,
  stageAuthorityOriginalActorAttackFacing,
  stageAuthorityOriginalActorAttackSelection,
  acceptsAuthorityOriginalActorAttackSelectionRead,
  stageAuthorityOriginalActorAttackBody,
  acceptsAuthorityOriginalActorAttackBodyRead,
} from '../AuthorityOriginalActorAnimation'
import {
  bindAuthorityOriginalCurrentAidActorAnimation,
  bindAuthorityOriginalNpcMotionAid as bindNpcAid,
  peekAuthorityOriginalCommittedPcGroundAid,
  prepareAuthorityOriginalPcAidWorld as preparePcAid,
  snapshotAuthorityOriginalPcAid as snapshotPcAid,
} from '../AuthorityOriginalCurrentAid'
import {
  bindAuthorityOriginalEditorActorAnimation,
  readAuthorityOriginalEditorSpeechFacing,
  bindAuthorityOriginalEditorNpcMotion as bindNpcEditor,
  bindAuthorityOriginalEditorPcMotion as bindEditorMotion,
  readAuthorityOriginalNpcRouteEditorSpellFlags as projectileEditorSpellFlags,
  readAuthorityOriginalNpcRouteEditorPortalState as projectileEditorPortalState,
  readAuthorityEditorSourcePointLightInputs,
  readAuthorityEditorDefenderPointLightInputs,
  assertAuthorityOriginalEditorBindings as assertEditor,
  traceAuthorityOriginalSourceAttackRay,
  traceAuthorityOriginalDefenderAttackRay,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  assertAuthorityOriginalNpcMotionInputsCanDispose,
  readAuthorityOriginalNpcTurnInputs,
  readAuthorityOriginalNpcTurnRegistrationInputs,
  readAuthorityOriginalNpcTurnItemFlagsInputs,
} from '../AuthorityOriginalNpcMotionInputs'
import {
  assertOriginalNpcMotionContentBindings,
  assertOriginalNpcMotionContentSource,
  assertOriginalNpcMotionRotationWord,
  type OriginalNpcMotionContent,
} from '../OriginalNpcMotionContent'
import {
  assertAuthoritySourceActorNoActiveEffects,
  assertAuthoritySourceActorPoseEffects,
  assertAuthoritySourceActorRestorePresentationEffects,
  assertAuthoritySourceActorPresentationEffects,
} from '../AuthorityEyeCandyPool'
import {
  assertOriginalNativeNpcArtActor,
  assertOriginalActorRotationWord,
  type OriginalNativeNpcArtContent,
} from '../OriginalActorArtContent'
import {
  isOriginalNpcCombatArtContent,
  readOriginalNpcCombatArtClip,
  readOriginalNpcHitArtClip,
  validateOriginalNpcCombatArt,
  type OriginalNpcCombatArtContent,
} from '../OriginalNpcCombatArtContent'
import type { OriginalNpcEquipmentContent } from '../OriginalNpcEquipmentContent'
import { captureAuthorityAiActivity, readAuthorityAiActivity } from '../AuthorityAi'
import {
  requestOriginalQueuedTurn,
  type OriginalQueuedTurnRequestResult,
  type OriginalRunNativePoint,
} from '../OriginalQueuedRun'
import { requestOriginalTurn } from '../OriginalTurnRequest'
import {
  type OriginalActorGoalHandle,
  readOriginalActorGoalPriority,
  findOriginalActorGoalSlot,
  findOriginalActorCompatibleGoal,
  findOriginalActorHeader8ZeroGoal,
  interruptOriginalActorGoalSlots,
  interruptOriginalActorGoalsOfType,
  decideOriginalActorGoalInterrupt,
  type OriginalActorGoalHeader,
  type OriginalActorGoalSlot,
} from '../OriginalActorGoalSlots'
import { findOriginalActorDuplicateGoal, findOriginalActorHeader12ZeroGoal } from '../OriginalActorGoalRequestQueries'
import type Entity from '../../../shared/entity/Entity'
import type { OwnershipTerrainFlags } from '../InventoryOwnership'
import InventoryOwnership, {
  readInventoryNativePlanningHeld,
  readInventoryNativePlanningItemParent,
} from '../InventoryOwnership'
import { performOriginalItemUse } from '../OriginalItemUseCallback'
import { performOriginalLockpickSkill } from '../OriginalLockpickSkill'
import AuthoritySourceObjectLocks, { readSourceObjectLockFlags } from '../AuthoritySourceObjectLocks'
import { originalObjectLockedFlags } from '../OriginalObjectLocks'
import { readOriginalObjectLockSource, prepareOriginalObjectLockSourceReview } from '../OriginalObjectLockContent'
import { readAuthorityEditorPcItemPointLightInputs } from '../AuthorityEditorSpellAdmissionWorld'
import type {
  PreparedScriptParticipant,
  ScriptTransactionDraft,
  ScriptCorpseDecayEvent,
  ScriptCombatFocusEvent,
} from '../../../shared/scripting/ScriptApi'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  captureManagerPlanningAllocationFromLease,
  type EntitySpatialAllocationStamp,
  readManagerNativeRegistration,
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
} from '../../../shared/entity/Manager'
import {
  withAuthorityRawPlanningExecutionIdentities,
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningMap,
  recordAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningField,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { readOwnedRegistryProperty, registryMapGet } from '../../../shared/entity/OwnedRegistryGeneration'
import AuthorityOriginalNpcPlanningBudget, {
  type AuthorityNpcPlanningBudgetWork,
  type PreparedAuthorityNpcPlanningBudget,
  type PreparedAuthorityNpcPlanningBudgetRestore,
} from '../AuthorityOriginalNpcPlanningBudget'
import ScriptEngine, {
  assertScriptFinalizingDraft,
  assertScriptHostEventDispatch,
  assertScriptHostEventDiscard,
  readScriptFinalizingCorpseDecayEvents,
  readScriptFinalizingCombatFocusEvents,
  readScriptFinalizingObjectOff,
  readScriptFinalizingGameClock,
} from '../../../shared/scripting/ScriptEngine'
import OriginalAnimationScheduler, {
  beginOriginalAnimationScheduler,
  readOriginalAnimationSchedulerClock,
  readOriginalAnimationSchedulerCells,
  readOriginalAnimationSchedulerView,
  snapshotOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerRestore,
  disposeOriginalAnimationScheduler,
  checkpointOriginalAnimationScheduler,
  prepareOriginalAnimationSchedulerCheckpointRestore,
  type OriginalAnimationSchedulerPlan,
  type OriginalAnimationSchedulerView,
  type OriginalAnimationSchedulerCheckpoint,
  type OriginalAnimationCellKey,
  type OriginalAnimationCellView,
  type OriginalAnimationSavedCell,
  type OriginalAnimationLane,
  type OriginalAnimationPhysicalScratch,
  type PreparedOriginalAnimationScheduler,
} from '../OriginalAnimationScheduler'
import type { OriginalNotificationReference, OriginalNotificationWrites } from '../OriginalNotificationReferences'
import {
  patchOriginalMovementGoalRequest,
  patchOriginalDeathGoalAnimation,
  patchOriginalStunGoalCycles,
  initializeOriginalActorGoalData,
  initializeOriginalPortalGoalFromFrame,
  readOriginalInitializedActorGoalData,
  patchOriginalAttackGoalTarget,
  patchOriginalAttackGoalSound,
  createOriginalAttackRequestFrame,
  type OriginalInitializedActorGoalData,
} from '../OriginalActorGoalData'
import {
  requestOriginalNativeMove,
  prepareOriginalNativeRunTo,
  completeOriginalNativeRunTo,
  type OriginalNativeMoveLocation,
} from '../OriginalNativeMoveRequest'
import DoorInteractions, { type OriginalPortalSourceMetadata } from '../DoorInteractions'
import { readOriginalPortalArtInfo, type OriginalPortalArtContent } from '../OriginalPortalArtContent'
import {
  beginOriginalPortalOpening,
  updateOriginalPortalOpening,
  cleanupOriginalPortalOpening,
  beginOriginalPortalClosing,
  updateOriginalPortalClosing,
  cleanupOriginalPortalClosing,
  shouldOriginalPortalAutoClose,
  canOriginalPortalAutoClose,
  toggleOriginalPortalFrames,
  type OriginalPortalAnimationHost,
} from '../OriginalPortalAnimation'
import {
  createOriginalAttackGoalRun,
  readOriginalAttackGoalState,
  readOriginalAttackGoalTable,
  stepOriginalAttackGoalRun,
  interruptOriginalAttackGoalRun,
  readOriginalAttackReleaseScope,
  type OriginalAttackGoalFrame,
  type OriginalAttackGoalState,
  type OriginalAttackGoalHost,
  type OriginalAttackGoalContext,
  type OriginalAttackGoalId,
} from '../OriginalAttackGoalRun'
import { types } from 'node:util'
import { requestOriginalItemUse } from '../OriginalItemUseRequest'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import AuthorityOriginalPcMotion, {
  snapshotAuthorityOriginalNativePcMotion,
  prepareAuthorityOriginalNativePcMotionRestore,
  readOriginalPcMotionIdleCheckpoint,
  type OriginalPcMotionIdleCheckpoint,
  type PreparedAuthorityOriginalPcMotion,
  type AuthorityOriginalPcMotionOptions,
  assertAuthoritySourceDialoguePcPose,
  assertAuthorityOriginalPcInventoryPose,
  assertAuthorityOriginalPcActionConstructorPose,
  assertAuthorityOriginalPcCombatStandPose,
  hasAuthorityOriginalPcMotionDraft,
  hasAuthorityOriginalPcStationaryCleanupDraft,
  hasAuthorityOriginalPcStationaryTurnDraft,
  prepareAuthorityOriginalPcMotionWorld as prepareMotion,
  disposeAuthorityOriginalPcMotion as disposeMotion,
  prepareAuthorityOriginalPcMotionRegistration as prepareMotionRegistration,
  prepareAuthorityOriginalPcMotionRestore as prepareMotionRestore,
  snapshotAuthorityOriginalPcMotion as snapshotMotion,
  stageAuthorityOriginalPcActionMoveBegin,
  stageAuthorityOriginalPcActionMoveUpdate,
} from '../AuthorityOriginalPcMotion'
import AuthorityEditorSpellAdmissionWorld from '../AuthorityEditorSpellAdmissionWorld'
import type { StagedEntityRegistration } from '../../../shared/entity/Manager'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import { prepareAuthorityWorldCommit } from '../AuthorityWorldCommit'
import AuthorityResources from '../AuthorityResources'
import {
  readAuthorityResourceSourcePcConstitution,
  readAuthorityResourceActor,
  readAuthorityResourcePc64ResistanceSource,
  readAuthorityResourceCollisionHitPoints,
  readAuthorityResourceSourceNpcArmorClass,
  readAuthorityResourceSourceNpcLevel,
  readAuthorityResourceSourceNpcResistanceSource,
  readAuthorityResourceSourceNpcConstitution,
  readAuthorityResourceSourceCombatSkillTerms,
  type PreparedAuthorityResources,
} from '../AuthorityResources'
import type { AuthorityEntity, AuthorityMap, Position, ItemEntity, ActorEntity } from '../AuthorityTypes'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityPendingProjectileReference,
  assertAuthorityPendingProjectileReferenceOwner,
  captureAuthorityPendingProjectileGoalNotification,
  type AuthorityPendingProjectileReference,
  assertAuthorityRuntimeReferenceRegistrationUniverse,
  readAuthorityRuntimeReferenceCandidateMember,
  readAuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  performAuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
} from '../AuthorityRuntimeReferences'
import type { AuthorityReferenceUniverse } from '../AuthorityReferenceUniverse'
import {
  prepareAuthorityRuntimeReferenceCapturedUniverse,
  withAuthorityRuntimeReferenceCapturedUniverse,
  assertAuthorityRuntimeReferenceCapturedUniverseJoined,
  assertAuthorityRuntimeReferenceCapturedUniverseBeforeRevision,
  prepareAuthorityRuntimeReferenceCapturesCommit,
  assertAuthorityRuntimeReferenceCapturesCommitJoined,
  type PreparedRuntimeReferences,
  type PreparedRuntimeReferenceCaptures,
  type AuthorityRuntimeCaptureBatch,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
} from '../AuthorityRuntimeReferences'
import AuthorityOriginalCurrentAid, {
  readAuthorityOriginalRegisteredPcWord,
  stageAuthorityOriginalPcDeathHandoff,
  stageAuthorityOriginalPcDeath,
  readAuthorityOriginalPcDeathAidWork,
  stageAuthorityOriginalPcStun,
  readAuthorityOriginalPcStunAidWork,
  peekAuthorityOriginalNativePcAid,
  stageAuthorityOriginalPcFidgetCleanup,
  stageAuthorityOriginalPcFidgetAdvance,
  stageAuthorityOriginalPcFidgetReset,
  readAuthorityOriginalPcFidgetAidWork,
  stageAuthorityOriginalSourcePcCombatAid,
  readAuthorityOriginalSourcePcCombatAidWork,
  readAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAidPresentation,
  readOriginalPcCurrentAidSnapshot,
  peekAuthorityOriginalCurrentAid,
  type OriginalPcCurrentAidSnapshot,
} from '../AuthorityOriginalCurrentAid'
import AuthorityOriginalSpellHealModifiers, {
  readAuthorityOriginalSpellHealModifiers,
  readAuthorityOriginalSourcePcDodge,
  readAuthorityOriginalSourcePcMelee,
  readAuthorityOriginalSourcePcLockpick,
  performAuthorityOriginalSourcePcFate,
  readAuthorityOriginalSourcePcFateState,
  readAuthorityOriginalSourcePcFateCheckpoint,
  assertAuthorityOriginalSourcePcFateCheckpointable,
  type AuthorityOriginalSpellHealModifiersOptions,
} from '../AuthorityOriginalSpellHealModifiers'
import { requestOriginalDeathAnimation, processOriginalCritterDeath } from '../../combat/OriginalCritterDeath'
import { applyOriginalCorpseFlags, ORIGINAL_HEADLESS_CORPSE_VIEWPORT } from '../../combat/OriginalCorpseFlags'
import AuthorityRenderState from '../AuthorityRenderState'
import type Flags from '../../../shared/Flags'
import { bindAuthorityOriginalPcDeathPlanningGroundRewind } from '../AuthorityOriginalAttackNative'
const corpseRenderFlags = AuthorityObjectLights.prototype.stageCorpseRenderFlags,
  corpseRenderRead = AuthorityRenderState.prototype.read,
  corpseAllocation = Manager.prototype.captureEntityAllocation
import {
  selectOriginalDeathArt,
  beginOriginalDeathAnimation,
  updateOriginalDeathAnimation,
  applyOriginalDeathEffects,
  finishOriginalDeathAnimation,
  cleanupOriginalDeathAnimation,
  type OriginalDeathAnimationHost,
} from '../../combat/OriginalDeathAnimation'
import {
  ORIGINAL_DEATH_RUN_TABLE,
  createOriginalDeathGoalRun,
  stepOriginalDeathGoalRun,
  type OriginalDeathGoalState,
  type OriginalDeathGoalContext,
  type OriginalDeathGoalHost,
} from '../OriginalDeathGoalRun'
import {
  captureOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainBlocked,
  type OriginalRouteTerrainCatalog,
} from '../OriginalItemBirthTerrain'
import type { OriginalFateChoice } from '../../combat/OriginalFate'
import AuthorityOriginalItemSpellBackend, {
  readAuthorityOriginalPrivateItemEligibility,
  readAuthorityOriginalPrivateItemEligibilities,
  readAuthorityOriginalRegisteredItemEligibility,
  readAuthorityOriginalRegisteredItemEligibilities,
  type AuthorityOriginalItemSpellBackendOptions,
} from '../AuthorityOriginalItemSpellBackend'
import type { AuthoritySpellAdmissionWorld } from '../AuthoritySpellAdmissionWorld'
import AuthorityEyeCandyPool, {
  assertAuthoritySourceSceneryEffectTargetsExcluded,
  assertAuthoritySourceActorEffectTargetsExcluded,
  snapshotAuthorityOriginalOverlayWords,
  prepareAuthorityOriginalOverlayWordRestore,
  type AuthorityEyeCandyPublicationContext,
} from '../AuthorityEyeCandyPool'
const damageOverlayBind = AuthorityEyeCandyPool.prototype.bindNativeDamage,
  damageOverlayFore = AuthorityEyeCandyPool.prototype.nativeDamageForeWords,
  damageOverlayWrite = AuthorityEyeCandyPool.prototype.nativeDamageWriteFore,
  damageOverlayMetadata = AuthorityEyeCandyPool.prototype.nativeDamageMetadata,
  damageOverlayRestore = AuthorityEyeCandyPool.prototype.assertNativeDamageRestore,
  corpseOverlayBits = AuthorityEyeCandyPool.prototype.nativeActorOverlayBits
import AuthorityOriginalSourceRestoreGeneration, {
  prepareAuthorityOriginalSourceRegistration,
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'
import AuthorityOriginalSpellCasting, {
  assertAuthoritySourceCastingActorGoalsExcluded,
  readAuthorityOriginalCastingSourceGoalSlot,
  notifyAuthorityOriginalCastingInventoryChanged,
  assertAuthorityOriginalCastingSourceBackend as pairCasting,
  assertAuthorityOriginalCastingSourceGoalPolicy as castingGoalPolicy,
  prepareAuthorityOriginalCastingRestore as prepareCasting,
  bindAuthorityOriginalCastingAnimationScheduler,
  stepAuthorityOriginalCastingAnimationSharedEvent,
} from '../AuthorityOriginalSpellCasting'
import type { PreparedAuthorityOriginalSpellRunRestore } from '../AuthorityOriginalSpellRuns'
import type { OriginalOverlayCurrentWordSnapshot } from '../OriginalOverlayCurrentWordSnapshot'
import type { OriginalOverlayPresentationState } from '../../../shared/render/OriginalOverlayPresentation'
import {
  readOriginalNpcMovementSnapshot,
  npcMovementRunImage,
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
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'


/** The common finalizer must retain this order: Queue, Route, then Motion.
 * Publish in reverse; the enlisted Queue guard owns the final rollback tail. */
export interface PreparedAuthorityOriginalNpcQueuedWorld {
  readonly queue: PreparedAuthorityOriginalNpcRunQueue | undefined
  readonly route: PreparedAuthorityOriginalNpcRouteRead | undefined
  readonly motion: PreparedAuthorityOriginalNpcMotion | undefined
}
export interface AuthorityOriginalNpcMovementRow {
  readonly actor: AuthorityEntity
  readonly motion: AuthorityOriginalNpcMotion
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly queue: AuthorityOriginalNpcRunQueue | null
  readonly route: AuthorityOriginalNpcRouteWorld | null
  readonly options: AuthorityOriginalNpcRunQueueOptions | null
}
export const npcCaptureWeakGet = WeakMap.prototype.get,
  npcCaptureWeakSet = WeakMap.prototype.set,
  npcCaptureWeakDelete = WeakMap.prototype.delete,
  npcCaptureSetHas = Set.prototype.has,
  npcCaptureSetAdd = Set.prototype.add,
  npcCaptureSetDelete = Set.prototype.delete,
  npcCaptureSetSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
  npcCaptureWeakDeref = WeakRef.prototype.deref,
  npcCaptureWeakRefCtor = WeakRef
export function npcCaptureLive<T extends object>(ref: WeakRef<T>): T | undefined {
  return animationApply(npcCaptureWeakDeref, ref, [])
}
export const npcCaptureErrorDefine = Object.defineProperty,
  npcCaptureErrorIterator: typeof Symbol.iterator = Symbol.iterator,
  npcCaptureErrorAggregate = AggregateError,
  npcCaptureFaultIs = Object.is
export function npcCaptureErrorAppend(errors: unknown[], value: unknown): void {
  npcCaptureErrorDefine(errors, errors.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
export function npcCaptureErrors(errors: readonly unknown[], message: string): AggregateError {
  const iterable = {
    __proto__: null,
    [npcCaptureErrorIterator]() {
      let index = 0
      return {
        __proto__: null,
        next() {
          return index < errors.length
            ? { __proto__: null, value: errors[index++], done: false as const }
            : { __proto__: null, value: undefined, done: true as const }
        },
      }
    },
  }
  return new npcCaptureErrorAggregate(iterable, message)
}
export interface NpcCaptureSupplierCell {
  review: AuthorityRuntimeReferenceCaptureSupplierReview | undefined
  failed: boolean
  fault: unknown
}
/** This exported-to-the-call closure retains only a revocable cell. It never
 * retains World/Work/Draft or a caught object after the surrounding call exits. */
export function npcCaptureRevocableSupplierReview(
  cell: NpcCaptureSupplierCell,
): AuthorityRuntimeReferenceCaptureSupplierReview {
  return <T>(supplier: () => T): T => {
    const review = cell.review
    check(review, 'NPC capture supplier scope expired')
    if (cell.failed) throw cell.fault
    try {
      return review(supplier)
    } catch (error) {
      if (!cell.failed) {
        cell.failed = true
        cell.fault = error
      }
      throw cell.fault
    }
  }
}
export interface NpcRegistrationCapturePin {
  readonly actor: WeakRef<AuthorityEntity>
  readonly allocation: EntityPlanningAllocationStamp
  readonly raw: AuthorityRawPlanningData
}
export interface NpcRegistrationCaptureWork {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly scope: WeakRef<AuthorityOriginalSpellWorldOptions>
  readonly manager: WeakRef<AuthorityOriginalNpcRunQueueOptions['manager']>
  readonly registry: WeakRef<AuthorityOriginalNpcRunQueueOptions['manager']['entities']>
  readonly references: WeakRef<AuthorityRuntimeReferences>
  readonly pins: NpcRegistrationCapturePin[]
  readonly raw: AuthorityRawPlanningData
  batch: AuthorityRuntimeCaptureBatch | undefined
  prepared: PreparedRuntimeReferenceCaptures | undefined
  joined: PreparedRuntimeReferences | undefined
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'closed'
  guardApplied: boolean
  guardPublished: boolean
  started: boolean
  extended: boolean
}
export interface NpcMotionOwner {
  readonly actor: AuthorityEntity
  readonly motion: AuthorityOriginalNpcMotion
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly run: NpcRun | null
}
/** The one actual joined Reference receipt is owned by participant through
 * the enlisted World tail. Do not separately enlist/apply/discard references. */
export interface PreparedAuthorityOriginalNpcCapturedUniverseWorld {
  readonly references: PreparedRuntimeReferences
  readonly participant: PreparedAuthoritySpatialMoves
}
export interface PreparedAuthorityOriginalNpcMovementWorld {
  readonly rows: readonly (PreparedAuthorityOriginalNpcQueuedWorld & {
    readonly actor: AuthorityEntity
    readonly queueOwner: AuthorityOriginalNpcRunQueue | null
    readonly routeOwner: AuthorityOriginalNpcRouteWorld | null
    readonly motionOwner: AuthorityOriginalNpcMotion
    readonly equipmentFlagsOnly: boolean
    readonly inventoryFlagsOnly: boolean
    readonly controlRequestOnly: boolean
    readonly pickupRequestOnly: boolean
    readonly pickupEffectOnly: boolean
  })[]
}
export interface NpcRun {
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly grant: object
  readonly policy: AuthorityOriginalNpcRunQueuePolicy
  readonly options: AuthorityOriginalNpcRunQueueOptions
  readonly capsule: AuthorityOriginalNpcRunMotionCapsule
  readonly provider: AuthorityOriginalNpcRunMotionIntrinsics
  readonly orderedSlot: Readonly<
    | { profile: 'fresh-source-lukan-complete-goal-writers-v1'; slot: 0 }
    | { profile: 'shared-source-complete-goal-writers-v2' }
  >
  /** Independent of native mode0. This fresh Source world has no writer that
   * enables the original turn-based action-accounting gate (005FC22C). */
  readonly accounting: Readonly<{ version: 1; profile: 'source-npc-inactive-action-accounting-v1'; active: false }>
  phase: 'initializing' | 'ready'
}
export const npcRunKeys = [
  'manager',
  'maps',
  'map',
  'player',
  'actor',
  'scripts',
  'resources',
  'references',
  'ground',
  'sources',
  'world',
  'inputs',
  'planner',
  'motion',
  'terrain',
  'portals',
  'doors',
  'ownership',
  'social',
  'catalog',
  'route',
] as const
export const npcRunPolicy: AuthorityOriginalNpcRunQueuePolicy = Object.freeze({
  version: 1,
  profile: 'selected-source-lukan-native-run-mode0-v1',
  mode: 0,
  executionFlags: 0,
  rawCleanupMode: 0,
  rawInterruptMode: 0,
  actionAccounting: 'source-npc-inactive-action-accounting-v1',
  defaultDelayMs: null,
  npcSearchCountLimit: 10,
  npcSearchElapsedLimit: 250,
})
export const npcCohortRunPolicy: AuthorityOriginalNpcRunQueuePolicy = Object.freeze({
  ...npcRunPolicy,
  profile: 'source-critter-native-run-mode0-v1',
})
export function npcRunOptions(input: AuthorityOriginalNpcRunQueueOptions): AuthorityOriginalNpcRunQueueOptions {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)) &&
      Reflect.ownKeys(input).length === npcRunKeys.length,
    'exact NPC run supplier tuple required',
  )
  const out: Record<string, unknown> = {}
  for (const key of npcRunKeys) {
    const field = Object.getOwnPropertyDescriptor(input, key)
    check(field && Object.hasOwn(field, 'value'), 'NPC run suppliers must be own DATA')
    out[key] = field.value
  }
  return Object.freeze(out) as unknown as AuthorityOriginalNpcRunQueueOptions
}

export type NativeRecipientCombatWord = Readonly<{
  operation: 'exit-bit' | 'unlock-target' | 'install-aid' | 'mode-flags'
  field: 'critterFlags' | 'critterFlags2' | 'currentAid'
  before: number
  after: number
}>
export type AuthorityOriginalSpellWorldOptions = Omit<
  AuthorityOriginalItemSpellBackendOptions,
  'currentAid' | 'modifiers' | 'overlayPool' | 'admission'
> &
  Pick<AuthorityOriginalSpellHealModifiersOptions, 'progression' | 'campaign' | 'content'> & {
    readonly admission: AuthoritySpellAdmissionWorld
    readonly references: AuthorityRuntimeReferences
    readonly epoch: () => number
    /** Optional game-module counterpart of4601D0, inside the SAME draft.
     * Headless worlds do not install the original game DLL callback table. */
    readonly objectDestroyed?: (
      id: string,
      state: ReturnType<typeof readAuthorityProjectileMotionPose>,
      draft: ScriptTransactionDraft,
    ) => void
    readonly reactionPcDestroyed?: (pcId: string, mode: 0, draft: ScriptTransactionDraft) => void
    /** Explicit runtime opt-in. Content-only/default loading remains unchanged. */
    readonly pcMotion?: Readonly<{ profile: 'selected-source-pc16086-private-walk-v1' }>
  }
/** Identity tuple for the internal native NPC route adapter. Numeric actor IDs
 * and a matching map name do not establish a shared source world. */
export type AuthorityOriginalNpcRouteBindings = Pick<
  AuthorityOriginalSpellWorldOptions,
  'manager' | 'maps' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'ownership' | 'social' | 'catalog'
> & {
  readonly actor: AuthorityEntity
  readonly motion: AuthorityOriginalNpcMotion
  readonly inputs: AuthorityOriginalNpcMotionInputs
}
export interface PreparedAuthorityOriginalSpellWorldPcMotion {
  /** Only the defining PC owner can identify its stationary53 work. */
  readonly stationaryTurn: boolean
  readonly stationaryCleanup: boolean
  /** BEFORE the one common References/Ground/Light candidate. */
  readonly motion: PreparedAuthorityOriginalPcMotion | undefined
  /** AFTER that same Light candidate; no second light snapshot. */
  readonly currentAid: PreparedAuthoritySpatialMoves | undefined
}
/** Identity only; a caller tuple cannot grant a Source/query or slot writer. */
export type AuthorityOriginalInventorySpeedBindings = Pick<
  AuthorityOriginalSpellWorldOptions,
  'manager' | 'ownership' | 'references'
> & { readonly engine: ScriptEngine }
export interface AuthorityOriginalInventoryNoGoalReading {
  readonly nativeReturn: 0
  readonly capacity: 216
  readonly allocated: number
}
export interface AuthorityOriginalInventorySpeedReading {
  readonly nativeReturn: 0 | 1
  readonly capacity: 216
  readonly allocated: number
}
export interface AuthorityOriginalPcExpertiseSource {
  readonly identity: string
  readonly degrees: readonly number[]
  validate(): void
}
export let inventorySpeedGrantRead:
  | typeof import('../AuthorityOriginalInventorySpeed').assertAuthorityOriginalInventorySpeedGrant
  | undefined
export function inventorySpeedGrant(
  grant: AuthorityOriginalInventorySpeedGrant,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  staging: boolean,
): void {
  const read = (inventorySpeedGrantRead ??= (
    require('../AuthorityOriginalInventorySpeed') as typeof import('../AuthorityOriginalInventorySpeed')
  ).assertAuthorityOriginalInventorySpeedGrant)
  animationApply(read, undefined, [grant, world, actor, draft, staging])
}
export type StandalonePcCheckpoint = {
  readonly turns: readonly OriginalSourcePcTurnCheckpoint[]
  readonly motion: OriginalPcMotionIdleCheckpoint
  readonly stance: OriginalSourcePcCombatCheckpoint
} & (
  | { readonly version: 3 }
  | {
      readonly version: 4
      readonly death: OriginalPcDeathCheckpoint
      readonly blood: readonly OriginalBloodGoalCheckpoint[]
      readonly bloodBodies: OriginalBloodBodiesCheckpoint | null
    }
)
export type OriginalPcMotionWorldCheckpoint =
  | StandalonePcCheckpoint
  | {
      readonly version: 1 | 2
      readonly turns?: readonly OriginalSourcePcTurnCheckpoint[]
      readonly motion: OriginalPcMotionIdleCheckpoint
      readonly currentAid: OriginalPcCurrentAidSnapshot
    }
export interface AuthorityOriginalSpellWorldRestoreContext {
  readonly npcExperienceSnapshot?: unknown
  readonly pcCorpse?: { readonly owner: AuthorityOriginalPcCorpse; readonly restore: PreparedAuthoritySpatialMoves }
  readonly standaloneBloodRestore?: AuthorityBloodBirthRestore
  readonly npcCorpse?: { readonly owner: AuthorityOriginalNpcCorpse; readonly restore: PreparedAuthoritySpatialMoves }
  readonly npcDestruction?: {
    readonly owner: AuthorityOriginalNpcDestruction
    readonly restore: PreparedAuthoritySpatialMoves
  }
  readonly resources: PreparedAuthorityResources
  readonly references: PreparedRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration?: StagedEntityRegistration
  readonly restoredEpoch: number
  readonly casting: AuthorityOriginalSpellCasting
  readonly castingSnapshot: unknown
  /** Required only by the runtime PC profile; location comes from the strict outer actor image. */
  readonly pcMotionSnapshot?: unknown
  readonly pcLocation?: Position
  readonly pcMap?: AuthorityMap
  /** Required only after the explicit NPC owner has been bound. */
  readonly npcMotionSnapshot?: unknown
  readonly npcLocation?: Position
  readonly npcRunSnapshot?: unknown
  readonly npcMovementSnapshot?: unknown
  readonly npcLocations?: ReadonlyMap<AuthorityEntity, Position>
  readonly actorAnimationSnapshot?: unknown
  readonly animationSnapshot?: unknown
  /** The actual paired Native and genuine outer physical/body receipts.
   * Numeric saved state never selects an actor or grants a factory. */
  readonly nativeCombat?: Readonly<{
    native: AuthorityOriginalAttackNative
    image: unknown
    budget: unknown
    placement: PreparedPartyPlacement
    motionContent: OriginalSourceAttackMotionContent
    projectiles?: AuthorityProjectileBirthRestore
    blood?: AuthorityBloodBirthRestore
  }>
  /** Exact physical Base.flags replacements from the already-prepared ownership restore. */
  readonly ownershipFlags?: OwnershipTerrainFlags
  readonly runs: PreparedAuthorityOriginalSpellRunRestore
  readonly agendaFlags?: Readonly<{
    owner: AuthorityOriginalNpcAgenda
    root: AuthorityOriginalNpcScriptMovementRoot
    token: object
    proof: OriginalSocialNpcEquipmentRestore
    transaction: Transaction
  }>
  readonly equipmentFlags?: Readonly<{
    owner: AuthorityOriginalNpcEquipment
    root: AuthorityOriginalNpcScriptMovementRoot
    token: AuthorityOriginalNpcEquipmentOwnershipRestore
    proof: OriginalSocialNpcEquipmentRestore
    transaction: Transaction
  }>
}
declare const normalRegistrationPrefixBrand: unique symbol, normalRegistrationOperationBrand: unique symbol
export interface AuthorityOriginalSourceRegistrationPrefix {
  readonly [normalRegistrationPrefixBrand]: true
}
export interface AuthorityOriginalSourceRegistrationOperation {
  readonly [normalRegistrationOperationBrand]: true
}
export interface NormalRegistrationFrame {
  readonly operation: AuthorityOriginalSourceRegistrationOperation
  readonly raw: AuthorityRawPlanningData
  review: AuthorityRuntimeReferenceCaptureSupplierReview | null
  failed: boolean
  fault: unknown
  active: boolean
}
export interface NormalRegistrationPrefix {
  readonly cap: AuthorityOriginalSourceRegistrationPrefix
  readonly token: object
  readonly options: AuthorityOriginalSpellWorldOptions
  readonly owned: Owned
  readonly roster: readonly NpcMotionOwner[]
  readonly root: Map<AuthorityEntity, NpcMotionOwner>
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly beforeRegistry: ReadonlyMap<string, Entity>
  readonly queues: {
    readonly queue: AuthorityOriginalNpcRunQueue
    readonly options: AuthorityOriginalNpcRunQueueOptions
    receipt: PreparedAuthorityOriginalNpcRunRegistration | null
  }[]
  references: PreparedRuntimeReferences | null
  work: Restore | null
  frame: NormalRegistrationFrame | null
  terminal: 'published' | 'complete' | 'discarded' | null
  completing: boolean
  completed: boolean
}
export const normalApply = Reflect.apply,
  normalOwn = Object.getOwnPropertyDescriptor,
  normalProto = Object.getPrototypeOf,
  normalFreeze = Object.freeze,
  normalHasOwn = Object.hasOwn,
  normalString = String,
  normalSame = Object.is,
  normalProxy = types.isProxy,
  normalPromise = types.isPromise,
  normalAsync = types.isAsyncFunction,
  NormalWeakRef = WeakRef,
  normalDeref = WeakRef.prototype.deref,
  normalThen = Promise.prototype.then,
  normalPromisePrototype = Promise.prototype,
  normalPromiseConstructor = Promise,
  normalSpecies = Symbol.species,
  normalSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
export const normalReadMapInvocation = readAuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  normalPerformMapInvocation = performAuthorityRuntimeReferenceRegistrationNativeMapInvocation
export const normalBaseFlagNames = normalFreeze(projectOriginalFlags('FLAGS', 0x7fffffff))
export function normalData(value: unknown, key: PropertyKey): unknown {
  check(
    value && (typeof value === 'object' || typeof value === 'function') && !normalProxy(value),
    'normal registration requires native DATA receiver',
  )
  const d = normalOwn(value, key)
  if (d && normalHasOwn(d, 'value')) return d.value
  const owned = readOwnedRegistryProperty(value, key)
  check(owned, 'normal registration requires own DATA ' + normalString(key))
  return owned
}
export function normalDiscardPromise(value: object): void {
  if (!normalPromise(value) || normalProto(value) !== normalPromisePrototype) return
  const own = normalOwn(value, 'constructor'),
    base = normalOwn(normalPromisePrototype, 'constructor'),
    species = normalOwn(normalPromiseConstructor, normalSpecies)
  if (
    (!own || (normalHasOwn(own, 'value') && own.value === normalPromiseConstructor)) &&
    base &&
    normalHasOwn(base, 'value') &&
    base.value === normalPromiseConstructor &&
    species &&
    normalHasOwn(species, 'get') &&
    species.get === normalSpeciesGetter
  )
    normalApply(normalThen, value, [undefined, () => {}])
}
export interface AuthorityOriginalSpellWorldRegistrationContext {
  readonly pcCorpse?: AuthorityOriginalPcCorpse
  readonly npcCorpse?: AuthorityOriginalNpcCorpse
  readonly npcDestruction?: AuthorityOriginalNpcDestruction
  readonly draft?: ScriptTransactionDraft
  /** Exact physical ownership writes from the same staged birth/registration. */
  readonly ownershipFlags?: OwnershipTerrainFlags
  readonly references: PreparedRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly registration: StagedEntityRegistration
}
export interface PreparedAuthorityOriginalSpellWorld {
  /** Runtime registration/idle restore: AFTER References, BEFORE Ground/Light. */
  readonly beforeDerived?: readonly PreparedAuthoritySpatialMoves[]
  /** Append ONCE after the common reference/ground/light prefix. */
  readonly participants: readonly PreparedAuthoritySpatialMoves[]
  /** Only after all upstream Script/Resource/registration/placement rewind. */
  rollbackComplete(): void
  /** Prepared/terminal release; undone work stays quarantined until the tail. */
  discard(): void
}
export interface Owned {
  readonly aid: AuthorityOriginalCurrentAid
  readonly modifiers: AuthorityOriginalSpellHealModifiers
  readonly pool: AuthorityEyeCandyPool
  readonly backend: AuthorityOriginalItemSpellBackend
}
export type Words = ReturnType<AuthorityEyeCandyPool['prepareCurrentWordRestore']>
export type Casting = ReturnType<AuthorityOriginalSpellCasting['prepareRestore']>
export type Key =
  | 'npcExperience'
  | 'pcTurns'
  | 'generation'
  | 'animation'
  | 'nativeCombat'
  | 'nativeActor'
  | 'nativeRegistry'
  | 'binding'
  | 'words'
  | 'runs'
  | 'casting'
  | 'inputs'
  | 'motion'
  | 'npcInputs'
  | 'npcMotion'
  | 'npcRun'
  | 'actorAnimation'
export type Operation = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'
export interface Restore {
  npcExperience?: PreparedAuthorityOriginalSourceBinding | null
  pcTurns?: PreparedAuthorityOriginalSourceBinding | null
  corpseLifecycle?: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>
  nativeCombat?: PreparedAuthorityOriginalSourceBinding | null
  nativeActor?: PreparedAuthorityOriginalSourceBinding | null
  nativeRegistry?: PreparedAuthorityOriginalSourceBinding | null
  normalPrefix?: NormalRegistrationPrefix
  readonly token: object
  generation: AuthorityOriginalSourceRestoreGeneration | null
  animation: PreparedAuthorityOriginalSourceBinding | null
  binding: PreparedAuthorityOriginalSourceBinding | null
  inputs: PreparedAuthorityOriginalSourceBinding | null
  motion: PreparedAuthorityOriginalSourceBinding | null
  npcInputs: PreparedAuthorityOriginalSourceBinding | null
  npcMotion: PreparedAuthorityOriginalSourceBinding | null
  npcRun: (PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void }) | null
  actorAnimation: PreparedAuthorityOriginalSourceBinding | null
  words: Words | null
  runs: PreparedAuthorityOriginalSpellRunRestore | null
  casting: Casting | null
  phase: 'prepared' | 'installing' | 'applied' | 'undone' | 'published' | 'complete' | 'discarded'
  tail: number
  readonly started: Set<Key>
  readonly applied: Set<Key>
  readonly last: Key
}
export interface PcAttackPresentation {
  readonly beforeWord: number
  readonly afterWord: number
  readonly nativeStepsBefore: number
}
export interface PcCombatCommand {
  readonly token: object
  readonly actor: WeakRef<AuthorityEntity>
  readonly content: OriginalPcMotionContent
  readonly enabled: boolean
  readonly beforeWord: number
}
export interface PcCombatAidClaim {
  readonly owner: AuthorityOriginalCurrentAid
  readonly native: AuthorityOriginalAttackNative
  readonly callback: AuthorityOriginalAttackCallback
  readonly draft: ScriptTransactionDraft
  readonly work: AnimationWork
  readonly actor: AuthorityEntity
  readonly content: OriginalPcMotionContent
  readonly beforeWord: number
  readonly afterWord: number
}
export interface AttackPresentationIntent {
  readonly steps: readonly AuthorityOriginalAttackNativeMutation[]
  readonly poses?: readonly Readonly<{
    step: AuthorityOriginalAttackNativeMutation
    prefix: AuthorityObjectLightPrefixCursor
  }>[]
}
export interface AttackPhysical {
  readonly placement: PreparedPartyPlacement
  readonly before: ReturnType<typeof peekAuthorityOriginalAttackNativeActorState>
  readonly after: ReturnType<typeof peekAuthorityOriginalAttackNativeActorState>
  retired: boolean
}
export interface FidgetCell {
  readonly state: OriginalFidgetGoalState
  readonly common: OriginalAnimationCellView
  readonly actor: WeakRef<AuthorityEntity>
  readonly actorId: string
  readonly stamp: EntityPlanningAllocationStamp
  readonly data: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly dueNative: number
}
export interface NpcKnockdownCell extends Omit<FidgetCell, 'state'> {
  readonly state: OriginalAttackGoalState
}
export interface StunCell extends Omit<FidgetCell, 'state'> {
  readonly state: OriginalStunGoalState
}
export interface DeathCell extends Omit<FidgetCell, 'state' | 'common'> {
  readonly state: OriginalDeathGoalState
  readonly common: OriginalAnimationCellView | null
  readonly key: object
  readonly fallOrigin?: Readonly<{ cell: OriginalAnimationSavedCell; aid: number }>
}
export interface NpcDeathRuntime {
  readonly actorId: string
  readonly killerId: string | null
  readonly result: AuthorityNativeNpcDeathResult
  readonly goal: DeathCell | null
  readonly corpseApplied: boolean
  readonly focusRequests: readonly Readonly<{ scheduledAtSeconds: number; dueMs: number }>[]
}
/** Actual PC goal18/40 and admitted stacks. Pins belong to this common allocation;
 * a numeric request, saved frame, or NPC Native pair cannot create this role. */
export interface PcActionCell {
  readonly kind: 'item-use' | 'attack' | 'knockdown' | 'pc-turn' | 'pc-move'
  readonly common: OriginalAnimationCellView
  readonly data: OriginalInitializedActorGoalData
  readonly state: OriginalAttackGoalState
  readonly pins: NpcAttackSubmission['pins']
  readonly notifications: readonly OriginalNotificationWrites[]
}
export interface PcAttackCancellation {
  readonly token: object
  readonly work: AnimationWork
  readonly draft: ScriptTransactionDraft
  readonly before: PcActionCell
}
export interface AuthorityOriginalPcTurnMotionClaim {
  readonly bindings: Readonly<
    Pick<
      AuthorityOriginalPcMotionOptions,
      'manager' | 'map' | 'player' | 'scripts' | 'resources' | 'references' | 'currentAid'
    >
  >
  readonly beforeWord: number
  readonly afterWord: number
  readonly direction: OriginalDirection
  review(): void
}
declare const pcPortalUseStepBrand: unique symbol
export interface AuthorityOriginalPcPortalUseStep {
  readonly [pcPortalUseStepBrand]: true
}
declare const pcActionMotionStepBrand: unique symbol
export interface AuthorityOriginalPcActionMotionStep {
  readonly [pcActionMotionStepBrand]: true
}
/** Call-local access to the actual selected61 callback, not a pose DTO. */
export interface AuthorityOriginalPcActionMotionClaim {
  readonly action: 'item-use' | 'attack' | 'pc-move'
  readonly operation: 'begin' | 'update' | 'cleanup' | 'vault' | 'turn'
  readonly context: OriginalAttackGoalContext
  readonly common: OriginalAnimationCellView
  readonly bindings: Readonly<{
    manager: Manager
    map: AuthorityMap
    player: AuthorityEntity
    scripts: AuthorityScripts
    resources: AuthorityResources
    references: AuthorityRuntimeReferences
    currentAid: AuthorityOriginalCurrentAid
  }>
  review(): void
  actorState(): Readonly<{
    type: number
    objectFlags: number
    critterFlags: number
    critterFlags2: number
    spellFlags: number
  }>
  readScratch(): OriginalAnimationPhysicalScratch
  stageScratch(value: OriginalAnimationPhysicalScratch): void
  realtime(): void
  fatigueDamage(): number
  setFatigueDamage(value: number): number
  processingMode(): 0
  presentation(): void
  posePrefix(): import('../AuthorityObjectLights').AuthorityObjectLightPrefixCursor
  crossing(phase: 'check' | 'refresh'): void
  center(
    operation: import('../AuthorityOriginalPcMotion').AuthorityOriginalPcCenterOperation,
  ): readonly Readonly<{ low: number; high: number }>[] | 0 | 8 | undefined
  positionReview(): void
  releasePosition(): void
}
export interface PcFidgetInterruption {
  readonly work: AnimationWork
  readonly draft: ScriptTransactionDraft
  readonly key: OriginalAnimationCellKey
  readonly stamp: EntityPlanningAllocationStamp
}
/** Private same-request intent. The projectile retains the selected event;
 * this is not a public DTO or permission to select another scheduler lane. */
export type NpcFidgetInterruption = Readonly<{
  key: OriginalAnimationCellKey
  stamp: EntityPlanningAllocationStamp
  validate: () => void
}> &
  (
    | Readonly<{ kind: 'projectile'; projectile: CommittedProjectile; context: OriginalProjectileGoalContext }>
    | Readonly<{
        kind: 'combat-exit' | 'npc-death' | 'pc-strike' | 'knockdown' | 'stun'
        token: object
        read: AuthorityOriginalSourceAttackReadScope
      }>
  )
export interface NpcAttackExternalCleanup {
  readonly kind?: 'critical'
  readonly token: object
  readonly read: AuthorityOriginalSourceAttackReadScope
  readonly validate: () => void
}
/** A real preparing Core allocation and native initial payload. It may not
 * publish until a defining executing/persistent NPC payload joins this token. */
export interface NpcAttackSubmission {
  readonly common: OriginalAnimationCellView
  readonly data: OriginalInitializedActorGoalData
  state: OriginalAttackGoalState
  readonly pins: readonly {
    readonly actor: WeakRef<AuthorityEntity>
    readonly stamp: EntityPlanningAllocationStamp
    readonly handle: Readonly<{ low: number; high: number }>
  }[]
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly dueNative: number
  readonly eventId: number
  readonly clockNative: number
  readonly activeGoalContribution: 1
  readonly queue: 'main' | 'pending'
  joined: boolean
}
/** A defender-owned executable root. Shared pins belong to this allocation,
 * while immutable state replacements belong to the current World transaction. */
export interface NpcAttackCell {
  readonly common: OriginalAnimationCellView
  readonly data: OriginalInitializedActorGoalData
  readonly state: OriginalAttackGoalState
  readonly pins: NpcAttackSubmission['pins']
  /** World-owned ledger; reconstructible from the retained, zero-flag frames. */
  readonly activeGoals: number
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly dueNative: number
}
export interface NpcAttackRegistrationObservation {
  readonly actorId: string
  readonly targetId: string
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly currentState: 0
  readonly flags: number
  readonly clockNative: number
  readonly dueNative: number
  readonly eventId: number
  readonly queue: 'main' | 'pending'
  readonly activeGoalContribution: 1
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly self: Readonly<{ low: number; high: number }>
  readonly target: Readonly<{ low: number; high: number }>
  readonly frameWord: number
  readonly staged: true
  readonly executable: boolean
  readonly persisted: false
}
export interface DamageCell {
  readonly state: OriginalDamageAnimationGoalState
  readonly common: OriginalAnimationCellView
  readonly actor: WeakRef<AuthorityEntity>
  readonly actorId: string
  readonly stamp: EntityPlanningAllocationStamp
  readonly effectId: string
  readonly notifications: readonly OriginalNotificationWrites[]
}
export interface AuthorityOriginalPortalFrameReading {
  readonly currentAid: number
  readonly setFlags: number
  readonly clearFlags: number
  readonly renderClearMask: number
  readonly revision: number
  readonly animating: boolean
}
export interface NativePortalCell {
  readonly data: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly common: OriginalAnimationCellView
  readonly state: OriginalAttackGoalState
  readonly activeGoals: number
}
/** Each4246E0 submission owns its own common cell. Current AID and object
 * flags belong to the door allocation and are shared by all those cells. */
export interface NativePortalRecord {
  readonly source: OriginalPortalSourceMetadata
  readonly lease: import('../../../shared/entity/Manager').EntityAllocationLease
  readonly currentAid: number
  readonly setFlags: number
  readonly clearFlags: number
  readonly renderClearMask: number
  readonly revision: number
  readonly cells: readonly NativePortalCell[]
}
export const nativePortalSource = DoorInteractions.prototype.sourcePortal,
  nativePortalBind = DoorInteractions.prototype.bindNativePortalWorld,
  nativePortalProjection = DoorInteractions.prototype.prepareNativePortalFrames
export const pcUsePrepareCaptures = AuthorityRuntimeReferences.prototype.prepareCaptures,
  pcUseDiscardCaptures = AuthorityRuntimeReferences.prototype.discardCaptures
export interface DamageInvocation {
  readonly work: AnimationWork
  readonly draft: ScriptTransactionDraft
  readonly actor: AuthorityEntity
  readonly effectId: string
  readonly definitionId: number
  readonly validate: () => void
  readonly cell?: DamageCell
  context?: OriginalDamageAnimationContext
  postInterrupt?: DamageCell['state']
  retired?: boolean
  write?: Readonly<{ index: number; word: number; begin: boolean }>
}
export interface AuthorityOriginalDamageOverlayClaim {
  readonly actor: AuthorityEntity
  readonly content: OriginalAnimEyeCandyContent
  readonly effectId: string
  readonly definitionId: number
  readonly operation: 'allocation' | 'callback' | 'write'
  readonly index: number
  readonly word: number
  readonly begin: boolean
}
/** Detached inspection of an actual collecting Native/common submission.
 * It grants no Reference execution, world registration or flight capability. */
export interface AuthorityOriginalProjectileGoalSubmission {
  readonly profile: 'native-projectile-goal36-submission-v1'
  readonly id: string
  readonly slot: number
  readonly generation: number
  readonly allocationSerial: number
  readonly goalType: 36
  readonly flags: 1
  readonly currentState: 0
  readonly goalDepth: 0
  readonly activeGoalContribution: 1
  readonly stagedProjectileActiveGoals: number
  readonly clockNative: number
  readonly dueNative: number
  readonly eventId: number
  readonly queue: 'main' | 'pending'
  readonly frameIntervalMs: number
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly data: OriginalInitializedActorGoalData
  readonly staged: true
  readonly sourceWorldJoined: false
  readonly executable: false
}
export interface ProjectileSubmission {
  readonly value: object
  readonly owner: WeakRef<AuthorityProjectileBirths>
  readonly reference: AuthorityPendingProjectileReference
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  readonly common: OriginalAnimationCellView
  readonly data: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly clockNative: number
  readonly dueNative: number
  readonly eventId: number
  readonly queue: 'main' | 'pending'
  readonly frameIntervalMs: number
}
declare const projectileRegistrationBrand: unique symbol
export interface AuthorityOriginalProjectileRegistration {
  readonly [projectileRegistrationBrand]: true
}
declare const projectileMotionBrand: unique symbol
export interface AuthorityOriginalProjectileMotion {
  readonly [projectileMotionBrand]: true
}
/** Produced only from the Birth owner's sealed motion tape. The light owner
 * must recover this exact retained object through the defining World route;
 * a caller-created copy is never a frame admission. */
export interface AuthorityOriginalProjectilePresentationFrame {
  readonly actor: AuthorityEntity
  readonly references: AuthorityRuntimeReferences
  readonly registry: ReadonlyMap<string, Entity>
  readonly operations: Parameters<AuthorityObjectLights['prepareSourceFrame']>[0]['operations']
  readonly prefix: readonly Readonly<{ kind: 'mask-render'; mask: number } | { kind: 'remove-owner-lights' }>[]
  /** Actual setter order from the same sealed defender animation receipt. */
  readonly actorInvalidations: readonly Readonly<{ actor: AuthorityEntity; mask: 0xf7ffffff | 0xf9ffffff }>[]
}
export interface ProjectileMotion {
  readonly grant: AuthorityOriginalProjectileMotion
  readonly projectile: CommittedProjectile
  changed: boolean
  presentationChanged: boolean
  destroyed: boolean
  presentation?: AuthorityOriginalProjectilePresentationFrame
  withSocialChange?: (write: () => void) => void
  impact?: {
    readonly context: OriginalCombatContext
    readonly weapon: ItemEntity | null
    applying: boolean
    damage?: Readonly<{
      beforeHp: number
      preparedHp: number
      maxHp: number
      beforeFt: number
      preparedFt: number
      maxFt: number
    }>
    effectRequest?: Readonly<OriginalDamageAnimFxRequest>
  }
}
export interface CommittedProjectile {
  readonly owner: WeakRef<AuthorityProjectileBirths>
  readonly initialState: OriginalProjectileGoalState
  /** A cold restored retired body has history, not an executable allocation. */
  readonly common: OriginalAnimationCellView | null
  readonly actor: WeakRef<AuthorityEntity>
  readonly stamp: EntitySpatialAllocationStamp
  readonly data: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly dueNative: number
}
/** Read-only, synchronous permission for the selected defender callback's ray.
 * It conveys no Native writer, planning reservation or action capability. */
export interface AuthorityOriginalDefenderRayScene {
  readonly actor: AuthorityEntity
  readonly target: AuthorityEntity
  readonly ground: AuthoritySourceGroundOrder
  readonly references: AuthorityRuntimeReferences
  readonly mapId: string
  readonly targetLocation: Readonly<{ low: number; high: number }>
}
export type ActiveCommittedProjectile = CommittedProjectile & { readonly common: OriginalAnimationCellView }
export interface ProjectileRegistration {
  bindingsPrepared: boolean
  readonly cap: AuthorityOriginalProjectileRegistration
  readonly draft: ScriptTransactionDraft
  readonly work: AnimationWork
  readonly options: object
  readonly owned: object
  readonly pair: object
  readonly transactions: import('../AuthorityItemTransactions').default
  readonly value: import('../AuthorityItemTransactions').AuthorityItemFinalCandidate
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
}
declare const bloodAnimationBrand: unique symbol
export interface AuthorityOriginalBloodAnimation {
  readonly [bloodAnimationBrand]: true
}
export interface AuthorityOriginalBloodAnimationServices {
  readonly owner: AuthorityBloodBirths
  readonly world: AuthorityOriginalSpellWorld
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly lights: AuthorityObjectLights
  readonly ground: AuthoritySourceGroundOrder
  readonly spatial: AuthoritySpatialJournal
  readonly calendar: OriginalCalendar | null
  readonly terrain: OriginalRouteTerrainCatalog
}
export interface BloodRuntimeState {
  readonly goal: OriginalBloodGoalState
  readonly decays: readonly OriginalBloodDecayCheckpoint[]
}
export interface BloodCell {
  readonly owner: WeakRef<AuthorityBloodBirths>
  readonly actor: WeakRef<AuthorityEntity>
  readonly stamp: EntitySpatialAllocationStamp
  readonly common: OriginalAnimationCellView | null
  readonly data: OriginalInitializedActorGoalData
  readonly initialState: OriginalBloodGoalState
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly assertMember: () => void
}
/** Presentation DATA only, never a Projectile or writer capability. */
export type AuthorityOriginalBloodPresentationFrame = AuthorityOriginalProjectilePresentationFrame
export interface BloodMotion {
  readonly grant: AuthorityOriginalBloodAnimation
  readonly cell: BloodCell
  readonly role: 'frame' | 'destroy'
  changed: boolean
  bodyActive: boolean
  presentation?: AuthorityOriginalBloodPresentationFrame
}
export interface AnimationWork {
  pcCorpse: Readonly<{
    physical: PreparedAuthoritySpatialMoves
    operations: Parameters<AuthoritySpatialJournal['prepare']>[0]
    renderWord: number
  }> | null
  readonly bloodBefore: readonly BloodCell[]
  bloodAfter: readonly BloodCell[]
  readonly newBlood: BloodCell[]
  readonly bloodStatesBefore: Map<BloodCell, BloodRuntimeState>
  bloodStatesAfter: Map<BloodCell, BloodRuntimeState>
  readonly bloodMotions: BloodMotion[]
  activeBloodMotion: BloodMotion | null
  readonly bloodFreed: Set<OriginalAnimationCellKey>
  readonly portalsBefore: readonly NativePortalRecord[]
  portalsAfter: readonly NativePortalRecord[]
  readonly projectileFreed: Set<CommittedProjectile>
  readonly projectileMotions: ProjectileMotion[]
  activeProjectileMotion: ProjectileMotion | null
  readonly projectileStatesBefore: Map<CommittedProjectile, OriginalProjectileGoalState>
  projectileStatesAfter: Map<CommittedProjectile, OriginalProjectileGoalState>
  readonly projectileDelayBefore: number | null
  projectileDelayAfter: number | null
  readonly projectileSubmissions: ProjectileSubmission[]
  readonly npcAttackSubmissions: NpcAttackSubmission[]
  readonly npcAttacksBefore: readonly NpcAttackCell[]
  npcAttacksAfter: readonly NpcAttackCell[]
  readonly npcKnockdownBefore: NpcKnockdownCell | null
  npcKnockdownAfter: NpcKnockdownCell | null
  readonly newNpcKnockdowns: NpcKnockdownCell[]
  readonly npcDeathBefore: NpcDeathRuntime | null
  npcDeathAfter: NpcDeathRuntime | null
  readonly newNpcDeaths: DeathCell[]
  npcCorpse: AnimationWork['pcCorpse']
  readonly deathsBefore: readonly DeathCell[]
  deathsAfter: readonly DeathCell[]
  readonly newDeaths: DeathCell[]
  deathBloodOrigin: DeathCell | null
  readonly stunsBefore: readonly StunCell[]
  stunsAfter: readonly StunCell[]
  readonly newStuns: StunCell[]
  readonly fidgetsBefore: readonly FidgetCell[]
  fidgetsAfter: readonly FidgetCell[]
  readonly newFidgets: FidgetCell[]
  readonly pcActionsBefore: readonly PcActionCell[]
  pcActionsAfter: readonly PcActionCell[]
  readonly newPcActions: PcActionCell[]
  readonly newPcActionPins: PcActionCell['pins'][number][]
  pcActionCaptures: AuthorityRuntimeCaptureBatch | null
  pcTheftTurn?: Readonly<{ actor: AuthorityEntity; key: OriginalAnimationCellKey | null; registered: boolean }>
  portalCaptures: AuthorityRuntimeCaptureBatch | null
  readonly portalCaptureCells: NativePortalCell[]
  readonly damageBefore: readonly DamageCell[]
  damageAfter: readonly DamageCell[]
  readonly newDamage: DamageCell[]
  readonly damageFreed: Set<object>
  readonly combatBefore: OriginalSourceCombatState
  combatAfter: OriginalSourceCombatState
  readonly npcMemoryBefore: OriginalNpcImpactMemory
  npcMemoryAfter: OriginalNpcImpactMemory
  readonly npcReactionBefore: OriginalNpcReactionState
  npcReactionAfter: OriginalNpcReactionState
  readonly npcExperienceBefore: OriginalNpcExperienceState
  npcExperienceAfter: OriginalNpcExperienceState
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly plan: OriginalAnimationSchedulerPlan
  readonly beforeRevision: number
  readonly before: OriginalAnimationSchedulerView
  readonly beforeCells: readonly OriginalAnimationCellView[]
  readonly adapters: {
    spell: object | null
    turn: object | null
    attack: object | null
    run: Map<AuthorityOriginalNpcRunQueue, object>
  }
  readonly dirtyRuns: NpcRun[]
  attackStaging: boolean
  pcDeathPresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    semantic: boolean
    cleanup?: boolean
  }>[]
  pcKnockdownPresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    semantic: boolean
    cleanup?: boolean
  }>[]
  pcStunPresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    semantic: boolean
    cleanup?: boolean
  }>[]
  pcCombatExit: Readonly<{ token: object; native: AuthorityOriginalAttackNative; beforeWord: number }> | null
  pcStrikePresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    semantic: boolean
    cleanup?: boolean
    facing?: boolean
  }>[]
  pcStrikeServices: ReturnType<typeof import('../AuthorityServer').readAuthorityServerPcStrikeServices> | null
  pcCombatCommand: PcCombatCommand | null
  pcCombatCommandServices: ReturnType<typeof import('../AuthorityServer').readAuthorityServerPcCombatModeServices> | null
  pcStationaryServices: ReturnType<typeof import('../AuthorityServer').readAuthorityServerPcCombatModeServices> | null
  pcCombatCommandPresentation: readonly Readonly<{ beforeWord: number; afterWord: number; cell: object }>[]
  pcCombatExitPresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    cleanup?: boolean
    nativeStepsBefore: number
  }>[]
  pcFidgetPresentation: readonly Readonly<{
    beforeWord: number
    afterWord: number
    cell: object
    semantic: boolean
    cleanup?: boolean
    nativeStepsBefore?: number
  }>[]
  pcAttackPresentation: readonly PcAttackPresentation[]
  attackPresentation: AttackPresentationIntent | null
  attackPhysical: AttackPhysical | null
  readonly externalBefore: readonly AuthorityOriginalNpcRunQueue[]
  externalAfter: readonly AuthorityOriginalNpcRunQueue[]
  accepted: boolean
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  receipt: PreparedOriginalAnimationScheduler | null
  appliedRevision: number | null
  undoneRevision: number | null
  budgetWork: AuthorityNpcPlanningBudgetWork | null
  budget: PreparedAuthorityNpcPlanningBudget | null
}
declare const attackWorldWorkStampBrand: unique symbol
export interface AuthorityOriginalAttackWorldWorkStamp {
  readonly [attackWorldWorkStampBrand]: true
}
export interface AttackWorldWorkStamp {
  readonly work: WeakRef<AnimationWork>
  readonly core: WeakRef<OriginalAnimationScheduler>
  readonly pair: WeakRef<object>
  readonly payload: WeakRef<AuthorityOriginalAttackPayload>
  readonly scheduler: WeakRef<AuthorityOriginalAttackSchedulerWork>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly epoch: number
}
export interface AnimationRegistration {
  readonly work: AnimationWork | null
  readonly draft: WeakRef<ScriptTransactionDraft> | null
  readonly epoch: number
  readonly revision: number
  readonly view: OriginalAnimationSchedulerView
  readonly cells: readonly OriginalAnimationCellView[]
}
export interface AnimationRestore {
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly receipt: PreparedOriginalAnimationScheduler
  readonly budget: PreparedAuthorityNpcPlanningBudgetRestore | null
  readonly before: OriginalAnimationSchedulerCheckpoint
  readonly beforeCells: readonly OriginalAnimationCellView[]
  readonly after: OriginalAnimationSchedulerCheckpoint
  readonly beforeEpoch: number
  readonly afterEpoch: number
  readonly externalBefore: readonly AuthorityOriginalNpcRunQueue[]
  readonly externalAfter: readonly AuthorityOriginalNpcRunQueue[]
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
}
export interface NativeAttackRestore {
  overlayPublished: boolean
  readonly token: object
  readonly generation: AuthorityOriginalSourceRestoreGeneration
  readonly native: AuthorityOriginalAttackNative
  readonly payload: AuthorityOriginalAttackPayload
  readonly image: OriginalNativeCombatCheckpoint
  readonly references: readonly {
    readonly id: string
    readonly actor: AuthorityEntity
    readonly handle: Readonly<{ low: number; high: number }>
  }[]
  readonly beforeCombat: OriginalSourceCombatState
  readonly beforeNpcMemory: OriginalNpcImpactMemory
  readonly afterNpcMemory: OriginalNpcImpactMemory
  readonly beforeNpcReactions: OriginalNpcReactionState
  readonly afterNpcReactions: OriginalNpcReactionState
  readonly beforeNpcExperience: OriginalNpcExperienceState
  readonly afterNpcExperience: OriginalNpcExperienceState
  readonly beforeRosters: NativeGoalRosters
  readonly projectileOwner: AuthorityProjectileBirths | null
  readonly projectileRestore: AuthorityProjectileBirthRestore | undefined
  readonly bloodOwner: AuthorityBloodBirths | null
  readonly bloodRestore: AuthorityBloodBirthRestore | undefined
  afterRosters: NativeGoalRosters | null
  rostersApplied: boolean
  deathKey: object | null
  npcDeathKey: object | null
  readonly restoredNpcDeath: ReturnType<typeof readAuthorityResourcePreparedNpcDeath>
  corpseFlags: PreparedAuthoritySpatialMoves | null
  corpseStarted: boolean
  readonly actorLeases: ReadonlyMap<AuthorityEntity, ReturnType<Manager['captureEntityAllocation']>>
  common: PreparedAuthorityOriginalSourceBinding | null
  attack: PreparedAuthorityOriginalSourceBinding | null
  commonStarted: boolean
  attackStarted: boolean
  phase: 'prepared' | 'applying' | 'applied' | 'undone'
}
export interface NativeGoalRosters {
  readonly pcActions: readonly PcActionCell[]
  readonly deaths: readonly DeathCell[]
  readonly npcKnockdown: NpcKnockdownCell | null
  readonly npcDeath: NpcDeathRuntime | null
  readonly blood: readonly BloodCell[]
  readonly bloodStates: Map<BloodCell, BloodRuntimeState>
  readonly portals: readonly NativePortalRecord[]
  readonly npcAttacks: readonly NpcAttackCell[]
  readonly stuns: readonly StunCell[]
  readonly fidgets: readonly FidgetCell[]
  readonly damage: readonly DamageCell[]
  readonly projectiles: readonly CommittedProjectile[]
  readonly states: Map<CommittedProjectile, OriginalProjectileGoalState>
  readonly delay: number | null
}
export function nativeBodyImageKey(image: OriginalProjectileBodiesCheckpoint, includeFloor = true): string {
  return JSON.stringify([
    image.contentIdentity,
    image.nextSequence,
    includeFloor ? image.identityFloor : null,
    image.bodies.map(b => {
      const d = b.declaration
      return [
        d.id,
        d.sequence,
        d.contentIdentity,
        d.basicPrototypeId,
        d.prototypeId,
        d.mapId,
        d.location,
        b.location,
        b.offset,
        b.baseFlags,
        b.currentAid,
        b.flagsCombat,
        b.flagsCombatDamage,
        b.hitLoc,
        b.parentWeaponId,
      ]
    }),
  ])
}
export function nativeBloodImageKey(image: OriginalBloodBodiesCheckpoint, includeFloor = true): string {
  return JSON.stringify([
    image.contentIdentity,
    image.nextSequence,
    includeFloor ? image.identityFloor : null,
    image.bodies.map(b => {
      const d = b.declaration
      return [
        d.id,
        d.sequence,
        d.contentIdentity,
        d.basicPrototypeId,
        d.prototypeId,
        d.mapId,
        d.location,
        b.location,
        b.offset,
        b.baseFlags,
        b.currentAid,
      ]
    }),
  ])
}
export function nativePcMotionImageKey(image: import('../AuthorityOriginalPcMotion').OriginalPcMotionNativeCheckpoint): string {
  return JSON.stringify([
    image.profile,
    image.contentIdentity,
    image.mapId,
    image.sourcePath,
    image.revision,
    image.location,
    image.screenOffset,
    ...(image.profile === 'selected-source-pc16086-native-checkpoint-v1'
      ? [
          image.locomotionDirection,
          [image.cell.slot, image.cell.generation, image.cell.allocationSerial, image.cell.lane, image.cell.subject],
          image.word,
          image.frameIntervalMs,
          image.frameStartGameMs,
        ]
      : []),
  ])
}
export function nativeActorImageKey(image: OriginalNativeCombatCheckpoint['actorWords']): string {
  return JSON.stringify([
    image.currentAid,
    image.critterFlags,
    image.critterFlags2,
    image.spellFlags,
    image.screenOffset,
    image.location.low,
    image.location.high,
    image.revision,
  ])
}
export const animationApply = Reflect.apply,
  animationFreeze = Object.freeze,
  animationWeakGet = WeakMap.prototype.get,
  animationWeakSet = WeakMap.prototype.set,
  animationWeakDelete = WeakMap.prototype.delete
export const pcPortalUseSteps = new WeakMap<
  object,
  {
    active: boolean
    readonly world: AuthorityOriginalSpellWorld
    readonly parent: AuthorityEntity
    readonly portal: AuthorityEntity
    readonly draft: ScriptTransactionDraft
    validate(): void
  }
>()
export const pcActionMotionSteps = new WeakMap<
  object,
  {
    active: boolean
    readonly world: AuthorityOriginalSpellWorld
    readonly owner: AuthorityOriginalPcMotion
    readonly draft: ScriptTransactionDraft
    readonly claim: AuthorityOriginalPcActionMotionClaim
  }
>()
export function readAuthorityOriginalPcActionMotionStep(
  token: AuthorityOriginalPcActionMotionStep,
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalPcMotion,
  draft: ScriptTransactionDraft,
): AuthorityOriginalPcActionMotionClaim {
  const row =
    token && typeof token === 'object' && !types.isProxy(token)
      ? (animationApply(animationWeakGet, pcActionMotionSteps, [token]) as
          | {
              active: boolean
              world: AuthorityOriginalSpellWorld
              owner: AuthorityOriginalPcMotion
              draft: ScriptTransactionDraft
              claim: AuthorityOriginalPcActionMotionClaim
            }
          | undefined)
      : undefined
  check(
    row?.active && row.world === world && row.owner === owner && row.draft === draft,
    'actual selected PC61 motion invocation required',
  )
  row.claim.review()
  return row.claim
}
export function assertAuthorityOriginalPcPortalUseStep(
  token: AuthorityOriginalPcPortalUseStep,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  portal: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const scope =
    token && typeof token === 'object' && !types.isProxy(token)
      ? (animationApply(animationWeakGet, pcPortalUseSteps, [token]) as
          | {
              active: boolean
              world: AuthorityOriginalSpellWorld
              parent: AuthorityEntity
              portal: AuthorityEntity
              draft: ScriptTransactionDraft
              validate(): void
            }
          | undefined)
      : undefined
  check(
    scope?.active &&
      scope.world === world &&
      scope.parent === parent &&
      scope.portal === portal &&
      scope.draft === draft,
    'actual selected PC428A10 invocation required',
  )
  scope.validate()
}
// Exact native root header DWORDs/aliases: tables005A67D0(goal7),005AC3D0(goal55),
// joined to accepted PE by source-npc-priority/attempt1/priority-byte-joins.json.
export const npcPriorityHeaders: readonly OriginalActorGoalHeader[] = animationFreeze([
  animationFreeze({ goal: 7, priority: 2, header8: 0, aliases: animationFreeze([4, 3, 55] as const) }),
  animationFreeze({ goal: 55, priority: 2, header8: 0, aliases: animationFreeze([7, 4, -1] as const) }),
  animationFreeze({ goal: 15, priority: 3, header8: 0, aliases: animationFreeze([-1, -1, -1] as const) }),
])
export const NpcOwnerMap = Map,
  npcOwnerGet = Map.prototype.get,
  npcOwnerSet = Map.prototype.set,
  npcOwnerDelete = Map.prototype.delete,
  npcOwnerClear = Map.prototype.clear,
  npcOwnerEach = Map.prototype.forEach,
  npcOwnerEntries = Map.prototype.entries,
  npcOwnerNext = Object.getPrototypeOf(new Map().entries()).next,
  npcOwnerSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  npcDefine = Object.defineProperty
export function npcSize<K, V>(map: Map<K, V>): number {
  return animationApply(npcOwnerSize, map, []) as number
}
export function npcClear<K, V>(map: Map<K, V>): void {
  animationApply(npcOwnerClear, map, [])
}
export function npcAppend<T>(rows: T[], row: T): void {
  npcDefine(rows, String(rows.length), { value: row, enumerable: true, configurable: true, writable: true })
}
export function npcEntries<K, V>(map: Map<K, V>): readonly (readonly [K, V])[] {
  const out: (readonly [K, V])[] = [],
    iterator = animationApply(npcOwnerEntries, map, []),
    n = animationApply(npcOwnerSize, map, []) as number
  for (let i = 0; i <= n; i++) {
    const row = animationApply(npcOwnerNext, iterator, []) as IteratorResult<[K, V], undefined>
    if (row.done) {
      check(i === n, 'movement owner registry ended early')
      break
    }
    check(i < n, 'movement owner registry changed')
    npcAppend(out, animationFreeze([row.value[0], row.value[1]] as const))
  }
  return out
}
export function npcChanged<K, V>(map: Map<K, V>, key: K, row: V): Map<K, V> {
  const out = new NpcOwnerMap<K, V>(),
    rows = npcEntries(map)
  for (let i = 0; i < rows.length; i++) animationApply(npcOwnerSet, out, [rows[i]![0], rows[i]![1]])
  animationApply(npcOwnerSet, out, [key, row])
  return out
}
export const animationAssertDraft = ScriptEngine.prototype.assertDraft,
  animationPrepareHostDraft = ScriptEngine.prototype.prepareHostDraft,
  pcDeathScriptSnapshot = ScriptEngine.prototype.snapshot,
  animationReferenceHandle = AuthorityRuntimeReferences.prototype.handleFor,
  animationReferenceRow = AuthorityRuntimeReferences.prototype.allocationRow,
  animationReferenceResolve = AuthorityRuntimeReferences.prototype.resolve
export const budgetBegin = AuthorityOriginalNpcPlanningBudget.prototype.begin,
  budgetCapture = AuthorityOriginalNpcPlanningBudget.prototype.capture,
  budgetReplace = AuthorityOriginalNpcPlanningBudget.prototype.replace,
  budgetSearch = AuthorityOriginalNpcPlanningBudget.prototype.beginSearch,
  budgetCheckpoint = AuthorityOriginalNpcPlanningBudget.prototype.checkpoint,
  budgetRewind = AuthorityOriginalNpcPlanningBudget.prototype.rewind,
  budgetReleaseCheckpoint = AuthorityOriginalNpcPlanningBudget.prototype.releaseCheckpoint,
  budgetView = AuthorityOriginalNpcPlanningBudget.prototype.view,
  budgetSeal = AuthorityOriginalNpcPlanningBudget.prototype.seal,
  budgetDiscard = AuthorityOriginalNpcPlanningBudget.prototype.discard,
  budgetSnapshot = AuthorityOriginalNpcPlanningBudget.prototype.snapshot,
  budgetRestore = AuthorityOriginalNpcPlanningBudget.prototype.prepareRestore,
  budgetDispose = AuthorityOriginalNpcPlanningBudget.prototype.dispose
export const inventoryPcIdle = AuthorityOriginalPcMotion.prototype.assertCombatStandPose
export const pairNpcInputs = AuthorityOriginalNpcMotionInputs.prototype.assertBindings,
  prepareNpcMotion = AuthorityOriginalNpcMotion.prototype.prepareFinalizedWorld,
  stageNpcRotation = AuthorityOriginalNpcMotion.prototype.stageRotationStep,
  cleanupNpcRotation = AuthorityOriginalNpcMotion.prototype.stageRotationCleanup,
  hasNpcRotation = AuthorityOriginalNpcMotion.prototype.hasRotationDraftOperations,
  snapshotNpcMotion = AuthorityOriginalNpcMotion.prototype.idleCheckpointSnapshot,
  prepareNpcRegistration = AuthorityOriginalNpcMotion.prototype.prepareRegistrationBinding,
  prepareNpcRestore = AuthorityOriginalNpcMotion.prototype.prepareRestoreBinding,
  prepareNpcInputRegistration = AuthorityOriginalNpcMotionInputs.prototype.prepareRegistrationBinding,
  prepareNpcInputRestore = AuthorityOriginalNpcMotionInputs.prototype.prepareRestoreBinding,
  prepareNpcItemFlags = AuthorityOriginalNpcMotionInputs.prototype.prepareItemFlagsBinding,
  disposeNpcMotion = AuthorityOriginalNpcMotion.prototype.dispose
export function fail(detail: string): never {
  throw Object.assign(new Error('Original source spell world: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_SPELL_WORLD' })
}
export function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function sameStandaloneDeathCell(a: OriginalAnimationSavedCell, b: OriginalAnimationSavedCell): boolean {
  return (
    a.slot === b.slot &&
    a.generation === b.generation &&
    a.allocationSerial === b.allocationSerial &&
    a.lane === b.lane &&
    a.subject === b.subject
  )
}
export function actorAnimationSavedClock(input: unknown): Readonly<{ clockNative: number; pumpRemainder: number }> {
  check(input && typeof input === 'object' && !types.isProxy(input), 'saved Casting DATA required')
  const goals = Object.getOwnPropertyDescriptor(input, 'goals')
  check(
    goals &&
      Object.hasOwn(goals, 'value') &&
      goals.value &&
      typeof goals.value === 'object' &&
      !types.isProxy(goals.value),
    'saved Casting goals DATA required',
  )
  const clock = Object.getOwnPropertyDescriptor(goals.value, 'clockNative'),
    remainder = Object.getOwnPropertyDescriptor(goals.value, 'pumpRemainder')
  check(
    clock &&
      Object.hasOwn(clock, 'value') &&
      Number.isSafeInteger(clock.value) &&
      clock.value >= 0 &&
      remainder &&
      Object.hasOwn(remainder, 'value') &&
      Number.isInteger(remainder.value) &&
      remainder.value >= 0 &&
      remainder.value <= 4,
    'saved Casting clock scalar cells required',
  )
  return Object.freeze({ clockNative: clock.value as number, pumpRemainder: remainder.value as number })
}
export function readOriginalPcMotionWorldCheckpoint(input: unknown): OriginalPcMotionWorldCheckpoint {
  check(
    input !== null &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(input)),
    'plain coordinated PC motion checkpoint required',
  )
  const version = Object.getOwnPropertyDescriptor(input, 'version')
  check(version && Object.hasOwn(version, 'value'), 'PC checkpoint version DATA required')
  if (version.value === 3 || version.value === 4) {
    const keys = [
        'version',
        'turns',
        'motion',
        'stance',
        ...(version.value === 4 ? ['death', 'blood', 'bloodBodies'] : []),
      ],
      values = new Map<string, unknown>()
    check(Reflect.ownKeys(input).length === keys.length, 'exact stationary PC checkpoint fields required')
    for (const key of keys) {
      const d = Object.getOwnPropertyDescriptor(input, key)
      check(d && Object.hasOwn(d, 'value'), 'stationary PC checkpoint DATA required')
      values.set(key, d.value)
    }
    const death = version.value === 4 ? readOriginalPcDeathCheckpoint(values.get('death')) : undefined,
      turns = readOriginalSourcePcTurns(values.get('turns')),
      stance = readOriginalSourcePcCombatCheckpoint(values.get('stance'), death),
      motion = readOriginalPcMotionIdleCheckpoint(values.get('motion'))
    if (death) {
      check(
        !turns.length &&
          death.actorId === motion.sourcePath &&
          death.fallOrigin === null &&
          (!death.goal || death.goal.initialData.knownWords[30] === 7) &&
          ((death.currentAid >>> 6) & 31) === (death.aidBound ? 7 : 0) &&
          (death.result.outcome === 'vetoed' || stance.flags === 0),
        'standalone checkpoint requires its exclusive electrical death body',
      )
      const blood = readOriginalBloodGoalCheckpoints(values.get('blood'), 1),
        bloodBodies =
          values.get('bloodBodies') === null ? null : readOriginalBloodBodiesCheckpoint(values.get('bloodBodies'))
      assertOriginalBloodGoalBodies(blood, bloodBodies)
      check(death.result.outcome !== 'vetoed' || !blood.length, 'Dying veto cannot retain death blood')
      check(
        bloodBodies?.bodies.every(
          body =>
            body.declaration.mapId === motion.mapId &&
            body.location[0] === motion.location[0] &&
            body.location[1] === motion.location[1],
        ) !== false,
        'standalone blood must belong to the death tile',
      )
      return animationFreeze({ version: 4, turns, stance, motion, death, blood, bloodBodies })
    }
    check(
      !turns.length || (!stance.fidgets.length && stance.flags === 0),
      'PC turn and combat idle must retain exclusive owners',
    )
    return animationFreeze({ version: 3, turns, stance, motion })
  }
  const keys = version.value === 2 ? ['version', 'motion', 'currentAid', 'turns'] : ['version', 'motion', 'currentAid'],
    values = new Map<string, unknown>()
  check(Reflect.ownKeys(input).length === keys.length, 'exact coordinated PC motion checkpoint fields required')
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(input, key)
    check(field && Object.hasOwn(field, 'value'), 'PC motion checkpoint DATA fields required')
    values.set(key, field.value)
  }
  check(values.get('version') === 1 || values.get('version') === 2, 'coordinated PC motion checkpoint version required')
  const turns = version.value === 2 ? readOriginalSourcePcTurns(values.get('turns')) : undefined
  check(!turns || turns.length === 1, 'version2 PC checkpoint requires its active turn')
  return Object.freeze({
    version: values.get('version') as 1 | 2,
    ...(turns ? { turns } : {}),
    motion: readOriginalPcMotionIdleCheckpoint(values.get('motion')),
    currentAid: readOriginalPcCurrentAidSnapshot(values.get('currentAid')),
  })
}

/** Compose real Source children without releasing their quarantine at the
 * common composer's early discard. Every tail cursor advances only on success. */
export function npcBindingGroup(
  children: readonly (PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void })[],
): (PreparedAuthorityOriginalSourceBinding & { finishPublication(): void }) | null {
  if (children.length === 0) return null
  const rows: (PreparedAuthorityOriginalSourceBinding & { finishPublication?(): void })[] = []
  for (let i = 0; i < children.length; i++) npcAppend(rows, children[i]!)
  let phase: 'prepared' | 'applied' | 'undone' | 'published' | 'complete' = 'prepared',
    started = 0,
    tail = 0,
    publicationTail = 0,
    undoNext: number | null = null,
    publishNext: number | null = null
  return animationFreeze({
    preflightApply() {
      check(phase === 'prepared' && started === 0, 'movement binding apply replay')
      for (let i = 0; i < rows.length; i++) rows[i]!.preflightApply()
    },
    apply() {
      check(phase === 'prepared' && started === 0, 'movement binding apply replay')
      for (let i = 0; i < rows.length; i++) {
        started = i + 1
        rows[i]!.apply()
      }
      phase = 'applied'
    },
    preflightRollback() {
      check((phase === 'prepared' || phase === 'applied') && publishNext === null, 'movement binding undo replay')
      for (let i = undoNext ?? started - 1; i >= 0; i--) rows[i]!.preflightRollback()
    },
    rollback() {
      check((phase === 'prepared' || phase === 'applied') && publishNext === null, 'movement binding rewind replay')
      if (undoNext === null) undoNext = started - 1
      while (undoNext >= 0) {
        rows[undoNext]!.rollback()
        undoNext--
      }
      phase = 'undone'
    },
    rollbackComplete() {
      check(phase === 'undone', 'movement binding requires outer rewind')
      while (tail < rows.length) {
        if (tail < started) rows[tail]!.rollbackComplete()
        else rows[tail]!.discard()
        tail++
      }
      phase = 'complete'
    },
    publish() {
      check(phase === 'applied', 'movement binding publication before apply')
      if (publishNext === null) publishNext = rows.length - 1
      while (publishNext >= 0) {
        rows[publishNext]!.publish()
        publishNext--
      }
      phase = 'published'
    },
    finishPublication() {
      check(phase === 'published', 'movement binding Source publication incomplete')
      while (publicationTail < rows.length) {
        rows[publicationTail]!.finishPublication?.()
        publicationTail++
      }
      phase = 'complete'
    },
    discard() {
      if (phase === 'undone' || phase === 'published' || phase === 'complete') return
      check(phase === 'prepared' && started === 0, 'rewind movement bindings before release')
      for (let i = rows.length - 1; i >= 0; i--) rows[i]!.discard()
      phase = 'complete'
    },
  })
}

/** Construct during genuine source load, before Script callbacks/publication.
 * Owns exactly Aid/Modifiers/Pool/Backend. Source catalogs, admission, canonical
 * Resources, Script owner, references and lights remain caller-owned. */

export interface OriginalNpcWitnessTrace {
  nativeStatusChanges: { before: number; after: number; revision: number }[]
  threats: {
    actor: string
    source: string
    state?: Readonly<{ mode: number; focus: string | null }>
    selectedMode?: number
    health: { id: string; current: number; maximum: number; rating: number }[]
    groups: { id: string; strength: number; level: number }[]
    flags: { before: number; after: number }[]
    scripts: number[]
    focus?: string | null
    complete?: boolean
  }[]
  perception: {
    kind: string
    observer: string
    subject: string
    result?: number
    fatiguePoints?: number
    maxFatigue?: number
    perception?: number
    direction?: number
    rotation?: number
    rayCost?: number
    rayBlocked?: boolean
  }[]
  witnessFields: { id: string; field: number; value: number }[]
  protection: { witness: string; subject: string; result: number }[]
}
/** Private wiring from an actual World release/projectile invocation. These
 * ports never leave the World and cannot grant a Source, Slot or writer role. */
export interface OriginalNpcWitnessScope {
  readonly source: AuthorityEntity
  readonly target: AuthorityEntity
  readonly read: AuthorityOriginalSourceAttackReadScope
  readonly validate: () => void
  readonly rows: Map<string, ReturnType<AuthorityRuntimeReferences['allocationRow']>>
  readonly entity: (id: string | null) => AuthorityEntity
  readonly field: (id: string | null, key: number) => number
  readonly location: (actor: AuthorityEntity) => Readonly<{ low: number; high: number }>
  readonly resources: (actor: AuthorityEntity) => ReturnType<typeof readAuthorityResourceActor>
  readonly links: (id: string | null) => ReturnType<typeof readOriginalSocialCombatLinks>
  readonly npcFlags: (id: string | null) => number
  readonly critterFlags2: (id: string | null) => number
  readonly withSocialChange: (body: () => void) => void
  readonly unavailable: (name: string) => (...args: unknown[]) => never
  readonly trace: OriginalNpcWitnessTrace
}

