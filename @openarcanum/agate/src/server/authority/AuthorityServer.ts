import { readOwnedRegistryGenerationMetadata, readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import { authorityProfile } from '../../shared/profiler/runtime'
import AuthoritySoundSchemes from './AuthoritySoundSchemes'
import { CooperativeFrame, runSynchronousFrame } from './CooperativeFrame'
import AuthorityOriginalAttackNative, { disposeAuthorityOriginalAttackNative } from './AuthorityOriginalAttackNative'
import AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import {
  readOriginalNativeCombatCheckpoint,
  type OriginalNativeCombatCheckpoint,
} from './OriginalNativeCombatCheckpoint'
import { validateOriginalPcDeathDecayQueue, type OriginalPcDeathCheckpoint } from './OriginalPcDeathCheckpoint'
import { validateOriginalNpcDeathQueues, type OriginalNpcDeathCheckpoint } from './OriginalNpcDeathCheckpoint'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import { captureAuthorityRosterVersion, type AuthorityRosterVersion } from './AuthorityRosterVersion'
const checkpointOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  checkpointOwnedRegistryGet = registryMapGet,
  sourceOwnedRegistryProperty = readOwnedRegistryProperty,
  sourceRegistryIsProxy = types.isProxy
import type { Socket } from 'socket.io'
import type {
  InventoryItem,
  ItemResult,
  GroundItem,
  ActorInventory,
  NativePublicationCensus,
} from './InventoryOwnership'
import {
  exactKeys,
  record,
  integer,
  validPosition,
  position,
  samePosition as same,
  errorCode,
  errorMessage,
  type AuthorityEntity,
  type ItemEntity,
  type ActorEntity,
  type AuthorityMap,
  type Position,
  type PendingUse,
  type OwnWrite,
  type Transaction,
  type Outcome,
  type UseResult,
} from './AuthorityTypes'
import path from 'node:path'
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { Server } from 'socket.io'
import type { UdpAuthorityServer } from '../../shared/network/UdpAuthorityTransport'
import Location from '../../shared/Location'
import Sector from '../../shared/map/Sector'
import DoorInteractions from './DoorInteractions'
import AuthorityCompanions from './AuthorityCompanions'
import AuthorityAi, {
  captureAuthorityAiActivity,
  readAuthorityAiActivity,
  readAuthorityAiOriginalFollowMainGoal,
  readOriginalFollowerDialogueInterruption,
  reviewItemAiRegistry,
  reviewContainerAiRegistry,
  reviewProjectileAiRegistry,
  reviewBloodAiRegistry,
  type AiRestoreMetadata,
  type PreparedWorldAiRestore,
  type PreparedOriginalFollowerRotation,
  type OriginalFollowerDialogueInterruption,
  type ManagedNpcPlacement,
} from './AuthorityAi'
import AiDoorActions from './AiDoorActions'
import OriginalPortalActions from './OriginalPortalActions'
import AuthorityNamedItemTransfers from './AuthorityNamedItemTransfers'
import AuthorityScripts, { type PreparedAuthorityRestore } from './AuthorityScripts'
import AuthorityOriginalActorMetadata, { type PreparedOriginalActorMetadata } from './AuthorityOriginalActorMetadata'
import AuthorityOriginalNearbyActors from './AuthorityOriginalNearbyActors'
import ScriptEngine, {
  assertScriptFinalizingDraft,
  readScriptFinalizingSpellEvents,
  readScriptFinalizingFatigueEvents,
  readScriptFinalizingCorpseDecayEvents,
  readScriptFinalizingCombatFocusEvents,
  readScriptFinalizingRestingEvents,
  readScriptFinalizingObjectLockEvents,
  type ScriptNativePlanningState,
  type PreparedScriptTransaction,
} from '../../shared/scripting/ScriptEngine'
import type {
  ScriptPresentation,
  ScriptTransactionDraft,
  ScriptFloatingSpeechRequest,
} from '../../shared/scripting/ScriptApi'
import {
  readOriginalFloatingSpeechConfig,
  type OriginalFloatingSpeechConfig,
  type OriginalFloatingSpeechState,
  type OriginalFloatingSpeechEnvelope,
} from '../../shared/render/OriginalFloatingSpeech'
import type AuthorityOriginalFloatingSpeech from './AuthorityOriginalFloatingSpeech'
import type AuthorityOriginalSpeechFacing from './AuthorityOriginalSpeechFacing'
import ContainerInteractions from './ContainerInteractions'
import GroundInteractions from './GroundInteractions'
import ConversationInteractions from './ConversationInteractions'
import OriginalConversations, { type OriginalConversationPage } from './OriginalConversations'
import OriginalConversationState, { type OriginalHealingServices } from './OriginalConversationState'
import OriginalCampaignState, { type OriginalCampaignHost } from './OriginalCampaignState'
import AuthorityOriginalFollowerAi, { assertAuthorityOriginalFollowerAiWorld } from './AuthorityOriginalFollowerAi'
import {
  loadOriginalCampaignContent,
  originalCampaignBasicSkill,
  type OriginalCampaignDefinition,
} from '../dialogue/OriginalCampaignContent'
import { loadOriginalWrittenContent, type OriginalWrittenContent } from './OriginalWrittenContent'
import type { ScriptWrittenKind, ScriptWrittenPresentation } from '../../shared/scripting/ScriptApi'
import { loadOriginalWrittenAssets, type OriginalWrittenAssets } from '../../shared/written/OriginalWrittenAssets'
import AuthorityOriginalNewspapers from './AuthorityOriginalNewspapers'
import AuthorityOriginalWrittenStarts, { type PreparedOriginalWrittenStarts } from './AuthorityOriginalWrittenStarts'
import AuthorityOriginalExpertiseEffects, {
  type PreparedOriginalExpertiseEffects,
} from './AuthorityOriginalExpertiseEffects'
import { loadOriginalExpertiseContent, type OriginalExpertiseContent } from './OriginalExpertiseContent'
import AuthorityOriginalSchematics from './AuthorityOriginalSchematics'
import {
  loadOriginalConversationContent,
  type OriginalConversationContent,
} from '../dialogue/OriginalConversationContent'
import {
  loadOriginalDialogueServiceContent,
  readOriginalDialogueServiceBasicSkillName,
  type OriginalDialogueServiceContent,
} from '../dialogue/OriginalDialogueServiceContent'
import type { PreparedScriptParticipant, ScriptCampaign } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import {
  parseCharacterSkillsRules,
  readCharacterSkillsState,
  readCharacterBasicTrainingView,
  isCharacterSkillId,
  type CharacterSkillId,
} from '../../shared/character/CharacterSkills'
import InventoryOwnership, {
  prepareOwnWrites,
  prepareExactWrites,
  readOwnershipTerrainFlags,
  type OwnershipTerrainFlags,
} from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityWholeItemTransfer, {
  isAuthorityNativeItemBatchRefusal,
  type AuthorityWholeItemTransferOptions,
} from './AuthorityWholeItemTransfer'
import AuthorityGold from './AuthorityGold'
import AuthorityAmmo, {
  bindAuthorityAmmoNativeOperations,
  assertAuthorityAmmoNativeMetadata,
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoItemProjection,
  readAuthorityAmmoActorProjection,
  activateAuthorityAmmoReferences,
  prepareAuthorityAmmoSavedChange,
  readAuthorityAmmoSavedChange,
  type PreparedAuthorityAmmoRestore,
  type AuthorityAmmoRestoreWeightContext,
  type AuthorityAmmoSavedChange,
} from './AuthorityAmmo'
import OriginalAmmoSource, { assertOriginalAmmoSourceNativeMetadata } from './OriginalAmmoSource'
import AuthorityOriginalMtAiCache from './AuthorityOriginalMtAiCache'
import AuthorityOriginalInventoryPresentation, {
  type OriginalInventoryPresentationEvent,
} from './AuthorityOriginalInventoryPresentation'
import AuthorityOriginalInventoryEffects from './AuthorityOriginalInventoryEffects'
import AuthorityOriginalAmmunitionNative, {
  beginAuthorityOriginalAmmunitionRetirement,
  type AuthorityOriginalAmmunitionRetirement,
} from './AuthorityOriginalAmmunitionNative'
import AuthorityItemTransactions, {
  prepareAuthorityProjectileWorldDelivery,
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from './AuthorityItemTransactions'
import OwnedGroundOrder from './OwnedGroundOrder'
import type Entity from '../../shared/entity/Entity'
import AuthorityItemBirths, {
  type PreparedItemBirthRestore,
  type PreparedItemBirthRestoreResources,
} from './AuthorityItemBirths'
import AuthorityContainerBirths, {
  type PreparedContainerBirthRestore,
  type PreparedContainerBirthRestoreResources,
} from './AuthorityContainerBirths'
import AuthorityNpcBirths, {
  readAuthorityNpcSpatialPlan,
  type PreparedNpcBirthResources,
  type PreparedNpcBirthWorld,
} from './AuthorityNpcBirths'
import AuthoritySourcePcScriptDamage from './AuthoritySourcePcScriptDamage'
import AuthoritySourceNpcScriptDamage, {
  assertAuthoritySourceNpcScriptDamageCoordinator,
  type AuthoritySourceNpcDamageOwners,
} from './AuthoritySourceNpcScriptDamage'
import AuthorityNativeNpcDamage, {
  assertAuthorityNativeNpcDamageCoordinator,
  healAuthorityNativeNpcHp,
  type AuthorityNativeNpcDamageOwners,
} from './AuthorityNativeNpcDamage'
import AuthoritySourceNpcResources, {
  assertAuthoritySourceNpcResourceCoordinator,
  healAuthoritySourceNpcResourceHp,
  damageAuthoritySourceNpcBody,
  type AuthoritySourceNpcResourceOwners,
} from './AuthoritySourceNpcResources'
import AuthorityNativeRunningFatigue, {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  type AuthorityNativeRunningFatigueOwners,
} from './AuthorityNativeRunningFatigue'
import AuthorityOriginalNpcAgenda, {
  advanceAuthorityOriginalNpcAgenda,
  disposeAuthorityOriginalNpcAgenda,
  isAuthorityOriginalNpcAgendaDraft,
  prepareAuthorityOriginalNpcAgendaRestore,
  releaseAuthorityOriginalNpcAgendaRestore,
  snapshotAuthorityOriginalNpcAgendaOwner,
  readAuthorityOriginalNpcAgendaOwnerDiagnostics,
  prepareAuthorityOriginalNpcAgendaOwnerDueCallback,
  type AuthorityOriginalNpcAgendaServerContext,
  type PreparedAuthorityOriginalNpcAgendaRestore,
  type AuthorityOriginalNpcAgendaSnapshot,
} from './AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaHostDiagnostics } from './AuthorityOriginalNpcAgendaHost'
import {
  loadOriginalMerchantInventory,
  type OriginalMerchantInventoryContent,
} from './OriginalMerchantInventoryContent'
import OriginalMerchantInventoryHost, {
  readOriginalItemSpellSource,
  reviewOriginalInventoryMetadataSupplier,
  reviewOriginalNpcInventoryItem,
  readOriginalNpcInventoryItemWeight,
  type OriginalFixedDaggerInventorySource,
} from './OriginalMerchantInventoryHost'
import { loadOriginalInventoryRecipes, type OriginalInventoryRecipeContent } from './OriginalInventoryRecipeContent'
import { loadOriginalAmmoBirthContent, type OriginalAmmoBirthContent } from './OriginalAmmoBirthContent'
import { loadOriginalMerchantBuyContent, type OriginalMerchantBuyContent } from './OriginalMerchantBuyContent'
import {
  loadOriginalItemBirthTerrains,
  captureOriginalRouteTerrainCatalog,
  assertOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainSlippery,
  readOriginalRouteTerrainAptitudeAdjustment,
  type OriginalItemBirthTerrains,
} from './OriginalItemBirthTerrain'
import { loadOriginalContainerBirthContent, type OriginalContainerBirthContent } from './OriginalContainerBirthContent'
import {
  loadOriginalGroundSources,
  originalGroundSourceMapIds,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import { captureOriginalGroundReferences, type OriginalGroundReferences } from './OriginalGroundReferences'
import {
  captureOriginalRuntimeReferences,
  captureOriginalRuntimeInitialRows,
  captureOriginalStaticTemporaryIds,
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeReferences,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import {
  captureOriginalSourceHistory,
  supportsOriginalSourceHistory,
  type OriginalSourceHistory,
} from './OriginalSourceHistory'
import AuthorityRuntimeReferences, {
  reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier,
  prepareAuthorityRuntimeReferenceRegistrationUniverse,
  withAuthorityRuntimeReferenceRegistrationUniverse,
  readAuthorityRuntimeReferenceCandidate,
  type PreparedRuntimeReferences,
} from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from './AuthoritySourceGroundOrder'
import { loadOriginalSelectedDetailContent, type OriginalSelectedDetailContent } from './OriginalSelectedDetailContent'
import { loadOriginalSelectedIconContent, type OriginalSelectedIconContent } from './OriginalSelectedIconContent'
import AuthorityStaticReferenceQueries from './AuthorityStaticReferenceQueries'
import AuthoritySpatialJournal from './AuthoritySpatialJournal'
import { captureAuthorityInitialSpatialOrder, type AuthorityInitialSpatialOrder } from './AuthorityInitialSpatialOrder'
import { captureAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from './AuthorityEditorSpatialOrder'
import type {
  AuthoritySpatialMove,
  AuthoritySpatialPose,
  PreparedAuthoritySpatialMoves,
} from './AuthoritySpatialOperations'
import type { AuthorityItemSpatialOperation, AuthorityItemSpatialPlan } from './AuthorityItemSpatialOperations'
import {
  callAuthorityReferenceSupplier,
  type captureAuthorityRegisteredReferenceUniverse,
  captureAuthorityRegisteredReferenceUniverseNative,
  captureAuthorityReferenceInitialWorld,
  captureAuthorityReferenceUniverse,
} from './AuthorityReferenceUniverse'
import AuthorityBloodBirths, {
  readAuthorityBloodRestoreImage,
  stageAuthorityBloodBirthRestore,
  snapshotAuthorityBloodBodies,
  type PreparedBloodBirthRestore,
  type PreparedBloodBirthRestoreResources,
  readAuthorityBloodWorldPlan,
  readAuthorityBloodPublicObjects,
  peekAuthorityCommittedBloodAid,
} from './AuthorityBloodBirths'
import {
  dispatchAuthorityOriginalNpcCombatFocus,
  validateAuthorityOriginalNpcDeathQueues,
  bindAuthorityOriginalBloodAnimationServer,
  dispatchAuthorityOriginalBloodDecay,
  discardAuthorityOriginalBloodDecay,
  validateAuthorityOriginalBloodDecayQueue,
  type AuthorityOriginalBloodAnimationServices,
} from './AuthorityOriginalSpellWorld'
import {
  readOriginalBloodArtFrame,
  loadOriginalBloodBirthContent,
  type OriginalBloodBirthContent,
} from './OriginalBloodBirthContent'
import { readAuthorityProjectileWorldPlan } from './AuthorityProjectileBirths'
import AuthorityProjectileBirths, {
  stageAuthorityProjectileBirthRestore,
  type PreparedProjectileBirthRestore,
  type PreparedProjectileBirthRestoreResources,
} from './AuthorityProjectileBirths'
import {
  loadOriginalProjectileBirthContent,
  type OriginalProjectileBirthContent,
} from './OriginalProjectileBirthContent'
import { loadOriginalProjectileArtContent, type OriginalProjectileArtContent } from './OriginalProjectileArtContent'
import { captureOriginalTileScriptContent, type OriginalTileScriptContent } from './OriginalTileScriptContent'
import AuthorityTileScripts from './AuthorityTileScripts'
import AuthoritySectorScripts from './AuthoritySectorScripts'
import AuthorityFollowerNewSector from './AuthorityFollowerNewSector'
import AuthorityPositionTerrain from './AuthorityPositionTerrain'
import AuthorityTownmaps from './AuthorityTownmaps'
import AuthorityObjectLights, {
  type ObjectLightPopulationOperation,
  type ObjectLightSourceFrameOperation,
} from './AuthorityObjectLights'
import AuthorityObjectLightSeeds from './AuthorityObjectLightSeeds'
import { loadOriginalMapLightingContent, type OriginalMapLightingContent } from './OriginalMapLightingContent'
import { executeAuthorityPositionScripts, type AuthorityPositionScriptMode } from './AuthorityPositionScripts'
import AuthorityCritterTerrainState from './AuthorityCritterTerrainState'
import AuthorityNativeItemPublication, {
  NativeItemAudienceLimitError,
  nativeItemTemplateDeclaration,
  type NativeItemTemplateDefinition,
  type NativeItemPublicationRecord,
} from './AuthorityNativeItemPublication'
import AuthorityNativeContainerPublication, {
  NativeContainerAudienceLimitError,
  nativeContainerTemplateDeclaration,
  type NativeContainerTemplateDefinition,
  type NativeContainerPublicationRecord,
} from './AuthorityNativeContainerPublication'
import AuthorityNativeBloodPublication, {
  NativeBloodAudienceLimitError,
  nativeBloodTemplateDeclaration,
  type NativeBloodTemplateDefinition,
  type NativeBloodPublicationRecord,
} from './AuthorityNativeBloodPublication'
import AuthorityOriginalStockGeneration from './AuthorityOriginalStockGeneration'
import AuthorityOriginalStockRefresh from './AuthorityOriginalStockRefresh'
import AuthorityOriginalMerchants from './AuthorityOriginalMerchants'
import {
  initializeOriginalBirthPrototypes,
  type OriginalBirthPrototypeInitialization,
} from './OriginalInventoryRecipePrototypes'
import type { OriginalGeneratorContext } from './OriginalGenerator'
import OriginalCalendar, {
  loadOriginalCalendar,
  originalDateTimeHour,
  readOriginalCalendarDateTimeAtElapsed,
  type PreparedOriginalCalendar,
} from './OriginalCalendar'
import OriginalStartingInventory, { type PreparedOriginalStartingInventory } from './OriginalStartingInventory'
import Manager, { type InitialSpatialAcquisition } from '../../shared/entity/Manager'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import AuthorityEquipment from './AuthorityEquipment'
import { readOriginalFixedWeaponAttack, type OriginalSourceWeaponAttackFacts } from './OriginalSourceWeaponAttack'
import AuthorityCombat from './AuthorityCombat'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceFinalizingActor,
  isAuthorityResourceEffectRecoveryRequest,
  isAuthorityResourceHealingRecoveryRequest,
  type PreparedAuthorityResources,
} from './AuthorityResources'
import { validateOriginalFatigueQueue, ORIGINAL_FATIGUE_RECOVERY_DELAY_MS } from '../combat/OriginalFatigue'
import { validateOriginalRestingQueue, ORIGINAL_RESTING_DELAY_MS } from '../combat/OriginalResting'
import {
  loadOriginalItemSpellContent,
  assertOriginalItemSpellContent,
  readOriginalArmorHitSpell,
  type OriginalItemSpellContent,
} from './OriginalItemSpellContent'
import { loadOriginalSpellGoalContent, type OriginalSpellGoalContent } from './OriginalSpellGoalContent'
import AuthorityOriginalSpellRuns, {
  validateAuthorityOriginalSpellTimerQueue,
  type AuthorityOriginalSpellRun,
  type PreparedAuthorityOriginalSpellRunRestore,
} from './AuthorityOriginalSpellRuns'
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalTimedComponentRunOwner,
  dispatchAuthorityOriginalTimedInterrupt,
  snapshotAuthorityOriginalNativeCasting,
  assertAuthorityOriginalCastingSourceGoalPolicy,
  assertAuthorityOriginalCastingSourceBindingMetadata,
} from './AuthorityOriginalSpellCasting'
import AuthorityEditorSpellAdmissionWorld, {
  captureAuthorityEditorSpellSourceBaseline,
  type AuthorityEditorSpellSourceBaseline,
} from './AuthorityEditorSpellAdmissionWorld'
import {
  type AuthoritySpellAdmissionWorld,
  authoritySpellRangeAllows,
  authoritySpellRayAllows,
} from './AuthoritySpellAdmissionWorld'
import AuthorityOriginalSelfSpellAdmissionWorld from './AuthorityOriginalSelfSpellAdmissionWorld'
import AuthorityOwnedItemSpellBackend from './AuthorityOwnedItemSpellBackend'
import AuthorityMagicTech from './AuthorityMagicTech'
import { loadOriginalPotionContent, type OriginalPotionContent } from './OriginalPotionContent'
import OriginalPotionInventoryProfile from './OriginalPotionInventoryProfile'
import { loadOwnedInventoryGeometry, type OwnedInventoryGeometry } from './OwnedInventoryGeometry'
import AuthorityScriptEyeCandy from './AuthorityScriptEyeCandy'
import type { LightProjection } from '../../shared/render/LightProjection'
import AuthoritySpellEyeCandy from './AuthoritySpellEyeCandy'
import AuthorityEyeCandyPool, { snapshotAuthorityOriginalOverlayWords } from './AuthorityEyeCandyPool'
import {
  snapshotAuthorityOriginalNativeCombat,
  bindAuthorityOriginalSourceAttack,
  readAuthorityOriginalAttackSearchBudget,
  assertAuthorityOriginalSourceAttackNativeMetadata,
} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalSpellWorld, {
  hasAuthorityOriginalSourceRetainedNpcPickupTarget,
  prepareAuthorityOriginalSourceRegistrationPrefix,
  completeAuthorityOriginalSourceRegistrationPrefix,
  withAuthorityOriginalSourceRegistrationSuppliers,
  bindAuthorityOriginalSourceRegistrationReferences,
  disposeAuthorityOriginalSourceRegistrationPrefix,
  type AuthorityOriginalSourceRegistrationPrefix,
  prepareAuthorityOriginalNpcRunCaptureFinalizedWorld,
  prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld,
  withAuthorityOriginalNpcRunCapturedUniverse,
  withAuthorityOriginalNpcRunCaptureSuppliers,
  retireAuthorityOriginalPickupCounter,
  type PreparedAuthorityOriginalNpcQueuedWorld,
  stageAuthorityOriginalAnimationClock,
  iterateAuthorityOriginalAnimationScheduler,
  prepareAuthorityOriginalAnimationFinalizedWorld,
  snapshotAuthorityOriginalAnimationScheduler,
  readAuthorityOriginalAnimationView,
  readAuthorityOriginalNpcRunCasting,
} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalPcMotion, { type OriginalPcMotionFrameResult } from './AuthorityOriginalPcMotion'
import AuthorityOriginalNpcMotion, {
  readOriginalNpcMotionIdleCheckpoint,
  readAuthorityOriginalNpcCurrentAid,
  type OriginalNpcMotionIdleCheckpoint,
  readOriginalNpcMotionQueuedCheckpoint,
  type OriginalNpcMotionQueuedCheckpoint,
} from './AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  readAuthorityOriginalNpcMotionInputs,
  captureOriginalNpcMotionInputSourceBaseline,
  type OriginalNpcMotionInputSourceBaseline,
} from './AuthorityOriginalNpcMotionInputs'
import AuthorityOriginalNpcPlannerInputs from './AuthorityOriginalNpcPlannerInputs'
import AuthorityOriginalNpcRouteWorld, {
  bindAuthorityOriginalNpcRoutePlanningServer,
  bindAuthorityOriginalNpcRoutePlanningGroundRewind,
  type AuthorityOriginalNpcRouteWorldOptions,
} from './AuthorityOriginalNpcRouteWorld'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningOwn as planningOwn,
  readAuthorityRawPlanningField as planningField,
  readAuthorityRawPlanningMap as planningMap,
  readAuthorityRawPlanningArray as planningArray,
  pinAuthorityRawPlanningAccessor as planningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import {
  readOriginalNpcRunSharedSnapshot,
  bindAuthorityOriginalNpcPickupEquipment,
  readAuthorityOriginalNpcPickupEffectOperand,
  reviewAuthorityOriginalNpcPickupEffectSupplier,
  readAuthorityOriginalNpcRunPickupEffect,
  type AuthorityOriginalNpcPickupEffect,
  type AuthorityOriginalNpcPickupEffectOperand,
} from './AuthorityOriginalNpcRunQueue'
import type { PreparedAuthorityOriginalActorAnimation } from './AuthorityOriginalActorAnimation'
import type { AuthorityOriginalNpcRunQueueOptions } from './AuthorityOriginalNpcRunQueue'
import AuthorityOriginalNpcAnimationPump, {
  ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY,
  assertAuthorityOriginalNpcAnimationPumpCanDispose,
} from './AuthorityOriginalNpcAnimationPump'
import { readOriginalNpcMovementSnapshot, type OriginalNpcMovementSnapshot } from './OriginalNpcMovementCheckpoint'
import AuthorityOriginalNpcScriptMovement, {
  runAuthorityOriginalNpcScriptMovement,
  disposeAuthorityOriginalNpcScriptMovement,
  type AuthorityOriginalNpcScriptMovementOwners,
  type AuthorityOriginalNpcScriptMovementRoot,
} from './AuthorityOriginalNpcScriptMovement'
import AuthorityOriginalNpcEquipment, {
  checkAuthorityOriginalNpcEquipmentInsertion,
  reviewAuthorityOriginalNpcEquipmentInsertion,
  completeAuthorityOriginalNpcEquipmentInsertion,
  disposeAuthorityOriginalNpcEquipment,
  prepareAuthorityOriginalNpcEquipmentOwnershipRestore,
  releaseAuthorityOriginalNpcEquipmentOwnershipRestore,
  type AuthorityOriginalNpcEquipmentServerContext,
  type AuthorityOriginalNpcEquipmentOwnershipRestore,
  stageDirtyAuthorityOriginalNpcEquipment,
  isAuthorityOriginalNpcEquipmentDraft,
  assertAuthorityOriginalNpcEquipmentMaintenancePlan,
} from './AuthorityOriginalNpcEquipment'
import {
  captureOriginalNpcEquipmentContent,
  assertOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
} from './OriginalNpcEquipmentContent'
import {
  loadOriginalWeaponEyeCandyContent,
  assertOriginalWeaponEyeCandyContent,
  readOriginalWeaponEyeCandyEntry,
  type OriginalWeaponEyeCandyContent,
} from './OriginalWeaponEyeCandyContent'
import {
  loadCapturedOriginalAnimEyeCandyContent,
  assertOriginalAnimEyeCandyContent,
  type OriginalAnimEyeCandyContent,
} from './OriginalAnimEyeCandyContent'
import {
  captureOriginalSourceAttackMotionContentReader,
  loadOriginalSourceAttackMotionContent,
  bindOriginalSourceAttackMotionContent,
  assertOriginalSourceAttackMotionContentInitialBindings,
  type OriginalSourceAttackMotionContent,
} from './OriginalSourceAttackMotionContent'
import {
  loadOriginalPortalArtContent,
  readOriginalPortalArtInfo,
  type OriginalPortalArtContent,
} from './OriginalPortalArtContent'
import AuthorityOriginalNpcHealSkill from './AuthorityOriginalNpcHealSkill'
import {
  readOriginalNpcHealingModule,
  readOriginalNpcHealingDescriptor,
  type OriginalNpcHealingModule,
} from './OriginalNpcHealingModule'
import {
  loadOriginalNpcHealingInventoryArt,
  type OriginalNpcHealingInventoryArt,
} from './OriginalNpcHealingInventoryArt'
import { originalNpcHealingGoldGrid, type OriginalNpcHealingGoldGrid } from './OriginalNpcHealingGoldGrid'
import { originalNativeNpcGoldGrid, type OriginalNativeNpcGoldGrid } from './OriginalNativeNpcGoldGrid'
import AuthorityOriginalNpcHealingAnimation, {
  type OriginalNpcHealingAnimationSourceHost,
  type OriginalNpcHealingCheckpointRestoreContext,
} from './AuthorityOriginalNpcHealingAnimation'
import AuthorityRenderState from './AuthorityRenderState'
import {
  captureOriginalNpcHealingAnimationContentReader,
  loadOriginalNpcHealingAnimationContent,
  type OriginalNpcHealingAnimationContent,
  assertOriginalNpcHealingAnimationContentBindings,
  readOriginalNpcHealingAnimationWord,
  validateOriginalNpcHealingAnimationWord,
  withOriginalNpcHealingAnimationAction,
  withOriginalNpcHealingAnimationFrame,
  withOriginalNpcHealingAnimationRotation,
} from './OriginalNpcHealingAnimationContent'
import type { OriginalNpcHealingBindings } from './OriginalNpcHealingInputs'
import {
  captureOriginalNpcMotionContentReader,
  loadOriginalNpcMotionContent,
  assertOriginalNpcMotionStandingWord,
  type OriginalNpcMotionContent,
  type OriginalNpcMotionContentReader,
} from './OriginalNpcMotionContent'
import type AuthorityOriginalItemSpellBackend from './AuthorityOriginalItemSpellBackend'
import {
  readAuthorityOriginalAttackPlanningOwners,
  assertAuthorityOriginalSourceAttackSceneryGoalPolicy,
  peekAuthorityOriginalSourceAttackPose,
  hasAuthorityOriginalAttackPresentation,
  prepareAuthorityOriginalProjectileRegistration,
  prepareAuthorityOriginalProjectileBindings,
  type AuthorityOriginalProjectileRegistration,
} from './AuthorityOriginalSpellWorld'
import {
  loadOriginalSpellEyeCandyContent,
  assertOriginalElectricalShieldEmptyEyeCandy,
  type OriginalSpellEyeCandyContent,
} from './OriginalSpellEyeCandyContent'
import { loadOriginalScriptEyeCandyContent, type OriginalScriptEyeCandyContent } from './OriginalScriptEyeCandyContent'
import AuthorityOriginalPcCorpse, { type AuthorityPcCorpseServices } from './AuthorityOriginalPcCorpse'
import {
  readOriginalPcCorpseCheckpoint,
  validateOriginalPcCorpseDeath,
  type OriginalPcCorpseCheckpoint,
} from './OriginalPcCorpseCheckpoint'
import AuthorityOriginalNpcCorpse, {
  readAuthorityNpcCorpseOperation,
  type AuthorityNpcCorpseServices,
} from './AuthorityOriginalNpcCorpse'
import AuthorityOriginalNpcDestruction, {
  readAuthorityNpcDestructionOperation,
  readAuthorityNpcDirectPhysicalExpected as readNpcDirectPhysicalExpected,
  type AuthorityNpcDestructionServices,
} from './AuthorityOriginalNpcDestruction'
import {
  readOriginalNpcCorpseCheckpoint,
  validateOriginalNpcCorpseDeath,
  type OriginalNpcCorpseCheckpoint,
} from './OriginalNpcCorpseCheckpoint'
import AuthorityOriginalItemDecay, { originalItemDecayGameSeconds } from './AuthorityOriginalItemDecay'
import { captureOriginalObjectLockContent, type OriginalObjectLockContent } from './OriginalObjectLockContent'
import AuthoritySourceObjectLocks, { sourceObjectLocksIdentity } from './AuthoritySourceObjectLocks'
import AuthorityNativeContainerInventory from './AuthorityNativeContainerInventory'
import AuthorityDraftGroundQueries from './AuthorityDraftGroundQueries'
import AuthorityGoldGroundTransfers from './AuthorityGoldGroundTransfers'
import AuthorityJunkPileMaintenance from './AuthorityJunkPileMaintenance'
import AuthorityWholeItemDrop from './AuthorityWholeItemDrop'
import { loadItemDisplayCatalog } from './ItemDisplayCatalog'
import {
  loadOriginalObjectDescriptionContent,
  describeOriginalObject,
  ORIGINAL_OBJECT_DESCRIPTION_LIMITS,
  type OriginalObjectDescriptionContent,
} from './OriginalObjectDescription'
import type CheckpointStore from './CheckpointStore'
import MultiSlotCheckpointStore, {
  AUTOSAVE_SLOT,
  DEFAULT_CHECKPOINT_SLOT,
  isValidCheckpointSlot,
  normalizeCheckpointSlot,
} from './MultiSlotCheckpointStore'
import {
  createDedicatedHostPolicy,
  type DedicatedHostPolicy,
  type DedicatedHostPolicyInput,
} from './DedicatedHostPolicy'
import { MasterDirectoryPublisher } from './MasterDirectoryPublisher'
import { MasterTicketVerifier } from './MasterTicketVerifier'
import MultiplayerSessionRegistry, {
  validateChatText,
  type ChatChannel,
  type PlayerSessionRecord,
} from './MultiplayerSessionRegistry'
import { ActorSessionStateStore, type ActorSessionStoreCheckpoint } from './ActorSessionStateStore'
import BetaGameplayRuntime, {
  isBetaCommandType,
  type BetaAuthoritativeMapEntitySeed,
  type BetaGameplayCheckpoint,
} from './BetaGameplayRuntime'
import { parseModuleManifest, resolveModuleLoadOrder, type ModuleManifest } from '../../shared/modules/ModuleManifest'
import { resolveUnifiedRulesProfile, type UnifiedRulesProfile } from './UnifiedRulesProfile'
import { parseTravelRules, type TravelRules } from '../../shared/travel/Travel'
import { preparePartyPlacement, type PartyPlacementRow, type PreparedPartyPlacement } from './AuthorityPartyPlacement'
import AuthorityTravel from './AuthorityTravel'
import type { PartySnapshot } from './PartyMembership'
import { originalFollowerDirection, type OriginalFollowerOrder } from './OriginalFollowerPolicy'
import CorpseInteractions, { type CorpseInteractionServices } from './CorpseInteractions'
import ScriptUseInteractions from './ScriptUseInteractions'
import {
  captureContentIdentity,
  readCapturedContentJson,
  CHECKPOINT_RULES_VERSION as RULES_VERSION,
} from './ContentIdentity'
import AuthorityDialogueItemGifts from './AuthorityDialogueItemGifts'
import {
  ACTOR_ID,
  DEFAULT_MAP,
  DEFAULT_STEP_DURATION_MS,
  PC_WALK_MAX_FRAMES,
  PROTOCOL_VERSION,
  checkpointError,
  npcPlanningCheck,
  npcPlanningFreeze,
  npcPlanningMapGet,
  npcPlanningSetDelete,
  npcPlanningWeakDelete,
  npcPlanningWeakGet,
  npcRouteDiagApply,
  npcWorldOwner,
  pcHasTravel,
  pcWalkFrame,
  pcWalkPose,
  pcWorldOwner,
  tokenMatches,
  validateMapId,
  type AmmoNativeStartupContext,
  type AttackPlanningFactory,
  type AttackPlanningServices,
  type AttributeCommand,
  type AuthorityAmmoNativeServerContext,
  type AuthorityAmmoNativeServerOwners,
  type AuthorityAssetLoader,
  type AuthorityCore,
  type AuthorityNpcRouteRevisionDiagnostics,
  type AuthorityOptions,
  type AuthorityServerAttackPlanningOwners,
  type AuthorityServerAttackPlanningServices,
  type AuthorityServerNpcPlanningServiceOwners,
  type AuthorityServerNpcPlanningServices,
  type AuthorityServerPcPlanningOwners,
  type AuthorityServerPcPlanningServices,
  type BuyMerchantCommand,
  type ChatCommand,
  type CheckpointCandidate,
  type CheckpointStatus,
  type CloseConversationCommand,
  type CloseMerchantCommand,
  type CombatCommand,
  type Command,
  type CommandBase,
  type CommandSocket,
  type CompanionOrderCommand,
  type CraftCommand,
  type CreationCommand,
  type DeleteSaveCommand,
  type DisciplineCommand,
  type EquipmentCommand,
  type ExamineCommand,
  type GroundCommand,
  type HeadlessEngine,
  type HeadlessWorld,
  type ItemUseCommand,
  type LastCommand,
  type Logger,
  type ModerationCommand,
  type Movement,
  type NativeCombatCheckpoint,
  type NativeCombatRuntime,
  type NpcCapturedReview,
  type NpcMovementAsset,
  type NpcMovementFactory,
  type NpcMovementRuntime,
  type NpcPickupEffectExecution,
  type NpcPickupEffectRecord,
  type NpcPickupStage,
  type NpcPlanningFactoryBinding,
  type NpcPlanningServices,
  type PartyAiDraft,
  type PcLocationPlanningFactory,
  type PcPlanningServices,
  type PendingItemUse,
  type PendingUseKind,
  type PlainCommand,
  type PreparedNpcMovementWorld,
  type PublicLightFrameContext,
  type ReplyCommand,
  type ResolvedOptions,
  type SellMerchantCommand,
  type SkillCommand,
  type TargetCommand,
  type TownmapCommand,
  type TransferCommand,
  type TravelCommand,
} from './authority-server/support'
import {
  bindAuthorityServerPrototype,
  applyIndependentNpcMelee,
  assertNpcRouteSourceServerPolicy,
  attackPlanningAssert,
  corpseInteractionFactory,
  corpseInteractionServices,
  nativeDialogueVicinityServices,
  nativeNpcDamageOwnersRead,
  npcPlanningAssert,
  pcAttackRequestServices,
  pcPlanningServicesAssert,
  pcStrikeCleanupServices,
  pcStrikeServices,
  readSpeechFacingOwners,
  sourceAttackFactoryApply,
  sourceAttackFactoryMetadata,
  sourceAttackFactoryRead,
  sourceAttackTargetMetadataRead,
  sourceDialogueVicinityServices,
  type AuthorityOriginalSourceAttackFactoryOwners,
  type AuthorityOriginalSpeechFacingOwners,
} from './authority-server/tail-helpers'
export * from './authority-server/tail-helpers'
import * as _M from './authority-server/methods-index'
export {
  CHECKPOINT_SCHEMA_VERSION,
  DEFAULT_MAP,
  PROTOCOL_VERSION,
  type AuthorityAmmoNativeServerContext,
  type AuthorityAmmoNativeServerOwners,
  type AuthorityNpcRouteRevisionDiagnostics,
  type AuthorityOptions,
  type AuthorityServerAttackPlanningOwners,
  type AuthorityServerAttackPlanningServices,
  type AuthorityServerNpcPlanningServiceOwners,
  type AuthorityServerNpcPlanningServices,
  type AuthorityServerPcPlanningOwners,
  type AuthorityServerPcPlanningServices,
} from './authority-server/support'

export class AuthorityServer {
  soundSchemes?: AuthoritySoundSchemes
  sectorSoundContent?: OriginalTileScriptContent
  soundOwners = new WeakSet<object>()
  readonly _p_authenticatedDialogueOwners = new WeakSet<Socket>()
  _p_sourceDialogueReading = false
  _p_pcCombatFactory: Readonly<{
    soundPresentation: 'server-muted-v1'
    world: AuthorityOriginalSpellWorld
    hostWorld: HeadlessWorld
    manager: Manager
    maps: AuthorityServer['maps']
    map: AuthorityMap
    player: ActorEntity
    scripts: AuthorityScripts
    resources: AuthorityResources
    references: AuthorityRuntimeReferences
    ownership: InventoryOwnership
    ground: AuthoritySourceGroundOrder
    spatial: AuthoritySpatialJournal
    terrains: OriginalItemBirthTerrains | null
    terrain: ReturnType<typeof captureOriginalRouteTerrainCatalog> | null
    experienceSeeds: readonly Readonly<{ actor: AuthorityEntity; metadata: OriginalNpcEquipmentContent }>[]
  }> | null = null
  _p_sourceDialogueVicinityFactory: Readonly<{
    world: AuthorityOriginalSpellWorld
    hostWorld: HeadlessWorld
    manager: Manager
    map: AuthorityMap
    player: ActorEntity
    scripts: AuthorityScripts
    resources: AuthorityResources
    references: AuthorityRuntimeReferences
    ground: AuthoritySourceGroundOrder
    queries: AuthorityStaticReferenceQueries
  }> | null = null
  readonly _p_dialogueConnections = new Map<Socket, { readonly id: string; sequence: number }>()
  readonly _p_pendingScriptedDialogues: {
    socket: Socket
    connection: { readonly id: string; sequence: number }
    owner: OriginalConversations
    map: AuthorityMap
    world: HeadlessWorld
    scripts: AuthorityScripts
    actor: AuthorityEntity
    scriptEpoch: number
    mapEpoch: number
    page: OriginalConversationPage
  }[] = []
  lastSoundScheme?: {
    epoch: number
    mapId: string
    effect: Extract<ScriptPresentation, { type: 'sound-scheme' }>
  }
  soundSchemeProjection(audience?: object) { return _M._m_soundSchemeProjection(this, audience) }

  declare options: ResolvedOptions
  stepDurationMs = DEFAULT_STEP_DURATION_MS
  betaRunMode = false
  readonly _p_explicitTickMs: boolean
  declare mapId: string
  declare ownerToken: string
  declare observerToken: string
  declare mutationRevision: number
  declare revision: number
  declare lastCommandId: number
  declare lastCommand: LastCommand | null
  declare movement: Movement | null
  /** Command bookkeeping only; physical state and completion belong to World. */
  sourcePcMoveCommand: Readonly<{
    id: number
    target: Readonly<Position>
    key: ReturnType<AuthorityOriginalSpellWorld['pcMoveStatus']>[number]['cell']['key']
  }> | null = null
  declare timer: NodeJS.Timeout | null
  declare stopped: boolean
  declare started: boolean
  declare _stopPromise: Promise<void> | null
  _p_cooperativeFrame = new CooperativeFrame()
  declare checkpointBusy: boolean
  declare checkpointState: CheckpointStatus
  declare paused: boolean
  declare pausedAt: number | null
  declare previousAGate: AuthorityCore | undefined
  declare previousLog: Logger | undefined
  declare previousErrorLog: Logger | undefined
  declare core: AuthorityCore
  declare assetLoader: AuthorityAssetLoader
  declare hostPolicy: DedicatedHostPolicy
  declare saveSlots: MultiSlotCheckpointStore
  declare sessions: MultiplayerSessionRegistry
  declare actorStates: ActorSessionStateStore
  declare betaRuntime: BetaGameplayRuntime
  moduleManifest: ModuleManifest | null = null
  moduleManifestHash: string | null = null
  unifiedRules: UnifiedRulesProfile = resolveUnifiedRulesProfile(null)
  readonly _p_guestLastCommand = new Map<string, LastCommand>()
  _p_masterPublisher: MasterDirectoryPublisher | null = null
  _p_masterTicketVerifier: MasterTicketVerifier | null = null
  _p_shutdownSaveDoc: unknown = null
  declare checkpointStore: CheckpointStore
  declare engine: HeadlessEngine
  declare world: HeadlessWorld
  declare map: AuthorityMap
  readonly maps = new Map<string, AuthorityMap>()
  readonly ais = new Map<string, AuthorityAi>()
  readonly aiDoorServices = new Map<string, AiDoorActions>()
  readonly partyDrafts = new WeakMap<ScriptTransactionDraft, PartyAiDraft>()
  declare travelRules: TravelRules | null
  declare travel: AuthorityTravel | null
  declare scriptedUse: ScriptUseInteractions
  mapEpoch = 1
  declare doors: DoorInteractions
  originalPortals: OriginalPortalActions | null = null
  declare containers: ContainerInteractions
  declare ownership: InventoryOwnership
  gold: AuthorityGold | null = null
  ammunition: AuthorityAmmo | null = null
  bloodBirths: AuthorityBloodBirths | null = null
  projectileBirths: AuthorityProjectileBirths | null = null
  ammunitionSource: OriginalAmmoSource | null = null
  _p_ammoNativeContext: AmmoNativeStartupContext | null = null
  _p_ammoNativeService: AuthorityOriginalAmmunitionNative | null = null
  _p_ammoNativeCache: AuthorityOriginalMtAiCache | null = null
  _p_ammoNativeJournal: AuthorityOriginalInventoryPresentation | null = null
  _p_ammoNativeEffects: AuthorityOriginalInventoryEffects | null = null
  itemBirths: AuthorityItemBirths | null = null
  containerBirths: AuthorityContainerBirths | null = null
  groundOrder: OwnedGroundOrder | null = null
  nativeItemTransfers: AuthorityWholeItemTransfer | null = null
  namedItemTransfers: AuthorityNamedItemTransfers | null = null
  dialogueItemGifts: AuthorityDialogueItemGifts | null = null
  stockGeneration: AuthorityOriginalStockGeneration | null = null
  stockRefresh: AuthorityOriginalStockRefresh | null = null
  merchants: AuthorityOriginalMerchants | null = null
  prepareNpcConversations:
    | ((
        world: PreparedNpcBirthWorld,
        bindings?: PreparedAuthorityRestore['transaction']['candidate']['attachments'],
      ) => PreparedScriptParticipant | undefined)
    | null = null
  itemTransactions: AuthorityItemTransactions | null = null
  npcBirths: AuthorityNpcBirths | null = null
  calendar: OriginalCalendar | null = null
  generatorContext: ((clockGameMs: number) => OriginalGeneratorContext) | null = null
  startingInventory: OriginalStartingInventory | null = null
  startingInventoryPending: PreparedOriginalStartingInventory | null = null
  loadingWorld: Promise<void> | null = null
  readonly startupAbort = new AbortController()
  declare items: AuthorityItemLifecycle
  declare ground: GroundInteractions
  declare progression: CharacterProgression
  declare conversations: ConversationInteractions
  originalConversations: OriginalConversations | null = null
  originalSocial: OriginalConversationState | null = null
  _p_followerAi: AuthorityOriginalFollowerAi | null = null
  readonly _p_followerStandingArt = new Map<
    string,
    Readonly<{
      metadata: OriginalNpcEquipmentContent
      content: import('./OriginalNpcRotationArtContent').OriginalNpcRotationArtContent
    }>
  >()
  originalActorMetadata: AuthorityOriginalActorMetadata | null = null
  originalNearbyActors: AuthorityOriginalNearbyActors | null = null
  originalCampaign: OriginalCampaignState | null = null
  originalNewspapers: AuthorityOriginalNewspapers | null = null
  _p_writtenStarts: AuthorityOriginalWrittenStarts | null = null
  _p_expertiseEffects: AuthorityOriginalExpertiseEffects | null = null
  _p_schematics: AuthorityOriginalSchematics | null = null
  expertiseContent: OriginalExpertiseContent | null = null
  writtenContent: OriginalWrittenContent | null = null
  writtenAssets: OriginalWrittenAssets | null = null
  originalCampaignContent: OriginalCampaignDefinition | null = null
  merchantInventoryContent: OriginalMerchantInventoryContent | null = null
  merchantInventoryHost: OriginalMerchantInventoryHost | null = null
  // The explicit module selects Source facts only. Public H remains disabled
  // until the separate active goal/ART queue owner is actually joined.
  _p_npcHealingSource: Readonly<
    Omit<OriginalNpcHealingBindings, 'scripts' | 'ownership'> & {
      module: OriginalNpcHealingModule
      inventoryArt: OriginalNpcHealingInventoryArt
      animation: OriginalNpcHealingAnimationContent
    }
  > | null = null
  _p_npcHealingGrid: OriginalNpcHealingGoldGrid | null = null
  _p_npcHealingBackend: AuthorityOriginalNpcHealSkill | null = null
  static readonly _p_healingSourceOffset = AuthorityServer.prototype.sourceScreenOffset
  static readonly _p_healingServiceRequest = AuthorityServer.prototype.stageNpcHealingSkill
  static readonly _p_healingLoadedObjects = AuthorityServer.prototype.originalLoadedObjectsAt
  _p_npcHealingQueue: AuthorityOriginalNpcHealingAnimation | null = null
  _p_npcHealingRender: AuthorityRenderState | null = null
  _p_npcHealingValidate: ((draft?: ScriptTransactionDraft) => void) | null = null
  _p_npcHealingEpochs: { mapEpoch: number; scriptEpoch: number } | null = null
  _p_npcHealingBodyRevision = 0
  _p_npcHealingBodyWork: {
    draft: ScriptTransactionDraft
    beforeRevision: number
    afterRevision: number
    beforeRender: number
    afterRender: number
    guardApplied: boolean
    phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published'
  } | null = null
  potionContent: OriginalPotionContent | null = null
  potionInventory: OriginalPotionInventoryProfile | null = null
  ownedInventoryGeometry: OwnedInventoryGeometry | null = null
  magicTech: AuthorityMagicTech | null = null
  eyeCandyContent: OriginalScriptEyeCandyContent | null = null
  itemSpellContent: OriginalItemSpellContent | null = null
  spellGoalContent: OriginalSpellGoalContent | null = null
  originalSpellRuns: AuthorityOriginalSpellRuns | null = null
  originalSpellCasting: AuthorityOriginalSpellCasting | null = null
  originalSpellAdmission: AuthoritySpellAdmissionWorld | AuthorityOriginalSelfSpellAdmissionWorld | null = null
  editorSpellSourceBaseline: AuthorityEditorSpellSourceBaseline | null = null
  ownedItemSpellBackend: AuthorityOwnedItemSpellBackend | null = null
  _p_speechFacingOwners: AuthorityOriginalSpeechFacingOwners | null = null
  _p_sourceAttackFactory: AuthorityOriginalSourceAttackFactoryOwners | null = null
  _p_sourceAttackSpellContent: OriginalItemSpellContent | null = null
  _p_nativeCombatPolicy: NonNullable<AuthorityOptions['nativeCombat']> | null = null
  _p_nativeCombatAiPolicy: NonNullable<AuthorityOptions['nativeCombatAi']> | null = null
  _p_pcCorpse: AuthorityOriginalPcCorpse | null = null
  _p_pcCorpseConstructing: object | null = null
  _p_itemSlotRestoreUniverse: import('./InventoryOwnership').GoldOwnershipUniverse | null = null
  _p_pcCorpseRestoring: Readonly<{
    owner: AuthorityOriginalPcCorpse
    raw: unknown
    death: OriginalPcDeathCheckpoint | null
    resources: PreparedAuthorityResources
  }> | null = null
  _p_npcCorpse: AuthorityOriginalNpcCorpse | null = null
  _p_npcDestruction: AuthorityOriginalNpcDestruction | null = null
  _p_npcDestructionRoles: AuthorityNpcDestructionServices | null = null
  _p_npcDestructionConstructing: object | null = null
  _p_npcDestructionRestoring: Readonly<{
    owner: AuthorityOriginalNpcDestruction
    raw: unknown
    clockMs: number
    off: Readonly<Record<string, boolean>>
  }> | null = null
  _p_npcCorpseConstructing: object | null = null
  _p_npcCorpseRestoring: Readonly<{
    owner: AuthorityOriginalNpcCorpse
    raw: unknown
    death: OriginalNpcDeathCheckpoint | null
    resources: PreparedAuthorityResources
  }> | null = null
  _p_gameTimePassage: number | null = null
  _p_nativeCombatRuntime: NativeCombatRuntime | null = null
  _p_bloodQueueRestore: Readonly<{
    image: Pick<OriginalNativeCombatCheckpoint, 'pcDeath' | 'npcDeath' | 'blood' | 'bloodBodies'>
    pcCorpse: OriginalPcCorpseCheckpoint | null
    npcCorpse: OriginalNpcCorpseCheckpoint | null
    body?: PreparedBloodBirthRestore
    registration?: ReturnType<Manager['prepareStagedEntities']>
  }> | null = null
  _p_pcDeathResourceRestore: Readonly<{
    runtime: NativeCombatRuntime | null
    raw: unknown
    clockMs: number
    character: unknown
    death: OriginalPcDeathCheckpoint
  }> | null = null
  _p_pcUnconsciousResourceRestore: Readonly<{
    runtime: NativeCombatRuntime
    raw: unknown
    clockMs: number
    character: unknown
    image: OriginalNativeCombatCheckpoint
  }> | null = null
  _p_npcDeathResourceRestore: Readonly<{
    runtime: NativeCombatRuntime
    raw: unknown
    clockMs: number
    character: unknown
    npcDeath: OriginalNpcDeathCheckpoint
    pcDeath: OriginalPcDeathCheckpoint | null
  }> | null = null
  _p_sourceAttackFactoryWorld: HeadlessWorld | null = null
  _p_attackPlanningFactory: AttackPlanningFactory | null = null
  _p_pcLocationPlanningFactory: PcLocationPlanningFactory | null = null
  _p_pcItemSkillFactory: Readonly<{
    world: AuthorityOriginalSpellWorld
    player: AuthorityEntity
    locks: AuthoritySourceObjectLocks
    content: OriginalObjectLockContent
    calendar: OriginalCalendar
    queries: AuthorityStaticReferenceQueries | null
  }> | null = null
  readonly _p_attackPlanningServices = new WeakMap<AuthorityServerAttackPlanningServices, AttackPlanningServices>()
  readonly _p_attackPlanningOpen = new Set<AuthorityServerAttackPlanningServices>()
  readonly _p_pcPlanningServices = new WeakMap<AuthorityServerPcPlanningServices, PcPlanningServices>()
  readonly _p_pcPlanningOpen = new Set<AuthorityServerPcPlanningServices>()
  _p_floatingSpeechConfig: OriginalFloatingSpeechConfig | null = null
  _p_floatingSpeech: AuthorityOriginalFloatingSpeech | null = null
  _p_floatingSpeechFacing: AuthorityOriginalSpeechFacing | null = null
  _p_floatingSpeechContext: Readonly<{
    sessionId: string
    scriptEpoch: number
    mapEpoch: number
    map: AuthorityMap
  }> | null = null
  _p_npcPlanningAiMap = this.ais
  _p_npcPlanningAiRows: (readonly [string, AuthorityAi])[] = []
  _p_npcPlanningFactory: NpcPlanningFactoryBinding | null = null
  _p_npcPlanningServices = new WeakMap<AuthorityServerNpcPlanningServices, NpcPlanningServices>()
  _p_npcPlanningOpen = new Set<AuthorityServerNpcPlanningServices>()
  _p_npcPlanningSourceOffset: ((actor: AuthorityEntity) => readonly [number, number] | null) | null = null
  _p_actorAnimationSourceAid: ((actor: AuthorityEntity) => number | null) | null = null
  _p_npcRouteSourcePolicy: Readonly<{
    identity: string
    contentIdentity: string
    catalog: import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']
    suppliers: readonly unknown[]
  }> | null = null
  sourceSpellWorld: AuthorityOriginalSpellWorld | null = null
  npcRunPlanner: AuthorityOriginalNpcPlannerInputs | null = null
  npcRunRoute: AuthorityOriginalNpcRouteWorld | null = null
  npcRunOptions: AuthorityOriginalNpcRunQueueOptions | null = null
  /** World owns Queue; these are the actual Server's readonly lifetime aliases. */
  npcRunQueue: AuthorityOriginalNpcRunQueue | null = null
  npcAnimationPump: AuthorityOriginalNpcAnimationPump | null = null
  _p_npcScriptMovement: AuthorityOriginalNpcScriptMovement | null = null
  _p_npcScriptMovementOwners: AuthorityOriginalNpcScriptMovementOwners | null = null
  npcMotionInputs: AuthorityOriginalNpcMotionInputs | null = null
  npcMotionSourceBaseline: OriginalNpcMotionInputSourceBaseline | null = null
  npcMotionActor: AuthorityEntity | null = null
  npcMotionContent: OriginalNpcMotionContent | null = null
  npcMotionReader: OriginalNpcMotionContentReader | null = null
  /** ART/content lifetimes for enrolled actors; the World owns their goal and word state. */
  _p_npcMovementDeclared: readonly string[] = Object.freeze([])
  _p_npcMovementAssets: readonly NpcMovementAsset[] = Object.freeze([])
  _p_npcMovementFactories: readonly NpcMovementFactory[] = Object.freeze([])
  _p_npcMovementRuntime: readonly NpcMovementRuntime[] = Object.freeze([])
  _p_npcMovementScriptRoot: AuthorityOriginalNpcScriptMovementRoot | null = null
  _p_npcEquipmentMetadata = new Map<AuthorityEntity, OriginalNpcEquipmentContent>()
  _p_sourceAttackInitialMetadata = new Map<AuthorityEntity, OriginalNpcEquipmentContent>()
  _p_sourceAttackTargetInitialMetadata = new Map<AuthorityEntity, OriginalNpcEquipmentContent>()
  _p_sourceAttackTargetIdentity: string | null = null
  _p_weaponEyeCandyContent: OriginalWeaponEyeCandyContent | null = null
  _p_damageEyeCandyContent: OriginalAnimEyeCandyContent | null = null
  _p_portalArtContent: OriginalPortalArtContent | null = null
  _p_sourceAttackMotionContents = new Map<AuthorityEntity, OriginalSourceAttackMotionContent>()
  _p_npcEquipment: AuthorityOriginalNpcEquipment | null = null
  /** Actual Source constructor products, not a caller-installed transfer host. */
  _p_npcPickupTransfer: Readonly<{
    owner: AuthorityWholeItemTransfer
    options: AuthorityWholeItemTransferOptions
    callbacks: readonly (readonly [string, unknown])[]
  }> | null = null
  _p_npcPickupExecuting: NpcPickupEffectExecution | null = null
  _p_npcPickupEffects = new WeakMap<ScriptTransactionDraft, NpcPickupEffectRecord>()
  _p_npcAgenda: AuthorityOriginalNpcAgenda | null = null
  _p_npcAgendaCombat: AuthorityCombat | null = null
  _p_npcAgendaBootstrap: object | null = null
  _p_npcAgendaBootstrapUsed = false
  _p_npcAgendaRestoreSnapshot: unknown = undefined
  _p_npcAgendaRestoreClock: number | null = null
  _p_npcAgendaRestoreToken: object | null = null
  _p_npcAgendaRestoreTransaction: PreparedAuthorityOriginalNpcAgendaRestore | null = null
  _p_fatigueQueueRestorePending = false
  _p_npcEquipmentRestoreSnapshot: unknown = undefined
  _p_npcEquipmentRestoreTransaction: Transaction | null = null
  _p_npcEquipmentRestoreMovement: ReturnType<typeof readOriginalNpcMovementSnapshot> | null = null
  _p_npcEquipmentRestoreToken: AuthorityOriginalNpcEquipmentOwnershipRestore | null = null
  actorAnimationInputs: AuthorityOriginalNpcMotionInputs | null = null
  actorAnimationAssets: {
    readonly actor: AuthorityEntity
    readonly content: import('./OriginalActorArtContent').OriginalActorRotationContent
    readonly reader?:
      | OriginalNpcMotionContentReader
      | import('./OriginalNpcRotationArtContent').OriginalNpcRotationArtReader
    readonly kind?: 'native-impact' | 'follower' | 'source-defender'
  }[] = []
  readonly _p_sourceNpcBodyMetadata = new Map<AuthorityEntity, OriginalNpcEquipmentContent>()
  _p_sourceDaggerEquipment = false
  readonly _p_sourceNpcBodyDamageIds = new Set<string>()
  _p_sourceNpcBodyServices: Readonly<{
    world: AuthorityOriginalSpellWorld
    ai: AuthorityAi
    casting: NonNullable<AuthorityServer['originalSpellCasting']>
    pool: NonNullable<AuthorityServer['eyeCandyPool']>
    social: OriginalConversationState
    sources: OriginalGroundSources
  }> | null = null
  originalMapLighting: OriginalMapLightingContent | null = null
  scriptEyeCandy: AuthorityScriptEyeCandy | null = null
  spellEyeCandyContent: OriginalSpellEyeCandyContent | null = null
  spellEyeCandy: AuthoritySpellEyeCandy | null = null
  eyeCandyPool: AuthorityEyeCandyPool | null = null
  itemDecay: AuthorityOriginalItemDecay | null = null
  originalLockContent: OriginalObjectLockContent | null = null
  sourceObjectLocks: AuthoritySourceObjectLocks | null = null
  nativeContainerInventory: AuthorityNativeContainerInventory | null = null
  draftGroundQueries: AuthorityDraftGroundQueries | null = null
  goldGroundTransfers: AuthorityGoldGroundTransfers | null = null
  junkPiles: AuthorityJunkPileMaintenance | null = null
  nativeItemDrops: AuthorityWholeItemDrop | null = null
  inventoryRecipeContent: OriginalInventoryRecipeContent | null = null
  ammoBirthContent: OriginalAmmoBirthContent | null = null
  bloodBirthContent: OriginalBloodBirthContent | null = null
  _p_bloodAnimationServices: AuthorityOriginalBloodAnimationServices | null = null
  projectileBirthContent: OriginalProjectileBirthContent | null = null
  projectileArtContent: OriginalProjectileArtContent | null = null
  containerBirthContent: OriginalContainerBirthContent | null = null
  merchantBuyContent: OriginalMerchantBuyContent | null = null
  itemBirthTerrains: OriginalItemBirthTerrains | null = null
  groundSources: OriginalGroundSources | null = null
  objectDescriptions: OriginalObjectDescriptionContent | null = null
  selectedDetailText: OriginalSelectedDetailContent | null = null
  selectedIcons: OriginalSelectedIconContent | null = null
  groundReferences: OriginalGroundReferences | null = null
  runtimeReferences: OriginalRuntimeReferences | null = null
  referenceInitial: ReturnType<typeof captureAuthorityReferenceInitialWorld> | null = null
  referenceSourceRows: OriginalRuntimeInitialRows | null = null
  sourceHistory: OriginalSourceHistory | null = null
  editorSpatialAcquisition: InitialSpatialAcquisition | null = null
  editorSpatialOrder: AuthorityEditorSpatialOrder | null = null
  liveReferences: AuthorityRuntimeReferences | null = null
  initialSpatialOrder: AuthorityInitialSpatialOrder | null = null
  sourceGroundOrder: AuthoritySourceGroundOrder | null = null
  staticReferenceQueries: AuthorityStaticReferenceQueries | null = null
  spatialJournal: AuthoritySpatialJournal | null = null
  overlandStreamed = false
  worldFault: Error | null = null
  /** Bounded local diagnostics; never included in a network snapshot/reply. */
  checkpointFailure: readonly string[] = []
  readonly referenceMoves = new WeakSet<ScriptTransactionDraft>()
  readonly spatialMoves = new WeakMap<ScriptTransactionDraft, readonly AuthoritySpatialMove[]>()
  tileScripts: AuthorityTileScripts | null = null
  sectorScripts: AuthoritySectorScripts | null = null
  followerNewSector: AuthorityFollowerNewSector | null = null
  positionTerrain: AuthorityPositionTerrain | null = null
  objectLights: AuthorityObjectLights | null = null
  ownedSpellLights: AuthorityObjectLights | null = null
  objectLightSeeds: AuthorityObjectLightSeeds | null = null
  readonly objectLightFlags = new WeakMap<
    ScriptTransactionDraft,
    readonly { targetId: string; off: boolean; afterItems: number; afterBodies?: number }[]
  >()
  townmaps: AuthorityTownmaps | null = null
  critterTerrainState: AuthorityCritterTerrainState | null = null
  nativeItemDefinitions: NativeItemTemplateDefinition[] = []
  nativeItemTemplateHashes = new Map<number, string>()
  nativeFixedTemplateHashes = new Map<string, string>()
  nativeGoldTemplateHash: string | null = null
  nativeItemAudiences = new WeakMap<object, AuthorityNativeItemPublication>()
  nativeItemDiagnosticAudience: AuthorityNativeItemPublication | null = null
  nativeContainerDefinitions: NativeContainerTemplateDefinition[] = []
  nativeContainerTemplateHash: string | null = null
  nativeContainerAudiences = new WeakMap<object, AuthorityNativeContainerPublication>()
  nativeContainerDiagnosticAudience: AuthorityNativeContainerPublication | null = null
  nativeBloodDefinitions: NativeBloodTemplateDefinition[] = []
  nativeBloodTemplateHash: string | null = null
  nativeBloodAudiences = new WeakMap<object, AuthorityNativeBloodPublication>()
  nativeBloodDiagnosticAudience: AuthorityNativeBloodPublication | null = null
  inventoryRecipePrototypes: OriginalBirthPrototypeInitialization | null = null
  get originalMerchantInventoryContent(): OriginalMerchantInventoryContent | null {
    return this.merchantInventoryContent
  }
  get originalInventoryRecipeContent(): OriginalInventoryRecipeContent | null {
    return this.inventoryRecipeContent
  }
  get originalMerchantBuyContent(): OriginalMerchantBuyContent | null {
    return this.merchantBuyContent
  }
  declare player: ActorEntity
  declare companions: AuthorityCompanions
  declare ai: AuthorityAi
  declare aiDoors: AiDoorActions
  aiActionsChanged = false
  publishedItemLifecycleRevision = 0
  publishedControlledGold: number | null = null
  publishedItemSpellInventoryContext: string | null = null
  publishedItemSpellActionContext: string | null = null
  declare scripts: AuthorityScripts
  declare scriptEpoch: number
  declare scriptSequence: number
  declare scriptTickAt: number
  declare scriptEffects: ScriptPresentation[]
  declare contentIdentity: string
  declare itemDisplay: Awaited<ReturnType<typeof loadItemDisplayCatalog>> | null
  declare equipment: AuthorityEquipment
  declare combat: AuthorityCombat
  declare resources: AuthorityResources
  _p_sourcePcScriptDamage: AuthoritySourcePcScriptDamage | null = null
  readonly _p_sourceNpcScriptDamage = new Map<string, AuthoritySourceNpcScriptDamage>()
  readonly _p_sourceNpcResources = new Map<string, AuthoritySourceNpcResources>()
  readonly _p_sourceNpcResourceOwners = new Map<AuthorityEntity, AuthoritySourceNpcResourceOwners>()
  _p_nativeRunningFatigue: AuthorityNativeRunningFatigue | null = null
  _p_nativeRunningFatigueOwners: AuthorityNativeRunningFatigueOwners | null = null
  _p_nativeNpcDamage: AuthorityNativeNpcDamage | null = null
  _p_nativeNpcDamageOwners: AuthorityNativeNpcDamageOwners | null = null
  _p_nativeTargetGoldGrid: OriginalNativeNpcGoldGrid | null = null
  _p_nativeTargetGoldBootstrap = false
  _p_corpseInteractions: CorpseInteractions | null = null
  _p_corpseInteractionConstructing: object | null = null
  vitalsChanged = false
  _p_itemSpellRetirementPending = false
  _p_inPcWalkDraft = false
  _p_inEmptyClockTick = false
  _p_nativePublicationSeal: {
    readonly roster: AuthorityRosterVersion
    readonly managerRevision: number
    readonly mapId: string
    readonly map: AuthorityMap
    readonly mapEpoch: number
    readonly scriptEpoch: number
    readonly mutationRevision: number
    readonly ownershipLifecycleRevision: number
    readonly ownershipMutationVersion: number
    readonly referenceEpoch: number
    readonly referenceRevision: object
    readonly itemRecords: readonly NativeItemPublicationRecord[]
    readonly containerRecords: readonly NativeContainerPublicationRecord[]
    readonly nativeIds: ReadonlySet<string>
  } | null = null
  declare httpServer: http.Server
  declare io: Server
  declare udpServer?: UdpAuthorityServer
  constructor(options: Partial<AuthorityOptions> = {}) {
    if (typeof options.dataPath !== 'string' || !options.dataPath) {
      throw new Error('A converted dataPath is required')
    }
    const motionOption = Object.getOwnPropertyDescriptor(options, 'pcMotion'),
      motionValue = motionOption?.value
    if (motionOption && !Object.hasOwn(motionOption, 'value'))
      throw new Error('Unsupported controlled source PC motion profile')
    if (motionValue !== undefined) {
      if (
        !record(motionValue) ||
        types.isProxy(motionValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(motionValue))
      )
        throw new Error('Unsupported controlled source PC motion profile')
      const motionProfile = Object.getOwnPropertyDescriptor(motionValue, 'profile')
      if (
        Reflect.ownKeys(motionValue).length !== 1 ||
        !motionProfile ||
        !Object.hasOwn(motionProfile, 'value') ||
        motionProfile.value !== 'selected-source-pc16086-private-walk-v1'
      )
        throw new Error('Unsupported controlled source PC motion profile')
    }
    const npcOption = Object.getOwnPropertyDescriptor(options, 'npcMotion'),
      npcValue = npcOption?.value
    let npcProfile: NonNullable<AuthorityOptions['npcMotion']>['profile'] | undefined
    if (npcOption && !Object.hasOwn(npcOption, 'value'))
      throw new Error('Unsupported selected source NPC motion profile')
    if (npcValue !== undefined) {
      if (
        !record(npcValue) ||
        types.isProxy(npcValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(npcValue))
      )
        throw new Error('Unsupported selected source NPC motion profile')
      const profile = Object.getOwnPropertyDescriptor(npcValue, 'profile')
      if (
        Reflect.ownKeys(npcValue).length !== 1 ||
        !profile ||
        !Object.hasOwn(profile, 'value') ||
        (profile.value !== 'selected-source-npc17106-private-walk-run-v1' &&
          profile.value !== 'source-critter-motion-v1') ||
        motionValue === undefined
      )
        throw new Error('Selected source NPC motion requires the reviewed source PC motion profile')
      npcProfile = profile.value as NonNullable<AuthorityOptions['npcMotion']>['profile']
    }
    const runOption = Object.getOwnPropertyDescriptor(options, 'npcRun'),
      runValue = runOption?.value
    let runProfile: NonNullable<AuthorityOptions['npcRun']>['profile'] | undefined
    if (runOption && !Object.hasOwn(runOption, 'value'))
      throw new Error('Unsupported selected Source NPC run clock profile')
    if (runValue !== undefined) {
      if (
        !record(runValue) ||
        types.isProxy(runValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(runValue))
      )
        throw new Error('Unsupported selected Source NPC run clock profile')
      const profile = Object.getOwnPropertyDescriptor(runValue, 'profile')
      if (
        Reflect.ownKeys(runValue).length !== 1 ||
        !profile ||
        !Object.hasOwn(profile, 'value') ||
        (profile.value !== 'selected-source-lukan-native-run-clock2-v1' &&
          profile.value !== 'selected-source-lukan-scripted-run-v1' &&
          profile.value !== 'source-critter-scripted-movement-v1') ||
        npcValue === undefined ||
        motionValue === undefined
      )
        throw new Error('Selected Source NPC run clock requires the reviewed PC and NPC motion profiles')
      runProfile = profile.value as NonNullable<AuthorityOptions['npcRun']>['profile']
    }
    if ((npcProfile === 'source-critter-motion-v1') !== (runProfile === 'source-critter-scripted-movement-v1'))
      throw new Error('Generic NPC movement requires its paired complete motion and scripted Queue profiles')
    const agendaOption = Object.getOwnPropertyDescriptor(options, 'npcAgenda')
    if (agendaOption && !Object.hasOwn(agendaOption, 'value')) throw new Error('Unsupported Source NPC agenda profile')
    const agendaValue = agendaOption?.value
    if (agendaValue !== undefined) {
      if (
        !record(agendaValue) ||
        types.isProxy(agendaValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(agendaValue))
      )
        throw new Error('Unsupported Source NPC agenda profile')
      const profile = Object.getOwnPropertyDescriptor(agendaValue, 'profile')
      if (
        Reflect.ownKeys(agendaValue).length !== 1 ||
        !profile ||
        !Object.hasOwn(profile, 'value') ||
        profile.value !== 'source-critter-recurring-agenda-v1' ||
        runProfile !== 'source-critter-scripted-movement-v1'
      )
        throw new Error('Source NPC agenda requires the complete Source movement roster')
    }
    const nativeOption = Object.getOwnPropertyDescriptor(options, 'nativeCombat')
    if (nativeOption && !Object.hasOwn(nativeOption, 'value'))
      throw new Error('Native combat requires explicit declaration DATA')
    const nativeValue = nativeOption?.value
    if (nativeValue !== undefined) {
      if (
        !nativeValue ||
        typeof nativeValue !== 'object' ||
        types.isProxy(nativeValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(nativeValue)) ||
        Reflect.ownKeys(nativeValue).length !== 2
      )
        throw new Error('Native combat requires explicit declaration DATA')
      const profile = Object.getOwnPropertyDescriptor(nativeValue, 'profile'),
        actor = Object.getOwnPropertyDescriptor(nativeValue, 'actorId')
      if (
        !profile ||
        !actor ||
        !Object.hasOwn(profile, 'value') ||
        !Object.hasOwn(actor, 'value') ||
        profile.value !== 'declared-source-native-combat-v1' ||
        typeof actor.value !== 'string' ||
        actor.value.length > 1024 ||
        !actor.value.startsWith('Arcanum1-024-fixed/Sector/') ||
        !/\/Npc\/[^/]+\.json$/.test(actor.value) ||
        actor.value.includes('\\') ||
        /[\x00-\x1f\x7f]/.test(actor.value) ||
        actor.value.split('/').some((p: string) => p === '.' || p === '..' || p === '') ||
        motionValue === undefined ||
        npcValue !== undefined ||
        runValue !== undefined ||
        agendaValue !== undefined
      )
        throw new Error('Native combat requires the explicit Source PC profile and one declared Source actor')
      this._p_nativeCombatPolicy = Object.freeze({ profile: 'declared-source-native-combat-v1', actorId: actor.value })
    }
    const nativeAiOption = Object.getOwnPropertyDescriptor(options, 'nativeCombatAi')
    if (nativeAiOption && !Object.hasOwn(nativeAiOption, 'value'))
      throw new Error('Native AI requires explicit module policy DATA')
    const nativeAiValue = nativeAiOption?.value
    if (nativeAiValue !== undefined) {
      if (
        !nativeAiValue ||
        typeof nativeAiValue !== 'object' ||
        types.isProxy(nativeAiValue) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(nativeAiValue))
      )
        throw new Error('Native AI requires explicit module policy DATA')
      const retreat = Object.getOwnPropertyDescriptor(nativeAiValue, 'retreatAtHealthPercent')
      if (Reflect.ownKeys(nativeAiValue).length !== (retreat ? 4 : 3))
        throw new Error('Native AI requires explicit module policy DATA')
      const profile = Object.getOwnPropertyDescriptor(nativeAiValue, 'profile'),
        sight = Object.getOwnPropertyDescriptor(nativeAiValue, 'sightRangeTiles'),
        think = Object.getOwnPropertyDescriptor(nativeAiValue, 'thinkGameMs')
      if (
        !this._p_nativeCombatPolicy ||
        !profile ||
        !sight ||
        !think ||
        ![profile, sight, think].every(row => Object.hasOwn(row, 'value')) ||
        profile.value !== 'module-hostile-player-v1' ||
        !Number.isSafeInteger(sight.value) ||
        sight.value < 1 ||
        sight.value > 30 ||
        !Number.isSafeInteger(think.value) ||
        think.value < 100 ||
        think.value > 5000
      )
        throw new Error('Native AI requires a declared Native owner, sight1..30 and think100..5000 game milliseconds')
      if (
        retreat &&
        (!Object.hasOwn(retreat, 'value') ||
          !Number.isSafeInteger(retreat.value) ||
          retreat.value < 1 ||
          retreat.value > 99)
      ) {
        throw new Error('Native AI retreat threshold requires an integer percent from 1 to 99')
      }
      this._p_nativeCombatAiPolicy = Object.freeze({
        profile: 'module-hostile-player-v1',
        sightRangeTiles: sight.value,
        thinkGameMs: think.value,
        ...(retreat ? { retreatAtHealthPercent: retreat.value } : {}),
      })
    }
    this._p_explicitTickMs = options.tickMs !== undefined
    this.options = {
      port: 0,
      tickMs: 50,
      allowPause: true,
      ...options,
      dataPath: options.dataPath,
      ...(this._p_nativeCombatPolicy ? { nativeCombat: this._p_nativeCombatPolicy } : {}),
      ...(this._p_nativeCombatAiPolicy ? { nativeCombatAi: this._p_nativeCombatAiPolicy } : {}),
      ...(motionValue !== undefined
        ? { pcMotion: Object.freeze({ profile: 'selected-source-pc16086-private-walk-v1' as const }) }
        : {}),
      ...(npcProfile !== undefined ? { npcMotion: Object.freeze({ profile: npcProfile }) } : {}),
      ...(runProfile !== undefined ? { npcRun: Object.freeze({ profile: runProfile }) } : {}),
      ...(agendaValue !== undefined
        ? { npcAgenda: Object.freeze({ profile: 'source-critter-recurring-agenda-v1' as const }) }
        : {}),
    }
    this.mapId = validateMapId(options.mapId || DEFAULT_MAP)
    if (!Number.isInteger(this.options.port) || this.options.port < 0 || this.options.port > 65535) {
      throw new Error('port must be an integer between 0 and 65535')
    }
    if (!Number.isInteger(this.options.tickMs) || this.options.tickMs < 10 || this.options.tickMs > 1000) {
      throw new Error('tickMs must be an integer between 10 and 1000')
    }
    if (typeof this.options.allowPause !== 'boolean') throw new Error('allowPause must be a boolean')
    this.ownerToken = options.ownerToken || randomBytes(32).toString('hex')
    this.observerToken = options.observerToken || randomBytes(32).toString('hex')
    if (
      ![this.ownerToken, this.observerToken].every(value => typeof value === 'string' && value.length >= 32) ||
      this.ownerToken === this.observerToken
    ) {
      throw new Error('Distinct owner and observer tokens of at least 32 characters are required')
    }
    this.hostPolicy = createDedicatedHostPolicy({
      ...(options.dedicated ?? {}),
      ...(options.host !== undefined ? { bindHost: options.host } : {}),
    })
    for (const [playerId, token] of this.hostPolicy.playerTokens) {
      if (tokenMatches(token, this.ownerToken) || tokenMatches(token, this.observerToken)) {
        throw new Error(`Pre-authorized player token for ${playerId} must be distinct from owner and observer tokens`)
      }
    }
    this.sessions = new MultiplayerSessionRegistry(this.hostPolicy.maxPlayers, this.mapId, [0, 0])
    this.actorStates = new ActorSessionStateStore()
    this.actorStates.ensureActor(ACTOR_ID)
    this.betaRuntime = new BetaGameplayRuntime(this.actorStates, this.hostPolicy.maxPlayers > 1, {
      initialMapId: this.mapId,
    })
    this.scriptEpoch = 1
    this.scriptSequence = 0
    this.scriptTickAt = performance.now()
    this.scriptEffects = []
    this.mutationRevision = 0
    this.revision = 0
    this.lastCommandId = 0
    this.lastCommand = null
    this.movement = null
    this.timer = null
    this.stopped = false
    this.started = false
    this._stopPromise = null
    this.checkpointBusy = false
    this.checkpointState = { supported: true, busy: false }
    // Pause is a transient host policy and never part of a checkpoint. The
    // monotonic timestamp excludes suspended time from an accepted movement.
    this.paused = false
    this.pausedAt = null
  }

  loadWorld(): Promise<void> {
    if (this.loadingWorld || this.stopped)
      return Promise.reject(new Error('Authority world cannot be loaded twice or after stopping'))
    this.loadingWorld = this.loadWorldContent().then(() => {
      this._p_syncBetaRuntimeWithWorld({ ingestMaps: true })
    })
    return this.loadingWorld
  }
  assertWorldLoading(): void {
    if (this.stopped) throw new Error('Authority world startup was cancelled')
  }
  async loadWorldContent() { return _M._m_loadWorldContent(this) }

  readOriginalFollowerAiOwner() { return _M._m_readOriginalFollowerAiOwner(this) }
  readFollowerSpeechOwners(owner: AuthorityOriginalFollowerAi, host?: AuthorityOriginalFloatingSpeech) { return _M._m_readFollowerSpeechOwners(this, owner, host) }
  _p_dialogueWalkingDrafts = new WeakMap<ScriptTransactionDraft, Movement>()
  _p_dialogueWalkingRoutes = new WeakSet<Movement>()
  /** Player-only read scope: eligibility must not borrow an NPC role. */
  withSourceDialoguePlayer<T>(world: AuthorityOriginalSpellWorld, player: AuthorityEntity, draft: ScriptTransactionDraft, body: (review: () => void) => T) { return _M._m_withSourceDialoguePlayer(this, world, player, draft, body) }
  /** Scoped Source role factory. Actual AI/Motion owners stage cleanup in the
   * current transaction; the factory grants no combat defender or page. */
  withSourceDialogueNpc<T>(world: AuthorityOriginalSpellWorld, speaker: AuthorityEntity, listener: AuthorityEntity, draft: ScriptTransactionDraft, body: (
      review: () => void,
      prepareHybridInterruption: () => void,
      preparePlayerWalkingInterruption: (token: object) => void,
    ) => T) { return _M._m_withSourceDialogueNpc(this, world, speaker, listener, draft, body) }
  readFollowerTurnFactory(world: AuthorityOriginalSpellWorld, owner: AuthorityOriginalFollowerAi, id: string, draft?: ScriptTransactionDraft, phase: 'live' | 'finalizing' = 'live') { return _M._m_readFollowerTurnFactory(this, world, owner, id, draft, phase) }
  /** The sealed native tape and Party share one final AI replacement. The
   * standalone rotation receipt is an opaque, claim-authenticated input; it
   * is never applied as a second brain writer in the combined transaction. */
  composeFollowerTurnPose(world: AuthorityOriginalSpellWorld, owner: AuthorityOriginalFollowerAi, id: string, word: number, draft: ScriptTransactionDraft, rotation: PreparedOriginalFollowerRotation) { return _M._m_composeFollowerTurnPose(this, world, owner, id, word, draft, rotation) }
  /** Defining bridge for the actual captured Source blood owner and services.
   * A copied object or replaced instance field cannot supply this tuple. */
  readBloodAnimationServices(world: AuthorityOriginalSpellWorld) { return _M._m_readBloodAnimationServices(this, world) }

  _p_pcCorpseServiceValues() { return _M._m__p_pcCorpseServiceValues(this) }
  pcCorpseFactory(token: object): AuthorityPcCorpseServices {
    if (this._p_pcCorpseConstructing !== token || this._p_pcCorpse)
      throw Error('Actual PC corpse constructor token required')
    return this._p_pcCorpseServiceValues()
  }
  pcCorpseServices(owner: AuthorityOriginalPcCorpse): AuthorityPcCorpseServices {
    if (this._p_pcCorpse !== owner) throw Error('Actual PC corpse owner required')
    return this._p_pcCorpseServiceValues()
  }
  pcCorpseRestoreRequest(owner: AuthorityOriginalPcCorpse, raw: unknown, death: OriginalPcDeathCheckpoint | null, resources: PreparedAuthorityResources) { return _M._m_pcCorpseRestoreRequest(this, owner, raw, death, resources) }
  pcCorpseSourcePose() {
    const pose = pcWalkPose.call(this.pcMotionOwner!)
    if (!this._p_pcCorpse?.destroyed()) return pose
    if (!pose.death?.corpse) throw Error('Destroyed PC requires its completed corpse pose')
    return Object.freeze({ ...pose, death: Object.freeze({ ...pose.death, destroyed: true as const }) })
  }
  pcCorpseOwner(world: AuthorityOriginalSpellWorld): AuthorityOriginalPcCorpse | null {
    if (this.sourceSpellWorld !== world) throw Error('Actual PC corpse World required')
    if (this._p_pcCorpse && this._p_pcCorpseServiceValues().world !== world) throw Error('Foreign PC corpse owner')
    return this._p_pcCorpse
  }
  _p_npcDestructionRoleValues() { return _M._m__p_npcDestructionRoleValues(this) }
  npcDestructionFactory(token: object): AuthorityNpcDestructionServices {
    if (this._p_npcDestructionConstructing !== token || this._p_npcDestruction)
      throw Error('Actual NPC lifetime construction token required')
    return this._p_npcDestructionRoleValues()
  }
  npcDestructionServices(owner: AuthorityOriginalNpcDestruction): AuthorityNpcDestructionServices {
    if (owner !== this._p_npcDestruction) throw Error('Actual NPC lifetime owner required')
    return this._p_npcDestructionRoleValues()
  }
  assertNpcDestructionRestore(owner: AuthorityOriginalNpcDestruction, raw: unknown, clockMs: number, off: Readonly<Record<string, boolean>>) { return _M._m_assertNpcDestructionRestore(this, owner, raw, clockMs, off) }
  assertNpcDestructionAiEventsAbsent(world: AuthorityOriginalSpellWorld, owner: AuthorityOriginalNpcDestruction, draft: ScriptTransactionDraft) { return _M._m_assertNpcDestructionAiEventsAbsent(this, world, owner, draft) }
  npcDirectPhysicalExpected(corpse: AuthorityOriginalNpcCorpse, actor: AuthorityEntity): boolean {
    if (corpse !== this._p_npcCorpse) throw Error('Actual NPC corpse physical join required')
    return this._p_npcDestruction ? readNpcDirectPhysicalExpected(this._p_npcDestruction, actor) : false
  }
  _p_bindNpcDestruction() { return _M._m__p_bindNpcDestruction(this) }
  _p_npcCorpseServiceValues() { return _M._m__p_npcCorpseServiceValues(this) }
  _p_corpseInteractionValues() { return _M._m__p_corpseInteractionValues(this) }
  corpseInteractionFactory(token: object): CorpseInteractionServices {
    if (this._p_corpseInteractionConstructing !== token || this._p_corpseInteractions)
      throw Error('Actual corpse interaction constructor required')
    return this._p_corpseInteractionValues()
  }
  corpseInteractionServices(owner: CorpseInteractions): CorpseInteractionServices {
    if (this._p_corpseInteractions !== owner) throw Error('Actual corpse interaction owner required')
    return this._p_corpseInteractionValues()
  }
  npcCorpseFactory(token: object): AuthorityNpcCorpseServices {
    if (this._p_npcCorpseConstructing !== token || this._p_npcCorpse)
      throw Error('Actual NPC corpse constructor token required')
    return this._p_npcCorpseServiceValues()
  }
  npcCorpseServices(owner: AuthorityOriginalNpcCorpse): AuthorityNpcCorpseServices {
    if (this._p_npcCorpse !== owner) throw Error('Actual NPC corpse owner required')
    return this._p_npcCorpseServiceValues()
  }
  npcCorpseOwner(world: AuthorityOriginalSpellWorld): AuthorityOriginalNpcCorpse | null {
    const runtime = this._p_nativeCombatRuntime
    if (!runtime || runtime.world !== world || this.sourceSpellWorld !== world)
      throw Error('Actual NPC corpse World required')
    return this._p_npcCorpse
  }
  npcCorpseRestoreRequest(owner: AuthorityOriginalNpcCorpse, raw: unknown, death: OriginalNpcDeathCheckpoint | null, resources: PreparedAuthorityResources) { return _M._m_npcCorpseRestoreRequest(this, owner, raw, death, resources) }
  assertNpcCorpseAiEventsAbsent(world: AuthorityOriginalSpellWorld, owner: AuthorityOriginalNpcCorpse, draft: ScriptTransactionDraft) { return _M._m_assertNpcCorpseAiEventsAbsent(this, world, owner, draft) }
  _p_bindNativeCombatRuntime() { return _M._m__p_bindNativeCombatRuntime(this) }
  readNativeRunningFatigueOwners(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, coordinator?: unknown) { return _M._m_readNativeRunningFatigueOwners(this, world, actor, coordinator) }
  readNativeRunningFatigueCoordinator(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readNativeRunningFatigueCoordinator(this, world, actor) }
  readNativeNpcDamageOwners(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, coordinator?: unknown) { return _M._m_readNativeNpcDamageOwners(this, world, actor, coordinator) }
  /** Native component composition only. Neither a copied backend nor a live
   * backend from another Server grants this private World/Input tuple. */
  assertTimedSpellComponentOwner(backend: AuthorityOriginalItemSpellBackend) { return _M._m_assertTimedSpellComponentOwner(this, backend) }
  assertTimedSpellComponentRun(backend: AuthorityOriginalItemSpellBackend, token: AuthorityOriginalSpellRun, target: AuthorityEntity, operation: 'add' | 'remove' | 'hp' | 'fatigue' | 'fx-forward' | 'fx-reverse', draft: ScriptTransactionDraft) { return _M._m_assertTimedSpellComponentRun(this, backend, token, target, operation, draft) }
  stageTimedSpellComponent(backend: AuthorityOriginalItemSpellBackend, token: AuthorityOriginalSpellRun, target: AuthorityEntity, operation: 'add' | 'remove' | 'hp' | 'fatigue', draft: ScriptTransactionDraft) { return _M._m_stageTimedSpellComponent(this, backend, token, target, operation, draft) }
  readNativeNpcDamageCoordinator(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity): AuthorityNativeNpcDamage {
    const o = sourceAttackFactoryApply(nativeNpcDamageOwnersRead, this, [
        world,
        actor,
      ]) as AuthorityNativeNpcDamageOwners,
      owner = this._p_nativeNpcDamage
    if (!owner) throw new Error('Native defender damage coordinator is unavailable')
    assertAuthorityNativeNpcDamageCoordinator(owner, o.resources, o.actor)
    return owner
  }
  nativeCombatOwners(world: AuthorityOriginalSpellWorld): NativeCombatRuntime {
    const runtime = this._p_nativeCombatRuntime
    if (!runtime || runtime.world !== world || this.sourceSpellWorld !== world || this.stopped || this.worldFault)
      throw new Error('Actual startup Native combat owner required')
    assertAuthorityOriginalSourceAttackNativeMetadata(world, runtime.native)
    return runtime
  }
  nativeDialogueVicinityServices(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, player: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_nativeDialogueVicinityServices(this, world, native, player, draft) }
  sourceDialogueVicinityServices(world: AuthorityOriginalSpellWorld, player: AuthorityEntity, draft: ScriptTransactionDraft, token: object) { return _M._m_sourceDialogueVicinityServices(this, world, player, draft, token) }
  nativePcDeathResourceRestore(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null, resources: AuthorityResources, player: AuthorityEntity, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativePcDeathResourceRestore(this, world, native, resources, player, raw, clockMs, character) }
  nativePcUnconsciousResourceRestore(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, resources: AuthorityResources, player: AuthorityEntity, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativePcUnconsciousResourceRestore(this, world, native, resources, player, raw, clockMs, character) }
  nativeNpcDeathResourceRestore(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, resources: AuthorityResources, raw: unknown, clockMs: number, character: unknown) { return _M._m_nativeNpcDeathResourceRestore(this, world, native, resources, raw, clockMs, character) }
  _p_nativeCombatCheckpoint(): NativeCombatCheckpoint | null {
    const runtime = this._p_nativeCombatRuntime
    if (!runtime) return null
    if (!this.paused || this.movement || runtime.world !== this.sourceSpellWorld || !this.projectileBirths)
      throw new Error('Native combat checkpoints require pause and stationary controlled PC motion')
    return Object.freeze({
      image: snapshotAuthorityOriginalNativeCombat(runtime.world, runtime.native, this.projectileBirths),
      budget: readAuthorityOriginalAttackSearchBudget(runtime.world, runtime.native),
    })
  }
  _p_validateNativeBloodTimers(image: Pick<OriginalNativeCombatCheckpoint, 'pcDeath' | 'npcDeath' | 'blood'>, engine: Pick<ReturnType<ScriptEngine['snapshot']>, 'scheduled'>, consumed = this._p_pcCorpse?.consumed() ?? false, npcConsumed = this._p_npcCorpse?.consumed() ?? false) { return _M._m__p_validateNativeBloodTimers(this, image, engine, consumed, npcConsumed) }
  _p_validateNativeNpcDeathEvents(image: Pick<OriginalNativeCombatCheckpoint, 'npcDeath'>, events: ReturnType<typeof readScriptFinalizingCorpseDecayEvents>, focus: ReturnType<typeof readScriptFinalizingCombatFocusEvents>, consumed = this._p_npcCorpse?.consumed() ?? false) { return _M._m__p_validateNativeNpcDeathEvents(this, image, events, focus, consumed) }
  _p_validateNativeBloodEvents(image: Pick<OriginalNativeCombatCheckpoint, 'pcDeath' | 'npcDeath' | 'blood'>, events: ReturnType<typeof readScriptFinalizingCorpseDecayEvents>, consumed = false) { return _M._m__p_validateNativeBloodEvents(this, image, events, consumed) }

  _p_nativeCombatAiFacts(draft?: ScriptTransactionDraft) { return _M._m__p_nativeCombatAiFacts(this, draft) }
  _p_advanceNativeCombatAi(previousClockMs: number) { return _M._m__p_advanceNativeCombatAi(this, previousClockMs) }

  /** Explicit Source common-pool profile only. A standalone native healing
   * owner has its own common216 domain and can never be inferred absent here. */
  _p_nativeAmmoProfileAvailable() { return _M._m__p_nativeAmmoProfileAvailable(this) }
  /** Actual startup factory. Deliberately UNCALLED in the core candidate;
   * activation and post-snapshot delivery are a separately reviewable patch. */
  _p_bindNativeAmmoRuntime() { return _M._m__p_bindNativeAmmoRuntime(this) }
  /** The opaque token is minted only by the real private startup factory.
   * Return identity metadata, never a cached semantic Source verdict. */
  _p_ammoNativeServerHeader(token: AuthorityAmmoNativeServerContext, service?: AuthorityOriginalAmmunitionNative) { return _M._m__p_ammoNativeServerHeader(this, token, service) }
  readAmmoNativeServerOwners(
    token: AuthorityAmmoNativeServerContext,
    service?: AuthorityOriginalAmmunitionNative,
  ): AuthorityAmmoNativeServerOwners {
    const o = this._p_ammoNativeServerHeader(token, service)
    assertAuthorityOriginalCastingSourceGoalPolicy(o.casting, o.backend)
    if (this._p_ammoNativeServerHeader(token, service) !== o)
      throw new Error('Native ammunition startup header changed during Source validation')
    return o
  }
  assertAmmoNativeServerMetadata(
    token: AuthorityAmmoNativeServerContext,
    service: AuthorityOriginalAmmunitionNative,
    expected: AuthorityAmmoNativeServerOwners,
  ): void {
    if (this._p_ammoNativeServerHeader(token, service) !== expected)
      throw new Error('Native ammunition startup metadata is foreign')
  }
  /** The native PC/NPC segment owners are outside the common216 query.
   * Their presence is an explicit unsupported recipient profile until the
   * actual436FA0/bit80 recalculation join exists; idle public flags prove none. */
  assertAmmoNativeRecipient(token: AuthorityAmmoNativeServerContext, service: AuthorityOriginalAmmunitionNative, actor: AuthorityEntity) { return _M._m_assertAmmoNativeRecipient(this, token, service, actor) }
  _p_drainNativeAmmoInventoryPresentation() { return _M._m__p_drainNativeAmmoInventoryPresentation(this) }
  /** Stop revokes capability immediately, but rollback/discard participants
   * keep their real resources until the outer synchronous Owner operation ends. */
  _p_beginNativeAmmoRetirement(): AuthorityOriginalAmmunitionRetirement | null {
    const context = this._p_ammoNativeContext
    if (context) context.phase = 'retired'
    const service = this._p_ammoNativeService ?? context?.service
    return service ? beginAuthorityOriginalAmmunitionRetirement(service) : null
  }
  _p_retireNativeAmmoRuntime() { return _M._m__p_retireNativeAmmoRuntime(this) }

  /** The explicit Source module installs these callbacks before its later
   * Gold/backend/queue construction. Every use resolves and authenticates the
   * fully installed genuine owners; constructing this adapter grants none. */
  _p_npcHealingServiceAdapter(labels: OriginalDialogueServiceContent, content: OriginalConversationContent) { return _M._m__p_npcHealingServiceAdapter(this, labels, content) }

  /** Standalone H owns one actual216 scheduler. It deliberately has no source
   * SpellWorld/Run/ActorAnimation or ObjectLights co-owner. The sole render147
   * storage uses the existing explicit modern creation-seed0 policy; its dirty
   * revision is a headless body-publication boundary, not native camera IO. */
  _p_bindNpcHealingQueue() { return _M._m__p_bindNpcHealingQueue(this) }

  _p_prepareNpcHealingBody(draft: ScriptTransactionDraft, registration?: ReturnType<Manager['prepareStagedEntities']>) { return _M._m__p_prepareNpcHealingBody(this, draft, registration) }

  /** Shared same-engine native queue request for Source H and diagnostics.
   * Source owners authenticate the request; any dialogue fee remains in the
   * caller's same transaction. This method grants no independent fee or API permission. */
  stageNpcHealingSkill(npcId: string, itemId: string | null, flags: 0 | 0x2000, draft: ScriptTransactionDraft, invocation: Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>) { return _M._m_stageNpcHealingSkill(this, npcId, itemId, flags, draft, invocation) }

  /** Ephemeral presentation is never checkpoint state. Recreate only after the
   * actual startup/restore has released every Source owner reservation. */
  retireOriginalFloatingSpeech(): void {
    if (this._p_floatingSpeech && this._p_floatingSpeechConfig?.profile === 'source-sogg-follower-bubbles-v1')
      this._p_followerAi?.unbindSpeech(this._p_floatingSpeech)
    this._p_floatingSpeechContext = null
    this._p_floatingSpeech?.dispose()
    this._p_floatingSpeech = null
    this._p_floatingSpeechFacing?.dispose()
    this._p_floatingSpeechFacing = null
  }
  resetOriginalFloatingSpeech() { return _M._m_resetOriginalFloatingSpeech(this) }
  currentOriginalFloatingSpeech() { return _M._m_currentOriginalFloatingSpeech(this) }
  prepareOriginalFloatingSpeech(request: ScriptFloatingSpeechRequest): void {
    this.currentOriginalFloatingSpeech().floatLine(request)
  }
  originalFloatingSpeechState(): OriginalFloatingSpeechState | null {
    if (!this._p_floatingSpeechConfig) return null
    const host = this.currentOriginalFloatingSpeech(),
      context = this._p_floatingSpeechContext!
    return Object.freeze({
      version: 1,
      sessionId: context.sessionId,
      font: this._p_floatingSpeechConfig.font,
      actors: host.currentActors(),
    })
  }

  async loadNpcMovementRoster(capture: ReturnType<typeof captureContentIdentity>, catalog: Parameters<typeof loadOriginalNpcMotionContent>[0]['catalog'], lightContent: Parameters<typeof loadOriginalNpcMotionContent>[0]['lightContent']) { return _M._m_loadNpcMovementRoster(this, capture, catalog, lightContent) }
  _p_npcMovementFactoryFor(route: AuthorityOriginalNpcRouteWorld): NpcMovementFactory | undefined {
    return this._p_npcMovementFactories.find(row => row.route === route)
  }
  _p_npcMovementAssetFor(actor: AuthorityEntity): NpcMovementAsset | undefined {
    return this._p_npcMovementAssets.find(row => row.actor === actor)
  }
  prepareNpcMovementRoutes(catalog: import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']) { return _M._m_prepareNpcMovementRoutes(this, catalog) }
  bindNpcMovementClocks() { return _M._m_bindNpcMovementClocks(this) }
  readNpcAgendaScriptsBootstrap(token: object, map: AuthorityMap, player: AuthorityEntity) { return _M._m_readNpcAgendaScriptsBootstrap(this, token, map, player) }
  readNpcAgendaServerContext(owner: AuthorityOriginalNpcAgenda | null) { return _M._m_readNpcAgendaServerContext(this, owner) }
  _p_bindSourceNpcResources() { return _M._m__p_bindSourceNpcResources(this) }
  _p_sourceDaggerFacts(id: string, draft?: ScriptTransactionDraft) { return _M._m__p_sourceDaggerFacts(this, id, draft) }
  sourcePcEquippedDagger(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): OriginalSourceWeaponAttackFacts | null {
    if (!this._p_sourceDaggerEquipment) return null
    if (world !== this.sourceSpellWorld) throw Error('Foreign Source player equipment world')
    this.scripts.engine.assertDraft(draft)
    const equipment = this.equipment.view()
    return equipment.supported && equipment.weapon ? this._p_sourceDaggerFacts(equipment.weapon.itemId, draft) : null
  }
  hasIndependentNpcMelee(target: AuthorityEntity): boolean {
    return (
      this._p_sourceNpcBodyDamageIds.has(target.sourcePath) &&
      this._p_sourceNpcResourceOwners.has(target) &&
      this._p_sourceNpcResources.has(target.sourcePath)
    )
  }
  _p_independentMeleeTargets(): AuthorityEntity[] {
    return [...this._p_sourceNpcBodyMetadata.keys()].filter(
      actor => actor.map === this.map && this.hasIndependentNpcMelee(actor),
    )
  }
  _p_usesNativePcCombat(): boolean {
    return Boolean(this.sourceSpellWorld && (this._p_nativeCombatRuntime || this._p_independentMeleeTargets().length))
  }
  stagePcStrikeDodge(world: AuthorityOriginalSpellWorld, target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    if (
      world !== this.sourceSpellWorld ||
      target.map !== this.map ||
      (!this._p_nativeCombatRuntime && !this.hasIndependentNpcMelee(target))
    )
      throw Error('Dodge feedback requires an enrolled defender in this world')
    world.assertPcStrikeDodge(target, draft)
    this._p_stageDodgeMessage(world, `${this.sourceCombatTargetLabel(target)} dodged your attack.`, draft)
  }
  stagePcDodgeAgainstNpc(world: AuthorityOriginalSpellWorld, attacker: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_stagePcDodgeAgainstNpc(this, world, attacker, draft) }
  _p_stageDodgeMessage(world: AuthorityOriginalSpellWorld, text: string, draft: ScriptTransactionDraft) { return _M._m__p_stageDodgeMessage(this, world, text, draft) }
  applyIndependentNpcMelee(world: AuthorityOriginalSpellWorld, source: AuthorityEntity, target: AuthorityEntity, normal: number, fatigue: number, draft: ScriptTransactionDraft) { return _M._m_applyIndependentNpcMelee(this, world, source, target, normal, fatigue, draft) }
  _p_applyIndependentArmorHitSpell(world: AuthorityOriginalSpellWorld, wearer: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m__p_applyIndependentArmorHitSpell(this, world, wearer, draft) }
  readSourceNpcResourceOwners(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, coordinator?: unknown) { return _M._m_readSourceNpcResourceOwners(this, world, actor, coordinator) }
  readSourceNpcBodyOwners(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceNpcBodyOwners(this, world, actor) }
  readSourceNpcScriptDamageOwners(actor: AuthorityEntity, coordinator?: unknown) { return _M._m_readSourceNpcScriptDamageOwners(this, actor, coordinator) }
  _p_validateFatigueEvents(rows: Parameters<typeof validateOriginalFatigueQueue>[0], reading: (actor: AuthorityEntity) => ReturnType<typeof readAuthorityResourceActor>) { return _M._m__p_validateFatigueEvents(this, rows, reading) }
  _p_validateRestingEvents(rows: Parameters<typeof validateOriginalRestingQueue>[0], reading: (actor: AuthorityEntity) => ReturnType<typeof readAuthorityResourceActor>) { return _M._m__p_validateRestingEvents(this, rows, reading) }
  /** Read-only scalar observation of the actual private agenda owner. */
  readNpcAgendaDiagnostics(): AuthorityOriginalNpcAgendaHostDiagnostics | null {
    return this._p_npcAgenda ? readAuthorityOriginalNpcAgendaOwnerDiagnostics(this._p_npcAgenda) : null
  }
  snapshotNpcAgenda(): AuthorityOriginalNpcAgendaSnapshot | null {
    this.assertHealthyWorld()
    return this._p_npcAgenda ? snapshotAuthorityOriginalNpcAgendaOwner(this._p_npcAgenda) : null
  }
  prepareNpcAgendaDueCallback(id: string): PreparedScriptTransaction | null {
    this.assertHealthyWorld()
    if (this.paused || this.checkpointBusy || this.progression?.creationRequired) return null
    return this._p_npcAgenda ? prepareAuthorityOriginalNpcAgendaOwnerDueCallback(this._p_npcAgenda, id) : null
  }
  /** Exact startup producer only. No attack, Source status or world writer
   * permission follows from retrieving this retained metadata. */
  readSourceAttackInitialMetadata(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackInitialMetadata(this, world, actor) }
  /** Captured in the initial loader window. This is a read-only target role;
   * it grants no native slot, combat flags, damage or animation write. */
  readSourceAttackTargetMetadata(world: AuthorityOriginalSpellWorld, attacker: AuthorityEntity, target: AuthorityEntity) { return _M._m_readSourceAttackTargetMetadata(this, world, attacker, target) }
  /** Read-only selected-defender tuple. Each actor keeps its genuine startup
   * metadata; no attacker, Native slot or movement capability is borrowed. */
  sourceDefenderInputBindings(world: AuthorityOriginalSpellWorld, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_sourceDefenderInputBindings(this, world, target, draft) }
  /** Absence in the genuine startup declaration is optional. A present but
   * invalid/replaced Source record must still fail the strict reader. */
  findSourceAttackTargetMetadata(
    world: AuthorityOriginalSpellWorld,
    attacker: AuthorityEntity,
    target: AuthorityEntity,
  ): OriginalNpcEquipmentContent | null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata, this, [world, attacker])
    if (!sourceAttackFactoryApply(npcPlanningMapGet, this._p_sourceAttackTargetInitialMetadata, [target])) return null
    return sourceAttackFactoryApply(sourceAttackTargetMetadataRead, this, [world, attacker, target])
  }
  /** Read-only recovery queries for the separately declared Native defender.
   * The movement/agenda factory is not an authority for this actor. */
  readNativeTargetRecoveryBindings(world: AuthorityOriginalSpellWorld, attacker: AuthorityEntity, target: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readNativeTargetRecoveryBindings(this, world, attacker, target, draft) }
  readNativeTargetHeldGold(world: AuthorityOriginalSpellWorld, inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft) { return _M._m_readNativeTargetHeldGold(this, world, inputs, target, item, draft) }
  readNativeTargetOrdinaryHeldWeight(world: AuthorityOriginalSpellWorld, inputs: AuthorityOriginalSourceAttackInputs, target: AuthorityEntity, item: ItemEntity, draft: ScriptTransactionDraft) { return _M._m_readNativeTargetOrdinaryHeldWeight(this, world, inputs, target, item, draft) }
  /** The actual Native actor's declaration, never the separately declared
   * Source defender or movement/agenda cohort. Read-only equipment services. */
  readNativeActorEquipmentBindings(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_readNativeActorEquipmentBindings(this, world, actor, draft) }
  readNpcEquipmentServerContext(owner: AuthorityOriginalNpcEquipment | null) { return _M._m_readNpcEquipmentServerContext(this, owner) }
  /** Stable private root; no arbitrary actor is selected as a cohort anchor. */
  _p_readNpcScriptMovementRoot() { return _M._m__p_readNpcScriptMovementRoot(this) }
  /** Actual movement Route counters, never the Server's unrelated global query owner. */
  readNpcRouteRevisionDiagnostics() { return _M._m_readNpcRouteRevisionDiagnostics(this) }
  readNpcScriptMovementRoot(): AuthorityOriginalNpcScriptMovementRoot {
    return this._p_readNpcScriptMovementRoot()
  }
  resolveNpcScriptMovementOwners(root: AuthorityOriginalNpcScriptMovementRoot, targetId: string) { return _M._m_resolveNpcScriptMovementOwners(this, root, targetId) }
  /** Captured content and real owner tuple only; no gameplay or SDK grant. */
  prepareNpcRunRoute(catalog: import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']) { return _M._m_prepareNpcRunRoute(this, catalog) }
  bindNpcRunClock() { return _M._m_bindNpcRunClock(this) }
  /** Actual startup factory identities. A live Script draft and the selected
   * allocation are separately authenticated by the Source movement adapter. */
  readNpcScriptMovementOwners() { return _M._m_readNpcScriptMovementOwners(this) }
  /** Final private factory lifetime/direct-role close only. This deliberately
   * runs no Source, Reference, registry, AI or actor-field supplier. Full actor
   * and absence-of-writer proofs remain the earlier semantic reader's work. */
  /** The content was sealed in the real initial capture window. This reader
   * exposes that exact owner; later Input binding and operations stay separate. */
  readSourceAttackWeaponEyeCandyContent(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackWeaponEyeCandyContent(this, world, actor) }
  readSourceAttackDamageEyeCandyContent(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackDamageEyeCandyContent(this, world, actor) }
  readSourceAttackInitialMotionContent(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackInitialMotionContent(this, world, actor) }
  readSourcePortalArtContent(
    world: AuthorityOriginalSpellWorld,
    actor: AuthorityEntity,
  ): OriginalPortalArtContent | null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata, this, [world, actor])
    return this._p_portalArtContent
  }
  assertSourceAttackFactoryMetadata(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_assertSourceAttackFactoryMetadata(this, world, actor) }
  readSourcePcCombatDamageCoordinator(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourcePcCombatDamageCoordinator(this, world, actor) }
  readSourcePcFatigueCoordinator(world: AuthorityOriginalSpellWorld, player: AuthorityEntity) { return _M._m_readSourcePcFatigueCoordinator(this, world, player) }
  readSourceAttackSoundPolicy(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity): 'server-muted-v1' {
    sourceAttackFactoryApply(sourceAttackFactoryRead, this, [world, actor])
    const factory = this._p_attackPlanningFactory
    npcPlanningCheck(
      factory && factory.attack === this._p_sourceAttackFactory && factory.soundPresentation === 'server-muted-v1',
      'actual muted Source Attack sound factory required',
    )
    return factory.soundPresentation
  }
  /** Actual private factory identity, including before its first birth. */
  readSourceProjectileBirthOwner(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceProjectileBirthOwner(this, world, actor) }
  /** Dedicated private Source Attack factory identities. Source actor, wield,
   * current words and action admission remain their genuine owners' checks. */
  /** Immutable module terrain only; this supplies no active Native body,
   * planning scene, mutable actor or callback permission. */
  readSourceAttackInitialTerrain(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackInitialTerrain(this, world, actor) }
  readSourceAttackFactoryOwners(world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) { return _M._m_readSourceAttackFactoryOwners(this, world, actor) }
  /** Identity-only actual factory roles. Reached Source, actor, AI and draft
   * reviews remain the speech adapter's responsibility. No NPC writer enabled. */
  readSpeechFacingOwners() { return _M._m_readSpeechFacingOwners(this) }
  _p_npcPickupCallback(draft: ScriptTransactionDraft, itemId: string, actorId: string, stage: NpcPickupStage) { return _M._m__p_npcPickupCallback(this, draft, itemId, actorId, stage) }
  _p_observeNpcPickup<T>(effect: NpcPickupEffectExecution, body: () => T) { return _M._m__p_observeNpcPickup(this, effect, body) }
  /**42A9B0/42AA70. Original16:0 is the only caller. All physical writes
   * still belong to the existing native WholeItemTransfer/Ownership owners. */
  performNpcPickupEffect(equipment: AuthorityOriginalNpcEquipment, queue: AuthorityOriginalNpcRunQueue, permit: AuthorityOriginalNpcPickupEffect, draft: ScriptTransactionDraft) { return _M._m_performNpcPickupEffect(this, equipment, queue, permit, draft) }
  _p_assertNpcPickupPlan(record: NpcPickupEffectRecord, plan: AuthorityItemSpatialPlan) { return _M._m__p_assertNpcPickupPlan(this, record, plan) }
  _p_prepareNpcPickupEffectRows(draft: ScriptTransactionDraft, work: PreparedNpcMovementWorld | undefined, value: AuthorityItemFinalCandidate | null | undefined, plan: AuthorityItemSpatialPlan) { return _M._m__p_prepareNpcPickupEffectRows(this, draft, work, value, plan) }

  /** Native maintenance plus actual4356C0 constructor only. Every spatial
   * operation must be one exact private native equipment insertion; unrelated
   * zero-allocation contributors cannot acquire this mixed Source role. */
  _p_prepareNpcPickupRequestRows(draft: ScriptTransactionDraft, work: PreparedNpcMovementWorld | undefined, value: AuthorityItemFinalCandidate | null | undefined, plan: AuthorityItemSpatialPlan) { return _M._m__p_prepareNpcPickupRequestRows(this, draft, work, value, plan) }

  /** PC identity admission precedes every map/Source/AI supplier. This uses
   * the captured physical Server services; the observed NPC grants no action. */
  capturePcPlanningServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_capturePcPlanningServices(this, world, parent, draft) }
  /** Defining installed owners only. Returning services grants no callback
   * execution: the World separately owns its selected PC40 invocation. */
  pcItemSkillServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_pcItemSkillServices(this, world, parent, draft) }
  /** Canonical physical services for the PC's own combat command. The NPC
   * planning peer contributes no execution token, item answers or writer. */
  pcCombatOwners(world: AuthorityOriginalSpellWorld) { return _M._m_pcCombatOwners(this, world) }
  pcCombatModeServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft, kind: 'command' | 'fidget' | 'knockdown' = 'command') { return _M._m_pcCombatModeServices(this, world, parent, draft, kind) }
  pcAttackRequestServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
    return this._p_pcAttackGroundServices(world, parent, draft, false)
  }
  pcCombatIntentionServices(
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ) {
    return this._p_pcAttackGroundServices(world, parent, draft, true)
  }
  _p_pcAttackGroundServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft, intention: boolean) { return _M._m__p_pcAttackGroundServices(this, world, parent, draft, intention) }
  pcStrikeServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
    return this._p_pcStrikePhysicalServices(world, parent, draft, false)
  }
  pcStrikeCleanupServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
    return this._p_pcStrikePhysicalServices(world, parent, draft, true)
  }
  _p_pcStrikePhysicalServices(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft, cleanup: boolean) { return _M._m__p_pcStrikePhysicalServices(this, world, parent, draft, cleanup) }
  assertPcPlanningServices(cap: AuthorityServerPcPlanningServices, world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcPlanningServices(this, cap, world, parent, draft) }
  assertPcPlanningSceneryGoalPolicy(
    cap: AuthorityServerPcPlanningServices,
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): void {
    pcPlanningServicesAssert.call(this, cap, world, parent, draft)
    const row = npcPlanningWeakGet.call(this._p_pcPlanningServices, cap) as PcPlanningServices
    row.sceneryRequired = true
    pcPlanningServicesAssert.call(this, cap, world, parent, draft)
  }
  readPcPlanningServices(
    cap: AuthorityServerPcPlanningServices,
    world: AuthorityOriginalSpellWorld,
    parent: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): AuthorityServerPcPlanningOwners {
    pcPlanningServicesAssert.call(this, cap, world, parent, draft)
    return (npcPlanningWeakGet.call(this._p_pcPlanningServices, cap) as PcPlanningServices).value
  }
  disposePcPlanningServices(cap: AuthorityServerPcPlanningServices) { return _M._m_disposePcPlanningServices(this, cap) }
  capturePcCrossing(cap: AuthorityServerPcPlanningServices, world: AuthorityOriginalSpellWorld, motion: AuthorityOriginalPcMotion, token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft, phase: 'check' | 'refresh') { return _M._m_capturePcCrossing(this, cap, world, motion, token, draft, phase) }
  _p_assertPcCrossing(f: PcLocationPlanningFactory, crossing: PcPlanningServices['crossings'][number]) { return _M._m__p_assertPcCrossing(this, f, crossing) }
  /** Reads only at the genuine center callback; the host read set is reviewed
   * at whole-world boundaries, never halfway through Ground/pose rewind. */
  performPcCenter(cap: AuthorityServerPcPlanningServices, world: AuthorityOriginalSpellWorld, motion: AuthorityOriginalPcMotion, token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft, operation: import('./AuthorityOriginalPcMotion').AuthorityOriginalPcCenterOperation) { return _M._m_performPcCenter(this, cap, world, motion, token, draft, operation) }
  assertPcCenterQueries(cap: AuthorityServerPcPlanningServices, world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) { return _M._m_assertPcCenterQueries(this, cap, world, parent, draft) }
  pcPlanningServiceCount(): number {
    return sourceAttackFactoryApply(
      Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
      this._p_pcPlanningOpen,
      [],
    ) as number
  }

  /** Real Native role, separate from Run/Speech. Brand/factory/native cursor
   * admission precedes every Source or map/AI supplier. */
  captureAttackPlanningServices(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) { return _M._m_captureAttackPlanningServices(this, native, capture, draft) }
  /** Passive complete identity fence; no live draft method or Source provider. */
  assertAttackPlanningServices(token: AuthorityServerAttackPlanningServices, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') { return _M._m_assertAttackPlanningServices(this, token, native, capture, draft, phase) }
  /**43E770/444270: capture the tile hook before the write, then invoke
   * its copied SCR header after the genuine LOCATION/OFFSET stage. The
   * defining World owns the additional reached mode2 light branch. */
  captureAttackCrossingRefresh(token: AuthorityServerAttackPlanningServices, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, phase: 'check' | 'refresh', callback: import('./AuthorityOriginalAttackPayload').AuthorityOriginalAttackCallback) { return _M._m_captureAttackCrossingRefresh(this, token, native, capture, draft, phase, callback) }
  _p_assertAttackCrossingRefresh(f: AttackPlanningFactory, crossing: AttackPlanningServices['crossings'][number]) { return _M._m__p_assertAttackCrossingRefresh(this, f, crossing) }
  /** Reached Scenery goal reads enroll this genuine retained Native capsule.
   * Every later pre-Motion/outer-undo close rechecks the finite writer policy. */
  assertAttackPlanningSceneryGoalPolicy(token: AuthorityServerAttackPlanningServices, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') { return _M._m_assertAttackPlanningSceneryGoalPolicy(this, token, native, capture, draft, phase) }
  _p_assertPcLocationSceneryPolicy(f: PcLocationPlanningFactory) { return _M._m__p_assertPcLocationSceneryPolicy(this, f) }
  _p_assertAttackPlanningSceneryPolicy(f: AttackPlanningFactory, native: AuthorityOriginalAttackNative) { return _M._m__p_assertAttackPlanningSceneryPolicy(this, f, native) }
  readAttackPlanningServices(
    token: AuthorityServerAttackPlanningServices,
    native: AuthorityOriginalAttackNative,
    capture: AuthorityOriginalAttackPlanningCapture,
    draft: ScriptTransactionDraft,
  ): AuthorityServerAttackPlanningOwners {
    attackPlanningAssert.call(this, token, native, capture, draft, 'pre-motion')
    return (npcPlanningWeakGet.call(this._p_attackPlanningServices, token) as AttackPlanningServices).value
  }
  disposeAttackPlanningServices(token: AuthorityServerAttackPlanningServices): void {
    const row =
      token && typeof token === 'object'
        ? (npcPlanningWeakGet.call(this._p_attackPlanningServices, token) as AttackPlanningServices | undefined)
        : undefined
    if (!row) return
    for (const crossing of row.crossings) crossing.tile.dispose()
    disposeAuthorityRawPlanningData(row.raw)
    npcPlanningWeakDelete.call(this._p_attackPlanningServices, token)
    npcPlanningSetDelete.call(this._p_attackPlanningOpen, token)
  }
  attackPlanningServiceCount(): number {
    return sourceAttackFactoryApply(
      Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
      this._p_attackPlanningOpen,
      [],
    ) as number
  }

  /** Genuine Source Server role capsule. Full Source/gameplay reviews remain
   * outside this raw service-identity closure and outside the numeric solver. */
  captureNpcPlanningServices(route: AuthorityOriginalNpcRouteWorld, expected: AuthorityOriginalNpcRouteWorldOptions) { return _M._m_captureNpcPlanningServices(this, route, expected) }
  /** Passive: no draft assert, SourceOffset, AI, pose or other provider runs. */
  assertNpcPlanningServices(cap: AuthorityServerNpcPlanningServices, route: AuthorityOriginalNpcRouteWorld, expected: AuthorityOriginalNpcRouteWorldOptions) { return _M._m_assertNpcPlanningServices(this, cap, route, expected) }
  readNpcPlanningServices(
    cap: AuthorityServerNpcPlanningServices,
    route: AuthorityOriginalNpcRouteWorld,
    expected: AuthorityOriginalNpcRouteWorldOptions,
  ): AuthorityServerNpcPlanningServiceOwners {
    npcPlanningAssert.call(this, cap, route, expected)
    return (npcPlanningWeakGet.call(this._p_npcPlanningServices, cap) as NpcPlanningServices).value
  }
  disposeNpcPlanningServices(cap: AuthorityServerNpcPlanningServices): void {
    const binding =
      cap && typeof cap === 'object'
        ? (npcPlanningWeakGet.call(this._p_npcPlanningServices, cap) as NpcPlanningServices | undefined)
        : undefined
    if (!binding) return
    disposeAuthorityRawPlanningData(binding.raw)
    npcPlanningWeakDelete.call(this._p_npcPlanningServices, cap)
    npcPlanningSetDelete.call(this._p_npcPlanningOpen, cap)
  }
  npcRouteSourceSuppliers(catalog: import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']) { return _M._m_npcRouteSourceSuppliers(this, catalog) }
  /** Finite fresh-model writer policy, minted only during actual Source load.
   * No ScriptDraft or ordinary pose read: valid during common apply/undo too. */
  assertNpcRouteSourceServerPolicy(world: AuthorityOriginalSpellWorld, expected: import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings) { return _M._m_assertNpcRouteSourceServerPolicy(this, world, expected) }
  get activeConversation(): { readonly targetId: string } | null {
    return this.originalConversations?.active ?? this.conversations?.active ?? this.merchants?.active ?? null
  }
  /** Modern host policy: sample the active native scheme at the canonical game
   * hour after successful world effects. Native event13 remaining-phase and
   * load-reschedule chronology are not serialized by this profile. */
  refreshOriginalMapLighting() { return _M._m_refreshOriginalMapLighting(this) }

  get pcMotionOwner(): AuthorityOriginalPcMotion | null {
    return this.sourceSpellWorld ? (pcWorldOwner.call(this.sourceSpellWorld) as AuthorityOriginalPcMotion | null) : null
  }
  get npcMotionOwner(): AuthorityOriginalNpcMotion | null {
    return this.options.npcMotion?.profile !== 'source-critter-motion-v1' &&
      this.options.npcMotion &&
      this.sourceSpellWorld
      ? (npcWorldOwner.call(this.sourceSpellWorld) as AuthorityOriginalNpcMotion | null)
      : null
  }
  sourceScreenOffset(actor: AuthorityEntity) { return _M._m_sourceScreenOffset(this, actor) }

  get itemSpellBackend() {
    return this.sourceSpellWorld?.backend ?? this.ownedItemSpellBackend
  }

  assertHealthyWorld(): void {
    const failure = this.worldFault ?? this.scripts?.engine.failure
    if (failure)
      throw Object.assign(new Error(`Authoritative world stopped after a failed rollback: ${failure.message}`), {
        code: 'WORLD_FAILED',
      })
  }
  /** A genuine source PC frame changes pose/current word only. Keep its
   * published allocation lineage, and share one native light/render candidate
   * with the Aid/Pool prefix. General/mixed operations retain the full universe
   * and population path below; no actor admission is inferred here. */
  preparePcMotionWorldCommit(draft: ScriptTransactionDraft, pc: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>) { return _M._m_preparePcMotionWorldCommit(this, draft, pc) }

  /** Rotate canonical current words before deriving the same Source light frame.
   * Queue-only changes are composed by prepareFinalizedWorld even without pixels. */
  prepareActorAnimationWorldCommit(draft: ScriptTransactionDraft, actor: PreparedAuthorityOriginalActorAnimation, overlayLightOperations: boolean, overlayWordOperations: boolean, pc?: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>) { return _M._m_prepareActorAnimationWorldCommit(this, draft, actor, overlayLightOperations, overlayWordOperations, pc) }

  /** The World capture prefix owns native target notifications. Install it
   * before Queue -> Route -> Motion and the derived Ground/Light/Pool frame;
   * publication runs in reverse so the captured bindings outlive the Queue. */
  prepareNpcMotionWorldCommit(draft: ScriptTransactionDraft, bundle: PreparedNpcMovementWorld, overlayLightOperations: boolean, overlayWordOperations: boolean) { return _M._m_prepareNpcMotionWorldCommit(this, draft, bundle, overlayLightOperations, overlayWordOperations) }

  /** One actual Reference universe owns both maintenance's unchanged registry
   * and NPC constructor captures. Keep every real cleanup Motion/word effect. */
  prepareNpcPickupRequestWorldCommit(draft: ScriptTransactionDraft, bundle: PreparedNpcMovementWorld, value: AuthorityItemFinalCandidate, plan: AuthorityItemSpatialPlan) { return _M._m_prepareNpcPickupRequestWorldCommit(this, draft, bundle, value, plan) }

  /** The producers supply operation-time poses. The final registry supplies
   * allocation authority; neither a path nor a final roster invents lifecycle
   * operations. References, ground lists, render words and lights cross one
   * undo barrier after their common physical placement has installed. */
  prepareNativeProjectileWorldCommit(draft: ScriptTransactionDraft, value: AuthorityItemFinalCandidate, grant: AuthorityOriginalProjectileRegistration, plan: ReturnType<typeof readAuthorityProjectileWorldPlan> & {}) { return _M._m_prepareNativeProjectileWorldCommit(this, draft, value, grant, plan) }
  prepareReferenceWorldCommit(references: PreparedRuntimeReferences, registry: ReadonlyMap<string, Entity>, options: {
      registration?: ReturnType<Manager['prepareStagedEntities']>
      links?: PreparedAuthoritySpatialMoves
      operations?: readonly (
        | AuthorityItemSpatialOperation
        | { readonly kind: 'move'; readonly movement: AuthoritySpatialMove }
      )[]
      unavailable?: readonly unknown[]
      lightOperations?: readonly ObjectLightPopulationOperation[]
      lightFlagsAt?: readonly Readonly<{ index: number; operation: ObjectLightPopulationOperation }>[]
      seedContext?: NonNullable<Parameters<AuthorityObjectLightSeeds['capture']>[1]>
      spellDraft?: ScriptTransactionDraft
      spellRestore?: readonly PreparedScriptParticipant[]
      placements?: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>
      restore?: unknown
      /** Saved Ammo metadata has its own outer physical participant. */
      ammoRestore?: true
      /** Full checkpoint source binding already belongs to spellRestore. */
      sourceRestore?: true
      /** Actor cleanup validates the still-current light/reference population. */
      sourceBeforeReferences?: readonly PreparedAuthoritySpatialMoves[]
      /** Genuine restore owners install after References, before derived readers. */
      sourceBeforeDerived?: readonly PreparedAuthoritySpatialMoves[]
      /** Exact Ownership participant paired with this runtime registration. */
      ownershipFlags?: OwnershipTerrainFlags
      /** Sealed exact draft, including allocation-free inventory writes. */
      itemCandidate?: {
        readonly transactions: AuthorityItemTransactions
        readonly value: AuthorityItemFinalCandidate
        readonly draft: ScriptTransactionDraft
      }
      sourceRegistrationPrefix?: AuthorityOriginalSourceRegistrationPrefix
      pcCorpse?: AuthorityOriginalPcCorpse
      npcCorpse?: AuthorityOriginalNpcCorpse
      npcDestruction?: AuthorityOriginalNpcDestruction
      registrationReview?: NpcCapturedReview
      registrationReference?: PreparedAuthoritySpatialMoves
      npcPickupRequest?: {
        readonly referenceParticipant: PreparedAuthoritySpatialMoves
        readonly children: readonly PreparedAuthoritySpatialMoves[]
        readonly review: NpcCapturedReview
      }
      npcEquipmentFlags?: readonly (
        | import('./AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue
        | import('./AuthorityOriginalNpcRouteWorld').PreparedAuthorityOriginalNpcRouteRead
      )[]
      npcPickupEffect?: readonly import('./AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue[]
      pcMotion?: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>
    } = {}) { return _M._m_prepareReferenceWorldCommit(this, references, registry, options) }

  /** An individual movement frame has no allocation-table rebuild. Its native
   * DD020 position write still shares the ground-list undo barrier. */
  prepareMovementCommit(operations: readonly AuthoritySpatialMove[], playerPlacement?: PreparedPartyPlacement) { return _M._m_prepareMovementCommit(this, operations, playerPlacement) }
  originalLoadedObjectsAt(mapId: string, location: Position) { return _M._m_originalLoadedObjectsAt(this, mapId, location) }

  prepareRegisteredNpcWorld(world: PreparedNpcBirthWorld, registration: ReturnType<Manager['prepareStagedEntities']>, ownershipFlags?: OwnershipTerrainFlags) { return _M._m_prepareRegisteredNpcWorld(this, world, registration, ownershipFlags) }

  captureReferenceUniverse(options: Omit<
      Parameters<typeof captureAuthorityReferenceUniverse>[0],
      'initial' | 'npcBirths' | 'itemBirths' | 'containerBirths' | 'projectileBirths' | 'bloodBirths' | 'gold'
    > = {}, supplierReview?: Parameters<typeof captureAuthorityReferenceUniverse>[1]) { return _M._m_captureReferenceUniverse(this, options, supplierReview) }

  campaignServices() { return _M._m_campaignServices(this) }

  campaignService() { return _M._m_campaignService(this) }
  /** Original Near runs one candidate-aware permission query. Its ordinary
   * veto effects commit; opening remains the later movement action. */
  originalNearPortalPermission(actor: AuthorityEntity, portal: AuthorityEntity, rotation: number) { return _M._m_originalNearPortalPermission(this, actor, portal, rotation) }
  preparePartyDraft(party: PartySnapshot, draft: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[] = []) { return _M._m_preparePartyDraft(this, party, draft, orders) }
  finalizePartyDraft(draft: ScriptTransactionDraft) { return _M._m_finalizePartyDraft(this, draft) }
  appendSpatialMoves(draft: ScriptTransactionDraft, operations: readonly AuthoritySpatialMove[]): void {
    if (operations.length)
      this.spatialMoves.set(draft, Object.freeze([...(this.spatialMoves.get(draft) ?? []), ...operations]))
  }
  _p_supportsNativeTempleMap(map: AuthorityMap) { return _M._m__p_supportsNativeTempleMap(this, map) }
  _p_nativeAwayFromCombatMap(): boolean {
    return !!this._p_pcCombatFactory && this.map !== this._p_pcCombatFactory.map
  }
  preparePartyTravel(map: AuthorityMap, point: Position, off: Readonly<Record<string, boolean>>, draft?: ScriptTransactionDraft) { return _M._m_preparePartyTravel(this, map, point, off, draft) }
  invalidateConversations(socket?: object) {
    this.conversations?.invalidate(socket)
    const dialogue = this.originalConversations?.invalidate(socket) ?? false
    return (this.merchants?.invalidate(socket) ?? false) || dialogue
  }

  _p_currentDialogueConnection(socket: Socket, connection: { readonly id: string; sequence: number }): boolean {
    return (
      !this.stopped &&
      this._p_authenticatedDialogueOwners.has(socket) &&
      this._p_dialogueConnections.get(socket) === connection &&
      socket.connected &&
      socket.data.joined === true &&
      socket.data.role === 'owner' &&
      this.io?.sockets.sockets.get(socket.id) === socket
    )
  }
  _p_publishScriptedDialogues(delivered: readonly Socket[]) { return _M._m__p_publishScriptedDialogues(this, delivered) }

  itemSpellRetirementNotification(): () => void {
    // Closing original dialogue opens a Script transaction. Publication may
    // only queue that work; publish() drains it after flushEffects has returned.
    return () => {
      this._p_itemSpellRetirementPending = true
    }
  }

  companionsFor(ai: AuthorityAi) {
    return new AuthorityCompanions(ai, this.player, {
      paused: () => this.paused,
      blocked: id =>
        this.activeConversation?.targetId === id
          ? 'Finish the conversation before giving orders'
          : !this.scripts.canRunAi(id)
            ? 'This companion is controlled by a game script'
            : null,
    })
  }
  _p_npcHealingEpochWrites(mapEpoch: number, scriptEpoch: number) { return _M._m__p_npcHealingEpochWrites(this, mapEpoch, scriptEpoch) }

  prepareActivation(map: AuthorityMap) { return _M._m_prepareActivation(this, map) }

  async start() { return _M._m_start(this) }

  /** Retire only this connection. Clearing disclosure history is safe
   * after joined=false: these rows can never be sent on the old live timeline. */
  retireNativeItemAudience(socket: Socket, rejectJoin?: () => void) { return _M._m_retireNativeItemAudience(this, socket, rejectJoin) }

  onConnection(socket: Socket) { return _M._m_onConnection(this, socket) }

  reject(id: unknown, code: string, message: string) {
    return {
      ok: false,
      version: PROTOCOL_VERSION,
      id: integer(id) && id > 0 ? id : null,
      code,
      message,
      reason: message,
      revision: this.revision,
    }
  }

  command(socket: CommandSocket, input: unknown) {
    // Reauthenticate in dispatchCommand after the current frame completes.
    // No mutation command may split a Source clock from its remaining lanes.
    if (this._p_cooperativeFrame.busy) return this._p_deferredCommand(socket, input)
    return this._p_commandNow(socket, input)
  }
  async _p_deferredCommand(socket: CommandSocket, input: unknown) {
    while (this._p_cooperativeFrame.busy) await this._p_cooperativeFrame.whenIdle()
    return this._p_commandNow(socket, input)
  }
  _p_commandNow(socket: CommandSocket, input: unknown) { return _M._m__p_commandNow(this, socket, input) }

  dispatchCommand(socket: CommandSocket, input: unknown) { return _M._m_dispatchCommand(this, socket, input) }

  travelToExit(command: TravelCommand) { return _M._m_travelToExit(this, command) }
  activateExit(id: string) { return _M._m_activateExit(this, id) }
  finishExit(id: string) {
    this.invalidateConversations()
    this.lastCommand = {
      id: this.lastCommand?.id,
      type: this.lastCommand?.type,
      status: 'completed',
      result: { kind: 'travel', targetId: id },
    }
  }
  beginMove(command: CommandBase, target: Position, pendingTravelId?: string) { return _M._m_beginMove(this, command, target, pendingTravelId) }

  /** Native4341C0/433C80 own the destination and original path bank. The ACK
   * contains only the accepted origin; later snapshots project actual poses. */
  beginSourcePcLocationMove(command: CommandBase, target: Position, runRequested: boolean) { return _M._m_beginSourcePcLocationMove(this, command, target, runRequested) }
  completeSourcePcLocationMove() { return _M._m_completeSourcePcLocationMove(this) }

  /** Trusted host route metadata is enlisted beside the semantic Motion/Aid
   * receipts. It grants no physical pose and rewinds if the common world fails. */
  stagePcWalkRoute(draft: ScriptTransactionDraft, values: OwnWrite[]) { return _M._m_stagePcWalkRoute(this, draft, values) }
  pcWalkPublicationFault(failure: unknown) { return _M._m_pcWalkPublicationFault(this, failure) }
  guardPcWalkPublication(common: PreparedAuthoritySpatialMoves) { return _M._m_guardPcWalkPublication(this, common) }
  assertPcWalkDraft(draft: ScriptTransactionDraft): void {
    if (!this.pcMotionOwner || pcHasTravel.call(this.scripts.engine, draft, ACTOR_ID))
      throw new Error('Source PC Walk cannot share a queued travel draft')
    const actor = readAuthorityResourceActor(this.resources, this.player, draft)
    if (actor.profile !== 'original-pc64' || actor.life !== 'conscious' || draft.objectIsOff(ACTOR_ID))
      throw new Error('Source PC Walk requires its conscious active controlled actor')
  }
  assertSourceAnimationDraft(draft: ScriptTransactionDraft) { return _M._m_assertSourceAnimationDraft(this, draft) }
  commitPcWalk(prepare: (owner: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft) => void, values: OwnWrite[]) { return _M._m_commitPcWalk(this, prepare, values) }
  beginNativeMovement(command: CommandBase, path: Position[], target: Position, runRequested: boolean, pendingUse?: PendingUse, pendingUseKind?: PendingUseKind) { return _M._m_beginNativeMovement(this, command, path, target, runRequested, pendingUse, pendingUseKind) }
  /** Genuine conscious cancellation retains the last accepted native offset.
   * Travel/death require separate prepared joins and are refused by this mode. */
  interruptNativeMovement(movement: Movement, code: string, message: string) { return _M._m_interruptNativeMovement(this, movement, code, message) }
  /** Run arrival effects once for the ACTUAL committed crossing. A diagonal
   * source segment may have two such points before its target-center callback. */
  nativePcArrival(movement: Movement, from: Position, to: Position) { return _M._m_nativePcArrival(this, movement, from, to) }
  /** Replan only after a genuine native center drifted from the planned tile.
   * The new immutable cursor retains the original command, final goal and Use lease. */
  replanNativePcRoute(movement: Movement, current: Position) { return _M._m_replanNativePcRoute(this, movement, current) }
  completeNativeSegment(movement: Movement) { return _M._m_completeNativeSegment(this, movement) }
  nativePcActualReservation() { return _M._m_nativePcActualReservation(this) }
  nativePcSegmentReserved(movement: Movement): boolean {
    const from = movement.path[movement.index]!,
      to = movement.path[movement.index + 1]!,
      current = position(this.player),
      cells: Position[] = from[0] !== to[0] && from[1] !== to[1] ? [[from[0], to[1]], [to[0], from[1]], to] : [to]
    // Explicit conservative host collision policy: reserve the remaining
    // adjacent rectangle, never treat an accepted offset-only frame as travel.
    return cells.some(point => !same(point, current) && this.ai?.isReserved(point))
  }
  /** Bounded due-debt policy: exactly one elapsed tick, then at most eight
   * zero-time ticks. Each frame commits before its crossing callbacks and any
   * center-only continue/finish. A later tick retains all outstanding deadline
   * debt; no wall interpolation, synthetic delta or second time scale is used. */
  advanceNativeMovement(elapsed: number) {
    return runSynchronousFrame(this._p_nativeMovementSteps(elapsed))
  }
  *_p_nativeMovementSteps(
    elapsed: number,
  ) { return yield* _M._m__p_nativeMovementSteps(this, elapsed) }

  /** One accepted Source clock opens the common pump before scheduled SCR.
   * Calendar/Pool follow those scripts in the same draft. The World then drains
   * genuine selected lane events before bounded plain PC frame debt. */
  advanceSourceAnimation(elapsed: number) {
    return runSynchronousFrame(this._p_sourceAnimationSteps(elapsed))
  }
  *_p_sourceAnimationSteps(
    elapsed: number,
  ) { return yield* _M._m__p_sourceAnimationSteps(this, elapsed) }

  sourceUsePublicationFault(failure: unknown) { return _M._m_sourceUsePublicationFault(this, failure) }
  assertSourceUsePublication(transaction: ReturnType<AuthorityScripts['prepareUse']>): void {
    if (!this.options.pcMotion) return
    if (transaction?.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
    this.assertHealthyWorld()
  }
  /** The native route has already retired as centered Stand. Only this one
   * terminal dispatch may apply its retained target; partial crossings never do. */
  completePendingUse(movement: Movement) { return _M._m_completePendingUse(this, movement) }
  applyPendingUse(movement: Movement) { return _M._m_applyPendingUse(this, movement) }
  applyUse(interactions:
      | CorpseInteractions
      | DoorInteractions
      | ContainerInteractions
      | GroundInteractions
      | ConversationInteractions
      | OriginalConversations
      | ScriptUseInteractions, pending: PendingUse) { return _M._m_applyUse(this, interactions, pending) }

  heldPotion(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldPotion(this, id, draft) }

  heldItemSpell(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldItemSpell(this, id, draft) }

  heldNewspaper(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldNewspaper(this, id, draft) }

  prepareWrittenPresentation(kind: ScriptWrittenKind, startLine: number, recipientId: string | null, draft: ScriptTransactionDraft) { return _M._m_prepareWrittenPresentation(this, kind, startLine, recipientId, draft) }

  heldWrittenText(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldWrittenText(this, id, draft) }

  heldTechnicalManual(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldTechnicalManual(this, id, draft) }
  heldSchematic(id: string, draft?: ScriptTransactionDraft) { return _M._m_heldSchematic(this, id, draft) }
  /**462CC0 Use1/AP4, then Written subtype5's4B0120. Knowledge is
   * appended before Destroy2; its veto does not undo successful learning. */
  useHeldSchematic(command: ItemUseCommand) { return _M._m_useHeldSchematic(this, command) }
  /**462CC0: Use1, AP4 even on veto, then the Generic flag0 no-op default.
   * Original2913..2920 publish their private book through SCR64 after commit. */
  useHeldTechnicalManual(command: ItemUseCommand) { return _M._m_useHeldTechnicalManual(this, command) }

  /** Same native Use1/AP4/default order as newspapers. Text and local art
   * availability validate before commit; the requesting owner alone gets it. */
  useHeldWrittenText(command: ItemUseCommand) { return _M._m_useHeldWrittenText(this, command) }

  /**462CC0 Use1/SkipDefault, inactive realtime AP4, then56BB60. The document
   * is prepared before commit and travels only in the requesting owner's ACK. */
  useHeldNewspaper(command: ItemUseCommand) { return _M._m_useHeldNewspaper(this, command) }

  _p_findLiveSourceItemSpellTarget(id: string) { return _M._m__p_findLiveSourceItemSpellTarget(this, id) }

  /** Target capabilities come from the selected backend and live allocation.
   * Source NPCs need no authored Combat actor or public attack permission. */
  itemSpellTarget(id: string, spellId: 150 | 189 = 150) { return _M._m_itemSpellTarget(this, id, spellId) }

  potionTarget(id: string) { return _M._m_potionTarget(this, id) }

  /** Source425130 uses tile Chebyshev range1. This owned host's line-of-use
   * policy uses current wall/Portal opacity and forbids diagonal corner cuts;
   * it does not claim parity with native ShootThrough/ray traversal43FDC0. */
  potionUseRange(origin: Position, target: AuthorityEntity) { return _M._m_potionUseRange(this, origin, target) }

  /** A route endpoint is only a range candidate. Source ray admission uses the
   * actual parent position after arrival and is rechecked before consumption. */
  itemUseRange(origin: Position, target: AuthorityEntity, spellId: 150 | 189 = 150) { return _M._m_itemUseRange(this, origin, target, spellId) }

  applyHeldPotion(pending: PendingItemUse) { return _M._m_applyHeldPotion(this, pending) }

  useHeldItem(command: ItemUseCommand) { return _M._m_useHeldItem(this, command) }

  useTarget(command: TargetCommand) { return _M._m_useTarget(this, command) }

  inspectContainer(command: TargetCommand) { return _M._m_inspectContainer(this, command) }

  /** Modern owner hover/base-description command. Native selected detail
   * windows/action checks remain separately gated; this is not native32. Text
   * is private, while successful SAP_EXAMINE effects use ordinary authority
   * transactions and publication. No implicit script replay on stale replies. */
  examineObject(command: ExamineCommand) { return _M._m_examineObject(this, command) }

  inspectInventory(command: CommandBase) { return _M._m_inspectInventory(this, command) }

  inspectCompanions(command: CommandBase) {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: this.companions.view(),
      revision: this.revision,
    }
  }

  inspectCombat(command: CommandBase) { return _M._m_inspectCombat(this, command) }

  /** Private intentions include a bounded approach; public CombatAction remains
   * an actual strike. No movement plan grants original campaign combat support. */
  privateCombatView() { return _M._m_privateCombatView(this) }

  changeCombat(command: CombatCommand) { return _M._m_changeCombat(this, command) }

  nativeCombatLifetimeFailure(command: { id: number; expectedRevision: number; scriptEpoch?: number }) { return _M._m_nativeCombatLifetimeFailure(this, command) }
  sourceCombatTargetLabel(target: AuthorityEntity) { return _M._m_sourceCombatTargetLabel(this, target) }
  nativePcCombatView(draft: ScriptTransactionDraft, admitNextAttack = true) { return _M._m_nativePcCombatView(this, draft, admitNextAttack) }
  changeNativePcCombat(command: CombatCommand) { return _M._m_changeNativePcCombat(this, command) }
  changeEquipment(command: EquipmentCommand) { return _M._m_changeEquipment(this, command) }

  changeNativePcCombatMode(command: Extract<EquipmentCommand, { type: 'combat-mode' }>) { return _M._m_changeNativePcCombatMode(this, command) }

  orderCompanion(command: CompanionOrderCommand) { return _M._m_orderCompanion(this, command) }

  inspectJournal(command: CommandBase) { return _M._m_inspectJournal(this, command) }

  inspectTownmap(command: TownmapCommand) { return _M._m_inspectTownmap(this, command) }

  /** Campaign tiers stay in the controlled owner's private character responses. */
  characterView(): ReturnType<CharacterProgression['view']> {
    const view = this.progression.view(),
      campaign = this.originalCampaign
    if (!campaign || !view.supported || !('skills' in view) || !view.skills) return view
    const playerId = this.player.id
    const basicTraining = readCharacterBasicTrainingView({
      profile: 'original-basic-training-v1',
      tiers: Array.from({ length: 12 }, (_, skillId) => campaign.skillTraining(playerId, skillId)),
    })
    return { ...view, skills: Object.freeze({ ...view.skills, basicTraining }) }
  }

  inspectCharacter(command: CommandBase) { return _M._m_inspectCharacter(this, command) }

  characterCreation(command: CreationCommand | PlainCommand) { return _M._m_characterCreation(this, command) }

  buyAttribute(command: AttributeCommand) { return _M._m_buyAttribute(this, command) }

  buySkill(command: SkillCommand) { return _M._m_buySkill(this, command) }

  inspectSchematics(command: CommandBase) { return _M._m_inspectSchematics(this, command) }

  craftSchematic(command: CraftCommand) { return _M._m_craftSchematic(this, command) }

  buyTechnical(command: DisciplineCommand | SkillCommand) { return _M._m_buyTechnical(this, command) }

  converse(socket: CommandSocket, command: TargetCommand | ReplyCommand | CloseConversationCommand) { return _M._m_converse(this, socket, command) }

  closeMerchant(socket: CommandSocket, command: CloseMerchantCommand) { return _M._m_closeMerchant(this, socket, command) }

  buyMerchant(socket: CommandSocket, command: BuyMerchantCommand) { return _M._m_buyMerchant(this, socket, command) }

  sellMerchant(socket: CommandSocket, command: SellMerchantCommand) { return _M._m_sellMerchant(this, socket, command) }

  /** Invalidation context only. Approved targets still come exclusively from
   * the genuine private item result. Neither resource clocks nor another
   * actor's sequence can cause an owner inventory request. */
  itemSpellActionContext() { return _M._m_itemSpellActionContext(this) }
  itemSpellInventoryContext(snapshot: {
      resources?: ReturnType<AuthorityResources['publicView']>
      combat?: ReturnType<AuthorityCombat['publicView']>
    }, actionContext?: string | null) { return _M._m_itemSpellInventoryContext(this, snapshot, actionContext) }

  privateItemResult<T extends ItemResult>(result: T) { return _M._m_privateItemResult(this, result) }

  groundDescriptor(row: GroundItem) {
    const entity = this.ownership.items.get(row.id)?.entity
    return {
      ...row,
      label:
        (entity && this.potionInventory?.source(entity)?.label) ||
        this.itemDisplay?.labelFor(entity, row.label) ||
        row.label,
      ...(this.admittedOrdinaryItem(row.id) ? { profile: 'original-item-transfer-v1' as const } : {}),
    }
  }

  /** Fixed source admission is separate from the public rendering roster.
   * Neither a Food type label nor an arbitrary converted item grants pickup. */
  admittedPotion(id: string, draft?: ScriptTransactionDraft) {
    if (!this.potionInventory || !this.nativeItemTransfers || !this.itemDecay) return null
    const view = this.ownership.itemView(id, draft)
    return view && !view.destroyed && this.potionInventory.source(view.entity) && this.ownership.isNativeItem(id, draft)
      ? view
      : null
  }

  /** UI admission uses the same private retail source/profile as ordinary
   * native transfers. Renderer templates and broad type labels grant nothing. */
  admittedOrdinaryItem(id: string, draft?: ScriptTransactionDraft) { return _M._m_admittedOrdinaryItem(this, id, draft) }

  dropNativeOrdinaryItem(
    id: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>,
  ) {
    if (!this.nativeItemDrops) throw new Error('Native item drop services are unavailable')
    return this.nativeItemDrops.drop(id, this.player.sourcePath, draft, invocation)
  }

  transferOrdinaryItem(command: GroundCommand | TransferCommand, native = false) { return _M._m_transferOrdinaryItem(this, command, native) }

  transferNativeItemBatch(command: TransferCommand & { type: 'take-all' }, expectedIds: readonly string[]) { return _M._m_transferNativeItemBatch(this, command, expectedIds) }

  maintainRemovedJunkPile(
    id: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>,
  ): void {
    this.junkPiles?.maintain(id, draft, invocation)
  }

  /** Ground Gold is admitted by the currency ledger and the full source-world
   * drop services, independently of its public Base/Visual presentation. */
  admittedGroundGold(id: string, draft?: ScriptTransactionDraft) { return _M._m_admittedGroundGold(this, id, draft) }

  heldGroundGold(id: string): boolean {
    const view = this.admittedGroundGold(id)
    return (
      !!view &&
      view.parent === this.player.sourcePath &&
      this.gold!.amount(id) > 0 &&
      this.gold!.recipientPile(this.player.sourcePath)?.id === id
    )
  }

  /** This is a receipt projection, never a repair of the native critter cache.
   * An Insert21 hook may leave a different positive pile held, or no pile. */
  finalHeldGold(preferred?: string): string | undefined {
    const rows = this.ownership.ownedEntries(this.player.sourcePath).filter(row => {
      const view = this.admittedGroundGold(row.id)
      return !!view && view.parent === this.player.sourcePath && this.gold!.amount(row.id) > 0
    })
    const cached = this.gold!.recipientPile(this.player.sourcePath)?.id
    return rows.find(row => row.id === cached)?.id ?? rows.find(row => row.id === preferred)?.id ?? rows[0]?.id
  }

  transferGroundGold(command: GroundCommand | Exclude<TransferCommand, { type: 'take-all' }>) { return _M._m_transferGroundGold(this, command) }

  transferGroundItem(command: GroundCommand) { return _M._m_transferGroundItem(this, command) }

  transferItem(command: TransferCommand) { return _M._m_transferItem(this, command) }

  setPaused(command: PlainCommand) {
    if (this._p_cooperativeFrame.busy)
      return this.reject(command.id, 'BUSY', 'Wait for the authoritative frame to complete')
    return runSynchronousFrame(this._p_setPausedSteps(command))
  }
  async setPausedAsync(command: PlainCommand) {
    while (this._p_cooperativeFrame.busy) await this._p_cooperativeFrame.whenIdle()
    if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
    return (
      (await this._p_cooperativeFrame.run(this._p_setPausedSteps(command, true))) ??
      this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
    )
  }
  *_p_setPausedSteps(command: PlainCommand, cooperative = false) { return yield* _M._m__p_setPausedSteps(this, command, cooperative) }

  _p_npcHealingCheckpointImage() { return _M._m__p_npcHealingCheckpointImage(this) }

  _p_prepareNpcHealingRestore(input: unknown, registration: ReturnType<Manager['prepareStagedEntities']> | undefined, context?: OriginalNpcHealingCheckpointRestoreContext) { return _M._m__p_prepareNpcHealingRestore(this, input, registration, context) }

  _p_isStandalonePcDead(): boolean {
    return (
      !this._p_nativeCombatRuntime &&
      !!this._p_pcCombatFactory &&
      readAuthorityResourceActor(this.resources, this.player).life === 'dead'
    )
  }
  pcCheckpointImage(loading = false) { return _M._m_pcCheckpointImage(this, loading) }

  npcMovementCheckpointImage() { return _M._m_npcMovementCheckpointImage(this) }
  npcCheckpointImage() { return _M._m_npcCheckpointImage(this) }

  createCheckpoint() { return _M._m_createCheckpoint(this) }

  _p_checkpointNpcLifetimeFlags: ReadonlyMap<AuthorityEntity, boolean> | null = null
  _p_validatingCheckpoint = false
  validateCheckpoint(document: unknown): CheckpointCandidate {
    if (this._p_validatingCheckpoint) throw checkpointError('CHECKPOINT_INVALID')
    this._p_validatingCheckpoint = true
    try {
      return this._p_validateWorldCheckpoint(document)
    } finally {
      this._p_checkpointNpcLifetimeFlags = null
      this._p_validatingCheckpoint = false
    }
  }
  _p_validateWorldCheckpoint(document: unknown) { return _M._m__p_validateWorldCheckpoint(this, document) }

  prepareNativeCheckpointPlacement(map: AuthorityMap, playerPoint: Position, worldAi: PreparedWorldAiRestore, actor: AuthorityEntity, point: Position, sectors: AuthoritySectorPlacement) { return _M._m_prepareNativeCheckpointPlacement(this, map, playerPoint, worldAi, actor, point, sectors) }

  validateAiPlacements(map: AuthorityMap, ai: AiRestoreMetadata, scripts: PreparedAuthorityRestore, combat: ReturnType<AuthorityCombat['prepareRestore']>, doors: Map<string, boolean>, playerMap: AuthorityMap, playerPoint: Position, candidateNpcs: ReadonlyMap<string, Position>, candidateMaps: ReadonlyMap<string, AuthorityMap | null>, candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities, generatedOff: Readonly<Record<string, boolean>> = {}) { return _M._m_validateAiPlacements(this, map, ai, scripts, combat, doors, playerMap, playerPoint, candidateNpcs, candidateMaps, candidateRegistry, generatedOff) }

  checkpointLocationBlocked(x: number, y: number, candidateDoors: Map<string, boolean>, candidateOff: Readonly<Record<string, boolean>>, candidateNpcs: ReadonlyMap<string, Position> = new Map(), exceptId?: string, candidateLife: Readonly<Record<string, string>> = {}, geometry: AuthorityMap = this.map, candidateMaps: ReadonlyMap<string, AuthorityMap | null> = new Map(), candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities, candidateObjects?: Readonly<{
      poses: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>
      flags: ReadonlyMap<AuthorityEntity, AuthorityEntity['base']['flags']>
      nativeActor?: AuthorityEntity
      nativePlayer?: AuthorityEntity
    }>) { return _M._m_checkpointLocationBlocked(this, x, y, candidateDoors, candidateOff, candidateNpcs, exceptId, candidateLife, geometry, candidateMaps, candidateRegistry, candidateObjects) }

  releaseNpcEquipmentRestore(): void {
    const token = this._p_npcEquipmentRestoreToken
    this._p_npcEquipmentRestoreToken = null
    this._p_npcEquipmentRestoreSnapshot = undefined
    this._p_npcEquipmentRestoreTransaction = null
    this._p_npcEquipmentRestoreMovement = null
    if (token && this._p_npcEquipment) releaseAuthorityOriginalNpcEquipmentOwnershipRestore(this._p_npcEquipment, token)
  }
  releaseNpcAgendaRestore(): void {
    const token = this._p_npcAgendaRestoreToken
    if (token && this._p_npcAgenda) releaseAuthorityOriginalNpcAgendaRestore(this._p_npcAgenda, token)
    this._p_npcAgendaRestoreToken = null
    this._p_npcAgendaRestoreSnapshot = undefined
    this._p_npcAgendaRestoreClock = null
    this._p_npcAgendaRestoreTransaction = null
  }
  applyCheckpoint(candidate: CheckpointCandidate) {
    try {
      return this.applyWorldCheckpoint(candidate)
    } finally {
      this.releaseNpcAgendaRestore()
      this.releaseNpcEquipmentRestore()
    }
  }

  applyWorldCheckpoint(candidate: CheckpointCandidate) { return _M._m_applyWorldCheckpoint(this, candidate) }

  _p_syncBetaRuntimeWithWorld(options?: { readonly ingestMaps?: boolean }) { return _M._m__p_syncBetaRuntimeWithWorld(this, options) }

  _p_buildPartyPresence() { return _M._m__p_buildPartyPresence(this) }

  _p_broadcastBetaSnapshots() { return _M._m__p_broadcastBetaSnapshots(this) }

  async _p_executeBetaCommand(actorId: string, mapId: string, location: readonly [number, number], id: number, raw: Record<string, unknown>) { return _M._m__p_executeBetaCommand(this, actorId, mapId, location, id, raw) }

  _p_dispatchGuestCommand(socket: CommandSocket, raw: Record<string, unknown>) { return _M._m__p_dispatchGuestCommand(this, socket, raw) }

  readonly _p_guestClaimedItems = new Map<string, string>()

  _p_handleChat(sender: PlayerSessionRecord, command: ChatCommand) { return _M._m__p_handleChat(this, sender, command) }

  _p_handleModeration(command: ModerationCommand) { return _M._m__p_handleModeration(this, command) }

  async _p_listSaves(command: PlainCommand) { return _M._m__p_listSaves(this, command) }

  async _p_deleteSave(command: DeleteSaveCommand) { return _M._m__p_deleteSave(this, command) }

  async checkpoint(command: PlainCommand) { return _M._m_checkpoint(this, command) }

  stageNpcEquipment(actorId: string, draft: ScriptTransactionDraft): boolean {
    if (!this._p_npcEquipment) throw new Error('Ordinary Source equipment owner is unavailable')
    return stageDirtyAuthorityOriginalNpcEquipment(this._p_npcEquipment, actorId, draft)
  }
  advanceNpcAgenda(): boolean {
    const profileSpan = authorityProfile.begin('ai', 'NPC agenda')
    try {
      return this._p_npcAgenda ? advanceAuthorityOriginalNpcAgenda(this._p_npcAgenda) : false
    } finally {
      authorityProfile.end(profileSpan)
    }
  }
  /** Modern dirty-equipment tick. This uses the existing Heartbeat permission
   * and private dialogue state; it is not native event10 timer/campaign AI. */
  advanceNpcEquipment() { return _M._m_advanceNpcEquipment(this) }
  advanceSimulation(now: number) {
    if (this._p_cooperativeFrame.busy) return
    return runSynchronousFrame(this._p_advanceSimulationSteps(now))
  }
  _p_profileTickStart?: number
  _p_profileTickSession?: string
  async advanceSimulationAsync(now: number) { return _M._m_advanceSimulationAsync(this, now) }
  /** Host-only discontinuous world/calendar passage, independent of real
   * animation time. Due callbacks retain queue order and re-enqueue relative
   * to the new actual game clock, as with an ordinary accepted clock tick.
   * This primitive grants no player Rest permission or combat regeneration. */
  async passGameTimeAsync(gameMilliseconds: number) { return _M._m_passGameTimeAsync(this, gameMilliseconds) }
  *_p_advanceSimulationSteps(now: number, cooperative = false) { return yield* _M._m__p_advanceSimulationSteps(this, now, cooperative) }

  /** Genuine runtime registrations rebind the selected source owners around
   * the common reference/light prefix. Keep the normal generator clock, births
   * and retained AI active, including between source PC motion frames. */
  advanceOriginalGenerators(clockGameMs: number): boolean {
    const profileSpan = authorityProfile.begin('scripts', 'Generators')
    try {
      if (!this.npcBirths || !this.generatorContext) return false
      const context = this.generatorContext(clockGameMs)
      return this.npcBirths.tick(context)
    } finally {
      authorityProfile.end(profileSpan)
    }
  }

  syncAi() { return _M._m_syncAi(this) }

  /** Ordinary nonzero refresh samples source terrain before exits or scripts.
   * This physical-step effect survives a subsequent script fault. */
  executePositionTerrain(actor: AuthorityEntity, capturedLocation: readonly [number, number]): void {
    const pending = this.positionTerrain?.prepareRefresh(actor, capturedLocation)
    if (!pending) return
    pending.apply()
    if (pending.changed) this.aiActionsChanged = true
  }

  executeTownmapDiscovery(capturedLocation: readonly [number, number]) { return _M._m_executeTownmapDiscovery(this, capturedLocation) }

  /** The physical caller chooses mode before callbacks; queued refresh32 must
   * explicitly choose mode2 even at an unchanged LOCATION. Terrain remains
   * before the intervening jump/exit stage, outside this script-only chain. */
  executePositionScripts(actor: AuthorityEntity, capturedLocation: readonly [number, number], mode: AuthorityPositionScriptMode) { return _M._m_executePositionScripts(this, actor, capturedLocation, mode) }

  /** Native JMP lookup reserves the first PC request before source callbacks.
   * Consume it after the source chain, preparing party formation only then.
   * This synchronous boundary preserves exposed script ordering and first-PC
   * request ownership; it does not reproduce the native clock/pool/type32 pump.
   * A later callback fault cannot revoke the already reserved request. */
  executeOriginalJumpArrival(capturedLocation: Position, mode: AuthorityPositionScriptMode, commandId: number, publish: boolean) { return _M._m_executeOriginalJumpArrival(this, capturedLocation, mode, commandId, publish) }

  applyPlayerStep(origin: Location, target: Location) { return _M._m_applyPlayerStep(this, origin, target) }

  interruptAttackApproach(movement: Movement, code: string, message: string) { return _M._m_interruptAttackApproach(this, movement, code, message) }
  /** Called only at committed tile boundaries. A replan never credits elapsed
   * time to its new path or resets the whole intention's finite work budget. */
  reviewAttackApproach(movement: Movement, now: number) { return _M._m_reviewAttackApproach(this, movement, now) }

  advanceMovement(now: number, publish = true) { return _M._m_advanceMovement(this, now, publish) }

  /** Collect committed source-backed objects, including retained futures.
   * Ownership and quantities stay private; disclosure history is per socket. */
  nativeItemRecords(census?: NativePublicationCensus) { return _M._m_nativeItemRecords(this, census) }

  /** A separate Scenery owner supplies committed blood only. No birth,
   * animation, script, light or reference capability crosses this boundary. */
  nativeBloodRecords(): NativeBloodPublicationRecord[] {
    if (this.stopped || !this.bloodBirths) return []
    if (!this.nativeBloodTemplateHash) throw new Error('Blood publication has no source-backed template')
    return readAuthorityBloodPublicObjects(this.bloodBirths).map(row => ({
      ...row,
      location: [...row.location],
      offset: [...row.offset],
      templateHash: this.nativeBloodTemplateHash!,
    }))
  }

  /** Containers have a distinct source and audience profile. Neither their
   * contents nor the owner's mutable gameplay fields cross this boundary. */
  nativeContainerRecords(census?: NativePublicationCensus) { return _M._m_nativeContainerRecords(this, census) }

  _p_publicLightContext() { return _M._m__p_publicLightContext(this) }
  _p_samePublicLightContext(a: PublicLightFrameContext, b: PublicLightFrameContext) { return _M._m__p_samePublicLightContext(this, a, b) }
  /** One lazy immutable PUBLIC frame per current context in this invocation.
   * Metadata coherence is not actor validation: the first genuine projection
   * still performs its complete live review. Never store this reader on Server. */
  _p_publicLightFrameReader(versionedWalkRoster?: AuthorityRosterVersion) { return _M._m__p_publicLightFrameReader(this, versionedWalkRoster) }
  getSnapshot(audience?: object, serverTime = Date.now()) {
    return this._p_snapshotForAudience(audience, serverTime, this._p_publicLightFrameReader())
  }
  _p_projectNativeInventoryForAudience(audience: object | undefined, nativeRecords: readonly NativeItemPublicationRecord[], nativeIds: ReadonlySet<string>, containerRecords: readonly NativeContainerPublicationRecord[]) { return _M._m__p_projectNativeInventoryForAudience(this, audience, nativeRecords, nativeIds, containerRecords) }
  _p_nativeInventoryForAudience(audience: object | undefined, census?: NativePublicationCensus) { return _M._m__p_nativeInventoryForAudience(this, audience, census) }
  _p_tryVersionedNativeInventoryForAudience(audience: object | undefined, versionedWalkRoster: AuthorityRosterVersion) { return _M._m__p_tryVersionedNativeInventoryForAudience(this, audience, versionedWalkRoster) }

  _p_snapshotForAudience(audience: object | undefined, serverTime: number, readLights: () => LightProjection | null, versionedWalkRoster?: AuthorityRosterVersion) { return _M._m__p_snapshotForAudience(this, audience, serverTime, readLights, versionedWalkRoster) }

  /** Poses have their own ordered snapshots without expiring unrelated private
   * interaction views. Every mutation still revalidates its live preconditions. */
  currentRevision(revision: number): boolean {
    return integer(revision) && revision >= this.mutationRevision && revision <= this.revision
  }

  publish(mutated = true, precheckedActionContext?: string | null, preserveVersionedPublication = false) { return _M._m_publish(this, mutated, precheckedActionContext, preserveVersionedPublication) }

  stop() { return _M._m_stop(this) }
  _p_finishStop() { return _M._m__p_finishStop(this) }
}

bindAuthorityServerPrototype(AuthorityServer)
