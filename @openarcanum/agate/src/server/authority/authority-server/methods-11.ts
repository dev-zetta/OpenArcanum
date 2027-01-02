import { authorityProfile } from '../../../shared/profiler/runtime'
import { computeAuthoritativePlayerStepMs, refundSupersededTurnBasedMove } from './methods-7'
import { getOrCreateSocketBetaEncoder, isWireTransportSocket } from '../../../shared/network/SnapshotDeltaCodec'
import { filterGameplaySnapshotByAoi } from '../SpatialInterestFilter'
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
  CHECKPOINT_ERRORS,
  NPC_MOTION_SOURCE,
  PROTOCOL_VERSION,
  checkpointError,
  type ChatCommand,
  type CheckpointCandidate,
  type CheckpointErrorCode,
  type Command,
  type CommandSocket,
  type DeleteSaveCommand,
  type LastCommand,
  type ModerationCommand,
  type Movement,
  type PlainCommand,
} from './support'

export function _m_applyWorldCheckpoint(_self: AuthorityServer, candidate: CheckpointCandidate) {
  const profileSpan = authorityProfile.begin('checkpoint', 'Install checkpoint')
  try {
    _self.assertHealthyWorld()
    let placement: Transaction, activation: Transaction, doors: Transaction
    let sectors: ReturnType<AuthoritySectorPlacement['prepare']>
    let groundApplied = false
    let referencesStarted = false,
      healingStarted = false,
      ammunitionApplied = false,
      projectileMetadataStarted = false,
      projectilePhysicalStarted = false,
      bloodMetadataStarted = false,
      bloodPhysicalStarted = false
    try {
      candidate.originalSchematics?.preflightApply?.()
      candidate.expertiseEffects?.preflightApply()
      candidate.writtenStarts?.preflightApply()
      candidate.objectReferences.preflightApply()
      candidate.nativePlacement?.preflightApply()
      candidate.projectiles?.metadata.preflightApply?.()
      candidate.projectiles?.physical.preflightApply?.()
      candidate.blood?.metadata.preflightApply?.()
      candidate.blood?.physical.preflightApply?.()
      candidate.npcHealing?.preflightApply()
      candidate.itemDecay?.preflightApply?.()
      candidate.sourceObjectLocks?.preflightApply?.()
      candidate.originalActorMetadata?.preflightApply()
      candidate.critterTerrain.preflightApply?.()
      candidate.groundOrder?.preflight(false)
      const rows: PartyPlacementRow[] = [
        { entity: _self.player, destination: candidate.map, position: [candidate.location.x, candidate.location.y] },
      ]
      const entities = new Map(
        [..._self.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity]),
      )
      for (const [mapId, prepared] of candidate.worldAi.byMap)
        for (const [id, point] of prepared.positions) {
          const entity = entities.get(id),
            map = _self.maps.get(mapId)
          if (!entity || !map || entity.base.type !== 'Npc')
            throw new Error('Checkpoint NPC placement identity changed')
          rows.push({ entity, destination: map, position: [...point] })
        }
      if (candidate.npcMotionPlacement) {
        const row = candidate.npcMotionPlacement
        if (
          row.actor !== _self.npcMotionActor ||
          row.actor.map !== _self.map ||
          entities.get(NPC_MOTION_SOURCE) !== row.actor ||
          row.map !== candidate.map ||
          rows.some(other => other.entity === row.actor)
        )
          throw new Error('Checkpoint selected NPC placement identity changed')
        rows.push({ entity: row.actor, destination: row.map, position: [...row.location], sourceOffset: [0, 0] })
      }
      for (const row of candidate.npcMotionPlacements ?? []) {
        const actual = _self._p_npcMovementRuntime.find(owner => owner.actor === row.actor)
        if (
          !actual ||
          row.actor.map !== _self.map ||
          entities.get(row.actor.sourcePath) !== row.actor ||
          row.map !== candidate.map ||
          rows.some(other => other.entity === row.actor)
        )
          throw new Error('Checkpoint declared NPC placement identity changed')
        // Private native offset belongs only to Motion/Light; raw Base.offset
        // remains centered, exactly as for the singular native Source profile.
        rows.push({ entity: row.actor, destination: row.map, position: [...row.location], sourceOffset: [0, 0] })
      }
      // PC and NPC restoration must share sector-map candidates. Independently
      // prepared clones can otherwise overwrite another actor's membership.
      placement =
        candidate.nativePlacement ?? preparePartyPlacement(rows, 'validated-overlap', candidate.sectors, 'restore')
      activation =
        _self.travel && (!_self.options.pcMotion || candidate.map !== _self.map)
          ? _self.prepareActivation(candidate.map)
          : prepareOwnWrites([
              [_self, 'scriptEpoch', _self.scriptEpoch + 1],
              ..._self._p_npcHealingEpochWrites(_self.mapEpoch, _self.scriptEpoch + 1),
              [_self, 'scriptSequence', 0],
              [_self, 'scriptEffects', []],
              [_self, 'movement', null],
              [_self, 'sourcePcMoveCommand', null],
            ])
      const writes: OwnWrite[] = []
      for (const [id, open] of candidate.doors) {
        const state = _self.doors.states.get(id)!
        writes.push([state, 'open', open])
        if (state.artSupported) writes.push([state.entity, 'portalOpen', open])
      }
      doors = prepareOwnWrites(writes)
      sectors = candidate.sectors.prepare()
      candidate.resources.preflightApply()
      candidate.originalNpcAgenda?.preflightApply()
      candidate.ammunition?.preflight?.(false)
    } catch (error) {
      candidate.originalSchematics?.discard?.()
      candidate.expertiseEffects?.discard()
      candidate.writtenStarts?.discard()
      candidate.ammunition?.discard()
      if (_self.ammunition && candidate.registration) _self.ammunition.discardPreparingWorld(candidate.registration)
      candidate.npcHealing?.discard()
      candidate.originalActorMetadata?.discard()
      candidate.objectReferences.discard()
      candidate.sourceSpellRestore?.discard()
      candidate.resources.discard()
      candidate.critterTerrain.discard?.()
      candidate.groundOrder?.discard()
      candidate.conversations?.discard?.()
      candidate.itemDecay?.discard?.()
      candidate.sourceObjectLocks?.discard?.()
      candidate.scripts.transaction.rollback()
      candidate.gold?.discard()
      candidate.itemResources?.discard()
      candidate.containerResources?.discard()
      candidate.npcResources?.discard()
      candidate.projectileResources?.discard()
      candidate.bloodResources?.discard()
      candidate.calendar?.discard()
      candidate.originalNpcAgenda?.discard()
      throw checkpointError('CHECKPOINT_INVALID', error)
    }
    try {
      placement.apply()
      activation.apply()
      ;(candidate.registration ?? candidate.gold?.registration)?.apply()
      candidate.ownership.apply()
      sectors.apply()
      candidate.npcBirths?.apply()
      candidate.containerBirths?.metadata.apply()
      candidate.itemBirths?.metadata.apply()
      candidate.gold?.currency.apply()
      if (candidate.ammunition) {
        candidate.ammunition.apply()
        ammunitionApplied = true
      }
      if (candidate.projectiles) {
        projectileMetadataStarted = true
        candidate.projectiles.metadata.apply()
      }
      if (candidate.blood) {
        bloodMetadataStarted = true
        candidate.blood.metadata.apply()
      }
      if (candidate.groundOrder) {
        candidate.groundOrder.apply()
        groundApplied = true
      }
      doors.apply()
      candidate.quests.apply()
      candidate.progression.apply()
      candidate.campaign?.apply()
      candidate.resources.apply()
      candidate.combat.apply()
      candidate.equipment.apply()
      for (const participant of candidate.social) participant.apply()
      candidate.worldAi.apply()
      candidate.critterTerrain.apply()
      // Terrain authenticates the construction/ownership flag baseline first.
      // Native body fields follow it and rewind before terrain's own guard.
      if (candidate.projectiles) {
        projectilePhysicalStarted = true
        candidate.projectiles.physical.apply()
      }
      if (candidate.blood) {
        bloodPhysicalStarted = true
        candidate.blood.physical.apply()
      }
      candidate.townmaps?.apply()
      candidate.calendar?.apply()
      candidate.itemDecay?.apply()
      candidate.sourceObjectLocks?.apply()
      candidate.originalSchematics?.apply()
      candidate.expertiseEffects?.apply()
      candidate.writtenStarts?.apply()
      candidate.originalActorMetadata?.apply()
      candidate.tileScripts?.apply()
      candidate.sectorScripts?.apply()
      _self.scripts.restore(candidate.scripts)
      candidate.originalNpcAgenda?.apply()
      candidate.conversations?.apply()
      referencesStarted = true
      candidate.objectReferences.apply()
      if (_self.ammunition) {
        activateAuthorityAmmoReferences(_self.ammunition)
        _self.ammunition.validateCurrent()
      }
      // Full Source/Reference closes are valid again only after real Script
      // and derived Reference activation. Never enter H during the mixed world.
      if (candidate.npcHealing) {
        healingStarted = true
        candidate.npcHealing.apply()
      }
      sectors.preflight(true)
      candidate.npcBirths?.assertApplied()
      _self.containerBirths?.validateCurrent()
      _self.itemBirths?.validateCurrent()
      _self.gold?.validateCurrent()
      _self.groundOrder?.validateCurrent()
      candidate.campaign?.preflightRollback?.()
      candidate.originalSchematics?.preflightRollback?.()
      candidate.expertiseEffects?.preflightRollback()
      candidate.writtenStarts?.preflightRollback()
      candidate.originalActorMetadata?.preflightRollback()
      _self.scriptTickAt = performance.now()
    } catch (error) {
      try {
        // A blocked resource undo must halt the entire rewind before any other
        // domain is restored. In particular, do not rewind scripts or placement
        // around a canonical life projection which can no longer be undone.
        candidate.resources.preflightRollback()
        candidate.combat.preflightRollback()
        candidate.originalSchematics?.preflightRollback?.()
        candidate.expertiseEffects?.preflightRollback()
        candidate.writtenStarts?.preflightRollback()
        candidate.originalActorMetadata?.preflightRollback()
        candidate.ammunition?.preflight?.(ammunitionApplied)
        if (healingStarted) {
          candidate.npcHealing!.preflightRollback()
          candidate.npcHealing!.rollback()
        } else candidate.npcHealing?.discard()
        if (referencesStarted) {
          candidate.objectReferences.preflightRollback()
          candidate.objectReferences.rollback()
        }
        // An unstarted derived restore still owns the Source proof needed by
        // Social/Ownership undo. Retain it until their physical rewind finishes.
        if (referencesStarted) candidate.objectReferences.discard()
        if (groundApplied) candidate.groundOrder!.preflight(true)
        // Target rollback validates the restored live attachment binding. It
        // must preflight and restore its prior target before scripts rewind.
        candidate.conversations?.preflightRollback?.()
        candidate.conversations?.rollback()
        candidate.conversations?.discard?.()
        candidate.itemDecay?.preflightRollback?.()
        candidate.itemDecay?.rollback()
        candidate.sourceObjectLocks?.preflightRollback?.()
        candidate.sourceObjectLocks?.rollback()
        candidate.originalSchematics?.preflightRollback?.()
        candidate.expertiseEffects?.preflightRollback()
        candidate.writtenStarts?.preflightRollback()
        candidate.originalSchematics?.rollback()
        candidate.expertiseEffects?.rollback()
        candidate.writtenStarts?.rollback()
        candidate.originalSchematics?.discard?.()
        candidate.expertiseEffects?.discard()
        candidate.writtenStarts?.discard()
        candidate.originalActorMetadata?.rollback()
        candidate.originalActorMetadata?.discard()
        candidate.originalNpcAgenda?.preflightRollback()
        candidate.originalNpcAgenda?.rollback()
        _self.scripts.rollbackRestore(candidate.scripts)
        candidate.sectorScripts?.rollback()
        candidate.tileScripts?.rollback()
        candidate.calendar?.rollback()
        candidate.townmaps?.preflightRollback?.()
        candidate.townmaps?.rollback()
        if (bloodPhysicalStarted) {
          candidate.blood!.physical.rollback()
          bloodPhysicalStarted = false
        }
        if (projectilePhysicalStarted) {
          candidate.projectiles!.physical.rollback()
          projectilePhysicalStarted = false
        }
        candidate.critterTerrain.preflightRollback?.()
        candidate.critterTerrain.rollback()
        candidate.worldAi.rollback()
        for (const participant of [...candidate.social].reverse()) participant.rollback()
        candidate.equipment.rollback()
        candidate.combat.rollback()
        candidate.resources.rollback()
        candidate.resources.discard()
        candidate.campaign?.rollback()
        candidate.progression.rollback()
        if (bloodMetadataStarted) candidate.blood!.metadata.rollback()
        if (projectileMetadataStarted) candidate.projectiles!.metadata.rollback()
        candidate.quests.rollback()
        doors.rollback()
        if (groundApplied) {
          candidate.groundOrder!.rollback()
          groundApplied = false
        }
        candidate.groundOrder?.discard()
        candidate.ammunition?.rollback()
        ammunitionApplied = false
        candidate.gold?.currency.rollback()
        candidate.itemBirths?.metadata.rollback()
        candidate.containerBirths?.metadata.rollback()
        candidate.npcBirths?.rollback()
        sectors.rollback()
        candidate.ownership.rollback()
        ;(candidate.registration ?? candidate.gold?.registration)?.rollback()
        candidate.ammunition?.discard()
        if (_self.ammunition && candidate.registration) _self.ammunition.discardPreparingWorld(candidate.registration)
        candidate.gold?.discard()
        candidate.itemResources?.discard()
        candidate.containerResources?.discard()
        candidate.npcResources?.discard()
        activation.rollback()
        placement.rollback()
        candidate.npcHealing?.discard()
        candidate.sourceSpellRestore?.rollbackComplete()
        if (!referencesStarted) candidate.objectReferences.discard()
        candidate.sourceSpellRestore?.discard()
        candidate.originalNpcAgenda?.discard()
        candidate.projectileResources?.discard()
        candidate.bloodResources?.discard()
      } catch (failure) {
        _self.worldFault = new AggregateError([error, failure], 'World checkpoint restore rollback failed', {
          cause: error,
        })
        throw checkpointError('CHECKPOINT_INVALID', _self.worldFault)
      }
      throw checkpointError('CHECKPOINT_INVALID', error)
    }
    // Notifications follow the complete world commit. Delivery cannot turn a
    // successful checkpoint into a replayable partial restore.
    // Metadata publication releases its private reservation. It must run even
    // when another domain's observer throws. A failed source guard after commit
    // faults the world; an applied receipt cannot be discarded as unused.
    let ammunitionPublicationFailure: Error | undefined, nativePublicationFailure: Error | undefined
    let healingPublished = !candidate.npcHealing,
      healingPublicationFailed = false,
      healingPublicationFailure: unknown
    try {
      candidate.npcHealing?.publish()
      healingPublished = true
    } catch (error) {
      healingPublicationFailed = true
      healingPublicationFailure = error
      _self.worldFault = error instanceof Error ? error : new Error(String(error))
    }
    let actorMetadataPublished = !candidate.originalActorMetadata
    let actorMetadataPublicationFailure: Error | undefined
    try {
      candidate.originalActorMetadata?.publish()
      actorMetadataPublished = true
    } catch (error) {
      actorMetadataPublicationFailure = error instanceof Error ? error : new Error(String(error))
      _self.worldFault = actorMetadataPublicationFailure
    }
    const notify = (publish: () => void) => {
      try {
        publish()
      } catch (error) {
        console.error('World restore publication failed:', errorMessage(error))
      }
    }
    try {
      // Each domain must release its committed receipt even if an earlier
      // observer throws. Skipping the calendar, for example, would leave an
      // applied reservation which cannot be discarded as unused below.
      notify(() => candidate.resources.publish())
      notify(() => candidate.combat.publish?.())
      notify(() => candidate.originalSchematics?.publish?.())
      notify(() => candidate.expertiseEffects?.publish())
      notify(() => candidate.writtenStarts?.publish())
      notify(() => candidate.calendar?.publish())
      notify(() => candidate.itemDecay?.publish?.())
      notify(() => candidate.sourceObjectLocks?.publish?.())
      notify(() => candidate.originalNpcAgenda?.publish())
      for (const participant of candidate.social) notify(() => participant.publish?.())
      notify(() => candidate.conversations?.publish?.())
      notify(() => candidate.npcBirths?.publish?.())
    } finally {
      try {
        candidate.objectReferences.publish()
      } catch (error) {
        if (candidate.projectiles || candidate.blood) {
          nativePublicationFailure = error instanceof Error ? error : new Error(String(error))
          _self.worldFault = nativePublicationFailure
        }
        console.error('Object reference publication failed:', errorMessage(error))
      } finally {
        // Downstream light/reference publication still reviews this genuine
        // applied registration. Publish it only after those consumers release.
        try {
          const failures: unknown[] = []
          try {
            ;(candidate.registration ?? candidate.gold?.registration)?.publish()
          } catch (error) {
            failures.push(error)
          }
          if (candidate.ammunition) {
            // The Source conversion consumes the actual published registration.
            // Its finally cleanup must still run if that publication refused.
            try {
              candidate.ammunition.publish()
            } catch (error) {
              failures.push(error)
            }
            if (failures.length) {
              ammunitionPublicationFailure = new AggregateError(
                failures,
                'World restore registration/Ammo publication failed',
              )
              _self.worldFault = ammunitionPublicationFailure
            }
          } else if (failures.length)
            console.error('World restore registration publication failed:', errorMessage(failures[0]))
        } finally {
          if (healingPublished) candidate.npcHealing?.discard()
          if (actorMetadataPublished) candidate.originalActorMetadata?.discard()
          candidate.sourceSpellRestore?.discard()
          candidate.resources.discard()
          candidate.combat.discard?.()
          candidate.objectReferences.discard()
          candidate.groundOrder?.discard()
          candidate.calendar?.discard()
          candidate.gold?.discard()
          candidate.projectileResources?.discard()
          candidate.bloodResources?.discard()
        }
      }
    }
    if (ammunitionPublicationFailure) throw checkpointError('CHECKPOINT_INVALID', ammunitionPublicationFailure)
    if (nativePublicationFailure) throw checkpointError('CHECKPOINT_INVALID', nativePublicationFailure)
    if (healingPublicationFailed) throw checkpointError('CHECKPOINT_INVALID', healingPublicationFailure)
    if (actorMetadataPublicationFailure) throw checkpointError('CHECKPOINT_INVALID', actorMetadataPublicationFailure)
    if (candidate.multiplayerGuests && _self.sessions) {
      _self.sessions.restoreGuests(candidate.multiplayerGuests)
    }
    if (candidate.betaGameplayCheckpoint) {
      _self.gameplayRuntime = new GameplayRuntime(_self.actorStates, _self.hostPolicy.maxPlayers > 1, {
        initialMapId: _self.mapId,
      })
      _self.gameplayRuntime.fromCheckpoint(candidate.betaGameplayCheckpoint)
      _self._p_syncBetaRuntimeWithWorld({ ingestMaps: false })
    } else if (candidate.actorStatesCheckpoint) {
      _self.actorStates.fromCheckpoint(candidate.actorStatesCheckpoint)
      _self.gameplayRuntime = new GameplayRuntime(_self.actorStates, _self.hostPolicy.maxPlayers > 1, {
        initialMapId: _self.mapId,
      })
      _self._p_syncBetaRuntimeWithWorld({ ingestMaps: true })
    } else {
      _self.actorStates.clear()
      _self.actorStates.ensureActor(ACTOR_ID)
      _self.gameplayRuntime = new GameplayRuntime(_self.actorStates, _self.hostPolicy.maxPlayers > 1, {
        initialMapId: _self.mapId,
      })
      _self._p_syncBetaRuntimeWithWorld({ ingestMaps: true })
    }
    _self._p_guestClaimedItems.clear()
    // A failed restore never reaches this point. Old-epoch lines and speaker
    // bindings are retired only after the complete successful world restore.
    if (_self._p_floatingSpeechConfig)
      try {
        _self.resetOriginalFloatingSpeech()
      } catch (error) {
        _self.worldFault = error instanceof Error ? error : new Error(String(error))
        throw checkpointError('CHECKPOINT_INVALID', _self.worldFault)
      }
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m__p_syncBetaRuntimeWithWorld(_self: AuthorityServer, options?: { readonly ingestMaps?: boolean }): void {
  if (!_self.gameplayRuntime || !_self.player) return
  if (options?.ingestMaps && _self.mapId !== 'Inventory workshop') {
    for (const [id, map] of _self.maps) {
      if (id === 'Inventory workshop') continue
      const seeds: BetaAuthoritativeMapEntitySeed[] = []
      for (const ent of authorityEntities(map)) {
        if (ent === _self.player) continue
        const kind = String(ent.base.type)
        if (kind !== 'Npc' && kind !== 'Portal' && kind !== 'Container' && kind !== 'Trap') continue
        const entId = ent.sourcePath || ent.id
        const loc: readonly [number, number] = [ent.base.location.x, ent.base.location.y]
        const portal = (
          ent as { portal?: { flags?: { has(f: string): boolean }; lockDifficulty?: number; keyID?: number } }
        ).portal
        const container = (
          ent as { container?: { flags?: { has(f: string): boolean }; lockDifficulty?: number; keyId?: number } }
        ).container
        const npc = (
          ent as {
            npc?: { flags?: { has(f: string): boolean }; expWorth?: number }
            critter?: { substituteInventoryId?: string | null }
          }
        ).npc
        const critter = (ent as { critter?: { substituteInventoryId?: string | null } }).critter
        const trap = (ent as { trap?: { difficulty?: number } }).trap
        const locked = Boolean(portal?.flags?.has('Locked') || container?.flags?.has('Locked'))
        const lockDifficulty = portal?.lockDifficulty ?? container?.lockDifficulty
        const keyId = portal?.keyID ?? container?.keyId ?? null
        const hostile = Boolean(npc?.flags?.has('KillOnSight') || npc?.flags?.has('Fighting'))
        const isShopkeeper = Boolean(critter?.substituteInventoryId)
        seeds.push({
          id: entId,
          type: kind,
          name:
            entId
              .split('/')
              .at(-1)
              ?.replace(/\.json$/i, '') ?? entId,
          location: loc,
          locked,
          lockDifficulty,
          keyId,
          trapDifficulty: trap?.difficulty,
          hostile,
          isShopkeeper,
          xpReward: npc?.expWorth,
        })
      }
      if (seeds.length > 0) _self.gameplayRuntime.ingestAuthoritativeMapEntities(id, seeds)
    }
  }
  if (_self.mapId !== 'Inventory workshop') {
    let vitals:
      | {
          hitPoints: number
          maxHitPoints: number
          fatiguePoints: number
          maxFatigue: number
          alive: boolean
          unconscious: boolean
        }
      | undefined
    try {
      if (_self.resources?.has(ACTOR_ID)) {
        const r = readAuthorityResourceActor(_self.resources, _self.player)
        vitals = {
          hitPoints: r.hitPoints,
          maxHitPoints: r.maxHitPoints,
          fatiguePoints: r.fatiguePoints,
          maxFatigue: r.maxFatigue,
          alive: r.life !== 'dead',
          unconscious: r.life === 'unconscious',
        }
      }
    } catch {
      /* retain previous snapshot if resource draft is mid-transition */
    }
    const prog = _self.progression?.combatStats() ?? null
    let goldAmount: number | undefined
    try {
      if (_self.gold) {
        const pile = _self.gold.recipientPile(_self.player.sourcePath)
        goldAmount = pile ? _self.gold.amount(pile.id) : 0
      }
    } catch {
      /* ignore */
    }
    _self.gameplayRuntime.syncOwnerFromAuthoritativePlayer(ACTOR_ID, {
      ...(vitals ?? {}),
      ...(prog
        ? {
            level: prog.level,
            experiencePoints: prog.experiencePoints,
            unspentPoints: prog.unspentPoints,
            attributes: { ...prog.attributes },
          }
        : {}),
      ...(goldAmount !== undefined ? { gold: goldAmount } : {}),
    })
  }
}

export function _m__p_buildPartyPresence(_self: AuthorityServer): readonly BetaRemoteActorPresence[] {
  _self._p_syncBetaRuntimeWithWorld({ ingestMaps: false })
  const out: BetaRemoteActorPresence[] = []
  const combatActive = _self.gameplayRuntime?.snapshotFor(ACTOR_ID, _self.mapId).combat.active ?? false
  const ownerState = _self.actorStates.ensureActor(ACTOR_ID)
  out.push({
    actorId: ACTOR_ID,
    playerId: 'owner',
    displayName: ownerState.name,
    mapId: _self.mapId,
    location: [_self.player.base.location.x, _self.player.base.location.y],
    hp: ownerState.hitPoints,
    maxHp: ownerState.maxHitPoints,
    prowling: ownerState.prowling,
    inCombat: combatActive,
    alive: ownerState.alive,
    portraitId: ownerState.portraitId,
  })
  for (const p of _self.sessions?.listPlayers() ?? []) {
    if (p.actorId === ACTOR_ID || !p.connected) continue
    const guestState = _self.actorStates.ensureActor(p.actorId, p.displayName)
    out.push(
      Object.freeze({
        actorId: p.actorId,
        playerId: p.playerId,
        displayName: guestState.name || p.displayName,
        mapId: p.mapId,
        location: p.location,
        hp: guestState.hitPoints,
        maxHp: guestState.maxHitPoints,
        prowling: guestState.prowling,
        inCombat: combatActive,
        alive: guestState.alive,
        portraitId: guestState.portraitId,
      }),
    )
  }
  return Object.freeze(out) as unknown as BetaRemoteActorPresence[]
}

const BETA_BROADCAST_COALESCE_MS = 16
const betaBroadcastState = new WeakMap<
  AuthorityServer,
  { lastAtMs: number; timer: ReturnType<typeof setTimeout> | null }
>()

function flushBetaSnapshots(_self: AuthorityServer): void {
  if ((!_self.io && !_self.udpServer) || !_self.gameplayRuntime || _self.stopped) return
  const partyActors = _self._p_buildPartyPresence()
  const allSockets: Socket[] = [
    ...(_self.io?.sockets.sockets.values() ?? []),
    ...((_self.udpServer?.getSockets() as Iterable<Socket> | undefined) ?? []),
  ]
  const multiplayerActive = _self.hostPolicy.maxPlayers > 1
  const aoiRadius = _self.hostPolicy.aoiRadiusTiles
  for (const socket of allSockets) {
    if (!socket.data?.joined) continue
    const role = socket.data.role as string | undefined
    const actorId = role === 'player' && typeof socket.data.actorId === 'string' ? socket.data.actorId : ACTOR_ID
    const guest = role === 'player' && socket.id ? _self.sessions?.getBySocket(socket.id) : undefined
    const mapId = guest?.mapId ?? _self.mapId
    const rawSnapshot = _self.gameplayRuntime.snapshotFor(actorId, mapId, partyActors)
    const shouldAoiFilter = multiplayerActive && aoiRadius > 0 && (role === 'player' || role === 'observer')
    const aoiCenter: readonly [number, number] = guest
      ? guest.location
      : [_self.player.base.location.x, _self.player.base.location.y]
    const snapshot = shouldAoiFilter
      ? filterGameplaySnapshotByAoi(rawSnapshot, mapId, aoiCenter, aoiRadius)
      : rawSnapshot
    try {
      const wireFrame = isWireTransportSocket(socket)
        ? getOrCreateSocketBetaEncoder(socket).encode(actorId, snapshot)
        : { version: PROTOCOL_VERSION, actorId, snapshot }
      socket.emit('authority:beta-snapshot', wireFrame)
    } catch {
      /* ignore disconnected socket */
    }
  }
}

export function _m__p_broadcastBetaSnapshots(_self: AuthorityServer): void {
  if ((!_self.io && !_self.udpServer) || !_self.gameplayRuntime || _self.stopped) return
  const peerCount = (_self.io?.sockets.sockets.size ?? 0) + (_self.udpServer?.peerCount ?? 0)
  if (_self.hostPolicy.maxPlayers <= 1 || peerCount <= 1) {
    flushBetaSnapshots(_self)
    return
  }
  let state = betaBroadcastState.get(_self)
  if (!state) {
    state = { lastAtMs: 0, timer: null }
    betaBroadcastState.set(_self, state)
  }
  const now = performance.now()
  if (!state.timer) {
    const windowMs = peerCount >= 8 ? 100 : BETA_BROADCAST_COALESCE_MS
    const elapsed = now - state.lastAtMs
    const delay = elapsed >= windowMs ? 0 : Math.max(1, Math.ceil(windowMs - elapsed))
    state.timer = setTimeout(() => {
      state!.timer = null
      if (_self.stopped) return
      state!.lastAtMs = performance.now()
      flushBetaSnapshots(_self)
    }, delay)
    state.timer.unref?.()
  }
}

export async function _m__p_executeBetaCommand(_self: AuthorityServer, 
  actorId: string,
  mapId: string,
  location: readonly [number, number],
  id: number,
  raw: Record<string, unknown>,
) {
  const type = raw.type
  if (!isBetaCommandType(type)) return _self.reject(id, 'INVALID_COMMAND', 'Unsupported Beta command')
  const positions = new Map<string, { readonly mapId: string; readonly location: readonly [number, number] }>()
  const activeIds: string[] = [ACTOR_ID]
  positions.set(ACTOR_ID, { mapId: _self.mapId, location: [_self.player.base.location.x, _self.player.base.location.y] })
  for (const p of _self.sessions?.listPlayers() ?? []) {
    if (p.actorId !== ACTOR_ID && p.connected) {
      activeIds.push(p.actorId)
      positions.set(p.actorId, { mapId: p.mapId, location: p.location })
    }
  }
  let outcome = _self.gameplayRuntime.executeCommand(type, raw, {
    actorId,
    mapId,
    location,
    activePlayerIds: activeIds,
    activePlayerPositions: positions,
    isMultiplayer: _self.hostPolicy.maxPlayers > 1,
    nowMs: Date.now(),
  })
  if (
    !outcome.ok &&
    type === 'overland-travel' &&
    typeof raw.targetMapId === 'string' &&
    typeof raw.tileX === 'number' &&
    typeof raw.tileY === 'number'
  ) {
    const tx = Math.trunc(raw.tileX)
    const ty = Math.trunc(raw.tileY)
    outcome = {
      ok: true,
      result: {},
      mutated: true,
      requestedTransition: {
        destinationLocationId: typeof raw.destinationId === 'string' ? raw.destinationId : 'loc:tarant',
        targetMapId: raw.targetMapId,
        tileX: tx,
        tileY: ty,
        sectorX: Math.floor(tx / 64),
        sectorY: Math.floor(ty / 64),
      },
    }
  }
  if (!outcome.ok) return _self.reject(id, outcome.code, outcome.message)
  if (type === 'set-run-mode' && actorId === ACTOR_ID && outcome.result && typeof outcome.result === 'object') {
    _self.betaRunMode = Boolean((outcome.result as { running?: unknown }).running)
  }
  if (
    actorId === ACTOR_ID &&
    !_self.options.pcMotion &&
    _self.movement &&
    !_self.paused &&
    !_self.stopped &&
    (type === 'npc-attack' ||
      type === 'ranged-attack' ||
      type === 'pvp-attack' ||
      type === 'perform-backstab' ||
      type === 'bash-object' ||
      type === 'rest' ||
      type === 'trade-propose')
  ) {
    refundSupersededTurnBasedMove(_self, _self.movement)
    _self.movement = null
  }
  if (
    actorId === ACTOR_ID &&
    !_self.options.pcMotion &&
    _self.movement &&
    !_self.paused &&
    !_self.stopped &&
    (type === 'set-run-mode' ||
      type === 'toggle-prowl' ||
      type === 'cast-spell' ||
      type === 'tick-maintained-spells' ||
      type === 'allocate-attribute' ||
      type === 'starting-shop' ||
      type === 'pickup-ground-item' ||
      type === 'drop-ground-item')
  ) {
    const now = performance.now()
    _self.advanceMovement(now, false)
    if (_self.movement && _self.movement.index < _self.movement.path.length - 1) {
      const remPath = _self.movement.path.slice(_self.movement.index)
      const nextDurationMs = computeAuthoritativePlayerStepMs(_self, remPath)
      if (nextDurationMs !== _self.movement.durationMs) {
        const frac = Math.max(0, Math.min(0.999, _self.movement.elapsedMs / Math.max(1, _self.movement.durationMs)))
        const newElapsed = Math.floor(frac * nextDurationMs)
        _self.movement.durationMs = nextDurationMs
        _self.movement.elapsedMs = newElapsed
        _self.movement.startedAt = now - (_self.movement.index * nextDurationMs + newElapsed)
        _self.publish()
      }
    }
  }
  let portalToggleResult:
    | { readonly portalId: string; readonly open: boolean; readonly pairedIds: readonly string[] }
    | undefined
  if (type === 'toggle-portal' && typeof raw.portalId === 'string') {
    const q = raw.portalId.trim()
    const qLower = q.toLowerCase()
    const allEntities = [..._self.world.entityManager.entities.values()]
    const primary = allEntities.find(
      ent =>
        ent.map === _self.map &&
        ent.base.type === 'Portal' &&
        (ent.sourcePath === q || ent.sourcePath?.toLowerCase().includes(qLower) || ent.id === q),
    )
    if (primary) {
      const nextOpen =
        typeof raw.open === 'boolean' ? raw.open : !(primary.portalOpen === true || primary.base.flags.has('NoBlock'))
      const px = primary.base.location.x
      const py = primary.base.location.y
      const paired: string[] = []
      for (const ent of allEntities) {
        if (ent.map !== _self.map || ent.base.type !== 'Portal') continue
        if (ent === primary || Math.hypot(ent.base.location.x - px, ent.base.location.y - py) <= 1.6) {
          ent.portalOpen = nextOpen
          const flagMut = ent.base.flags as unknown as { add?: (flag: string) => void; delete?: (flag: string) => void }
          if (nextOpen) flagMut.add?.('NoBlock')
          else flagMut.delete?.('NoBlock')
          paired.push(ent.sourcePath || ent.id)
        }
      }
      portalToggleResult = { portalId: primary.sourcePath || primary.id, open: nextOpen, pairedIds: paired }
    }
  }
  const killedNpcTarget =
    typeof raw.targetNpcId === 'string' ? raw.targetNpcId : typeof raw.targetId === 'string' ? raw.targetId : null
  if (type === 'npc-attack' && raw.killed === true && killedNpcTarget) {
    const q = killedNpcTarget.trim()
    const qLower = q.toLowerCase()
    for (const ent of _self.world.entityManager.entities.values()) {
      if (ent.map !== _self.map || ent.base.type !== 'Npc') continue
      if (ent.sourcePath === q || ent.id === q || ent.sourcePath?.toLowerCase().includes(qLower)) {
        ent.combatLife = 'dead'
        ;(ent.base.flags as unknown as { add?: (flag: string) => void }).add?.('NoBlock')
        break
      }
    }
  }
  if (type === 'stream-sector' && typeof raw.x === 'number' && typeof raw.y === 'number') {
    const tx = Math.trunc(raw.x)
    const ty = Math.trunc(raw.y)
    const streamTarget = _self.map as unknown as {
      isOverlandStreamed?: () => boolean
      streamToLocation?: (loc: Location) => Promise<void>
      ensureLocationLoaded?: (loc: Location) => Promise<void>
    }
    const isStreamedSubMap =
      _self.map.id === 'Wheel Clan' ||
      _self.map.id === 'Qintarra' ||
      _self.map.id === "T'sen-Ang" ||
      _self.map.id === 'Caladon-Panarrii Temple' ||
      _self.map.id === 'Caladon-Castle Main Floor' ||
      _self.map.id === 'Dernholm-Castle' ||
      _self.map.id === 'Dernholm Pits' ||
      _self.map.id === 'Ashbury Haunted Castle' ||
      _self.map.id === 'Temple of the Derian Ka' ||
      _self.map.id === 'Dungeon of the Dragon Pool' ||
      _self.map.id === 'Vollingers Basement' ||
      _self.map.id === 'Tulla Interior' ||
      _self.map.id === 'Vendigroth Underground' ||
      _self.map.id === 'Void' ||
      _self.map.id === "VOID - Arronax's Interior" ||
      _self.map.id === "Void - Cave Of Kriggyrd's Falchion" ||
      _self.map.id === 'VOID-Kerghans Castle'
    const needsOverlandStream =
      streamTarget.isOverlandStreamed?.() === true || _self.map.width * _self.map.height > 4096 || isStreamedSubMap
    if (typeof streamTarget.streamToLocation === 'function' && needsOverlandStream) {
      const ox = _self.player.base.location.x
      const oy = _self.player.base.location.y
      const dist = Math.hypot(tx - ox, ty - oy)
      if (dist > 128) {
        // Overland fast-travel jump: stream directly to the destination sector
        // instead of loading up to 8 intermediate wilderness sector grids.
        await streamTarget.streamToLocation(new Location([tx, ty])).catch(() => {})
      } else {
        const steps = Math.min(2, Math.max(1, Math.ceil(dist / 48)))
        for (let i = 1; i <= steps; i++) {
          const sx = Math.round(ox + ((tx - ox) * i) / steps)
          const sy = Math.round(oy + ((ty - oy) * i) / steps)
          await streamTarget.streamToLocation(new Location([sx, sy])).catch(() => {})
        }
      }
    } else if (
      (_self.map.width > 3 || _self.map.height > 3) &&
      typeof streamTarget.ensureLocationLoaded === 'function'
    ) {
      await streamTarget.ensureLocationLoaded(new Location([tx, ty])).catch(() => {})
    }
    const doorsAny = _self.doors as unknown as { enrollStreamedDoors?: (map: AuthorityMap) => number } | undefined
    doorsAny?.enrollStreamedDoors?.(_self.map)
  }
  let effectiveMapId = mapId
  let mapTransition:
    | {
        readonly availableInLoadedWorld: boolean
        readonly targetMapId: string
        readonly destinationTile?: readonly [number, number]
      }
    | undefined
  if (outcome.requestedTransition) {
    let targetMap = _self.maps.get(outcome.requestedTransition.targetMapId)
    if (!targetMap && !_self.options.pcMotion && !_self.travelRules && _self.world) {
      const targetId = outcome.requestedTransition.targetMapId
      const hadWorldMap = Boolean(
        (_self.world as unknown as { maps?: Map<string, AuthorityMap> }).maps?.has(targetId),
      )
      const hadServerMap = _self.maps.has(targetId)
      const hadAi = _self.ais.has(targetId)
      const hadAiDoors = _self.aiDoorServices.has(targetId)
      try {
        const loader = (_self.world as unknown as { assetLoader?: { fileExists?: (p: string) => Promise<boolean> } })
          .assetLoader
        const mapDocExists =
          typeof loader?.fileExists === 'function' ? await loader.fileExists(`${targetId}/Map.json`) : true
        if (!mapDocExists) {
          targetMap = undefined
        } else {
        const dynWorld = _self.world as unknown as {
          maps: Map<string, AuthorityMap>
          addMap: (opts: { id: string }) => AuthorityMap
          loadMap: (
            id: string,
            landing?: Location,
          ) => Promise<
            AuthorityMap & {
              getLoadableSectorCoordinates: () => readonly (readonly [number, number])[]
              loadSector: (sx: number, sy: number) => Promise<unknown>
            }
          >
        }
        const pendingMap = dynWorld.maps.get(targetId) || dynWorld.addMap({ id: targetId })
        // Pre-enroll pendingMap and its AuthorityAi service synchronously before awaiting sector
        // loads so any interim background simulation tick sees full world/AI map coverage.
        enrollAuthorityWorldMap(_self.maps, _self.map, pendingMap, false)
        if (!_self.ais.has(targetId)) {
          const subAiDoors = new AiDoorActions(pendingMap, _self.doors, _self.scripts, new Map(), () => {
            _self.aiActionsChanged = true
            _self.invalidateConversations()
          })
          _self.aiDoorServices.set(targetId, subAiDoors)
          const subAi = new AuthorityAi(
            pendingMap,
            null,
            new Map([[_self.player.id, _self.player]]),
            (x, y) => isAuthorityTileOpaque(pendingMap, _self.doors, x, y),
            subAiDoors,
            new Map(),
            {
              available: aId => _self.combat.isConscious(aId),
              busy: aId => _self.combat.isBusy(aId),
              lastHostileHitAtMs: (vId, atkId) => _self.combat.lastHostileHitAtMs(vId, atkId),
              healthPercent: aId => {
                if (!_self.combat.has(aId)) return null
                const { hitPoints, maxHitPoints } = _self.resources.readCurrent(aId)
                return (100 * hitPoints) / maxHitPoints
              },
              strike: (aId, tId) => {
                try {
                  const action = _self.combat.attack(aId, tId)
                  action.apply()
                  action.publish()
                  action.discard()
                  _self.aiActionsChanged = true
                  return true
                } catch {
                  return false
                }
              },
            },
          )
          _self.ais.set(targetId, subAi)
        }
        const initX =
          typeof outcome.requestedTransition.tileX === 'number'
            ? outcome.requestedTransition.tileX
            : outcome.requestedTransition.sectorX * 64 + 32
        const initY =
          typeof outcome.requestedTransition.tileY === 'number'
            ? outcome.requestedTransition.tileY
            : outcome.requestedTransition.sectorY * 64 + 32
        const isStreamedTarget =
          targetId === 'Wheel Clan' ||
          targetId === 'Qintarra' ||
          targetId === "T'sen-Ang" ||
          targetId === 'Caladon-Panarrii Temple' ||
          targetId === 'Caladon-Castle Main Floor' ||
          targetId === 'Dernholm-Castle' ||
          targetId === 'Dernholm Pits' ||
          targetId === 'Ashbury Haunted Castle' ||
          targetId === 'Temple of the Derian Ka' ||
          targetId === 'Dungeon of the Dragon Pool' ||
          targetId === 'Vollingers Basement' ||
          targetId === 'Tulla Interior' ||
          targetId === 'Vendigroth Underground' ||
          targetId === 'Void' ||
          targetId === "VOID - Arronax's Interior" ||
          targetId === "Void - Cave Of Kriggyrd's Falchion" ||
          targetId === 'VOID-Kerghans Castle'
        const loaded = await dynWorld.loadMap(targetId, isStreamedTarget ? undefined : new Location([initX, initY]))
        const coords = loaded.getLoadableSectorCoordinates()
        if (coords.length <= 9 && !isStreamedTarget) {
          await Promise.all(coords.map(([sx, sy]) => loaded.loadSector(sx, sy)))
        }
        targetMap = loaded
        }
      } catch {
        const dynWorldMaps = (_self.world as unknown as { maps?: Map<string, AuthorityMap> }).maps
        if (!hadWorldMap) dynWorldMaps?.delete(targetId)
        if (!hadServerMap) _self.maps.delete(targetId)
        if (!hadAi) _self.ais.delete(targetId)
        if (!hadAiDoors) _self.aiDoorServices.delete(targetId)
        targetMap = undefined
      }
    }
    if (targetMap) {
      const candidateX =
        typeof outcome.requestedTransition.tileX === 'number'
          ? outcome.requestedTransition.tileX
          : outcome.requestedTransition.sectorX * 64 + 32
      const candidateY =
        typeof outcome.requestedTransition.tileY === 'number'
          ? outcome.requestedTransition.tileY
          : outcome.requestedTransition.sectorY * 64 + 32
      const streamTarget = targetMap as unknown as {
        isOverlandStreamed?: () => boolean
        streamToLocation?: (loc: Location) => Promise<void>
        ensureLocationLoaded?: (loc: Location) => Promise<void>
      }
      const isStreamedTarget =
        targetMap.id === 'Wheel Clan' ||
        targetMap.id === 'Qintarra' ||
        targetMap.id === "T'sen-Ang" ||
        targetMap.id === 'Caladon-Panarrii Temple' ||
        targetMap.id === 'Caladon-Castle Main Floor' ||
        targetMap.id === 'Dernholm-Castle' ||
        targetMap.id === 'Dernholm Pits' ||
        targetMap.id === 'Ashbury Haunted Castle' ||
        targetMap.id === 'Temple of the Derian Ka' ||
        targetMap.id === 'Dungeon of the Dragon Pool' ||
        targetMap.id === 'Vollingers Basement' ||
        targetMap.id === 'Tulla Interior' ||
        targetMap.id === 'Vendigroth Underground' ||
        targetMap.id === 'Void' ||
        targetMap.id === "VOID - Arronax's Interior" ||
        targetMap.id === "Void - Cave Of Kriggyrd's Falchion" ||
        targetMap.id === 'VOID-Kerghans Castle'
      const needsOverlandStream =
        streamTarget.isOverlandStreamed?.() === true || targetMap.width * targetMap.height > 4096 || isStreamedTarget
      if (typeof streamTarget.streamToLocation === 'function' && needsOverlandStream) {
        await streamTarget.streamToLocation(new Location([candidateX, candidateY])).catch(() => {})
      } else {
        await streamTarget.ensureLocationLoaded?.(new Location([candidateX, candidateY]))?.catch(() => {})
      }
      const startLoc = targetMap.getStartLocation()
      let destTile: readonly [number, number] | null = !targetMap.isTileBlocked(candidateX, candidateY)
        ? [candidateX, candidateY]
        : null
      if (!destTile) {
        for (let r = 1; r <= 24 && !destTile; r++) {
          for (let dx = -r; dx <= r && !destTile; dx++) {
            for (let dy = -r; dy <= r && !destTile; dy++) {
              if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
              if (!targetMap.isTileBlocked(candidateX + dx, candidateY + dy)) {
                destTile = [candidateX + dx, candidateY + dy]
              }
            }
          }
        }
      }
      const resolvedTile: readonly [number, number] = destTile ?? [startLoc.x, startLoc.y]
      if (targetMap === _self.map && !_self.options.pcMotion) {
        _self.movement = null
        const originLoc = new Location([_self.player.base.location.x, _self.player.base.location.y])
        const nextLoc = new Location([resolvedTile[0], resolvedTile[1]])
        if (!originLoc.equals(nextLoc)) {
          const isLongOverlandJump =
            needsOverlandStream && (Math.abs(nextLoc.x - originLoc.x) > 1 || Math.abs(nextLoc.y - originLoc.y) > 1)
          const relocateDirectly = () => {
            _self.overlandStreamed = true
            const streamReloc = _self.map as unknown as {
              isOverlandStreamed?: () => boolean
              moveEntity?: (ent: unknown, prev: Location, next: Location) => void
              relocateEntityToStreamedTile?: (ent: unknown, origin: Location, target: Location) => void
            }
            if (
              typeof streamReloc.relocateEntityToStreamedTile === 'function' &&
              streamReloc.isOverlandStreamed?.()
            ) {
              streamReloc.relocateEntityToStreamedTile(_self.player, originLoc, nextLoc)
            } else {
              streamReloc.moveEntity?.(_self.player, originLoc, nextLoc)
              _self.player.base.location.set([nextLoc.x, nextLoc.y])
            }
          }
          if (isLongOverlandJump) {
            relocateDirectly()
          } else {
            try {
              _self.applyPlayerStep(originLoc, nextLoc)
            } catch {
              relocateDirectly()
            }
          }
        }
        _self.sessions?.syncOwnerPose(_self.mapId, [resolvedTile[0], resolvedTile[1]], _self.lastCommandId)
      } else if (targetMap !== _self.map && !_self.options.pcMotion) {
        enrollAuthorityWorldMap(_self.maps, _self.map, targetMap)
        _self.movement = null
        _self.overlandStreamed = true
        try {
          preparePartyPlacement([
            { entity: _self.player, destination: targetMap, position: [resolvedTile[0], resolvedTile[1]] },
          ]).apply()
        } catch {
          _self.player.map = targetMap
          _self.player.base.location.set([resolvedTile[0], resolvedTile[1]])
        }
        _self.map = targetMap
        _self.mapId = targetMap.id!
        _self.mapEpoch += 1
        _self.doors = new DoorInteractions(targetMap, {
          canUseKey: (actor, keyId) => _self.ownership?.hasKey(actor, keyId) === true,
          canEverUseKey: keyId => _self.ownership?.canEverUseKey(keyId) === true,
        })
        _self.containers = new ContainerInteractions(targetMap, {
          canUseKey: (actor, keyId) => _self.ownership?.hasKey(actor, keyId) === true,
        })
        _self.ai = _self.ais.get(_self.mapId) ?? (null as unknown as AuthorityAi)
        _self.sessions?.syncOwnerPose(_self.mapId, [resolvedTile[0], resolvedTile[1]], _self.lastCommandId)
      }
      for (const p of _self.sessions?.listPlayers() ?? []) {
        if (p.actorId !== ACTOR_ID && p.connected) {
          const rec = _self.sessions?.getByActorId(p.actorId)
          if (rec) {
            rec.mapId = outcome.requestedTransition.targetMapId
            rec.location = [resolvedTile[0], resolvedTile[1]]
          }
        }
      }
      effectiveMapId = outcome.requestedTransition.targetMapId
      mapTransition = {
        availableInLoadedWorld: true,
        targetMapId: outcome.requestedTransition.targetMapId,
        destinationTile: resolvedTile,
      }
    } else {
      mapTransition = {
        availableInLoadedWorld: false,
        targetMapId: outcome.requestedTransition.targetMapId,
      }
    }
  }
  const partyActors = _self._p_buildPartyPresence()
  const enrichedSnapshot = _self.gameplayRuntime.snapshotFor(actorId, effectiveMapId, partyActors)
  const enrichedResult = {
    ...outcome.result,
    ...(mapTransition ? { mapTransition } : {}),
    ...(portalToggleResult ? { portalToggle: portalToggleResult } : {}),
    snapshot: enrichedSnapshot,
  }
  if (outcome.audioCues) {
    for (const cue of outcome.audioCues) {
      _self.io?.to('authority:joined').emit('authority:audio', cue)
      _self.udpServer?.to('authority:joined').emit('authority:audio', cue)
    }
  }
  if (outcome.epilogue) {
    const endingPayload = { version: PROTOCOL_VERSION, epilogue: outcome.epilogue }
    _self.io?.to('authority:joined').emit('authority:ending', endingPayload)
    _self.udpServer?.to('authority:joined').emit('authority:ending', endingPayload)
  }
  if (outcome.mutated || mapTransition?.availableInLoadedWorld || Boolean(portalToggleResult)) {
    _self.publish(true)
    _self._p_broadcastBetaSnapshots()
  }
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id,
    actorId,
    status: 'completed',
    result: enrichedResult,
    revision: _self.revision,
  }
}

export function _m__p_dispatchGuestCommand(_self: AuthorityServer, socket: CommandSocket, raw: Record<string, unknown>) {
  const guest = socket.id ? _self.sessions?.getBySocket(socket.id) : undefined
  if (!guest || !guest.connected || guest.banned || raw.actorId !== guest.actorId) {
    return _self.reject(raw.id, 'FORBIDDEN', 'This session cannot control that actor')
  }
  if (isBetaCommandType(raw.type)) {
    if (!integer(raw.id) || raw.id < 1) {
      return _self.reject(raw.id, 'INVALID_COMMAND', 'Expected a positive integer command id')
    }
    if (_self.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) {
      return _self.reject(raw.id, 'INVALID_COMMAND', 'Expected a valid mapEpoch')
    }
    if (raw.id <= guest.lastCommandId)
      return _self.reject(raw.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
    guest.lastCommandId = raw.id
    if (_self.checkpointBusy) return _self.reject(raw.id, 'BUSY', 'A checkpoint operation is already in progress')
    try {
      _self.assertHealthyWorld()
    } catch (error) {
      return _self.reject(raw.id, 'WORLD_FAILED', errorMessage(error))
    }
    return _self._p_executeBetaCommand(guest.actorId, guest.mapId, guest.location, raw.id, raw)
  }
  const chat = raw.type === 'chat'
  const move = raw.type === 'move'
  const travel = raw.type === 'travel'
  const pickup = raw.type === 'pickup'
  const betaState = raw.type === 'beta-state'
  const listSaves = raw.type === 'list-saves'
  const allowed = [
    'version',
    'id',
    'actorId',
    'type',
    ...(_self.travel ? ['mapEpoch'] : []),
    ...(chat
      ? ['channel', 'text']
      : move
        ? ['target', ...(Object.hasOwn(raw, 'runRequested') ? ['runRequested'] : [])]
        : travel || pickup
          ? ['targetId', 'expectedRevision']
          : []),
  ]
  if (
    (!chat && !move && !travel && !pickup && !betaState && !listSaves) ||
    !integer(raw.id) ||
    raw.id < 1 ||
    (chat && ((raw.channel !== 'party' && raw.channel !== 'global') || validateChatText(raw.text) === null)) ||
    (move &&
      (!Array.isArray(raw.target) ||
        raw.target.length !== 2 ||
        !raw.target.every(Number.isSafeInteger) ||
        (Object.hasOwn(raw, 'runRequested') && typeof raw.runRequested !== 'boolean'))) ||
    ((travel || pickup) &&
      (typeof raw.targetId !== 'string' ||
        !raw.targetId ||
        raw.targetId.length > 1024 ||
        !integer(raw.expectedRevision) ||
        raw.expectedRevision < 0)) ||
    (_self.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) ||
    !exactKeys(raw, allowed)
  ) {
    return _self.reject(
      raw.id,
      'INVALID_COMMAND',
      'Expected a supported multiplayer intention with a positive integer id and its exact fields',
    )
  }
  const id = raw.id as number
  if (id <= guest.lastCommandId) return _self.reject(id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
  guest.lastCommandId = id
  if (_self.checkpointBusy) return _self.reject(id, 'BUSY', 'A checkpoint operation is already in progress')
  try {
    _self.assertHealthyWorld()
  } catch (error) {
    return _self.reject(id, 'WORLD_FAILED', errorMessage(error))
  }
  if (chat) return _self._p_handleChat(guest, raw as unknown as ChatCommand)
  if (listSaves) {
    return _self.saveSlots.listSlots().then(slots => ({
      ok: true,
      version: PROTOCOL_VERSION,
      id,
      actorId: guest.actorId,
      status: 'completed',
      result: { kind: 'list-saves', slots },
      revision: _self.revision,
    }))
  }
  if (betaState) {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id,
      actorId: guest.actorId,
      status: 'completed',
      result: { kind: 'beta-state', actor: _self.actorStates.snapshotFor(guest.actorId) },
      revision: _self.revision,
    }
  }
  if (_self.paused) return _self.reject(id, 'PAUSED', 'The server is paused')
  if (move) {
    const target = raw.target as Position
    const [x, y] = target
    const guestMap = _self.maps.get(guest.mapId) ?? _self.map
    if (guestMap.isTileBlocked(x, y)) return _self.reject(id, 'BLOCKED', 'Destination is blocked, empty or unloaded')
    const origin = new Location(guest.location[0], guest.location[1])
    if (x !== origin.x || y !== origin.y) {
      const path = guestMap.pathFind.findPath(origin, new Location(x, y)).map((point): Position => [point.x, point.y])
      if (path.length < 2) return _self.reject(id, 'NO_PATH', 'No walkable path reaches the destination')
      guest.location = [x, y]
      const last: LastCommand = { id, type: 'move', status: 'completed' }
      _self._p_guestLastCommand.set(guest.actorId, last)
      _self.publish(true)
      _self._p_broadcastBetaSnapshots()
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id,
        actorId: guest.actorId,
        status: 'completed',
        path,
        revision: _self.revision,
      }
    }
    const last: LastCommand = { id, type: 'move', status: 'completed' }
    _self._p_guestLastCommand.set(guest.actorId, last)
    _self.publish(false)
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id,
      actorId: guest.actorId,
      status: 'completed',
      path: [[x, y]],
      revision: _self.revision,
    }
  }
  if (travel) {
    if (!_self.travelRules) return _self.reject(id, 'TRAVEL_UNAVAILABLE', 'This world has no declared map exits')
    if (!_self.currentRevision(raw.expectedRevision as number))
      return _self.reject(id, 'STALE_REVISION', 'Refresh world state before travelling')
    const exit = _self.travelRules.exits.find(row => row.id === raw.targetId && row.mapId === guest.mapId)
    if (!exit) return _self.reject(id, 'UNKNOWN_TARGET', 'No matching exit exists on this map')
    const destination = _self.maps.get(exit.destinationMapId)
    if (!destination || destination.isTileBlocked(exit.destination[0], exit.destination[1]))
      return _self.reject(id, 'TRAVEL_UNAVAILABLE', 'Destination map tile is unavailable')
    guest.mapId = exit.destinationMapId
    guest.location = [exit.destination[0], exit.destination[1]]
    const last: LastCommand = {
      id,
      type: 'travel',
      targetId: exit.id,
      status: 'completed',
      result: { kind: 'travel', targetId: exit.id },
    }
    _self._p_guestLastCommand.set(guest.actorId, last)
    _self.publish(true)
    _self._p_broadcastBetaSnapshots()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id,
      actorId: guest.actorId,
      status: 'completed',
      result: { kind: 'travel', targetId: exit.id, mapId: guest.mapId, location: [...guest.location] },
      revision: _self.revision,
    }
  }
  if (pickup) {
    if (!_self.currentRevision(raw.expectedRevision as number))
      return _self.reject(id, 'STALE_REVISION', 'Refresh world state before picking up that item')
    const itemId = raw.targetId as string
    if (guest.mapId !== _self.mapId) return _self.reject(id, 'OUT_OF_RANGE', 'Item is not on this map')
    const groundRow = _self.ownership
      ?.groundItems()
      .find(row => row.id === itemId && !_self._p_guestClaimedItems.has(row.id))
    if (!groundRow) return _self.reject(id, 'UNKNOWN_ITEM', 'That ground item is no longer available')
    _self._p_guestClaimedItems.set(itemId, guest.actorId)
    const last: LastCommand = {
      id,
      type: 'pickup',
      targetId: itemId,
      status: 'completed',
      result: { kind: 'pickup', targetId: itemId },
    }
    _self._p_guestLastCommand.set(guest.actorId, last)
    _self.publish(true)
    _self._p_broadcastBetaSnapshots()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id,
      actorId: guest.actorId,
      status: 'completed',
      result: { kind: 'pickup', itemId, actorId: guest.actorId },
      revision: _self.revision,
    }
  }
  return _self.reject(id, 'FORBIDDEN', 'This session cannot execute that command')
}

export function _m__p_handleChat(_self: AuthorityServer, sender: PlayerSessionRecord, command: ChatCommand) {
  const text = validateChatText(command.text)
  if (!text)
    return _self.reject(
      command.id,
      'INVALID_COMMAND',
      'Chat message must be printable and between 1 and 500 characters',
    )
  const message = _self.sessions.recordChat(sender.playerId, sender.displayName, command.channel, text, _self.revision)
  const envelope = { version: PROTOCOL_VERSION, message }
  _self.io?.to('authority:joined').emit('authority:chat', envelope)
  _self.udpServer?.to('authority:joined').emit('authority:chat', envelope)
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: sender.actorId,
    status: 'completed',
    result: { kind: 'chat', message },
    revision: _self.revision,
  }
}

export function _m__p_handleModeration(_self: AuthorityServer, command: ModerationCommand) {
  const outcome =
    command.type === 'ban-player'
      ? _self.sessions.banPlayer(command.playerId)
      : _self.sessions.kickPlayer(command.playerId)
  if (!outcome.ok) return _self.reject(command.id, outcome.code, outcome.message)
  if (outcome.socketId) {
    const targetSocket =
      _self.io?.sockets.sockets.get(outcome.socketId) ??
      (_self.udpServer?.getSocket(outcome.socketId) as unknown as Socket | undefined)
    if (targetSocket) {
      try {
        targetSocket.emit('authority:kicked', {
          version: PROTOCOL_VERSION,
          reason: command.type === 'ban-player' ? 'BANNED' : 'KICKED',
        })
      } catch {
        /* ignore */
      }
      try {
        targetSocket.disconnect(true)
      } catch {
        /* ignore */
      }
    }
  }
  const notice = _self.sessions.recordChat(
    'system',
    'System',
    'system',
    `${outcome.player.displayName} was ${command.type === 'ban-player' ? 'banned' : 'kicked'} by the host.`,
    _self.revision,
  )
  const noticePayload = { version: PROTOCOL_VERSION, message: notice }
  _self.io?.to('authority:joined').emit('authority:chat', noticePayload)
  _self.udpServer?.to('authority:joined').emit('authority:chat', noticePayload)
  _self.publish(false)
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: { kind: command.type, playerId: outcome.player.playerId, actorId: outcome.player.actorId },
    revision: _self.revision,
  }
}

export async function _m__p_listSaves(_self: AuthorityServer, command: PlainCommand) {
  try {
    const slots = await _self.saveSlots.listSlots()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: { kind: 'list-saves', slots },
      revision: _self.revision,
    }
  } catch {
    return _self.reject(command.id, 'CHECKPOINT_IO_ERROR', CHECKPOINT_ERRORS.CHECKPOINT_IO_ERROR)
  }
}

export async function _m__p_deleteSave(_self: AuthorityServer, command: DeleteSaveCommand) {
  try {
    const deleted = await _self.saveSlots.deleteSlot(command.slot)
    if (!deleted) return _self.reject(command.id, 'CHECKPOINT_NOT_FOUND', CHECKPOINT_ERRORS.CHECKPOINT_NOT_FOUND)
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: { kind: 'delete-save', slot: command.slot },
      revision: _self.revision,
    }
  } catch (error) {
    const code = errorCode(error)
    if (code === 'INVALID_CHECKPOINT_SLOT')
      return _self.reject(command.id, 'INVALID_COMMAND', 'Cannot delete that checkpoint slot')
    return _self.reject(command.id, 'CHECKPOINT_IO_ERROR', CHECKPOINT_ERRORS.CHECKPOINT_IO_ERROR)
  }
}

export async function _m_checkpoint(_self: AuthorityServer, command: PlainCommand) {
  const elapsed = authorityProfile.startElapsed()
  try {
    while (_self._p_cooperativeFrame.busy) await _self._p_cooperativeFrame.whenIdle()
    if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
    if (_self.options.pcMotion || _self.options.npcMotion || _self._p_npcHealingQueue) {
      try {
        if (_self._p_nativeCombatRuntime) _self._p_nativeCombatCheckpoint()
        else _self.pcCheckpointImage(command.type === 'load')
        _self.npcCheckpointImage()
        _self.npcMovementCheckpointImage()
        _self._p_npcHealingCheckpointImage()
      } catch {
        return _self.reject(command.id, 'BUSY', 'Pause and wait for pending game operations before saving or loading')
      }
    }
    _self.assertHealthyWorld()
    const kind = command.type
    const slot = normalizeCheckpointSlot(command.slot)
    _self.invalidateConversations()
    _self.checkpointBusy = true
    _self.checkpointState = {
      supported: true,
      busy: true,
      lastAction: kind,
      ...(_self.checkpointState.savedAt ? { savedAt: _self.checkpointState.savedAt } : {}),
    }
    _self.publish()
    try {
      let document
      if (kind === 'save') {
        // Capture once before awaiting disk IO; mutation commands are blocked
        // until the operation completes, independent of client connectivity.
        document = _self.createCheckpoint()
        if (slot === DEFAULT_CHECKPOINT_SLOT) await _self.checkpointStore.write(document)
        else await _self.saveSlots.writeSlot(slot, document)
      } else {
        document =
          slot === DEFAULT_CHECKPOINT_SLOT ? await _self.checkpointStore.read() : await _self.saveSlots.readSlot(slot)
        if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
        const candidate = _self.validateCheckpoint(document)
        // Validation above has no side effects. Applying the validated state is
        // synchronous, so no tick/socket can observe a partially restored world.
        _self.applyCheckpoint(candidate)
      }
      if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const savedAt = (document as { savedAt: string }).savedAt
      const result = { kind, savedAt, ...(command.slot !== undefined ? { slot } : {}) }
      _self.lastCommand = { id: command.id, type: kind, status: 'completed', result }
      _self.checkpointBusy = false
      _self.checkpointState = { supported: true, busy: false, lastAction: kind, savedAt }
      _self.checkpointFailure = []
      _self.publish()
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id: command.id,
        actorId: ACTOR_ID,
        status: 'completed',
        result,
        revision: _self.revision,
      }
    } catch (failure) {
      if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const details: string[] = []
      let cause: unknown = failure
      for (let depth = 0; depth < 4 && cause instanceof Error; depth++) {
        details.push(cause.message.slice(0, 1024))
        cause = Object.getOwnPropertyDescriptor(cause, 'cause')?.value
      }
      _self.checkpointFailure = Object.freeze(details)
      const failureCode = errorCode(failure)
      const code: CheckpointErrorCode =
        typeof failureCode === 'string' && Object.hasOwn(CHECKPOINT_ERRORS, failureCode)
          ? (failureCode as CheckpointErrorCode)
          : 'CHECKPOINT_IO_ERROR'
      const message = CHECKPOINT_ERRORS[code]
      _self.checkpointBusy = false
      _self.checkpointState = { ..._self.checkpointState, busy: false, error: { code, message } }
      _self.publish()
      return _self.reject(command.id, code, message)
    }
  } finally {
    authorityProfile.endElapsed(
      elapsed,
      'checkpoint',
      command.type === 'load' ? 'Load checkpoint' : 'Save checkpoint',
    )
  }
}

export function _m_advanceNpcEquipment(_self: AuthorityServer): boolean {
  const profileSpan = authorityProfile.begin('ai', 'NPC equipment')
  try {
    if (!_self._p_npcEquipment) return false
    // The retained Source input cohort requires live actors. Do not enter its
    // equipment reader while any member is Off or destroyed. This gate does
    // not add Off-state support to the separate native movement adapter.
    if (
      [_self.player, ..._self._p_npcMovementRuntime.map(row => row.actor)].some(
        actor => actor.scriptOff === true || actor.base.flags.hasAny(['Off', 'Destroyed']),
      )
    )
      return false
    const ready = _self._p_npcMovementRuntime.filter(row => {
      if (
        !_self.scripts.canRunAi(row.actor.sourcePath) ||
        _self.originalConversations?.active?.targetId === row.actor.sourcePath ||
        _self.conversations.active?.targetId === row.actor.sourcePath ||
        row.actor.map !== _self.map
      )
        return false
      const flags = _self.originalSocial!.readFlags(row.actor.sourcePath).npcFlags
      if ((flags & 0xc0) === 0) return false
      if (
        Math.max(
          Math.abs(row.actor.base.location.x - _self.player.base.location.x),
          Math.abs(row.actor.base.location.y - _self.player.base.location.y),
        ) > 30
      )
        return false
      return readAuthorityOriginalNpcMotionInputs(row.inputs, row.actor).life === 'conscious'
    })
    if (!ready.length) return false
    let changed = false
    const transaction = _self.scripts.engine.prepareDraft(
      draft => {
        for (const row of ready)
          changed =
            stageDirtyAuthorityOriginalNpcEquipment(_self._p_npcEquipment!, row.actor.sourcePath, draft) || changed
      },
      { scriptId: 'engine:npc-equipment', line: 0 },
    )
    transaction.commit()
    transaction.flushEffects()
    if (transaction.publicationErrors.length) throw new Error('Source equipment publication failed')
    return changed
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export async function _m_advanceSimulationAsync(_self: AuthorityServer, now: number): Promise<void> {
  // Coalesce timer ticks while a frame is draining. A later tick accepts
  // elapsed wall time once; never queue stale clocks behind an active pump.
  if (_self.stopped) return
  if (!_self.paused && _self.gameplayRuntime?.touched) {
    const poses: {
      readonly actorId: string
      readonly mapId: string
      readonly location: readonly [number, number]
    }[] = [
      { actorId: ACTOR_ID, mapId: _self.mapId, location: [_self.player.base.location.x, _self.player.base.location.y] },
    ]
    for (const p of _self.sessions?.listPlayers() ?? []) {
      if (p.actorId !== ACTOR_ID && p.connected) {
        poses.push({ actorId: p.actorId, mapId: p.mapId, location: p.location })
      }
    }
    const tickResult = _self.gameplayRuntime.tick(_self.options.tickMs ?? 50, Date.now(), poses)
    if (tickResult.changed) _self._p_broadcastBetaSnapshots()
  }
  if (_self._p_cooperativeFrame.busy) {
    authorityProfile.counter('tick', 'Coalesced callback', 1, 'count')
    return _self._p_cooperativeFrame.whenIdle()
  }
  if (!authorityProfile.recording) {
    await _self._p_cooperativeFrame.run(_self._p_advanceSimulationSteps(now, true))
    return
  }
  const session = authorityProfile.session
  const frame = authorityProfile.startFrame()
  const start = performance.now()
  if (session === _self._p_profileTickSession && _self._p_profileTickStart !== undefined) {
    authorityProfile.counter('tick', 'Start interval', start - _self._p_profileTickStart, 'ms')
  }
  _self._p_profileTickStart = start
  _self._p_profileTickSession = session
  authorityProfile.counter('tick', 'Tick budget', _self.options.tickMs, 'ms')
  let workMs = 0
  try {
    await _self._p_cooperativeFrame.run(_self._p_advanceSimulationSteps(now, true), work => {
      const span = authorityProfile.begin('tick', 'Committed step')
      const before = performance.now()
      try {
        return work()
      } finally {
        workMs += performance.now() - before
        authorityProfile.end(span)
      }
    })
  } finally {
    if (authorityProfile.session === session && authorityProfile.isCurrentFrame(frame)) {
      const wallMs = performance.now() - start
      authorityProfile.counter('tick', 'Tick wall time', wallMs, 'ms')
      authorityProfile.counter('tick', 'Tick step work', workMs, 'ms')
      authorityProfile.counter('tick', 'Between-step wait', Math.max(0, wallMs - workMs), 'ms')
      authorityProfile.endFrame(frame)
    }
  }
}

export async function _m_passGameTimeAsync(_self: AuthorityServer, gameMilliseconds: number): Promise<Readonly<{ advancedGameMs: number }>> {
  if (!Number.isSafeInteger(gameMilliseconds) || gameMilliseconds <= 0 || gameMilliseconds > 86400000)
    throw Error('World time passage requires1..86400000 integer game milliseconds')
  while (_self._p_cooperativeFrame.busy) await _self._p_cooperativeFrame.whenIdle()
  _self.assertHealthyWorld()
  if (
    _self.stopped ||
    _self.paused ||
    _self.checkpointBusy ||
    _self.progression?.creationRequired ||
    _self.movement ||
    !_self.sourceSpellWorld ||
    !_self.originalSpellCasting ||
    _self._p_gameTimePassage !== null
  )
    throw Error('World time passage requires the resumed stationary Source server')
  const start = _self.scripts.clockMs,
    target = start + gameMilliseconds
  if (!Number.isSafeInteger(target)) throw Error('World game clock exhausted')
  const server = _self
  function* steps(): Generator<void, void, void> {
    server._p_gameTimePassage = gameMilliseconds
    try {
      yield* server._p_advanceSimulationSteps(server.scriptTickAt, true)
    } finally {
      server._p_gameTimePassage = null
    }
  }
  await _self._p_cooperativeFrame.run(steps())
  if (_self.stopped || _self.worldFault || _self.scripts.fault)
    throw _self.worldFault ?? _self.scripts.engine.failure ?? Error('World time passage stopped')
  if (_self.scripts.clockMs !== target) throw Error('World time passage changed its requested clock boundary')
  return Object.freeze({ advancedGameMs: _self.scripts.clockMs - start })
}

export function _m_syncAi(_self: AuthorityServer): boolean {
  let changed = false
  const services = _self.ais?.size ? _self.ais : new Map([[_self.mapId, _self.ai]])
  const overlandCampaign =
    (_self.map as unknown as { isOverlandStreamed?: () => boolean })?.isOverlandStreamed?.() === true ||
    (
      _self.maps.get('Arcanum1-024-fixed') as unknown as { isOverlandStreamed?: () => boolean } | undefined
    )?.isOverlandStreamed?.() === true
  for (const [id, ai] of services) {
    if (overlandCampaign && id !== _self.mapId) continue
    _self.assertHealthyWorld()
    const route = id === _self.mapId && _self.movement ? _self.movement.path.slice(_self.movement.index + 1) : []
    const reserved = route[0] || null
    changed =
      ai?.tick(
        _self.scripts.clockMs,
        objectId =>
          _self.scripts.canRunAi(objectId) &&
          _self.activeConversation?.targetId !== objectId &&
          _self.combat.canAct(objectId) &&
          !_self.sourceSpellWorld?.followerTurnActive(objectId),
        reserved,
        route,
      ) || changed
    _self.assertHealthyWorld()
  }
  if (_self.aiActionsChanged)
    for (const [mapId, ai] of services) {
      if (overlandCampaign && mapId !== _self.mapId) continue
      _self.assertHealthyWorld()
      const map = _self.maps.get(mapId) ?? _self.map
      const bySourcePath = new Map<string, AuthorityEntity>()
      for (const value of map.entityManager.entities.values()) {
        if (value.sourcePath && !bySourcePath.has(value.sourcePath)) bySourcePath.set(value.sourcePath, value)
      }
      for (const row of ai.snapshots()) {
        const entity = bySourcePath.get(row.id)
        if (
          !entity ||
          entity.base.flags.has('DontDraw') ||
          (entity.scriptOff ?? entity.base.flags.has('Off')) ||
          !_self.scripts.canRunAi(row.id) ||
          _self.activeConversation?.targetId === row.id ||
          !_self.combat.canAct(row.id)
        ) {
          changed =
            ai.cancel(row.id, _self.activeConversation?.targetId === row.id ? 'conversation' : 'door-script-gate') ||
            changed
          _self.assertHealthyWorld()
        }
      }
    }
  return changed
}

export function _m_executeTownmapDiscovery(_self: AuthorityServer, capturedLocation: readonly [number, number]): void {
  const pending = _self.townmaps?.prepareRefresh(_self.player, capturedLocation)
  if (!pending) return
  pending.apply()
  if (pending.changed) {
    // An owner-only invalidation carries no discovery cells or raster paths.
    // The next private read projects the current character's known cells.
    const townmapPayload = {
      version: PROTOCOL_VERSION,
      actorId: ACTOR_ID,
      epoch: _self.scriptEpoch,
      revision: _self.revision,
      mapId: _self.mapId,
      mapEpoch: _self.mapEpoch,
    }
    _self.io?.to('authority:owner').emit('authority:townmap', townmapPayload)
    _self.udpServer?.to('authority:owner').emit('authority:townmap', townmapPayload)
  }
}

export function _m_executePositionScripts(_self: AuthorityServer, 
  actor: AuthorityEntity,
  capturedLocation: readonly [number, number],
  mode: AuthorityPositionScriptMode,
): number {
  return executeAuthorityPositionScripts({
    actor,
    player: _self.player,
    mode,
    capturedLocation,
    tile: _self.tileScripts,
    sector: _self.sectorScripts,
    followers: _self.followerNewSector,
    onPrepared: transaction => {
      transaction.commit()
      // Quiet callbacks also invalidate private sessions and stale routes.
      _self.aiActionsChanged = true
      transaction.flushEffects()
    },
  })
}

export function _m_executeOriginalJumpArrival(_self: AuthorityServer, 
  capturedLocation: Position,
  mode: AuthorityPositionScriptMode,
  commandId: number,
  publish: boolean,
): boolean {
  let request: ReturnType<AuthorityTravel['reserveOriginalJump']>
  try {
    request = _self.travel?.reserveOriginalJump(capturedLocation) ?? null
  } catch (error) {
    _self.movement = null
    _self.lastCommand = {
      ..._self.lastCommand,
      id: commandId,
      status: 'interrupted',
      code: 'TRAVEL_UNAVAILABLE',
      message: errorMessage(error),
    }
    if (publish) _self.publish()
    return true
  }
  if (!request) return false
  const sourceEffects = _self.scriptEffects,
    sourceEffectStart = sourceEffects.length
  let scriptFault: { error: unknown } | null = null,
    travelFault: { error: unknown } | null = null
  try {
    _self.executePositionScripts(_self.player, capturedLocation, mode)
  } catch (error) {
    scriptFault = { error }
  }
  try {
    request.complete()
    // Activation retires old-epoch presentation. The source callbacks just
    // committed these owner effects as part of this arrival, so publish them
    // under the destination epoch instead of silently discarding them.
    if (_self.scriptEffects !== sourceEffects) _self.scriptEffects.push(...sourceEffects.slice(sourceEffectStart))
    _self.finishExit(request.id)
  } catch (error) {
    travelFault = { error }
  } finally {
    request.cancel()
  }
  if (scriptFault || travelFault) {
    _self.movement = null
    _self.lastCommand = {
      ..._self.lastCommand,
      id: commandId,
      status: 'interrupted',
      code: scriptFault ? 'SCRIPT_FAILED' : 'TRAVEL_UNAVAILABLE',
      message: [
        scriptFault ? errorMessage(scriptFault.error) : null,
        travelFault ? errorMessage(travelFault.error) : null,
      ]
        .filter(value => value !== null)
        .join('; '),
    }
    if (scriptFault)
      console.error('Authoritative original jump source script failed:', errorMessage(scriptFault.error))
  }
  if (publish) _self.publish()
  return true
}

export function _m_applyPlayerStep(_self: AuthorityServer, origin: Location, target: Location): void {
  if (_self.overlandStreamed || (!_self.spatialJournal && !_self.objectLights)) {
    _self.map.moveEntity(_self.player, origin, target)
    _self.player.base.location.set([target.x, target.y])
    return
  }
  const placement = preparePartyPlacement(
      [{ entity: _self.player, destination: _self.map, position: [target.x, target.y] }],
      'distinct',
      undefined,
      'player-step',
    ),
    links = _self.prepareMovementCommit(
      placement.movementOperations.map(movement => ({ ...movement, reason: 'pc-step' })),
      placement,
    )
  let started = false,
    applied = false
  try {
    links.preflightApply()
    placement.apply()
    started = true
    links.apply()
    applied = true
  } catch (error) {
    try {
      if (started) {
        if (applied) links.preflightRollback()
        links.rollback()
      } else links.discard()
    } catch (failure) {
      _self.worldFault = failure instanceof Error ? failure : new Error(String(failure))
      throw new AggregateError([error, failure], 'Player movement could not cross its undo barrier')
    }
    placement.rollback()
    throw error
  }
  try {
    links.publish()
  } finally {
    links.discard()
  }
}

export function _m_interruptAttackApproach(_self: AuthorityServer, movement: Movement, code: string, message: string): void {
  if (_self.movement !== movement) return
  _self.movement = null
  _self.lastCommand = {
    id: movement.commandId,
    type: 'attack',
    targetId: movement.pendingAttack!.targetId,
    status: 'interrupted',
    code,
    message: message.slice(0, 2048),
  }
}

export function _m_reviewAttackApproach(_self: AuthorityServer, movement: Movement, now: number): boolean {
  const pending = movement.pendingAttack!
  try {
    if (
      _self.movement !== movement ||
      _self.map !== pending.map ||
      _self.mapEpoch !== pending.mapEpoch ||
      _self.scriptEpoch !== pending.scriptEpoch ||
      _self.player !== pending.player ||
      _self.combat !== pending.combat ||
      _self.scripts !== pending.scripts ||
      _self.world !== pending.world ||
      (_self.world.entityManager as unknown) !== pending.manager ||
      (_self.map.entityManager as unknown) !== pending.manager ||
      !pending.playerLease.isCurrent() ||
      _self.combat.publicView()?.epoch !== pending.combatEpoch ||
      !pending.targetLease.isCurrent() ||
      _self.activeConversation ||
      _self.lastCommand?.id !== movement.commandId ||
      _self.lastCommand.type !== 'attack' ||
      _self.lastCommand.status !== 'accepted' ||
      _self.combat.approachTarget(ACTOR_ID, pending.targetId, true) !== pending.target
    ) {
      throw Object.assign(new Error('The combat approach target or world context changed'), {
        code: 'TARGET_CHANGED',
      })
    }
    const target = position(pending.target),
      actor = position(_self.player)
    if (Math.abs(actor[0] - target[0]) + Math.abs(actor[1] - target[1]) === 1) {
      _self.movement = null
      let transaction: ReturnType<AuthorityCombat['attack']> | undefined
      try {
        transaction = _self.combat.attack(ACTOR_ID, pending.targetId)
        transaction.apply()
      } catch (error) {
        try {
          transaction?.rollback()
          transaction?.discard()
        } catch (undoError) {
          _self.worldFault = new AggregateError(
            [error, undoError],
            'Combat approach strike could not cross its undo barrier',
          )
          void _self.stop()
          throw _self.worldFault
        }
        _self.movement = movement
        throw error
      }
      // A publication failure cannot turn a committed strike into a retry.
      _self.lastCommand = {
        id: movement.commandId,
        type: 'attack',
        targetId: pending.targetId,
        status: 'completed',
        result: { kind: 'combat' },
      }
      try {
        transaction.publish()
        transaction.discard()
      } catch (error) {
        _self.worldFault = error instanceof Error ? error : new Error(String(error))
        void _self.stop()
        throw error
      }
      return true
    }
    if (pending.steps >= 128)
      throw Object.assign(new Error('The melee approach exceeded 128 steps'), { code: 'APPROACH_LIMIT' })
    if (!same(target, pending.targetPosition) || movement.index >= movement.path.length - 1) {
      if (pending.replans >= 16)
        throw Object.assign(new Error('The melee approach exceeded 16 replans'), { code: 'APPROACH_LIMIT' })
      const plan = _self.combat.planApproach(ACTOR_ID, pending.targetId, true)
      if (plan.target !== pending.target || pending.steps + plan.path.length - 1 > 128) {
        throw Object.assign(new Error('No melee approach remains within the step budget'), { code: 'APPROACH_LIMIT' })
      }
      movement.path = plan.path
      movement.index = 0
      movement.elapsedMs = 0
      movement.startedAt = now
      pending.targetPosition = target
      pending.replans++
      return true
    }
    return false
  } catch (error) {
    if (_self.worldFault) throw error
    _self.interruptAttackApproach(movement, String(errorCode(error) ?? 'ATTACK_UNAVAILABLE'), errorMessage(error))
    return true
  }
}

export function _m_advanceMovement(_self: AuthorityServer, now: number, publish = true): boolean {
  if (_self.options.pcMotion) throw new Error('Source PC Walk must advance through its genuine Script clock draft')
  const movement = _self.movement
  if (!movement || _self.stopped || _self.paused) return false
  _self.assertHealthyWorld()
  if (movement.pendingAttack && _self.reviewAttackApproach(movement, now)) {
    if (publish) _self.publish()
    return true
  }
  const elapsed = Math.max(0, now - movement.startedAt)
  const reached = Math.min(movement.path.length - 1, Math.floor(elapsed / movement.durationMs))
  while (movement.index < reached) {
    const target = new Location(movement.path[movement.index + 1])
    if (_self.map.isTileBlocked(target) || _self.ai?.isReserved([target.x, target.y])) {
      _self.lastCommand = {
        ..._self.lastCommand,
        id: movement.commandId,
        status: 'interrupted',
        code: 'BLOCKED',
        message: 'The route became blocked during movement',
      }
      _self.movement = null
      if (publish) _self.publish()
      return true
    }
    const origin = new Location(_self.player.base.location.x, _self.player.base.location.y)
    const crossedSector =
      Math.floor(origin.x / 64) !== Math.floor(target.x / 64) ||
      Math.floor(origin.y / 64) !== Math.floor(target.y / 64)
    try {
      _self.applyPlayerStep(origin, target)
    } catch (error) {
      _self.movement = null
      _self.lastCommand = {
        ..._self.lastCommand,
        id: movement.commandId,
        status: 'interrupted',
        code: 'MOVEMENT_FAILED',
        message: errorMessage(error),
      }
      if (publish) _self.publish()
      return true
    }
    movement.index++
    if (movement.pendingAttack) movement.pendingAttack.steps++
    try {
      _self.executePositionTerrain(_self.player, [target.x, target.y])
      _self.executeTownmapDiscovery([target.x, target.y])
    } catch (error) {
      _self.movement = null
      _self.lastCommand = {
        id: movement.commandId,
        status: 'interrupted',
        code: 'SCRIPT_FAILED',
        message: errorMessage(error),
      }
      console.error('Authoritative terrain refresh failed:', errorMessage(error))
      if (publish) _self.publish()
      return true
    }
    if (_self.executeOriginalJumpArrival([target.x, target.y], crossedSector ? 2 : 1, movement.commandId, publish))
      return true
    // Native source callbacks and request consumption already ran above.
    // The remaining declared exits keep their immediate authored policy.
    let exit: ReturnType<AuthorityTravel['at']>
    try {
      exit = _self.travel?.at([target.x, target.y]) ?? null
    } catch (error) {
      _self.movement = null
      _self.lastCommand = {
        ..._self.lastCommand,
        id: movement.commandId,
        status: 'interrupted',
        code: 'TRAVEL_UNAVAILABLE',
        message: errorMessage(error),
      }
      if (publish) _self.publish()
      return true
    }
    if (exit) {
      try {
        _self.activateExit(exit.id)
      } catch (error) {
        _self.movement = null
        _self.lastCommand = {
          ..._self.lastCommand,
          id: movement.commandId,
          status: 'interrupted',
          code: 'TRAVEL_UNAVAILABLE',
          message: errorMessage(error),
        }
        if (publish) _self.publish()
        return true
      }
      try {
        // Authored exits retain their modern immediate-travel policy. Native
        // JMPs already ran the source chain under a reserved request above.
        _self.executePositionScripts(_self.player, [target.x, target.y], crossedSector ? 2 : 1)
      } catch (error) {
        _self.movement = null
        _self.lastCommand = {
          ..._self.lastCommand,
          id: movement.commandId,
          status: 'interrupted',
          code: 'SCRIPT_FAILED',
          message: errorMessage(error),
        }
        console.error('Authoritative movement script failed:', errorMessage(error))
      }
      if (publish) _self.publish()
      return true
    }
    try {
      _self.executePositionScripts(_self.player, [target.x, target.y], crossedSector ? 2 : 1)
    } catch (error) {
      _self.movement = null
      _self.lastCommand = {
        id: movement.commandId,
        status: 'interrupted',
        code: 'SCRIPT_FAILED',
        message: errorMessage(error),
      }
      console.error('Authoritative movement script failed:', errorMessage(error))
      if (publish) _self.publish()
      return true
    }
    // A committed tile script can teleport or otherwise cancel this route.
    // Do not continue consuming the old path or run its pending interaction.
    if (_self.movement !== movement) {
      if (publish) _self.publish()
      return true
    }
    if (movement.pendingAttack && _self.reviewAttackApproach(movement, now)) {
      if (publish) _self.publish()
      return true
    }
  }
  if (movement.index >= movement.path.length - 1) {
    _self.movement = null
    if (movement.pendingItemUse) {
      const applied = _self.applyHeldPotion(movement.pendingItemUse)
      _self.lastCommand =
        applied.code !== undefined
          ? {
              id: movement.commandId,
              type: 'use-item',
              status: applied.code === 'ITEM_USE_COMMITTED' ? 'completed' : 'interrupted',
              code: applied.code,
              message: applied.message,
              ...(applied.code === 'ITEM_USE_COMMITTED' ? { result: { kind: 'use-item' } } : {}),
            }
          : { id: movement.commandId, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
    } else if (movement.pendingUse) _self.completePendingUse(movement)
    else _self.lastCommand = { id: movement.commandId, status: 'completed' }
  } else movement.elapsedMs = elapsed - movement.index * movement.durationMs
  if (publish) _self.publish()
  return true
}
