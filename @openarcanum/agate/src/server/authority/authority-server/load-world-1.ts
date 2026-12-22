import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  readOriginalPcMotionWorldCheckpoint,
  readAuthoritySourceDialogueHostility,
  prepareAuthoritySourceDialogueActors,
  prepareAuthoritySourceDialogueSpeechFacing,
} from '../AuthorityOriginalSpellWorld'
import { enrollAuthoritySourceNpcBody, setAuthoritySourceNpcScriptRotation } from '../AuthorityOriginalSpellWorld'
import AuthoritySoundSchemes from '../AuthoritySoundSchemes'
import { AUTHORITY_HEARTBEAT_TIMEOUT_MS } from '../../../shared/AuthorityTimeouts'
import { CooperativeFrame, runSynchronousFrame } from '../CooperativeFrame'
import { readAuthorityOriginalSourceAttackPublicPose } from '../AuthorityOriginalSpellWorld'
import { assertAuthoritySourceGroundPlanningCurrentAidProvider } from '../AuthoritySourceGroundOrder'
import type AuthorityOriginalPcMotionInputs from '../AuthorityOriginalPcMotionInputs'
import AuthorityOriginalAttackNative, { disposeAuthorityOriginalAttackNative } from '../AuthorityOriginalAttackNative'
import AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
import {
  readOriginalNativeCombatCheckpoint,
  type OriginalNativeCombatCheckpoint,
} from '../OriginalNativeCombatCheckpoint'
import { validateOriginalPcDeathDecayQueue, type OriginalPcDeathCheckpoint } from '../OriginalPcDeathCheckpoint'
import { validateOriginalNpcDeathQueues, type OriginalNpcDeathCheckpoint } from '../OriginalNpcDeathCheckpoint'
import { prepareAuthorityResourceNativeNpcDeathRestore } from '../AuthorityResources'
import { prepareAuthorityResourceNativePcDeathRestore } from '../AuthorityResources'
import { assertAuthorityOriginalPcStationaryDeathClock } from '../AuthorityOriginalPcMotion'
import { readOriginalBloodBodiesCheckpoint, validateOriginalBloodDecayQueue } from '../OriginalBloodCheckpoint'
import {
  restoreOriginalNpcPlanningBudget,
  captureOriginalNpcPlanningBudget,
  type OriginalNpcPlanningBudgetImage,
} from '../AuthorityOriginalNpcPlanningBudget'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import { captureAuthorityRosterVersion, type AuthorityRosterVersion } from '../AuthorityRosterVersion'
import { bindAuthorityOriginalNpcRouteSourceServer as bindNpcRouteSourceServer } from '../AuthorityOriginalSpellWorld'
import {
  readAuthorityOriginalNpcRouteRevisionDiagnostics,
  type OriginalNpcRouteRevisionCounters,
} from '../AuthorityOriginalNpcRouteWorld'
const checkpointOwnedRegistryMetadata = readOwnedRegistryGenerationMetadata,
  checkpointOwnedRegistryGet = registryMapGet,
  sourceOwnedRegistryProperty = readOwnedRegistryProperty,
  sourceRegistryIsProxy = types.isProxy
import type { Socket } from 'socket.io'
import type { AddressInfo } from 'node:net'
import type { AttributeId } from '../../../shared/character/NeutralStats'
import type {
  InventoryItem,
  ItemResult,
  GroundItem,
  ActorInventory,
  NativePublicationCensus,
} from '../InventoryOwnership'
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
} from '../AuthorityTypes'
import fs from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { Server } from 'socket.io'
import AssetLoader from '../../../shared/assets/AssetLoader'
import EventEmitter from '../../../shared/misc/EventEmitter'
import GameWorld from '../../../shared/GameWorld'
import Location from '../../../shared/Location'
import Utils from '../../../shared/misc/Utils'
import Sector from '../../../shared/map/Sector'
import GameMap, { MAX_LOADED_SECTORS } from '../../../shared/map/GameMap'
import StreamZip from 'node-stream-zip'
import DoorInteractions from '../DoorInteractions'
import AuthorityCompanions from '../AuthorityCompanions'
import { COMPANION_ORDERS, type CompanionOrderName } from '../../../shared/ai/Companion'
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
} from '../AuthorityAi'
import { readAuthorityOriginalSourceDialogueOwners } from '../AuthorityOriginalSpellWorld'
import { isAuthorityTileOpaque } from '../AuthorityPerception'
import { hasTileLineOfSight } from '../../../shared/ai/LineOfSight'
import { combatRetreatPosture } from '../../../shared/ai/CombatRetreat'
import {
  nativeCombatGoalCanYield,
  nativeCombatDecisionDue,
  executeNativeCombatDecision,
  chooseNativeCombatAction,
  executeNativeRetaliation,
  type NativeCombatDecisionFacts,
  type NativeRetaliationFacts,
  type NativeCombatRegroupFacts,
} from '../../../shared/ai/NativeCombatDecision'
import { authorityFaultReasons } from '../AuthorityFault'
import {
  requestAuthorityOriginalSourcePcMove,
  readAuthorityOriginalSourcePcMoveStatus,
  requestAuthorityOriginalSourceAttack,
  readAuthorityOriginalSourceAttackStatus,
  readAuthorityOriginalNativeFightFocus,
  requestAuthorityOriginalNativeRetaliation,
  requestAuthorityOriginalSourceMove,
} from '../AuthorityOriginalSpellWorld'
import AiDoorActions from '../AiDoorActions'
import OriginalPortalActions from '../OriginalPortalActions'
import { loadOriginalKeyContent, captureOriginalKeyItems } from '../OriginalKeyContent'
import { loadOriginalKeyLifecycleContent, captureOriginalKeyLifecycle } from '../OriginalKeyLifecycleContent'
import AuthorityNamedItemTransfers from '../AuthorityNamedItemTransfers'
import { loadAiDoorPermissions } from '../AiPackets'
import { prepareOriginalWaypointProfiles } from '../OriginalWaypointProfiles'
import AuthorityScripts, { type PreparedAuthorityRestore } from '../AuthorityScripts'
import AuthorityOriginalActorMetadata, { type PreparedOriginalActorMetadata } from '../AuthorityOriginalActorMetadata'
import { readOriginalResourceActorIds } from '../OriginalResourceSources'
import { loadOriginalSourceResourceContent } from '../OriginalSourceResourceContent'
import AuthorityOriginalNearbyActors from '../AuthorityOriginalNearbyActors'
import { readOriginalScrollDistance } from '../OriginalScrollDistance'
import { readAuthorityResourceSourcePcPerception, readAuthorityResourceSourceAptitudeTerms } from '../AuthorityResources'
import { evaluateOriginalSourceAptitude } from '../../combat/OriginalSourceAptitude'
import { withAuthoritySourceDefenderInputs } from '../AuthoritySourceDefenderInputs'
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
} from '../../../shared/scripting/ScriptEngine'
import type {
  ScriptPresentation,
  ScriptTransactionDraft,
  ScriptFloatingSpeechRequest,
} from '../../../shared/scripting/ScriptApi'
import {
  readOriginalFloatingSpeechConfig,
  type OriginalFloatingSpeechConfig,
  type OriginalFloatingSpeechState,
  type OriginalFloatingSpeechEnvelope,
} from '../../../shared/render/OriginalFloatingSpeech'
import type AuthorityOriginalFloatingSpeech from '../AuthorityOriginalFloatingSpeech'
import type AuthorityOriginalSpeechFacing from '../AuthorityOriginalSpeechFacing'
import { createHash } from 'node:crypto'
import ContainerInteractions from '../ContainerInteractions'
import GroundInteractions from '../GroundInteractions'
import ConversationInteractions from '../ConversationInteractions'
import OriginalConversations, { type OriginalConversationPage } from '../OriginalConversations'
import { originalCritterIsDead, originalCritterIsUnconscious } from '../../../shared/scripting/OriginalCritterConditions'
import { readOriginalSpellActorState, readOriginalSourceActorState } from '../OriginalSpellActorState'
import type { ScriptedConversationEvent } from '../../../shared/ScriptedConversation'
import OriginalConversationState, { type OriginalHealingServices } from '../OriginalConversationState'
import OriginalCampaignState, { type OriginalCampaignHost } from '../OriginalCampaignState'
import { originalQuestAlignment } from '../OriginalQuestAlignment'
import AuthorityOriginalFollowerAi, { assertAuthorityOriginalFollowerAiWorld } from '../AuthorityOriginalFollowerAi'
import {
  loadOriginalCampaignContent,
  originalCampaignBasicSkill,
  type OriginalCampaignDefinition,
} from '../../dialogue/OriginalCampaignContent'
import { loadOriginalNewspaperContent } from '../OriginalNewspaperContent'
import { loadOriginalWrittenContent, type OriginalWrittenContent } from '../OriginalWrittenContent'
import { readWrittenPresentationDocument, type WrittenPresentationDocument } from '../../../shared/written/WrittenImage'
import type { ScriptWrittenKind, ScriptWrittenPresentation } from '../../../shared/scripting/ScriptApi'
import { loadOriginalWrittenAssets, type OriginalWrittenAssets } from '../../../shared/written/OriginalWrittenAssets'
import { readPrivateWrittenDocument } from '../../../shared/written/ReadWrittenDocument'
import type { OriginalWrittenDocument, OriginalWrittenTextKind } from '../../../shared/written/WrittenDocument'
import AuthorityOriginalNewspapers from '../AuthorityOriginalNewspapers'
import AuthorityOriginalWrittenStarts, { type PreparedOriginalWrittenStarts } from '../AuthorityOriginalWrittenStarts'
import AuthorityOriginalExpertiseEffects, {
  type PreparedOriginalExpertiseEffects,
} from '../AuthorityOriginalExpertiseEffects'
import { loadOriginalExpertiseContent, type OriginalExpertiseContent } from '../OriginalExpertiseContent'
import AuthorityOriginalSchematics from '../AuthorityOriginalSchematics'
import { loadOriginalSchematicContent } from '../OriginalSchematicContent'
import {
  loadOriginalConversationContent,
  type OriginalConversationContent,
} from '../../dialogue/OriginalConversationContent'
import {
  loadOriginalDialogueServiceContent,
  readOriginalDialogueServiceBasicSkillName,
  type OriginalDialogueServiceContent,
} from '../../dialogue/OriginalDialogueServiceContent'
import { activeAuthorityMap, authorityEntities, authorityMapId } from '../AuthorityWorldScope'
import type { PreparedScriptParticipant, ScriptCampaign } from '../../../shared/scripting/ScriptApi'
import CharacterProgression from '../CharacterProgression'
import {
  parseCharacterSkillsRules,
  readCharacterSkillsState,
  readCharacterBasicTrainingView,
  isCharacterSkillId,
  type CharacterSkillId,
} from '../../../shared/character/CharacterSkills'
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../../shared/character/NeutralStats'
import { parseCreationRules } from '../../../shared/character/CharacterCreation'
import InventoryOwnership, {
  prepareOwnWrites,
  prepareExactWrites,
  readOwnershipTerrainFlags,
  type OwnershipTerrainFlags,
} from '../InventoryOwnership'
import AuthorityItemLifecycle from '../AuthorityItemLifecycle'
import AuthorityWholeItemTransfer, {
  isAuthorityNativeItemBatchRefusal,
  type AuthorityWholeItemTransferOptions,
} from '../AuthorityWholeItemTransfer'
import AuthorityGold from '../AuthorityGold'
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
} from '../AuthorityAmmo'
import OriginalAmmoSource, { assertOriginalAmmoSourceNativeMetadata } from '../OriginalAmmoSource'
import AuthorityOriginalMtAiCache from '../AuthorityOriginalMtAiCache'
import AuthorityOriginalInventoryPresentation, {
  type OriginalInventoryPresentationEvent,
} from '../AuthorityOriginalInventoryPresentation'
import AuthorityOriginalInventoryEffects from '../AuthorityOriginalInventoryEffects'
import AuthorityOriginalAmmunitionNative, {
  beginAuthorityOriginalAmmunitionRetirement,
  type AuthorityOriginalAmmunitionRetirement,
} from '../AuthorityOriginalAmmunitionNative'
import AuthorityItemTransactions, {
  prepareAuthorityProjectileWorldDelivery,
  readAuthorityItemFinalCandidate,
  readAuthorityItemFinalCandidateOwnershipFlags,
  type AuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
import OwnedGroundOrder from '../OwnedGroundOrder'
import type { OwnershipSnapshot } from '../InventoryOwnership'
import type Entity from '../../../shared/entity/Entity'
import AuthorityItemBirths, {
  type PreparedItemBirthRestore,
  type PreparedItemBirthRestoreResources,
} from '../AuthorityItemBirths'
import { readPrivateNewspaperDocument } from '../../../shared/written/ReadNewspaperDocument'
import type { OriginalNewspaperDocument } from '../../../shared/written/NewspaperDocument'
import AuthorityContainerBirths, {
  type PreparedContainerBirthRestore,
  type PreparedContainerBirthRestoreResources,
} from '../AuthorityContainerBirths'
import AuthorityNpcBirths, {
  readAuthorityNpcSpatialPlan,
  type PreparedNpcBirthResources,
  type PreparedNpcBirthWorld,
} from '../AuthorityNpcBirths'
import AuthorityOriginalNpcAi from '../AuthorityOriginalNpcAi'
import AuthoritySourcePcScriptDamage from '../AuthoritySourcePcScriptDamage'
import AuthoritySourceNpcScriptDamage, {
  assertAuthoritySourceNpcScriptDamageCoordinator,
  type AuthoritySourceNpcDamageOwners,
} from '../AuthoritySourceNpcScriptDamage'
import AuthorityNativeNpcDamage, {
  assertAuthorityNativeNpcDamageCoordinator,
  healAuthorityNativeNpcHp,
  type AuthorityNativeNpcDamageOwners,
} from '../AuthorityNativeNpcDamage'
import AuthoritySourceNpcResources, {
  assertAuthoritySourceNpcResourceCoordinator,
  healAuthoritySourceNpcResourceHp,
  damageAuthoritySourceNpcBody,
  type AuthoritySourceNpcResourceOwners,
} from '../AuthoritySourceNpcResources'
import AuthorityNativeRunningFatigue, {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  type AuthorityNativeRunningFatigueOwners,
} from '../AuthorityNativeRunningFatigue'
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
} from '../AuthorityOriginalNpcAgenda'
import type { AuthorityOriginalNpcAgendaHostDiagnostics } from '../AuthorityOriginalNpcAgendaHost'
import { enrollOriginalSocialNpcAgenda } from '../OriginalConversationState'
import { enrollAuthorityOriginalNpcMotionAgendaInputs } from '../AuthorityOriginalNpcMotionInputs'
import { bindAuthorityScriptsNpcAgenda } from '../AuthorityScripts'
import { loadOriginalGenerators, matchesOriginalGeneratorDocument } from '../OriginalGenerators'
import { loadOriginalInventorySources } from '../OriginalInventorySources'
import {
  loadOriginalMerchantInventory,
  type OriginalMerchantInventoryContent,
} from '../OriginalMerchantInventoryContent'
import OriginalMerchantInventoryHost, {
  readOriginalItemSpellSource,
  reviewOriginalInventoryMetadataSupplier,
  reviewOriginalNpcInventoryItem,
  readOriginalNpcInventoryItemWeight,
  type OriginalFixedDaggerInventorySource,
} from '../OriginalMerchantInventoryHost'
import { loadOriginalInventoryRecipes, type OriginalInventoryRecipeContent } from '../OriginalInventoryRecipeContent'
import { loadOriginalAmmoBirthContent, type OriginalAmmoBirthContent } from '../OriginalAmmoBirthContent'
import { loadOriginalMerchantBuyContent, type OriginalMerchantBuyContent } from '../OriginalMerchantBuyContent'
import {
  loadOriginalItemBirthTerrains,
  captureOriginalRouteTerrainCatalog,
  assertOriginalRouteTerrainCatalog,
  readOriginalRouteTerrainSlippery,
  readOriginalRouteTerrainAptitudeAdjustment,
  type OriginalItemBirthTerrains,
} from '../OriginalItemBirthTerrain'
import { loadOriginalContainerBirthContent, type OriginalContainerBirthContent } from '../OriginalContainerBirthContent'
import {
  loadOriginalGroundSources,
  originalGroundSourceMapIds,
  type OriginalGroundSources,
} from '../OriginalGroundSources'
import { captureOriginalGroundReferences, type OriginalGroundReferences } from '../OriginalGroundReferences'
import {
  captureOriginalRuntimeReferences,
  captureOriginalRuntimeInitialRows,
  captureOriginalStaticTemporaryIds,
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeReferences,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
import {
  captureOriginalSourceHistory,
  supportsOriginalSourceHistory,
  type OriginalSourceHistory,
} from '../OriginalSourceHistory'
import AuthorityRuntimeReferences, {
  reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier,
  prepareAuthorityRuntimeReferenceRegistrationUniverse,
  withAuthorityRuntimeReferenceRegistrationUniverse,
  readAuthorityRuntimeReferenceCandidate,
  type PreparedRuntimeReferences,
} from '../AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder, { type PreparedSourceGroundOrder } from '../AuthoritySourceGroundOrder'
import { loadOriginalSelectedDetailContent, type OriginalSelectedDetailContent } from '../OriginalSelectedDetailContent'
import { loadOriginalSelectedIconContent, type OriginalSelectedIconContent } from '../OriginalSelectedIconContent'
import { describeAuthoritySelectedObject } from '../AuthoritySelectedDetails'
import { OriginalSelectedDetailsError } from '../OriginalSelectedDetails'
import type { SelectedObjectDetails } from '../../../shared/render/SelectedObjectDetails'
import AuthorityStaticReferenceQueries from '../AuthorityStaticReferenceQueries'
import {
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
} from '../../../shared/entity/Manager'
import AuthoritySpatialJournal from '../AuthoritySpatialJournal'
import { prepareAuthorityWorldCommit } from '../AuthorityWorldCommit'
import { captureAuthorityInitialSpatialOrder, type AuthorityInitialSpatialOrder } from '../AuthorityInitialSpatialOrder'
import { captureAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from '../AuthorityEditorSpatialOrder'
import type {
  AuthoritySpatialMove,
  AuthoritySpatialPose,
  PreparedAuthoritySpatialMoves,
} from '../AuthoritySpatialOperations'
import type { AuthorityItemSpatialOperation, AuthorityItemSpatialPlan } from '../AuthorityItemSpatialOperations'
import { callbackFreeMetadataOwn as npcGeneratorSourceOwn } from '../AuthorityCallbackFreeMetadata'
import {
  callAuthorityReferenceSupplier,
  type captureAuthorityRegisteredReferenceUniverse,
  captureAuthorityRegisteredReferenceUniverseNative,
  captureAuthorityReferenceInitialWorld,
  captureAuthorityReferenceUniverse,
} from '../AuthorityReferenceUniverse'
import AuthorityBloodBirths, {
  readAuthorityBloodRestoreImage,
  stageAuthorityBloodBirthRestore,
  snapshotAuthorityBloodBodies,
  type PreparedBloodBirthRestore,
  type PreparedBloodBirthRestoreResources,
  readAuthorityBloodWorldPlan,
  readAuthorityBloodPublicObjects,
  peekAuthorityCommittedBloodAid,
} from '../AuthorityBloodBirths'
import {
  dispatchAuthorityOriginalNpcCombatFocus,
  validateAuthorityOriginalNpcDeathQueues,
  bindAuthorityOriginalBloodAnimationServer,
  dispatchAuthorityOriginalBloodDecay,
  discardAuthorityOriginalBloodDecay,
  validateAuthorityOriginalBloodDecayQueue,
  type AuthorityOriginalBloodAnimationServices,
} from '../AuthorityOriginalSpellWorld'
import {
  readOriginalBloodArtFrame,
  loadOriginalBloodBirthContent,
  type OriginalBloodBirthContent,
} from '../OriginalBloodBirthContent'
import { readAuthorityProjectileWorldPlan } from '../AuthorityProjectileBirths'
import AuthorityProjectileBirths, {
  stageAuthorityProjectileBirthRestore,
  type PreparedProjectileBirthRestore,
  type PreparedProjectileBirthRestoreResources,
} from '../AuthorityProjectileBirths'
import {
  loadOriginalProjectileBirthContent,
  type OriginalProjectileBirthContent,
} from '../OriginalProjectileBirthContent'
import { loadOriginalProjectileArtContent, type OriginalProjectileArtContent } from '../OriginalProjectileArtContent'
import { captureOriginalTileScriptContent, type OriginalTileScriptContent } from '../OriginalTileScriptContent'
import AuthorityTileScripts from '../AuthorityTileScripts'
import AuthoritySectorScripts from '../AuthoritySectorScripts'
import AuthorityFollowerNewSector from '../AuthorityFollowerNewSector'
import AuthorityPositionTerrain from '../AuthorityPositionTerrain'
import AuthorityTownmaps from '../AuthorityTownmaps'
import AuthorityObjectLights, {
  type ObjectLightPopulationOperation,
  type ObjectLightSourceFrameOperation,
} from '../AuthorityObjectLights'
import AuthorityObjectLightSeeds from '../AuthorityObjectLightSeeds'
import { loadOwnedObjectLightSeeds, readAuthorityObjectLightSeed } from '../AuthorityObjectLightSeeds'
import { objectLightOperations } from '../AuthorityObjectLightOperations'
import { loadOriginalObjectLightContent, captureOriginalObjectLightContent } from '../OriginalObjectLightContent'
import { assertOriginalObjectLightGeometry } from '../OriginalObjectLightWorld'
import { loadOriginalMapLightingContent, type OriginalMapLightingContent } from '../OriginalMapLightingContent'
import { loadOriginalTownmapContent } from '../OriginalTownmapContent'
import { loadOriginalTownmapNoteIconContent } from '../OriginalTownmapNoteIconContent'
import { prepareAuthorityRelocationState } from '../AuthorityRelocationState'
import { executeAuthorityPositionScripts, type AuthorityPositionScriptMode } from '../AuthorityPositionScripts'
import AuthorityCritterTerrainState from '../AuthorityCritterTerrainState'
import { loadOriginalPositionTerrainContent } from '../OriginalPositionTerrainContent'
import { loadOriginalJumpPointContent, type OriginalJumpPointContent } from '../OriginalJumpPointContent'
import { effectiveWading } from '../../../shared/entity/EntityTerrain'
import {
  captureOriginalGroundOwnership,
  mergeOriginalGroundInventorySources,
  mergeOriginalGroundUnlistedInventory,
} from '../OriginalGroundOwnership'
import AuthorityNativeItemPublication, {
  NativeItemAudienceLimitError,
  nativeItemTemplateDeclaration,
  type NativeItemTemplateDefinition,
  type NativeItemPublicationRecord,
} from '../AuthorityNativeItemPublication'
import { nativeItemEntityTemplateDocument } from '../../../shared/entity/NativeItemPresentation'
import AuthorityNativeContainerPublication, {
  NativeContainerAudienceLimitError,
  nativeContainerTemplateDeclaration,
  type NativeContainerTemplateDefinition,
  type NativeContainerPublicationRecord,
} from '../AuthorityNativeContainerPublication'
import AuthorityNativeBloodPublication, {
  NativeBloodAudienceLimitError,
  nativeBloodTemplateDeclaration,
  type NativeBloodTemplateDefinition,
  type NativeBloodPublicationRecord,
} from '../AuthorityNativeBloodPublication'
import AuthorityOriginalStockGeneration from '../AuthorityOriginalStockGeneration'
import AuthorityOriginalStockRefresh from '../AuthorityOriginalStockRefresh'
import AuthorityOriginalMerchants from '../AuthorityOriginalMerchants'
import { authorityInterestRegions, AUTHORITY_INTEREST_PROFILE } from '../AuthorityInterestRegions'
import {
  initializeOriginalBirthPrototypes,
  type OriginalBirthPrototypeInitialization,
} from '../OriginalInventoryRecipePrototypes'
import { reviewOriginalGaylin } from '../../dialogue/OriginalMerchantProfile'
import type { OriginalGeneratorContext } from '../OriginalGenerator'
import OriginalCalendar, {
  loadOriginalCalendar,
  originalDateTimeHour,
  readOriginalCalendarDateTimeAtElapsed,
  type PreparedOriginalCalendar,
} from '../OriginalCalendar'
import { parseGoldRules } from '../GoldRules'
import OriginalStartingInventory, { type PreparedOriginalStartingInventory } from '../OriginalStartingInventory'
import { loadOriginalStartup } from '../OriginalStartup'
import {
  createOriginalStartingInventoryEcsHost,
  originalStartingInventoryEcsItemMatches,
  type OriginalStartingInventoryEcsOptions,
} from '../OriginalStartingInventoryEcs'
import { originalStartupGoldGrid } from '../OriginalStartupGoldGrid'
import Manager, { type InitialSpatialAcquisition } from '../../../shared/entity/Manager'
import AuthoritySectorPlacement from '../AuthoritySectorPlacement'
import { loadReviewedWineDestruction } from '../ReviewedItemDestruction'
import AuthorityEquipment from '../AuthorityEquipment'
import { readOriginalFixedWeaponAttack, type OriginalSourceWeaponAttackFacts } from '../OriginalSourceWeaponAttack'
import { loadOriginalPcDaggerInventoryArt } from '../OriginalPcDaggerInventoryArt'
import { originalItemCombatWeapon } from '../../combat/OriginalCombatMode'
import { parseEquipmentRules, isEquipmentSlot, type EquipmentSlot } from '../../../shared/equipment/Equipment'
import AuthorityCombat from '../AuthorityCombat'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourceFinalizingActor,
  isAuthorityResourceEffectRecoveryRequest,
  isAuthorityResourceHealingRecoveryRequest,
  type PreparedAuthorityResources,
} from '../AuthorityResources'
import { validateOriginalFatigueQueue, ORIGINAL_FATIGUE_RECOVERY_DELAY_MS } from '../../combat/OriginalFatigue'
import { validateOriginalRestingQueue, ORIGINAL_RESTING_DELAY_MS } from '../../combat/OriginalResting'
import {
  loadOriginalItemSpellContent,
  assertOriginalItemSpellContent,
  readOriginalArmorHitSpell,
  type OriginalItemSpellContent,
} from '../OriginalItemSpellContent'
import { loadOriginalSpellGoalContent, type OriginalSpellGoalContent } from '../OriginalSpellGoalContent'
import AuthorityOriginalSpellRuns, {
  validateAuthorityOriginalSpellTimerQueue,
  type AuthorityOriginalSpellRun,
  type PreparedAuthorityOriginalSpellRunRestore,
} from '../AuthorityOriginalSpellRuns'
import AuthorityOriginalSpellCasting, {
  assertAuthorityOriginalTimedComponentRunOwner,
  dispatchAuthorityOriginalTimedInterrupt,
  snapshotAuthorityOriginalNativeCasting,
  assertAuthorityOriginalCastingSourceGoalPolicy,
  assertAuthorityOriginalCastingSourceBindingMetadata,
} from '../AuthorityOriginalSpellCasting'
import AuthorityOriginalSpellAdmissionWorld from '../AuthorityOriginalSpellAdmissionWorld'
import AuthorityEditorSpellAdmissionWorld, {
  captureAuthorityEditorSpellSourceBaseline,
  type AuthorityEditorSpellSourceBaseline,
} from '../AuthorityEditorSpellAdmissionWorld'
import {
  type AuthoritySpellAdmissionWorld,
  authoritySpellRangeAllows,
  authoritySpellRayAllows,
} from '../AuthoritySpellAdmissionWorld'
import AuthorityOriginalSelfSpellAdmissionWorld from '../AuthorityOriginalSelfSpellAdmissionWorld'
import AuthorityOwnedItemSpellBackend from '../AuthorityOwnedItemSpellBackend'
import { loadItemSpellExecution } from '../ItemSpellExecution'
import AuthorityMagicTech from '../AuthorityMagicTech'
import { parseMagicTechRules } from '../../../shared/character/MagicTechRules'
import { loadOriginalPotionContent, type OriginalPotionContent } from '../OriginalPotionContent'
import OriginalPotionInventoryProfile from '../OriginalPotionInventoryProfile'
import { loadOwnedInventoryGeometry, type OwnedInventoryGeometry } from '../OwnedInventoryGeometry'
import AuthorityScriptEyeCandy from '../AuthorityScriptEyeCandy'
import type { LightProjection } from '../../../shared/render/LightProjection'
import AuthoritySpellEyeCandy from '../AuthoritySpellEyeCandy'
import AuthorityEyeCandyPool, { snapshotAuthorityOriginalOverlayWords } from '../AuthorityEyeCandyPool'
import { ORIGINAL_OVERLAY_TEMPLE_MAP } from '../../../shared/render/OriginalOverlayPresentation'
import {
  snapshotAuthorityOriginalNativeCombat,
  bindAuthorityOriginalSourceAttack,
  readAuthorityOriginalAttackSearchBudget,
  assertAuthorityOriginalSourceAttackNativeMetadata,
} from '../AuthorityOriginalSpellWorld'
import {
  prepareAuthorityOriginalSourceDialogueActors,
  readAuthorityOriginalNativeDialogueHostility,
  prepareAuthorityOriginalNativeDialogueSpeechFacing,
  readAuthorityOriginalPcCombatMode,
  leaveAuthorityOriginalPcCombatMode,
} from '../AuthorityOriginalSpellWorld'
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
} from '../AuthorityOriginalSpellWorld'
import AuthorityOriginalPcMotion, { type OriginalPcMotionFrameResult } from '../AuthorityOriginalPcMotion'
import AuthorityOriginalNpcMotion, {
  readOriginalNpcMotionIdleCheckpoint,
  readAuthorityOriginalNpcCurrentAid,
  type OriginalNpcMotionIdleCheckpoint,
  readOriginalNpcMotionQueuedCheckpoint,
  type OriginalNpcMotionQueuedCheckpoint,
} from '../AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {
  readAuthorityOriginalNpcMotionInputs,
  captureOriginalNpcMotionInputSourceBaseline,
  type OriginalNpcMotionInputSourceBaseline,
} from '../AuthorityOriginalNpcMotionInputs'
import AuthorityOriginalNpcPlannerInputs from '../AuthorityOriginalNpcPlannerInputs'
import AuthorityOriginalNpcRouteWorld, {
  bindAuthorityOriginalNpcRoutePlanningServer,
  bindAuthorityOriginalNpcRoutePlanningGroundRewind,
  type AuthorityOriginalNpcRouteWorldOptions,
} from '../AuthorityOriginalNpcRouteWorld'
import {
  readAuthorityOriginalSourcePcPlanningOwners,
  readAuthorityOriginalNpcPlanningOwners,
  readAuthorityOriginalNpcPickupCounter,
  readAuthorityOriginalNpcRunCombatMode,
  accountAuthorityOriginalNpcRun,
} from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import { assertAuthoritySourceGroundPlanningOffsetProvider } from '../AuthoritySourceGroundOrder'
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
} from '../AuthorityRawPlanningData'
import type AuthorityOriginalNpcRunQueue from '../AuthorityOriginalNpcRunQueue'
import {
  readOriginalNpcRunSharedSnapshot,
  bindAuthorityOriginalNpcPickupEquipment,
  readAuthorityOriginalNpcPickupEffectOperand,
  reviewAuthorityOriginalNpcPickupEffectSupplier,
  readAuthorityOriginalNpcRunPickupEffect,
  type AuthorityOriginalNpcPickupEffect,
  type AuthorityOriginalNpcPickupEffectOperand,
} from '../AuthorityOriginalNpcRunQueue'
import type { PreparedAuthorityOriginalActorAnimation } from '../AuthorityOriginalActorAnimation'
import {
  readOriginalActorAnimationCheckpointWords,
  readOriginalActorAnimationCheckpointActiveSubjects,
} from '../OriginalActorAnimationPose'
import type { AuthorityOriginalNpcRunQueueOptions } from '../AuthorityOriginalNpcRunQueue'
import AuthorityOriginalNpcAnimationPump, {
  ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY,
  assertAuthorityOriginalNpcAnimationPumpCanDispose,
} from '../AuthorityOriginalNpcAnimationPump'
import { readOriginalNpcMovementSnapshot, type OriginalNpcMovementSnapshot } from '../OriginalNpcMovementCheckpoint'
import AuthorityOriginalNpcScriptMovement, {
  runAuthorityOriginalNpcScriptMovement,
  disposeAuthorityOriginalNpcScriptMovement,
  type AuthorityOriginalNpcScriptMovementOwners,
  type AuthorityOriginalNpcScriptMovementRoot,
} from '../AuthorityOriginalNpcScriptMovement'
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
} from '../AuthorityOriginalNpcEquipment'
import {
  captureOriginalNpcEquipmentContent,
  assertOriginalNpcEquipmentContent,
  type OriginalNpcEquipmentContent,
} from '../OriginalNpcEquipmentContent'
import { assertConstructedAssetLoader } from '../../../shared/assets/AssetLoader'
import {
  loadOriginalWeaponEyeCandyContent,
  assertOriginalWeaponEyeCandyContent,
  readOriginalWeaponEyeCandyEntry,
  type OriginalWeaponEyeCandyContent,
} from '../OriginalWeaponEyeCandyContent'
import {
  loadCapturedOriginalAnimEyeCandyContent,
  assertOriginalAnimEyeCandyContent,
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import {
  captureOriginalSourceAttackMotionContentReader,
  loadOriginalSourceAttackMotionContent,
  bindOriginalSourceAttackMotionContent,
  assertOriginalSourceAttackMotionContentInitialBindings,
  type OriginalSourceAttackMotionContent,
} from '../OriginalSourceAttackMotionContent'
import {
  loadOriginalPortalArtContent,
  readOriginalPortalArtInfo,
  type OriginalPortalArtContent,
} from '../OriginalPortalArtContent'
import AuthorityOriginalNpcHealSkill from '../AuthorityOriginalNpcHealSkill'
import {
  readOriginalNpcHealingModule,
  readOriginalNpcHealingDescriptor,
  type OriginalNpcHealingModule,
} from '../OriginalNpcHealingModule'
import {
  loadOriginalNpcHealingInventoryArt,
  type OriginalNpcHealingInventoryArt,
} from '../OriginalNpcHealingInventoryArt'
import { originalNpcHealingGoldGrid, type OriginalNpcHealingGoldGrid } from '../OriginalNpcHealingGoldGrid'
import { originalNativeNpcGoldGrid, type OriginalNativeNpcGoldGrid } from '../OriginalNativeNpcGoldGrid'
import { readAuthorityResourceSourceNpcCarryCapacity } from '../AuthorityResources'
import AuthorityOriginalNpcHealingAnimation, {
  type OriginalNpcHealingAnimationSourceHost,
  type OriginalNpcHealingCheckpointRestoreContext,
} from '../AuthorityOriginalNpcHealingAnimation'
import AuthorityRenderState from '../AuthorityRenderState'
import type { OriginalHealingGoalContext } from '../OriginalNpcHealingGoalRun'
import { originalSpellRotationBetween } from '../OriginalSpellGeometry'
import { originalTalkApproachInRange } from '../../dialogue/OriginalDialogueRange'
import { originalSocialActor, originalSocialInt } from '../../dialogue/OriginalSocialCatalog'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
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
} from '../OriginalNpcHealingAnimationContent'
import type { OriginalNpcHealingBindings } from '../OriginalNpcHealingInputs'
import { enrollInventoryOriginalNpcEquipment, prepareInventoryOriginalNpcEquipmentRestore } from '../InventoryOwnership'
import { enrollOriginalSocialNpcEquipment } from '../OriginalConversationState'
import { enrollAuthorityOriginalNpcMotionEquipmentInputs } from '../AuthorityOriginalNpcMotionInputs'
import {
  captureOriginalNpcMotionContentReader,
  loadOriginalNpcMotionContent,
  assertOriginalNpcMotionStandingWord,
  type OriginalNpcMotionContent,
  type OriginalNpcMotionContentReader,
} from '../OriginalNpcMotionContent'
import {
  ORIGINAL_SALVE_17190_TARGET,
  bindAuthorityOriginalTimedSpellComponentServer,
} from '../AuthorityOriginalItemSpellBackend'
import type AuthorityOriginalItemSpellBackend from '../AuthorityOriginalItemSpellBackend'
import { AUTHORITY_PROTOCOL_VERSION, type BetaRemoteActorPresence } from '../../../shared/AuthorityProtocol'
import {
  readAuthorityOriginalAttackPlanningOwners,
  assertAuthorityOriginalSourceAttackSceneryGoalPolicy,
  peekAuthorityOriginalSourceAttackPose,
  hasAuthorityOriginalAttackPresentation,
  prepareAuthorityOriginalProjectileRegistration,
  prepareAuthorityOriginalProjectileBindings,
  type AuthorityOriginalProjectileRegistration,
} from '../AuthorityOriginalSpellWorld'
import { readOriginalNpcBodyPose, type OriginalNpcBodyPose } from '../../../shared/render/OriginalNpcBodyPose'
import {
  loadOriginalSpellEyeCandyContent,
  assertOriginalElectricalShieldEmptyEyeCandy,
  type OriginalSpellEyeCandyContent,
} from '../OriginalSpellEyeCandyContent'
import { loadOriginalScriptEyeCandyContent, type OriginalScriptEyeCandyContent } from '../OriginalScriptEyeCandyContent'
import AuthorityOriginalPcCorpse, { type AuthorityPcCorpseServices } from '../AuthorityOriginalPcCorpse'
import {
  readOriginalPcCorpseCheckpoint,
  validateOriginalPcCorpseDeath,
  type OriginalPcCorpseCheckpoint,
} from '../OriginalPcCorpseCheckpoint'
import AuthorityOriginalNpcCorpse, {
  readAuthorityNpcCorpseOperation,
  type AuthorityNpcCorpseServices,
} from '../AuthorityOriginalNpcCorpse'
import AuthorityOriginalNpcDestruction, {
  readAuthorityNpcDestructionOperation,
  readAuthorityNpcDirectPhysicalExpected as readNpcDirectPhysicalExpected,
  type AuthorityNpcDestructionServices,
} from '../AuthorityOriginalNpcDestruction'
import { readOriginalNpcDestructionCheckpoint } from '../OriginalNpcDestructionCheckpoint'
import { discardAuthorityOriginalNpcCombatFocus } from '../AuthorityOriginalSpellWorld'
import {
  readOriginalNpcCorpseCheckpoint,
  validateOriginalNpcCorpseDeath,
  type OriginalNpcCorpseCheckpoint,
} from '../OriginalNpcCorpseCheckpoint'
import AuthorityOriginalItemDecay, { originalItemDecayGameSeconds } from '../AuthorityOriginalItemDecay'
import { captureOriginalObjectLockContent, type OriginalObjectLockContent } from '../OriginalObjectLockContent'
import { readOriginalObjectLockSource } from '../OriginalObjectLockContent'
import AuthoritySourceObjectLocks, { sourceObjectLocksIdentity } from '../AuthoritySourceObjectLocks'
import { originalObjectArtFrame } from '../OriginalObjectLocks'
import {
  readAuthorityOriginalScriptPortalAid,
  toggleAuthorityOriginalScriptPortalFrames,
} from '../AuthorityOriginalSpellWorld'
import AuthorityNativeContainerInventory from '../AuthorityNativeContainerInventory'
import AuthorityDraftGroundQueries from '../AuthorityDraftGroundQueries'
import AuthorityGoldGroundTransfers from '../AuthorityGoldGroundTransfers'
import AuthorityJunkPileMaintenance from '../AuthorityJunkPileMaintenance'
import AuthorityWholeItemDrop from '../AuthorityWholeItemDrop'
import { loadOwnedItemDecayClock } from '../OwnedItemDecayClock'
import { ORIGINAL_ITEM_TRANSFER_DECAY_MS, originalWholeItemRemoveCheck } from '../../trade/OriginalWholeItemTransfer'
import { parseCombatRules } from '../../../shared/combat/Combat'
import { loadItemDisplayCatalog } from '../ItemDisplayCatalog'
import {
  loadOriginalObjectDescriptionContent,
  describeOriginalObject,
  ORIGINAL_OBJECT_DESCRIPTION_LIMITS,
  type OriginalObjectDescriptionContent,
} from '../OriginalObjectDescription'
import { readConvertedDescriptionField, readConvertedPlayerName } from '../ConvertedObjectDescription'
import type CheckpointStore from '../CheckpointStore'
import MultiSlotCheckpointStore, {
  AUTOSAVE_SLOT,
  DEFAULT_CHECKPOINT_SLOT,
  isValidCheckpointSlot,
  normalizeCheckpointSlot,
} from '../MultiSlotCheckpointStore'
import {
  createDedicatedHostPolicy,
  type DedicatedHostPolicy,
  type DedicatedHostPolicyInput,
} from '../DedicatedHostPolicy'
import { MasterDirectoryPublisher } from '../MasterDirectoryPublisher'
import { MasterTicketVerifier } from '../MasterTicketVerifier'
import MultiplayerSessionRegistry, {
  validateChatText,
  type ChatChannel,
  type PlayerSessionRecord,
} from '../MultiplayerSessionRegistry'
import { ActorSessionStateStore, type ActorSessionStoreCheckpoint } from '../ActorSessionStateStore'
import GameplayRuntime, {
  isBetaCommandType,
  type BetaAuthoritativeMapEntitySeed,
  type GameplayCheckpoint,
} from '../GameplayRuntime'
import { OamodArchiveReader } from '../../../shared/modules/OamodArchive'
import { RuntimeFlatBufferCache } from '../../../shared/cache/RuntimeFlatBufferCache'
import { parseModuleManifest, resolveModuleLoadOrder, type ModuleManifest } from '../../../shared/modules/ModuleManifest'
import { resolveUnifiedRulesProfile, type UnifiedRulesProfile } from '../UnifiedRulesProfile'
import { parseTravelRules, type TravelRules } from '../../../shared/travel/Travel'
import { bindAuthorityWorld, enrollAuthorityWorldMap } from '../AuthorityWorldScope'
import { preparePartyPlacement, type PartyPlacementRow, type PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import AuthorityTravel from '../AuthorityTravel'
import { travellingFollowers, partyArrivalPositions } from '../AuthorityPartyTravel'
import type { PartySnapshot } from '../PartyMembership'
import { originalFollowerDirection, type OriginalFollowerOrder } from '../OriginalFollowerPolicy'
import { loadOriginalFollowerLocomotion } from '../OriginalFollowerContent'
import { createOriginalFollowerWorld } from '../OriginalFollowerWorld'
import { OriginalNearUnsupportedError, type OriginalNearPortalPermission } from '../OriginalFollowerNear'
import CorpseInteractions, { type CorpseInteractionServices } from '../CorpseInteractions'
import ScriptUseInteractions from '../ScriptUseInteractions'
import {
  captureContentIdentity,
  readCapturedContentJson,
  CHECKPOINT_RULES_VERSION as RULES_VERSION,
} from '../ContentIdentity'
import {
  assertOriginalCharacterSkillBaseline,
  assertOriginalCharacterDisciplineBaseline,
} from '../OriginalCharacterSkillProfile'
import {
  parseCharacterDisciplinesRules,
  isTechnicalDisciplineId,
  type TechnicalDisciplineId,
} from '../../../shared/character/CharacterDisciplines'
import AuthorityDialogueItemGifts from '../AuthorityDialogueItemGifts'
import { applyOriginalDialogueMoney } from '../../trade/OriginalDialogueMoney'
import { AuthorityServer } from '../AuthorityServer'
import {
  ACTOR_ID,
  HeadlessAssetLoader,
  HeadlessGameWorld,
  NPC_MOTION_POLICY,
  NPC_MOTION_SOURCE,
  NPC_MOVEMENT_ROSTER_POLICY,
  PC_WALK_POLICY,
  PROTOCOL_VERSION,
  actorAnimationBindServer,
  actorAnimationEnroll,
  actorAnimationFinalizer,
  actorAnimationPeekAid,
  actorAnimationPoseOperations,
  attackScenerySuppliers,
  beginEditorAcquisition,
  currentGeneratorSourceDocument,
  globals,
  loadOptionalRules,
  nativeApplicationDialogueRead,
  nativeInterlocutorRead,
  nativeMeetingRead,
  npcPlanningAiAid,
  npcPlanningCheck,
  npcPlanningFreeze,
  npcPlanningMapSize,
  npcReviewGeneratorSource,
  npcWorldBind,
  npcWorldFinalizer,
  openGeometryArchive,
  pcGroundPeekAid,
  pcItemColorOnly,
  pcWalkLightFrame,
  pcWorldFinalizer,
  readDeclaredNpcMovementActors,
  readFromOamodIfSafe,
  readSelectedSupplier,
  sourceDialogueAdmission,
  sourceDialogueCombatExit,
  sourceDialogueIndependentCombatExit,
  sourceDialogueNativeEffect,
  sourceWorldBindCasting,
  validateMapId,
  type ArchiveEntry,
  type HeadlessWorld,
  type Movement,
  type PreparedNpcMovementWorld,
} from './support'
import {
  ammoNativeApply,
  ammoNativeBackend,
  ammoNativeWorldShared,
  nativeNpcFatigueRecover,
  nativeNpcInventoryChanged,
  nativeNpcRestingRecover,
  nativeRunningFatigueRecover,
  nativeRunningRestingRecover,
  npcAgendaBootstrapSet,
  npcAgendaBootstraps,
  npcAgendaWeakRef,
  sourceAttackFactoryApply,
  sourceNpcDamage,
  sourceNpcFatigueRecover,
  sourceNpcHealHp,
  sourceNpcResourceFatigueRecover,
  sourceNpcResourceRestingRecover,
  sourceNpcRestingRecover,
  sourcePcFatigueRecover,
} from '../AuthorityServer'


export async function loadWorldPhase1(_self: AuthorityServer) {
  const dataPath = await fs.realpath(_self.options.dataPath)
  _self.assertWorldLoading()
  if (!(await fs.stat(dataPath)).isDirectory()) throw new Error('dataPath must be a directory')
  const soundDirectory = _self.options.soundDirectory ?? path.join(dataPath, 'Sound')
  try {
    await fs.access(path.join(soundDirectory, 'catalog.json'))
    _self.soundSchemes = new AuthoritySoundSchemes(soundDirectory)
  } catch (error) {
    if (_self.options.soundDirectory || (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  // Existing converted-data classes resolve through AGate. Keep the adapter
  // deliberately small: it neither creates a client nor opens a graphics API.
  _self.previousAGate = globals.AGate
  _self.previousLog = globals.lll
  _self.previousErrorLog = globals.lle
  _self.core = {
    config: { dataPath },
    Utils,
    getDataPath: value => value || '',
    getAppPath: value => (path.isAbsolute(value || '') ? value! : path.join(dataPath, value || '')),
  }
  globals.AGate = _self.core
  globals.lll = () => {}
  globals.lle = (...args) => console.error(...args)
  _self.assetLoader = new HeadlessAssetLoader()
  const capture = captureContentIdentity(_self.assetLoader, { dataPath })
  try {
    const rawModule = await fs.readFile(path.join(dataPath, 'module.json'), 'utf8')
    const manifest = parseModuleManifest(JSON.parse(rawModule))
    const resolved = resolveModuleLoadOrder([manifest], PROTOCOL_VERSION)
    _self.moduleManifest = manifest
    _self.moduleManifestHash = resolved.manifestHash
    _self.unifiedRules = resolveUnifiedRulesProfile(manifest)
    if (!_self.options.mapId && manifest.entryMapId) {
      _self.mapId = validateMapId(manifest.entryMapId)
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    _self.moduleManifest = null
    _self.moduleManifestHash = null
    _self.unifiedRules = resolveUnifiedRulesProfile(null)
  }
  _self.saveSlots = new MultiSlotCheckpointStore(
    _self.options.checkpointPath || path.join(dataPath, 'saves', 'local-checkpoint.json'),
    { savesDir: _self.options.savesDir },
  )
  _self.checkpointStore = _self.saveSlots.defaultStore
  // Graphics archives can contain millions of entries. The headless host
  // needs prototypes and its own map only; loose recovered geometry still
  // takes precedence through AssetLoader.loadFile.
  _self.assetLoader.archiveEntries = new Map()
  _self.assetLoader.fbCache = new RuntimeFlatBufferCache({ cacheDirectory: path.join(dataPath, '.fbcache') })
  try {
    const archiveDirEntries = await fs.readdir(path.join(dataPath, 'archives'), { withFileTypes: true })
    const oamodNames = archiveDirEntries
      .filter(e => e.isFile() && e.name.toLowerCase().endsWith('.oamod'))
      .map(e => e.name)
      .sort()
    for (const oamodName of oamodNames) {
      const oamodFile = path.join(dataPath, 'archives', oamodName)
      try {
        _self.assetLoader.oamodArchives.push(OamodArchiveReader.openSync(oamodFile))
      } catch {
        await openGeometryArchive(_self.assetLoader, oamodFile)
      }
    }
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') throw error
  }
  for (const name of ['Prototypes.zip']) {
    const filename = path.join(dataPath, 'archives', name)
    try {
      await fs.access(filename)
    } catch {
      continue
    }
    await openGeometryArchive(_self.assetLoader, filename)
  }
  _self._p_floatingSpeechConfig = readOriginalFloatingSpeechConfig(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalFloatingSpeech.json', 65536),
  )
  if (_self._p_floatingSpeechConfig) {
    const font = _self._p_floatingSpeechConfig.font,
      bytes = await readSelectedSupplier(dataPath, font.path, font.byteLength, _self.assetLoader)
    if (bytes.length !== font.byteLength || createHash('sha256').update(bytes).digest('hex') !== font.sha256)
      throw new Error('Original floating speech font bytes differ from the declared reviewed font')
  }
  _self.travelRules = parseTravelRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Travel.json', 1024 * 1024),
  )
  if (_self.travelRules && _self.mapId !== _self.travelRules.entryMapId)
    throw new Error('Travel world must start at its declared entry map')
  const movementRules = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Movement.json', 16384)
  if (movementRules !== null) {
    if (
      !exactKeys(movementRules, ['format', 'version', 'stepDurationMs']) ||
      movementRules.format !== 'openarcanum-movement' ||
      movementRules.version !== 1 ||
      !integer(movementRules.stepDurationMs) ||
      movementRules.stepDurationMs < 100 ||
      movementRules.stepDurationMs > 2000
    ) {
      throw new Error('Movement rules require an integer stepDurationMs between 100 and 2000')
    }
    _self.stepDurationMs = movementRules.stepDurationMs
  } else if (_self.assetLoader.oamodArchives.length > 0) {
    // Authentic Arcanum.exe 1.0.7.4 (0x437990) walk cadence: 10-frame Walk clip at
    // 17 fps (Speed 8) = 580 ms/tile (~470 ms/tile at Speed 10); 40 Hz authority ticks.
    // Loose/workshop test fixtures preserve 1000ms.
    _self.stepDurationMs = 520
    if (!_self._p_explicitTickMs) _self.options.tickMs = Math.min(_self.options.tickMs, 25)
  }
  const groundSourcesDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalGroundSources.json',
    16 * 1024 * 1024,
  )
  const npcHealingModule = readOriginalNpcHealingModule(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalNpcHealing.json', 16384),
  )
  const descriptionsDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalObjectDescriptions.json',
    1024 * 1024,
  )
  if (descriptionsDocument !== null)
    _self.objectDescriptions = await loadOriginalObjectDescriptionContent(descriptionsDocument, {
      readBytes: async filename => {
        try {
          await fs.lstat(path.join(dataPath, filename))
        } catch (err) {
          if (errorCode(err) === 'ENOENT') {
            const archived = readFromOamodIfSafe(
              _self.assetLoader,
              filename,
              ORIGINAL_OBJECT_DESCRIPTION_LIMITS.fileBytes,
            )
            if (archived) return archived
          }
        }
        // This opt-in imports explicit loose MES suppliers. Bound before read,
        // reject links outside the module, then hash the exact bytes in the
        // catalog loader. No VFS winner or archive precedence is inferred.
        const resolved = await fs.realpath(path.join(dataPath, filename)),
          relative = path.relative(dataPath, resolved)
        if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative))
          throw new Error('Description source escaped the module')
        const handle = await fs.open(resolved, 'r')
        try {
          const before = await handle.stat()
          if (!before.isFile() || before.size > ORIGINAL_OBJECT_DESCRIPTION_LIMITS.fileBytes)
            throw new Error('Description source exceeds its file bound')
          const bytes = Buffer.alloc(before.size)
          let offset = 0
          while (offset < bytes.length) {
            const read = await handle.read(bytes, offset, bytes.length - offset, offset)
            if (read.bytesRead === 0) throw new Error('Description source changed while reading')
            offset += read.bytesRead
          }
          const after = await handle.stat()
          if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs)
            throw new Error('Description source changed while reading')
          return bytes
        } finally {
          await handle.close()
        }
      },
    })
  const selectedText = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSelectedDetails.json',
    65536,
  )
  const selectedIcons = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSelectedIcons.json',
    1024 * 1024,
  )
  if ((selectedText === null) !== (selectedIcons === null) || (selectedText !== null && !_self.objectDescriptions))
    throw new Error('Selected details require both text and icon catalogs plus object descriptions')
  if (selectedText !== null && selectedIcons !== null) {
    const reader = {
      readBytes: (filename: string) => readSelectedSupplier(dataPath, filename, 64 * 1024 * 1024, _self.assetLoader),
    }
    _self.selectedDetailText = await loadOriginalSelectedDetailContent(selectedText, reader)
    _self.selectedIcons = await loadOriginalSelectedIconContent(selectedIcons, reader)
  }
  const groundSourceMaps = new Set(originalGroundSourceMapIds(groundSourcesDocument))
  const mapIds = _self.travelRules?.maps.map(row => row.id) || [_self.mapId]
  for (const id of mapIds) {
    const filename = path.join(dataPath, 'archives', `${id}.zip`)
    try {
      await fs.access(filename)
    } catch {
      continue
    }
    await openGeometryArchive(_self.assetLoader, filename)
  }
  const events = new EventEmitter()
  _self.engine = { options: { headless: true, standaloneMode: true }, assetLoader: _self.assetLoader, events }
  _self.world = new HeadlessGameWorld(_self.engine, { id: 'local-authority' })
  await _self.world.init({})
  _self.assertWorldLoading()
  // Finalize byte-backed canonical birth templates before loading any map
  // instances or capturing allocation/source identities. Later merchant and
  // terrain checks still independently gate their runtime services.
  _self.inventoryRecipeContent = await loadOriginalInventoryRecipes(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalInventoryRecipes.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  _self.ammoBirthContent = await loadOriginalAmmoBirthContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalAmmoBirths.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  _self.bloodBirthContent = await loadOriginalBloodBirthContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalBloodBirths.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  _self.projectileBirthContent = await loadOriginalProjectileBirthContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalProjectileBirths.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  _self.projectileArtContent = await loadOriginalProjectileArtContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalProjectileArt.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if (_self.projectileArtContent && !_self.projectileBirthContent)
    throw Error('Projectile ART content requires its byte-backed birth catalog')
  _self.containerBirthContent = await loadOriginalContainerBirthContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalContainerBirths.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  _self.assertWorldLoading()
  if (
    _self.inventoryRecipeContent ||
    _self.containerBirthContent ||
    _self.ammoBirthContent ||
    _self.projectileBirthContent ||
    _self.bloodBirthContent
  ) {
    _self.inventoryRecipePrototypes = initializeOriginalBirthPrototypes(
      _self.world.entityManager as unknown as Manager,
      {
        ...(_self.inventoryRecipeContent ? { recipes: _self.inventoryRecipeContent } : {}),
        ...(_self.containerBirthContent ? { containers: _self.containerBirthContent } : {}),
        ...(_self.ammoBirthContent ? { ammo: _self.ammoBirthContent } : {}),
        ...(_self.projectileBirthContent ? { projectiles: _self.projectileBirthContent } : {}),
        ...(_self.bloodBirthContent ? { blood: _self.bloodBirthContent } : {}),
      },
    )
  }
  // This opt-in records the actual modern editor-map placement interval.
  // It grants neither native source chronology nor TEMP_ID/cache provenance.
  if (
    ((_self.containerBirthContent && _self.options.pcMotion) || npcHealingModule) &&
    record(groundSourcesDocument) &&
    groundSourcesDocument.version === 1
  )
    _self.editorSpatialAcquisition = beginEditorAcquisition.call(_self.world.entityManager as unknown as Manager)
  let sectorCount = 0
  for (const id of mapIds) {
    const map = await _self.world.loadMap(id)
    _self.maps.set(id, map)
    if (_self.travelRules || groundSourceMaps.has(id)) {
      const coordinates = map.getLoadableSectorCoordinates()
      sectorCount += coordinates.length
      if (sectorCount > MAX_LOADED_SECTORS)
        throw new Error(
          _self.travelRules
            ? 'Travel world exceeds the loaded sector limit'
            : 'Original source world exceeds the loaded sector limit',
        )
      for (const [x, y] of coordinates) await map.loadSector(x, y)
    }
  }
  _self.map = _self.maps.get(_self.mapId)!
  if (_self.travelRules) bindAuthorityWorld(_self.maps, _self.map)
  _self.doors = new DoorInteractions(_self.map, {
    ...(_self.options.nativeCombat ? { sourceWindows: true as const } : {}),
    canUseKey: (actor, keyId) => _self.ownership?.hasKey(actor, keyId) === true,
    canEverUseKey: keyId => _self.ownership?.canEverUseKey(keyId) === true,
  })
  _self.containers = new ContainerInteractions(_self.map, {
    canUseKey: (actor, keyId) => _self.ownership?.hasKey(actor, keyId) === true,
  })
  const spawn = _self.map.getStartLocation()
  // Never let an actor's converted file move the authoritative spawn or let
  // a client select it. Fail closed if this checkpoint does not fit the map.
  if (_self.map.isTileBlocked(spawn)) throw new Error(`Authoritative spawn is blocked or absent on ${_self.mapId}`)
  _self.player = await _self.world.addPlayer(spawn, _self.map)
  _self.assertWorldLoading()
  if (_self.player.id !== ACTOR_ID || !_self.player.base) throw new Error('Authoritative actor failed to load')
  _self.sessions = new MultiplayerSessionRegistry(_self.hostPolicy.maxPlayers, _self.mapId, [
    _self.player.base.location.x,
    _self.player.base.location.y,
  ])
  _self.actorStates = new ActorSessionStateStore()
  _self.actorStates.ensureActor(ACTOR_ID)
  _self.gameplayRuntime = new GameplayRuntime(_self.actorStates, _self.hostPolicy.maxPlayers > 1, {
    initialMapId: _self.mapId,
  })
  _self.world.entityManager.enableAuthorityRegistry()
  const sourceWorld = authorityEntities(_self.map).map(entity => ({
    sourcePath: entity.sourcePath,
    mapId: entity.map.id!,
    type: entity.base.type,
    prototype: entity.base.prototype,
    role: entity === _self.player ? ('controlled-prototype' as const) : ('source' as const),
  }))
  _self.groundSources = await loadOriginalGroundSources(groundSourcesDocument, {
    readBytes: filename => _self.assetLoader.loadFile(filename),
    readJson: filename => _self.assetLoader.loadJsonFile(filename),
    listFiles: async (directory, extension) => {
      const found = await _self.assetLoader.findFiles(directory, extension)
      const files =
        found instanceof Map
          ? [...found.values()]
              .filter(value => !(value instanceof Map))
              .map(value => (value as import('../../../shared/assets/AssetLoader').ArchiveEntry).name)
          : found
      return files.map(filename =>
        (path.isAbsolute(filename) ? path.relative(dataPath, filename) : filename).replaceAll('\\', '/'),
      )
    },
    world: () =>
      authorityEntities(_self.map).map(entity => ({
        entity,
        role: entity === _self.player ? ('controlled-prototype' as const) : ('source' as const),
      })),
    region: id => {
      const map = _self.maps.get(id)
      return map ? (map.loadedSectorRegion ?? { x: 0, y: 0, width: map.width, height: map.height }) : null
    },
  })
  _self.assertWorldLoading()
  _self.groundReferences = _self.groundSources
    ? captureOriginalGroundReferences(
        _self.groundSources,
        _self.world.entityManager as unknown as Manager,
        authorityEntities(_self.map),
      )
    : null
  _self.runtimeReferences =
    _self.groundSources && _self.groundReferences
      ? captureOriginalRuntimeReferences(
          _self.groundSources,
          _self.groundReferences,
          _self.world.entityManager as unknown as Manager,
          authorityEntities(_self.map),
        )
      : null
  _self.referenceSourceRows = _self.runtimeReferences ? captureOriginalRuntimeInitialRows(_self.runtimeReferences) : null
  _self.sourceHistory =
    _self.groundSources && _self.referenceSourceRows && supportsOriginalSourceHistory(_self.groundSources)
      ? captureOriginalSourceHistory(
          _self.groundSources,
          _self.referenceSourceRows,
          _self.world.entityManager as unknown as Manager,
        )
      : null
  _self.referenceInitial = captureAuthorityReferenceInitialWorld({
    manager: _self.world.entityManager as unknown as Manager,
    maps: _self.maps,
    player: _self.player as unknown as Entity,
    ...(_self.options.pcMotion
      ? {
          fixedInitialStructure: true,
          fixedStructureExcludedPrototypes: [
            ...new Set([
              ...(_self.inventoryRecipeContent?.templates.map(template => template.prototypeId) ?? []),
              ...(_self.containerBirthContent ? [_self.containerBirthContent.template.prototypeId] : []),
              ...(_self.ammoBirthContent?.templates.map(template => template.prototypeId) ?? []),
              ...(_self.projectileBirthContent ? [_self.projectileBirthContent.template.prototypeId] : []),
              ...(_self.bloodBirthContent ? [_self.bloodBirthContent.template.prototypeId] : []),
            ]),
          ],
        }
      : {}),
    modernInitial: [...(_self.world.entityManager as unknown as Manager).entities.values()].filter(
      entity => entity !== (_self.player as unknown),
    ),
    contentIdentity: capture.snapshotIdentity(_self.mapId),
    ...(_self.referenceSourceRows ? { sourceRows: _self.referenceSourceRows } : {}),
  })
  if (_self.options.pcMotion) {
    // Source receipts pin descriptor flags. Re-capture after protection,
    // preserving the original pre-spawn door initialization and open state.
    _self.doors.clear()
    _self.doors = new DoorInteractions(_self.map, {
      ...(_self.options.nativeCombat ? { sourceWindows: true as const } : {}),
      canUseKey: (actor, keyId) => _self.ownership?.hasKey(actor, keyId) === true,
      canEverUseKey: keyId => _self.ownership?.canEverUseKey(keyId) === true,
    })
  }
  // Fixed allocation protection seals id/component descriptors. Capture
  // lock field leases after that defining transition and before startup.
  _self.originalLockContent = _self.groundSources
    ? captureOriginalObjectLockContent({
        sources: _self.groundSources,
        manager: _self.world.entityManager as unknown as Manager,
      })
    : null
  if (_self.sourceHistory)
    _self.initialSpatialOrder = captureAuthorityInitialSpatialOrder({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      player: _self.player as unknown as Entity,
      initial: _self.referenceInitial,
      history: _self.sourceHistory,
      initialRows: _self.referenceSourceRows!,
    })
  else if (_self.editorSpatialAcquisition) {
    if (!_self.groundSources || !_self.referenceSourceRows)
      throw new Error('Editor placement requires the genuine complete source census')
    _self.editorSpatialOrder = captureAuthorityEditorSpatialOrder({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      player: _self.player as unknown as Entity,
      sources: _self.groundSources,
      initialRows: _self.referenceSourceRows,
      acquisition: _self.editorSpatialAcquisition,
    })
    _self.initialSpatialOrder = captureAuthorityInitialSpatialOrder({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      player: _self.player as unknown as Entity,
      initial: _self.referenceInitial,
      editor: _self.editorSpatialOrder,
      initialRows: _self.referenceSourceRows,
    })
  }
  const groundOwnership = captureOriginalGroundOwnership(
    _self.groundSources,
    _self.world.entityManager as unknown as Manager,
    authorityEntities(_self.map),
    _self.groundReferences ?? undefined,
    _self.runtimeReferences ?? undefined,
  )
  // The exact original registry describes source instances before startup
  // births. Validate both independent opt-ins against that same source world.
  const originalContent = await loadOriginalConversationContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalConversations.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
    },
  )
  // Recruitable speakers are known while the original loader allocations
  // are still intact. Capture optional standing ART here; this does not
  // enroll them as Native combat targets or Actor-animation writers.
  const followerDefinitions = originalContent
    ? originalContent.definitions.filter(row =>
        originalContent.programs
          .get(row.scriptId)!
          .records.some(line => line.effects.some(effect => effect.kind === 'join' || effect.kind === 'unwait')),
      )
    : []
  if (followerDefinitions.length) {
    const declaration = await loadOptionalRules(
      _self.assetLoader,
      dataPath,
      'rules/OriginalNpcRotation.json',
      2 * 1024 * 1024,
    )
    if (declaration !== null) {
      if (!record(declaration) || !Array.isArray(declaration.actors))
        throw new Error('Original follower standing ART requires an explicit actor roster')
      for (const follower of followerDefinitions) {
        if (!declaration.actors.some(row => record(row) && row.actorId === follower.id)) continue
        if (!_self.groundSources) throw new Error('Original follower standing ART requires original ground suppliers')
        const found = authorityEntities(_self.map).filter(actor => actor.sourcePath === follower.id)
        if (found.length !== 1 || found[0]!.base.prototype !== 17256)
          throw new Error('Original follower standing ART requires its actual reviewed Sogg')
        const actor = found[0]!,
          metadata = captureOriginalNpcEquipmentContent({
            sources: _self.groundSources,
            manager: _self.world.entityManager as unknown as Manager,
            map: _self.map,
            actor,
          }),
          rotation = require('../OriginalNpcRotationArtContent') as typeof import('../OriginalNpcRotationArtContent'),
          reader = rotation.captureOriginalNpcRotationArtReader(capture, _self.assetLoader as unknown as AssetLoader)
        try {
          const content = await rotation.loadOriginalNpcRotationArtContent({
            reader,
            sources: _self.groundSources,
            manager: _self.world.entityManager as unknown as Manager,
            map: _self.map,
            actor,
            metadata,
          })
          if (content.sourceAid !== 0x2b100800) {
            content.dispose()
            throw new Error('Original follower standing ART differs from reviewed Sogg body')
          }
          _self._p_followerStandingArt.set(follower.id, Object.freeze({ metadata, content }))
        } catch (error) {
          metadata.dispose()
          throw error
        } finally {
          reader.dispose()
        }
      }
    }
  }
  const itemSpellDocument = await loadOptionalRules(
      _self.assetLoader,
      dataPath,
      'rules/OriginalItemSpells.json',
      65536,
    ),
    spellGoalDocument = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalSpellGoals.json', 65536)
  if ((itemSpellDocument === null) !== (spellGoalDocument === null))
    throw new Error('Original item spells require both spell definitions and captured animation goal tables')
  if (itemSpellDocument !== null) {
    if (!originalContent) throw new Error('Original item spells require the reviewed critter source catalog')
    _self.itemSpellContent = await loadOriginalItemSpellContent(itemSpellDocument, {
      readBytes: filename => readSelectedSupplier(dataPath, filename, 4 * 1024 * 1024, _self.assetLoader),
    })
    _self.spellGoalContent = await loadOriginalSpellGoalContent(spellGoalDocument, {
      readBytes: filename => readSelectedSupplier(dataPath, filename, 512, _self.assetLoader),
    })
  }
  const itemSpellExecution = loadItemSpellExecution(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/ItemSpellExecution.json', 16384),
  )
  if (itemSpellExecution && (!_self.itemSpellContent || itemSpellExecution.actorId !== _self.player.sourcePath))
    throw new Error('Item-spell execution requires its matching controlled actor and source catalogs')
  if (itemSpellExecution?.kind === 'source' && itemSpellExecution.admission !== 'native') {
    if (!_self.groundSources) throw new Error('Editor source spell execution requires original ground suppliers')
    _self.editorSpellSourceBaseline = captureAuthorityEditorSpellSourceBaseline(
      _self.groundSources,
      _self.world.entityManager as unknown as Manager,
      itemSpellExecution.admission,
    )
  }
  // Capture only explicitly declared Source attack inputs in the genuine
  // initial loader window. Startup later changes allocations/poses, so a
  // late caller cannot reconstruct this admission from matching JSON.
  const sourceAttackInputDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSourceAttacks.json',
    65536,
  )
  const sourceAttackMotionDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSourceAttackMotion17208Assets.json',
    2 * 1024 * 1024,
  )
  const sourceHumanAttackMotionDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSourceAttackMotion17092Assets.json',
    2 * 1024 * 1024,
  )
  if (sourceAttackMotionDocument !== null && sourceHumanAttackMotionDocument !== null)
    throw new Error('Only one initial Source attack motion asset family may be declared')
  const hasSourceAttackMotionDocument =
    sourceAttackMotionDocument !== null || sourceHumanAttackMotionDocument !== null
  const portalArtDocument = _self._p_nativeCombatPolicy
    ? await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalPortalArt.json', 2 * 1024 * 1024)
    : null
  if (portalArtDocument !== null) {
    const portals = authorityEntities(_self.map).filter(actor => actor.base.type === 'Portal'),
      aids = portals
        .map(actor => actor.visual?.getCurrent()?.rawId)
        .filter((aid): aid is number => typeof aid === 'number' && aid >>> 28 === 3)
    _self._p_portalArtContent = await loadOriginalPortalArtContent(
      capture,
      _self.assetLoader as unknown as AssetLoader,
      portalArtDocument,
      aids,
    )
    for (const portal of portals) {
      const visual = portal.visual?.getCurrent()
      if (
        visual &&
        visual.rawId !== undefined &&
        visual.rawId >>> 28 === 3 &&
        visual.resourcePath !== readOriginalPortalArtInfo(_self._p_portalArtContent, visual.rawId).resourcePath
      )
        throw Object.assign(new Error('Converted Portal resource path differs from original MES'), {
          code: 'UNSUPPORTED_ORIGINAL_PORTAL_ART',
        })
    }
  }
  const sourceNpcBodyDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalNpcBodies.json',
    1024 * 1024,
  )
  const sourceAttackCombatArtDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalNpcCombatArt.json',
    2 * 1024 * 1024,
  )
  if (hasSourceAttackMotionDocument && sourceAttackInputDocument === null)
    throw new Error('Source attack motion assets require their actual initial actor declaration')
  if (
    sourceAttackCombatArtDocument !== null &&
    sourceNpcBodyDocument === null &&
    (!_self._p_nativeCombatPolicy || sourceAttackInputDocument === null)
  )
    throw new Error('NPC combat ART requires its actual Native attack/target declaration')
  if (sourceAttackInputDocument !== null) {
    if (!_self.groundSources || !originalContent || !_self.itemSpellContent)
      throw new Error('Source attack inputs require the actual Source/catalog/spell world')
    const d = sourceAttackInputDocument as {
      format?: unknown
      version?: unknown
      actorIds?: unknown
      targetIds?: unknown
      weaponEffects?: unknown
      damageEffects?: unknown
    }
    const targetDeclarations = d?.version === 4,
      damageEffects = d?.version === 3 || targetDeclarations,
      weaponEffects = d?.version === 2 || damageEffects
    if (sourceAttackCombatArtDocument !== null && sourceNpcBodyDocument === null && !targetDeclarations)
      throw new Error('NPC combat ART requires the declared Native target')
    if (
      !d ||
      typeof d !== 'object' ||
      Array.isArray(d) ||
      Object.keys(d).length !== (targetDeclarations ? 6 : damageEffects ? 5 : weaponEffects ? 4 : 3) ||
      d.format !== 'openarcanum-original-source-attacks' ||
      (d.version !== 1 && d.version !== 2 && d.version !== 3 && d.version !== 4) ||
      !Array.isArray(d.actorIds) ||
      d.actorIds.length < 1 ||
      d.actorIds.length > 32
    )
      throw new Error('Invalid Source attack input declaration')
    if (weaponEffects) {
      if (d.weaponEffects !== 'rules/OriginalWeaponEyeCandy.json')
        throw new Error('Invalid Source weapon-effect declaration')
      const loader = _self.assetLoader
      assertConstructedAssetLoader(loader)
      _self._p_weaponEyeCandyContent = await loadOriginalWeaponEyeCandyContent(capture, loader)
    }
    if (damageEffects) {
      if (d.damageEffects !== 'rules/OriginalAnimEyeCandy.json')
        throw new Error('Invalid Source native damage-effect declaration')
      const loader = _self.assetLoader
      assertConstructedAssetLoader(loader)
      _self._p_damageEyeCandyContent = await loadCapturedOriginalAnimEyeCandyContent(capture, loader)
    }
    if (hasSourceAttackMotionDocument && d.actorIds.length !== 1)
      throw new Error('Source motion assets require one matching initial actor')
    const seen = new Set<string>(),
      actors = authorityEntities(_self.map)
    for (const id of d.actorIds) {
      if (typeof id !== 'string' || !id || id.length > 1024 || seen.has(id))
        throw new Error('Source attack actors require unique complete Source IDs')
      seen.add(id)
      const found = actors.filter(actor => actor.sourcePath === id)
      if (found.length !== 1 || found[0]!.base.type !== 'Npc')
        throw new Error('Source attack actor is missing, ambiguous or not a Source NPC')
      const actor = found[0]!,
        metadata = captureOriginalNpcEquipmentContent({
          sources: _self.groundSources,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor,
        })
      _self._p_sourceAttackInitialMetadata.set(actor, metadata)
      if (hasSourceAttackMotionDocument) {
        if (
          sourceHumanAttackMotionDocument !== null ? actor.base.prototype !== 17092 : actor.base.prototype !== 17208
        )
          throw new Error('Source motion asset declaration requires its matching original actor family')
        const motionLoader = _self.assetLoader
        assertConstructedAssetLoader(motionLoader)
        const reader = captureOriginalSourceAttackMotionContentReader(capture, motionLoader)
        try {
          const content = await loadOriginalSourceAttackMotionContent({
            reader,
            manager: _self.world.entityManager as unknown as Manager,
            map: _self.map,
            actor,
            sources: _self.groundSources,
            metadata,
          })
          _self._p_sourceAttackMotionContents.set(actor, content)
        } finally {
          reader.dispose()
        }
      }
    }
    if (targetDeclarations) {
      const targetIds = d.targetIds
      if (!Array.isArray(targetIds) || targetIds.length !== 1 || targetIds[0] !== ORIGINAL_SALVE_17190_TARGET)
        throw new Error('Native NPC target declarations require the actual shared Source17190 target')
      const found = actors.filter(actor => actor.sourcePath === targetIds[0])
      if (found.length !== 1 || found[0]!.base.type !== 'Npc' || seen.has(found[0]!.sourcePath))
        throw new Error('Native NPC target is missing, ambiguous or aliases an attacker')
      const target = found[0]!,
        metadata = captureOriginalNpcEquipmentContent({
          sources: _self.groundSources,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor: target,
        })
      _self._p_sourceAttackTargetInitialMetadata.set(target, metadata)
      _self._p_sourceAttackTargetIdentity = createHash('sha256')
        .update('source-native-shared-npc-target-v1')
        .update(metadata.identity)
        .digest('hex')
      const targetRotation = await loadOptionalRules(
        _self.assetLoader,
        dataPath,
        'rules/OriginalNpcRotation.json',
        1024 * 1024,
      )
      if (sourceAttackCombatArtDocument !== null && targetRotation === null)
        throw new Error('NPC combat ART requires its captured standing rotation content')
      if (_self._p_nativeCombatPolicy && targetRotation !== null) {
        const rotation =
            require('../OriginalNpcRotationArtContent') as typeof import('../OriginalNpcRotationArtContent'),
          reader = rotation.captureOriginalNpcRotationArtReader(capture, _self.assetLoader as unknown as AssetLoader)
        try {
          const load =
            sourceAttackCombatArtDocument === null
              ? rotation.loadOriginalNpcRotationArtContent
              : (require('../OriginalNpcCombatArtContent') as typeof import('../OriginalNpcCombatArtContent'))
                  .loadOriginalNpcCombatArtContent
          const content = await load({
            reader,
            sources: _self.groundSources,
            manager: _self.world.entityManager as unknown as Manager,
            map: _self.map,
            actor: target,
            metadata,
          })
          _self.actorAnimationAssets.push(Object.freeze({ kind: 'native-impact', actor: target, content, reader }))
        } catch (error) {
          reader.dispose()
          throw error
        }
      }
    }
  }
  if (sourceNpcBodyDocument !== null) {
    const d = sourceNpcBodyDocument
    if (
      !record(d) ||
      !exactKeys(
        d,
        Object.hasOwn(d, 'damageActorIds')
          ? ['actorIds', 'damageActorIds', 'format', 'version']
          : ['actorIds', 'format', 'version'],
      ) ||
      d.format !== 'openarcanum-original-npc-bodies' ||
      d.version !== 1 ||
      !Array.isArray(d.actorIds) ||
      d.actorIds.length < 1 ||
      d.actorIds.length > 128 ||
      new Set(d.actorIds).size !== d.actorIds.length
    )
      throw Error('Invalid initial Source NPC body declaration')
    if (Object.hasOwn(d, 'damageActorIds')) {
      const damageIds = d.damageActorIds,
        actorIds = new Set(d.actorIds)
      if (
        !Array.isArray(damageIds) ||
        !damageIds.length ||
        damageIds.length > actorIds.size ||
        new Set(damageIds).size !== damageIds.length ||
        damageIds.some(id => typeof id !== 'string' || !actorIds.has(id))
      )
        throw Error('Body damage actors must be a distinct subset of the declared NPC bodies')
      for (const id of damageIds) _self._p_sourceNpcBodyDamageIds.add(id)
    }
    if (
      _self._p_nativeCombatPolicy ||
      _self.options.npcMotion ||
      _self.options.npcRun ||
      _self.options.pcMotion?.profile !== 'selected-source-pc16086-private-walk-v1' ||
      !_self.groundSources
    )
      throw Error('Independent NPC bodies require the actual standalone Source PC world')
    for (const id of d.actorIds) {
      if (typeof id !== 'string' || !id || id.length > 1024) throw Error('Actual Source NPC body ID required')
      const found = authorityEntities(_self.map).filter(actor => actor.sourcePath === id)
      if (
        found.length !== 1 ||
        found[0]!.base.type !== 'Npc' ||
        _self.actorAnimationAssets.some(row => row.actor === found[0])
      )
        throw Error('Source NPC body is missing or already has a word owner')
      const actor = found[0]!,
        metadata = captureOriginalNpcEquipmentContent({
          sources: _self.groundSources,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor,
        }),
        rotation = require('../OriginalNpcRotationArtContent') as typeof import('../OriginalNpcRotationArtContent'),
        reader = rotation.captureOriginalNpcRotationArtReader(capture, _self.assetLoader as unknown as AssetLoader)
      _self._p_sourceNpcBodyMetadata.set(actor, metadata)
      try {
        const load =
          sourceAttackCombatArtDocument === null
            ? rotation.loadOriginalNpcRotationArtContent
            : (require('../OriginalNpcCombatArtContent') as typeof import('../OriginalNpcCombatArtContent'))
                .loadOriginalNpcCombatArtContent
        const content = await load({
          reader,
          sources: _self.groundSources,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor,
          metadata,
        })
        _self.actorAnimationAssets.push(Object.freeze({ kind: 'source-defender', actor, content, reader }))
      } catch (error) {
        reader.dispose()
        throw error
      }
    }
  }
  if (_self.options.npcMotion || _self._p_floatingSpeechConfig?.profile === 'source-lukan-literal-bubbles-v1') {
    if (!_self.groundSources) throw new Error('Source actor animation requires original ground suppliers')
    if (_self.options.npcMotion?.profile === 'source-critter-motion-v1')
      _self._p_npcMovementDeclared = readDeclaredNpcMovementActors(
        await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalNpcMotion.json', 4 * 1024 * 1024),
        _self.mapId,
      )
    _self.npcMotionSourceBaseline = captureOriginalNpcMotionInputSourceBaseline(
      _self.groundSources,
      _self.world.entityManager as unknown as Manager,
      _self._p_npcMovementDeclared.length ? _self._p_npcMovementDeclared : Object.freeze([NPC_MOTION_SOURCE]),
    )
  }
  if (_self.options.npcRun?.profile === 'source-critter-scripted-movement-v1') {
    if (!_self.groundSources || !_self._p_npcMovementDeclared.length)
      throw new Error('NPC equipment requires its complete initial Source roster')
    const actual = authorityEntities(_self.map)
    for (const id of _self._p_npcMovementDeclared) {
      const found = actual.filter(actor => actor.sourcePath === id)
      if (found.length !== 1) throw new Error('NPC equipment initial actor is missing or ambiguous')
      const actor = found[0]!,
        metadata = captureOriginalNpcEquipmentContent({
          sources: _self.groundSources,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor,
        })
      _self._p_npcEquipmentMetadata.set(actor, metadata)
    }
  }
  const originalKeys = await loadOriginalKeyContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalKeys.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
    },
  )
  const keyLifecycleDescriptor = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalKeyLifecycle.json',
    1024 * 1024,
  )
  if (keyLifecycleDescriptor != null && !originalKeys)
    throw new Error('Original Key lifecycle requires the complete original key-value proof')
  const originalKeyLifecycle = originalKeys
    ? await loadOriginalKeyLifecycleContent(keyLifecycleDescriptor, {
        keys: originalKeys,
        readBytes: filename => _self.assetLoader.loadFile(filename),
        readJson: filename => _self.assetLoader.loadJsonFile(filename),
        world: sourceWorld,
      })
    : null
  const startup = await loadOriginalStartup(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalStartup.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
    },
  )
  const generatorContent = await loadOriginalGenerators(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalGenerators.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
      entities: new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
    },
  )
  const inventorySources = await loadOriginalInventorySources(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalInventorySources.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
      entities: new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
    },
  )
  const merchantInventoryDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalMerchantInventory.json',
    1024 * 1024,
  )
  if (merchantInventoryDocument !== null && merchantInventoryDocument !== undefined) {
    if (!generatorContent) throw new Error('Original merchant inventory requires its reviewed generator source')
    // Capture before startup births or mutable inventory services. Loading
    // these facts grants no access to stock and admits no dialogue target.
    const content = await loadOriginalMerchantInventory(merchantInventoryDocument, {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
      entities: new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
      generator: generatorContent,
      inventorySources,
    })
    if (!content) throw new Error('Declared original merchant inventory did not load')
    _self.assertWorldLoading()
    _self.merchantInventoryContent = content
  }
  if (
    _self.inventoryRecipeContent &&
    (!_self.merchantInventoryContent ||
      _self.inventoryRecipeContent.recipes.length !== 1 ||
      _self.inventoryRecipeContent.recipes[0]!.id !== _self.merchantInventoryContent.stockRecipe)
  )
    throw new Error('Original item births require the reviewed merchant recipe closure')
  const merchantBuyDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalMerchantBuy.json',
    1024 * 1024,
  )
  if (merchantBuyDocument !== null && merchantBuyDocument !== undefined) {
    if (!_self.inventoryRecipeContent || !_self.merchantInventoryContent)
      throw new Error('Original selling requires its reviewed item and merchant source closure')
    _self.merchantBuyContent = await loadOriginalMerchantBuyContent(
      merchantBuyDocument,
      {
        readBytes: filename => _self.assetLoader.loadFile(filename),
        readJson: filename => _self.assetLoader.loadJsonFile(filename),
      },
      _self.inventoryRecipeContent,
    )
    if (!_self.merchantBuyContent) throw new Error('Declared original merchant buy content did not load')
  }
  const positionTerrainContent = await loadOriginalPositionTerrainContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalPositionTerrain.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  const declaredObjectLightContent = await loadOriginalObjectLightContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalObjectLights.json', 8 * 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if (itemSpellExecution?.kind === 'source' && (!_self.groundSources || !declaredObjectLightContent))
    throw new Error('Source spell execution requires native source and declared light suppliers')
  const objectLightContent =
    itemSpellExecution?.kind === 'source'
      ? captureOriginalObjectLightContent(_self.groundSources!, declaredObjectLightContent)
      : declaredObjectLightContent
  const ownedObjectLightSeeds = loadOwnedObjectLightSeeds(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OwnedObjectLightSeeds.json', 1024 * 1024),
  )
  if (ownedObjectLightSeeds && !objectLightContent)
    throw new Error('Owned object-light declarations require a complete light content profile')
  const jumpPointContent = await loadOriginalJumpPointContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalJumpPoints.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if (jumpPointContent && !_self.travelRules) throw new Error('Original jump points require a declared travel world')
  const townmapContent = await loadOriginalTownmapContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalTownmaps.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
    _self.groundSources ?? undefined,
  )
  const townmapNoteDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalTownmapNoteIcons.json',
    1024 * 1024,
  )
  if (townmapNoteDocument !== null && (!townmapContent || !_self.objectDescriptions))
    throw new Error('Townmap notes require source-backed townmaps and object descriptions')
  const townmapNoteIcons =
    townmapNoteDocument === null
      ? null
      : await loadOriginalTownmapNoteIconContent(townmapNoteDocument, {
          readBytes: filename => readSelectedSupplier(dataPath, filename, 64 * 1024 * 1024, _self.assetLoader),
        })
  _self.itemBirthTerrains = await loadOriginalItemBirthTerrains(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalItemBirthTerrain.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if ((_self.inventoryRecipeContent || _self.containerBirthContent || _self.ammoBirthContent) && !_self.itemBirthTerrains)
    throw new Error('Original births require their byte-backed terrain catalog')
  if (_self.ammoBirthContent) {
    const factory = _self.world.entityManager
    if (
      !startup ||
      !originalContent ||
      !_self.inventoryRecipeContent ||
      !_self.merchantInventoryContent ||
      typeof factory.stageEntity !== 'function' ||
      typeof factory.prepareStagedEntities !== 'function' ||
      _self.inventoryRecipePrototypes?.ammoContentIdentity !== _self.ammoBirthContent.identity
    )
      throw new Error(
        'Declared original Ammo births require the reviewed startup, merchant/recipe and initialized native factory closure',
      )
    if (_self.itemBirthTerrains!.identity !== _self.ammoBirthContent.terrain.identity)
      throw new Error('Declared original Ammo birth terrain differs from the actual item birth terrain catalog')
  }
  // Container-only owned modules need no currency or retail startup grant.
  // Item/merchant terrain keeps its existing reviewed startup requirement.
  if (_self.itemBirthTerrains && !startup && (!_self.containerBirthContent || _self.inventoryRecipeContent))
    throw new Error('Original item birth terrain requires the reviewed original startup currency profile')
  if (_self.inventoryRecipeContent && _self.itemBirthTerrains) {
    const stock = authorityEntities(_self.map).find(
      entity => entity.sourcePath === _self.merchantInventoryContent!.stockId,
    )
    const terrain = stock?.map.id ? _self.itemBirthTerrains.terrainAt(stock.map.id, position(stock)) : null
    if (!stock || !terrain || terrain.wading) {
      throw new Error(
        'Original stock births currently require the exact byte-proved dry stock tile; wet drop terrain policy is unavailable',
      )
    }
  }
  const calendarContent = await loadOriginalCalendar(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalCalendar.json', 16384),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if (generatorContent && !calendarContent)
    throw new Error('Original generator AI requires its reviewed module calendar')
  if (calendarContent) _self.calendar = new OriginalCalendar(calendarContent)
  const creationRules = parseCreationRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Creation.json', 1024 * 1024),
  )
  const progressionRules = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Progression.json', 16384)
  const skillRules = parseCharacterSkillsRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/CharacterSkills.json', 65536),
  )
  if (originalContent && skillRules) assertOriginalCharacterSkillBaseline(originalContent.catalog, skillRules)
  const disciplineRules = parseCharacterDisciplinesRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/TechnicalDisciplines.json', 16384),
  )
  if (disciplineRules) {
    if (!originalContent) throw new Error('Technical disciplines require the actual Original Source catalog')
    assertOriginalCharacterDisciplineBaseline(originalContent.catalog, disciplineRules)
  }
  _self.progression = new CharacterProgression(
    _self.player,
    progressionRules,
    creationRules,
    skillRules,
    disciplineRules,
  )
  const magicTechRules = parseMagicTechRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/MagicTech.json', 1024 * 1024),
  )
  _self.potionContent = await loadOriginalPotionContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalPotions.json', 1024 * 1024),
    {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
    },
  )
  if (_self.potionContent && !magicTechRules)
    throw new Error('Original scripted potions require an explicit magick/technology world profile')
  // Canonical creation and purchased skills already supply racial/technology
  // inputs to AuthorityMagicTech, and carrying uses the current progression.
  // Retail merchant births still need a shared source inventory/grid profile;
  // merely recognizing a potion prototype must not enroll it as stock.
  if (_self.potionContent && _self.merchantInventoryContent)
    throw new Error('Original potions and merchant stock require a shared source inventory closure')
  const eyeCandyDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalScriptEyeCandy.json',
    1024 * 1024,
  )
  if (eyeCandyDocument !== null)
    _self.eyeCandyContent = await loadOriginalScriptEyeCandyContent(eyeCandyDocument, {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    })
  if (_self.potionContent && !_self.eyeCandyContent)
    throw new Error('Original potions require the source-backed script EyeCandy catalog')
  const spellEyeCandyDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSpellEyeCandy.json',
    1024 * 1024,
  )
  if (spellEyeCandyDocument !== null) {
    if (!_self.itemSpellContent) throw new Error('Spell EyeCandy requires the explicit original item-spell profile')
    _self.spellEyeCandyContent = await loadOriginalSpellEyeCandyContent(spellEyeCandyDocument, {
      readBytes: filename => _self.assetLoader.loadFile(filename),
    })
    _self.spellEyeCandyContent.castingProfile(150)
  }
  const itemDecayClock = loadOwnedItemDecayClock(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/ItemDecay.json', 16384),
  )
  if (!!_self.potionContent !== !!itemDecayClock || (itemDecayClock && calendarContent))
    throw new Error('This fixed potion world requires its separate explicit owned item-decay clock')
  if (npcHealingModule) {
    if (!_self.groundSources || !originalContent || !startup || !_self.calendar || !_self.itemBirthTerrains)
      throw new Error(
        'Original NPC healing requires Source, conversations, Startup, Calendar and native Gold terrain owners',
      )
    if (
      _self.merchantInventoryContent ||
      _self.inventoryRecipeContent ||
      _self.containerBirthContent ||
      _self.potionContent
    )
      throw new Error(
        'Original NPC healing requires its reviewed fixed-recipient native inventory profile; mixed item profiles are not enrolled',
      )
    const actors = authorityEntities(_self.map).filter(actor => actor.sourcePath === npcHealingModule.actorId)
    if (actors.length !== 1 || !originalContent.definitions.some(row => row.id === npcHealingModule.actorId))
      throw new Error('Original NPC healing target is absent, ambiguous or outside the conversation declaration')
    const actor = actors[0]!,
      sources = _self.groundSources,
      manager = _self.world.entityManager as unknown as Manager,
      metadata = captureOriginalNpcEquipmentContent({ sources, manager, map: _self.map, actor })
    let animation: OriginalNpcHealingAnimationContent | undefined
    try {
      if (actor.base.type !== 'Npc' || actor.base.prototype !== 17102)
        throw new Error('Original NPC healing requires the actual Source17102 actor')
      const selectedDescriptor = async (reference: OriginalNpcHealingModule['inventoryArt']) => {
        const decoded = readOriginalNpcHealingDescriptor(
          reference,
          await readSelectedSupplier(dataPath, reference.path, 65536, _self.assetLoader),
        )
        const captured = await readCapturedContentJson(capture, _self.assetLoader, reference.path)
        if (JSON.stringify(decoded) !== JSON.stringify(captured))
          throw new Error('Original NPC healing descriptor changed between bounded hash and active content capture')
        _self.assertWorldLoading()
        return captured
      }
      const inventoryArt = await loadOriginalNpcHealingInventoryArt(
        await selectedDescriptor(npcHealingModule.inventoryArt),
        { sources, manager, map: _self.map, actor, metadata },
        { readBytes: filename => readSelectedSupplier(dataPath, filename, 64 * 1024 * 1024, _self.assetLoader) },
      )
      if (!inventoryArt) throw new Error('Original NPC healing inventory ART descriptor is missing')
      await selectedDescriptor(npcHealingModule.animation)
      const reader = captureOriginalNpcHealingAnimationContentReader(
        capture,
        _self.assetLoader as unknown as AssetLoader,
      )
      try {
        animation = await loadOriginalNpcHealingAnimationContent({
          sources,
          manager,
          map: _self.map,
          actor,
          metadata,
          reader,
        })
      } finally {
        reader.dispose()
      }
      _self.assertWorldLoading()
      _self._p_npcHealingSource = Object.freeze({
        module: npcHealingModule,
        sources,
        manager,
        map: _self.map,
        actor,
        player: _self.player,
        catalog: originalContent.catalog,
        metadata,
        inventoryArt,
        animation,
      })
    } catch (error) {
      animation?.dispose()
      metadata.dispose()
      throw error
    }
  }
  const campaignDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalCampaign.json',
    1024 * 1024,
  )
  if (campaignDocument !== null && campaignDocument !== undefined) {
    if (!originalContent || !calendarContent || creationRules || !_self.progression.supported)
      throw new Error('Original campaign requires its reviewed neutral PC, social source and calendar')
    // Explicit modern host policy for this source profile. Difficulty is
    // fixed for a world and included in campaign/content identities.
    const campaign = await loadOriginalCampaignContent(campaignDocument, {
      readBytes: filename => _self.assetLoader.loadFile(filename),
      readJson: filename => _self.assetLoader.loadJsonFile(filename),
      world: sourceWorld,
      calendar: calendarContent,
      difficulty: 1,
    })
    if (!campaign) throw new Error('Declared original campaign did not load')
    _self.originalCampaignContent = campaign
    _self.originalCampaign = new OriginalCampaignState(campaign)
    if (skillRules)
      _self.originalCampaign.bindSkillPoints(_self.player.id, draft =>
        _self.progression.stateForDraft(draft)!.skills!.points.slice(0, 12),
      )
    _self.progression.bindOriginalQuests(
      Object.fromEntries(campaign.quests.map(quest => [quest.id, quest.experience])),
      () => _self.originalCampaign!.rewardedQuestIds(_self.player.id),
    )
  }
  const newspaperDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalNewspapers.json',
    16384,
  )
  if (newspaperDocument != null && (!calendarContent || !_self.originalCampaign))
    throw new Error('Original newspapers require their actual campaign and calendar')
  const newspaperContent =
    newspaperDocument == null
      ? null
      : await loadOriginalNewspaperContent(
          newspaperDocument,
          { readBytes: filename => _self.assetLoader.loadFile(filename) },
          calendarContent!,
        )
  const writtenDocument = await loadOptionalRules(
      _self.assetLoader,
      dataPath,
      'rules/OriginalWrittenContent.json',
      16384,
    ),
    writtenArt = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalWrittenAssets.json', 32768)
  if ((writtenDocument == null) !== (writtenArt == null))
    throw new Error('Written reading requires both its text and bitmap source declarations')
  _self.writtenContent = await loadOriginalWrittenContent(writtenDocument, {
    readBytes: filename => _self.assetLoader.loadFile(filename),
  })
  _self.writtenAssets = await loadOriginalWrittenAssets(writtenArt, {
    readBytes: filename => _self.assetLoader.loadFile(filename),
  })
  const expertiseDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalExpertiseEffects.json',
    16384,
  )
  _self.expertiseContent = await loadOriginalExpertiseContent(expertiseDocument, {
    readBytes: filename => _self.assetLoader.loadFile(filename),
  })
  const schematicContent = await loadOriginalSchematicContent(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalSchematics.json', 262144),
    { readBytes: filename => _self.assetLoader.loadFile(filename) },
  )
  if (schematicContent && !disciplineRules)
    throw new Error('Original schematics require the actual Source technical ledger')
  if (disciplineRules && !_self.expertiseContent)
    throw new Error('Technical discipline learning requires the native expertise/equipment owner')
  const dialogueServiceContent = await loadOriginalDialogueServiceContent(capture, _self.assetLoader)
  if (dialogueServiceContent && (!originalContent || (!_self.originalCampaign && !npcHealingModule)))
    throw new Error('Original services require the reviewed conversation and campaign or explicit healing module')
  if (startup && creationRules)
    throw new Error(
      'Original startup requires the reviewed default character; creation profiles need their own complete initialization sequence',
    )
  if (startup) {
    if (
      !_self.progression.supported ||
      !_self.progression.baseline ||
      deriveNeutralStats(_self.progression.baseline.attributes, _self.progression.baseline.level).carryWeight !==
        startup.carryCapacity ||
      _self.progression.baseline.level !== 1 ||
      _self.progression.baseline.experiencePoints !== 0 ||
      _self.progression.baseline.unspentPoints !== 5 ||
      ATTRIBUTE_IDS.some(id => _self.progression.baseline!.attributes[id] !== 8)
    )
      throw new Error('Original startup requires the matching reviewed live default progression and carrying profile')
    for (const name of ['gold', 'clothing', 'fallbackClothing'] as const) {
      const id = String(startup.templates[name].prototypeId)
      if (!_self.world.entityManager.prototypes.has(id))
        await _self.world.entityManager.loadPrototype(id, startup.runtimePaths[name])
      _self.assertWorldLoading()
    }
    _self.assertWorldLoading()
    _self.startingInventory = new OriginalStartingInventory(startup.content)
    _self.startingInventoryPending = _self.startingInventory.prepare(
      createOriginalStartingInventoryEcsHost({
        actor: _self.player,
        manager: _self.world.entityManager as unknown as OriginalStartingInventoryEcsOptions['manager'],
        content: startup.content,
        templates: startup.templates,
        carryCapacity: startup.carryCapacity,
      }),
    )
    _self.startingInventoryPending.apply()
  }
  const starterMarker = _self.startingInventory?.snapshot()
  const containerPolicy = (entity: AuthorityEntity) => {
    const state = _self.containers.states.get(entity.sourcePath)
    return state && _self.containers.present(state)
      ? _self.containers.inventoryPolicy(state)
      : { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
  }
  const equipmentRules = parseEquipmentRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Equipment.json', 1024 * 1024),
  )
  _self._p_sourceDaggerEquipment =
    !!equipmentRules?.items.length &&
    equipmentRules.items.every(row => row.weapon?.subtype === 'Dagger') &&
    _self.options.pcMotion?.profile === 'selected-source-pc16086-private-walk-v1' &&
    !_self._p_nativeCombatPolicy &&
    _self._p_sourceNpcBodyDamageIds.size > 0

  const daggerSources = new Map<import('../AuthorityTypes').ItemEntity, () => OriginalFixedDaggerInventorySource>()
  let daggerInventoryIdentity = ''
  if (_self._p_sourceDaggerEquipment) {
    const proof = _self.groundSources?.maps.find(row => row.mapId === _self.map.id)?.proof
    const initial = _self.referenceSourceRows,
      manager = _self.world.entityManager as unknown as Manager
    if (!initial || !_self.groundSources) throw Error('Dagger inventory requires its original allocation census')
    const initialRows = readOriginalRuntimeInitialRows(initial, manager, _self.groundSources)
    const entities = new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity]))
    const art = await loadOriginalPcDaggerInventoryArt(
      await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalPcDaggerInventory.json', 16384),
      filename => _self.assetLoader.loadFile(filename),
    )
    daggerInventoryIdentity = art.identity
    const loader = _self.assetLoader
    assertConstructedAssetLoader(loader)
    _self._p_weaponEyeCandyContent = await loadOriginalWeaponEyeCandyContent(capture, loader)
    // The selected mundane prototype has no gather, fire, hit or secondary effect.
    for (const component of [0, 1, 2, 3, 4]) {
      const effect = readOriginalWeaponEyeCandyEntry(_self._p_weaponEyeCandyContent, 6029, component)
      if (effect.text) throw Error('Original dagger has a weapon effect that requires its own runtime')
    }
    for (const item of equipmentRules!.items) {
      const source = proof?.objects.find(row => row.census.relativePath === item.id)
      if (
        source?.census.type !== 'Weapon' ||
        source.census.prototypeId !== 6049 ||
        source.effectiveFields.ITEM_INV_AID !== art.aid
      )
        throw Error('Dagger inventory ART does not cover the declared original item')
      if ([1, 2, 3, 4, 5].some(slot => source.effectiveFields['ITEM_SPELL_' + slot] !== 10000))
        throw Error('Original dagger has an active equipped-item spell')
      const row = initialRows.find(row => row.mapId === _self.map.id && row.sourcePath === item.id)
      const entity = entities.get(item.id),
        fields = source.effectiveFields,
        weight = fields.ITEM_WEIGHT
      if (
        !row ||
        row.sourceSha256 !== source.record.sourceSha256 ||
        !entity?.item ||
        fields.ITEM_FLAGS !== 0 ||
        fields.ITEM_MAGIC_TECH_COMPLEXITY !== 0 ||
        fields.ITEM_MAGIC_WEIGHT_ADJ !== 0 ||
        fields.SCRIPTS_IDX !== null ||
        typeof weight !== 'number' ||
        !Number.isInteger(weight) ||
        weight < 0
      )
        throw Error('Dagger inventory requires a fixed mundane weapon without source scripts')
      const { item: component, spell, base, visual } = entity,
        flags = component.flags
      const admitted = Object.freeze({
        type: 'Weapon' as const,
        prototypeId: 6049,
        footprint: art.footprint,
        magicTechComplexity: 0,
        itemFlags: 0,
        weight,
      })
      const review = () => {
        reviewOriginalRuntimeInitialRow(initial, row.key, entity)
        if (
          entity.item !== component ||
          entity.spell !== spell ||
          entity.base !== base ||
          entity.visual !== visual ||
          component.flags !== flags ||
          [...flags].length !== 0 ||
          component.weight !== weight ||
          component.magicWeightAdj !== 0 ||
          component.magicTechComplexity !== 0 ||
          (spell && [...spell.flags].length !== 0)
        )
          throw Error('Fixed dagger inventory source changed')
        return admitted
      }
      review()
      daggerSources.set(entity as import('../AuthorityTypes').ItemEntity, review)
    }
  }
  return { dataPath, capture, npcHealingModule, selectedIcons, events, sourceWorld, groundOwnership, originalContent, followerDefinitions, itemSpellExecution, originalKeys, originalKeyLifecycle, startup, generatorContent, inventorySources, positionTerrainContent, objectLightContent, ownedObjectLightSeeds, jumpPointContent, townmapContent, townmapNoteIcons, calendarContent, creationRules, magicTechRules, itemDecayClock, newspaperContent, schematicContent, dialogueServiceContent, starterMarker, containerPolicy, equipmentRules, daggerSources, daggerInventoryIdentity }
}

export type LoadWorldPhase1 = Awaited<ReturnType<typeof loadWorldPhase1>>
