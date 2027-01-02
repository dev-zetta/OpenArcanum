import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  computePathAverageStepEuclidean,
  computeRuntimeLocomotionMetrics,
} from '../../../shared/character/RuntimeLocomotionCalculator'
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
import {
  evaluateMultiplayerModHandshake,
  parseMultiplayerModSummariesStrict,
} from '../../../shared/modules/MultiplayerModHandshake'
import {
  getOrCreateSocketSnapshotEncoder,
  resetSocketDeltaEncoders,
} from '../../../shared/network/SnapshotDeltaCodec'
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
import { UdpAuthorityServer } from '../../../shared/network/UdpAuthorityTransport'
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
import type Manager from '../../../shared/entity/Manager'
import type { InitialSpatialAcquisition } from '../../../shared/entity/Manager'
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
import type AuthorityOriginalPcMotion from '../AuthorityOriginalPcMotion'
import type { OriginalPcMotionFrameResult } from '../AuthorityOriginalPcMotion'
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
import type { AuthorityServer } from '../AuthorityServer'
import {
  ACTOR_ID,
  DEFAULT_STEP_DURATION_MS,
  PC_WALK_MAX_POINTS,
  PROTOCOL_VERSION,
  pcHasTravel,
  pcPrepareDraft,
  pcRelocationIdle,
  pcWalkBegin,
  pcWalkContinue,
  pcWalkFinish,
  pcWalkInterrupt,
  tokenMatches,
  type AttributeCommand,
  type BuyMerchantCommand,
  type ChatCommand,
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
  type EquipmentCommand,
  type ExamineCommand,
  type GroundCommand,
  type ItemUseCommand,
  type ModerationCommand,
  type MoveCommand,
  type Movement,
  type PartyAiDraft,
  type PendingUseKind,
  type PlainCommand,
  type ReplyCommand,
  type SellMerchantCommand,
  type TargetCommand,
  type TownmapCommand,
  type TransferCommand,
  type TravelCommand,
} from './support'

export function _m_preparePartyDraft(
  _self: AuthorityServer,
  party: PartySnapshot,
  draft: ScriptTransactionDraft,
  orders: readonly OriginalFollowerOrder[] = [],
): readonly PreparedScriptParticipant[] {
  const previous = _self.partyDrafts.get(draft)
  if (previous) {
    if (previous.socialPrepared) throw new Error('Party effects already prepared in this draft')
    previous.party = structuredClone(party)
    previous.orders = structuredClone(orders)
    previous.socialPrepared = true
    return []
  }
  const state: PartyAiDraft = {
    party: structuredClone(party),
    orders: structuredClone(orders),
    relocations: [],
    rotations: [],
    interruptions: [],
    interruptedIds: new Set(),
    socialPrepared: true,
  }
  _self.partyDrafts.set(draft, state)
  return [
    {
      apply() {
        if (!state.prepared) throw new Error('Party AI draft was not sealed')
        state.prepared.apply()
      },
      rollback() {
        state.prepared?.rollback()
      },
    },
  ]
}

export function _m_finalizePartyDraft(_self: AuthorityServer, draft: ScriptTransactionDraft): void {
  const state = _self.partyDrafts.get(draft)
  if (state && _self.gold?.hasPendingRegistrations(draft))
    throw Object.assign(
      new Error('Gold creation and party AI changes in one draft require a coordinated registration policy'),
      { code: 'UNSUPPORTED_OPERATION' },
    )
  if (state) {
    state.prepared = AuthorityAi.prepareWorldFollowers(
      _self.ais,
      state.party,
      _self.scripts.clockMs,
      state.relocations,
      state.orders,
      [],
      state.interruptions,
    )
    _self.appendSpatialMoves(draft, state.prepared.movementOperations)
  }
}

export function _m__p_supportsNativeTempleMap(_self: AuthorityServer, map: AuthorityMap): boolean {
  const town = _self._p_pcCombatFactory?.map,
    id = map.id
  return (
    !!town &&
    town.id === 'Arcanum1-024-fixed' &&
    !!_self.travel &&
    !_self._p_nativeCombatRuntime &&
    !_self.options.npcMotion &&
    !_self.options.npcAgenda &&
    (map === town || id === ORIGINAL_OVERLAY_TEMPLE_MAP) &&
    _self.maps.get(id!) === map
  )
}

export function _m_preparePartyTravel(
  _self: AuthorityServer,
  map: AuthorityMap,
  point: Position,
  off: Readonly<Record<string, boolean>>,
  draft?: ScriptTransactionDraft,
): PreparedScriptParticipant {
  const profileSpan = authorityProfile.begin('travel', 'Prepare map transition')
  try {
    const motion = _self.options.pcMotion ? _self.pcMotionOwner : null
    const from = _self.map,
      changesMap = map !== from
    const reviewMotionTravel = () => {
      if (
        !motion ||
        _self.pcMotionOwner !== motion ||
        _self.map !== from ||
        _self.movement ||
        !_self.sourceSpellWorld ||
        (changesMap && (!_self._p_supportsNativeTempleMap(from) || !_self._p_supportsNativeTempleMap(map)))
      )
        throw new Error('Controlled source PC travel requires an idle motion owner and a supported map')
      if (_self.originalSpellCasting?.hasPending()) throw new Error('Finish the queued cast before travelling')
      pcRelocationIdle.call(_self.sourceSpellWorld, _self.player, motion)
    }
    if (_self.options.pcMotion) reviewMotionTravel()
    // A suppressed request under a reserved native JMP never reaches placement;
    // its unrelated item effects retain their ordinary script transaction.
    if (draft && _self.ownership.hasPendingItemLifecycle(draft))
      throw new Error('Teleport and item destruction in one script transaction require a reviewed placement policy')
    const pending = draft ? _self.partyDrafts.get(draft) : undefined
    const party = pending?.party ?? _self.originalSocial?.party.snapshot()
    const ids = party ? travellingFollowers(party, ACTOR_ID) : []
    const entities = new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity]))
    const excluded = new Set(ids)
    const candidateMaps = new Map<string, AuthorityMap | null>(ids.map(id => [id, null]))
    for (const id of ids) {
      const entity = entities.get(id)
      if (
        !entity ||
        entity.map !== _self.map ||
        entity.base.type !== 'Npc' ||
        (_self.combat.has(id) && !_self.combat.isConscious(id))
      )
        throw new Error('Party member cannot use this travel transition')
    }
    const doors = new Map([..._self.doors.states].map(([id, state]) => [id, state.open]))
    const pendingOff = {
      ...Object.fromEntries(
        authorityEntities(_self.map).map(entity => [
          entity.sourcePath,
          entity.scriptOff ?? entity.base.flags.has('Off'),
        ]),
      ),
      ...off,
    }
    const arrivals = partyArrivalPositions(
      point,
      ids,
      target =>
        _self.checkpointLocationBlocked(...target, doors, pendingOff, new Map(), undefined, {}, map, candidateMaps) ||
        _self.ais.get(map.id!)!.isReserved(target, undefined, excluded),
    )
    const relocations = [...arrivals].map(([id, location]) => ({ id, mapId: map.id!, location }))
    const placements: PartyPlacementRow[] = [
      { entity: _self.player, destination: map, position: point },
      ...relocations.map(row => ({ entity: entities.get(row.id)!, destination: map, position: row.location })),
    ].map(row => {
      const sourceOffset = _self.ais.get(row.entity.map.id!)?.originalScreenOffset(row.entity.sourcePath)
      return sourceOffset ? { ...row, sourceOffset } : row
    })
    const physicalPlacement = preparePartyPlacement(placements)
    const placement = motion ? motion.prepareCenteredPlacement(physicalPlacement) : physicalPlacement
    if (draft) _self.appendSpatialMoves(draft, placement.movementOperations)
    // A native same-map placement keeps the installed Script/overlay
    // generation. The destination geometry and all actors stay in that world.
    const activation = motion && !changesMap ? undefined : _self.prepareActivation(map)
    const overlays = motion && changesMap ? _self.eyeCandyPool!.prepareMapActivation(physicalPlacement) : undefined
    // The current host commits relocation and its destination-derived state
    // together. Native cross-map type32 timing and destination script/display
    // delegates remain separate; checkpoint placement must not discover cells.
    const positionState = prepareAuthorityRelocationState(placements, {
      player: _self.player,
      terrain: _self.positionTerrain,
      townmaps: _self.townmaps,
    })
    // Social effects enlist one AI participant. Seal it after the teleport
    // contributes its relocations, rather than preparing conflicting registries.
    if (pending) pending.relocations = relocations
    const ai =
      !pending && party
        ? AuthorityAi.prepareWorldFollowers(_self.ais, party, _self.scripts.clockMs, relocations)
        : undefined
    if (draft && ai) _self.appendSpatialMoves(draft, ai.movementOperations)
    let references: PreparedAuthoritySpatialMoves | undefined
    if (!draft && _self.liveReferences) {
      const universe = _self.captureReferenceUniverse()
      try {
        const registry = _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
          pendingReferences = _self.liveReferences.prepareUniverse(registry, universe)
        try {
          const operations = [...placement.movementOperations, ...(ai?.movementOperations ?? [])].map(movement => ({
            kind: 'move' as const,
            movement,
          }))
          references = _self.prepareReferenceWorldCommit(pendingReferences, registry, {
            operations,
            ...(_self.spatialJournal
              ? {
                  links: _self.spatialJournal.prepare(operations, {
                    allocations: pendingReferences.allocations,
                    registry,
                  }),
                }
              : {}),
          })
        } catch (error) {
          pendingReferences.discard()
          throw error
        }
      } catch (error) {
        universe.dispose()
        throw error
      }
    }
    let applied = false,
      finished = false
    let referencesStarted = false
    return {
      rollbackBarrier: true,
      ...(motion
        ? {
            preflightApply() {
              reviewMotionTravel()
              placement.preflightApply()
              overlays?.preflightApply()
            },
          }
        : {}),
      apply() {
        if (applied || finished) throw new Error('Stale or replayed party travel transaction')
        try {
          if (motion) reviewMotionTravel()
          references?.preflightApply()
          placement.apply()
          activation?.apply()
          overlays?.apply()
          positionState.apply()
          ai?.apply()
          referencesStarted = !!references
          references?.apply()
          applied = true
        } catch (error) {
          finished = true
          if (referencesStarted) {
            references!.preflightRollback()
            references!.rollback()
            referencesStarted = false
          }
          references?.discard()
          // A retained destination-state cleanup fault must stop physical undo;
          // moving the actors back would invalidate those participants' guards.
          positionState.preflightRollback?.()
          ai?.rollback()
          positionState.rollback()
          overlays?.rollback()
          activation?.rollback()
          placement.rollback()
          throw error
        }
      },
      preflightRollback() {
        if (referencesStarted) references!.preflightRollback()
        // A failed apply may retain a sticky child-cleanup fault even though the
        // wrapper never reached applied=true. Preserve that barrier on retries.
        positionState.preflightRollback?.()
        overlays?.preflightRollback()
        if (motion && applied) placement.preflightRollback()
      },
      rollback() {
        if (referencesStarted) {
          references!.preflightRollback()
          references!.rollback()
          referencesStarted = false
        }
        positionState.preflightRollback?.()
        if (!applied) {
          finished = true
          return
        }
        ai?.rollback()
        positionState.rollback()
        overlays?.rollback()
        activation?.rollback()
        placement.rollback()
        applied = false
        finished = true
      },
      publish() {
        if (!applied || finished) throw new Error('Party travel is not committed')
        references?.publish()
        finished = true
      },
      discard() {
        references?.discard()
        positionState.discard?.()
      },
    }
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m__p_publishScriptedDialogues(_self: AuthorityServer, delivered: readonly Socket[]): void {
  for (const pending of _self._p_pendingScriptedDialogues.splice(0)) {
    const { socket, connection, owner, page } = pending
    if (
      !delivered.includes(socket) ||
      !_self._p_currentDialogueConnection(socket, connection) ||
      _self.world !== pending.world ||
      _self.map !== pending.map ||
      _self.scripts !== pending.scripts ||
      _self.player !== pending.actor ||
      _self.originalConversations !== owner ||
      _self.scriptEpoch !== pending.scriptEpoch ||
      _self.mapEpoch !== pending.mapEpoch ||
      !OriginalConversations.prototype.ownsScriptedPage.call(owner, socket, pending.actor, page)
    )
      continue
    owner.recordRevision(_self.mutationRevision)
    const event: ScriptedConversationEvent = {
      version: PROTOCOL_VERSION,
      connectionId: connection.id,
      sequence: ++connection.sequence,
      actorId: ACTOR_ID,
      mapId: _self.mapId,
      ...(_self.travel ? { mapEpoch: _self.mapEpoch } : {}),
      scriptEpoch: _self.scriptEpoch,
      revision: _self.revision,
      result: { ...page, journal: _self.conversations.journal(), character: _self.characterView() },
    }
    // The exact recipient's snapshot was enqueued above. No room/broadcast,
    // replay after reconnect, or public snapshot field carries this page.
    try {
      socket.emit('authority:scripted-conversation', event)
    } catch {
      _self.retireNativeItemAudience(socket)
    }
  }
}

export function _m__p_npcHealingEpochWrites(_self: AuthorityServer, mapEpoch: number, scriptEpoch: number): OwnWrite[] {
  const cohort = _self._p_npcHealingEpochs
  if (!_self._p_npcHealingQueue) {
    if (cohort) throw new Error('Unbound healing epoch cohort')
    return []
  }
  if (!cohort || cohort.mapEpoch !== _self.mapEpoch || cohort.scriptEpoch !== _self.scriptEpoch)
    throw new Error('Healing epoch cohort changed before activation')
  return [
    [cohort, 'mapEpoch', mapEpoch],
    [cohort, 'scriptEpoch', scriptEpoch],
  ]
}

export function _m_prepareActivation(_self: AuthorityServer, map: AuthorityMap): Transaction {
  if (_self._p_npcHealingQueue && map !== _self.map)
    throw new Error('Standalone healing profile does not support map travel')
  if (
    _self.options.pcMotion &&
    (!_self._p_supportsNativeTempleMap(_self.map) || !_self._p_supportsNativeTempleMap(map))
  )
    throw new Error('Controlled source PC travel does not support this map activation')
  const ai = _self.ais.get(map.id!)!,
    aiDoors = _self.aiDoorServices.get(map.id!)!
  if (!ai || !aiDoors || !_self.map.authorityWorld) throw new Error('Destination world services are absent')
  return prepareOwnWrites([
    [_self.map.authorityWorld, 'activeMap', map],
    [_self, 'map', map],
    [_self, 'mapId', map.id],
    [_self, 'ai', ai],
    [_self, 'aiDoors', aiDoors],
    [_self, 'companions', _self.companionsFor(ai)],
    [_self, 'mapEpoch', _self.mapEpoch + 1],
    [_self, 'scriptEpoch', _self.scriptEpoch + 1],
    ..._self._p_npcHealingEpochWrites(_self.mapEpoch + 1, _self.scriptEpoch + 1),
    [_self, 'scriptSequence', 0],
    [_self, 'scriptEffects', []],
    [
      _self,
      'lastCommand',
      _self.movement
        ? {
            ..._self.lastCommand,
            id: _self.movement.commandId,
            status: 'interrupted',
            code: 'MAP_CHANGED',
            message: 'World travel interrupted the previous approach',
          }
        : _self.lastCommand,
    ],
    [_self, 'movement', null],
    [_self, 'sourcePcMoveCommand', null],
  ])
}

export async function _m_start(_self: AuthorityServer) {
  if (_self.started || _self.stopped) throw new Error('Authority server cannot be started twice')
  try {
    await _self.loadWorld()
    _self.assertWorldLoading()
    _self.httpServer = http.createServer((_request, response) => {
      try {
        if (_self.soundSchemes?.serve(_request, response)) return
      } catch {
        response.writeHead(500)
        response.end()
        return
      }
      response.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
      response.end('Not found\n')
    })
    _self.io = new Server(_self.httpServer, {
      serveClient: false,
      maxHttpBufferSize: 4096,
      pingTimeout: AUTHORITY_HEARTBEAT_TIMEOUT_MS,
      transports: ['websocket', 'polling'],
    })
    if (_self.hostPolicy.masterServer) {
      _self._p_masterTicketVerifier = new MasterTicketVerifier({
        jwksEndpoint: _self.hostPolicy.masterServer.masterUrl,
        ...(_self.hostPolicy.masterServer.ticketIssuer ? { issuer: _self.hostPolicy.masterServer.ticketIssuer } : {}),
      })
    }
    const authenticateSocket = (socket: Socket, next: (err?: Error) => void) => {
      let code: string | undefined
      let message = 'Invalid local session token'
      const auth = socket.handshake.auth
      if (auth?.version !== PROTOCOL_VERSION) {
        code = 'VERSION_MISMATCH'
        message = 'Unsupported authority protocol version'
      } else if (_self.hostPolicy.manifestHash) {
        const parsedClientMods =
          auth?.activeMods !== undefined ? parseMultiplayerModSummariesStrict(auth.activeMods) : null
        const modHandshake = evaluateMultiplayerModHandshake({
          serverManifestHash: _self.hostPolicy.manifestHash,
          baseManifestHash: _self.hostPolicy.baseManifestHash ?? _self.moduleManifestHash,
          serverMods: _self.hostPolicy.activeMods,
          clientManifestHash: typeof auth?.manifestHash === 'string' ? auth.manifestHash : null,
          clientMods: parsedClientMods?.ok ? parsedClientMods.mods : undefined,
          clientModsMalformed: parsedClientMods !== null && !parsedClientMods.ok,
        })
        if (!modHandshake.compatible) {
          code = 'MANIFEST_MISMATCH'
          message = modHandshake.message
        }
      }
      if (code) {
        const error = Object.assign(new Error(message), { data: { code } })
        return next(error)
      }
      if (tokenMatches(auth.token, _self.ownerToken)) {
        socket.data.role = 'owner'
        socket.data.playerId = 'owner'
        socket.data.actorId = ACTOR_ID
        socket.data.displayName = auth.displayName
        _self._p_authenticatedDialogueOwners.add(socket)
      } else if (tokenMatches(auth.token, _self.observerToken)) {
        if (!_self.hostPolicy.allowObservers) {
          code = 'OBSERVERS_DISABLED'
          message = 'Observer connections are disabled by host policy'
        } else {
          socket.data.role = 'observer'
        }
      } else {
        let matchedPlayerId: string | undefined
        for (const [playerId, token] of _self.hostPolicy.playerTokens) {
          if (tokenMatches(auth.token, token)) {
            matchedPlayerId = playerId
            break
          }
        }
        if (matchedPlayerId) {
          if (_self.sessions.isBanned(matchedPlayerId, typeof auth.token === 'string' ? auth.token : undefined)) {
            code = 'BANNED'
            message = 'This player is banned from the server'
          } else if (_self.hostPolicy.maxPlayers <= 1) {
            code = 'MULTIPLAYER_DISABLED'
            message = 'This server only accepts the local owner session'
          } else {
            socket.data.role = 'player'
            socket.data.requestedPlayerId = matchedPlayerId
            socket.data.displayName = auth.displayName
          }
        } else if (_self.hostPolicy.maxPlayers > 1 && auth?.role === 'player') {
          const resumeToken = typeof auth.resumeToken === 'string' ? auth.resumeToken : undefined
          const masterPolicy = _self.hostPolicy.masterServer
          const rawMasterTicket = typeof auth.masterTicket === 'string' ? auth.masterTicket.trim() : ''
          if (_self.sessions.isBanned(undefined, resumeToken)) {
            code = 'BANNED'
            message = 'This player is banned from the server'
          } else if (_self.hostPolicy.passwordProtected && !_self.hostPolicy.verifyPassword(auth.password)) {
            code = 'INVALID_PASSWORD'
            message = 'Invalid server password'
          } else if (_self._p_masterTicketVerifier && (masterPolicy?.ticketsRequired || rawMasterTicket.length > 0)) {
            if (!rawMasterTicket) {
              code = 'INVALID_TICKET'
              message = 'A valid master server join ticket is required'
            } else {
              const verifier = _self._p_masterTicketVerifier
              void verifier
                .verifyTicket(rawMasterTicket, masterPolicy?.serverId)
                .then(verified => {
                  if (!verified) {
                    const error = Object.assign(new Error('Master server join ticket is invalid or expired'), {
                      data: { code: 'INVALID_TICKET' },
                    })
                    next(error)
                    return
                  }
                  socket.data.role = 'player'
                  socket.data.resumeToken = resumeToken
                  socket.data.masterAccountId = verified.accountId
                  socket.data.displayName = auth.displayName || verified.displayName
                  next()
                })
                .catch(() => {
                  const error = Object.assign(new Error('Master server join ticket verification failed'), {
                    data: { code: 'INVALID_TICKET' },
                  })
                  next(error)
                })
              return
            }
          } else {
            socket.data.role = 'player'
            socket.data.resumeToken = resumeToken
            socket.data.displayName = auth.displayName
          }
        } else {
          code = 'UNAUTHORIZED'
        }
      }
      if (code) {
        const error = Object.assign(new Error(message), { data: { code } })
        return next(error)
      }
      next()
    }
    _self.io.use(authenticateSocket)
    _self.io.on('connection', socket => _self.onConnection(socket))
    _self.udpServer = new UdpAuthorityServer({
      timeoutMs: AUTHORITY_HEARTBEAT_TIMEOUT_MS,
      lanInfoProvider: () => ({
        serverName: _self.hostPolicy.serverName,
        mapId: _self.mapId,
        players: _self.sessions?.activePlayerCount() ?? 0,
        capacity: _self.hostPolicy.maxPlayers,
        protocolVersion: PROTOCOL_VERSION,
      }),
    })
    _self.udpServer.use((peer, next) => authenticateSocket(peer as unknown as Socket, next))
    _self.udpServer.on('connection', peer => _self.onConnection(peer as unknown as Socket))
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        _self.httpServer.off('error', failed)
        _self.startupAbort.signal.removeEventListener('abort', cancelled)
      }
      const failed = (error: Error) => {
        cleanup()
        reject(error)
      }
      const cancelled = () => failed(new Error('Authority listener startup was cancelled'))
      _self.httpServer.once('error', failed)
      _self.startupAbort.signal.addEventListener('abort', cancelled, { once: true })
      if (_self.startupAbort.signal.aborted) return cancelled()
      _self.httpServer.listen(
        { port: _self.options.port, host: _self.hostPolicy.bindHost, signal: _self.startupAbort.signal },
        () => {
          cleanup()
          resolve()
        },
      )
    })
    _self.assertWorldLoading()
    _self.started = true
    _self.revision++
    _self.mutationRevision = _self.revision
    _self.scriptTickAt = performance.now()
    _self.timer = setInterval(() => {
      void _self.advanceSimulationAsync(performance.now()).catch(error => {
        console.error('Authoritative frame halted:', authorityFaultReasons(error))
        void _self.stop()
      })
    }, _self.options.tickMs)
    if (_self.options.pcMotion)
      console.info(
        _self._p_nativeCombatPolicy
          ? 'Experimental native combat: declared Source actors, native PC actions and paused action checkpoints'
          : 'Experimental source PC motion: Walk/Run; Walk interaction approaches; generator births enabled; retained AI active; dialogue interruption; paused idle Save/Load',
      )
    const port = (_self.httpServer.address() as AddressInfo).port
    const udpReady = await _self.udpServer.listen(_self.options.port || 0, _self.hostPolicy.bindHost)
    const connectHost =
      _self.hostPolicy.bindHost === '0.0.0.0'
        ? '127.0.0.1'
        : _self.hostPolicy.bindHost === '::'
          ? '[::1]'
          : _self.hostPolicy.bindHost
    const listenUrl = `http://${connectHost}:${port}`
    const masterPolicy = _self.hostPolicy.masterServer
    if (masterPolicy?.serverToken) {
      _self._p_masterPublisher = new MasterDirectoryPublisher({
        masterUrl: masterPolicy.masterUrl,
        serverToken: masterPolicy.serverToken,
        intervalMs: masterPolicy.heartbeatIntervalMs,
        heartbeat: () => {
          const players = _self.sessions?.activePlayerCount() ?? 0
          return {
            id: masterPolicy.serverId,
            arenaId: masterPolicy.arenaId,
            arenaName: masterPolicy.arenaName,
            name: _self.hostPolicy.serverName,
            region: masterPolicy.region,
            endpoint: masterPolicy.publicEndpoint ?? listenUrl,
            transport: 'socketio',
            gameVersion: masterPolicy.gameVersion,
            protocolVersion: PROTOCOL_VERSION,
            players,
            bots: 0,
            capacity: _self.hostPolicy.maxPlayers,
            state: players > 0 ? 'running' : 'waiting',
            privateSession: _self.hostPolicy.passwordProtected,
            ticketsRequired: masterPolicy.ticketsRequired,
            tags: masterPolicy.tags,
            metadata: {
              mapId: _self.mapId,
              moduleName: _self.moduleManifest?.name ?? masterPolicy.moduleName,
              manifestHash: _self.hostPolicy.manifestHash ?? _self.moduleManifestHash,
              activeMods: _self.hostPolicy.activeMods,
              isMapOnlyModStack:
                _self.hostPolicy.activeMods.length > 0 && _self.hostPolicy.activeMods.every(m => m.isMapOnly),
              allowObservers: _self.hostPolicy.allowObservers,
              pvpEnabled: _self.hostPolicy.pvpEnabled,
              friendlyFire: _self.hostPolicy.friendlyFire,
              combatMode: 'realtime',
            },
          }
        },
      })
      _self._p_masterPublisher.start()
    }
    return {
      host: _self.hostPolicy.bindHost,
      port,
      url: listenUrl,
      udpPort: udpReady.port,
      udpUrl: udpReady.url,
      version: PROTOCOL_VERSION,
      mapId: _self.mapId,
      ownerToken: _self.ownerToken,
      observerToken: _self.observerToken,
      ...(_self.hostPolicy.maxPlayers > 1
        ? {
            maxPlayers: _self.hostPolicy.maxPlayers,
            serverName: _self.hostPolicy.serverName,
            passwordProtected: _self.hostPolicy.passwordProtected,
            ...(_self.hostPolicy.manifestHash ? { manifestHash: _self.hostPolicy.manifestHash } : {}),
            ...(masterPolicy ? { masterServerId: masterPolicy.serverId } : {}),
          }
        : {}),
    }
  } catch (error) {
    await _self.stop()
    throw error
  }
}

export function _m_retireNativeItemAudience(_self: AuthorityServer, socket: Socket, rejectJoin?: () => void): void {
  _self._p_dialogueConnections.delete(socket)
  socket.data.joined = false
  _self.merchants?.retire(socket)
  _self.nativeItemAudiences.get(socket)?.clear()
  _self.nativeItemAudiences.delete(socket)
  _self.nativeContainerAudiences.get(socket)?.clear()
  _self.nativeContainerAudiences.delete(socket)
  _self.nativeBloodAudiences.get(socket)?.clear()
  _self.nativeBloodAudiences.delete(socket)
  // The rejection is queued before transport teardown; its own synchronous
  // enqueue failure cannot prevent retiring the failed connection.
  try {
    rejectJoin?.()
  } catch {
    /* connection-local acknowledgement failure */
  }
  try {
    socket.disconnect(true)
  } catch {
    /* connection-local transport teardown failure */
  }
}

export function _m_onConnection(_self: AuthorityServer, socket: Socket) {
  if (socket.data.role === 'owner') _self.soundOwners.add(socket)
  socket.data.joined = false
  socket.on('disconnect', () => {
    const disconnected = _self.sessions?.disconnectSocket(socket.id) ?? null
    if (disconnected) _self.gameplayRuntime?.onActorDisconnected(disconnected.actorId)
    else if (socket.data.role === 'owner') _self.gameplayRuntime?.onActorDisconnected(ACTOR_ID)
    _self._p_dialogueConnections.delete(socket)
    _self._p_authenticatedDialogueOwners.delete(socket)
    _self.soundOwners.delete(socket)
    _self.merchants?.retire(socket)
    try {
      _self.invalidateConversations(socket)
    } finally {
      _self.nativeItemAudiences.get(socket)?.clear()
      _self.nativeItemAudiences.delete(socket)
      _self.nativeContainerAudiences.get(socket)?.clear()
      _self.nativeContainerAudiences.delete(socket)
      _self.nativeBloodAudiences.get(socket)?.clear()
      _self.nativeBloodAudiences.delete(socket)
    }
    if (disconnected && disconnected.role === 'player' && !_self.stopped && _self.started) {
      _self.publish(false)
      _self._p_broadcastBetaSnapshots()
    }
  })
  socket.on('authority:join', (request: unknown, acknowledge: unknown) => {
    if (typeof acknowledge !== 'function') return
    if (_self.stopped || !_self.player) {
      acknowledge(_self.reject(null, 'SERVER_STOPPED', 'Authoritative server is stopping'))
      return
    }
    if (!record(request) || request.version !== PROTOCOL_VERSION) {
      acknowledge(_self.reject(null, 'VERSION_MISMATCH', 'Unsupported authority protocol version'))
      return
    }
    if (_self.hostPolicy.manifestHash && (request.manifestHash !== undefined || request.activeMods !== undefined)) {
      const parsedJoinMods =
        request.activeMods !== undefined ? parseMultiplayerModSummariesStrict(request.activeMods) : null
      const joinModCheck = evaluateMultiplayerModHandshake({
        serverManifestHash: _self.hostPolicy.manifestHash,
        baseManifestHash: _self.hostPolicy.baseManifestHash ?? _self.moduleManifestHash,
        serverMods: _self.hostPolicy.activeMods,
        clientManifestHash: typeof request.manifestHash === 'string' ? request.manifestHash : null,
        clientMods: parsedJoinMods?.ok ? parsedJoinMods.mods : undefined,
        clientModsMalformed: parsedJoinMods !== null && !parsedJoinMods.ok,
      })
      if (!joinModCheck.compatible) {
        acknowledge(_self.reject(null, 'MANIFEST_MISMATCH', joinModCheck.message))
        return
      }
    }
    _self._p_dialogueConnections.delete(socket)
    _self.merchants?.retire(socket)
    try {
      _self.invalidateConversations(socket)
    } catch (error) {
      acknowledge(_self.reject(null, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error)))
      return
    }

    let guestSession: { player: PlayerSessionRecord; resumed: boolean } | undefined
    if (socket.data.role === 'owner') {
      _self.sessions?.syncOwnerPose(
        _self.mapId,
        [_self.player.base.location.x, _self.player.base.location.y],
        _self.lastCommandId,
      )
      _self.sessions?.bindOwner(socket.id, request.displayName ?? socket.data.displayName)
      _self.gameplayRuntime?.onActorJoined(ACTOR_ID, request.displayName ?? socket.data.displayName)
    } else if (socket.data.role === 'player') {
      const admitted = _self.sessions.admitOrResumeGuest({
        socketId: socket.id,
        requestedPlayerId: socket.data.requestedPlayerId,
        resumeToken: request.resumeToken ?? socket.data.resumeToken,
        displayName: request.displayName ?? socket.data.displayName,
        defaultMapId: _self.mapId,
        spawnLocation: [_self.player.base.location.x, _self.player.base.location.y],
      })
      if (!admitted.ok) {
        acknowledge(_self.reject(null, admitted.code, admitted.message))
        return
      }
      socket.data.playerId = admitted.player.playerId
      socket.data.actorId = admitted.player.actorId
      _self.gameplayRuntime?.onActorJoined(admitted.player.actorId, admitted.player.displayName)
      guestSession = { player: admitted.player, resumed: admitted.resumed }
    }

    let snapshot: ReturnType<AuthorityServer['getSnapshot']>
    try {
      snapshot = _self.getSnapshot(socket)
    } catch (error) {
      if (guestSession) _self.sessions.disconnectSocket(socket.id)
      if (
        !(error instanceof NativeItemAudienceLimitError) &&
        !(error instanceof NativeContainerAudienceLimitError) &&
        !(error instanceof NativeBloodAudienceLimitError)
      )
        throw error
      _self.retireNativeItemAudience(socket, () =>
        acknowledge(_self.reject(null, error.code, 'This connection exceeded its native object identity budget')),
      )
      return
    }
    socket.data.joined = true
    try {
      const isRegisteredSocket =
        _self.io?.sockets?.sockets?.get(socket.id) === socket ||
        (_self.udpServer?.getSocket(socket.id) as unknown) === socket
      const connection =
        _self._p_authenticatedDialogueOwners.has(socket) && isRegisteredSocket
          ? { id: randomBytes(16).toString('hex'), sequence: 0 }
          : undefined
      if (connection) _self._p_dialogueConnections.set(socket, connection)
      socket.join('authority:joined')
      if (socket.data.role === 'owner') socket.join('authority:owner')
      if (socket.data.role === 'owner' || socket.data.role === 'player') socket.join('authority:players')
      resetSocketDeltaEncoders(socket)
      if (snapshot) {
        getOrCreateSocketSnapshotEncoder(socket).seedBaseline(snapshot as unknown as Record<string, unknown>)
      }
      if (guestSession) {
        acknowledge({
          ok: true,
          version: PROTOCOL_VERSION,
          role: 'player',
          playerId: guestSession.player.playerId,
          actorId: guestSession.player.actorId,
          resumeToken: guestSession.player.resumeToken,
          resumed: guestSession.resumed,
          mapId: guestSession.player.mapId,
          nextCommandId: guestSession.player.lastCommandId + 1,
          snapshot,
          ...(_self.hostPolicy.maxPlayers > 1 ? { chatHistory: _self.sessions.recentChat() } : {}),
        })
        _self.publish(false)
        _self._p_broadcastBetaSnapshots()
      } else {
        acknowledge({
          ok: true,
          version: PROTOCOL_VERSION,
          role: socket.data.role,
          mapId: _self.mapId,
          actorId: ACTOR_ID,
          nextCommandId: _self.lastCommandId + 1,
          snapshot,
          ...(connection ? { conversationConnectionId: connection.id } : {}),
          ...(_self.hostPolicy.maxPlayers > 1 ? { playerId: 'owner', chatHistory: _self.sessions.recentChat() } : {}),
        })
      }
    } catch {
      if (guestSession) _self.sessions.disconnectSocket(socket.id)
      _self.retireNativeItemAudience(socket)
    }
  })
  let lastResyncAtMs = 0
  socket.on('authority:resync-request', () => {
    if (!socket.data?.joined || _self.stopped) return
    const now = performance.now()
    if (now - lastResyncAtMs < 1000) return
    lastResyncAtMs = now
    resetSocketDeltaEncoders(socket)
    try {
      const fresh = _self.getSnapshot(socket)
      if (fresh) {
        const baselineFrame = getOrCreateSocketSnapshotEncoder(socket).encode(
          fresh as unknown as Record<string, unknown>,
          true,
        )
        socket.emit('authority:snapshot', baselineFrame)
      }
      _self._p_broadcastBetaSnapshots()
    } catch {
      /* ignore disconnected or retired audience */
    }
  })
  socket.on('authority:command', async (command: unknown, acknowledge: unknown) => {
    if (typeof acknowledge !== 'function') return
    let result
    try {
      result = await _self.command(socket, command)
    } catch (error) {
      console.error('Authority command failed:', errorMessage(error))
      result = _self.reject(
        record(command) ? command.id : undefined,
        'INTERNAL_ERROR',
        'Host could not process command',
      )
    }
    acknowledge(result)
  })
}

export function _m__p_commandNow(_self: AuthorityServer, socket: CommandSocket, input: unknown) {
  const result = _self.dispatchCommand(socket, input)
  const stamp = <T extends object>(value: T) => {
    if (_self.options.pcMotion)
      try {
        _self.assertHealthyWorld()
      } catch (error) {
        // Private action services may retain a committed result while reporting
        // delivery faults. Never turn a sticky source-world failure into an ACK.
        void _self.stop()
        return _self.reject(
          record(input) ? input.id : undefined,
          errorCode(_self.worldFault) === 'USE_COMMITTED' ? 'USE_COMMITTED' : 'WORLD_FAILED',
          errorMessage(error),
        )
      }
    return _self.travel ? { ...value, mapId: _self.mapId, mapEpoch: _self.mapEpoch } : value
  }
  return result instanceof Promise ? result.then(value => stamp(value)) : stamp(result)
}

export function _m_dispatchCommand(_self: AuthorityServer, socket: CommandSocket, input: unknown) {
  const profileSpan = authorityProfile.begin('commands', 'Dispatch command')
  try {
    const raw = record(input) ? input : {}
    if (_self.stopped) return _self.reject(raw.id, 'SERVER_STOPPED', 'The local server has stopped')
    if (!socket.data.joined)
      return _self.reject(raw.id, 'NOT_JOINED', 'Join the local session before submitting a command')
    if (!record(input) || raw.version !== PROTOCOL_VERSION)
      return _self.reject(raw.id, 'VERSION_MISMATCH', 'Unsupported authority protocol version')
    if (socket.data.role === 'player') {
      return _self._p_dispatchGuestCommand(socket, raw)
    }
    if (socket.data.role !== 'owner' || raw.actorId !== ACTOR_ID) {
      return _self.reject(raw.id, 'FORBIDDEN', 'This session cannot control that actor')
    }
    if (isBetaCommandType(raw.type)) {
      if (!integer(raw.id) || raw.id < 1) {
        return _self.reject(raw.id, 'INVALID_COMMAND', 'Expected a positive integer command id')
      }
      if (_self.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) {
        return _self.reject(raw.id, 'INVALID_COMMAND', 'Expected a valid mapEpoch')
      }
      if (raw.id <= _self.lastCommandId)
        return _self.reject(raw.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
      _self.lastCommandId = raw.id
      if (_self.travel && raw.mapEpoch !== _self.mapEpoch)
        return _self.reject(raw.id, 'STALE_MAP', 'The active map changed; use the current map snapshot')
      if (_self.checkpointBusy) return _self.reject(raw.id, 'BUSY', 'A checkpoint operation is already in progress')
      try {
        _self.assertHealthyWorld()
      } catch (error) {
        return _self.reject(raw.id, 'WORLD_FAILED', errorMessage(error))
      }
      return _self._p_executeBetaCommand(
        ACTOR_ID,
        _self.mapId,
        [_self.player.base.location.x, _self.player.base.location.y],
        raw.id,
        raw,
      )
    }
    const travel = raw.type === 'travel'
    const move = raw.type === 'move'
    const use = raw.type === 'use'
    const itemUse = raw.type === 'use-item'
    const inspect = raw.type === 'inspect'
    const examine = raw.type === 'examine'
    const take = raw.type === 'take'
    const put = raw.type === 'put'
    const takeAll = raw.type === 'take-all'
    const transfer = take || put || takeAll
    const drop = raw.type === 'drop',
      pickup = raw.type === 'pickup',
      groundTransfer = drop || pickup
    const companions = raw.type === 'companions',
      companionOrder = raw.type === 'companion-order'
    const inventory = raw.type === 'inventory'
    const talk = raw.type === 'talk',
      reply = raw.type === 'reply',
      closeConversation = raw.type === 'close-conversation',
      closeMerchant = raw.type === 'close-merchant',
      buyMerchant = raw.type === 'buy-merchant',
      sellMerchant = raw.type === 'sell-merchant',
      journal = raw.type === 'journal'
    const townmap = raw.type === 'townmap'
    const schematics = raw.type === 'schematics',
      craft = raw.type === 'craft'
    const character = raw.type === 'character' || schematics
    const creation = raw.type === 'creation',
      previewCharacter = raw.type === 'preview-character',
      createCharacter = raw.type === 'create-character'
    const creationIntention = creation || previewCharacter || createCharacter
    const purchase =
      raw.type === 'buy-attribute' || raw.type === 'buy-skill' || raw.type === 'learn-discipline' || craft
    const equip = raw.type === 'equip',
      unequip = raw.type === 'unequip',
      combatMode = raw.type === 'combat-mode'
    const equipment = equip || unequip || combatMode
    const combat = raw.type === 'combat',
      attack = raw.type === 'attack',
      cancelAttack = raw.type === 'cancel-attack',
      combatAction = attack || cancelAttack
    const sourceCombatAction = combatAction && _self._p_usesNativePcCombat()
    const sourceCombatLifetime =
      sourceCombatAction || Boolean(combatMode && _self.options.pcMotion && _self.sourceSpellWorld)
    const sourceEquipment = (equip || unequip) && _self._p_sourceDaggerEquipment
    const checkpoint = raw.type === 'save' || raw.type === 'load'
    const listSaves = raw.type === 'list-saves'
    const deleteSave = raw.type === 'delete-save'
    const betaState = raw.type === 'beta-state'
    const chat = raw.type === 'chat'
    const moderation = raw.type === 'kick-player' || raw.type === 'ban-player'
    const pause = raw.type === 'pause' || raw.type === 'resume'
    const allowed = [
      'version',
      'id',
      'actorId',
      'type',
      ...(_self.travel ? ['mapEpoch'] : []),
      ...(checkpoint && Object.hasOwn(raw, 'slot')
        ? ['slot']
        : deleteSave
          ? ['slot']
          : chat
            ? ['channel', 'text']
            : moderation
              ? ['playerId']
              : itemUse
                ? ['itemId', 'targetId', 'expectedRevision', 'scriptEpoch']
                : examine
                  ? ['targetId', 'scriptEpoch']
                  : townmap
                    ? Object.hasOwn(raw, 'townmapId')
                      ? ['townmapId']
                      : []
                    : travel
                      ? ['targetId', 'expectedRevision']
                      : attack
                        ? ['targetId', 'expectedRevision', ...(sourceCombatLifetime ? ['scriptEpoch'] : [])]
                        : cancelAttack
                          ? ['expectedRevision', ...(sourceCombatLifetime ? ['scriptEpoch'] : [])]
                          : equip
                            ? ['itemId', 'slot', 'expectedRevision']
                            : unequip
                              ? ['slot', 'expectedRevision']
                              : combatMode
                                ? ['enabled', 'expectedRevision', ...(sourceCombatLifetime ? ['scriptEpoch'] : [])]
                                : companionOrder
                                  ? ['targetId', 'order', 'expectedRevision']
                                  : move
                                    ? ['target', ...(Object.hasOwn(raw, 'runRequested') ? ['runRequested'] : [])]
                                    : drop
                                      ? [
                                          'itemId',
                                          'expectedRevision',
                                          ...(Object.hasOwn(raw, 'quantity') ? ['quantity'] : []),
                                        ]
                                      : pickup
                                        ? ['targetId', 'expectedRevision']
                                        : takeAll
                                          ? ['targetId', 'expectedRevision']
                                          : transfer
                                            ? ['targetId', 'itemId', 'expectedRevision']
                                            : buyMerchant || sellMerchant
                                              ? ['targetId', 'sessionId', 'offerId', 'expectedRevision']
                                              : closeMerchant
                                                ? ['targetId', 'sessionId']
                                                : closeConversation
                                                  ? ['targetId', 'conversationId']
                                                  : reply
                                                    ? ['targetId', 'conversationId', 'optionId', 'expectedRevision']
                                                    : craft
                                                      ? ['schematicId', 'expectedRevision', 'scriptEpoch']
                                                      : purchase
                                                        ? [
                                                            raw.type === 'buy-skill'
                                                              ? 'skillId'
                                                              : raw.type === 'learn-discipline'
                                                                ? 'disciplineId'
                                                                : 'statId',
                                                            'expectedRevision',
                                                          ]
                                                        : createCharacter
                                                          ? ['build', 'expectedRevision']
                                                          : previewCharacter
                                                            ? ['build']
                                                            : use || inspect || talk
                                                              ? ['targetId']
                                                              : []),
    ]
    if (
      (!creationIntention &&
        !travel &&
        !move &&
        !use &&
        !itemUse &&
        !inspect &&
        !examine &&
        !transfer &&
        !groundTransfer &&
        !inventory &&
        !checkpoint &&
        !listSaves &&
        !deleteSave &&
        !betaState &&
        !chat &&
        !moderation &&
        !pause &&
        !talk &&
        !reply &&
        !closeConversation &&
        !closeMerchant &&
        !buyMerchant &&
        !sellMerchant &&
        !journal &&
        !townmap &&
        !character &&
        !purchase &&
        !companions &&
        !companionOrder &&
        !equipment &&
        !combat &&
        !combatAction) ||
      !integer(raw.id) ||
      raw.id < 1 ||
      (((checkpoint && Object.hasOwn(raw, 'slot')) || deleteSave) && !isValidCheckpointSlot(raw.slot)) ||
      (chat && ((raw.channel !== 'party' && raw.channel !== 'global') || validateChatText(raw.text) === null)) ||
      (moderation && (typeof raw.playerId !== 'string' || !raw.playerId || raw.playerId.length > 64)) ||
      (itemUse &&
        (typeof raw.itemId !== 'string' ||
          !raw.itemId ||
          raw.itemId.length > 1024 ||
          typeof raw.targetId !== 'string' ||
          !raw.targetId ||
          raw.targetId.length > 1024 ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0 ||
          !integer(raw.scriptEpoch) ||
          raw.scriptEpoch < 1)) ||
      (examine &&
        (!integer(raw.scriptEpoch) ||
          raw.scriptEpoch < 1 ||
          (raw.targetId !== null &&
            (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024)))) ||
      (townmap &&
        Object.hasOwn(raw, 'townmapId') &&
        (!integer(raw.townmapId) ||
          raw.townmapId === 0 ||
          raw.townmapId < -0x80000000 ||
          raw.townmapId > 0x7fffffff)) ||
      (move &&
        (!Array.isArray(raw.target) ||
          raw.target.length !== 2 ||
          !raw.target.every(Number.isSafeInteger) ||
          (Object.hasOwn(raw, 'runRequested') && typeof raw.runRequested !== 'boolean'))) ||
      ((travel ||
        use ||
        inspect ||
        transfer ||
        pickup ||
        talk ||
        reply ||
        closeConversation ||
        closeMerchant ||
        buyMerchant ||
        sellMerchant ||
        companionOrder ||
        attack) &&
        (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024)) ||
      ((closeMerchant || buyMerchant || sellMerchant) &&
        (typeof raw.sessionId !== 'string' ||
          !/^[a-f0-9]{32}:[1-9]\d*$/.test(raw.sessionId) ||
          raw.sessionId.length > 128)) ||
      ((buyMerchant || sellMerchant) &&
        (typeof raw.offerId !== 'string' ||
          !/^[a-f0-9]{32}$/.test(raw.offerId) ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0)) ||
      (closeConversation &&
        (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128)) ||
      (reply &&
        (typeof raw.conversationId !== 'string' ||
          !raw.conversationId ||
          raw.conversationId.length > 128 ||
          typeof raw.optionId !== 'string' ||
          !raw.optionId ||
          raw.optionId.length > 128 ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0)) ||
      (companionOrder &&
        (!COMPANION_ORDERS.some(order => order === raw.order) ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0)) ||
      (craft &&
        (!integer(raw.schematicId) ||
          raw.schematicId < 2000 ||
          raw.schematicId >= 6000 ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0 ||
          !integer(raw.scriptEpoch) ||
          raw.scriptEpoch < 1)) ||
      (purchase &&
        !craft &&
        (!(raw.type === 'buy-skill'
          ? isCharacterSkillId(raw.skillId)
          : raw.type === 'learn-discipline'
            ? isTechnicalDisciplineId(raw.disciplineId)
            : ATTRIBUTE_IDS.some(id => id === raw.statId)) ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0)) ||
      (createCharacter && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
      ((travel || equipment || combatAction) && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
      (sourceCombatLifetime && (!integer(raw.scriptEpoch) || raw.scriptEpoch < 1)) ||
      ((equip || unequip) && !isEquipmentSlot(raw.slot)) ||
      (equip && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
      (combatMode && typeof raw.enabled !== 'boolean') ||
      (drop && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
      (drop &&
        Object.hasOwn(raw, 'quantity') &&
        (!integer(raw.quantity) || raw.quantity < 1 || raw.quantity > 0x7fffffff)) ||
      (groundTransfer && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
      (transfer &&
        ((!takeAll && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
          !integer(raw.expectedRevision) ||
          raw.expectedRevision < 0)) ||
      (_self.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) ||
      !exactKeys(raw, allowed)
    ) {
      return _self.reject(
        raw.id,
        'INVALID_COMMAND',
        'Expected a supported intention with a positive integer id and its exact fields',
      )
    }
    // The exact intention-specific fields above have now been validated.
    const command = raw as unknown as Command
    if (command.id <= _self.lastCommandId)
      return _self.reject(command.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
    _self.lastCommandId = command.id
    if (_self.travel && command.mapEpoch !== _self.mapEpoch)
      return _self.reject(command.id, 'STALE_MAP', 'The active map changed; use the current map snapshot')
    if (examine && (command as ExamineCommand).scriptEpoch !== _self.scriptEpoch)
      return _self.reject(command.id, 'STALE_SCRIPT_EPOCH', 'The world was restored; select the object again')
    if (itemUse && (command as ItemUseCommand).scriptEpoch !== _self.scriptEpoch)
      return _self.reject(
        command.id,
        'STALE_SCRIPT_EPOCH',
        'The world was restored; refresh inventory before using an item',
      )
    if (sourceCombatLifetime && (command as CombatCommand).scriptEpoch !== _self.scriptEpoch)
      return _self.reject(
        command.id,
        'STALE_SCRIPT_EPOCH',
        'The world was restored; refresh combat before issuing another intention',
      )
    if (craft && (command as CraftCommand).scriptEpoch !== _self.scriptEpoch)
      return _self.reject(
        command.id,
        'STALE_SCRIPT_EPOCH',
        'The world was restored; refresh schematics before crafting',
      )
    if (craft && !_self.currentRevision((command as CraftCommand).expectedRevision))
      return _self.reject(command.id, 'STALE_REVISION', 'Refresh schematics before combining items')
    if (_self.checkpointBusy) return _self.reject(command.id, 'BUSY', 'A checkpoint operation is already in progress')
    try {
      _self.assertHealthyWorld()
    } catch (error) {
      return _self.reject(command.id, 'WORLD_FAILED', errorMessage(error))
    }
    if (examine && (command as ExamineCommand).targetId === null) return _self.examineObject(command as ExamineCommand)
    if (chat) return _self._p_handleChat(_self.sessions.owner, command as ChatCommand)
    if (moderation) return _self._p_handleModeration(command as ModerationCommand)
    if (listSaves) return _self._p_listSaves(command as PlainCommand)
    if (deleteSave) return _self._p_deleteSave(command as DeleteSaveCommand)
    if (betaState) {
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id: command.id,
        actorId: ACTOR_ID,
        status: 'completed',
        result: { kind: 'beta-state', actor: _self.actorStates.snapshotFor(ACTOR_ID) },
        revision: _self.revision,
      }
    }
    if (
      _self.options.pcMotion &&
      !((itemUse || combatMode || sourceCombatAction || sourceEquipment) && _self.sourceSpellWorld) &&
      !move &&
      !use &&
      !inspect &&
      !examine &&
      !talk &&
      !reply &&
      !closeConversation &&
      !closeMerchant &&
      !buyMerchant &&
      !sellMerchant &&
      !transfer &&
      !groundTransfer &&
      !inventory &&
      !journal &&
      !townmap &&
      !character &&
      !purchase &&
      !companions &&
      !combat &&
      !pause &&
      !checkpoint
    ) {
      if (_self.movement) return _self.reject(command.id, 'BUSY', 'The actor is already moving')
      return _self.reject(
        command.id,
        'UNSUPPORTED_PC_MOTION_ACTION',
        'This experimental source movement world supports Walk/Run, Walk interaction approaches, idle object/inventory/dialogue actions and skill advancement, paused idle Save/Load, idle in-range native Salve Use, read-only panes and pause; item approaches and other actions are unavailable',
      )
    }
    if (closeMerchant) return _self.closeMerchant(socket, command as CloseMerchantCommand)
    if (_self.progression.creationRequired && !creationIntention && !character && command.type !== 'load')
      return _self.reject(command.id, 'CREATION_REQUIRED', 'Create a character before entering the world')
    if (createCharacter && _self.originalSpellCasting?.hasPending())
      return _self.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before changing character state')
    if (creationIntention) return _self.characterCreation(command as CreationCommand | PlainCommand)
    if (pause) return _self.setPausedAsync(command as PlainCommand)
    // This owned real-time cast retains one actor context until its queued
    // goal finishes. Keep equipment, skills, travel and other owner mutations
    // from invalidating that context between admission and Begin. Read-only
    // panes, pause and atomic checkpoints remain available. Object Examine
    // runs scripts and is an action; null-target pane clearing returned above.
    if (
      _self.originalSpellCasting?.hasPending() &&
      !checkpoint &&
      !inventory &&
      !journal &&
      !townmap &&
      !character &&
      !companions &&
      !combat
    ) {
      return _self.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before another action')
    }
    if (
      _self.paused &&
      !closeConversation &&
      !checkpoint &&
      !inventory &&
      !journal &&
      !townmap &&
      !character &&
      !companions &&
      !combat
    )
      return _self.reject(command.id, 'PAUSED', 'The local game is paused')
    const interruptsActiveMovement =
      !_self.options.pcMotion && (move || use || travel || talk || pickup || combat || combatAction)
    if (
      _self.movement &&
      !townmap &&
      !interruptsActiveMovement &&
      !(_self.movement.pendingAttack && (combat || cancelAttack))
    )
      return _self.reject(command.id, 'BUSY', 'The actor is already moving')
    if (
      _self.sourceSpellWorld &&
      !move &&
      !checkpoint &&
      !inventory &&
      !journal &&
      !townmap &&
      !character &&
      !companions &&
      !combat &&
      readAuthorityOriginalSourcePcMoveStatus(_self.sourceSpellWorld, _self.player).length
    )
      return _self.reject(command.id, 'BUSY', 'The actor is already moving')
    const canInterruptCombatWindup =
      !_self.options.pcMotion &&
      (move || use || travel || talk || pickup || combatAction) &&
      Boolean(_self.combat?.canCancelAction(ACTOR_ID))
    if (
      !closeConversation &&
      !checkpoint &&
      !inventory &&
      !journal &&
      !townmap &&
      !character &&
      !companions &&
      !combat &&
      !combatAction &&
      !canInterruptCombatWindup &&
      _self.combat &&
      (!_self.combat.canAct(ACTOR_ID) || _self.combat.isBusy(ACTOR_ID))
    )
      return _self.reject(command.id, 'COMBAT_BUSY', 'The actor cannot do that during this combat action')
    if (examine) return _self.examineObject(command as ExamineCommand)
    // A successful mutation must also be projectable. Validate immutable gear
    // bindings before committing ownership, script, pose or companion changes;
    // equipment annotations in the private ACK must not fault after a transfer.
    if (!checkpoint && !inventory && !journal && !townmap && !character && !companions && !purchase) {
      try {
        _self.equipment?.validateCurrent()
      } catch (failure) {
        // Existing inventory, lock and conversation validators retain their
        // own failure semantics when unrelated ownership/build data is bad.
        // A bound gear fault itself must fail before any mutation commits.
        const code = errorCode(failure)
        if (code !== undefined && code !== 'PROGRESSION_UNAVAILABLE') {
          return _self.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Equipment content could not be safely verified')
        }
      }
    }
    // Original dialogue close can stage source effects and must succeed before
    // character/ownership/placement changes. Owned conversations retain their
    // turn on rejected intentions and are invalidated by successful mutations.
    if (
      !talk &&
      !reply &&
      !closeConversation &&
      !buyMerchant &&
      !sellMerchant &&
      !character &&
      !inventory &&
      !journal &&
      !townmap &&
      !companions &&
      !combat
    ) {
      try {
        _self.originalConversations?.invalidate()
        _self.merchants?.invalidate()
      } catch (error) {
        return _self.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error))
      }
    }
    if (checkpoint) return _self.checkpoint(command as PlainCommand)
    if (buyMerchant) return _self.buyMerchant(socket, command as BuyMerchantCommand)
    if (sellMerchant) return _self.sellMerchant(socket, command as SellMerchantCommand)
    if (combat) return _self.inspectCombat(command)
    if (combatAction) return _self.changeCombat(command as CombatCommand)
    if (companions) return _self.inspectCompanions(command)
    if (companionOrder) return _self.orderCompanion(command as CompanionOrderCommand)
    if (inventory) return _self.inspectInventory(command)
    if (journal) return _self.inspectJournal(command)
    if (townmap) return _self.inspectTownmap(command as TownmapCommand)
    if (character) return schematics ? _self.inspectSchematics(command) : _self.inspectCharacter(command)
    if (purchase)
      return command.type === 'craft'
        ? _self.craftSchematic(command)
        : command.type === 'learn-discipline'
          ? _self.buyTechnical(command)
          : command.type === 'buy-skill'
            ? _self.buySkill(command)
            : _self.buyAttribute(command as AttributeCommand)
    if (equipment) return _self.changeEquipment(command as EquipmentCommand)
    if (itemUse) return _self.useHeldItem(command as ItemUseCommand)
    if (talk || reply || closeConversation)
      return _self.converse(socket, command as TargetCommand | ReplyCommand | CloseConversationCommand)
    if (groundTransfer) return _self.transferGroundItem(command as GroundCommand)
    if (transfer) return _self.transferItem(command as TransferCommand)
    if (inspect) return _self.inspectContainer(command as TargetCommand)
    if (travel) return _self.travelToExit(command as TravelCommand)
    if (use) return _self.useTarget(command as TargetCommand)
    return _self.beginMove(command, (command as MoveCommand).target)
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_travelToExit(_self: AuthorityServer, command: TravelCommand) {
  const profileSpan = authorityProfile.begin('travel', 'Travel to exit')
  try {
    if (!_self.travel || !_self.currentRevision(command.expectedRevision))
      return _self.reject(
        command.id,
        _self.travel ? 'STALE_REVISION' : 'TRAVEL_UNAVAILABLE',
        'Refresh the active map before travelling',
      )
    const exit = _self.travel.target(command.targetId)
    if (!exit) return _self.reject(command.id, 'UNKNOWN_TARGET', 'This exit is not on the active map')
    return _self.beginMove(command, [...exit.location], exit.id)
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_activateExit(_self: AuthorityServer, id: string) {
  const exit = _self.travel?.target(id)
  if (!exit) throw new Error('Exit is no longer on this map')
  const transaction = _self.travel!.prepareExit(exit)
  try {
    transaction.apply()
  } catch (error) {
    transaction.discard?.()
    throw error
  }
  try {
    transaction.publish?.()
  } finally {
    transaction.discard?.()
  }
  _self.finishExit(id)
}

export function computeAuthoritativePlayerStepMs(
  _self: AuthorityServer,
  path: readonly (readonly [number, number])[],
): number {
  // Preserve explicit test-fixture stepDurationMs (e.g. 1000ms or custom Movement.json)
  // when not running an .oamod gameplay world.
  if (_self.assetLoader.oamodArchives.length === 0 || _self.stepDurationMs > 650) {
    return _self.stepDurationMs
  }
  const rawActor = _self.gameplayRuntime?.actorStates.get(ACTOR_ID)
  const str = Math.max(1, rawActor?.attributes?.strength ?? 8)
  const maxCarry = Math.max(100, str * 250)
  const carriedWeight = (rawActor?.inventory ?? []).reduce(
    (sum, item) => sum + Math.max(0, Number((item as { weight?: number }).weight ?? 10)) * Math.max(1, item.quantity ?? 1),
    0,
  )
  const metrics = computeRuntimeLocomotionMetrics({
    dexterity: rawActor?.attributes?.dexterity ?? 8,
    strength: str,
    carriedWeight,
    maxCarryCapacity: maxCarry,
    raceOrSpecies: rawActor?.race ?? 'Human',
    runRequested: _self.betaRunMode,
    fatiguePoints: rawActor?.fatiguePoints ?? 10,
    unconscious: rawActor?.unconscious ?? false,
    prowling: rawActor?.prowling ?? false,
    prowlTraining: rawActor?.skills?.prowling?.training ?? 'none',
    maintainedSpellIds: (rawActor?.maintainedSpells ?? []).map(s => s.spellId),
    equippedItemNames: (rawActor?.inventory ?? []).map(i => i.name),
  })
  const avgStepEuclid = computePathAverageStepEuclidean(path)
  return Math.max(80, Math.round(metrics.msPerEuclideanTile * avgStepEuclid))
}

export function cancelUncommittedCombatWindup(_self: AuthorityServer): boolean {
  if (_self.options.pcMotion || !_self.combat?.canCancelAction(ACTOR_ID)) return false
  const cancelTx = _self.combat.cancel(ACTOR_ID)
  cancelTx.apply()
  cancelTx.publish()
  cancelTx.discard()
  return true
}

function unwalkedTurnBasedSteps(
  _self: AuthorityServer,
  prevMove: AuthorityServer['movement'],
  committedExtraStep = false,
): { apRefund: number; ftRefund: number } {
  if (!prevMove || prevMove.tbRound === undefined) return { apRefund: 0, ftRefund: 0 }
  const scheduler = _self.gameplayRuntime?._combatScheduler
  const snap = scheduler?.snapshot()
  const activeTurn = scheduler?.activeActor()
  if (!scheduler || !snap?.active || snap.mode === 'real-time' || snap.round !== prevMove.tbRound) {
    return { apRefund: 0, ftRefund: 0 }
  }
  if (!activeTurn || activeTurn.actorId !== ACTOR_ID) return { apRefund: 0, ftRefund: 0 }
  const totalSteps = Math.max(0, prevMove.path.length - 1)
  const walkedSteps = Math.min(totalSteps, prevMove.index + (committedExtraStep ? 1 : 0))
  const unwalkedSteps = Math.max(0, totalSteps - walkedSteps)
  if (unwalkedSteps <= 0) return { apRefund: 0, ftRefund: 0 }
  return {
    apRefund: unwalkedSteps * (prevMove.tbApPerStep ?? 0),
    ftRefund: unwalkedSteps * (prevMove.tbFatiguePerStep ?? 0),
  }
}

export function refundSupersededTurnBasedMove(
  _self: AuthorityServer,
  prevMove: AuthorityServer['movement'],
  committedExtraStep = false,
): void {
  const { apRefund, ftRefund } = unwalkedTurnBasedSteps(_self, prevMove, committedExtraStep)
  if (apRefund <= 0 && ftRefund <= 0) return
  const scheduler = _self.gameplayRuntime?._combatScheduler
  const activeTurn = scheduler?.activeActor()
  scheduler?.refundAction(ACTOR_ID, apRefund, 0)
  if (ftRefund > 0) {
    const actor = _self.gameplayRuntime?.actorStates.get(ACTOR_ID)
    if (actor) {
      const maxFt = Math.max(actor.fatiguePoints, activeTurn?.maxFatigue ?? 0)
      actor.fatiguePoints = Math.min(maxFt, actor.fatiguePoints + ftRefund)
      if (actor.fatiguePoints > 0 && actor.alive) actor.unconscious = false
    }
  }
  if (_self.gameplayRuntime) {
    _self.gameplayRuntime._touched = true
    _self._p_broadcastBetaSnapshots()
  }
}

export function _m_beginMove(_self: AuthorityServer, command: CommandBase, target: Position, pendingTravelId?: string) {
  if (_self._p_npcHealingQueue?.hasGoal())
    return _self.reject(command.id, 'BUSY', 'Wait until healing finishes before moving')
  const explicitRun = Object.hasOwn(command, 'runRequested'),
    runRequested = explicitRun && (command as MoveCommand).runRequested === true
  if (explicitRun && !_self.options.pcMotion)
    return _self.reject(command.id, 'UNSUPPORTED_PC_MOTION_ACTION', 'Run requests are unavailable in this world')
  if (_self.options.pcMotion && pendingTravelId)
    return _self.reject(command.id, 'UNSUPPORTED_PC_MOTION_ACTION', 'Source PC Walk does not support travel approaches')
  const [x, y] = target
  if (x < 0 || y < 0 || x >= _self.map.width * Sector.Width || y >= _self.map.height * Sector.Height) {
    return _self.reject(command.id, 'OUT_OF_BOUNDS', 'Destination is outside the map')
  }
  const prevMove = !_self.options.pcMotion && _self.movement && !_self.stopped ? _self.movement : null
  let carryElapsedMs = 0
  let carryDurationMs = _self.stepDurationMs
  let carryNextTile: Position | null = null
  if (prevMove && prevMove.index + 1 < prevMove.path.length) {
    carryNextTile = prevMove.path[prevMove.index + 1]!
    carryDurationMs = Math.max(1, prevMove.durationMs)
    const liveElapsed = _self.paused
      ? prevMove.elapsedMs
      : Math.floor(performance.now() - prevMove.startedAt - prevMove.index * prevMove.durationMs)
    carryElapsedMs = Math.max(0, Math.min(carryDurationMs - 1, liveElapsed))
  }
  const origin = _self.player.base.location
  if (
    _self.sourceSpellWorld &&
    !_self._p_nativeAwayFromCombatMap() &&
    (_self._p_nativeCombatRuntime ||
      (_self._p_pcLocationPlanningFactory &&
        readAuthorityOriginalPcCombatMode(_self.sourceSpellWorld, _self.player)?.enabled === true))
  ) {
    // The original planner owns collision, including ignoring the moving
    // actor's own occupancy. The legacy grid can mark its current tile blocked.
    return _self.beginSourcePcLocationMove(command, target, runRequested)
  }
  if (x === origin.x && y === origin.y) {
    if (pendingTravelId) {
      if (_self.travel?.isOriginalExit(pendingTravelId))
        return _self.reject(
          command.id,
          'TRAVEL_UNAVAILABLE',
          'Leave and re-enter this original jump tile; an unchanged position does not trigger it',
        )
      try {
        _self.activateExit(pendingTravelId)
      } catch (error) {
        return _self.reject(command.id, 'TRAVEL_UNAVAILABLE', errorMessage(error))
      }
    }
    cancelUncommittedCombatWindup(_self)
    if (!_self.options.pcMotion) {
      refundSupersededTurnBasedMove(_self, prevMove)
      _self.movement = null
    }
    const result = {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      path: [[x, y]],
    }
    _self.lastCommand = {
      id: command.id,
      status: 'completed',
      ...(pendingTravelId
        ? { type: 'travel', targetId: pendingTravelId, result: { kind: 'travel', targetId: pendingTravelId } }
        : {}),
    }
    _self.invalidateConversations()
    _self.publish()
    return { ...result, revision: _self.revision }
  }
  const actorBeforeMove = _self.gameplayRuntime?.actorStates.get(ACTOR_ID)
  if (actorBeforeMove && (!actorBeforeMove.alive || actorBeforeMove.hitPoints <= 0)) {
    return _self.reject(command.id, 'ACTOR_DEAD', 'Cannot move while fallen — await resurrection or load a save.')
  }
  if (actorBeforeMove && (actorBeforeMove.unconscious || actorBeforeMove.fatiguePoints <= 0)) {
    return _self.reject(command.id, 'ACTOR_UNCONSCIOUS', 'Cannot move while unconscious — recovering fatigue.')
  }
  if (_self.map.isTileBlocked(x, y))
    return _self.reject(command.id, 'BLOCKED', 'Destination is blocked, empty or unloaded')
  const tbSnap = _self.gameplayRuntime?._combatScheduler.snapshot()
  const isTurnBasedActive = Boolean(tbSnap?.active && tbSnap.mode !== 'real-time')
  let path = _self.map.pathFind.findPath(origin, new Location(x, y)).map((point): Position => [point.x, point.y])
  // Mid-stride forward/lateral branch (real-time only so Turn-Based routes never spend an extra AP step):
  if (
    !_self.options.pcMotion &&
    !isTurnBasedActive &&
    carryNextTile !== null &&
    carryElapsedMs > 0 &&
    carryElapsedMs / Math.max(1, carryDurationMs) >= 0.35 &&
    (path.length < 2 || path[1]![0] !== carryNextTile[0] || path[1]![1] !== carryNextTile[1]) &&
    !_self.map.isTileBlocked(carryNextTile[0], carryNextTile[1]) &&
    !_self.ai?.isReserved(carryNextTile) &&
    !_self.travel?.at(carryNextTile)
  ) {
    if (carryNextTile[0] === x && carryNextTile[1] === y) {
      path = [[origin.x, origin.y], [x, y]]
    } else {
      const branch = _self.map.pathFind
        .findPath(new Location(carryNextTile[0], carryNextTile[1]), new Location(x, y))
        .map((point): Position => [point.x, point.y])
      if (branch.length >= 2 && (branch[1]![0] !== origin.x || branch[1]![1] !== origin.y)) {
        path = [[origin.x, origin.y], ...branch]
      }
    }
  }
  if (path.length < 2) return _self.reject(command.id, 'NO_PATH', 'No walkable path reaches the destination')
  const preserveStride =
    !_self.options.pcMotion &&
    carryNextTile !== null &&
    carryElapsedMs > 0 &&
    path[1]![0] === carryNextTile[0] &&
    path[1]![1] === carryNextTile[1]
  let tbRound: number | undefined
  let tbApPerStep: number | undefined
  let tbFatiguePerStep: number | undefined
  if (isTurnBasedActive && tbSnap) {
    const activeTurn = _self.gameplayRuntime!._combatScheduler.activeActor()
    if (activeTurn && activeTurn.actorId !== ACTOR_ID) {
      return _self.reject(
        command.id,
        'NOT_YOUR_TURN',
        'Wait for your turn in Turn-Based combat (or press Enter to resolve the round).',
      )
    }
    if (activeTurn && activeTurn.actorId === ACTOR_ID) {
      const pendingRefund = unwalkedTurnBasedSteps(_self, prevMove, false)
      const effectiveAp = Math.min(activeTurn.maxAp, activeTurn.ap + pendingRefund.apRefund)
      const effectiveFatigue = actorBeforeMove
        ? Math.min(Math.max(actorBeforeMove.fatiguePoints, activeTurn.maxFatigue), actorBeforeMove.fatiguePoints + pendingRefund.ftRefund)
        : 0
      const wantedSteps = path.length - 1
      const allowOverreach = (command as { allowOverreach?: boolean }).allowOverreach === true
      if (effectiveAp >= 1) {
        refundSupersededTurnBasedMove(_self, prevMove, false)
        const maxSteps = Math.min(wantedSteps, _self.gameplayRuntime!._combatScheduler.activeActor()!.ap)
        path = path.slice(0, maxSteps + 1)
        _self.gameplayRuntime!._combatScheduler.spendAction(ACTOR_ID, maxSteps, false)
        tbRound = tbSnap.round
        tbApPerStep = 1
        _self.gameplayRuntime!._touched = true
        _self._p_broadcastBetaSnapshots()
      } else if (allowOverreach && actorBeforeMove && effectiveFatigue >= 2) {
        refundSupersededTurnBasedMove(_self, prevMove, false)
        // Original Arcanum 1.0.7.4 Turn-Based Fatigue Overreach (Manual p. 87):
        // Explicit overreach spends 2 FT per extra tile step when AP is 0.
        const maxOverreachSteps = Math.min(wantedSteps, Math.floor(actorBeforeMove.fatiguePoints / 2))
        path = path.slice(0, maxOverreachSteps + 1)
        actorBeforeMove.fatiguePoints = Math.max(0, actorBeforeMove.fatiguePoints - maxOverreachSteps * 2)
        if (actorBeforeMove.fatiguePoints <= 0) {
          actorBeforeMove.unconscious = true
        }
        tbRound = tbSnap.round
        tbFatiguePerStep = 2
        _self.gameplayRuntime!._touched = true
        _self._p_broadcastBetaSnapshots()
      } else {
        return _self.reject(
          command.id,
          'INSUFFICIENT_AP',
          'Out of Action Points — press Enter or Space to end your turn.',
        )
      }
    }
  }
  if (_self.options.pcMotion) return _self.beginNativeMovement(command, path, target, runRequested)
  cancelUncommittedCombatWindup(_self)
  const startedNow = performance.now()
  const effectiveStepMs = computeAuthoritativePlayerStepMs(_self, path)
  const scaledCarryMs = preserveStride
    ? Math.min(effectiveStepMs - 1, Math.max(0, Math.floor((carryElapsedMs / carryDurationMs) * effectiveStepMs)))
    : 0
  _self.movement = {
    commandId: command.id,
    path,
    index: 0,
    elapsedMs: scaledCarryMs,
    durationMs: effectiveStepMs,
    startedAt: startedNow - scaledCarryMs,
    ...(pendingTravelId ? { pendingTravelId } : {}),
    ...(tbRound !== undefined ? { tbRound } : {}),
    ...(tbApPerStep !== undefined ? { tbApPerStep } : {}),
    ...(tbFatiguePerStep !== undefined ? { tbFatiguePerStep } : {}),
  }
  _self.invalidateConversations()
  _self.lastCommand = {
    id: command.id,
    status: 'accepted',
    ...(pendingTravelId ? { type: 'travel', targetId: pendingTravelId } : {}),
  }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'accepted',
    path: path.map(point => [...point]),
    revision: _self.revision,
  }
}

export function _m_beginSourcePcLocationMove(
  _self: AuthorityServer,
  command: CommandBase,
  target: Position,
  runRequested: boolean,
) {
  const world = _self.sourceSpellWorld,
    origin = position(_self.player)
  if (!world || !_self._p_pcLocationPlanningFactory || _self.movement)
    return _self.reject(command.id, 'MOVEMENT_UNAVAILABLE', 'Source PC movement owners are unavailable')
  try {
    _self.invalidateConversations()
    _self.commitPcWalk((_owner, draft) => {
      if (_self.sourceSpellWorld !== world || !_self._p_pcLocationPlanningFactory)
        throw Error('Source PC movement world changed')
      if (
        requestAuthorityOriginalSourcePcMove(
          world,
          _self.player,
          { low: target[1], high: target[0] },
          -1,
          runRequested,
          draft,
        ) !== 1
      )
        throw Error('The native PC movement request was refused')
      const rows = readAuthorityOriginalSourcePcMoveStatus(world, _self.player, draft)
      if (rows.length !== 1) throw Error('Native PC movement requires its single actual common allocation')
      _self.stagePcWalkRoute(draft, [
        [
          _self,
          'sourcePcMoveCommand',
          Object.freeze({ id: command.id, target: Object.freeze([...target]), key: rows[0]!.cell.key }),
        ],
        [_self, 'lastCommand', { id: command.id, status: 'accepted' }],
      ])
    }, [])
  } catch (error) {
    return _self.reject(command.id, 'MOVEMENT_UNAVAILABLE', errorMessage(error))
  }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'accepted',
    path: [origin],
    revision: _self.revision,
  }
}

export function _m_completeSourcePcLocationMove(_self: AuthorityServer): void {
  const accepted = _self.sourcePcMoveCommand,
    world = _self.sourceSpellWorld
  if (
    !accepted ||
    !world ||
    readAuthorityOriginalSourcePcMoveStatus(world, _self.player).some(row => row.cell.key === accepted.key)
  )
    return
  _self.sourcePcMoveCommand = null
  if (_self.lastCommand?.id !== accepted.id) return
  _self.lastCommand = same(position(_self.player), [...accepted.target])
    ? { id: accepted.id, status: 'completed' }
    : {
        id: accepted.id,
        status: 'interrupted',
        code: 'MOVEMENT_INTERRUPTED',
        message: 'The native movement goal ended before reaching its destination',
      }
}

export function _m_stagePcWalkRoute(_self: AuthorityServer, draft: ScriptTransactionDraft, values: OwnWrite[]): void {
  const map = _self.map,
    mapEpoch = _self.mapEpoch,
    scriptEpoch = _self.scriptEpoch,
    owner = _self.pcMotionOwner,
    before = _self.movement,
    replacement = values.find(([object, key]) => object === _self && key === 'movement'),
    after = replacement ? (replacement[2] as Movement | null) : before
  const routes = [...new Set([before, after].filter((route): route is Movement => route !== null))].map(route => {
    if (
      !route.native ||
      !Object.isFrozen(route.path) ||
      route.path.length < 2 ||
      route.path.length > PC_WALK_MAX_POINTS ||
      route.path.some(point => !Object.isFrozen(point) || !validPosition(point))
    )
      throw new Error('Source route metadata requires its immutable bounded native path')
    const descriptors = new Map(Reflect.ownKeys(route).map(key => [key, Object.getOwnPropertyDescriptor(route, key)!])),
      next = values.find(([object, key]) => object === route && key === 'index')
    return { route, descriptors, index: route.index, next: next ? next[2] : route.index }
  })
  const review = (installed: boolean) => {
    if (
      !owner ||
      _self.stopped ||
      _self.map !== map ||
      _self.mapEpoch !== mapEpoch ||
      _self.scriptEpoch !== scriptEpoch ||
      _self.pcMotionOwner !== owner ||
      _self.movement !== (installed ? after : before)
    )
      throw new Error('Source PC route context changed before its metadata commit')
    for (const { route, descriptors, index, next } of routes) {
      if (Reflect.ownKeys(route).length !== descriptors.size) throw new Error('Source route metadata keys changed')
      for (const [key, old] of descriptors) {
        const current = Object.getOwnPropertyDescriptor(route, key),
          expected = key === 'index' ? (installed ? next : index) : old.value
        if (
          !current ||
          !Object.hasOwn(current, 'value') ||
          current.value !== expected ||
          current.writable !== old.writable ||
          current.configurable !== old.configurable ||
          current.enumerable !== old.enumerable
        )
          throw new Error('Source route metadata changed')
      }
    }
  }
  const transaction = prepareExactWrites(
    values,
    () => review(false),
    () => review(true),
  )
  draft.enlist({
    rollbackBarrier: true,
    preflightApply: () => transaction.preflight(false),
    apply: () => transaction.apply(),
    preflightRollback: () => transaction.preflight(true),
    rollback: () => transaction.rollback(),
    publish: () => {
      try {
        transaction.preflight(true)
      } catch (error) {
        throw _self.pcWalkPublicationFault(error)
      }
    },
  })
}

export function _m_pcWalkPublicationFault(_self: AuthorityServer, failure: unknown): Error {
  let detail = 'unavailable publication detail'
  try {
    detail = errorMessage(failure).slice(0, 1024)
  } catch {
    /* retain bounded constant */
  }
  _self.worldFault ??= Object.assign(new Error(`Source PC motion publication failed: ${detail}`, { cause: failure }), {
    code: 'PC_MOTION_PUBLICATION_FAILED',
  })
  return _self.worldFault
}

export function _m_guardPcWalkPublication(
  _self: AuthorityServer,
  common: PreparedAuthoritySpatialMoves,
): PreparedAuthoritySpatialMoves {
  if (!_self.options.pcMotion) return common
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => common.preflightApply(),
    apply: () => common.apply(),
    preflightRollback: () => common.preflightRollback(),
    rollback: () => common.rollback(),
    discard: () => common.discard(),
    publish: () => {
      try {
        common.publish()
      } catch (error) {
        throw _self.pcWalkPublicationFault(error)
      }
    },
  })
}

export function _m_assertSourceAnimationDraft(_self: AuthorityServer, draft: ScriptTransactionDraft): void {
  const actor = readAuthorityResourceActor(_self.resources, _self.player, draft),
    runtime = _self._p_nativeCombatRuntime
  const fatigueWorld = runtime?.world ?? (_self._p_pcCombatFactory ? _self.sourceSpellWorld : null)
  if (
    actor.profile === 'original-pc64' &&
    actor.life === 'unconscious' &&
    fatigueWorld &&
    fatigueWorld === _self.sourceSpellWorld &&
    _self.pcMotionOwner &&
    !_self.movement &&
    !pcHasTravel.call(_self.scripts.engine, draft, ACTOR_ID) &&
    !draft.objectIsOff(ACTOR_ID)
  ) {
    ;(
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).assertAuthorityOriginalPcUnconsciousClock(fatigueWorld, _self.pcMotionOwner, runtime?.native ?? null, draft)
    return
  }
  if (
    actor.profile === 'original-pc64' &&
    actor.life === 'dead' &&
    fatigueWorld &&
    fatigueWorld === _self.sourceSpellWorld &&
    _self.pcMotionOwner &&
    !_self.movement &&
    !pcHasTravel.call(_self.scripts.engine, draft, ACTOR_ID) &&
    !draft.objectIsOff(ACTOR_ID)
  ) {
    assertAuthorityOriginalPcStationaryDeathClock(_self.pcMotionOwner, fatigueWorld, runtime?.native ?? null, draft)
    return
  }
  _self.assertPcWalkDraft(draft)
}

export function _m_commitPcWalk(
  _self: AuthorityServer,
  prepare: (owner: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft) => void,
  values: OwnWrite[],
): void {
  const profileSpan = authorityProfile.begin('movement', 'PC Walk draft')
  try {
    const owner = _self.pcMotionOwner
    if (!owner) throw new Error('Source PC Walk owner is unavailable')
    let transaction: ReturnType<typeof pcPrepareDraft>
    _self._p_inPcWalkDraft = true
    try {
      transaction = pcPrepareDraft.call(
        _self.scripts.engine,
        draft =>
          draft.guard(() => {
            _self.assertPcWalkDraft(draft)
            prepare(owner, draft)
            _self.stagePcWalkRoute(draft, values)
          }),
        { scriptId: 'engine:source-pc-walk', line: 0 },
      )
    } finally {
      _self._p_inPcWalkDraft = false
    }
    try {
      transaction.commit()
    } catch (error) {
      transaction.rollback()
      throw error
    }
    try {
      transaction.flushEffects()
    } catch (error) {
      _self.pcWalkPublicationFault(error)
    }
    if (transaction.publicationErrors.length) _self.pcWalkPublicationFault(transaction.publicationErrors[0]!.message)
    if (_self.worldFault) {
      void _self.stop()
      throw _self.worldFault
    }
    _self.assertHealthyWorld()
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_beginNativeMovement(
  _self: AuthorityServer,
  command: CommandBase,
  path: Position[],
  target: Position,
  runRequested: boolean,
  pendingUse?: PendingUse,
  pendingUseKind?: PendingUseKind,
) {
  try {
    if (
      !_self.pcMotionOwner ||
      path.length > PC_WALK_MAX_POINTS ||
      !same(path[0]!, position(_self.player)) ||
      !same(path[path.length - 1]!, target)
    )
      throw new Error('Source PC Walk requires a current bounded route')
    for (let index = 1; index < path.length; index++) {
      const from = path[index - 1]!,
        to = path[index]!
      if (Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) !== 1)
        throw new Error('Source PC Walk route contains a nonadjacent segment')
      // Even source directions can cross each partial tile before the full
      // adjacent target. Admit all possible crossed cells against travel.
      const cells: Position[] = from[0] !== to[0] && from[1] !== to[1] ? [[from[0], to[1]], [to[0], from[1]], to] : [to]
      for (const cell of cells)
        if (_self.travel?.at(cell)) throw new Error('Source PC Walk route reaches an unsupported exit')
    }
    if (!!pendingUse !== !!pendingUseKind || (pendingUse && runRequested))
      throw new Error('Native Use approaches require an explicit Walk plan')
    const manager = _self.world.entityManager as unknown as Manager,
      nativePendingUse = pendingUse
        ? Object.freeze({
            manager,
            map: _self.map,
            mapEpoch: _self.mapEpoch,
            scriptEpoch: _self.scriptEpoch,
            targetLease: manager.captureEntityAllocation(pendingUse.entity as unknown as Entity),
          })
        : undefined,
      pending = pendingUse
        ? Object.freeze({
            targetId: pendingUse.targetId,
            entity: pendingUse.entity,
            location: Object.freeze([...pendingUse.location]) as unknown as Position,
            ...(Object.hasOwn(pendingUse, 'expectedOpen') ? { expectedOpen: pendingUse.expectedOpen } : {}),
            ...(Object.hasOwn(pendingUse, 'signature') ? { signature: pendingUse.signature } : {}),
            ...(pendingUse.originalTalkApproach ? { originalTalkApproach: true as const } : {}),
          })
        : undefined
    _self.invalidateConversations()
    const movement: Movement = {
      native: true,
      runRequested,
      commandId: command.id,
      path: Object.freeze(path.map(point => Object.freeze([...point]))) as unknown as Position[],
      index: 0,
      elapsedMs: 0,
      durationMs: DEFAULT_STEP_DURATION_MS,
      startedAt: performance.now(),
      ...(pending ? { pendingUse: pending, pendingUseKind, nativePendingUse } : {}),
    }
    for (const key of Reflect.ownKeys(movement))
      if (key !== 'index') Object.defineProperty(movement, key, { writable: false, configurable: false })
    Object.preventExtensions(movement)
    _self.commitPcWalk(
      (owner, draft) => {
        pcWalkBegin.call(owner, movement.path[1]!, draft, movement.runRequested)
      },
      [
        [_self, 'movement', movement],
        [
          _self,
          'lastCommand',
          { id: command.id, ...(pending ? { type: 'use', targetId: pending.targetId } : {}), status: 'accepted' },
        ],
      ],
    )
  } catch (error) {
    return _self.reject(command.id, 'MOVEMENT_UNAVAILABLE', errorMessage(error))
  }
  _self.publish(true, undefined, true)
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'accepted',
    ...(pendingUse ? { targetId: pendingUse.targetId } : {}),
    path: path.map(point => [...point]),
    revision: _self.revision,
  }
}

export function _m_interruptNativeMovement(
  _self: AuthorityServer,
  movement: Movement,
  code: string,
  message: string,
): boolean {
  if (_self.movement !== movement) return false
  if (!movement.native) throw new Error('Source interruption requires its genuine native route')
  _self.commitPcWalk(
    (owner, draft) => {
      pcWalkInterrupt.call(owner, draft)
    },
    [
      [_self, 'movement', null],
      [
        _self,
        'lastCommand',
        {
          id: movement.commandId,
          ...(movement.pendingUse ? { type: 'use', targetId: movement.pendingUse.targetId } : {}),
          status: 'interrupted',
          code,
          message: message.slice(0, 2048),
        },
      ],
    ],
  )
  return true
}

export function _m_nativePcArrival(_self: AuthorityServer, movement: Movement, from: Position, to: Position): void {
  const map = _self.map,
    mapEpoch = _self.mapEpoch,
    scriptEpoch = _self.scriptEpoch,
    crossedSector =
      Math.floor(from[0] / 64) !== Math.floor(to[0] / 64) || Math.floor(from[1] / 64) !== Math.floor(to[1] / 64)
  try {
    _self.executePositionTerrain(_self.player, to)
    _self.executeTownmapDiscovery(to)
    if (_self.travel?.at(to)) {
      _self.interruptNativeMovement(movement, 'TRAVEL_UNAVAILABLE', 'Source PC Walk cannot enter an exit')
      return
    }
    // Travel is explicitly unavailable. No original jump reservation or
    // activation is created; the host teleport gate also covers source SCRs.
    _self.executePositionScripts(_self.player, to, crossedSector ? 2 : 1)
  } catch (error) {
    _self.assertHealthyWorld()
    _self.interruptNativeMovement(movement, 'SCRIPT_FAILED', errorMessage(error))
    return
  }
  if (
    _self.map !== map ||
    _self.mapEpoch !== mapEpoch ||
    _self.scriptEpoch !== scriptEpoch ||
    !same(position(_self.player), to)
  )
    throw new Error('Source PC arrival changed the accepted route/map context')
  if (_self.movement !== movement) {
    if (_self.movement === null && _self._p_dialogueWalkingRoutes.delete(movement)) return
    throw new Error('Source PC arrival changed the accepted route/map context')
  }
  if (!_self.combat.canAct(ACTOR_ID) || (_self.player.scriptOff ?? _self.player.base.flags.has('Off')))
    throw new Error('Source PC arrival requires a prepared incapacitation/Off cancellation')
}

export function _m_replanNativePcRoute(_self: AuthorityServer, movement: Movement, current: Position): Movement | null {
  const map = _self.map,
    mapEpoch = _self.mapEpoch,
    scriptEpoch = _self.scriptEpoch,
    owner = _self.pcMotionOwner,
    index = movement.index,
    goal = movement.path[movement.path.length - 1]!,
    planner = map.pathFind,
    ai = _self.ai,
    travel = _self.travel,
    review = () => {
      if (
        _self.movement !== movement ||
        movement.index !== index ||
        _self.map !== map ||
        _self.mapEpoch !== mapEpoch ||
        _self.scriptEpoch !== scriptEpoch ||
        _self.pcMotionOwner !== owner ||
        map.pathFind !== planner ||
        _self.ai !== ai ||
        _self.travel !== travel ||
        !same(position(_self.player), current)
      )
        throw new Error('Source PC replan context changed')
    }
  review()
  const path = planner.findPath(new Location(current), new Location(goal)).map((point): Position => [point.x, point.y])
  review()
  if (path.length < 2 || path.length > PC_WALK_MAX_POINTS) return null
  if (!same(path[0]!, current) || !same(path[path.length - 1]!, goal))
    throw new Error('Source PC replan changed its original goal')
  for (let index = 1; index < path.length; index++) {
    const from = path[index - 1]!,
      to = path[index]!
    if (!validPosition(to) || Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) !== 1)
      throw new Error('Source PC replan contains a nonadjacent segment')
    const cells: Position[] = from[0] !== to[0] && from[1] !== to[1] ? [[from[0], to[1]], [to[0], from[1]], to] : [to]
    for (const cell of cells) {
      const exit = travel?.at(cell)
      review()
      if (exit) return null
    }
  }
  const blocked = map.isTileBlocked(path[1]![0], path[1]![1]) || ai?.isReserved(path[1]!)
  review()
  if (blocked) return null
  const replacement: Movement = {
    ...movement,
    path: Object.freeze(path.map(point => Object.freeze([...point]))) as unknown as Position[],
    index: 0,
  }
  for (const key of Reflect.ownKeys(replacement))
    if (key !== 'index') Object.defineProperty(replacement, key, { writable: false, configurable: false })
  Object.preventExtensions(replacement)
  return replacement
}

export function _m_completeNativeSegment(_self: AuthorityServer, movement: Movement): void {
  const next = movement.index + 1,
    current = position(_self.player),
    goal = movement.path[movement.path.length - 1]!
  if (_self.movement !== movement) throw new Error('Source PC center changed its accepted command')
  if (!same(current, movement.path[next]!)) {
    if (!same(current, goal)) {
      const replacement = _self.replanNativePcRoute(movement, current)
      if (!replacement) {
        _self.interruptNativeMovement(
          movement,
          'BLOCKED',
          'No walkable route reaches the original goal after native drift',
        )
        return
      }
      _self.commitPcWalk(
        (owner, draft) => {
          pcWalkContinue.call(owner, replacement.path[1]!, draft)
        },
        [[_self, 'movement', replacement]],
      )
      return
    }
  } else if (next < movement.path.length - 1) {
    const target = movement.path[next + 1]!
    if (_self.map.isTileBlocked(target[0], target[1]) || _self.ai?.isReserved(target)) {
      _self.interruptNativeMovement(movement, 'BLOCKED', 'The route became blocked at its accepted center')
      return
    }
    _self.commitPcWalk(
      (owner, draft) => {
        pcWalkContinue.call(owner, target, draft)
      },
      [[movement, 'index', next]],
    )
    return
  }
  // Only the actual final goal at a genuine completed center can finish Use.
  _self.commitPcWalk(
    (owner, draft) => {
      pcWalkFinish.call(owner, draft)
    },
    [
      [_self, 'movement', null],
      [
        _self,
        'lastCommand',
        movement.pendingUse
          ? { id: movement.commandId, type: 'use', targetId: movement.pendingUse.targetId, status: 'accepted' }
          : { id: movement.commandId, status: 'completed' },
      ],
    ],
  )
  if (movement.pendingUse) _self.completePendingUse(movement)
}
