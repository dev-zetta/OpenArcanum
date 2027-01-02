import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  cancelUncommittedCombatWindup,
  computeAuthoritativePlayerStepMs,
  refundSupersededTurnBasedMove,
} from './methods-7'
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
  PROTOCOL_VERSION,
  healingActionPointMode,
  type CombatCommand,
  type CommandBase,
  type CompanionOrderCommand,
  type CreationCommand,
  type EquipmentCommand,
  type ExamineCommand,
  type ItemUseCommand,
  type Movement,
  type PendingAttack,
  type PendingItemUse,
  type PendingUseKind,
  type PlainCommand,
  type TargetCommand,
  type TownmapCommand,
} from './support'

export function _m_nativePcActualReservation(_self: AuthorityServer): (point: readonly [number, number]) => boolean {
  const map = _self.map,
    mapEpoch = _self.mapEpoch,
    scriptEpoch = _self.scriptEpoch,
    owner = _self.pcMotionOwner,
    ai = _self.ai,
    travel = _self.travel,
    review = () => {
      if (
        _self.stopped ||
        _self.map !== map ||
        _self.mapEpoch !== mapEpoch ||
        _self.scriptEpoch !== scriptEpoch ||
        _self.pcMotionOwner !== owner ||
        _self.ai !== ai ||
        _self.travel !== travel
      )
        throw new Error('Source PC reservation context changed')
    }
  return point => {
    review()
    let value: unknown,
      failure: unknown,
      failed = false
    try {
      value = travel?.at([point[0], point[1]]) ? true : ai ? ai.isReserved([point[0], point[1]]) : false
      if (typeof value !== 'boolean') throw new Error('Source PC reservation must return a synchronous boolean')
    } catch (error) {
      failed = true
      failure = error
    }
    try {
      review()
    } catch (error) {
      if (!failed) {
        failed = true
        failure = error
      }
    }
    if (failed) throw failure
    return value === true
  }
}

export function _m_sourceUsePublicationFault(_self: AuthorityServer, failure: unknown): Error {
  let detail = 'unavailable publication detail'
  try {
    detail = errorMessage(failure).slice(0, 1024)
  } catch {
    /* retain bounded constant */
  }
  _self.worldFault ??= Object.assign(new Error(`Source Use committed, but publication failed: ${detail}`), {
    code: 'USE_COMMITTED',
  })
  void _self.stop()
  return _self.worldFault
}

export function _m_completePendingUse(_self: AuthorityServer, movement: Movement): void {
  const pending = movement.pendingUse!,
    record = movement.native ? { id: movement.commandId, type: 'use', targetId: pending.targetId } : undefined
  if (
    movement.native &&
    (!_self.lastCommand ||
      _self.lastCommand.id !== movement.commandId ||
      _self.lastCommand.type !== 'use' ||
      _self.lastCommand.targetId !== pending.targetId ||
      _self.lastCommand.status !== 'accepted')
  ) {
    const failure = _self.pcWalkPublicationFault(new Error('Native Use completion was superseded before its action'))
    void _self.stop()
    throw failure
  }
  let applied: Outcome<UseResult>
  try {
    if (movement.native) {
      const context = movement.nativePendingUse
      if (
        !context ||
        _self.stopped ||
        _self.movement ||
        (_self.world.entityManager as unknown as Manager) !== context.manager ||
        _self.map !== context.map ||
        _self.mapEpoch !== context.mapEpoch ||
        _self.scriptEpoch !== context.scriptEpoch ||
        pending.entity.map !== context.map ||
        !context.targetLease.isCurrent()
      ) {
        applied = { code: 'TARGET_CHANGED', message: 'The native approach target or world context changed' }
      } else {
        _self.assertHealthyWorld()
        applied = _self.applyPendingUse(movement)
        _self.assertHealthyWorld()
      }
    } else applied = _self.applyPendingUse(movement)
  } catch (error) {
    if (!movement.native) throw error
    _self.lastCommand = {
      id: movement.commandId,
      type: 'use',
      targetId: pending.targetId,
      status: 'interrupted',
      code:
        errorCode(_self.worldFault) === 'USE_COMMITTED'
          ? 'USE_COMMITTED'
          : _self.worldFault
            ? 'WORLD_FAILED'
            : 'USE_UNAVAILABLE',
      message: errorMessage(error).slice(0, 2048),
    }
    // A faulted source common publication must remain visible to the clock
    // owner; it cannot be converted into an ordinary retryable target refusal.
    _self.assertHealthyWorld()
    return
  }
  _self.lastCommand =
    applied.code !== undefined
      ? { ...(record ?? _self.lastCommand), status: 'interrupted', code: applied.code, message: applied.message }
      : { ...(record ?? _self.lastCommand), status: 'completed', result: applied.result }
}

export function _m_applyPendingUse(_self: AuthorityServer, movement: Movement): Outcome<UseResult> {
  const interactions =
    movement.pendingUseKind === 'corpse'
      ? _self._p_corpseInteractions!
      : movement.pendingUseKind === 'container'
        ? _self.containers
        : movement.pendingUseKind === 'ground'
          ? _self.ground
          : movement.pendingUseKind === 'conversation'
            ? _self.conversations
            : movement.pendingUseKind === 'original-conversation'
              ? _self.originalConversations!
              : movement.pendingUseKind === 'script'
                ? _self.scriptedUse
                : _self.doors
  return _self.applyUse(interactions, movement.pendingUse!)
}

export function _m_applyUse(_self: AuthorityServer, 
  interactions:
    | CorpseInteractions
    | DoorInteractions
    | ContainerInteractions
    | GroundInteractions
    | ConversationInteractions
    | OriginalConversations
    | ScriptUseInteractions,
  pending: PendingUse,
): Outcome<UseResult> {
  if (interactions === _self.scriptedUse) {
    if (!_self.scriptedUse.validate(pending, _self.player))
      return { code: 'TARGET_CHANGED', message: 'Scripted object changed during the approach' }
    let script: ReturnType<AuthorityScripts['prepareUse']> = null,
      publishing = false
    try {
      script = _self.scripts.prepareUse(pending.targetId, _self.player.id)
      if (!script || script.runDefault)
        throw new Error('Default Scenery Use is not implemented; this hook must explicitly SkipDefault')
      script.commit()
      publishing = true
      script.flushEffects()
      _self.assertSourceUsePublication(script)
      _self.syncAi()
      _self.assertSourceUsePublication(script)
      _self.aiActionsChanged = false
      return { result: { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } }
    } catch (error) {
      if (_self.options.pcMotion && publishing) throw _self.sourceUsePublicationFault(error)
      script?.rollback()
      return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
    }
  }
  if (interactions instanceof ScriptUseInteractions)
    return { code: 'SCRIPT_FAULT', message: 'Invalid script interaction binding' }
  if (interactions !== _self.doors) return interactions.apply(pending, _self.player)
  if (_self.originalPortals?.supports(pending.targetId)) {
    let prepared: ReturnType<OriginalPortalActions['prepare']> | undefined
    try {
      prepared = _self.originalPortals.prepare(pending, _self.player)
      prepared.transaction.commit()
    } catch (error) {
      prepared?.transaction.rollback()
      return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
    }
    try {
      prepared.transaction.flushEffects()
      _self.assertSourceUsePublication(prepared.transaction)
    } catch (error) {
      if (_self.options.pcMotion) throw _self.sourceUsePublicationFault(error)
      throw error
    }
    // Once committed, publication/reservation failures are reported without
    // reverting gameplay or presenting the action as safe to replay.
    try {
      _self.syncAi()
      _self.assertSourceUsePublication(prepared.transaction)
    } catch (error) {
      if (_self.options.pcMotion) throw _self.sourceUsePublicationFault(error)
      console.error('Committed Portal AI publication failed:', errorMessage(error))
    }
    _self.aiActionsChanged = false
    return {
      result:
        prepared.result.outcome === 'queued'
          ? { targetId: pending.targetId, open: _self.doors.states.get(pending.targetId)!.open }
          : { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' },
    }
  }
  const defaultAction = _self.doors.prepareApply(pending, _self.player)
  if (defaultAction.code !== undefined) return defaultAction
  let script: ReturnType<AuthorityScripts['prepareUse']> = null,
    publishing = false
  try {
    script = _self.scripts.prepareUse(pending.targetId, _self.player.id)
    script?.commit()
    if (!script || script.runDefault) defaultAction.transaction.apply()
    publishing = true
    script?.flushEffects()
    _self.assertSourceUsePublication(script)
    // A committed Off/veto change cancels reservations before the command's
    // snapshot/checkpoint can expose stale autonomous movement.
    _self.syncAi()
    _self.assertSourceUsePublication(script)
    _self.aiActionsChanged = false // This owner action already publishes a mutation.
    return {
      result:
        script && !script.runDefault
          ? { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' }
          : defaultAction.result,
    }
  } catch (error) {
    if (_self.options.pcMotion && publishing) throw _self.sourceUsePublicationFault(error)
    defaultAction.transaction.rollback()
    script?.rollback()
    return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
  }
}

export function _m_heldPotion(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.potionInventory || !_self.potionContent || !_self.magicTech || !_self.scriptEyeCandy) return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const source = _self.potionInventory.source(view.entity),
    binding = draft ? draft.attachmentBinding(`${id}#1`) : _self.scripts.engine.peekBinding(`${id}#1`)
  return source && binding?.scriptId === _self.potionContent.script.id ? { view, source, binding } : null
}

export function _m_heldItemSpell(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.originalSpellCasting || !_self.originalSpellRuns || !_self.merchantInventoryHost) return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    view.entity.base.type !== 'Food' ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const binding = draft ? draft.attachmentBinding(`${id}#1`) : (_self.scripts.engine.peekBinding(`${id}#1`) ?? null)
  if (binding !== null) return null
  const source = _self.merchantInventoryHost.itemSpellSource(view.entity)
  if (!source) return null
  const fields = readOriginalItemSpellSource(source, view.entity),
    end = fields.slots.indexOf(10000),
    slots = fields.slots.slice(0, end < 0 ? 5 : end)
  const spellId = slots[0]
  if (slots.length !== 1 || (spellId !== 150 && spellId !== 189)) return null
  if (
    spellId === 189 &&
    (!_self.sourceSpellWorld ||
      !_self.itemSpellContent?.definition(189) ||
      !_self.spellEyeCandyContent?.definition(189, 2))
  )
    return null
  return { view, source, spellId } as const
}

export function _m_heldNewspaper(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.originalNewspapers || !_self.merchantInventoryHost) return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    view.entity.base.type !== 'Written' ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const source = _self.merchantInventoryHost.writtenSource(view.entity)
  if (!source || source.subtype !== 2 || source.spellManaStore !== 0 || (source.itemFlags & 0x184) !== 0x80)
    return null
  return { view, source: { ...source, textStartLine: _self._p_writtenStarts?.read(id, draft) ?? source.textStartLine } }
}

export function _m_prepareWrittenPresentation(_self: AuthorityServer, 
  kind: ScriptWrittenKind,
  startLine: number,
  recipientId: string | null,
  draft: ScriptTransactionDraft,
): ScriptWrittenPresentation | null {
  const scripts = _self.scripts,
    engine = scripts.engine,
    player = _self.player,
    world = _self.world,
    manager = world.entityManager as unknown as Manager
  engine.assertDraft(draft)
  scripts.assertBindings(_self.map, player)
  const lease = manager.captureEntityAllocation(player as unknown as Entity),
    base = player.base
  const currentWorld = () => {
    if (
      _self.stopped ||
      _self.scripts !== scripts ||
      scripts.engine !== engine ||
      _self.player !== player ||
      _self.world !== world ||
      world.entityManager !== manager ||
      !lease.isCurrent() ||
      manager.entities.get(player.id) !== player ||
      player.base !== base ||
      base.type !== 'Pc'
    )
      throw new Error('Written presentation lost its actual world/player')
    scripts.assertBindings(_self.map, player)
  }
  currentWorld()
  //4EE290 routes to the controlled PC or a registered peer. This host owns
  // one player seat; NULL/NPC/noncontrolled recipients have no local window.
  if (recipientId !== player.id) return null
  const content = _self.writtenContent,
    assets = _self.writtenAssets
  if (!content || !assets)
    throw Object.assign(new Error('Original written presentation requires its local text and art catalogs'), {
      code: 'UNSUPPORTED_OPERATION',
    })
  const current = () => {
    currentWorld()
    if (_self.writtenContent !== content || _self.writtenAssets !== assets)
      throw new Error('Written presentation source catalogs changed')
    assets.validateDocument(document)
  }
  const document = readWrittenPresentationDocument(
    kind === 'image'
      ? { profile: 'original-written-image-v1', kind: 'image', imageId: startLine }
      : content.read(kind, startLine),
  )
  current()
  // A read-only participant keeps admission inside the same preflight and
  // rollback boundary as flags, hooks and pending default actions.
  draft.enlist({ preflightApply: current, preflightRollback: current, apply: () => {}, rollback: () => {} })
  return Object.freeze({ type: 'written', targetId: player.id, document, assetsIdentity: assets.identity })
}

export function _m_heldWrittenText(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.writtenContent || !_self.writtenAssets || !_self.merchantInventoryHost) return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    view.entity.base.type !== 'Written' ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const source = _self.merchantInventoryHost.writtenSource(view.entity)
  if (!source || source.spellManaStore !== 0 || (source.itemFlags & 0x184) !== 0x80) return null
  const kind: OriginalWrittenTextKind | 'image' | null =
    source.subtype === 0
      ? 'book'
      : source.subtype === 1
        ? 'note'
        : source.subtype === 3
          ? 'telegram'
          : source.subtype === 4
            ? 'image'
            : source.subtype === 6
              ? 'plaque'
              : null
  return kind
    ? {
        view,
        source: { ...source, textStartLine: _self._p_writtenStarts?.read(id, draft) ?? source.textStartLine },
        kind,
      }
    : null
}

export function _m_heldTechnicalManual(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self._p_expertiseEffects || !_self.merchantInventoryHost || !_self.writtenContent || !_self.writtenAssets)
    return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    view.entity.base.type !== 'Generic' ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const source = _self.merchantInventoryHost.genericUseSource(view.entity),
    binding = draft ? draft.attachmentBinding(`${id}#1`) : _self.scripts.engine.peekBinding(`${id}#1`)
  return source &&
    source.prototypeId >= 15208 &&
    source.prototypeId <= 15215 &&
    source.genericFlags === 0 &&
    source.spellManaStore === 0 &&
    (source.itemFlags & 0x184) === 0x80 &&
    binding?.scriptId
    ? { view, source, binding }
    : null
}

export function _m_heldSchematic(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self._p_schematics || !_self.merchantInventoryHost) return null
  const view = _self.ownership.itemView(id, draft)
  if (
    !view ||
    view.destroyed ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory ||
    view.entity.base.type !== 'Written' ||
    !_self.ownership.isNativeItem(id, draft)
  )
    return null
  const source = _self.merchantInventoryHost.writtenSource(view.entity)
  return source && source.subtype === 5 && source.spellManaStore === 0 && (source.itemFlags & 0x184) === 0x80
    ? { view, source }
    : null
}

export function _m_useHeldSchematic(_self: AuthorityServer, command: ItemUseCommand) {
  let tx: PreparedScriptTransaction | undefined,
    published = false
  try {
    if (command.targetId !== _self.player.id)
      return _self.reject(command.id, 'UNKNOWN_TARGET', 'Read a held schematic yourself')
    const selected = _self.heldSchematic(command.itemId)
    if (!selected) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'The held schematic is no longer available')
    const lease = (_self.world.entityManager as unknown as Manager).captureEntityAllocation(
      selected.view.entity as unknown as Entity,
    )
    let defaultAction: 'run' | 'skip' = 'run',
      schematic: Readonly<{ schematicId: number; learned: boolean }> | null = null
    tx = _self.scripts.engine.prepareDraft(draft => {
      if (!lease.isCurrent() || _self.heldSchematic(command.itemId, draft)?.view.entity !== selected.view.entity)
        throw new Error('Schematic allocation or holder changed')
      const binding = draft.attachmentBinding(`${command.itemId}#1`)
      if (
        binding &&
        !draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: `${command.itemId}#1`,
          attachmentPoint: 1,
          attacheeId: command.itemId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
      )
        defaultAction = 'skip'
      if (healingActionPointMode.call(_self.combat) !== 'realtime')
        throw new Error('Schematic Use requires its actual realtime AP owner')
      if (defaultAction === 'skip') return
      if (!lease.isCurrent() || _self.heldSchematic(command.itemId, draft)?.view.entity !== selected.view.entity)
        throw new Error('RunDefault schematic changed during its Use hook')
      if (readAuthorityResourceActor(_self.resources, _self.player, draft).life === 'dead') return
      schematic = _self._p_schematics!.learnWritten(command.itemId, draft, {
        scriptId: 'engine:learn-schematic',
        attacheeId: command.itemId,
        triggererId: _self.player.id,
        playerId: _self.player.id,
      })
    })
    tx.commit()
    const owned = _self.ownership.actorInventory()
    if (owned.code !== undefined) throw new Error(owned.message)
    const { kind: _kind, ...inventory } = _self.privateItemResult({ kind: 'inventory', ...owned }),
      schematics = _self._p_schematics!.view()
    published = true
    tx.flushEffects()
    if (tx.publicationErrors.length) throw new Error(tx.publicationErrors[0]!.message)
    _self.assertHealthyWorld()
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: {
        kind: 'use-item',
        itemId: command.itemId,
        targetId: command.targetId,
        defaultAction,
        schematic,
        schematics,
        inventory,
      },
    }
  } catch (error) {
    if (!published) tx?.rollback()
    else {
      _self.worldFault ??= new Error('Schematic learning committed but publication failed: ' + errorMessage(error))
      void _self.stop()
    }
    return _self.reject(command.id, published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT', errorMessage(error))
  }
}

export function _m_useHeldTechnicalManual(_self: AuthorityServer, command: ItemUseCommand) {
  let tx: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined,
    published = false
  try {
    if (command.targetId !== _self.player.id)
      return _self.reject(command.id, 'UNKNOWN_TARGET', 'Read a held manual yourself')
    const selected = _self.heldTechnicalManual(command.itemId)
    if (!selected) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'The held manual is no longer available')
    const lease = (_self.world.entityManager as unknown as Manager).captureEntityAllocation(
      selected.view.entity as unknown as Entity,
    )
    let defaultAction: 'run' | 'skip' = 'run'
    tx = _self.scripts.engine.prepareDraft(draft => {
      const held = _self.heldTechnicalManual(command.itemId, draft)
      if (!lease.isCurrent() || held?.view.entity !== selected.view.entity)
        throw new Error('Manual allocation or holder changed')
      const binding = held!.binding
      if (
        !draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: `${command.itemId}#1`,
          attachmentPoint: 1,
          attacheeId: command.itemId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
      )
        defaultAction = 'skip'
      if (healingActionPointMode.call(_self.combat) !== 'realtime')
        throw new Error('Manual Use requires its actual realtime AP owner')
      if (
        defaultAction === 'run' &&
        (!lease.isCurrent() || _self.heldTechnicalManual(command.itemId, draft)?.view.entity !== selected.view.entity)
      )
        throw new Error('RunDefault manual changed during its Use hook')
    })
    tx.commit()
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    const { kind: _kind, ...view } = _self.privateItemResult({ kind: 'inventory', ...inventory })
    published = true
    tx.flushEffects()
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: {
        kind: 'use-item',
        itemId: command.itemId,
        targetId: command.targetId,
        defaultAction,
        inventory: view,
      },
    }
  } catch (error) {
    if (!published) tx?.rollback()
    return _self.reject(command.id, published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT', errorMessage(error))
  }
}

export function _m_useHeldWrittenText(_self: AuthorityServer, command: ItemUseCommand) {
  let tx: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined,
    published = false
  try {
    if (command.targetId !== _self.player.id)
      return _self.reject(command.id, 'UNKNOWN_TARGET', 'Read a held item yourself')
    const selected = _self.heldWrittenText(command.itemId)
    if (!selected) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'The held text is no longer available')
    const manager = _self.world.entityManager as unknown as Manager,
      lease = manager.captureEntityAllocation(selected.view.entity as unknown as Entity)
    let document: WrittenPresentationDocument | null = null,
      defaultAction: 'skip' | 'run' = 'run'
    tx = _self.scripts.engine.prepareDraft(draft => {
      const held = _self.heldWrittenText(command.itemId, draft)
      if (!lease.isCurrent() || held?.view.entity !== selected.view.entity)
        throw new Error('Written allocation or holder changed')
      const binding = draft.attachmentBinding(`${command.itemId}#1`)
      if (
        binding &&
        !draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: `${command.itemId}#1`,
          attachmentPoint: 1,
          attacheeId: command.itemId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
      )
        defaultAction = 'skip'
      if (healingActionPointMode.call(_self.combat) !== 'realtime')
        throw new Error('Written Use requires its actual realtime AP owner')
      if (defaultAction === 'skip') return
      const after = _self.heldWrittenText(command.itemId, draft)
      if (!lease.isCurrent() || after?.view.entity !== selected.view.entity)
        throw new Error('RunDefault written item changed during its Use hook')
      if (readAuthorityResourceActor(_self.resources, _self.player, draft).life === 'dead') return
      document = readWrittenPresentationDocument(
        after.kind === 'image'
          ? { profile: 'original-written-image-v1', kind: 'image', imageId: after.source.textStartLine }
          : _self.writtenContent!.read(after.kind, after.source.textStartLine),
      )
      _self.writtenAssets!.validateDocument(document)
    })
    tx.commit()
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    const { kind: _kind, ...view } = _self.privateItemResult({ kind: 'inventory', ...inventory })
    published = true
    tx.flushEffects()
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: {
        kind: 'use-item',
        itemId: command.itemId,
        targetId: command.targetId,
        defaultAction,
        document,
        assetsIdentity: _self.writtenAssets!.identity,
        inventory: view,
      },
    }
  } catch (error) {
    if (!published) tx?.rollback()
    return _self.reject(command.id, published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT', errorMessage(error))
  }
}

export function _m_useHeldNewspaper(_self: AuthorityServer, command: ItemUseCommand) {
  let tx: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined,
    published = false
  try {
    if (command.targetId !== _self.player.id)
      return _self.reject(command.id, 'UNKNOWN_TARGET', 'Read a held newspaper yourself')
    const selected = _self.heldNewspaper(command.itemId)
    if (!selected) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'The held newspaper is no longer available')
    const manager = _self.world.entityManager as unknown as Manager,
      lease = manager.captureEntityAllocation(selected.view.entity as unknown as Entity)
    let document: OriginalNewspaperDocument | null = null,
      defaultAction: 'skip' | 'run' = 'run'
    tx = _self.scripts.engine.prepareDraft(draft => {
      const held = _self.heldNewspaper(command.itemId, draft)
      if (!lease.isCurrent() || held?.view.entity !== selected.view.entity)
        throw new Error('Newspaper allocation or holder changed')
      const binding = draft.attachmentBinding(`${command.itemId}#1`)
      if (
        binding &&
        !draft.invoke({
          scriptId: binding.scriptId,
          attachmentId: `${command.itemId}#1`,
          attachmentPoint: 1,
          attacheeId: command.itemId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
      )
        defaultAction = 'skip'
      //462CC0 charges4 even on SkipDefault. Its realtime branch is a no-op;
      // a future turn-based owner must implement that debit independently.
      if (healingActionPointMode.call(_self.combat) !== 'realtime')
        throw new Error('Written Use requires its actual realtime AP owner')
      if (defaultAction === 'skip') return
      const after = _self.heldNewspaper(command.itemId, draft)
      if (!lease.isCurrent() || after?.view.entity !== selected.view.entity)
        throw new Error('RunDefault newspaper changed during its Use hook')
      if (readAuthorityResourceActor(_self.resources, _self.player, draft).life === 'dead') return
      document = readPrivateNewspaperDocument(
        _self.originalNewspapers!.content.read(
          after.source.textStartLine,
          after.source.prototypeId === 14092 ? 'vendigroth' : 'tarantian',
        ),
      )
    })
    tx.commit()
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    const { kind: _kind, ...view } = _self.privateItemResult({ kind: 'inventory', ...inventory })
    published = true
    tx.flushEffects()
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: {
        kind: 'use-item',
        itemId: command.itemId,
        targetId: command.targetId,
        defaultAction,
        document,
        inventory: view,
      },
    }
  } catch (error) {
    if (!published) tx?.rollback()
    return _self.reject(command.id, published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT', errorMessage(error))
  }
}

export function _m__p_findLiveSourceItemSpellTarget(_self: AuthorityServer, id: string): AuthorityEntity | null {
  if (id !== ORIGINAL_SALVE_17190_TARGET && id !== _self.player.id) return null
  let target: AuthorityEntity | undefined
  if (id === _self.player.id) {
    target = _self.player
  } else {
    for (const actor of _self.map.entityManager.entities.values()) {
      const entity = actor as unknown as AuthorityEntity
      if (entity.map === _self.map && entity.sourcePath === id) {
        target = entity
        break
      }
    }
  }
  if (
    !target ||
    target.map !== _self.map ||
    _self.map.entityManager.entities.get(target.id) !== target ||
    target.scriptOff === true ||
    target.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory'])
  )
    return null
  return target
}

export function _m_itemSpellTarget(_self: AuthorityServer, id: string, spellId: 150 | 189 = 150): AuthorityEntity | null {
  if (!_self.originalSpellCasting || _self._p_nativeAwayFromCombatMap()) return null
  if (_self.sourceSpellWorld) {
    const target = _self._p_findLiveSourceItemSpellTarget(id)
    if (!target) return null
    return AuthorityOriginalSpellWorld.prototype.readPrivateInventoryItemUseEligibility.call(
      _self.sourceSpellWorld,
      target,
      spellId,
    ).ready
      ? target
      : null
  }
  return id === _self.player.id &&
    _self.potionTarget(id) &&
    _self.ownedItemSpellBackend?.readUseEligibility(_self.player).ready
    ? _self.player
    : null
}

export function _m_potionTarget(_self: AuthorityServer, id: string): AuthorityEntity | null {
  if (!_self.combat?.has(id)) return null
  const entity = id === _self.player.id ? _self.player : authorityEntities(_self.map).find(row => row.sourcePath === id)
  if (
    !entity ||
    entity.map !== _self.map ||
    _self.map.entityManager.entities.get(entity.id) !== entity ||
    !['Pc', 'Npc'].includes(entity.base.type) ||
    entity.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory']) ||
    entity.scriptOff === true
  )
    return null
  // Unconsciousness is deliberately admitted: fatigue potions can wake the
  // target. The actual SCR decides whether any resource needs changing.
  return entity
}

export function _m_potionUseRange(_self: AuthorityServer, origin: Position, target: AuthorityEntity): boolean {
  if (target.map !== _self.map) return false
  const point = position(target),
    dx = point[0] - origin[0],
    dy = point[1] - origin[1]
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 1) return false
  if (!dx && !dy) return true
  if (
    isAuthorityTileOpaque(_self.map, _self.doors, origin[0], origin[1]) ||
    isAuthorityTileOpaque(_self.map, _self.doors, point[0], point[1])
  )
    return false
  return (
    !dx ||
    !dy ||
    (!isAuthorityTileOpaque(_self.map, _self.doors, origin[0] + dx, origin[1]) &&
      !isAuthorityTileOpaque(_self.map, _self.doors, origin[0], origin[1] + dy))
  )
}

export function _m_itemUseRange(_self: AuthorityServer, origin: Position, target: AuthorityEntity, spellId: 150 | 189 = 150): boolean {
  if (!_self.sourceSpellWorld) return _self.potionUseRange(origin, target)
  if (
    !(
      _self.originalSpellAdmission instanceof AuthorityOriginalSpellAdmissionWorld ||
      _self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld
    ) ||
    target.map !== _self.map
  )
    return false
  const point = position(target),
    range = _self.itemSpellContent?.definition(spellId)?.range
  if (range === undefined) return false
  const targetLocation = { low: point[1], high: point[0] }
  return (
    authoritySpellRangeAllows(_self.originalSpellAdmission, {
      from: { low: origin[1], high: origin[0] },
      target,
      targetLocation,
      range,
    }) &&
    (!same(origin, position(_self.player)) ||
      authoritySpellRayAllows(_self.originalSpellAdmission, { parent: _self.player, target, targetLocation }))
  )
}

export function _m_applyHeldPotion(_self: AuthorityServer, 
  pending: PendingItemUse,
): Outcome<{ inventory: ActorInventory; defaultAction: 'skip' | 'run' }> {
  let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined
  let published = false
  try {
    const heldSpell = _self.heldItemSpell(pending.itemId),
      spellId = heldSpell?.spellId ?? 150
    if (
      pending.epoch !== _self.scriptEpoch ||
      pending.map !== _self.map ||
      !pending.itemLease.isCurrent() ||
      !pending.targetLease.isCurrent() ||
      (_self.potionTarget(pending.targetId) !== pending.target &&
        _self.itemSpellTarget(pending.targetId, spellId) !== pending.target) ||
      !_self.itemUseRange(position(_self.player), pending.target, spellId)
    )
      throw new Error('Item or target changed during the approach')
    let defaultAction: 'skip' | 'run' = 'skip'
    transaction = _self.scripts.engine.prepareDraft(draft => {
      const held = _self.heldPotion(pending.itemId, draft)
      if (held?.view.entity === pending.item) {
        const runDefault = draft.invoke({
          scriptId: held.binding.scriptId!,
          attachmentId: `${pending.itemId}#1`,
          attachmentPoint: 1,
          attacheeId: pending.itemId,
          triggererId: _self.player.id,
          extraId: pending.targetId,
          playerId: _self.player.id,
        })
        if (runDefault) throw new Error('The admitted potion hook must SkipDefault')
      } else {
        const spell = _self.heldItemSpell(pending.itemId, draft)
        if (
          spell?.view.entity !== pending.item ||
          _self.itemSpellTarget(pending.targetId, spell.spellId) !== pending.target
        )
          throw new Error('The held spell item or eligible target changed')
        if (_self.sourceSpellWorld) _self.sourceSpellWorld.backend.assertUseReady(pending.target, draft, spell.spellId)
        else _self.itemSpellBackend!.assertUseReady(pending.target, draft)
        _self.originalSpellCasting!.stageItemUsed(spell!.view.entity, pending.target, draft)
        _self.originalSpellRuns!.stageConsumed(spell!.view.entity, draft)
        _self.items.destroy(pending.itemId, draft, {
          scriptId: 'engine:consume-food',
          attacheeId: pending.itemId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
        defaultAction = 'run'
      }
    })
    transaction.commit()
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    // Complete the private projection before publication, while a genuine
    // latest transaction can still roll back a failed display/read binding.
    const { kind: _kind, ...view } = _self.privateItemResult({ kind: 'inventory', ...inventory })
    published = true
    transaction.flushEffects()
    _self.syncAi()
    _self.aiActionsChanged = false
    return { inventory: view, defaultAction }
  } catch (error) {
    if (!published) transaction?.rollback()
    return {
      code: published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT',
      message: published
        ? 'Item use committed, but its presentation could not be published. Refresh inventory before another action'
        : errorMessage(error),
    }
  }
}

export function _m_useHeldItem(_self: AuthorityServer, command: ItemUseCommand) {
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh inventory before using an item')
  if (_self.originalSpellCasting?.hasPending())
    return _self.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before using another item')
  try {
    if (_self.heldSchematic(command.itemId)) return _self.useHeldSchematic(command)
    if (_self.heldNewspaper(command.itemId)) return _self.useHeldNewspaper(command)
    if (_self.heldWrittenText(command.itemId)) return _self.useHeldWrittenText(command)
    if (_self.heldTechnicalManual(command.itemId)) return _self.useHeldTechnicalManual(command)
  } catch (error) {
    return _self.reject(command.id, 'ITEM_USE_FAULT', errorMessage(error))
  }
  let committed = false
  try {
    // The Source PC motor has no item-approach adapter. Only the existing
    // genuine native spell item may enter its already-in-range idle path.
    const potion = _self.options.pcMotion ? null : _self.heldPotion(command.itemId),
      held = potion ?? _self.heldItemSpell(command.itemId),
      spellId = held && 'spellId' in held ? held.spellId : 150,
      target = potion ? _self.potionTarget(command.targetId) : _self.itemSpellTarget(command.targetId, spellId)
    if (!held) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'This held item has no admitted Use capability')
    if (!target) return _self.reject(command.id, 'UNKNOWN_TARGET', 'Choose a current admitted character target')
    const manager = _self.world.entityManager as unknown as Manager
    const pending: PendingItemUse = {
      itemId: command.itemId,
      targetId: command.targetId,
      item: held.view.entity,
      target,
      map: _self.map,
      epoch: _self.scriptEpoch,
      itemLease: manager.captureEntityAllocation(held.view.entity as unknown as Entity),
      targetLease: manager.captureEntityAllocation(target as unknown as Entity),
    }
    const origin = position(_self.player),
      inRange = _self.itemUseRange(origin, target, spellId)
    if (_self.options.pcMotion && !inRange)
      return _self.reject(
        command.id,
        'UNSUPPORTED_PC_MOTION_ITEM_APPROACH',
        'This source movement profile supports item Use only while already in range',
      )
    let path: Position[] | null = inRange ? [origin] : null
    if (!path) {
      const point = position(target)
      const radius = _self.sourceSpellWorld ? _self.itemSpellContent!.definition(spellId)!.range : 1
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const destination: Position = [point[0] + dx, point[1] + dy]
          if (
            destination[0] < 0 ||
            destination[1] < 0 ||
            destination[0] >= _self.map.width * Sector.Width ||
            destination[1] >= _self.map.height * Sector.Height ||
            _self.map.isTileBlocked(...destination) ||
            !_self.itemUseRange(destination, target, spellId)
          )
            continue
          const route = _self.map.pathFind
            .findPath(_self.player.base.location, new Location(destination))
            .map((row): Position => [row.x, row.y])
          if (
            route.length >= 2 &&
            same(route[0]!, origin) &&
            same(route.at(-1)!, destination) &&
            (!path || route.length < path.length)
          )
            path = route
        }
    }
    if (!path) return _self.reject(command.id, 'NO_PATH', 'No walkable approach reaches this target')
    if (path.length === 1) {
      const applied = _self.applyHeldPotion(pending)
      if (applied.code !== undefined) {
        if (applied.code === 'ITEM_USE_COMMITTED') {
          committed = true
          _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
          _self.publish()
        }
        return _self.reject(command.id, applied.code, applied.message)
      }
      committed = true
      _self.lastCommand = { id: command.id, type: 'use-item', status: 'completed', result: { kind: 'use-item' } }
      _self.publish()
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id: command.id,
        actorId: ACTOR_ID,
        status: 'completed',
        revision: _self.revision,
        result: {
          kind: 'use-item',
          itemId: command.itemId,
          targetId: command.targetId,
          defaultAction: applied.defaultAction,
          inventory: applied.inventory,
        },
      }
    }
    if (_self._p_npcHealingQueue?.hasGoal())
      return _self.reject(command.id, 'BUSY', 'Wait until healing finishes before approaching another target')
    _self.movement = {
      commandId: command.id,
      path,
      index: 0,
      elapsedMs: 0,
      durationMs: computeAuthoritativePlayerStepMs(_self, path),
      startedAt: performance.now(),
      pendingItemUse: pending,
    }
    _self.lastCommand = { id: command.id, type: 'use-item', status: 'accepted' }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'accepted',
      revision: _self.revision,
      targetId: command.targetId,
      path: path.map(point => [...point]),
    }
  } catch (error) {
    if (!committed && _self.movement?.commandId === command.id && _self.movement.pendingItemUse) {
      _self.movement = null
      _self.lastCommand = { id: command.id, type: 'use-item', status: 'interrupted', code: 'ITEM_USE_UNAVAILABLE' }
    }
    return _self.reject(
      command.id,
      committed ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_UNAVAILABLE',
      committed
        ? 'Item use committed, but its result could not be delivered. Refresh inventory before another action'
        : errorMessage(error),
    )
  }
}

export function _m_useTarget(_self: AuthorityServer, command: TargetCommand) {
  const interactions = _self._p_corpseInteractions?.has(command.targetId)
    ? _self._p_corpseInteractions
    : _self.doors.states.has(command.targetId)
      ? _self.doors
      : _self.scriptedUse?.has(command.targetId)
        ? _self.scriptedUse
        : _self.ownership.items.get(command.targetId)?.groundCapable
          ? _self.ground
          : _self.conversations?.targets.has(command.targetId)
            ? _self.conversations
            : _self.originalConversations?.targets.has(command.targetId)
              ? _self.originalConversations
              : _self.containers
  const prepared =
    interactions === _self.doors && _self.originalPortals?.supports(command.targetId)
      ? _self.doors.prepareApproach(command.targetId, _self.player)
      : interactions.prepare(command.targetId, _self.player)
  if (prepared.code !== undefined) return _self.reject(command.id, prepared.code, prepared.message)
  const { path, pending } = prepared
  const record = { id: command.id, type: 'use', targetId: command.targetId }
  if (path.length === 1) {
    const applied = _self.applyUse(interactions, pending)
    if (applied.code !== undefined) return _self.reject(command.id, applied.code, applied.message)
    cancelUncommittedCombatWindup(_self)
    if (!_self.options.pcMotion) {
      refundSupersededTurnBasedMove(_self, _self.movement)
      _self.movement = null
    }
    _self.invalidateConversations()
    _self.lastCommand = { ...record, status: 'completed', result: applied.result }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      targetId: command.targetId,
      path,
      result: applied.result,
      revision: _self.revision,
    }
  }
  const kind: PendingUseKind =
    interactions === _self._p_corpseInteractions
      ? 'corpse'
      : interactions === _self.containers
        ? 'container'
        : interactions === _self.ground
          ? 'ground'
          : interactions === _self.conversations
            ? 'conversation'
            : interactions === _self.originalConversations
              ? 'original-conversation'
              : interactions === _self.scriptedUse
                ? 'script'
                : 'door'
  if (_self._p_npcHealingQueue?.hasGoal())
    return _self.reject(command.id, 'BUSY', 'Wait until healing finishes before approaching another target')
  // Use has no Run-intent field. This explicit host policy approaches with
  // Walk and retains the service's own logical arrival/range plan unchanged.
  if (_self.options.pcMotion)
    return _self.beginNativeMovement(command, path, path[path.length - 1]!, false, pending, kind)
  const prevMove = _self.movement
  cancelUncommittedCombatWindup(_self)
  refundSupersededTurnBasedMove(_self, prevMove)
  const now = performance.now()
  const nextStepMs = computeAuthoritativePlayerStepMs(_self, path)
  const sameFirstStep =
    prevMove &&
    prevMove.index + 1 < prevMove.path.length &&
    prevMove.path[prevMove.index + 1]![0] === path[1]![0] &&
    prevMove.path[prevMove.index + 1]![1] === path[1]![1]
  const carryMs =
    sameFirstStep && prevMove.elapsedMs > 0
      ? Math.min(nextStepMs - 1, Math.max(0, Math.floor((prevMove.elapsedMs / Math.max(1, prevMove.durationMs)) * nextStepMs)))
      : 0
  _self.movement = {
    commandId: command.id,
    path,
    index: 0,
    elapsedMs: carryMs,
    durationMs: nextStepMs,
    startedAt: now - carryMs,
    pendingUse: pending,
    pendingUseKind: kind,
  }
  _self.invalidateConversations()
  _self.lastCommand = { ...record, status: 'accepted' }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'accepted',
    targetId: command.targetId,
    path: path.map(point => [...point]),
    revision: _self.revision,
  }
}

export function _m_inspectContainer(_self: AuthorityServer, command: TargetCommand) {
  const inspected =
    command.targetId === _self._p_corpseInteractions?.targetId
      ? _self._p_corpseInteractions.inspect(command.targetId, _self.player)
      : _self.containers.inspect(command.targetId, _self.player)
  if (inspected.code !== undefined) return _self.reject(command.id, inspected.code, inspected.message)
  // Contents travel only in this owner's acknowledgement. Public snapshots,
  // including later joins and observers, retain a summary without item data.
  const summary = { kind: inspected.result.kind, targetId: command.targetId }
  _self.invalidateConversations()
  _self.lastCommand = {
    id: command.id,
    type: 'inspect',
    targetId: command.targetId,
    status: 'completed',
    result: summary,
  }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    targetId: command.targetId,
    result: _self.privateItemResult(inspected.result),
    revision: _self.revision,
  }
}

export function _m_examineObject(_self: AuthorityServer, command: ExamineCommand) {
  const complete = (
    supported: boolean,
    text = '',
    defaultAction: 'run' | 'skip' = 'run',
    details?: SelectedObjectDetails | null,
  ) => ({
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    mapId: _self.mapId,
    ...(_self.travel ? { mapEpoch: _self.mapEpoch } : {}),
    scriptEpoch: _self.scriptEpoch,
    result: {
      kind: 'examine',
      targetId: command.targetId,
      supported,
      text,
      defaultAction,
      ...(details === undefined ? {} : { details }),
    },
    revision: _self.revision,
  })
  if (command.targetId === null) return complete(true)
  const entity = authorityEntities(_self.map).find(
    row =>
      row.map === _self.map &&
      (row === _self.player ? command.targetId === ACTOR_ID : row.sourcePath === command.targetId),
  )
  if (
    !entity ||
    entity.base.flags.hasAny(['Destroyed', 'DontDraw', 'Inventory']) ||
    (entity.scriptOff ?? entity.base.flags.has('Off')) ||
    (entity.item && entity.ground !== true) ||
    !_self.liveReferences?.handleFor(entity)
  ) {
    return _self.reject(command.id, 'UNKNOWN_TARGET', 'This object is not available on the active map')
  }
  const handle = _self.liveReferences.handleFor(entity)!,
    observer = _self.player,
    observerHandle = _self.liveReferences.handleFor(observer)!
  let script: ReturnType<AuthorityScripts['prepareExamine']> = null
  try {
    script = _self.scripts.prepareExamine(entity === _self.player ? ACTOR_ID : entity.sourcePath, ACTOR_ID)
    script?.commit()
  } catch (error) {
    script?.rollback()
    return _self.reject(command.id, 'SCRIPT_FAULT', errorMessage(error))
  }
  let text = '',
    supported = true,
    descriptionFailure: unknown,
    details: SelectedObjectDetails | null | undefined,
    townmapChanged = false
  const runDefault = !script || script.runDefault
  if (runDefault && !_self.objectDescriptions) supported = false
  if (runDefault && _self.objectDescriptions) {
    try {
      if (_self.liveReferences.resolve(handle)?.entity !== entity)
        throw Object.assign(new Error('Examine allocation retired'), { code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION' })
      text = describeOriginalObject(_self.objectDescriptions, entity, _self.player, {
        editor: false,
        readInt: readConvertedDescriptionField,
        playerName: readConvertedPlayerName,
        sameObject: (a, b) => a === b,
        metBefore: (npc, pc) => {
          const reaction = _self.originalSocial?.reaction
          if (!reaction?.snapshot().npcs.some(row => row.id === npc.id))
            throw Object.assign(new Error('Examine meeting memory is unavailable'), {
              code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION',
            })
          return reaction.met(npc.id, pc.id)
        },
      })
      if (_self.selectedDetailText && _self.selectedIcons)
        details = describeAuthoritySelectedObject({
          entity,
          observer,
          text,
          content: _self.selectedDetailText,
          icons: _self.selectedIcons,
          assertCurrent: subject => {
            const expected = subject === entity ? handle : subject === observer ? observerHandle : null
            if (!expected || _self.liveReferences?.resolve(expected)?.entity !== subject)
              throw new OriginalSelectedDetailsError('selected allocation expired')
          },
          markTownmap: subject => {
            if (!_self.townmaps) throw new OriginalSelectedDetailsError('source-backed townmap notes are unavailable')
            const pending = _self.townmaps.prepareSceneryNote(subject, (target, nullObserver) => {
              if (!_self.objectDescriptions)
                throw new OriginalSelectedDetailsError('townmap note descriptions are unavailable')
              return describeOriginalObject(_self.objectDescriptions, target, nullObserver, {
                editor: false,
                readInt: readConvertedDescriptionField,
                playerName: readConvertedPlayerName,
                sameObject: (a, b) => a === b,
                metBefore: () => {
                  throw new OriginalSelectedDetailsError('a Scenery note cannot request NPC meeting memory')
                },
              })
            })
            pending.apply()
            townmapChanged ||= pending.changed
          },
          hour: () => {
            if (!_self.calendar) throw new OriginalSelectedDetailsError('the world calendar is unavailable')
            return originalDateTimeHour(_self.calendar.dateTimeAt(_self.scripts.clockMs))
          },
        })
    } catch (error) {
      if (errorCode(error) !== 'UNSUPPORTED_ORIGINAL_DESCRIPTION') descriptionFailure = error
      supported = false
    }
  }
  if (script) {
    // A successful veto retains effects too. Formatting availability cannot
    // undo a committed hook or invite the client to execute it a second time.
    try {
      script.flushEffects()
    } catch (error) {
      descriptionFailure ??= error
    }
    try {
      _self.syncAi()
      _self.aiActionsChanged = false
    } catch (error) {
      descriptionFailure ??= error
    }
    // Publication is attempted even if a later display/AI stage faults.
    // Never roll back or silently replay an already committed hook.
    try {
      _self.publish()
    } catch (error) {
      descriptionFailure ??= error
    }
  }
  // A scriptless native Scenery detail can append a note. Publish its new
  // revision before invalidation so an open owner pane accepts the refresh.
  if (townmapChanged) {
    try {
      if (!script) _self.publish()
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
    } catch (error) {
      descriptionFailure ??= error
    }
  }
  if (descriptionFailure !== undefined)
    return _self.reject(
      command.id,
      script ? 'COMMITTED_EXAMINE_FAULT' : 'EXAMINE_UNAVAILABLE',
      script
        ? 'The Examine hook committed, but its display or publication failed'
        : 'The current description could not be read',
    )
  return complete(supported, text, runDefault ? 'run' : 'skip', details)
}

export function _m_inspectInventory(_self: AuthorityServer, command: CommandBase) {
  const inventory = _self.ownership.actorInventory()
  if (inventory.code !== undefined) return _self.reject(command.id, inventory.code, inventory.message)
  try {
    _self.equipment?.validateCurrent()
  } catch (_) {
    return _self.reject(
      command.id,
      'EQUIPMENT_UNAVAILABLE',
      'Equipment content changed or could not be safely verified',
    )
  }
  // A private read consumes its command id without invalidating inspected
  // revisions or replacing another client's public completion record.
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: _self.privateItemResult({ kind: 'inventory', ...inventory }),
    revision: _self.revision,
  }
}

export function _m_inspectCombat(_self: AuthorityServer, command: CommandBase) {
  try {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: { kind: 'combat', ..._self.privateCombatView() },
      revision: _self.revision,
    }
  } catch (_) {
    return _self.reject(command.id, 'COMBAT_UNAVAILABLE', 'Combat state could not be safely verified')
  }
}

export function _m_privateCombatView(_self: AuthorityServer) {
  if (_self._p_usesNativePcCombat()) {
    let result: ReturnType<AuthorityServer['nativePcCombatView']> | undefined
    const tx = _self.scripts.engine.prepareDraft(
      draft => {
        result = _self.nativePcCombatView(draft)
      },
      { scriptId: 'engine:pc-combat-view', line: 0 },
    )
    try {
      return result!
    } finally {
      tx.rollback()
    }
  }
  const view = _self.combat.privateView()
  if (!view.supported) return view
  const approachingAttack = Boolean(_self.movement?.pendingAttack)
  const canInterruptWindup = !_self.options.pcMotion && _self.combat.canCancelAction(ACTOR_ID)
  if ((_self.options.pcMotion && _self.movement) || !_self.combat.canAct(ACTOR_ID) || (view.busy && !canInterruptWindup)) {
    return approachingAttack ? { ...view, busy: true, canCancel: view.actor.life === 'conscious' } : view
  }
  const targets = view.targets.map(target => {
    if (target.attackable) return target
    try {
      _self.combat.planApproach(ACTOR_ID, target.id, !_self.options.pcMotion && !_self.activeConversation)
      const { reason: _reason, ...row } = target
      return { ...row, attackable: true }
    } catch (error) {
      if (!['NO_PATH', 'ATTACK_UNAVAILABLE', 'UNSUPPORTED_COMBAT_WEAPON'].includes(String(errorCode(error))))
        throw error
      return { ...target, reason: errorMessage(error) }
    }
  })
  if (approachingAttack) {
    return { ...view, busy: true, canCancel: view.actor.life === 'conscious', targets }
  }
  return {
    ...view,
    targets,
  }
}

export function _m_changeCombat(_self: AuthorityServer, command: CombatCommand) {
  if (_self._p_usesNativePcCombat()) {
    const failure = _self.nativeCombatLifetimeFailure(command)
    return failure ?? _self.changeNativePcCombat(command)
  }
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh combat before issuing another intention')
  if (command.type === 'attack') {
    const priorWindupTx =
      !_self.options.pcMotion && _self.combat.canCancelAction(ACTOR_ID) ? _self.combat.cancel(ACTOR_ID) : undefined
    priorWindupTx?.apply()
    let priorWindupSettled = !priorWindupTx
    const rollbackPriorWindup = () => {
      if (priorWindupSettled || !priorWindupTx) return
      priorWindupSettled = true
      priorWindupTx.rollback()
      priorWindupTx.discard()
    }
    const commitPriorWindup = () => {
      if (priorWindupSettled || !priorWindupTx) return
      priorWindupSettled = true
      priorWindupTx.publish()
      priorWindupTx.discard()
    }
    try {
      const { target, path } = _self.combat.planApproach(
        ACTOR_ID,
        command.targetId,
        !_self.options.pcMotion && !_self.activeConversation,
      )
      if (path.length > 1) {
        if (_self._p_npcHealingQueue?.hasGoal()) {
          rollbackPriorWindup()
          return _self.reject(command.id, 'BUSY', 'Wait until healing finishes before approaching an opponent')
        }
        const previous = _self.lastCommand,
          prevMove = _self.movement,
          now = performance.now(),
          nextStepMs = computeAuthoritativePlayerStepMs(_self, path),
          sameFirstStep =
            prevMove &&
            prevMove.index + 1 < prevMove.path.length &&
            prevMove.path[prevMove.index + 1]![0] === path[1]![0] &&
            prevMove.path[prevMove.index + 1]![1] === path[1]![1],
          carryMs =
            sameFirstStep && prevMove.elapsedMs > 0
              ? Math.min(nextStepMs - 1, Math.max(0, Math.floor((prevMove.elapsedMs / Math.max(1, prevMove.durationMs)) * nextStepMs)))
              : 0,
          manager = _self.world.entityManager as unknown as Manager
        const pendingAttack: PendingAttack = {
          targetId: command.targetId,
          target,
          map: _self.map,
          player: _self.player,
          combat: _self.combat,
          scripts: _self.scripts,
          world: _self.world,
          manager,
          playerLease: manager.captureEntityAllocation(_self.player as unknown as Entity),
          mapEpoch: _self.mapEpoch,
          scriptEpoch: _self.scriptEpoch,
          combatEpoch: _self.combat.publicView()!.epoch,
          targetLease: manager.captureEntityAllocation(target as unknown as Entity),
          targetPosition: position(target),
          steps: 0,
          replans: 0,
        }
        _self.movement = {
          commandId: command.id,
          path,
          index: 0,
          elapsedMs: carryMs,
          durationMs: nextStepMs,
          startedAt: now - carryMs,
          pendingAttack,
        }
        _self.lastCommand = { id: command.id, type: 'attack', targetId: command.targetId, status: 'accepted' }
        let result
        try {
          result = { kind: 'combat', ..._self.privateCombatView() }
        } catch (error) {
          _self.movement = prevMove
          _self.lastCommand = previous
          throw error
        }
        commitPriorWindup()
        refundSupersededTurnBasedMove(_self, prevMove)
        _self.invalidateConversations()
        _self.publish()
        return {
          ok: true,
          version: PROTOCOL_VERSION,
          id: command.id,
          actorId: ACTOR_ID,
          status: 'accepted',
          result,
          path: path.map(point => [...point]),
          revision: _self.revision,
        }
      }
    } catch (error) {
      rollbackPriorWindup()
      return _self.reject(command.id, String(errorCode(error) ?? 'COMBAT_UNAVAILABLE'), errorMessage(error))
    }
    const prevMove = _self.movement
    if (!_self.options.pcMotion) _self.movement = null
    let transaction: ReturnType<AuthorityCombat['attack']> | undefined
    let result
    try {
      transaction = _self.combat.attack(ACTOR_ID, command.targetId)
      transaction.apply()
      result = { kind: 'combat', ..._self.privateCombatView() }
    } catch (error) {
      if (!_self.options.pcMotion) _self.movement = prevMove
      transaction?.rollback()
      transaction?.discard()
      rollbackPriorWindup()
      const code = errorCode(error)
      const allowed = [
        'COMBAT_UNAVAILABLE',
        'ATTACK_UNAVAILABLE',
        'CANNOT_CANCEL_ATTACK',
        'UNKNOWN_COMBAT_ACTOR',
        'UNSUPPORTED_COMBAT_WEAPON',
      ]
      return _self.reject(
        command.id,
        typeof code === 'string' && allowed.includes(code) ? code : 'COMBAT_UNAVAILABLE',
        errorMessage(error),
      )
    }
    commitPriorWindup()
    transaction.publish()
    transaction.discard()
    if (!_self.options.pcMotion) refundSupersededTurnBasedMove(_self, prevMove)
    _self.invalidateConversations()
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'combat' } }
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
  } else if (_self.movement?.pendingAttack) {
    const movement = _self.movement
    _self.movement = null
    let result
    try {
      result = { kind: 'combat', ..._self.privateCombatView() }
    } catch (error) {
      _self.movement = movement
      return _self.reject(command.id, 'COMBAT_UNAVAILABLE', errorMessage(error))
    }
    refundSupersededTurnBasedMove(_self, movement)
    _self.lastCommand = { id: command.id, type: 'cancel-attack', status: 'completed', result: { kind: 'combat' } }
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
  }
  let transaction: ReturnType<AuthorityCombat['cancel']> | undefined
  let result
  try {
    transaction = _self.combat.cancel(ACTOR_ID)
    transaction.apply()
    result = { kind: 'combat', ..._self.privateCombatView() }
  } catch (error) {
    transaction?.rollback()
    transaction?.discard()
    const code = errorCode(error)
    const allowed = [
      'COMBAT_UNAVAILABLE',
      'ATTACK_UNAVAILABLE',
      'CANNOT_CANCEL_ATTACK',
      'UNKNOWN_COMBAT_ACTOR',
      'UNSUPPORTED_COMBAT_WEAPON',
    ]
    return _self.reject(
      command.id,
      typeof code === 'string' && allowed.includes(code) ? code : 'COMBAT_UNAVAILABLE',
      errorMessage(error),
    )
  }
  transaction.publish()
  transaction.discard()
  _self.invalidateConversations()
  _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'combat' } }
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
}

export function _m_nativeCombatLifetimeFailure(_self: AuthorityServer, command: { id: number; expectedRevision: number; scriptEpoch?: number }) {
  if (command.scriptEpoch !== _self.scriptEpoch)
    return _self.reject(
      command.id,
      'STALE_SCRIPT_EPOCH',
      'The world was restored; refresh combat before issuing another intention',
    )
  if (!integer(command.expectedRevision) || command.expectedRevision < 0 || command.expectedRevision > _self.revision)
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh combat before issuing another intention')
  // Queued original intentions run after the current complete frame. Their
  // operands and capabilities are re-read in the actual World transaction;
  // unrelated clock/script revisions do not expire an explicit choice.
  return null
}

export function _m_sourceCombatTargetLabel(_self: AuthorityServer, target: AuthorityEntity): string {
  // Combat text uses the public, pre-introduction description. It cannot
  // reveal a name from dialogue progress or a generic item description.
  const id = target.critter?.descUnknown
  const label = integer(id) && id >= 0 && id <= 0x7fffffff ? _self.objectDescriptions?.description(id) : undefined
  return (
    label
      ?.replace(/[\x00-\x1f\x7f]/g, ' ')
      .trim()
      .slice(0, 128) || 'Opponent'
  )
}

export function _m_nativePcCombatView(_self: AuthorityServer, draft: ScriptTransactionDraft, admitNextAttack = true) {
  const world = _self.sourceSpellWorld!,
    api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    targets = _self._p_nativeCombatRuntime ? [undefined] : _self._p_independentMeleeTargets(),
    statuses = targets.map(target =>
      api.readAuthorityOriginalPcCombatIntention(world, _self.player, draft, admitNextAttack, target),
    ),
    status = statuses[0]!,
    vitals = (row: typeof status.actor) => ({
      life: row.life,
      health: row.hitPoints,
      maxHealth: row.maxHitPoints,
      fatigue: row.fatiguePoints,
      maxFatigue: row.maxFatigue,
    })
  return {
    supported: true as const,
    backend: 'source-native' as const,
    actorId: ACTOR_ID,
    actor: { id: ACTOR_ID, ...vitals(status.actor) },
    phase: _self.movement ? ('busy' as const) : status.phase,
    busy: !!_self.movement || status.phase !== 'idle',
    canCancel: !_self.movement && status.canCancel,
    outcome: status.actor.life === 'conscious' ? ('ongoing' as const) : ('defeat' as const),
    targets: statuses.map(status => ({
      id: status.targetEntity.sourcePath,
      label: _self.sourceCombatTargetLabel(status.targetEntity),
      attackable: !_self.movement && status.canAttack,
      ...(status.reason
        ? { reason: status.reason }
        : _self.movement
          ? { reason: 'Finish moving before attacking.' }
          : {}),
      vitals: vitals(status.target),
    })),
  }
}

export function _m_changeNativePcCombat(_self: AuthorityServer, command: CombatCommand) {
  let tx: PreparedScriptTransaction | undefined,
    published = false,
    result: ({ kind: 'combat' } & ReturnType<AuthorityServer['nativePcCombatView']>) | undefined
  let refusal: { code: 'ATTACK_UNAVAILABLE' | 'CANNOT_CANCEL_ATTACK'; message: string } | undefined
  try {
    const world = _self.sourceSpellWorld!,
      api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    tx = _self.scripts.engine.prepareDraft(
      draft => {
        const targets = _self._p_nativeCombatRuntime ? null : _self._p_independentMeleeTargets()
        const targetId = command.type === 'attack' ? command.targetId : null
        const selected =
          targets &&
          (targetId === null
            ? targets[0]
            : (targets.find(actor => actor.sourcePath === targetId) ?? targets.find(actor => actor.id === targetId)))
        if (targets && !selected) {
          refusal = { code: 'ATTACK_UNAVAILABLE', message: 'Choose an available opponent' }
          return
        }
        const status = api.readAuthorityOriginalPcCombatIntention(
          world,
          _self.player,
          draft,
          true,
          selected ?? undefined,
        )
        if (command.type === 'attack') {
          const target = status.targetEntity
          if (_self.movement || (targetId !== target.sourcePath && targetId !== target.id) || !status.canAttack) {
            refusal = { code: 'ATTACK_UNAVAILABLE', message: status.reason ?? 'Choose an available opponent' }
            return
          }
          if (api.requestAuthorityOriginalSourcePcAttack(world, _self.player, status.targetEntity, -1, draft) !== 1) {
            refusal = { code: 'ATTACK_UNAVAILABLE', message: 'Your attack could not be started' }
            return
          }
        } else {
          if (_self.movement || !status.canCancel) {
            refusal = { code: 'CANNOT_CANCEL_ATTACK', message: 'The current action cannot be cancelled' }
            return
          }
          if (api.cancelAuthorityOriginalSourcePcAttack(world, _self.player, draft) !== 1) {
            refusal = { code: 'CANNOT_CANCEL_ATTACK', message: 'The current action cannot be cancelled' }
            return
          }
        }
        // Cleanup can have an unapplied AID write. Its ACK projects candidate
        // phase/resources; next-attack admission waits for the committed pose.
        result = { kind: 'combat', ..._self.nativePcCombatView(draft, command.type !== 'cancel-attack') }
      },
      { scriptId: 'engine:pc-combat-command', line: 0 },
    )
    if (refusal) {
      tx.rollback()
      return _self.reject(command.id, refusal.code, refusal.message)
    }
    tx.commit()
    published = true
    tx.flushEffects()
    if (tx.publicationErrors.length) throw Error(tx.publicationErrors[0]!.message)
    _self.assertHealthyWorld()
    _self.invalidateConversations()
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'combat' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: result!,
      revision: _self.revision,
    }
  } catch (error) {
    if (!published) tx?.rollback()
    else {
      _self.worldFault ??= new Error('PC combat command committed but publication failed: ' + errorMessage(error))
      void _self.stop()
    }
    console.error('Original player combat command failed:', authorityFaultReasons(error))
    const code = String(errorCode(error))
    return _self.reject(
      command.id,
      published
        ? 'COMBAT_COMMITTED'
        : ['ATTACK_UNAVAILABLE', 'CANNOT_CANCEL_ATTACK'].includes(code)
          ? code
          : 'COMBAT_UNAVAILABLE',
      published
        ? 'Refresh the world after this combat action'
        : ['ATTACK_UNAVAILABLE', 'CANNOT_CANCEL_ATTACK'].includes(code)
          ? errorMessage(error)
          : 'Combat is unavailable for this action',
    )
  }
}

export function _m_changeEquipment(_self: AuthorityServer, command: EquipmentCommand) {
  if (command.type === 'combat-mode' && _self.options.pcMotion && _self.sourceSpellWorld) {
    const failure = _self.nativeCombatLifetimeFailure(command)
    return failure ?? _self.changeNativePcCombatMode(command)
  }
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh your inventory before changing equipment')
  let transaction: Transaction | undefined, result: ItemResult
  try {
    let dagger: OriginalSourceWeaponAttackFacts | undefined
    if (_self._p_sourceDaggerEquipment) {
      const world = _self.sourceSpellWorld!
      if (world.pcAttackRequestStatus(_self.player).length)
        return _self.reject(command.id, 'COMBAT_BUSY', 'Finish the current strike before changing equipment')
      if (command.type === 'equip') {
        dagger = _self._p_sourceDaggerFacts(command.itemId)
        if (!world.hasSourcePcDaggerArt())
          throw Object.assign(Error('The player dagger attack clip is unavailable'), { code: 'INCOMPATIBLE_ITEM' })
      }
    }
    transaction =
      command.type === 'equip'
        ? _self.equipment.equip(command.itemId, command.slot)
        : command.type === 'unequip'
          ? _self.equipment.unequip(command.slot)
          : _self.equipment.setCombatMode(command.enabled)
    transaction.apply()
    if (dagger) {
      const equipment = _self.equipment.view(),
        raw = dagger.integers,
        lower = dagger.damageLower.nativeValues,
        upper = dagger.damageUpper.nativeValues
      const weapon = equipment.supported ? equipment.weapon : undefined
      if (
        !weapon ||
        weapon.twoHanded ||
        !weapon.fixedHandedness ||
        weapon.speedFactor !== raw.WEAPON_SPEED_FACTOR ||
        weapon.minStrength !== raw.WEAPON_MIN_STRENGTH ||
        weapon.damage[0] !== lower[0] ||
        weapon.damage[1] !== upper[0] ||
        weapon.fatigue[0] !== lower[4] ||
        weapon.fatigue[1] !== upper[4]
      )
        throw Object.assign(Error('Dagger equipment values differ from the original weapon'), {
          code: 'INCOMPATIBLE_ITEM',
        })
    }
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw Object.assign(new Error(inventory.message), { code: inventory.code })
    result = _self.privateItemResult({ kind: command.type, inventory })
  } catch (failure) {
    transaction?.rollback()
    const allowed = [
      'EQUIPMENT_UNAVAILABLE',
      'UNKNOWN_ITEM',
      'INVALID_SLOT',
      'INCOMPATIBLE_ITEM',
      'HANDEDNESS_CONFLICT',
    ]
    const code = allowed.includes(String(errorCode(failure))) ? String(errorCode(failure)) : 'EQUIPMENT_UNAVAILABLE'
    return _self.reject(
      command.id,
      code,
      code === 'EQUIPMENT_UNAVAILABLE' ? 'Equipment could not be changed safely' : errorMessage(failure),
    )
  }
  _self.invalidateConversations()
  _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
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
}

export function _m_changeNativePcCombatMode(_self: AuthorityServer, command: Extract<EquipmentCommand, { type: 'combat-mode' }>) {
  let transaction: PreparedScriptTransaction | undefined,
    published = false
  try {
    const world = _self.sourceSpellWorld!
    const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    if (!api.readAuthorityOriginalPcCombatMode(world, _self.player))
      return _self.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Combat stance is unavailable for this character')
    transaction = _self.scripts.engine.prepareDraft(
      draft => {
        api.setAuthorityOriginalPcCombatMode(world, _self.player, command.enabled, draft)
      },
      { scriptId: 'engine:pc-combat-mode', line: 0 },
    )
    transaction.commit()
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw Object.assign(new Error(inventory.message), { code: inventory.code })
    const result = _self.privateItemResult({ kind: command.type, inventory })
    const equipment = result.inventory.equipment
    const enabled =
      _self._p_sourceDaggerEquipment && equipment?.supported
        ? equipment.combatMode
        : result.inventory.nativeCombatMode?.enabled
    if (enabled !== command.enabled) throw Error('Committed PC combat stance cannot be projected')
    published = true
    transaction.flushEffects()
    if (transaction.publicationErrors.length) throw Error(transaction.publicationErrors[0]!.message)
    _self.assertHealthyWorld()
    _self.invalidateConversations()
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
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
    if (!published) transaction?.rollback()
    else {
      _self.worldFault ??= new Error('PC combat stance committed but publication failed: ' + errorMessage(failure))
      void _self.stop()
    }
    return _self.reject(
      command.id,
      published ? 'COMBAT_MODE_COMMITTED' : 'EQUIPMENT_UNAVAILABLE',
      published ? 'Refresh the world after changing combat stance' : errorMessage(failure),
    )
  }
}

export function _m_orderCompanion(_self: AuthorityServer, command: CompanionOrderCommand) {
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh companions before giving another order')
  const ordered = _self.companions.order(command.targetId, command.order)
  if (ordered.code !== undefined) return _self.reject(command.id, ordered.code, ordered.message)
  if (ordered.changed) {
    _self.invalidateConversations()
    // Companion identity, leader and selected order remain owner-private.
    _self.lastCommand = {
      id: command.id,
      type: command.type,
      status: 'completed',
      result: { kind: 'companion-order' },
    }
    _self.publish()
  }
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: ordered.result,
    revision: _self.revision,
  }
}

export function _m_inspectJournal(_self: AuthorityServer, command: CommandBase) {
  try {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: { kind: 'journal', ..._self.conversations.journal(), character: _self.characterView() },
      revision: _self.revision,
    }
  } catch (_) {
    return _self.reject(command.id, 'QUEST_UNAVAILABLE', 'The quest journal could not be safely read')
  }
}

export function _m_inspectTownmap(_self: AuthorityServer, command: TownmapCommand) {
  try {
    const projection = _self.townmaps?.projection(command.townmapId) ?? {
      supported: false,
      identity: null,
      knownMaps: [],
      selected: null,
    }
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      mapId: _self.mapId,
      mapEpoch: _self.mapEpoch,
      scriptEpoch: _self.scriptEpoch,
      result: { kind: 'townmap', ...projection },
      revision: _self.revision,
    }
  } catch (_) {
    return _self.reject(command.id, 'TOWNMAP_UNAVAILABLE', 'The town map could not be safely read')
  }
}

export function _m_inspectCharacter(_self: AuthorityServer, command: CommandBase) {
  try {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: _self.characterView(),
      revision: _self.revision,
    }
  } catch (_) {
    return _self.reject(command.id, 'PROGRESSION_UNAVAILABLE', 'Character progression could not be safely read')
  }
}

export function _m_characterCreation(_self: AuthorityServer, command: CreationCommand | PlainCommand) {
  let transaction: Transaction | undefined
  try {
    if (command.type === 'creation')
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id: command.id,
        actorId: ACTOR_ID,
        status: 'completed',
        result: _self.progression.creationView(),
        revision: _self.revision,
      }
    if (command.type === 'preview-character')
      return {
        ok: true,
        version: PROTOCOL_VERSION,
        id: command.id,
        actorId: ACTOR_ID,
        status: 'completed',
        result: _self.progression.previewCreation(command.build),
        revision: _self.revision,
      }
    if (command.type !== 'create-character') throw new Error('Invalid creation command')
    if (!_self.currentRevision(command.expectedRevision))
      return _self.reject(command.id, 'STALE_REVISION', 'Refresh character creation before accepting a build')
    if (_self.movement || _self.paused)
      return _self.reject(command.id, 'BUSY', 'The world must be idle before character creation')
    transaction = prepareOwnWrites(_self.progression.creationWrites(command.build))
    transaction.apply()
    _self.equipment.validateCurrent()
    _self.combat.validateCurrent()
    const creation = _self.progression.creationView(),
      character = _self.characterView()
    const owned = _self.ownership.actorInventory()
    if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
    const inventory = _self.privateItemResult({ kind: 'inventory', ...owned })
    _self.invalidateConversations()
    _self.lastCommand = {
      id: command.id,
      type: 'create-character',
      status: 'completed',
      result: { kind: 'create-character' },
    }
    _self.scriptTickAt = performance.now()
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: { kind: 'create-character', creation, character, inventory },
      revision: _self.revision,
    }
  } catch (failure) {
    transaction?.rollback()
    const code = errorCode(failure)
    return _self.reject(
      command.id,
      code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE' ? code : 'CREATION_UNAVAILABLE',
      code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE'
        ? errorMessage(failure)
        : 'Character creation could not be safely verified',
    )
  }
}
