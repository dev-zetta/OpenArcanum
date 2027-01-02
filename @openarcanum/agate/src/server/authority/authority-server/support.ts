import type { AuthorityOriginalSourceAttackFactoryOwners } from '../AuthorityServer'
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
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import { disposeAuthorityOriginalAttackNative } from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSourceAttackInputs from '../AuthorityOriginalSourceAttackInputs'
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
import type EventEmitter from '../../../shared/misc/EventEmitter'
import GameWorld from '../../../shared/GameWorld'
import type Location from '../../../shared/Location'
import type Utils from '../../../shared/misc/Utils'
import Sector from '../../../shared/map/Sector'
import GameMap, { MAX_LOADED_SECTORS } from '../../../shared/map/GameMap'
import StreamZip from 'node-stream-zip'
import type DoorInteractions from '../DoorInteractions'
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
import type OriginalPortalActions from '../OriginalPortalActions'
import { loadOriginalKeyContent, captureOriginalKeyItems } from '../OriginalKeyContent'
import { loadOriginalKeyLifecycleContent, captureOriginalKeyLifecycle } from '../OriginalKeyLifecycleContent'
import AuthorityNamedItemTransfers from '../AuthorityNamedItemTransfers'
import { loadAiDoorPermissions } from '../AiPackets'
import { prepareOriginalWaypointProfiles } from '../OriginalWaypointProfiles'
import type AuthorityScripts from '../AuthorityScripts'
import type { PreparedAuthorityRestore } from '../AuthorityScripts'
import AuthorityOriginalActorMetadata, { type PreparedOriginalActorMetadata } from '../AuthorityOriginalActorMetadata'
import { readOriginalResourceActorIds } from '../OriginalResourceSources'
import { loadOriginalSourceResourceContent } from '../OriginalSourceResourceContent'
import AuthorityOriginalNearbyActors from '../AuthorityOriginalNearbyActors'
import { readOriginalScrollDistance } from '../OriginalScrollDistance'
import {
  readAuthorityResourceSourcePcPerception,
  readAuthorityResourceSourceAptitudeTerms,
} from '../AuthorityResources'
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
import {
  originalCritterIsDead,
  originalCritterIsUnconscious,
} from '../../../shared/scripting/OriginalCritterConditions'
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
import type OriginalAmmoSource from '../OriginalAmmoSource'
import { assertOriginalAmmoSourceNativeMetadata } from '../OriginalAmmoSource'
import AuthorityOriginalMtAiCache from '../AuthorityOriginalMtAiCache'
import AuthorityOriginalInventoryPresentation, {
  type OriginalInventoryPresentationEvent,
} from '../AuthorityOriginalInventoryPresentation'
import type AuthorityOriginalInventoryEffects from '../AuthorityOriginalInventoryEffects'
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
import type OwnedGroundOrder from '../OwnedGroundOrder'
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
  type captureOriginalRouteTerrainCatalog,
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
import type AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import type { PreparedSourceGroundOrder } from '../AuthoritySourceGroundOrder'
import { loadOriginalSelectedDetailContent, type OriginalSelectedDetailContent } from '../OriginalSelectedDetailContent'
import { loadOriginalSelectedIconContent, type OriginalSelectedIconContent } from '../OriginalSelectedIconContent'
import { describeAuthoritySelectedObject } from '../AuthoritySelectedDetails'
import { OriginalSelectedDetailsError } from '../OriginalSelectedDetails'
import type { SelectedObjectDetails } from '../../../shared/render/SelectedObjectDetails'
import type AuthorityStaticReferenceQueries from '../AuthorityStaticReferenceQueries'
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
import type AuthorityTileScripts from '../AuthorityTileScripts'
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
import type AuthoritySectorPlacement from '../AuthoritySectorPlacement'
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
import type AuthorityOriginalSpellCasting from '../AuthorityOriginalSpellCasting'
import {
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
import type AuthorityOriginalNpcPlannerInputs from '../AuthorityOriginalNpcPlannerInputs'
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
import type AuthorityOriginalNpcAnimationPump from '../AuthorityOriginalNpcAnimationPump'
import {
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
import type { OamodArchiveReader } from '../../../shared/modules/OamodArchive'
import type { RuntimeFlatBufferCache } from '../../../shared/cache/RuntimeFlatBufferCache'
import {
  parseModuleManifest,
  resolveModuleLoadOrder,
  type ModuleManifest,
} from '../../../shared/modules/ModuleManifest'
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
import type { AuthorityServer } from '../AuthorityServer'

export const PROTOCOL_VERSION = AUTHORITY_PROTOCOL_VERSION
export const DEFAULT_MAP = 'Bates Mansion Lev 2'
export const DEFAULT_STEP_DURATION_MS = 1000
// Explicit experimental host policy. One elapsed tick preserves the existing
// 250ms clamp/time scale; at most eight zero-time drafts repay due frame debt.
export const PC_WALK_POLICY =
  'selected-source-pc16086-motion-server-v11:plain-move-walk-run:use-approach-walk:native-encumbrance:route-run-request:ordinary-empty-flags:max128:max9:clock250:current-occupancy:actual-unit-crossing-corners:reserved-segment-and-actual-crossings:center-drift-replan:same-allocation-registry-rebind:generator-births-enabled:no-travel:dialogue-route-interruption:combat-run-exhaustion-getup:paused-stopped-offset-checkpoints:fresh-phase-reference-light-roster-readback:protected-initial-allocation-structure:complete-light-read-populations:idle-skill-point-purchases:idle-in-range-source-salve-use:no-item-approach'
export const NPC_MOTION_SOURCE = 'Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
export const NPC_MOVEMENT_ROSTER_POLICY =
  'source-critter-motion-server-v1:complete-initial-declaration:one-word-owner-per-allocation:shared216-clock-events-budget:aggregate-physical-frame:all-row-checkpoint-restore:native-loose-pickup16-nohooks-lifecycle-v1:pickup-final-standing-native-fps-v1:native61-debit4-v1'
export const NPC_MOTION_POLICY =
  'selected-source-npc17106-motion-server-v2:private-adjacent-walk-run:source-palette1:plain-drafts:current-occupancy:common-source-frame:exclusive-from-hybrid-ai:no-script-run-to:no-goal-pump:paused-centered-idle-checkpoints:same-owner-new-source-epoch:independent-physical-placement'
/** Explicit MMO owner ordering. This is not an observation of005DE6D0. */
export const NPC_RUN_SERVER_POLICY =
  'selected-source-lukan-native-run-clock2-v3:shared-complete-goal-writers:common216-first-free:clock-before-scheduled-scr:main-pending-inflight:one-script-calendar-pool-clock:current-event-base:common-before-plain-pc-debt:max9-pc-frames:callback-budget100:clock2-pop-cap501:host-bound4096:owner-pause:atomic-scalar-native-path-v1:private-install-fence:source-unlock-absence:no-script-run-to:queued-continuation-checkpoint:resume-before-new-clock'
export const NPC_SCRIPTED_RUN_SERVER_POLICY =
  'selected-source-lukan-scripted-run-v1:shared-complete-goal-writers:common216-first-free:clock-before-scheduled-scr:main-pending-inflight:one-script-calendar-pool-clock:current-event-base:common-before-plain-pc-debt:max9-pc-frames:callback-budget100:clock2-pop-cap501:host-bound4096:owner-pause:atomic-scalar-native-path-v1:private-install-fence:source-unlock-absence:native-scr74-selected-actor:signed-point-pack:opaque3:ignored-admission-return:same-draft-request-and-retarget:queued-continuation-checkpoint:resume-before-new-clock'
export const npcMotionOffset = AuthorityOriginalNpcMotion.prototype.sourceOffset,
  npcMotionPose = AuthorityOriginalNpcMotion.prototype.sourcePose,
  npcWorldFinalizer = AuthorityOriginalSpellWorld.prototype.prepareNpcMovementFinalizedWorld,
  npcWorldMovementCheckpoint = AuthorityOriginalSpellWorld.prototype.npcMovementCheckpointSnapshot,
  npcWorldMotionFor = AuthorityOriginalSpellWorld.prototype.npcMotionFor,
  npcWorldInventoryRunRecipient = AuthorityOriginalSpellWorld.prototype.supportsInventoryRunRecipient,
  npcWorldMovementCanDispose = AuthorityOriginalSpellWorld.prototype.assertNpcMovementCanDispose,
  npcWorldCheckpoint = AuthorityOriginalSpellWorld.prototype.npcMotionCheckpointSnapshot,
  npcWorldRunCheckpoint = AuthorityOriginalSpellWorld.prototype.npcRunCheckpointSnapshot,
  npcWorldBind = AuthorityOriginalSpellWorld.prototype.bindNpcMotion,
  npcWorldBindQueue = AuthorityOriginalSpellWorld.prototype.bindNpcRunQueue,
  sourceWorldBindCasting = AuthorityOriginalSpellWorld.prototype.bindSourceCasting,
  npcWorldOwner = Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype, 'npcMotion')!.get!
export const resourceNpcCheckpoint = AuthorityResources.prototype.assertNpcCheckpointable
export const actorAnimationEnroll = AuthorityOriginalSpellWorld.prototype.enrollActorAnimationRotation,
  nativeTargetRotationEnroll = AuthorityOriginalSpellWorld.prototype.enrollNativeTargetRotation,
  actorAnimationBindServer = AuthorityOriginalSpellWorld.prototype.bindActorAnimationSourceServer,
  actorAnimationFinalizer = AuthorityOriginalSpellWorld.prototype.prepareActorAnimationFinalizedWorld,
  actorAnimationPose = AuthorityOriginalSpellWorld.prototype.readActorAnimationPose,
  actorAnimationBody = AuthorityOriginalSpellWorld.prototype.readActorAnimationBody,
  actorAnimationLifecycle = AuthorityOriginalSpellWorld.prototype.readActorAnimationLifecycle,
  actorAnimationPoseOperations = AuthorityOriginalSpellWorld.prototype.readActorAnimationPoseOperations,
  pcGroundPeekAid = AuthorityOriginalSpellWorld.prototype.peekPcGroundAid,
  actorAnimationPeekAid = AuthorityOriginalSpellWorld.prototype.peekActorAnimationAid,
  actorAnimationSnapshot = AuthorityOriginalSpellWorld.prototype.actorAnimationSnapshot
export const sourceDialogueAdmission = AuthorityOriginalSpellWorld.prototype.prepareSourceDialogueNpcAdmission,
  sourceDialogueCombatExit = AuthorityOriginalSpellWorld.prototype.canNativeDialoguePlayerExitCombat,
  sourceDialogueIndependentCombatExit = AuthorityOriginalSpellWorld.prototype.canSourceDialoguePlayerExitCombat,
  sourceDialogueNativeEffect = ScriptEngine.prototype.runNativeEffect,
  sourceDialogueInputAssertDraft = ScriptEngine.prototype.assertDraft
export const healingAiSnapshots = AuthorityAi.prototype.snapshots,
  healingAssertDraft = ScriptEngine.prototype.assertDraft,
  healingSkillRead = AuthorityOriginalNpcHealSkill.prototype.readSkill,
  healingFatigueRead = AuthorityOriginalNpcHealSkill.prototype.readFatigue,
  healingHandleFor = AuthorityRuntimeReferences.prototype.handleFor,
  healingResolve = AuthorityRuntimeReferences.prototype.resolve,
  healingAllocationRow = AuthorityRuntimeReferences.prototype.allocationRow,
  healingActionPointMode = Object.getOwnPropertyDescriptor(AuthorityCombat.prototype, 'actionPointMode')!.get!,
  healingRenderBind = AuthorityRenderState.prototype.bind,
  healingRenderRead = AuthorityRenderState.prototype.read,
  healingRenderBindings = AuthorityRenderState.prototype.assertBindings,
  healingRenderPrepare = AuthorityRenderState.prototype.prepareChanges,
  nativeMeetingRead = OriginalConversationState.prototype.readNativeMetBefore,
  nativeInterlocutorRead = OriginalConversationState.prototype.readNativeCurrentInterlocutor,
  nativeApplicationDialogueRead = OriginalConversations.prototype.readNativeApplicationDialogue,
  healingServiceCollege = AuthorityOriginalNpcHealSkill.prototype.readCollege,
  healingServiceSupplementary = AuthorityOriginalNpcHealSkill.prototype.readSupplementary,
  healingServicePermission = AuthorityOriginalNpcHealSkill.prototype.servicePermission,
  healingServiceGoldAmount = AuthorityGold.prototype.amount,
  healingServiceGoldRecipient = AuthorityGold.prototype.stageRecipient,
  healingServiceGoldTransfer = AuthorityGold.prototype.scriptTransfer
export const PC_WALK_MAX_POINTS = 128,
  PC_WALK_MAX_FRAMES = 9
export const pcWalkBegin = AuthorityOriginalPcMotion.prototype.stageBeginSegment,
  pcWalkContinue = AuthorityOriginalPcMotion.prototype.stageContinueSegment,
  pcWalkFrame = AuthorityOriginalPcMotion.prototype.stageFrame,
  pcWalkFinish = AuthorityOriginalPcMotion.prototype.stageFinishSegment,
  pcWalkInterrupt = AuthorityOriginalPcMotion.prototype.stageInterrupt,
  pcDialogueWalkInterrupt = AuthorityOriginalPcMotion.prototype.stageDialogueInterruption,
  pcWalkOffset = AuthorityOriginalPcMotion.prototype.sourceOffset,
  pcWalkPose = AuthorityOriginalPcMotion.prototype.sourcePose,
  pcWorldFinalizer = AuthorityOriginalSpellWorld.prototype.preparePcMotionFinalizedWorld,
  pcWorldCheckpoint = AuthorityOriginalSpellWorld.prototype.pcMotionCheckpointSnapshot,
  pcWorldOwner = Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype, 'pcMotion')!.get!,
  pcRelocationIdle = AuthorityOriginalSpellWorld.prototype.assertPcRelocationIdle,
  pcPrepareDraft = ScriptEngine.prototype.prepareDraft,
  pcHasTravel = ScriptEngine.prototype.hasPendingTravel,
  pcWalkLightFrame = AuthorityObjectLights.prototype.prepareSourceFrame,
  pcItemColorOnly = AuthorityObjectLights.prototype.hasOnlyObjectColorOperations
export const PC_MOVEMENT_MODES = Object.freeze(['walk', 'run'] as const)
export const ACTOR_ID = '0'
/** Outfit selectors of the original PC prototype 16086 (CURRENT_AID
 * 0x28002000: Underwear, palette 0, no shield, no weapon). A selected hero's
 * body/gender is layered over these when no equipment ledger is bound. */
export const PRIMARY_DEFAULT_APPEARANCE = Object.freeze({
  armor: 'Underwear',
  variant: 0,
  weapon: 'Unarmed',
  shield: 'None',
} as const)
export const beginEditorAcquisition = Manager.prototype.beginInitialSpatialAcquisition,
  disposeEditorAcquisition = Manager.prototype.disposeInitialSpatialAcquisition
export const CHECKPOINT_FORMAT = 'openarcanum-local-checkpoint'
export const CHECKPOINT_SCHEMA_VERSION = 91
export const CHECKPOINT_ERRORS = {
  CHECKPOINT_NOT_FOUND: 'No local checkpoint has been saved yet',
  CHECKPOINT_INVALID: 'The local checkpoint is invalid or cannot be safely restored',
  CHECKPOINT_INCOMPATIBLE: 'The local checkpoint belongs to different content or rules',
  CHECKPOINT_IO_ERROR: 'The local checkpoint could not be read or written',
}

export interface AuthorityOptions {
  soundDirectory?: string
  dataPath: string
  mapId?: string
  host?: string
  port?: number
  tickMs?: number
  allowPause?: boolean
  studioMode?: boolean
  ownerToken?: string
  observerToken?: string
  checkpointPath?: string
  savesDir?: string
  sessionFile?: string
  scriptManifestPath?: string
  dedicated?: DedicatedHostPolicyInput
  initialScriptFlags?: Record<string, Record<number, 0 | 1>>
  pcMotion?: { readonly profile: 'selected-source-pc16086-private-walk-v1' }
  npcMotion?: { readonly profile: 'selected-source-npc17106-private-walk-run-v1' | 'source-critter-motion-v1' }
  npcRun?: {
    readonly profile:
      | 'selected-source-lukan-native-run-clock2-v1'
      | 'selected-source-lukan-scripted-run-v1'
      | 'source-critter-scripted-movement-v1'
  }
  npcAgenda?: { readonly profile: 'source-critter-recurring-agenda-v1' }
}
export interface AuthorityOptions {
  nativeCombat?: Readonly<{ profile: 'declared-source-native-combat-v1'; actorId: string }>
}
export interface AuthorityOptions {
  nativeCombatAi?: Readonly<{
    profile: 'module-hostile-player-v1'
    sightRangeTiles: number
    thinkGameMs: number
    retreatAtHealthPercent?: number
  }>
}
export interface ResolvedOptions extends AuthorityOptions {
  port: number
  tickMs: number
  allowPause: boolean
}
export interface AuthorityCore {
  config: { dataPath: string }
  Utils: typeof Utils
  getDataPath(value?: string): string
  getAppPath(value?: string): string
}
export type Logger = (...args: unknown[]) => void
export interface AuthorityGlobals {
  AGate?: AuthorityCore
  lll?: Logger
  lle?: Logger
}
export const globals = globalThis as unknown as AuthorityGlobals
export interface ArchiveEntry extends StreamZip.ZipEntry {
  zipId: number
}
export interface ArchiveTree extends Map<string, ArchiveTree | ArchiveEntry> {}
export interface GeometryArchive extends StreamZip {
  once(event: 'error', listener: (error: Error) => void): this
  once(event: 'ready', listener: () => void): this
}
export interface AuthorityAssetLoader {
  archives: GeometryArchive[]
  oamodArchives: OamodArchiveReader[]
  fbCache: RuntimeFlatBufferCache | null
  archiveEntries: ArchiveTree
  loadFile(filename: string): Promise<Buffer | undefined>
  loadJsonFile(filename: string, ...args: unknown[]): Promise<unknown>
  findFiles: AssetLoader['findFiles']
}
export interface HeadlessEngine {
  options: { headless: true; standaloneMode: true }
  assetLoader: AuthorityAssetLoader
  events: EventEmitter
}
export interface HeadlessWorld {
  init(options: object): Promise<void>
  loadMap(mapId: string): Promise<
    AuthorityMap & {
      loadSector(x: number, y: number): Promise<unknown>
      getLoadableSectorCoordinates(): readonly (readonly [number, number])[]
    }
  >
  addPlayer(location: Location, map?: AuthorityMap): Promise<ActorEntity>
  entityManager: Pick<
    Manager,
    | 'stageEntity'
    | 'prepareStagedEntities'
    | 'loadPrototype'
    | 'prototypes'
    | 'enableAuthorityRegistry'
    | 'clearEntities'
  > & {
    systems: Map<string, unknown>
    entities: ReadonlyMap<string, AuthorityEntity>
    dynamicEntities: Map<string, AuthorityEntity>
  }
}
// The headless host deliberately provides only the subset consumed by loading
// converted geometry. No renderer, physics or legacy network engine is created.
export const HeadlessAssetLoader = AssetLoader as unknown as { new (): AuthorityAssetLoader }
export const HeadlessGameWorld = GameWorld as unknown as {
  new (engine: HeadlessEngine, options: { id: string }): HeadlessWorld
}
export interface CommandBase {
  mapEpoch?: number
  version: number
  id: number
  actorId: string
}
export type TargetType = 'use' | 'inspect' | 'talk'
export type PlainType =
  | 'schematics'
  | 'creation'
  | 'combat'
  | 'companions'
  | 'inventory'
  | 'journal'
  | 'character'
  | 'save'
  | 'load'
  | 'list-saves'
  | 'pause'
  | 'resume'
export type TargetCommand = CommandBase & { type: TargetType; targetId: string }
export type PlainCommand = CommandBase & { type: PlainType; slot?: string }
export type DeleteSaveCommand = CommandBase & { type: 'delete-save'; slot: string }
export type ChatCommand = CommandBase & { type: 'chat'; channel: ChatChannel; text: string }
export type ModerationCommand = CommandBase & { type: 'kick-player' | 'ban-player'; playerId: string }
export type TownmapCommand = CommandBase & { type: 'townmap'; townmapId?: number }
export type ExamineCommand = CommandBase & { type: 'examine'; targetId: string | null; scriptEpoch: number }
export type ItemUseCommand = CommandBase & {
  type: 'use-item'
  itemId: string
  targetId: string
  expectedRevision: number
  scriptEpoch: number
}
export type TransferCommand = CommandBase &
  (
    | { type: 'take' | 'put'; targetId: string; itemId: string; expectedRevision: number }
    | { type: 'take-all'; targetId: string; expectedRevision: number }
  )
export type GroundCommand = CommandBase &
  (
    | { type: 'drop'; itemId: string; expectedRevision: number; quantity?: number }
    | { type: 'pickup'; targetId: string; expectedRevision: number }
  )
export type CloseConversationCommand = CommandBase & {
  type: 'close-conversation'
  targetId: string
  conversationId: string
}
export type CloseMerchantCommand = CommandBase & { type: 'close-merchant'; targetId: string; sessionId: string }
export type BuyMerchantCommand = CommandBase & {
  type: 'buy-merchant'
  targetId: string
  sessionId: string
  offerId: string
  expectedRevision: number
}
export type SellMerchantCommand = Omit<BuyMerchantCommand, 'type'> & { type: 'sell-merchant' }
export type ReplyCommand = CommandBase & {
  type: 'reply'
  targetId: string
  conversationId: string
  optionId: string
  expectedRevision: number
}
export type AttributeCommand = CommandBase & { type: 'buy-attribute'; statId: AttributeId; expectedRevision: number }
export type SkillCommand = CommandBase & { type: 'buy-skill'; skillId: CharacterSkillId; expectedRevision: number }
export type DisciplineCommand = CommandBase & {
  type: 'learn-discipline'
  disciplineId: TechnicalDisciplineId
  expectedRevision: number
}
export type CreationCommand = CommandBase &
  (
    | { type: 'preview-character'; build: unknown }
    | { type: 'create-character'; build: unknown; expectedRevision: number }
  )
export type CompanionOrderCommand = CommandBase & {
  type: 'companion-order'
  targetId: string
  order: CompanionOrderName
  expectedRevision: number
}
export type EquipmentCommand = CommandBase &
  (
    | { type: 'equip'; itemId: string; slot: EquipmentSlot; expectedRevision: number }
    | { type: 'unequip'; slot: EquipmentSlot; expectedRevision: number }
    | { type: 'combat-mode'; enabled: boolean; expectedRevision: number; scriptEpoch?: number }
  )
export type MoveCommand = CommandBase & { type: 'move'; target: Position; runRequested?: boolean }
export type CombatCommand = CommandBase & { scriptEpoch?: number } & (
    | { type: 'attack'; targetId: string; expectedRevision: number }
    | { type: 'cancel-attack'; expectedRevision: number }
  )
export type TravelCommand = CommandBase & { type: 'travel'; targetId: string; expectedRevision: number }
export type CraftCommand = CommandBase & {
  type: 'craft'
  schematicId: number
  expectedRevision: number
  scriptEpoch: number
}
export type Command =
  | DeleteSaveCommand
  | ChatCommand
  | ModerationCommand
  | CraftCommand
  | DisciplineCommand
  | ItemUseCommand
  | ExamineCommand
  | TownmapCommand
  | CreationCommand
  | TravelCommand
  | TargetCommand
  | PlainCommand
  | TransferCommand
  | GroundCommand
  | ReplyCommand
  | CloseConversationCommand
  | CloseMerchantCommand
  | BuyMerchantCommand
  | SellMerchantCommand
  | AttributeCommand
  | SkillCommand
  | CompanionOrderCommand
  | EquipmentCommand
  | MoveCommand
  | CombatCommand
export interface CommandSocket {
  id?: string
  data: {
    joined?: boolean
    role?: string
    playerId?: string
    actorId?: string
    requestedPlayerId?: string
    resumeToken?: string
    displayName?: string
  }
}
export interface LastCommand {
  id?: number
  type?: string
  targetId?: string
  status: string
  code?: string
  message?: string
  result?: { kind?: string; targetId?: string; open?: boolean; savedAt?: string; defaultAction?: 'skip' | 'run' }
}
export interface PendingItemUse {
  readonly itemId: string
  readonly targetId: string
  readonly map: AuthorityMap
  readonly epoch: number
  readonly item: AuthorityEntity
  readonly target: AuthorityEntity
  readonly itemLease: { isCurrent(): boolean }
  readonly targetLease: { isCurrent(): boolean }
}
export type PendingUseKind =
  'corpse' | 'container' | 'ground' | 'conversation' | 'original-conversation' | 'door' | 'script'
export interface NativePendingUseContext {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly mapEpoch: number
  readonly scriptEpoch: number
  readonly targetLease: { isCurrent(): boolean }
}
export interface PendingAttack {
  readonly targetId: string
  readonly target: AuthorityEntity
  readonly map: AuthorityMap
  readonly player: ActorEntity
  readonly combat: AuthorityCombat
  readonly scripts: AuthorityScripts
  readonly world: HeadlessWorld
  readonly manager: Manager
  readonly playerLease: { isCurrent(): boolean }
  readonly mapEpoch: number
  readonly scriptEpoch: number
  readonly combatEpoch: number
  readonly targetLease: { isCurrent(): boolean }
  targetPosition: Position
  steps: number
  replans: number
}
export interface Movement {
  native?: true
  readonly runRequested?: boolean
  commandId: number
  path: Position[]
  index: number
  elapsedMs: number
  durationMs: number
  startedAt: number
  pendingUse?: PendingUse
  pendingUseKind?: PendingUseKind
  readonly nativePendingUse?: NativePendingUseContext
  pendingTravelId?: string
  pendingItemUse?: PendingItemUse
  pendingAttack?: PendingAttack
  tbRound?: number
  tbApPerStep?: number
  tbFatiguePerStep?: number
}
export interface PublicLightFrameContext {
  readonly owner: AuthorityObjectLights | null
  readonly ambientOwner: AuthorityObjectLights | null
  readonly lighting: OriginalMapLightingContent | null
  readonly mapId: string
  readonly scriptEpoch: number
  readonly mapEpoch: number
  readonly revision: number
  readonly lightRevision: number | null
}
export interface CheckpointStatus {
  supported: boolean
  busy: boolean
  lastAction?: string
  savedAt?: string
  error?: { code: string; message: string }
}
export interface OriginalNpcMotionWorldCheckpoint {
  readonly version: 1
  readonly actor: Readonly<{ id: string; mapId: string; location: readonly [number, number] }>
  readonly motion: OriginalNpcMotionIdleCheckpoint | OriginalNpcMotionQueuedCheckpoint
}
export interface CheckpointCandidate {
  ammunition?: PreparedAuthorityAmmoRestore
  npcMotionPlacements?: readonly Readonly<{
    actor: AuthorityEntity
    map: AuthorityMap
    location: Position
    offset: Position
  }>[]
  npcMotionPlacement?: Readonly<{ actor: AuthorityEntity; map: AuthorityMap; location: Position; offset: Position }>
  objectReferences: PreparedAuthoritySpatialMoves
  resources: PreparedAuthorityResources
  itemDecay?: PreparedScriptParticipant
  sourceObjectLocks?: PreparedScriptParticipant
  sourceSpellRestore?: ReturnType<AuthorityOriginalSpellWorld['prepareRestore']>
  originalActorMetadata?: PreparedOriginalActorMetadata
}
export interface CheckpointCandidate {
  originalSchematics?: PreparedScriptParticipant
  writtenStarts?: PreparedOriginalWrittenStarts
  expertiseEffects?: PreparedOriginalExpertiseEffects
}
export interface CheckpointCandidate {
  blood?: PreparedBloodBirthRestore
  bloodResources?: PreparedBloodBirthRestoreResources
  nativePlacement?: PreparedPartyPlacement
  projectiles?: PreparedProjectileBirthRestore
  projectileResources?: PreparedProjectileBirthRestoreResources
  multiplayerGuests?: readonly {
    readonly playerId: string
    readonly actorId: string
    readonly displayName: string
    readonly mapId: string
    readonly location: readonly [number, number]
    readonly resumeToken: string
  }[]
  actorStatesCheckpoint?: ActorSessionStoreCheckpoint
  betaGameplayCheckpoint?: GameplayCheckpoint
}
export interface NativeCombatCheckpoint {
  readonly image: OriginalNativeCombatCheckpoint
  readonly budget: OriginalNpcPlanningBudgetImage
}
export interface NativeCombatRuntime {
  readonly world: AuthorityOriginalSpellWorld
  readonly actor: AuthorityEntity
  readonly inputs: AuthorityOriginalSourceAttackInputs
  readonly native: AuthorityOriginalAttackNative
  readonly motion: OriginalSourceAttackMotionContent
  readonly home: Readonly<Position>
}
export interface CheckpointCandidate {
  npcHealing?: PreparedAuthoritySpatialMoves
  originalNpcAgenda?: PreparedAuthorityOriginalNpcAgendaRestore
  townmaps?: PreparedScriptParticipant
  critterTerrain: PreparedScriptParticipant
  sectorScripts?: PreparedScriptParticipant
  tileScripts?: PreparedScriptParticipant
  groundOrder?: ReturnType<OwnedGroundOrder['prepareRestore']>
  campaign?: PreparedScriptParticipant
  calendar?: PreparedOriginalCalendar
  registration?: ReturnType<Manager['prepareStagedEntities']>
  npcBirths?: PreparedNpcBirthWorld
  npcResources?: PreparedNpcBirthResources
  containerBirths?: PreparedContainerBirthRestore
  containerResources?: PreparedContainerBirthRestoreResources
  itemBirths?: PreparedItemBirthRestore
  itemResources?: PreparedItemBirthRestoreResources
  sectors: AuthoritySectorPlacement
  social: readonly PreparedScriptParticipant[]
  conversations?: PreparedScriptParticipant
  map: AuthorityMap
  worldAi: PreparedWorldAiRestore
  location: Location
  doors: Map<string, boolean>
  ownership: Transaction
  gold?: ReturnType<AuthorityGold['prepareRestore']>
  quests: Transaction
  progression: Transaction
  equipment: Transaction
  combat: ReturnType<AuthorityCombat['prepareRestore']>
  scripts: PreparedAuthorityRestore
}
export interface PartyAiDraft {
  party: PartySnapshot
  orders: readonly OriginalFollowerOrder[]
  relocations: readonly ManagedNpcPlacement[]
  rotations: readonly PreparedOriginalFollowerRotation[]
  interruptions: readonly OriginalFollowerDialogueInterruption[]
  interruptedIds: ReadonlySet<string>
  socialPrepared: boolean
  prepared?: PreparedWorldAiRestore
}
export type CheckpointErrorCode = keyof typeof CHECKPOINT_ERRORS

export function checkpointError(code: CheckpointErrorCode, cause?: unknown) {
  return Object.assign(new Error(CHECKPOINT_ERRORS[code], cause === undefined ? undefined : { cause }), { code })
}
export function readNativeCombatCheckpoint(input: unknown): NativeCombatCheckpoint {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== 2
  )
    throw checkpointError('CHECKPOINT_INVALID')
  const image = Object.getOwnPropertyDescriptor(input, 'image'),
    budget = Object.getOwnPropertyDescriptor(input, 'budget')
  if (!image || !budget || !Object.hasOwn(image, 'value') || !Object.hasOwn(budget, 'value'))
    throw checkpointError('CHECKPOINT_INVALID')
  return Object.freeze({
    image: readOriginalNativeCombatCheckpoint(image.value),
    budget: captureOriginalNpcPlanningBudget(restoreOriginalNpcPlanningBudget(budget.value, 0), 0),
  })
}
/** JSON only. Placement is validated independently against the genuine current
 * actor and restored world; neither this image nor its inner motion grants one. */
export function readDeclaredNpcMovementActors(input: unknown, mapId: string): readonly string[] {
  const data = (v: unknown, names: readonly string[]): Record<string, unknown> => {
    if (
      !v ||
      typeof v !== 'object' ||
      types.isProxy(v) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(v)) ||
      Reflect.ownKeys(v).length !== names.length
    )
      throw new Error('Generic NPC movement requires exact declaration DATA')
    const out: Record<string, unknown> = { __proto__: null } as any
    for (const key of names) {
      const d = Object.getOwnPropertyDescriptor(v, key)
      if (!d || !Object.hasOwn(d, 'value')) throw new Error('Generic NPC declaration accessors are unsupported')
      out[key] = d.value
    }
    return out
  }
  const rule = data(input, ['format', 'version', 'profile', 'actors']),
    rows = rule.actors
  if (
    rule.format !== 'openarcanum-original-npc-motion' ||
    rule.version !== 1 ||
    rule.profile !== 'source-critter-walk-run-content-v1' ||
    !Array.isArray(rows) ||
    types.isProxy(rows) ||
    Object.getPrototypeOf(rows) !== Array.prototype ||
    rows.length < 1 ||
    rows.length > 128 ||
    Reflect.ownKeys(rows).length !== rows.length + 1
  )
    throw new Error('Generic NPC movement requires the complete bounded generic declaration')
  const ids: string[] = []
  for (let i = 0; i < rows.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rows, String(i))
    if (!d || !Object.hasOwn(d, 'value')) throw new Error('Generic NPC declaration must be dense DATA')
    const row = data(d.value, ['actorId', 'sourceSha256', 'prototypeSha256', 'missingArt', 'clips']),
      id = row.actorId
    if (
      typeof id !== 'string' ||
      id.length > 1024 ||
      id.includes('\\') ||
      id.split('/').some(v => !v || v === '.' || v === '..') ||
      !id.startsWith(mapId + '/Sector/') ||
      !/\/Npc\/[^/]+\.json$/.test(id) ||
      /[\x00-\x1f\x7f]/.test(id) ||
      ids.includes(id)
    )
      throw new Error('Generic NPC declaration requires unique current-map Source NPC paths')
    ids.push(id)
  }
  return Object.freeze(ids.sort())
}
export function readNpcMotionWorldCheckpoint(input: unknown, queued = false): OriginalNpcMotionWorldCheckpoint {
  const data = (value: unknown, keys: readonly string[]): Record<string, unknown> => {
    if (
      !value ||
      typeof value !== 'object' ||
      types.isProxy(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
      Reflect.ownKeys(value).length !== keys.length
    )
      throw checkpointError('CHECKPOINT_INVALID')
    const copy: Record<string, unknown> = {}
    for (const key of keys) {
      const field = Object.getOwnPropertyDescriptor(value, key)
      if (!field || !Object.hasOwn(field, 'value')) throw checkpointError('CHECKPOINT_INVALID')
      copy[key] = field.value
    }
    return copy
  }
  const image = data(input, ['version', 'actor', 'motion']),
    actor = data(image.actor, ['id', 'mapId', 'location']),
    motion = queued
      ? readOriginalNpcMotionQueuedCheckpoint(image.motion)
      : readOriginalNpcMotionIdleCheckpoint(image.motion),
    point = actor.location
  if (
    image.version !== 1 ||
    actor.id !== NPC_MOTION_SOURCE ||
    actor.id !== motion.sourcePath ||
    actor.mapId !== motion.mapId ||
    !Array.isArray(point) ||
    types.isProxy(point) ||
    Object.getPrototypeOf(point) !== Array.prototype ||
    Reflect.ownKeys(point).length !== 3 ||
    Object.getOwnPropertyDescriptor(point, 'length')?.value !== 2
  )
    throw checkpointError('CHECKPOINT_INVALID')
  const x = Object.getOwnPropertyDescriptor(point, '0'),
    y = Object.getOwnPropertyDescriptor(point, '1')
  if (
    !x ||
    !y ||
    !Object.hasOwn(x, 'value') ||
    !Object.hasOwn(y, 'value') ||
    !validPosition([x.value, y.value]) ||
    x.value !== motion.location[0] ||
    y.value !== motion.location[1]
  )
    throw checkpointError('CHECKPOINT_INVALID')
  return Object.freeze({
    version: 1,
    actor: Object.freeze({
      id: actor.id,
      mapId: motion.mapId,
      location: Object.freeze([x.value, y.value]) as readonly [number, number],
    }),
    motion,
  })
}

export function tokenMatches(actual: unknown, expected: string) {
  if (typeof actual !== 'string') return false
  const left = Buffer.from(actual)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function validateMapId(mapId: unknown): string {
  if (
    typeof mapId !== 'string' ||
    !mapId.trim() ||
    mapId.length > 128 ||
    /[\\/\x00-\x1f]/.test(mapId) ||
    mapId === '.' ||
    mapId === '..'
  ) {
    throw new Error('mapId must be a converted map directory name')
  }
  return mapId
}

export function openGeometryArchive(loader: AuthorityAssetLoader, filename: string): Promise<GeometryArchive> {
  return new Promise((resolve, reject) => {
    const zipId = loader.archives.length
    const archive = new StreamZip({
      file: filename,
      storeEntries: false,
      skipEntryNameValidation: true,
    }) as GeometryArchive
    // Retain the handle before indexing, so failed or interrupted startup can
    // close it as reliably as a successfully loaded map.
    loader.archives.push(archive)
    archive.on('entry', entry => {
      if (entry.isDirectory) return
      const parts = entry.name.split('/')
      let parent = loader.archiveEntries
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index]
        if (index === parts.length - 1) {
          ;(entry as ArchiveEntry).zipId = zipId
          parent.set(part, entry as ArchiveEntry)
        } else {
          if (!parent.has(part)) parent.set(part, new Map())
          parent = parent.get(part) as ArchiveTree
        }
      }
    })
    archive.once('error', reject)
    archive.once('ready', () => resolve(archive))
  })
}

export async function loadOptionalRules(
  loader: AuthorityAssetLoader,
  dataPath: string,
  filename: string,
  maxBytes: number,
) {
  const [directory, name] = filename.split('/')
  let present =
    (loader.archiveEntries.get(directory) as ArchiveTree | undefined)?.has(name) === true ||
    loader.oamodArchives.some(oamod => oamod.has(filename))
  try {
    await fs.access(path.join(dataPath, filename))
    present = true
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') throw error
  }
  if (!present) return null
  const bytes = await loader.loadFile(filename)
  if (bytes && bytes.length > maxBytes) throw new Error('Authored rules are too large')
  const rules = await loader.loadJsonFile(filename)
  if (!rules) throw new Error('Authored rules could not be read')
  return rules
}

export function readFromOamodIfSafe(
  loader: AuthorityAssetLoader,
  filename: string,
  maximumBytes: number,
): Buffer | null {
  if (
    typeof filename !== 'string' ||
    !filename ||
    path.isAbsolute(filename) ||
    filename.includes('\\') ||
    filename.split('/').some(p => !p || p === '.' || p === '..')
  ) {
    return null
  }
  for (let i = loader.oamodArchives.length - 1; i >= 0; i--) {
    const oamod = loader.oamodArchives[i]!
    const rec = oamod.getRecord(filename)
    if (!rec) continue
    if (rec.unpackedBytes > maximumBytes) throw new Error('Archive supplier exceeds its file bound')
    return oamod.readRecordBytesSync(rec.index)
  }
  return null
}

/** Explicit loose selected-detail suppliers (with .oamod fallback when no loose path or symlink exists). */
export async function readSelectedSupplier(
  dataPath: string,
  filename: string,
  maximumBytes = 64 * 1024 * 1024,
  loader?: AuthorityAssetLoader,
): Promise<Uint8Array> {
  if (loader) {
    try {
      await fs.lstat(path.join(dataPath, filename))
    } catch (err) {
      if (errorCode(err) === 'ENOENT') {
        const archived = readFromOamodIfSafe(loader, filename, maximumBytes)
        if (archived) return archived
      }
    }
  }
  const resolved = await fs.realpath(path.join(dataPath, filename)),
    relative = path.relative(dataPath, resolved)
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative))
    throw new Error('Selected detail source escaped the module')
  const handle = await fs.open(resolved, 'r')
  try {
    const before = await handle.stat()
    if (!before.isFile() || !Number.isSafeInteger(before.size) || before.size < 0 || before.size > maximumBytes)
      throw new Error('Selected detail source exceeds its file bound')
    const bytes = Buffer.alloc(before.size)
    let offset = 0
    while (offset < bytes.length) {
      const read = await handle.read(bytes, offset, bytes.length - offset, offset)
      if (!read.bytesRead) throw new Error('Selected detail source changed while reading')
      offset += read.bytesRead
    }
    for (const after of [await handle.stat(), await fs.stat(resolved)])
      if (
        after.dev !== before.dev ||
        after.ino !== before.ino ||
        after.size !== before.size ||
        after.mtimeMs !== before.mtimeMs ||
        after.ctimeMs !== before.ctimeMs
      )
        throw new Error('Selected detail source changed while reading')
    return bytes
  } finally {
    await handle.close()
  }
}

// Scalar diagnostics use DATA only; they never enter Source/read providers.
export const npcRouteDiagApply = Reflect.apply,
  npcRouteDiagOwn = Object.getOwnPropertyDescriptor,
  npcRouteDiagHas = Object.hasOwn,
  npcRouteDiagProxy = types.isProxy,
  npcRouteDiagFreeze = Object.freeze,
  npcRouteDiagPush = Array.prototype.push,
  npcRouteDiagSafe = Number.isSafeInteger
export function npcRouteDiagData(value: unknown, key: PropertyKey): any {
  if (!value || typeof value !== 'object' || npcRouteDiagProxy(value))
    throw new Error('NPC Route diagnostics require own DATA')
  const d = npcRouteDiagOwn(value, key)
  if (!d || !npcRouteDiagHas(d, 'value')) throw new Error('NPC Route diagnostics refuse accessors')
  return d.value
}
/**
 * A single-actor local authority checkpoint. Geometry and pathfinding belong to
 * the host; clients submit only an integer destination and render snapshots.
 * This is not the legacy multiplayer experiment or a public hosting service.
 */
export interface AuthorityServerNpcPlanningServices {
  readonly profile: 'authority-server-npc-planning-services-v1'
  readonly version: 1
}
/** Trusted materializer owner joins only. These WeakRefs never enter the pure
 * numeric host; null means actual native AI Map absence for that exact map. */
export interface AuthorityServerNpcPlanningServiceOwners {
  readonly pcMotion: WeakRef<AuthorityOriginalPcMotion>
  readonly npcMotion: WeakRef<AuthorityOriginalNpcMotion>
  readonly currentAid: WeakRef<AuthorityOriginalCurrentAid>
  readonly ais: readonly Readonly<{ mapId: string; owner: WeakRef<AuthorityAi> | null }>[]
}
export interface AuthorityNpcRouteRevisionDiagnostics {
  readonly mapId: string
  readonly mapEpoch: number
  readonly actors: readonly Readonly<{ id: string } & OriginalNpcRouteRevisionCounters>[]
  readonly aggregate: OriginalNpcRouteRevisionCounters
}
export interface NpcPlanningFactoryBinding {
  readonly route: AuthorityOriginalNpcRouteWorld
  readonly options: AuthorityOriginalNpcRunQueueOptions
  readonly ais: Map<string, AuthorityAi>
  readonly aiRows: readonly (readonly [string, AuthorityAi])[]
}
export interface NpcMovementAsset {
  readonly actor: AuthorityEntity
  readonly motion: AuthorityOriginalNpcMotion
  readonly inputs: AuthorityOriginalNpcMotionInputs
  readonly content: OriginalNpcMotionContent
  readonly reader: OriginalNpcMotionContentReader
}
export interface NpcMovementFactory extends NpcMovementAsset {
  readonly planner: AuthorityOriginalNpcPlannerInputs
  readonly route: AuthorityOriginalNpcRouteWorld
  readonly options: AuthorityOriginalNpcRunQueueOptions
  readonly factory: NpcPlanningFactoryBinding
}
export interface NpcMovementRuntime extends NpcMovementFactory {
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly pump: AuthorityOriginalNpcAnimationPump
  readonly owners: AuthorityOriginalNpcScriptMovementOwners
}
export type NpcPickupStage =
  | 'counter-zero'
  | 'entered'
  | 'get4'
  | 'refused'
  | 'checked'
  | 'before-link'
  | 'linked'
  | 'wield'
  | 'completed'
  | 'insert21'
  | 'done'
export interface NpcPickupEffectRecord {
  readonly queue: WeakRef<AuthorityOriginalNpcRunQueue>
  readonly equipment: WeakRef<AuthorityOriginalNpcEquipment>
  readonly actor: WeakRef<AuthorityEntity>
  readonly item: WeakRef<AuthorityEntity>
  readonly actorId: string
  readonly itemId: string
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  stage: NpcPickupStage
  nativeReturn: 0 | 1 | null
  location: number | null
  code: number | null
  planNonce: object | null
}
export interface NpcPickupEffectExecution {
  readonly record: NpcPickupEffectRecord
  readonly queue: AuthorityOriginalNpcRunQueue
  readonly equipment: AuthorityOriginalNpcEquipment
  readonly permit: AuthorityOriginalNpcPickupEffect
  readonly draft: ScriptTransactionDraft
  readonly raw: AuthorityRawPlanningData
}
export const npcPickupTransfer = AuthorityWholeItemTransfer.prototype.transfer,
  npcPickupItemView = InventoryOwnership.prototype.itemView,
  npcPickupPlan = InventoryOwnership.prototype.itemSpatialPlan,
  npcPickupHandle = AuthorityRuntimeReferences.prototype.handleFor,
  npcPickupRegistration = Manager.prototype.assertStagedRegistration,
  npcPickupIsNative = InventoryOwnership.prototype.isNativeItem,
  npcPickupInventoryOwner = InventoryOwnership.prototype.inventoryOwnerRecord,
  npcPickupStagePickup = InventoryOwnership.prototype.stageItemPickup,
  npcPickupStageInsertion = InventoryOwnership.prototype.stageItemInsertion,
  npcPickupWield = OriginalConversationState.prototype.stageNpcCheckWield,
  npcPickupDecayCancel = AuthorityOriginalItemDecay.prototype.cancel
export const npcPickupTransferMethods = ['source', 'objectId', 'decision', 'insertNative', 'transfer'] as const
export const npcPickupTransferImplementation = new Map(
  npcPickupTransferMethods.map(key => [
    key,
    (AuthorityWholeItemTransfer.prototype as unknown as Record<string, unknown>)[key],
  ]),
)
export type PreparedNpcMovementWorld = NonNullable<
  ReturnType<AuthorityOriginalSpellWorld['prepareNpcMovementFinalizedWorld']>
>
export type NpcCapturedReview = <T>(body: () => T) => T
export const NpcCapturedWeakRef = WeakRef,
  npcCapturedDeref = WeakRef.prototype.deref,
  npcCapturedApply = Reflect.apply
/** This factory cannot capture Server preparation, candidate or roster graphs. */
export function npcCapturedReviewScope(
  world: WeakRef<AuthorityOriginalSpellWorld>,
  draft: WeakRef<ScriptTransactionDraft>,
  references: WeakRef<PreparedRuntimeReferences>,
  hasJoin: boolean,
): NpcCapturedReview {
  return body => {
    if (!hasJoin) return body()
    const currentWorld = npcCapturedApply(npcCapturedDeref, world, []) as AuthorityOriginalSpellWorld | undefined,
      currentDraft = npcCapturedApply(npcCapturedDeref, draft, []) as ScriptTransactionDraft | undefined,
      currentReferences = npcCapturedApply(npcCapturedDeref, references, []) as PreparedRuntimeReferences | undefined
    if (!currentWorld || !currentDraft || !currentReferences) throw new Error('NPC captured mixed world expired')
    return withAuthorityOriginalNpcRunCapturedUniverse(currentWorld, currentDraft, currentReferences, body)
  }
}
/** A derived participant uses a fresh genuine World scope for each operation.
 * Terminal releases retain no child graph and never revive a retired join. */
export function npcCapturedDerivedParticipant(
  review: NpcCapturedReview,
  input: PreparedAuthoritySpatialMoves,
): PreparedAuthoritySpatialMoves {
  let child: PreparedAuthoritySpatialMoves | undefined = input,
    reviewer: NpcCapturedReview | undefined = review,
    published = false
  const call = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
    if (!child) {
      if (operation === 'discard') return
      throw new Error('NPC captured derived participant is terminal')
    }
    const current = child
    if (operation === 'discard') {
      try {
        if (published) current.discard()
        else {
          if (!reviewer) throw new Error('NPC captured derived review is terminal')
          reviewer(() => current.discard())
        }
      } finally {
        child = undefined
        reviewer = undefined
      }
      return
    }
    if (!reviewer) throw new Error('NPC captured derived review is terminal')
    reviewer(() => current[operation]())
    if (operation === 'publish') published = true
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => call('discard'),
  })
}
/** Per-operation review does not retain an invocation's supplier callback.
 * Independent native terminal disposal runs after the operation frame closes. */
export function npcRegisteredDerivedParticipant(
  review: NpcCapturedReview,
  input: PreparedAuthoritySpatialMoves,
): PreparedAuthoritySpatialMoves {
  let child: PreparedAuthoritySpatialMoves | undefined = input
  const call = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
    const current = child
    if (!current) {
      if (operation === 'discard') return
      throw new Error('Registered NPC participant is terminal')
    }
    if (operation === 'discard') {
      review(() => current.discard())
      child = undefined
      return
    }
    review(() => current[operation]())
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => call('discard'),
  })
}
export function npcRegisteredReferenceParticipant(
  prepared: PreparedRuntimeReferences,
  review: NpcCapturedReview,
): PreparedAuthoritySpatialMoves {
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => review(() => prepared.preflightApply()),
    apply: () => review(() => prepared.apply()),
    preflightRollback: () => review(() => prepared.preflightRollback()),
    rollback: () => review(() => prepared.rollback()),
    publish: () => review(() => prepared.publish()),
    discard: () => {},
  })
}
export function npcRegisteredReviewScope(
  world: WeakRef<AuthorityOriginalSpellWorld>,
  owner: WeakRef<AuthorityRuntimeReferences>,
  prepared: WeakRef<PreparedRuntimeReferences>,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
): NpcCapturedReview {
  return body => {
    const source = npcCapturedApply(npcCapturedDeref, world, []) as AuthorityOriginalSpellWorld | undefined,
      references = npcCapturedApply(npcCapturedDeref, owner, []) as AuthorityRuntimeReferences | undefined,
      candidate = npcCapturedApply(npcCapturedDeref, prepared, []) as PreparedRuntimeReferences | undefined
    if (!source || !references || !candidate) throw new Error('Registered NPC review owners expired')
    return withAuthorityOriginalSourceRegistrationSuppliers(source, prefix, (_operation, review) =>
      withAuthorityRuntimeReferenceRegistrationUniverse(references, candidate, review, body),
    )
  }
}
export function npcRegisteredFinalizedWorld(
  world: WeakRef<AuthorityOriginalSpellWorld>,
  prefix: AuthorityOriginalSourceRegistrationPrefix,
  prepared: PreparedRuntimeReferences,
  input: PreparedAuthoritySpatialMoves,
): PreparedAuthoritySpatialMoves {
  let child: PreparedAuthoritySpatialMoves | undefined = input,
    reference: PreparedRuntimeReferences | undefined = prepared
  const call = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
    if (!child) {
      if (operation === 'discard') return
      throw new Error('Registered NPC world is terminal')
    }
    child[operation]()
    if (operation === 'publish' || operation === 'discard') {
      const source = npcCapturedApply(npcCapturedDeref, world, []) as AuthorityOriginalSpellWorld | undefined
      if (!source || !reference) throw new Error('Registered NPC terminal owners expired')
      reference.discard()
      disposeAuthorityOriginalSourceRegistrationPrefix(source, prefix)
      child = undefined
      reference = undefined
    }
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => call('preflightApply'),
    apply: () => call('apply'),
    preflightRollback: () => call('preflightRollback'),
    rollback: () => call('rollback'),
    publish: () => call('publish'),
    discard: () => call('discard'),
  })
}
/** Generator source metadata is native DATA; actual Map/projection providers
 * receive separate fresh closes from the current source operation. */
export function npcGeneratorSourceData(value: unknown, key: PropertyKey): any {
  const slot = npcGeneratorSourceOwn(value, key)
  if (!slot) {
    if (key === 'entities' && value !== null && typeof value === 'object' && !sourceRegistryIsProxy(value)) {
      const registry = sourceOwnedRegistryProperty(value, key)
      if (registry) return registry
    }
    throw Object.assign(new Error('Original generator source requires native own DATA: ' + String(key)), {
      code: 'UNSUPPORTED_ORIGINAL_NPC_COPY',
    })
  }
  return slot.value
}
export const npcGeneratorClone = structuredClone,
  npcGeneratorOwnerProjection = InventoryOwnership.prototype.nativeOwnerSourceProjection,
  npcGeneratorItemProjection = InventoryOwnership.prototype.nativeItemSourceProjection
/** Mutable Source fields come from the actual metadata and ownership owners.
 * Complete component matching still runs at each existing source boundary. */
export function currentGeneratorSourceDocument(
  server: AuthorityServer,
  entity: AuthorityEntity,
  original: Parameters<typeof matchesOriginalGeneratorDocument>[1],
): Parameters<typeof matchesOriginalGeneratorDocument>[1] {
  const ammo = npcGeneratorSourceData(server, 'ammunition') as AuthorityAmmo | null
  if (!ammo) return original
  const ownership = npcGeneratorSourceData(server, 'ownership') as InventoryOwnership
  readAuthorityAmmoOwnerIdentity(ammo, ownership)
  const caches = readAuthorityAmmoActorProjection(ammo, entity),
    quantity = entity.ammo ? readAuthorityAmmoItemProjection(ammo, entity as ItemEntity) : null
  if (!caches && !quantity) return original
  const raw = npcGeneratorClone(original)
  if (caches) {
    const inventory = npcGeneratorOwnerProjection.call(ownership, entity)
    if (!inventory || !raw.Critter) throw new Error('Generator Source lost its actual inventory projection')
    const critter = raw.Critter as Record<string, unknown>
    critter.inventory = inventory.inventory.map(row => ({ ...row }))
    critter.inventoryIndex = inventory.inventoryIndex
    for (const cache of caches) {
      if (cache.available) critter[cache.slot] = cache.value
      else delete critter[cache.slot]
    }
  }
  if (quantity) {
    if (!raw.Ammo || !raw.Item || !raw.Base || (raw.Ammo as { type: number }).type !== quantity.type)
      throw new Error('Generator Ammo immutable subtype changed')
    const lifecycle = npcGeneratorItemProjection.call(ownership, entity as ItemEntity)
    if (!lifecycle) throw new Error('Generator Ammo lacks its defining lifecycle projection')
    ;(raw.Ammo as { quantity: number }).quantity = quantity.quantity
    const item = raw.Item as Record<string, unknown>,
      base = raw.Base as Record<string, unknown>
    item.parent = lifecycle.parent
    item.invLocation = lifecycle.inventoryLocation
    base.location = [...lifecycle.location]
    base.offset = [...lifecycle.offset]
    base.flags = [...lifecycle.flags]
  }
  return raw
}
export function npcReviewGeneratorSource(
  server: AuthorityServer,
  members: readonly AuthorityEntity[],
  content: unknown,
  review: import('../OriginalNpcCopyEcs').OriginalNpcCopySupplierReview,
): boolean {
  const count = npcGeneratorSourceData(members, 'length')
  if (count !== 8)
    throw Object.assign(new Error('Original generator source requires its exact eight members'), {
      code: 'UNSUPPORTED_ORIGINAL_NPC_COPY',
    })
  for (let index = 0; index < count; index++) {
    const entity = npcGeneratorSourceData(members, '' + index) as AuthorityEntity,
      world = npcGeneratorSourceData(server, 'world'),
      manager = npcGeneratorSourceData(world, 'entityManager'),
      registry = npcGeneratorSourceData(manager, 'entities'),
      id = npcGeneratorSourceData(entity, 'id')
    if (callAuthorityReferenceSupplier<unknown>(review, registry, 'get', [id]) !== entity) return false
    const source = npcGeneratorSourceData(content, 'copySource'),
      member = index
        ? npcGeneratorSourceData(npcGeneratorSourceData(source, 'children'), '' + (index - 1))
        : npcGeneratorSourceData(source, 'npc'),
      original = npcGeneratorSourceData(member, 'raw') as Parameters<typeof matchesOriginalGeneratorDocument>[1],
      raw = currentGeneratorSourceDocument(server, entity, original)
    if (!matchesOriginalGeneratorDocument(entity, raw, review)) return false
  }
  return true
}
/** Distinct actual Source Attack role. Copied headers are not capsules. */
export interface AuthorityServerAttackPlanningServices {
  readonly profile: 'authority-server-native-attack-planning-v1'
  readonly version: 1
}
export interface AuthorityServerAttackPlanningOwners {
  /** Modern authoritative server has no playback device. Native41B930 takes its disabled branch; clients own future presentation. */
  readonly soundPresentation: 'server-muted-v1'
  readonly ammunition: WeakRef<AuthorityAmmo>
  readonly projectiles?: WeakRef<AuthorityProjectileBirths>
  /** Original normal-game43A330 initializes loaded-query exclusions to Destroyed|Off. */
  readonly queryExclusionMask: 3
  readonly pcMotion: WeakRef<AuthorityOriginalPcMotion>
  readonly pcInputs: WeakRef<AuthorityOriginalPcMotionInputs>
  readonly currentAid: WeakRef<AuthorityOriginalCurrentAid>
  readonly editor: WeakRef<AuthorityEditorSpellAdmissionWorld>
  readonly social: WeakRef<OriginalConversationState>
  readonly portalActions: WeakRef<OriginalPortalActions> | null
  readonly sources: OriginalGroundSources
  readonly terrain: ReturnType<typeof captureOriginalRouteTerrainCatalog>
  readonly ais: readonly Readonly<{ mapId: string; owner: WeakRef<AuthorityAi> | null }>[]
}
export interface AttackPlanningFactory {
  readonly dialogueQueries: AuthorityStaticReferenceQueries | null
  readonly portalActions: OriginalPortalActions | null
  readonly ammunition: AuthorityAmmo
  readonly projectiles: AuthorityProjectileBirths | null
  readonly soundPresentation: 'server-muted-v1'
  readonly queryExclusionMask: 3
  readonly attack: AuthorityOriginalSourceAttackFactoryOwners
  readonly ownership: InventoryOwnership
  readonly social: OriginalConversationState
  readonly sources: OriginalGroundSources
  readonly terrain: ReturnType<typeof captureOriginalRouteTerrainCatalog>
  readonly terrains: OriginalItemBirthTerrains
  readonly tileScripts: AuthorityTileScripts | null
  readonly options: ResolvedOptions
  readonly contentIdentity: string
  readonly jumpPoints: OriginalJumpPointContent | null
  readonly scenerySuppliers: readonly unknown[]
  readonly catalog: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']
}
export interface AttackPlanningServices {
  readonly factory: WeakRef<AttackPlanningFactory>
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly raw: AuthorityRawPlanningData
  readonly value: AuthorityServerAttackPlanningOwners
  sceneryRequired: boolean
  readonly crossings: {
    readonly actor: AuthorityEntity
    readonly mapId: string
    readonly location: Position
    readonly flags: number
    readonly terrainIdentity: string | null
    readonly claim: object
    readonly tile: import('../AuthorityTileScripts').AuthorityNativeTileUse
  }[]
}
export interface AuthorityServerPcPlanningServices {
  readonly profile: 'authority-server-pc-planning-services-v1'
  readonly version: 1
}
export interface AuthorityServerPcPlanningOwners {
  readonly portalActions: WeakRef<OriginalPortalActions> | null
  readonly soundPresentation: 'server-muted-v1'
  readonly queryExclusionMask: 3
  readonly ground: AuthoritySourceGroundOrder
  readonly doors: DoorInteractions
  readonly sources: OriginalGroundSources
  readonly terrain: ReturnType<typeof captureOriginalRouteTerrainCatalog>
  readonly pcMotion: WeakRef<AuthorityOriginalPcMotion>
  readonly currentAid: WeakRef<AuthorityOriginalCurrentAid>
  readonly editor: WeakRef<AuthorityEditorSpellAdmissionWorld>
  readonly ais: readonly Readonly<{ mapId: string; owner: WeakRef<AuthorityAi> | null }>[]
  readonly restrictionMode: 0
}
/** A PC location path has its own installed factory. An optional attack
 * factory remains a separate role; a location request never fabricates one. */
export interface PcLocationPlanningFactory
  extends Pick<
    AttackPlanningFactory,
    | 'portalActions'
    | 'soundPresentation'
    | 'queryExclusionMask'
    | 'ownership'
    | 'social'
    | 'sources'
    | 'terrain'
    | 'terrains'
    | 'tileScripts'
    | 'options'
    | 'contentIdentity'
    | 'jumpPoints'
    | 'scenerySuppliers'
    | 'catalog'
  > {
  readonly attack: Pick<
    AuthorityOriginalSourceAttackFactoryOwners,
    | 'world'
    | 'manager'
    | 'maps'
    | 'map'
    | 'player'
    | 'scripts'
    | 'resources'
    | 'references'
    | 'ground'
    | 'doors'
    | 'casting'
    | 'pool'
  >
}
export interface PcPlanningServices {
  readonly world: WeakRef<AuthorityOriginalSpellWorld>
  readonly player: WeakRef<AuthorityEntity>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly engine: WeakRef<ScriptEngine>
  readonly proof: ScriptNativePlanningState
  readonly raw: AuthorityRawPlanningData
  readonly factory: WeakRef<PcLocationPlanningFactory>
  readonly value: AuthorityServerPcPlanningOwners
  sceneryRequired: boolean
  readonly crossings: {
    readonly actor: AuthorityEntity
    readonly mapId: string
    readonly location: Position
    readonly flags: number
    readonly terrainIdentity: string | null
    readonly claim: import('../AuthorityOriginalPcMotion').AuthorityOriginalPcActionCrossingClaim
    readonly tile: import('../AuthorityTileScripts').AuthorityPcNativeTileUse
  }[]
  readonly off: readonly (readonly [string, boolean])[]
  readonly centers: {
    readonly mapId: string
    readonly location: Position
    readonly rows: ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
    readonly handles: readonly Readonly<{ low: number; high: number }>[]
    slippery: 0 | 8 | null
  }[]
}
export interface NpcPlanningServices {
  readonly movementRoot: WeakRef<readonly NpcMovementFactory[]> | null
  readonly factory: WeakRef<NpcPlanningFactoryBinding>
  readonly route: WeakRef<AuthorityOriginalNpcRouteWorld>
  readonly raw: AuthorityRawPlanningData
  readonly policy: WeakRef<object>
  readonly options: WeakRef<AuthorityOriginalNpcRunQueueOptions>
  readonly value: AuthorityServerNpcPlanningServiceOwners
}
// Startup identities of every supported fresh Source Scenery-goal writer.
// This transient policy neither supplies initial goals nor admits new births.
export const attackSceneryItemBindings = AuthorityItemBirths.prototype.assertBindings,
  attackSceneryContainerBindings = AuthorityContainerBirths.prototype.assertBindings
export const attackScenerySupplierKeys = [
  'sourceSpellWorld',
  'world',
  'maps',
  'map',
  'player',
  'scripts',
  'resources',
  'liveReferences',
  'sourceGroundOrder',
  'groundSources',
  'ownership',
  'originalSocial',
  'eyeCandyPool',
  'originalSpellCasting',
  'originalSpellRuns',
  'originalSpellAdmission',
  'itemBirths',
  'containerBirths',
  'projectileBirths',
  'bloodBirths',
  'npcBirths',
  'gold',
  'itemTransactions',
  'inventoryRecipeContent',
  'containerBirthContent',
  'objectLights',
  'travelRules',
  'travel',
  'scriptEyeCandy',
  'ownedItemSpellBackend',
  'npcMotionActor',
  'npcMotionOwner',
  'npcMotionInputs',
  'npcRunQueue',
  'npcRunPlanner',
  'npcRunRoute',
  'npcAnimationPump',
  'actorAnimationAssets',
] as const
export function attackScenerySuppliers(server: AuthorityServer, raw?: AuthorityRawPlanningData): readonly unknown[] {
  const data = (owner: unknown, key: PropertyKey): unknown => {
      if (raw) return planningOwn(raw, owner, key)
      npcPlanningCheck(
        owner && typeof owner === 'object' && !npcPlanningIsProxy(owner),
        'Native Scenery supplier requires DATA',
      )
      const d = npcPlanningDescriptor(owner, key)
      npcPlanningCheck(!d || npcPlanningHasOwn(d, 'value'), 'Native Scenery supplier accessor refused')
      return d?.value
    },
    options = data(server, 'options'),
    world = data(server, 'world'),
    values: unknown[] = attackScenerySupplierKeys.map(key => data(server, key))
  values.push(options, data(world, 'entityManager'))
  for (const key of ['pcMotion', 'npcMotion', 'npcRun', 'npcAgenda'] as const) values.push(data(options, key))
  const pc = data(options, 'pcMotion')
  if (pc) values.push(data(pc, 'profile'))
  return values
}
export const npcPlanningKeys = [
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
  ] as const,
  npcPlanningDescriptor = Object.getOwnPropertyDescriptor,
  npcPlanningPrototype = Object.getPrototypeOf,
  npcPlanningKeysOf = Reflect.ownKeys,
  npcPlanningHasOwn = Object.hasOwn,
  npcPlanningFreeze = Object.freeze,
  npcPlanningIsProxy = types.isProxy,
  npcPlanningSetAdd = Set.prototype.add,
  npcPlanningSetDelete = Set.prototype.delete,
  npcPlanningWeakGet = WeakMap.prototype.get,
  npcPlanningWeakSet = WeakMap.prototype.set,
  npcPlanningWeakDelete = WeakMap.prototype.delete,
  npcPlanningDeref = WeakRef.prototype.deref,
  npcPlanningAiOffset = AuthorityAi.prototype.originalScreenOffset,
  npcPlanningAiAid = AuthorityAi.prototype.originalCurrentAid,
  npcPlanningMapGet = Map.prototype.get,
  npcPlanningMapEntries = Map.prototype.entries,
  npcPlanningMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  npcPlanningMapNext = Object.getPrototypeOf(new Map().entries()).next as (
    this: MapIterator<[string, AuthorityAi]>,
  ) => IteratorResult<[string, AuthorityAi]>,
  npcPlanningMapMethods = Object.freeze(
    ['getTile', 'getSectorFromLocation', 'getSector', 'isSectorInLoadedRegion'].map(name =>
      Object.freeze([name, Object.getOwnPropertyDescriptor(GameMap.prototype, name)!.value] as const),
    ),
  )
export function npcPlanningFail(detail: string): never {
  throw Object.assign(new Error('Source planning Server services: ' + detail), {
    code: 'UNSUPPORTED_SOURCE_PLANNING_SERVICES',
  })
}
export function npcPlanningCheck(value: unknown, detail: string): asserts value {
  if (!value) npcPlanningFail(detail)
}
export function npcPlanningExpected(
  value: AuthorityOriginalNpcRouteWorldOptions,
): Record<(typeof npcPlanningKeys)[number], unknown> {
  npcPlanningCheck(
    value &&
      typeof value === 'object' &&
      !npcPlanningIsProxy(value) &&
      npcPlanningKeysOf(value).length === npcPlanningKeys.length,
    'exact Route DATA tuple required',
  )
  const result = {} as Record<(typeof npcPlanningKeys)[number], unknown>
  for (let index = 0; index < npcPlanningKeys.length; index++) {
    const key = npcPlanningKeys[index]!,
      d = npcPlanningDescriptor(value, key)
    npcPlanningCheck(d && npcPlanningHasOwn(d, 'value'), 'Route tuple accessor refused')
    result[key] = d.value
  }
  return result
}
declare const ammoNativeContextBrand: unique symbol
export interface AuthorityAmmoNativeServerContext {
  readonly [ammoNativeContextBrand]: true
}
export interface AuthorityAmmoNativeServerOwners {
  readonly manager: Manager
  readonly ownership: InventoryOwnership
  readonly engine: ScriptEngine
  readonly references: AuthorityRuntimeReferences
  readonly scripts: AuthorityScripts
  readonly player: AuthorityEntity
  readonly entityWorld: AuthorityServer['world']
  readonly maps: AuthorityServer['maps']
  readonly sourceWorld: AuthorityOriginalSpellWorld
  readonly casting: AuthorityOriginalSpellCasting
  readonly backend: AuthorityOriginalItemSpellBackend
  readonly host: OriginalMerchantInventoryHost
  readonly social: OriginalConversationState
  readonly ammo: AuthorityAmmo
  readonly source: OriginalAmmoSource
  readonly content: OriginalAmmoBirthContent
  readonly merchantContent: OriginalMerchantInventoryContent
  readonly itemBirths: AuthorityItemBirths
  readonly npcBirths: AuthorityNpcBirths
  readonly gold: AuthorityGold
  readonly effects: AuthorityOriginalInventoryEffects
}
export interface AmmoNativeStartupContext {
  readonly token: AuthorityAmmoNativeServerContext
  readonly owners: AuthorityAmmoNativeServerOwners
  readonly pcMotion: AuthorityOriginalPcMotion | null
  readonly npcActor: AuthorityEntity | null
  readonly npcAssets: readonly NpcMovementAsset[]
  readonly npcRuntime: readonly NpcMovementRuntime[]
  phase: 'preparing' | 'bound' | 'retired'
  service: AuthorityOriginalAmmunitionNative | null
}
