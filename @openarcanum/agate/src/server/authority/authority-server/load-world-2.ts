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
import BetaGameplayRuntime, {
  isBetaCommandType,
  type BetaAuthoritativeMapEntitySeed,
  type BetaGameplayCheckpoint,
} from '../BetaGameplayRuntime'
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

import type { LoadWorldPhase1 } from './load-world-1'

export async function loadWorldPhase2(_self: AuthorityServer, _p1: LoadWorldPhase1) {
  const { dataPath, npcHealingModule, groundOwnership, originalContent, originalKeys, originalKeyLifecycle, startup, generatorContent, inventorySources, calendarContent, creationRules, dialogueServiceContent, starterMarker, containerPolicy, equipmentRules, daggerSources } = _p1
  _self.ownership = new InventoryOwnership(_self.map, _self.player, {
    containerPolicy,
    prepareGroundReferences: plan => {
      if (!_self.liveReferences) throw new Error('Ground transfer requires the initialized object-reference registry')
      const universe = _self.captureReferenceUniverse()
      try {
        const registry = _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
          references = _self.liveReferences.prepareUniverse(registry, universe)
        try {
          return _self.prepareReferenceWorldCommit(references, registry, {
            operations: plan.operations,
            unavailable: plan.unavailable,
            ...(_self.spatialJournal
              ? { links: _self.spatialJournal.prepareItems(plan, { allocations: references.allocations, registry }) }
              : {}),
          })
        } catch (error) {
          references.discard()
          throw error
        }
      } catch (error) {
        universe.dispose()
        throw error
      }
    },
    inventorySources: mergeOriginalGroundInventorySources(inventorySources, groundOwnership),
    reviewedUnlistedItems: mergeOriginalGroundUnlistedInventory(
      generatorContent
        ? generatorContent.reviewedUnlistedItems.map(member => {
            const entity = authorityEntities(_self.map).find(entity => entity.sourcePath === member.sourceId)!
            const owner = authorityEntities(_self.map).find(entity => entity.sourcePath === member.ownerId)!
            return {
              entity: entity as import('../AuthorityTypes').ItemEntity,
              owner,
              review: () =>
                matchesOriginalGeneratorDocument(entity, member.raw) &&
                _self.world.entityManager.entities.get(entity.id) === entity,
            }
          })
        : [],
      groundOwnership,
    ),
    equipmentItems: equipmentRules?.itemIds,
    isEquipped: id => _self.equipment?.containsEquipped(id) === true,
    reviewedGroundEquipment: [...daggerSources.keys()].filter(item => item.item.parent === null),
    ...(startup && starterMarker
      ? {
          reviewedCarriedArmor: [
            {
              id: starterMarker.clothingId,
              source:
                starterMarker.clothingPrototypeId === 8069
                  ? startup.content.clothing
                  : startup.content.fallbackClothing,
              review: entity =>
                entity.sourcePath === starterMarker.clothingId &&
                _self.world.entityManager.entities.get(entity.id) === entity &&
                originalStartingInventoryEcsItemMatches(
                  entity,
                  starterMarker.clothingPrototypeId === 8069
                    ? startup.templates.clothing
                    : startup.templates.fallbackClothing,
                ),
            },
          ],
        }
      : {}),
    ...(_self.player.critter?.progressionSupported === true
      ? { getCarryCapacity: () => _self.progression?.carryCapacity() ?? null }
      : {}),
    canAccessContainer: (entity, actor) => {
      const state = _self.containers.states.get(entity.sourcePath)
      return state && _self.containers.present(state)
        ? _self.containers.access(state, actor)
        : { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    },
  })
  _self.ground = new GroundInteractions(_self.map, _self.ownership)
  // Authored declarative rules affect simulation and belong in the content
  // fingerprint. A missing optional file is safe only with no opted-in NPCs.
  if (creationRules)
    for (const portrait of creationRules.portraits) {
      const bytes = await _self.assetLoader.loadFile(portrait.path)
      if (
        !bytes ||
        bytes.length < 26 ||
        bytes.length > 1024 * 1024 ||
        !(
          bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
          bytes.subarray(0, 2).toString() === 'BM'
        )
      ) {
        throw new Error('Declared character portrait is missing or invalid')
      }
    }
  const conversationRules = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/Conversations.json',
    1024 * 1024,
  )
  _self.conversations = new ConversationInteractions(_self.map, _self.ownership, conversationRules, {
    progression: _self.progression,
  })
  // The owned quest ledger must be installed before the source reward bank
  // validates/replays the complete progression state.
  if (_self.originalCampaignContent) _self.progression.bindOriginalDialogueRewards(_self.originalCampaignContent)
  if (startup && _self.progression.carryCapacity() !== startup.carryCapacity)
    throw new Error('Original startup live carrying profile differs from its source baseline')
  if (_self.world.entityManager.systems.size !== 0) throw new Error('Headless host activated legacy systems')
  if (originalContent)
    _self.originalSocial = new OriginalConversationState({
      map: _self.map,
      player: _self.player,
      catalog: originalContent.catalog,
      ...(originalContent.raceReactions ? { raceReactions: originalContent.raceReactions } : {}),
      progression: _self.progression,
      targetIds: originalContent.definitions.map(row => row.id),
      clockMs: () => _self.scripts.clockMs,
      areaId: entity => {
        const originalMapId = _self.travelRules?.maps.find(row => row.id === entity.map.id)?.mapListId
        if (!originalMapId) throw new Error('Original dialogue requires its declared MapList binding')
        return originalContent.areas.areaOfObject(originalMapId, [entity.base.location.y, entity.base.location.x])
          .areaId
      },
      npcName: id => originalContent.names.npcName(id),
      inventoryNames: (id, draft) => _self.ownership.inventoryNames(id, draft),
      applyDialogueReward: (effect, draft) => {
        if (!_self.originalCampaign || !_self.originalSocial || _self.stopped)
          throw new Error('Original dialogue reward character is unavailable')
        _self.originalSocial.campaignPrimaryStats(draft)
        if (effect.kind === 'award-experience') {
          if (!_self.combat.alive(_self.player.id) || _self.player.combatLife === 'dead')
            throw new Error('Unreviewed original dialogue XP death policy')
          _self.progression.stageOriginalExperience(draft, effect.experienceId)
        } else _self.progression.stageOriginalFatePoint(draft)
      },
      transferDialogueItem: (npcId, effect, draft, party) => {
        if (!_self.dialogueItemGifts)
          throw new Error('Original DLG item gifts require the reviewed inventory services')
        const binding = draft.attachmentBinding(`${npcId}#9`)
        if (!binding) throw new Error('Original DLG gift has no current Dialog attachment')
        _self.dialogueItemGifts.transfer(npcId, effect, draft, party, {
          scriptId: binding.scriptId,
          attachmentId: `${npcId}#9`,
          attachmentPoint: 9,
          attacheeId: npcId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        })
      },
      adjustDialogueMoney: (npcId, amount, draft, directFollowers) => {
        if (!_self.gold) throw new Error('Original DLG money requires the reviewed Gold service')
        const binding = draft.attachmentBinding(`${npcId}#9`)
        if (!binding) throw new Error('Original DLG money has no current Dialog attachment')
        const invocation = {
          scriptId: binding.scriptId,
          attachmentId: `${npcId}#9`,
          attachmentPoint: 9,
          attacheeId: npcId,
          triggererId: _self.player.id,
          playerId: _self.player.id,
        }
        applyOriginalDialogueMoney(
          {
            guard: action => draft.guard(action),
            money: id => _self.gold!.amount(id === _self.player.id ? _self.player.sourcePath : id, draft),
            directFollowers,
            transfer: (from, to, value) => _self.gold!.scriptTransfer(from, to, value, draft, invocation),
          },
          _self.player.id,
          npcId,
          amount,
        )
      },
      ...(_self.inventoryRecipeContent && _self.merchantInventoryContent
        ? {
            findItemByName: (ownerId: string, nameId: number, draft: ScriptTransactionDraft) => {
              if (!_self.namedItemTransfers)
                throw new Error('Original IN/NI requires the reviewed native inventory search service')
              return _self.namedItemTransfers.findNamed(nameId, ownerId, draft)
            },
          }
        : {}),
      ...(_self.itemBirthTerrains
        ? {
            originalMagicTechAptitude: (entity: AuthorityEntity, draft?: ScriptTransactionDraft) => {
              const catalog = _self.itemBirthTerrains!,
                point = position(entity),
                mapId = entity.map.id
              const covered =
                catalog.tiles.some(row => row.mapId === mapId && same(row.location, point)) ||
                catalog.sectors.some(
                  row =>
                    row.mapId === mapId &&
                    row.sector.x === Math.floor(point[1] / 64) &&
                    row.sector.y === Math.floor(point[0] / 64),
                )
              return covered
                ? _self.originalSocial!.readReviewedNeutralMagicTechAptitude(catalog.terrainAt(mapId!, point), draft)
                : undefined
            },
          }
        : {}),
      ...(_self.originalCampaign
        ? {
            // This local authority controls one reviewed PC; observers cannot
            // trade. Use its identity-bound campaign difficulty for the original
            // local-PC price branch, with no difficulty fallback for other worlds.
            merchantDifficulty: _self.originalCampaign.definition.difficulty,
            originalLocalPc: true,
            campaign: _self.originalCampaign,
            campaignServices: _self.campaignServices(),
            partyGold: (
              ids: readonly string[],
              draft: import('../../../shared/scripting/ScriptApi').ScriptTransactionDraft,
            ) => {
              // This Gold profile currently proves only the controlled PC's cache.
              // A party with other holders needs its reviewed native money sweep.
              return ids.length === 1 && ids[0] === _self.player.id && _self.gold
                ? _self.gold.amount(_self.player.sourcePath, draft)
                : undefined
            },
          }
        : {}),
      ...(dialogueServiceContent && _self.originalCampaign
        ? {
            apprenticeTraining: {
              basicSkillName: (skillId: number) =>
                readOriginalDialogueServiceBasicSkillName(dialogueServiceContent, skillId),
              pcGold: (draft: ScriptTransactionDraft) => {
                if (!_self.gold || _self.stopped)
                  throw new Error('Original apprentice training requires the live controlled Gold service')
                _self.scripts.engine.assertDraft(draft)
                return _self.gold.amount(_self.player.sourcePath, draft)
              },
              transferFee: (npcId: string, amount: number, draft: ScriptTransactionDraft) => {
                if (!_self.gold || _self.stopped)
                  throw new Error('Original apprentice training requires its live Gold owner')
                _self.scripts.engine.assertDraft(draft)
                const attachmentId = `${npcId}#9`,
                  binding = draft.attachmentBinding(attachmentId)
                if (!binding || !originalContent.programs.has(binding.scriptId))
                  throw new Error('Original apprentice fee requires the current source Dialog9 attachment')
                const invocation = {
                  scriptId: binding.scriptId,
                  attachmentId,
                  attachmentPoint: 9,
                  attacheeId: npcId,
                  triggererId: _self.player.id,
                  playerId: _self.player.id,
                }
                _self.gold.stageRecipient(npcId, draft)
                // Native418B30 ignores464830's ordinary transfer decision. Every
                // exceptional hook/allocation fault still poisons this same draft.
                _self.gold.scriptTransfer(_self.player.id, npcId, amount, draft, invocation)
              },
            },
          }
        : {}),
      ...(dialogueServiceContent && npcHealingModule
        ? { originalHealing: _self._p_npcHealingServiceAdapter(dialogueServiceContent, originalContent) }
        : {}),
      prepareFollowers: (party, script, orders) => _self.preparePartyDraft(party, script, orders),
    })
  const reviewWine = originalContent
    ? await loadReviewedWineDestruction(_self.ownership, dataPath, _self.assetLoader)
    : undefined
  _self.itemTransactions = new AuthorityItemTransactions(_self.ownership, _self.world.entityManager)
  _self.ownedInventoryGeometry = await loadOwnedInventoryGeometry(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OwnedInventoryGeometry.json', 256 * 1024),
    {
      manager: _self.world.entityManager as unknown as Manager,
      ownership: _self.ownership,
      readBytes: filename => _self.assetLoader.loadFile(filename),
    },
  )
  if (_self.potionContent)
    _self.potionInventory = new OriginalPotionInventoryProfile(_self.potionContent, {
      manager: _self.world.entityManager as unknown as Manager,
      entities: new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
      ownership: _self.ownership,
      transactions: _self.itemTransactions,
      actorId: _self.player.sourcePath,
      carryCapacity: recipient => (recipient === _self.player ? _self.progression.carryCapacity() : null),
      backgroundId: recipient => {
        if (recipient !== _self.player) throw new Error('Potion insertion needs an explicit recipient background')
        return 0
      },
      fallbackWeight: entity => _self.ownership.reviewedItemWeight(entity),
      ...(_self.ownedInventoryGeometry
        ? {
            fallbackFootprint: (entity: import('../AuthorityTypes').ItemEntity) =>
              _self.ownedInventoryGeometry!.footprint(entity),
          }
        : {}),
    })
  const ownedGroundOrder = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/GroundOrder.json', 256 * 1024)
  if (ownedGroundOrder) {
    if (_self.groundSources) throw new Error('Owned ground ordering cannot admit native source-world membership')
    _self.groundOrder = new OwnedGroundOrder(
      ownedGroundOrder,
      _self.ownership,
      _self.world.entityManager as unknown as Manager,
      _self.itemTransactions,
    )
    _self.ownership.bindOwnedGroundOrder(_self.groundOrder)
  }
  if (_self.containerBirthContent)
    _self.containerBirths = new AuthorityContainerBirths({
      ownership: _self.ownership,
      factory: _self.world.entityManager,
      catalog: _self.containerBirthContent,
      transactions: _self.itemTransactions,
      terrainAt: (mapId, location) => _self.itemBirthTerrains!.terrainAt(mapId, location),
    })
  if (_self.inventoryRecipeContent) {
    _self.itemBirths = new AuthorityItemBirths({
      ownership: _self.ownership,
      factory: _self.world.entityManager,
      catalog: _self.inventoryRecipeContent,
      ...(_self.ammoBirthContent ? { ammoCatalog: _self.ammoBirthContent } : {}),
      transactions: _self.itemTransactions,
      terrainAt: (mapId, location) => _self.itemBirthTerrains!.terrainAt(mapId, location),
    })
  }
  _self.items = new AuthorityItemLifecycle({
    ownership: _self.ownership,
    transactions: _self.itemTransactions,
    maintainRemovedContainer: (id, draft, invocation) => _self.maintainRemovedJunkPile(id, draft, invocation),
    reviewItem: entity =>
      reviewWine?.(entity) === true ||
      _self.gold?.reviewGold(entity) === true ||
      _self.ammunition?.reviewAmmo(entity) === true ||
      _self._p_npcHealingBackend?.reviewKnownKit(entity) === true ||
      _self._p_npcHealingGrid?.reviewedNativeKit(entity) === true ||
      _self.potionInventory?.reviewNativeItem(entity) === true ||
      (entity.sourcePath === starterMarker?.clothingId &&
        _self.merchantInventoryHost?.reviewNativeItem(entity) === true) ||
      // Fixed Key metadata grants insertion, not Destroy2/ground lifecycle.
      daggerSources.get(entity)?.() !== undefined ||
      (!!_self.itemBirths &&
        (_self.itemBirths.reviewItem(entity) ||
          (['Food', 'Generic', 'Written'].includes(entity.base.type) &&
            _self.merchantInventoryHost?.reviewNativeItem(entity) === true))),
    invokeHook: (point, itemId, triggererId, draft, invocation) => {
      const attachmentId = `${itemId}#${point}`,
        binding = draft.attachmentBinding(attachmentId)
      return binding
        ? draft.invoke({
            scriptId: binding.scriptId,
            attachmentId,
            attachmentPoint: point,
            triggererId,
            attacheeId: itemId,
            playerId: invocation.playerId ?? null,
          })
        : true
    },
    stageNpcCheckWield: (id, draft) => {
      if (!_self.originalSocial) throw new Error('NPC inventory maintenance requires a reviewed source social profile')
      _self.originalSocial.stageNpcCheckWield(id, draft)
    },
  })
  const goldRules = parseGoldRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Gold.json', 1024 * 1024),
  )
  if (startup && goldRules) throw new Error('Original startup and owned Gold module declarations cannot overlap')
  if (originalKeyLifecycle && (!_self.merchantInventoryContent || !_self.itemBirths || !_self.originalSocial)) {
    throw new Error(
      'Original Key lifecycle requires the reviewed shared native item, PC inventory/grid and social services',
    )
  }
  const capturedFixedKeys = originalKeyLifecycle
    ? captureOriginalKeyLifecycle(originalKeyLifecycle, {
        keys: originalKeys!,
        ownership: _self.ownership,
        entities: new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
      })
    : undefined
  if (_self.merchantInventoryContent) {
    if (!startup || !starterMarker || !generatorContent || !originalContent || !_self.originalSocial)
      throw new Error('Original merchant runtime requires startup, generator and social source services')
    const profile = reviewOriginalGaylin(originalContent.catalog, _self.merchantInventoryContent.sourceNpcId)
    const sourceStats = (generatorContent.copySource.npc.raw.Critter as { stats: Record<string, unknown> }).stats
    _self.merchantInventoryHost = new OriginalMerchantInventoryHost({
      content: _self.merchantInventoryContent,
      generator: generatorContent,
      startup,
      ...(_self.ammoBirthContent ? { initialSeedSource: true as const } : {}),
      ...(capturedFixedKeys ? { capturedFixedKeys } : {}),
      ownership: _self.ownership,
      gold: () => _self.gold ?? null,
      ammoOwner: () => _self.ammunition,
      sourceMember: (entity, universe) => _self.npcBirths?.sourceMember(entity, universe) ?? null,
      itemSourceMember: (entity, universe) => _self.itemBirths?.sourceMember(entity, universe) ?? null,
      itemSourceHistory: (id, universe) => _self.itemBirths?.sourceHistory(id, universe) ?? null,
      ...(daggerSources.size
        ? { fixedDaggerSource: (entity: import('../AuthorityTypes').ItemEntity) => daggerSources.get(entity)?.() }
        : {}),
      pcCarryCapacity: () => _self.progression.carryCapacity(),
      npcCarryCapacity: entity => {
        const stats = Reflect.get(entity.critter!, 'stats') as Record<string, unknown>
        if (
          !stats ||
          !Object.entries(sourceStats).every(([key, value]) => Reflect.get(stats, key) === value) ||
          (entity.spell && [...entity.spell.flags].length) ||
          ['effectIds', 'effectCauses'].some(key => Reflect.has(entity.critter!, key)) ||
          profile.stats[0] !== 8
        ) {
          throw new Error('Original merchant carrying requires unchanged reviewed stats and source effects 79/330/66')
        }
        // Native carry-weight clamp for verified effective ST 8, including
        // the source racial/gender/effect modifiers (raw converted ST is 10).
        return 4000
      },
      stageNpcCheckWield: (id, draft) => _self.originalSocial!.stageNpcCheckWield(id, draft),
    })
    _self.ownership.bindIdentificationProfile(entity => _self.merchantInventoryHost!.identificationSource(entity))
    _self.ownership.bindOriginalItemGrid(
      entity => _self.merchantInventoryHost!.itemGridSource(entity),
      (snapshot, records) => _self.merchantInventoryHost!.validateOwnership(snapshot, records),
    )
  }
  if (_self.containerBirths && _self.merchantInventoryHost)
    _self.nativeContainerInventory = new AuthorityNativeContainerInventory({
      ownership: _self.ownership,
      containers: _self.containerBirths,
      merchant: _self.merchantInventoryHost,
    })
  if (_self.containerBirths) _self.containers.bindNativeContainers(_self.containerBirths, _self.ownership)
  const healingSource = _self._p_npcHealingSource
  if (healingSource) {
    if (!startup || !_self.originalSocial)
      throw new Error('Original NPC healing Gold requires actual Startup and Social owners')
    _self._p_npcHealingGrid = originalNpcHealingGoldGrid({
      bindings: {
        sources: healingSource.sources,
        manager: healingSource.manager,
        map: healingSource.map,
        actor: healingSource.actor,
        player: _self.player,
        catalog: healingSource.catalog,
        metadata: healingSource.metadata,
        ownership: _self.ownership,
      },
      inventoryArt: healingSource.inventoryArt,
      startup,
      base: originalStartupGoldGrid(
        startup,
        _self.ownership,
        () => _self.progression.carryCapacity(),
        () => _self.gold,
      ),
      social: _self.originalSocial,
      gold: () => _self.gold,
    })
    _self.assertWorldLoading()
  }
  const baseGoldGrid =
    _self._p_npcHealingGrid ??
    (_self.nativeContainerInventory
      ? _self.nativeContainerInventory.originalGrid(_self.merchantInventoryHost!.originalGrid)
      : (_self.merchantInventoryHost?.originalGrid ??
        (startup
          ? originalStartupGoldGrid(
              startup,
              _self.ownership,
              () => _self.progression.carryCapacity(),
              () => _self.gold,
            )
          : undefined)))
  if (_self._p_nativeCombatPolicy && _self._p_sourceAttackTargetInitialMetadata.size) {
    const entries = [..._self._p_sourceAttackTargetInitialMetadata],
      entry = entries[0]
    if (
      entries.length !== 1 ||
      !entry ||
      !_self._p_nativeCombatPolicy ||
      !startup ||
      !baseGoldGrid ||
      !_self.originalSocial ||
      !_self.groundSources
    )
      throw Error('Native target Gold requires the exact captured Source declaration and grid services')
    const [actor, metadata] = entry,
      sources = _self.groundSources,
      manager = _self.world.entityManager as unknown as Manager,
      map = _self.map,
      ownership = _self.ownership,
      social = _self.originalSocial,
      merchant = _self.merchantInventoryHost
    if (!merchant) throw Error('Native target inventory requires its actual ordinary item Source host')
    _self._p_nativeTargetGoldBootstrap = true
    _self._p_nativeTargetGoldGrid = originalNativeNpcGoldGrid({
      bindings: { sources, manager, map, actor, player: _self.player, ownership },
      metadata,
      startup,
      base: baseGoldGrid,
      social,
      gold: () => _self.gold,
      merchant,
      inventoryChanged: (draft: ScriptTransactionDraft) => {
        const effects = _self._p_ammoNativeEffects,
          runtime = _self._p_nativeCombatRuntime
        if (!effects || !runtime || _self.sourceSpellWorld !== runtime.world)
          throw Error('Native NPC inventory completion requires its actual common effects owner')
        Reflect.apply(nativeNpcInventoryChanged, effects, [actor.sourcePath, draft])
      },
      assertNative: (draft?: ScriptTransactionDraft) => {
        // Authenticate the private factory tuple before Source or currency
        // providers. Bootstrap permits validation only, never a game draft.
        const host = Object.getOwnPropertyDescriptor(_self, 'merchantInventoryHost')
        if (
          !host ||
          !Object.hasOwn(host, 'value') ||
          host.value !== merchant ||
          _self.stopped ||
          _self.worldFault ||
          _self._p_sourceAttackTargetInitialMetadata.get(actor) !== metadata ||
          _self.groundSources !== sources ||
          (_self.world.entityManager as unknown) !== manager ||
          _self.map !== map ||
          _self.ownership !== ownership ||
          _self.originalSocial !== social
        )
          throw Error('Native target Gold Source factory changed')
        if (_self._p_nativeTargetGoldBootstrap && draft === undefined) return
        const runtime = _self._p_nativeCombatRuntime
        if (
          !runtime ||
          _self.sourceSpellWorld !== runtime.world ||
          !_self._p_nativeNpcDamage ||
          _self._p_nativeNpcDamageOwners?.actor !== actor ||
          _self._p_nativeNpcDamageOwners.native !== runtime.native ||
          _self._p_nativeNpcDamageOwners.metadata !== metadata
        )
          throw Error('Native target Gold requires its actual World/Input/Native/Resource tuple')
        const actual = _self.readNativeNpcDamageOwners(runtime.world, actor, _self._p_nativeNpcDamage)
        if (
          actual.manager !== manager ||
          actual.map !== map ||
          actual.resources !== _self.resources ||
          actual.scripts !== _self.scripts ||
          actual.social !== social
        )
          throw Error('Native target Gold runtime services changed')
        if (draft) _self.scripts.engine.assertDraft(draft)
      },
      carryCapacity: draft => readAuthorityResourceSourceNpcCarryCapacity(_self.resources, actor, draft),
    })
  }
  const nativeGoldActorIds = _self._p_nativeTargetGoldGrid ? [_self._p_nativeTargetGoldGrid.actorId] : []
  if (startup && starterMarker)
    _self.gold = new AuthorityGold({
      ownership: _self.ownership,
      factory: _self.world.entityManager,
      transactions: _self.itemTransactions,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw },
      existingIds: [
        starterMarker.goldId,
        ...(_self.merchantInventoryContent ? [_self.merchantInventoryContent.initialStockGold.sourceId] : []),
      ],
      insertionProfile: 'original-grid-v1',
      recipientIds: [
        _self.player.sourcePath,
        ...(_self.merchantInventoryContent ? [_self.merchantInventoryContent.stockId] : []),
        ...(healingSource ? [healingSource.actor.sourcePath] : []),
        ...nativeGoldActorIds,
      ],
      cacheOwnerIds: [
        _self.player.sourcePath,
        ...(healingSource ? [healingSource.actor.sourcePath] : []),
        ...nativeGoldActorIds,
      ],
      originalGrid: _self._p_nativeTargetGoldGrid ?? baseGoldGrid!,
      terrainAt: (mapId, location) => {
        if (!_self.itemBirthTerrains) throw new Error('Original Gold birth requires captured SEC tile metadata')
        return _self.itemBirthTerrains.terrainAt(mapId, location)
      },
      ...(_self.merchantInventoryHost
        ? {
            reviewAdditionalRecipient: (
              entity: AuthorityEntity,
              universe?: import('../InventoryOwnership').GoldOwnershipUniverse,
            ) => _self.merchantInventoryHost!.reviewAdditionalRecipient(entity, universe),
          }
        : {}),
      lifecycle: () => _self.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`,
          binding = draft.attachmentBinding(attachmentId)
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: point,
              triggererId,
              attacheeId: itemId,
              extraId,
              playerId: invocation.playerId ?? null,
            })
          : true
      },
    })
  if (goldRules)
    _self.gold = new AuthorityGold({
      ownership: _self.ownership,
      factory: _self.world.entityManager,
      transactions: _self.itemTransactions,
      template: {
        basicPrototypeId: goldRules.basicPrototypeId,
        prototypeId: goldRules.prototypeId,
        raw: goldRules.template,
      },
      existingIds: goldRules.existingIds,
      insertionProfile: goldRules.insertionProfile,
      recipientIds: goldRules.recipientIds,
      lifecycle: () => _self.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`,
          binding = draft.attachmentBinding(attachmentId)
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: point,
              triggererId,
              attacheeId: itemId,
              extraId,
              playerId: invocation.playerId ?? null,
            })
          : true
      },
    })
  if (_self.itemBirths)
    _self.ownership.bindNativeItemProfile(
      (entity, review) =>
        review === undefined
          ? _self.itemBirths!.reviewItem(entity) || _self.merchantInventoryHost!.reviewNativeItem(entity)
          : reviewOriginalInventoryMetadataSupplier(review, () => _self.itemBirths!.reviewItem(entity)) ||
            reviewOriginalNpcInventoryItem(_self.merchantInventoryHost!, entity, _self.ownership, review),
      (entity, universe, review) =>
        review === undefined
          ? _self.merchantInventoryHost!.weight(entity, universe)
          : readOriginalNpcInventoryItemWeight(_self.merchantInventoryHost!, entity, _self.ownership, review),
    )
  else if (_self.potionInventory) {
    _self.ownership.bindNativeItemProfile(
      entity => _self.potionInventory!.reviewNativeItem(entity),
      entity => _self.potionInventory!.weight(entity),
    )
    _self.ownership.bindIdentificationProfile(entity => _self.potionInventory!.source(entity)?.sourceFlags ?? null)
    _self.ownership.bindOriginalItemGrid(
      entity =>
        _self.potionInventory!.inventoryLocation(entity) ??
        _self.ownedInventoryGeometry?.inventoryLocation(entity) ??
        null,
      (snapshot, records, owners) => _self.potionInventory!.validateOwnership(snapshot, records, owners),
    )
  } else if (_self._p_npcHealingGrid) {
    // This actual Source/Generic profile requires no ScriptEngine and must
    // bind before script startup. The later backend reuses these same owners.
    const grid = _self._p_npcHealingGrid
    _self.ownership.bindNativeItemProfile(
      entity => grid.reviewedNativeKit(entity),
      entity => grid.nativeKitWeight(entity),
    )
  }
  // Equipment validates the complete held inventory, including weight and
  // native Gold. Bind those owners before asking it to inspect startup items.
  _self.equipment = new AuthorityEquipment(
    _self.map,
    _self.ownership,
    _self.progression,
    equipmentRules,
    _self._p_sourceDaggerEquipment,
  )
  if (_self.itemBirths && _self.merchantInventoryHost) {
    if (!_self.calendar || !calendarContent || !_self.gold)
      throw new Error('Native source item transfers require their same-world Calendar and Gold services')
    _self.itemDecay = new AuthorityOriginalItemDecay({
      ownership: _self.ownership,
      lifecycle: _self.items,
      merchant: _self.merchantInventoryHost,
      gold: _self.gold,
      initialProcessCount: 1,
      editor: false,
      clockIdentity: calendarContent.identity,
      dateTime: draft => _self.calendar!.dateTimeAt(draft.gameClockMs()),
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
    })
    const sourceTransferOptions: AuthorityWholeItemTransferOptions = {
      ownership: _self.ownership,
      lifecycle: _self.items,
      insertionHost: (id, recipient, draft) =>
        _self.nativeContainerInventory?.nativeItemInsertionHost(id, recipient, draft) ??
        _self.merchantInventoryHost!.nativeItemInsertionHost(id, recipient, draft),
      checkNpcInsertion: (id, recipient, draft) => {
        if (recipient === _self._p_nativeTargetGoldGrid?.actorId)
          return _self._p_nativeTargetGoldGrid.checkOrdinaryInsertion(id, draft)
        if (!_self._p_npcEquipment) throw new Error('NPC insertion requires its actual declared Source equipment owner')
        const effect = _self._p_npcPickupCallback(draft, id, recipient, 'get4')
        const result = effect
          ? _self._p_observeNpcPickup(effect, () =>
              checkAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment!, id, recipient, draft),
            )
          : checkAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment, id, recipient, draft)
        if (effect) {
          effect.record.code = result.code
          effect.record.location = result.code === 0 ? result.inventoryLocation : null
          effect.record.stage = result.code === 0 ? 'checked' : 'refused'
        }
        return result
      },
      reviewNpcInsertion: (phase, id, recipient, location, draft) => {
        if (recipient === _self._p_nativeTargetGoldGrid?.actorId) {
          _self._p_nativeTargetGoldGrid.reviewOrdinaryInsertion(phase, id, location, draft)
          return
        }
        if (!_self._p_npcEquipment)
          throw new Error('NPC insertion completion requires its actual Source equipment owner')
        const effect = _self._p_npcPickupCallback(draft, id, recipient, phase === 'before' ? 'checked' : 'before-link')
        if (effect) {
          npcPlanningCheck(effect.record.location === location, 'pickup native insertion location changed')
          _self._p_observeNpcPickup(effect, () =>
            reviewAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment!, phase, id, recipient, location, draft),
          )
          effect.record.stage = phase === 'before' ? 'before-link' : 'linked'
        } else reviewAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment, phase, id, recipient, location, draft)
      },
      completeNpcInsertion: (id, recipient, location, draft) => {
        if (recipient === _self._p_nativeTargetGoldGrid?.actorId) {
          _self._p_nativeTargetGoldGrid.completeOrdinaryInsertion(id, location, draft)
          return
        }
        if (!_self._p_npcEquipment)
          throw new Error('NPC insertion notification requires its actual Source equipment owner')
        const effect = _self._p_npcPickupCallback(draft, id, recipient, 'wield')
        if (effect) {
          npcPlanningCheck(effect.record.location === location, 'pickup completion location changed')
          _self._p_observeNpcPickup(effect, () =>
            completeAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment!, id, recipient, location, draft),
          )
          effect.record.stage = 'completed'
        } else completeAuthorityOriginalNpcEquipmentInsertion(_self._p_npcEquipment, id, recipient, location, draft)
      },
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const effect = _self._p_npcPickupCallback(draft, itemId, triggererId, point === 4 ? 'entered' : 'completed')
        if (effect)
          npcPlanningCheck(
            (point === 4 || point === 21) && extraId === null,
            'pickup reached an unsupported native hook dispatch',
          )
        const attachmentId = `${itemId}#${point}`,
          binding = effect
            ? _self._p_observeNpcPickup(effect, () => draft.attachmentBinding(attachmentId))
            : draft.attachmentBinding(attachmentId)
        // Re-check each REACHED live hook. A preflight-only no-hooks test
        // would miss bindings introduced during an earlier native callback.
        if (effect) {
          npcPlanningCheck(binding === null || binding === undefined, 'pickup reached a bound original script hook')
          effect.record.stage = point === 4 ? 'get4' : 'insert21'
          return true
        }
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: point,
              triggererId,
              attacheeId: itemId,
              extraId,
              playerId: invocation.playerId ?? null,
            })
          : true
      },
      stageNpcCheckWield: (id, draft) => {
        const current = _self._p_npcPickupExecuting,
          effect = current ? _self._p_npcPickupCallback(draft, current.record.itemId, id, 'linked') : null
        if (effect) {
          _self._p_observeNpcPickup(effect, () => _self.originalSocial!.stageNpcCheckWield(id, draft))
          effect.record.stage = 'wield'
        } else {
          _self.originalSocial!.stageNpcCheckWield(id, draft)
          if (id === _self._p_nativeTargetGoldGrid?.actorId) _self._p_nativeTargetGoldGrid.markOrdinaryCheckWield(draft)
        }
      },
      cancelDecay: (id, draft) => {
        const current = _self._p_npcPickupExecuting,
          effect = current ? _self._p_npcPickupCallback(draft, id, current.record.actorId, 'insert21') : null
        if (effect) {
          _self._p_observeNpcPickup(effect, () => _self.itemDecay!.cancel(id, draft))
          effect.record.stage = 'done'
        } else _self.itemDecay!.cancel(id, draft)
      },
      scheduleDecay: (id, delay, draft) => {
        _self.itemDecay!.schedule(id, delay, draft)
      },
      ...(capturedFixedKeys
        ? {
            finalizeKeyInsertion: (id: string, recipient: string, draft: ScriptTransactionDraft) =>
              _self.merchantInventoryHost!.assertKeyInsertionFinalizerNoop(id, recipient, draft),
          }
        : {}),
    }
    _self.nativeItemTransfers = new AuthorityWholeItemTransfer(sourceTransferOptions)
    _self._p_npcPickupTransfer = Object.freeze({
      owner: _self.nativeItemTransfers,
      options: sourceTransferOptions,
      callbacks: Object.freeze(
        Object.entries(sourceTransferOptions).map(([key, value]) => Object.freeze([key, value] as const)),
      ),
    })
    _self.namedItemTransfers = new AuthorityNamedItemTransfers(
      _self.ownership,
      _self.nativeItemTransfers,
      _self.itemTransactions,
    )
    _self.stockGeneration = new AuthorityOriginalStockGeneration({
      content: _self.merchantInventoryContent!,
      catalog: _self.inventoryRecipeContent!,
      host: _self.merchantInventoryHost,
      ownership: _self.ownership,
      gold: _self.gold!,
      itemBirths: _self.itemBirths,
      lifecycle: _self.items,
      nativeTransfers: _self.nativeItemTransfers,
      terrainAt: (mapId, location) => _self.itemBirthTerrains!.terrainAt(mapId, location),
    })
  }
  if (_self.itemBirths) {
    const templates = _self.ammoBirthContent
      ? [..._self.inventoryRecipeContent!.templates, ..._self.ammoBirthContent.templates]
      : _self.inventoryRecipeContent!.templates
    for (const template of templates) {
      const declaration = nativeItemTemplateDeclaration(template.sourceRaw)
      _self.nativeItemDefinitions.push(declaration)
      _self.nativeItemTemplateHashes.set(template.prototypeId, declaration.templateHash)
    }
  }
  if (_self.merchantInventoryHost)
    for (const source of _self.merchantInventoryContent!.fixedItems) {
      if (
        source.type !== 'Gold' &&
        !_self.merchantInventoryHost.reviewNativeItem(_self.ownership.items.get(source.sourceId)!.entity)
      )
        continue
      const declaration = nativeItemTemplateDeclaration(source.raw)
      _self.nativeItemDefinitions.push(declaration)
      _self.nativeFixedTemplateHashes.set(source.sourceId, declaration.templateHash)
    }
  for (const [entity, review] of daggerSources) {
    if (entity.item.parent !== null) continue
    review()
    const declaration = nativeItemTemplateDeclaration(nativeItemEntityTemplateDocument(entity as unknown as Entity))
    if (!_self.nativeItemDefinitions.some(value => value.templateHash === declaration.templateHash))
      _self.nativeItemDefinitions.push(declaration)
    _self.nativeFixedTemplateHashes.set(entity.sourcePath, declaration.templateHash)
  }
  if (_self.potionInventory)
    for (const source of _self.potionContent!.items) {
      _self.potionInventory.assertCurrent(source.id)
      const declaration = nativeItemTemplateDeclaration(source.template.sourceRaw)
      if (!_self.nativeItemDefinitions.some(value => value.templateHash === declaration.templateHash))
        _self.nativeItemDefinitions.push(declaration)
      _self.nativeFixedTemplateHashes.set(source.id, declaration.templateHash)
    }
  if (startup && _self.gold) {
    const declaration = nativeItemTemplateDeclaration(startup.templates.gold.raw)
    _self.nativeItemDefinitions.push(declaration)
    _self.nativeGoldTemplateHash = declaration.templateHash
    if (starterMarker) _self.nativeFixedTemplateHashes.set(starterMarker.goldId, declaration.templateHash)
  }
  _self.nativeItemDiagnosticAudience = null
  if (_self.containerBirthContent) {
    const declaration = nativeContainerTemplateDeclaration(_self.containerBirthContent.template.sourceRaw)
    _self.nativeContainerDefinitions.push(declaration)
    _self.nativeContainerTemplateHash = declaration.templateHash
  }
  if (_self.bloodBirthContent) {
    const declaration = nativeBloodTemplateDeclaration(
      _self.bloodBirthContent.template.sourceRaw,
      readOriginalBloodArtFrame(
        _self.bloodBirthContent,
        (_self.bloodBirthContent.template.sourceRaw.Visual as { classes: { current: { rawId: number } } }).classes
          .current.rawId,
      ).framesPerRotation,
    )
    _self.nativeBloodDefinitions.push(declaration)
    _self.nativeBloodTemplateHash = declaration.templateHash
  }
  return { healingSource }
}

export type LoadWorldPhase2 = Awaited<ReturnType<typeof loadWorldPhase2>>
