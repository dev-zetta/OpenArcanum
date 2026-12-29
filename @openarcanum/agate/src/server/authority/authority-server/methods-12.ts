import { authorityNetworkTracker, authorityProfile } from '../../../shared/profiler/runtime'
import type { FastTickActorEntry, WorldFastTickEvent } from '../../../shared/AuthorityProtocol'
import { getOrCreateSocketSnapshotEncoder, isWireTransportSocket } from '../../../shared/network/SnapshotDeltaCodec'
import { filterWorldSnapshotByAoi } from '../SpatialInterestFilter'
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
import zlib from 'node:zlib'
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
import { AuthorityServer } from '../AuthorityServer'
import {
  ACTOR_ID,
  PC_MOVEMENT_MODES,
  PRIMARY_DEFAULT_APPEARANCE,
  PROTOCOL_VERSION,
  actorAnimationBody,
  actorAnimationLifecycle,
  actorAnimationPose,
  disposeEditorAcquisition,
  globals,
  npcGeneratorSourceData,
  npcMotionPose,
  npcWorldMotionFor,
  npcWorldMovementCanDispose,
  type PublicLightFrameContext,
} from './support'
import {
  ammoNativeApply,
  ammoNativeDiscardPrepared,
  attackPlanningDispose,
  npcAgendaBootstrapDelete,
  npcAgendaBootstraps,
  npcPlanningDispose,
  pcPlanningServicesDispose,
} from '../AuthorityServer'

export function _m_nativeItemRecords(
  _self: AuthorityServer,
  census?: NativePublicationCensus,
): NativeItemPublicationRecord[] {
  const profileSpan = authorityProfile.begin('publication', 'Native item records')
  try {
    if (_self.stopped) return []
    const records: NativeItemPublicationRecord[] = [],
      ids = new Set<string>()
    const append = (entity: AuthorityEntity, templateHash: string | undefined, active: boolean) => {
      if (!templateHash || ids.has(entity.sourcePath))
        throw new Error('Native item publication source identity is missing or duplicated')
      const view = active ? _self.ownership.itemView(entity.sourcePath) : null
      if (active && (!view || view.entity !== entity))
        throw new Error('Native item publication ownership differs from its source')
      const offset = entity.base.offset
      records.push({
        id: entity.sourcePath,
        prototypeId: entity.base.prototype,
        templateHash,
        active,
        destroyed: active && view!.destroyed,
        ground: active && !view!.destroyed && view!.parent === null,
        mapId: authorityMapId(view?.map ?? entity.map)!,
        location: view?.location ?? position(entity),
        offset: [offset?.x ?? 0, offset?.y ?? 0],
        wading: entity.base.flags.has('Wading'),
      })
      ids.add(entity.sourcePath)
    }
    for (const [id, hash] of _self.nativeFixedTemplateHashes) {
      const entity = _self.ownership.items.get(id)?.entity
      if (
        !entity ||
        (entity.base.type === 'Gold'
          ? !_self.gold?.reviewGold(entity)
          : !(
              _self.merchantInventoryHost?.reviewNativeItem(entity, true) ||
              _self.potionInventory?.reviewNativeItem(entity)
            ))
      ) {
        throw new Error('Fixed native item publication source changed')
      }
      append(entity, hash, true)
    }
    for (const entity of _self.itemBirths?.retainedBirthObjects(census) ?? []) {
      const member = _self.itemBirths!.sourceMember(entity)
      if (!member) throw new Error('Native item publication has no retained birth witness')
      member.assertCurrent()
      append(entity, _self.nativeItemTemplateHashes.get(entity.base.prototype), member.active)
    }
    for (const entity of _self.gold?.retainedBirthObjects() ?? []) {
      const member = _self.gold!.sourceMember(entity)
      if (!member) throw new Error('Native Gold publication has no retained birth witness')
      member.assertCurrent()
      append(entity, _self.nativeGoldTemplateHash ?? undefined, member.active)
    }
    return records
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_nativeContainerRecords(
  _self: AuthorityServer,
  census?: NativePublicationCensus,
): NativeContainerPublicationRecord[] {
  const profileSpan = authorityProfile.begin('publication', 'Native container records')
  try {
    if (_self.stopped) return []
    const records: NativeContainerPublicationRecord[] = []
    for (const entity of _self.containerBirths?.retainedBirthObjects(census) ?? []) {
      const member = _self.containerBirths!.sourceMember(entity)
      if (!member || !_self.nativeContainerTemplateHash)
        throw new Error('Native Container publication has no retained birth witness')
      member.assertCurrent()
      const state = _self.ownership.nativeContainerSourceProjection(entity)
      if (!state || state.active !== member.active)
        throw new Error('Native Container publication differs from its authoritative owner')
      records.push({
        id: entity.sourcePath,
        prototypeId: member.template.prototypeId,
        templateHash: _self.nativeContainerTemplateHash,
        active: state.active,
        destroyed: state.active && state.destroyed,
        visible:
          state.active &&
          !state.destroyed &&
          !state.flags.some(flag => ['Off', 'DontDraw', 'Inventory'].includes(flag)),
        mapId: member.declaration.mapId,
        location: state.location,
        offset: state.offset,
        wading: state.flags.includes('Wading'),
      })
    }
    return records
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m__p_publicLightContext(_self: AuthorityServer): PublicLightFrameContext {
  const owner = _self.objectLights ?? _self.ownedSpellLights
  return {
    owner,
    ambientOwner: _self.originalMapLighting ? _self.objectLights : null,
    lighting: _self.originalMapLighting,
    mapId: _self.mapId,
    scriptEpoch: _self.scriptEpoch,
    mapEpoch: _self.mapEpoch,
    revision: _self.revision,
    lightRevision: owner?.readProjectionRevision() ?? null,
  }
}

export function _m__p_samePublicLightContext(
  _self: AuthorityServer,
  a: PublicLightFrameContext,
  b: PublicLightFrameContext,
): boolean {
  return (
    a.owner === b.owner &&
    a.ambientOwner === b.ambientOwner &&
    a.lighting === b.lighting &&
    a.mapId === b.mapId &&
    a.scriptEpoch === b.scriptEpoch &&
    a.mapEpoch === b.mapEpoch &&
    a.revision === b.revision &&
    a.lightRevision === b.lightRevision
  )
}

export function _m__p_publicLightFrameReader(
  _self: AuthorityServer,
  versionedWalkRoster?: AuthorityRosterVersion,
): () => LightProjection | null {
  let captured: PublicLightFrameContext | null = null,
    frame: LightProjection | null = null
  return () => {
    const before = _self._p_publicLightContext()
    if (captured && _self._p_samePublicLightContext(captured, before)) return frame
    const projected =
      (versionedWalkRoster && _self.objectLights && before.owner === _self.objectLights && _self.liveReferences
        ? _self.objectLights.tryProjectionForVersionedWalk(
            before.mapId,
            { epoch: before.scriptEpoch, revision: before.revision },
            versionedWalkRoster,
            _self.liveReferences,
          )
        : null) ??
      before.owner?.projection(before.mapId, { epoch: before.scriptEpoch, revision: before.revision }) ??
      null
    if (before.lighting && projected && !before.ambientOwner)
      throw new Error('Public source lighting requires its actual ambient owner')
    const next =
        before.lighting && projected
          ? Object.freeze({ ...projected, ambient: before.ambientOwner!.readAmbient() })
          : projected,
      after = _self._p_publicLightContext()
    if (!_self._p_samePublicLightContext(before, after))
      throw Object.assign(new Error('Public light context changed during projection'), {
        code: 'STALE_PUBLIC_LIGHT_FRAME',
      })
    captured = after
    frame = next
    return frame
  }
}

export function _m__p_projectNativeInventoryForAudience(
  _self: AuthorityServer,
  audience: object | undefined,
  nativeRecords: readonly NativeItemPublicationRecord[],
  nativeIds: ReadonlySet<string>,
  containerRecords: readonly NativeContainerPublicationRecord[],
) {
  let publication = audience ? _self.nativeItemAudiences.get(audience) : _self.nativeItemDiagnosticAudience
  if (!publication) {
    publication = new AuthorityNativeItemPublication(_self.nativeItemDefinitions)
    if (audience) _self.nativeItemAudiences.set(audience, publication)
    else _self.nativeItemDiagnosticAudience = publication
  }
  const nativeItems = publication.project(nativeRecords, _self.mapId)
  const nativePickupTargets =
    _self.potionInventory || _self.goldGroundTransfers
      ? {
          nativePickupTargets: nativeItems.objects.flatMap<GroundItem>(row => {
            if (row.state !== 'ground' || row.mapId !== _self.mapId) return []
            const gold = _self.admittedGroundGold(row.id)
            if (gold && gold.parent === null)
              return [
                {
                  id: row.id,
                  kind: 'ground' as const,
                  type: 'Gold' as const,
                  label: _self.itemDisplay?.labelFor(gold.entity, 'Gold') ?? 'Gold',
                  prototypeId: row.prototypeId,
                  location: [...row.location] as Position,
                  ...(_self.travel ? { mapId: row.mapId } : {}),
                },
              ]
            const ordinary = _self.admittedOrdinaryItem(row.id)
            if (ordinary && ordinary.parent === null)
              return [
                {
                  id: row.id,
                  kind: 'ground' as const,
                  type: ordinary.entity.base.type,
                  label:
                    _self.itemDisplay?.labelFor(ordinary.entity, ordinary.entity.base.type) ??
                    ordinary.entity.base.type,
                  prototypeId: row.prototypeId,
                  profile: 'original-item-transfer-v1' as const,
                  location: [...row.location] as Position,
                  ...(_self.travel ? { mapId: row.mapId } : {}),
                },
              ]
            const view = _self.admittedPotion(row.id),
              source = view && _self.potionInventory!.source(view.entity)
            return source
              ? [
                  {
                    id: row.id,
                    kind: 'ground' as const,
                    type: 'Food' as const,
                    label: source.label,
                    prototypeId: row.prototypeId,
                    location: [...row.location] as Position,
                    ...(_self.travel ? { mapId: row.mapId } : {}),
                  },
                ]
              : []
          }),
        }
      : {}
  let containerPublication = audience
    ? _self.nativeContainerAudiences.get(audience)
    : _self.nativeContainerDiagnosticAudience
  if (!containerPublication) {
    containerPublication = new AuthorityNativeContainerPublication(_self.nativeContainerDefinitions)
    if (audience) _self.nativeContainerAudiences.set(audience, containerPublication)
    else _self.nativeContainerDiagnosticAudience = containerPublication
  }
  const nativeContainers = containerPublication.project(containerRecords, _self.mapId)
  return { nativeItems, nativeIds, nativePickupTargets, nativeContainers }
}

export function _m__p_nativeInventoryForAudience(
  _self: AuthorityServer,
  audience: object | undefined,
  census?: NativePublicationCensus,
) {
  const itemRecords = _self.nativeItemRecords(census),
    nativeIds = new Set(itemRecords.map(row => row.id))
  const containerRecords = _self.nativeContainerRecords(census)
  if (census && _self.itemBirths && _self.containerBirths && _self.liveReferences && !_self.ownership.invalidBaseline) {
    const manager = _self.world.entityManager as unknown as Manager
    const roster = captureAuthorityRosterVersion(manager)
    if (roster)
      _self._p_nativePublicationSeal = {
        roster,
        managerRevision: manager.registryRevision,
        mapId: _self.mapId,
        map: _self.map,
        mapEpoch: _self.mapEpoch,
        scriptEpoch: _self.scriptEpoch,
        mutationRevision: _self.mutationRevision,
        ownershipLifecycleRevision: _self.ownership.lifecycleRevision,
        ownershipMutationVersion: _self.ownership.mutationVersion,
        referenceEpoch: _self.liveReferences.allocationEpoch,
        referenceRevision: _self.liveReferences.allocationRevision(),
        itemRecords,
        containerRecords,
        nativeIds,
      }
  }
  return _self._p_projectNativeInventoryForAudience(audience, itemRecords, nativeIds, containerRecords)
}

export function _m__p_tryVersionedNativeInventoryForAudience(
  _self: AuthorityServer,
  audience: object | undefined,
  versionedWalkRoster: AuthorityRosterVersion,
) {
  const seal = _self._p_nativePublicationSeal
  if (!seal || !_self.itemBirths || !_self.containerBirths || !_self.liveReferences || _self.ownership.invalidBaseline)
    return null
  const manager = _self.world.entityManager as unknown as Manager
  if (
    seal.mapId !== _self.mapId ||
    seal.map !== _self.map ||
    seal.mapEpoch !== _self.mapEpoch ||
    seal.scriptEpoch !== _self.scriptEpoch ||
    seal.mutationRevision !== _self.mutationRevision ||
    seal.ownershipLifecycleRevision !== _self.ownership.lifecycleRevision ||
    seal.ownershipMutationVersion !== _self.ownership.mutationVersion ||
    seal.referenceEpoch !== _self.liveReferences.allocationEpoch ||
    seal.referenceRevision !== _self.liveReferences.allocationRevision() ||
    seal.roster.registry !== versionedWalkRoster.registry ||
    seal.managerRevision !== manager.registryRevision
  ) {
    _self._p_nativePublicationSeal = null
    return null
  }
  seal.roster.assertCurrent(manager)
  return _self._p_projectNativeInventoryForAudience(audience, seal.itemRecords, seal.nativeIds, seal.containerRecords)
}

export function _m__p_snapshotForAudience(
  _self: AuthorityServer,
  audience: object | undefined,
  serverTime: number,
  readLights: () => LightProjection | null,
  versionedWalkRoster?: AuthorityRosterVersion,
) {
  const profileSpan = authorityProfile.begin('publication', 'Build audience snapshot')
  try {
    if (!_self.player || _self.stopped) return null
    const { nativeItems, nativeIds, nativePickupTargets, nativeContainers } =
      (versionedWalkRoster ? _self._p_tryVersionedNativeInventoryForAudience(audience, versionedWalkRoster) : null) ??
      (_self.itemBirths && _self.containerBirths
        ? _self.ownership.withNativePublicationCensus(census => _self._p_nativeInventoryForAudience(audience, census))
        : _self._p_nativeInventoryForAudience(audience))
    let bloodPublication = audience ? _self.nativeBloodAudiences.get(audience) : _self.nativeBloodDiagnosticAudience
    if (!bloodPublication) {
      bloodPublication = new AuthorityNativeBloodPublication(_self.nativeBloodDefinitions)
      if (audience) _self.nativeBloodAudiences.set(audience, bloodPublication)
      else _self.nativeBloodDiagnosticAudience = bloodPublication
    }
    const nativeBlood = bloodPublication.project(_self.nativeBloodRecords(), _self.mapId)
    const movement = _self.movement
    const combat = _self.combat?.publicView()
    const npcs: (ReturnType<AuthorityAi['snapshots']>[number] & {
      sourceBody?: OriginalNpcBodyPose
      sourceLifecycle?: import('../../../shared/render/OriginalNpcLifecycle').OriginalNpcLifecycle
    })[] = _self.ai?.snapshots() || []
    for (const actor of combat?.actors || [])
      if (actor.id !== ACTOR_ID && !npcs.some(row => row.id === actor.id)) {
        const entity = [..._self.map.entityManager.entities.values()].find(value => value.sourcePath === actor.id)!
        if (entity.map === _self.map)
          npcs.push({
            id: actor.id,
            location: [entity.base.location.x, entity.base.location.y],
            movement: null,
            sourcePose: null,
          })
      }
    const generatedNpcs = _self.npcBirths?.projection() ?? { version: 1 as const, templates: [], objects: [] }
    const managedNpcs = { version: 1 as const, objects: AuthorityAi.managedNpcPlacements(_self.ais) }
    const resourceView = _self.resources.publicView(),
      resourceEntities = new Map(
        authorityEntities(_self.map).map(entity => [entity === _self.player ? ACTOR_ID : entity.sourcePath, entity]),
      )
    // The selected retail resource actors are also public render targets. They
    // need poses even when no AI/combat profile owns them; this grants neither
    // an AI action nor an attack permission. The selected source NPCs start in
    // Stand, so the existing stationary pose preserves their artwork variant.
    for (const actor of resourceView.actors)
      if (actor.id !== ACTOR_ID && !npcs.some(row => row.id === actor.id)) {
        const entity = resourceEntities.get(actor.id)
        if (entity?.map === _self.map)
          npcs.push({
            id: actor.id,
            location: [entity.base.location.x, entity.base.location.y],
            movement: null,
            sourcePose: null,
          })
      }
    if (_self.options.npcMotion?.profile === 'source-critter-motion-v1') {
      for (const actual of _self._p_npcMovementAssets) {
        const actor = actual.actor,
          owner = npcWorldMotionFor.call(_self.sourceSpellWorld!, actor)
        let row = npcs.find(value => value.id === actor.sourcePath)
        if (owner !== actual.motion || actor.map !== _self.map)
          throw new Error('Declared Source NPC public pose lost its genuine owner')
        if (!row) {
          row = {
            id: actor.sourcePath,
            location: [actor.base.location.x, actor.base.location.y],
            movement: null,
            sourcePose: null,
          }
          npcs.push(row)
        }
        row.sourcePose = npcMotionPose.call(owner)
      }
    } else if (_self.options.npcMotion) {
      const actor = _self.npcMotionActor,
        owner = _self.npcMotionOwner,
        row = actor && npcs.find(value => value.id === actor.sourcePath)
      if (!actor || !owner || actor.map !== _self.map || !row)
        throw new Error('Selected source NPC public pose lost its genuine actor')
      row.sourcePose = npcMotionPose.call(owner)
    }
    for (const { actor, kind } of _self.actorAnimationAssets) {
      if (kind === 'follower' || (_self._p_nativeAwayFromCombatMap() && actor.map === _self._p_pcCombatFactory!.map))
        continue
      const pose = actorAnimationPose.call(_self.sourceSpellWorld!, actor),
        row = npcs.find(value => value.id === actor.sourcePath)
      if (!pose || !row || actor.map !== _self.map)
        throw new Error('Enrolled source actor lost its current public rotation pose')
      const body = actorAnimationBody.call(_self.sourceSpellWorld!, actor)
      if (body) {
        const lifecycle = actorAnimationLifecycle.call(_self.sourceSpellWorld!, actor)
        if (!lifecycle) throw new Error('Source NPC body lost its explicit lifecycle')
        row.sourcePose = null
        row.sourceBody = body
        row.sourceLifecycle = lifecycle
      } else {
        row.sourcePose = { screenOffset: pose.screenOffset, direction: pose.direction, animation: null }
        const lifecycle = actorAnimationLifecycle.call(_self.sourceSpellWorld!, actor)
        if (lifecycle) row.sourceLifecycle = lifecycle
      }
    }
    const healingSource = _self._p_npcHealingSource,
      healingQueue = _self._p_npcHealingQueue
    if (healingSource || healingQueue) {
      if (!healingSource || !healingQueue || !_self._p_npcHealingValidate)
        throw new Error('Native healer body lost its actual Source owner')
      _self._p_npcHealingValidate()
      const actor = healingSource.actor,
        raw = createAuthorityRawPlanningData()
      let body: OriginalNpcBodyPose
      try {
        const offset = planningField(raw, planningField(raw, actor, 'base'), 'offset'),
          x = planningField(raw, offset, 'x'),
          y = planningField(raw, offset, 'y')
        if (
          typeof x !== 'number' ||
          typeof y !== 'number' ||
          !Number.isSafeInteger(x) ||
          !Number.isSafeInteger(y) ||
          x < -0x80000000 ||
          x > 0x7fffffff ||
          y < -0x80000000 ||
          y > 0x7fffffff
        )
          throw new Error('Native healer body requires its actual signed Source offset')
        const pose = healingQueue.readPose()
        if (actor.map !== _self.map || combat?.actors.some(row => row.id === actor.sourcePath))
          throw new Error('Native healer body conflicts with its current map or combat owner')
        body = readOriginalNpcBodyPose({
          version: 1,
          profile: 'source-npc17102-healing-body-v1',
          contentIdentity: pose.contentIdentity,
          currentAid: pose.currentAid,
          screenOffset: [x, y],
          frameCount: pose.frameCount,
          actionFrame: pose.actionFrame,
        })
        _self._p_npcHealingValidate()
        assertAuthorityRawPlanningData(raw)
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
      let row = npcs.find(row => row.id === actor.sourcePath)
      if (!row) {
        row = {
          id: actor.sourcePath,
          location: [actor.base.location.x, actor.base.location.y],
          movement: null,
          sourcePose: null,
        }
        npcs.push(row)
      }
      if (row.movement !== null || row.sourcePose !== null || row.sourceBody !== undefined)
        throw new Error('Native healer body has competing movement presentation')
      row.sourceBody = body
    }
    const sourceAttackPose = _self.sourceSpellWorld
      ? readAuthorityOriginalSourceAttackPublicPose(_self.sourceSpellWorld)
      : null
    if (sourceAttackPose) {
      const actor = sourceAttackPose.actor
      if (actor.map !== _self.map || _self.world.entityManager.entities.get(actor.id) !== actor)
        throw new Error('Native attack public pose lost its actual actor allocation')
      let row = npcs.find(row => row.id === actor.sourcePath)
      if (!row) {
        row = { id: actor.sourcePath, location: [...sourceAttackPose.location], movement: null, sourcePose: null }
        npcs.push(row)
      }
      if (row.movement !== null || row.sourcePose !== null || row.sourceBody !== undefined)
        throw new Error('Native attack has competing public pose owners')
      row.location = [...sourceAttackPose.location]
      row.sourcePose = sourceAttackPose.sourcePose
      if (sourceAttackPose.sourceBody) row.sourceBody = sourceAttackPose.sourceBody
    }
    const publicCritters = new Set([
        ACTOR_ID,
        ...npcs.map(row => row.id),
        ...managedNpcs.objects.map(row => row.id),
        ...generatedNpcs.objects.map(row => row.id),
      ]),
      resources = {
        ...resourceView,
        actors: resourceView.actors.filter(
          row => publicCritters.has(row.id) && resourceEntities.get(row.id)?.map === _self.map,
        ),
      }
    const critterIds = [
      ACTOR_ID,
      ...npcs.map(row => row.id),
      ...managedNpcs.objects.map(row => row.id),
      ...generatedNpcs.objects.map(row => row.id),
    ]
    const critterTerrain =
        (versionedWalkRoster
          ? _self.critterTerrainState!.tryProjectionForVersionedWalk(critterIds, versionedWalkRoster)
          : null) ?? _self.critterTerrainState!.projection(critterIds),
      objectLights = readLights()
    const originalFloatingSpeech = _self.originalFloatingSpeechState()
    const soundScheme = _self.soundSchemeProjection(audience)
    const multiplayerActive = _self.hostPolicy.maxPlayers > 1 && _self.sessions !== undefined
    if (multiplayerActive) {
      _self.sessions.syncOwnerPose(
        _self.mapId,
        [_self.player.base.location.x, _self.player.base.location.y],
        _self.lastCommandId,
      )
    }
    const audienceSocket = audience as Socket | undefined
    const audienceGuest =
      multiplayerActive && audienceSocket?.id ? _self.sessions.getBySocket(audienceSocket.id) : undefined
    const audienceMapId = audienceGuest?.mapId ?? _self.mapId
    const betaHeroAppearance = _self.gameplayRuntime?.heroAppearanceFor(ACTOR_ID)
    const heroAppearance = _self.progression?.creationAppearance() ?? betaHeroAppearance
    const equipmentAppearance = _self.equipment?.appearance()
    const resolvedAppearance =
      equipmentAppearance || heroAppearance
        ? {
            ...PRIMARY_DEFAULT_APPEARANCE,
            ...equipmentAppearance,
            ...(betaHeroAppearance && (!equipmentAppearance || equipmentAppearance.armor === 'Underwear')
              ? { armor: 'CityDweller' as const }
              : {}),
            ...heroAppearance,
          }
        : undefined
    const primaryActor = {
      id: ACTOR_ID,
      ...(resolvedAppearance ? { appearance: resolvedAppearance } : {}),
      location: [_self.player.base.location.x, _self.player.base.location.y] as [number, number],
      ...(_self.options.pcMotion ? { sourcePose: _self.pcCorpseSourcePose() } : {}),
      movement:
        movement && !movement.native
          ? {
              commandId: movement.commandId,
              path: movement.path.map(point => [...point]),
              index: movement.index,
              elapsedMs: movement.elapsedMs,
              durationMs: movement.durationMs,
              progress: movement.index + movement.elapsedMs / movement.durationMs,
            }
          : null,
      lastCommand: _self.lastCommand
        ? { ..._self.lastCommand, ...(_self.lastCommand.result ? { result: { ..._self.lastCommand.result } } : {}) }
        : null,
    }
    type SnapshotActorRow = typeof primaryActor & { playerId?: string; displayName?: string }
    const actorRows: SnapshotActorRow[] = [primaryActor]
    const guestTerrainRows: { readonly id: string; readonly wading: boolean }[] = []
    if (multiplayerActive) {
      for (const p of _self.sessions.listPlayers()) {
        if (p.role !== 'player' || !p.connected || p.mapId !== audienceMapId) continue
        const guestCmd = _self._p_guestLastCommand.get(p.actorId)
        actorRows.push({
          id: p.actorId,
          playerId: p.playerId,
          displayName: p.displayName,
          location: [p.location[0], p.location[1]],
          movement: null,
          lastCommand: guestCmd
            ? { ...guestCmd, ...(guestCmd.result ? { result: { ...guestCmd.result } } : {}) }
            : null,
        })
        guestTerrainRows.push(Object.freeze({ id: p.actorId, wading: false }))
      }
    }
    const publishedCritterTerrain =
      guestTerrainRows.length > 0
        ? Object.freeze({
            version: critterTerrain.version,
            objects: Object.freeze([...critterTerrain.objects, ...guestTerrainRows]),
          })
        : critterTerrain
    const builtSnapshot = {
      version: PROTOCOL_VERSION,
      ...(soundScheme ? { soundScheme } : {}),
      ...(originalFloatingSpeech ? { originalFloatingSpeech } : {}),
      ...(_self.options.pcMotion ? { movementModes: PC_MOVEMENT_MODES } : {}),
      resources,
      critterTerrain: publishedCritterTerrain,
      ...(_self.progression?.creationRules ? { creationRequired: _self.progression.creationRequired } : {}),
      ...(_self.travel ? { mapEpoch: _self.mapEpoch, travel: _self.travel.projection() } : {}),
      ...(combat ? { combat } : {}),
      nativeItems,
      nativeContainers,
      ...(_self.bloodBirthContent ? { nativeBlood } : {}),
      scriptTargets: _self.scriptedUse?.snapshots() || [],
      scriptEpoch: _self.scriptEpoch,
      scriptObjects: _self.scripts?.publicObjects() || [],
      itemLifecycle: {
        version: 1,
        objects: (_self.ownership?.publicObjects() || []).filter(
          row => !nativeIds.has(row.id) && !_self._p_guestClaimedItems.has(row.id),
        ),
      },
      mapId: audienceMapId,
      revision: _self.revision,
      mutationRevision: _self.mutationRevision,
      ...nativePickupTargets,
      objectLights,
      scriptEyeCandy: _self.scriptEyeCandy?.state(_self.mapId) ?? {
        version: 1 as const,
        catalog: null,
        animationMs: 0,
        actors: [],
      },
      spellEyeCandy: _self.spellEyeCandy?.state(_self.mapId) ?? {
        version: 1 as const,
        catalog: null,
        animationMs: 0,
        actors: [],
      },
      ...(_self.sourceSpellWorld
        ? {
            originalOverlays: _self.sourceSpellWorld.currentPresentation({
              epoch: _self.scriptEpoch,
              revision: _self.revision,
              mapId: _self.mapId,
              ...(_self.travel ? { mapEpoch: _self.mapEpoch } : {}),
            }),
          }
        : {}),
      serverTime,
      npcs,
      generatedNpcs,
      managedNpcs,
      pause: { supported: _self.options.allowPause, paused: _self.paused },
      checkpoint: {
        ..._self.checkpointState,
        ...(_self.checkpointState.error ? { error: { ..._self.checkpointState.error } } : {}),
      },
      doors: _self.doors?.snapshots() || [],
      containers: [...(_self.containers?.snapshots() || []), ...(_self._p_corpseInteractions?.snapshots() || [])],
      conversationTargets: [
        ...(_self.conversations?.snapshots() || []),
        ...(_self.originalConversations?.snapshots() || []),
      ],
      groundItems:
        _self.ownership
          ?.groundItems()
          .filter(row => !nativeIds.has(row.id) && !_self._p_guestClaimedItems.has(row.id))
          .map(row => _self.groundDescriptor(row)) || [],
      actors: actorRows,
      ...(multiplayerActive
        ? {
            players: _self.sessions.listPlayers(),
            host: {
              serverName: _self.hostPolicy.serverName,
              maxPlayers: _self.hostPolicy.maxPlayers,
              pvpEnabled: _self.hostPolicy.pvpEnabled,
              friendlyFire: _self.hostPolicy.friendlyFire,
            },
            interestRegions: authorityInterestRegions(audienceMapId, _self.sessions.interestPoses()),
          }
        : {}),
    }
    const audienceRole = audienceSocket?.data?.role as string | undefined
    const shouldAoiFilter =
      multiplayerActive &&
      _self.hostPolicy.aoiRadiusTiles > 0 &&
      (audienceRole === 'player' || audienceRole === 'observer')
    if (!shouldAoiFilter) return builtSnapshot
    const aoiCenter: readonly [number, number] = audienceGuest
      ? audienceGuest.location
      : [_self.player.base.location.x, _self.player.base.location.y]
    return filterWorldSnapshotByAoi(
      builtSnapshot as unknown as Record<string, unknown>,
      aoiCenter,
      _self.hostPolicy.aoiRadiusTiles,
    ) as unknown as typeof builtSnapshot
  } finally {
    authorityProfile.end(profileSpan)
  }
}

const PUBLISH_COALESCE_MS = 16
const publishCoalesceState = new WeakMap<
  AuthorityServer,
  { lastFanoutAtMs: number; timer: ReturnType<typeof setTimeout> | null }
>()

function clearPublishCoalesce(_self: AuthorityServer): void {
  const state = publishCoalesceState.get(_self)
  if (state?.timer) {
    clearTimeout(state.timer)
    state.timer = null
  }
}

export function _m_publish(
  _self: AuthorityServer,
  mutated = true,
  precheckedActionContext?: string | null,
  preserveVersionedPublication = false,
  flushCoalesced = false,
) {
  const profileSpan = authorityProfile.begin('publication', 'Publish snapshots')
  try {
    if (_self.stopped) return
    let actionContext: string | null | undefined = precheckedActionContext
    if (_self._p_itemSpellRetirementPending) {
      _self._p_itemSpellRetirementPending = false
      try {
        _self.invalidateConversations()
      } catch (error) {
        _self._p_itemSpellRetirementPending = true
        throw error
      }
      mutated = true
      actionContext = undefined
      preserveVersionedPublication = false
    }
    _self.refreshOriginalMapLighting()
    if (mutated) _self.merchants?.invalidateOnMutation()
    _self.revision++
    if (mutated) {
      _self.mutationRevision = _self.revision
      if (preserveVersionedPublication && _self._p_nativePublicationSeal) {
        _self._p_nativePublicationSeal = { ..._self._p_nativePublicationSeal, mutationRevision: _self.mutationRevision }
      } else {
        _self._p_nativePublicationSeal = null
      }
    }
    const versionedWalkRoster =
      (!mutated || preserveVersionedPublication) && _self.liveReferences
        ? captureAuthorityRosterVersion(_self.world.entityManager as unknown as Manager)
        : undefined
    const serverTime = Date.now(),
      readLights = _self._p_publicLightFrameReader(versionedWalkRoster)
    const delivered: Socket[] = []
    let itemSpellContext = _self.publishedItemSpellInventoryContext,
      itemSpellContextObserved = false
    const allSockets: Socket[] = [
      ...(_self.io?.sockets.sockets.values() ?? []),
      ...((_self.udpServer?.getSockets() as Iterable<Socket> | undefined) ?? []),
    ]
    // In multi-player sessions (>1 connected client), coalesce bursts of
    // simultaneous commands (e.g. 30 players moving in the same tick) so we
    // don't fan out O(N^2) redundant snapshots per tick while still advancing
    // revision synchronously above.
    const canCoalesceMultiplayer =
      _self.hostPolicy.maxPlayers > 1 &&
      allSockets.length > 1 &&
      _self.scriptEffects.length === 0 &&
      !_self._p_floatingSpeechConfig
    if (canCoalesceMultiplayer) {
      let state = publishCoalesceState.get(_self)
      if (!state) {
        state = { lastFanoutAtMs: 0, timer: null }
        publishCoalesceState.set(_self, state)
      }
      const coalesce = state
      const now = performance.now()
      if (!flushCoalesced) {
        if (!coalesce.timer) {
          const windowMs = allSockets.length >= 8 ? 50 : PUBLISH_COALESCE_MS
          const elapsed = now - coalesce.lastFanoutAtMs
          const delay = elapsed >= windowMs ? 0 : Math.max(1, Math.ceil(windowMs - elapsed))
          coalesce.timer = setTimeout(() => {
            coalesce.timer = null
            if (_self.stopped || !_self.started) return
            _m_publish(_self, false, undefined, false, true)
          }, delay)
          coalesce.timer.unref?.()
        }
        return
      }
      if (coalesce.timer) {
        clearTimeout(coalesce.timer)
        coalesce.timer = null
      }
      coalesce.lastFanoutAtMs = now
    } else {
      clearPublishCoalesce(_self)
    }
    const multiplayerFastTicks = _self.hostPolicy.maxPlayers > 1
    const fastTickCache = multiplayerFastTicks ? new Map<string, WorldFastTickEvent | null>() : null
    for (const socket of allSockets) {
      if (!socket.data.joined) continue
      let snapshot: ReturnType<AuthorityServer['getSnapshot']>
      try {
        snapshot = _self._p_snapshotForAudience(socket, serverTime, readLights, versionedWalkRoster)
      } catch (error) {
        if (
          !(error instanceof NativeItemAudienceLimitError) &&
          !(error instanceof NativeContainerAudienceLimitError) &&
          !(error instanceof NativeBloodAudienceLimitError)
        )
          throw error
        _self.retireNativeItemAudience(socket)
        continue
      }
      if (snapshot && !itemSpellContextObserved) {
        if (actionContext === undefined) actionContext = _self.itemSpellActionContext()
        itemSpellContext = _self.itemSpellInventoryContext(snapshot, actionContext)
        itemSpellContextObserved = true
      }
      try {
        if (snapshot && !delivered.length) authorityProfile.flow('start', _self.scriptEpoch, _self.revision)
        const wirePayload =
          snapshot && isWireTransportSocket(socket)
            ? getOrCreateSocketSnapshotEncoder(socket).encode(snapshot as unknown as Record<string, unknown>)
            : snapshot
        socket.emit('authority:snapshot', wirePayload)
        if (multiplayerFastTicks && snapshot && isWireTransportSocket(socket) && fastTickCache) {
          const cacheKey = `${snapshot.mapId}:${snapshot.mapEpoch ?? 1}:${snapshot.revision}`
          let fastTick = fastTickCache.get(cacheKey)
          if (fastTick === undefined) {
            const fastEntries: FastTickActorEntry[] = []
            const resById = new Map<
              string,
              { hitPoints: number; maxHitPoints: number; fatiguePoints: number; maxFatigue: number; life: string }
            >()
            for (const r of snapshot.resources?.actors ?? []) {
              resById.set(r.id, r)
            }
            const inCombatIds = new Set((snapshot.combat?.actors ?? []).map(a => a.id))
            for (const act of snapshot.actors) {
              if (fastEntries.length >= 24) break
              const res = resById.get(act.id)
              const alive = res ? res.life !== 'dead' : true
              const moving = act.movement !== null
              const inCombat = inCombatIds.has(act.id)
              fastEntries.push({
                id: act.id,
                x: act.location[0],
                y: act.location[1],
                progressQ8: act.movement
                  ? Math.max(0, Math.min(65535, Math.round((act.movement.progress % 256) * 256)))
                  : 0,
                facing: act.sourcePose?.direction ?? 0,
                flags: (alive ? 1 : 0) | (moving ? 2 : 0) | (inCombat ? 4 : 0),
                hp: res ? res.hitPoints : -1,
                maxHp: res ? res.maxHitPoints : -1,
                fatigue: res ? res.fatiguePoints : -1,
                maxFatigue: res ? res.maxFatigue : -1,
              })
            }
            for (const npc of snapshot.npcs) {
              if (fastEntries.length >= 24) break
              const moving = npc.movement !== null || npc.sourcePose !== null
              const inCombat = inCombatIds.has(npc.id)
              if (!moving && !inCombat) continue
              const res = resById.get(npc.id)
              const alive = res ? res.life !== 'dead' : true
              fastEntries.push({
                id: npc.id,
                x: npc.location[0],
                y: npc.location[1],
                progressQ8: npc.movement
                  ? Math.max(
                      0,
                      Math.min(65535, Math.round((npc.movement.elapsedMs / Math.max(1, npc.movement.durationMs)) * 256)),
                    )
                  : 0,
                facing: npc.sourcePose?.direction ?? 0,
                flags: (alive ? 1 : 0) | (moving ? 2 : 0) | (inCombat ? 4 : 0),
                hp: res ? res.hitPoints : -1,
                maxHp: res ? res.maxHitPoints : -1,
                fatigue: res ? res.fatiguePoints : -1,
                maxFatigue: res ? res.maxFatigue : -1,
              })
            }
            fastTick =
              fastEntries.length > 0
                ? {
                    version: PROTOCOL_VERSION,
                    mapId: snapshot.mapId,
                    mapEpoch: snapshot.mapEpoch ?? 1,
                    revision: snapshot.revision,
                    serverTimeMs: serverTime,
                    entries: fastEntries,
                  }
                : null
            fastTickCache.set(cacheKey, fastTick)
          }
          if (fastTick) {
            socket.emit('authority:fast-tick', fastTick)
          }
        }
        delivered.push(socket)
      } catch {
        _self.retireNativeItemAudience(socket)
      }
    }
    authorityNetworkTracker.setConnectedPeers(delivered.length)
    authorityNetworkTracker.flushTick(_self.revision)
    _self._p_publishScriptedDialogues(delivered)
    const itemSpellContextChanged =
      itemSpellContextObserved && itemSpellContext !== _self.publishedItemSpellInventoryContext
    if (itemSpellContextObserved) _self.publishedItemSpellInventoryContext = itemSpellContext
    // With no audience a later first owner reads the current private view.
    // Retire this status transition now rather than republishing every tick.
    _self.publishedItemSpellActionContext = actionContext !== undefined ? actionContext : _self.itemSpellActionContext()
    // A native DLG credit can change an existing pile without changing item
    // ownership. Reuse the private invalidation event; no balance enters the
    // public snapshot, and the client reads the current authoritative view.
    const nativeAmmoRefresh = _self._p_drainNativeAmmoInventoryPresentation()
    const controlledGold = _self.gold ? _self.gold.amount(_self.player.sourcePath) : null,
      controlledGoldChanged = controlledGold !== _self.publishedControlledGold
    _self.publishedControlledGold = controlledGold
    if (
      (_self.ownership && _self.ownership.lifecycleRevision !== _self.publishedItemLifecycleRevision) ||
      itemSpellContextChanged ||
      controlledGoldChanged ||
      nativeAmmoRefresh
    ) {
      if (_self.ownership) _self.publishedItemLifecycleRevision = _self.ownership.lifecycleRevision
      // The owner's private view may contain an initially-held item which
      // intentionally has no public lifecycle row. Controlled resource/status
      // transitions can also change a held Salve's private target capability.
      // Reuse this owner-only invalidation without publishing an item identity.
      const invPayload = {
        version: PROTOCOL_VERSION,
        epoch: _self.scriptEpoch,
        revision: _self.revision,
      }
      _self.io?.to('authority:owner').emit('authority:inventory-invalidated', invPayload)
      _self.udpServer?.to('authority:owner').emit('authority:inventory-invalidated', invPayload)
    }
    // This dedicated presentation channel follows the exact snapshot delivery.
    // With no audience the ephemeral batch is deliberately consumed, not replayed
    // to a later join. A failed command never publishes a Source participant.
    if (_self._p_floatingSpeechConfig) {
      const host = _self.currentOriginalFloatingSpeech(),
        context = _self._p_floatingSpeechContext!,
        lines = host.drain({
          revision: _self.revision,
          scriptEpoch: _self.scriptEpoch,
          mapEpoch: _self.mapEpoch,
          mapId: _self.mapId,
        })
      if (lines.length) {
        const event: OriginalFloatingSpeechEnvelope = Object.freeze({
          version: PROTOCOL_VERSION,
          sessionId: context.sessionId,
          revision: _self.revision,
          scriptEpoch: _self.scriptEpoch,
          mapEpoch: _self.mapEpoch,
          mapId: _self.mapId,
          lines,
        })
        for (const socket of delivered)
          try {
            socket.emit('authority:original-floating-speech', event)
          } catch {
            _self.retireNativeItemAudience(socket)
          }
      }
    }
    for (const effect of _self.scriptEffects.splice(0)) {
      if (effect.type === 'sound-scheme') continue // owner snapshot carries the final committed selection
      const presPayload = {
        version: PROTOCOL_VERSION,
        epoch: _self.scriptEpoch,
        sequence: ++_self.scriptSequence,
        revision: _self.revision,
        ...effect,
        ...(effect.type === 'written' ? { mapId: _self.mapId, mapEpoch: _self.mapEpoch } : {}),
      }
      _self.io?.to('authority:owner').emit('authority:presentation', presPayload)
      _self.udpServer?.to('authority:owner').emit('authority:presentation', presPayload)
    }
    for (const { namespace, event } of _self.eyeCandyPool?.drain({
      epoch: _self.scriptEpoch,
      revision: _self.revision,
      mapId: _self.mapId,
      ...(_self.travel ? { mapEpoch: _self.mapEpoch } : {}),
    }) ?? [])
      if (!_self.sourceSpellWorld)
        for (const socket of delivered) socket.emit(`authority:${namespace}-eye-candy`, event)
    _self.vitalsChanged = false
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_stop(_self: AuthorityServer) {
  if (_self._stopPromise) return _self._stopPromise
  if (
    _self.hostPolicy?.saveOnShutdown &&
    _self.started &&
    !_self.stopped &&
    !_self.worldFault &&
    _self.player &&
    _self.saveSlots
  ) {
    try {
      _self._p_shutdownSaveDoc = _self.createCheckpoint()
    } catch (error) {
      console.error('Graceful shutdown autosave capture failed:', errorMessage(error))
    }
  }
  _self.stopped = true
  _self.startupAbort.abort()
  if (_self.timer) clearInterval(_self.timer)
  _self.timer = null
  // Cancellation returns through every delegated generator's finally before
  // revoking native owners. Never dispose an active common animation pump.
  if (_self._p_cooperativeFrame.busy) {
    _self._p_cooperativeFrame.cancel()
    _self._stopPromise = _self._p_cooperativeFrame.whenIdle().then(() => _self._p_finishStop())
  } else _self._stopPromise = _self._p_finishStop()
  return _self._stopPromise
}

export function _m__p_finishStop(_self: AuthorityServer): Promise<void> {
  const shutdownSave = _self._p_shutdownSaveDoc
  _self._p_shutdownSaveDoc = null
  _self._p_schematics?.dispose()
  _self._p_schematics = null
  _self._p_expertiseEffects?.dispose()
  _self._p_expertiseEffects = null
  _self.expertiseContent = null
  _self._p_writtenStarts?.dispose()
  _self._p_writtenStarts = null
  _self._p_pendingScriptedDialogues.length = 0
  _self._p_dialogueConnections.clear()
  _self._p_sourceAttackFactory = null
  _self._p_sourceAttackFactoryWorld = null
  _self._p_attackPlanningFactory = null
  _self._p_pcLocationPlanningFactory = null
  _self._p_pcItemSkillFactory = null
  const nativeEngine = _self._p_ammoNativeContext?.owners.engine,
    nativeRetirement = _self._p_beginNativeAmmoRetirement(),
    nativeUnwind = nativeRetirement?.active === true
  if (_self.sourceSpellWorld) retireAuthorityOriginalPickupCounter(_self.sourceSpellWorld)
  if (!nativeRetirement) {
    if (_self._p_npcScriptMovement) disposeAuthorityOriginalNpcScriptMovement(_self._p_npcScriptMovement)
    _self._p_npcScriptMovement = null
    _self._p_npcScriptMovementOwners = null
    _self._p_npcMovementScriptRoot = null
    _self.retireOriginalFloatingSpeech()
    _self._p_speechFacingOwners = null
    _self.merchantInventoryContent = null
    _self.merchantInventoryHost?.disposeItemSpellSources()
    _self.merchantInventoryHost = null
  }
  _self.startupAbort.abort()
  if (_self.timer) clearInterval(_self.timer)
  _self.timer = null
  _self.movement = null
  return (async () => {
    if (shutdownSave && _self.saveSlots) {
      try {
        await _self.saveSlots.writeSlot(AUTOSAVE_SLOT, shutdownSave)
      } catch (error) {
        console.error('Graceful shutdown autosave write failed:', errorMessage(error))
      }
    }
    // A stopped load may still be awaiting a bounded local read. Let it
    // reach its cancellation gate before tearing down its staged resources.
    await _self.loadingWorld?.catch(() => {})
    // Native retire resolves on leaving the OUTERMOST Owner/kernel scope.
    // Await continuation runs after its synchronous prepare/commit driver's
    // fault, rollback and discard have returned. Never close journal/cache
    // resources while those actual participants still need to unwind.
    if (nativeRetirement) {
      await nativeRetirement.idle
      // Completed preparation can retain real journal/Source resources even
      // with native depth zero. Discard it before closing any of its owners.
      if (!nativeEngine) throw new Error('Native ammunition teardown lost its actual Script engine')
      ammoNativeApply(ammoNativeDiscardPrepared, nativeEngine, [])
    }
    if (nativeRetirement && npcGeneratorSourceData(_self.scripts.engine, 'phase') !== 'idle')
      throw new Error('Native ammunition teardown requires the completed synchronous Script unwind')
    if (nativeRetirement) {
      if (_self._p_npcScriptMovement) disposeAuthorityOriginalNpcScriptMovement(_self._p_npcScriptMovement)
      _self._p_npcScriptMovement = null
      _self._p_npcScriptMovementOwners = null
      _self._p_npcMovementScriptRoot = null
      _self.retireOriginalFloatingSpeech()
      _self._p_speechFacingOwners = null
      _self.merchantInventoryContent = null
      _self.merchantInventoryHost?.disposeItemSpellSources()
      _self.merchantInventoryHost = null
    }
    _self._p_npcHealingQueue?.dispose()
    _self._p_npcHealingQueue = null
    _self._p_npcHealingValidate = null
    _self._p_npcHealingEpochs = null
    _self._p_npcHealingRender?.dispose()
    _self._p_npcHealingRender = null
    _self._p_npcHealingBodyWork = null
    _self._p_npcHealingBodyRevision = 0
    // Goal/run reservations retain reference captures; release them before
    // revoking source hosts, the allocation table or canonical resources.
    if (_self._p_npcScriptMovement) disposeAuthorityOriginalNpcScriptMovement(_self._p_npcScriptMovement)
    _self._p_npcScriptMovement = null
    _self._p_npcScriptMovementOwners = null
    _self._p_npcMovementScriptRoot = null
    if (_self._p_npcAgenda) disposeAuthorityOriginalNpcAgenda(_self._p_npcAgenda)
    _self._p_npcAgenda = null
    _self._p_npcAgendaCombat = null
    if (_self._p_npcAgendaBootstrap)
      Reflect.apply(npcAgendaBootstrapDelete, npcAgendaBootstraps, [_self._p_npcAgendaBootstrap])
    _self._p_npcAgendaBootstrap = null
    if (_self._p_npcMovementAssets.length && _self.sourceSpellWorld)
      npcWorldMovementCanDispose.call(_self.sourceSpellWorld)
    for (const row of _self._p_npcMovementRuntime) assertAuthorityOriginalNpcAnimationPumpCanDispose(row.pump)
    for (const row of _self._p_npcMovementRuntime) row.pump.dispose()
    for (const row of _self._p_npcMovementFactories) {
      row.route.dispose()
      row.planner.dispose()
    }
    _self.npcAnimationPump?.dispose()
    _self.npcAnimationPump = null
    _self.npcRunRoute?.dispose()
    _self.npcRunRoute = null
    _self.npcRunPlanner?.dispose()
    _self.npcRunPlanner = null
    _self.npcRunQueue = null
    _self.npcRunOptions = null // World owns and disposes its Queue.
    _self.retireOriginalFloatingSpeech()
    _self._p_floatingSpeechConfig = null
    _self.originalSpellCasting?.dispose()
    _self.originalSpellCasting = null
    _self.ownedItemSpellBackend?.dispose()
    _self.ownedItemSpellBackend = null
    for (const cap of _self._p_npcPlanningOpen) npcPlanningDispose.call(_self, cap)
    for (const token of _self._p_pcPlanningOpen) pcPlanningServicesDispose.call(_self, token)
    for (const token of _self._p_attackPlanningOpen) attackPlanningDispose.call(_self, token)
    _self._p_npcPlanningFactory = null
    _self._p_npcPlanningSourceOffset = null
    _self._p_actorAnimationSourceAid = null
    _self._p_npcPlanningAiRows = []
    _self._p_retireNativeAmmoRuntime()
    _self.sourceObjectLocks?.dispose()
    _self.sourceObjectLocks = null
    _self._p_sourceDialogueVicinityFactory = null
    _self._p_pcCombatFactory = null
    _self._p_npcCorpse?.dispose()
    _self._p_npcCorpse = null
    _self._p_pcCorpse?.dispose()
    _self._p_pcCorpse = null
    _self.sourceSpellWorld?.dispose()
    _self._p_npcDestruction?.dispose()
    _self._p_npcDestruction = null
    _self._p_npcDestructionRoles = null
    _self.sourceSpellWorld = null
    _self._p_npcRouteSourcePolicy = null
    _self._p_nativeCombatRuntime?.inputs.dispose()
    _self._p_nativeCombatRuntime = null
    if (_self._p_npcEquipment) disposeAuthorityOriginalNpcEquipment(_self._p_npcEquipment)
    _self._p_npcEquipment = null
    _self._p_npcPickupTransfer = null
    _self._p_npcPickupExecuting = null
    _self._p_npcPickupEffects = new WeakMap()
    for (const metadata of _self._p_npcEquipmentMetadata.values()) metadata.dispose()
    _self._p_npcEquipmentMetadata.clear()
    _self._p_weaponEyeCandyContent?.dispose()
    _self._p_weaponEyeCandyContent = null
    _self._p_damageEyeCandyContent?.dispose()
    _self._p_damageEyeCandyContent = null
    _self._p_portalArtContent = null
    for (const content of _self._p_sourceAttackMotionContents.values()) content.dispose()
    _self._p_sourceAttackMotionContents.clear()
    for (const metadata of _self._p_sourceAttackInitialMetadata.values()) metadata.dispose()
    _self._p_sourceAttackInitialMetadata.clear()
    _self._p_nativeRunningFatigue?.dispose()
    _self._p_nativeRunningFatigue = null
    _self._p_nativeRunningFatigueOwners = null
    _self._p_nativeNpcDamage?.dispose()
    _self._p_nativeNpcDamage = null
    _self._p_nativeNpcDamageOwners = null
    for (const metadata of _self._p_sourceAttackTargetInitialMetadata.values()) metadata.dispose()
    _self._p_sourceAttackTargetInitialMetadata.clear()
    _self._p_sourceAttackTargetIdentity = null
    _self.npcMotionInputs = null
    _self.npcMotionActor = null
    _self.npcMotionSourceBaseline?.dispose()
    _self.npcMotionSourceBaseline = null
    _self.npcMotionContent?.dispose()
    _self.npcMotionContent = null
    _self.npcMotionReader?.dispose()
    _self.npcMotionReader = null
    for (const row of _self._p_npcMovementAssets) {
      row.content.dispose()
      row.reader.dispose()
    }
    _self._p_npcMovementRuntime = Object.freeze([])
    _self._p_npcMovementFactories = Object.freeze([])
    _self._p_npcMovementAssets = Object.freeze([])
    _self._p_npcMovementDeclared = Object.freeze([])
    _self.actorAnimationInputs = null // World owns and disposes the admitted input services.
    for (const { content, reader } of _self.actorAnimationAssets) {
      if (reader) {
        content.dispose()
        reader.dispose()
      }
    }
    for (const metadata of _self._p_sourceNpcBodyMetadata.values()) metadata.dispose()
    _self._p_sourceNpcBodyMetadata.clear()
    _self._p_sourceNpcBodyDamageIds.clear()
    _self._p_sourceNpcBodyServices = null
    _self.actorAnimationAssets = []
    _self.originalMapLighting = null
    _self.originalSpellAdmission?.dispose()
    _self.originalSpellAdmission = null
    _self.editorSpellSourceBaseline?.dispose()
    _self.editorSpellSourceBaseline = null
    _self.originalSpellRuns?.dispose()
    _self.originalSpellRuns = null
    // Startup may have constructed a host after stop's first revocation.
    // Revoke that allocation too before releasing the rest of the world.
    _self.merchantInventoryHost?.disposeItemSpellSources()
    _self.merchantInventoryHost = null
    _self.merchantInventoryContent = null
    _self.spatialJournal = null
    _self.staticReferenceQueries?.dispose()
    _self.staticReferenceQueries = null
    _self.nativeItemDrops = null
    _self.junkPiles = null
    _self.goldGroundTransfers = null
    _self.draftGroundQueries = null
    _self.nativeContainerInventory = null
    _self.sourceGroundOrder?.dispose()
    _self.sourceGroundOrder = null
    _self.initialSpatialOrder?.dispose()
    _self.initialSpatialOrder = null
    _self.editorSpatialOrder?.dispose()
    _self.editorSpatialOrder = null
    if (_self.editorSpatialAcquisition && _self.world)
      disposeEditorAcquisition.call(_self.world.entityManager as unknown as Manager, _self.editorSpatialAcquisition)
    _self.editorSpatialAcquisition = null
    _self.ammunition?.dispose()
    _self.ammunition = null
    _self.ammunitionSource?.dispose()
    _self.ammunitionSource = null
    _self.liveReferences?.dispose()
    _self.liveReferences = null
    _self.sourceHistory?.dispose()
    _self.sourceHistory = null
    _self.referenceInitial?.dispose()
    _self.referenceInitial = null
    _self.referenceSourceRows = null
    _self.objectDescriptions = null
    _self.selectedDetailText = null
    _self.selectedIcons = null
    let startupError: unknown
    try {
      _self.startingInventoryPending?.rollback()
    } catch (error) {
      startupError = error
    }
    _self.startingInventoryPending = null
    await _self._p_masterPublisher?.stop().catch(() => {})
    _self._p_masterPublisher = null
    _self._p_masterTicketVerifier = null
    clearPublishCoalesce(_self)
    if (_self.udpServer) await _self.udpServer.close().catch(() => {})
    _self.udpServer = undefined
    if (_self.io) await new Promise<void>(resolve => _self.io.close(() => resolve()))
    else if (_self.httpServer?.listening) await new Promise<void>(resolve => _self.httpServer.close(() => resolve()))
    if (_self.assetLoader) {
      for (const oamod of _self.assetLoader.oamodArchives ?? []) {
        try {
          oamod.close()
        } catch {
          /* ignore */
        }
      }
      if (_self.assetLoader.oamodArchives) _self.assetLoader.oamodArchives.length = 0
      _self.assetLoader.fbCache?.clearMemory()
      await Promise.all(
        _self.assetLoader.archives.map(archive => new Promise<void>(resolve => archive.close(() => resolve()))),
      )
      _self.assetLoader.archives.length = 0
      _self.assetLoader.archiveEntries?.clear()
    }
    _self.engine?.events.removeAllListeners()
    _self._p_followerAi?.dispose()
    _self._p_followerAi = null
    for (const asset of _self._p_followerStandingArt.values()) {
      asset.content.dispose()
      asset.metadata.dispose()
    }
    _self._p_followerStandingArt.clear()
    for (const ai of _self.ais.values()) ai.dispose()
    _self.ownedSpellLights?.dispose()
    _self.ownedSpellLights = null
    _self._p_npcHealingBackend?.dispose()
    _self._p_npcHealingBackend = null
    _self._p_sourcePcScriptDamage?.dispose()
    _self._p_sourcePcScriptDamage = null
    for (const owner of _self._p_sourceNpcScriptDamage.values()) owner.dispose()
    _self._p_sourceNpcScriptDamage.clear()
    for (const owner of _self._p_sourceNpcResources.values()) owner.dispose()
    _self._p_sourceNpcResources.clear()
    _self._p_sourceNpcResourceOwners.clear()
    _self.combat?.clear()
    _self.resources?.clear()
    _self.vitalsChanged = false
    _self.publishedItemSpellInventoryContext = null
    _self.publishedItemSpellActionContext = null
    _self.ais.clear()
    _self.aiDoorServices.clear()
    _self.maps.clear()
    _self.originalPortals = null
    _self.npcBirths?.dispose()
    _self.npcBirths = null
    _self.originalNewspapers?.dispose()
    _self.originalNewspapers = null
    _self.writtenAssets?.dispose()
    _self.writtenAssets = null
    _self.writtenContent = null
    _self.calendar?.dispose()
    _self.calendar = null
    _self.originalCampaign?.dispose()
    _self.originalCampaign = null
    _self.originalActorMetadata?.dispose()
    _self.originalActorMetadata = null
    _self.originalNearbyActors?.dispose()
    _self.originalNearbyActors = null
    _self.scripts?.dispose()
    _self.scriptEffects = []
    _self._p_itemSpellRetirementPending = false
    _self._p_nativePublicationSeal = null
    _self.soundSchemes?.dispose()
    _self.soundSchemes = undefined
    _self.lastSoundScheme = undefined
    _self.sectorSoundContent = undefined
    _self.doors?.clear()
    _self._p_corpseInteractions?.clear()
    _self._p_corpseInteractions = null
    _self.containers?.clear()
    _self.originalConversations?.dispose()
    _self.merchants?.dispose()
    _self.merchants = null
    _self.stockRefresh = null
    _self.prepareNpcConversations = null
    _self.conversations?.clear()
    _self.magicTech?.clear()
    _self.itemDecay?.dispose()
    _self.originalLockContent?.dispose()
    _self.originalLockContent = null
    _self.potionInventory?.dispose()
    _self.ownedInventoryGeometry?.dispose()
    _self.eyeCandyPool?.clear()
    _self.eyeCandyPool = null
    _self.scriptEyeCandy = null
    _self.spellEyeCandy = null
    _self.eyeCandyContent?.dispose()
    _self.spellEyeCandyContent?.dispose()
    _self.spellEyeCandyContent = null
    _self.itemSpellContent?.dispose()
    _self.itemSpellContent = null
    _self.spellGoalContent?.dispose()
    _self.spellGoalContent = null
    _self.progression?.clear()
    _self.equipment?.clear()
    _self.itemBirths?.clear()
    _self.itemBirths = null
    _self.projectileBirths?.clear()
    _self.projectileBirths = null
    _self.bloodBirths?.clear()
    _self.bloodBirths = null
    _self.bloodBirthContent = null
    _self._p_bloodAnimationServices = null
    _self.containerBirths?.clear()
    _self.containerBirths = null
    _self.nativeItemTransfers = null
    _self.namedItemTransfers = null
    _self.dialogueItemGifts = null
    _self.stockGeneration = null
    _self.nativeItemDiagnosticAudience?.clear()
    _self.nativeItemDiagnosticAudience = null
    _self.nativeItemAudiences = new WeakMap()
    _self.nativeItemDefinitions = []
    _self.nativeItemTemplateHashes.clear()
    _self.nativeFixedTemplateHashes.clear()
    _self.nativeGoldTemplateHash = null
    _self.nativeContainerDiagnosticAudience?.clear()
    _self.nativeContainerDiagnosticAudience = null
    _self.nativeContainerAudiences = new WeakMap()
    _self.nativeContainerDefinitions = []
    _self.nativeContainerTemplateHash = null
    _self.nativeBloodDiagnosticAudience?.clear()
    _self.nativeBloodDiagnosticAudience = null
    _self.nativeBloodAudiences = new WeakMap()
    _self.nativeBloodDefinitions = []
    _self.nativeBloodTemplateHash = null
    _self.itemBirthTerrains = null
    _self.runtimeReferences?.dispose()
    _self.runtimeReferences = null
    _self.tileScripts?.dispose()
    _self.tileScripts = null
    _self.sectorScripts?.dispose()
    _self.sectorScripts = null
    _self.followerNewSector?.dispose()
    _self.followerNewSector = null
    _self.positionTerrain?.dispose()
    _self.positionTerrain = null
    _self.objectLights?.dispose()
    _self.objectLights = null
    _self.objectLightSeeds?.dispose()
    _self.objectLightSeeds = null
    _self.townmaps?.dispose()
    _self.townmaps = null
    _self.travel?.dispose()
    _self.travel = null
    _self.critterTerrainState?.dispose()
    _self.critterTerrainState = null
    _self.groundReferences?.dispose()
    _self.groundReferences = null
    _self.groundSources = null
    _self.gold?.clear()
    _self.gold = null
    _self._p_npcHealingGrid = null
    _self._p_nativeTargetGoldGrid = null
    _self._p_nativeTargetGoldBootstrap = false
    if (_self._p_npcHealingSource) {
      _self._p_npcHealingSource.animation.dispose()
      _self._p_npcHealingSource.metadata.dispose()
      _self._p_npcHealingSource = null
    }
    _self.itemTransactions = null
    _self.inventoryRecipeContent = null
    _self.ammoBirthContent = null
    _self.projectileArtContent = null
    _self.containerBirthContent = null
    _self.inventoryRecipePrototypes = null
    _self.merchantBuyContent = null
    _self.groundOrder?.dispose()
    _self.groundOrder = null
    _self.ownership?.clear()
    _self.itemDisplay = null
    const manager = _self.world?.entityManager
    if (manager) {
      if (typeof manager.clearEntities === 'function') manager.clearEntities()
      else (manager.entities as Map<string, AuthorityEntity>).clear()
    }
    _self.world?.entityManager.dynamicEntities.clear()
    if (globals.AGate === _self.core) {
      if (_self.previousAGate === undefined) delete globals.AGate
      else globals.AGate = _self.previousAGate
      if (_self.previousLog === undefined) delete globals.lll
      else globals.lll = _self.previousLog
      if (_self.previousErrorLog === undefined) delete globals.lle
      else globals.lle = _self.previousErrorLog
    }
    if (startupError) throw startupError
  })()
}
