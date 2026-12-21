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
import type { LoadWorldPhase2 } from './load-world-2'

export async function loadWorldPhase3(_self: AuthorityServer, _p1: LoadWorldPhase1, _p2: LoadWorldPhase2) {
  const { dataPath, capture, npcHealingModule, events, originalContent, startup, magicTechRules, itemDecayClock } = _p1
  const scriptBindings = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/ScriptBindings.json',
    4 * 1024 * 1024,
  )
  const scriptModule = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/ScriptModule.json', 16384)
  const actorMetadataDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalActorMetadata.json',
    65536,
  )
  let actorMetadataNpcIds: readonly string[] | undefined
  if (actorMetadataDocument !== null) {
    if (
      !originalContent ||
      !exactKeys(actorMetadataDocument, ['format', 'version', 'npcIds']) ||
      actorMetadataDocument.format !== 'openarcanum-original-actor-metadata' ||
      actorMetadataDocument.version !== 1 ||
      !Array.isArray(actorMetadataDocument.npcIds) ||
      actorMetadataDocument.npcIds.length > 4096 ||
      actorMetadataDocument.npcIds.some(id => typeof id !== 'string' || id.length === 0 || id.length > 1024) ||
      new Set(actorMetadataDocument.npcIds).size !== actorMetadataDocument.npcIds.length
    )
      throw new Error('Original actor metadata requires a reviewed source catalog and explicit unique NPC roster')
    actorMetadataNpcIds = Object.freeze([...actorMetadataDocument.npcIds]) as readonly string[]
  }
  if (_self.options.npcAgenda) {
    if (!_self.originalActorMetadata && (actorMetadataNpcIds?.length ?? 0) === 0)
      throw new Error('Source NPC agendas require original actor metadata')
    _self._p_npcAgendaBootstrap = Object.freeze(Object.create(null)) as object
    Reflect.apply(npcAgendaBootstrapSet, npcAgendaBootstraps, [_self._p_npcAgendaBootstrap, new npcAgendaWeakRef(_self)])
  }
  const standaloneResourceDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalSourceResources.json',
    16384,
  )
  const meetingSocial = _self.originalSocial
  const dialogueSessionBox: { current: OriginalConversations | null } = { current: null }
  const scrollDistanceBox: { current: Readonly<{
    world: HeadlessWorld
    actor: ActorEntity
    scripts: AuthorityScripts
    engine: ScriptEngine
    resources: AuthorityResources
    progression: CharacterProgression
  }> | null } = { current: null }
  _self.scripts = await AuthorityScripts.load({
    map: _self.map,
    player: _self.player,
    dataPath,
    scrollDistance: {
      read: draft => {
        const scope = scrollDistanceBox.current,
          map = _self.map,
          mapEpoch = _self.mapEpoch,
          scriptEpoch = _self.scriptEpoch
        const review = () => {
          if (
            !scope ||
            scrollDistanceBox.current !== scope ||
            _self.stopped ||
            _self.worldFault ||
            _self.world !== scope.world ||
            _self.player !== scope.actor ||
            _self.scripts !== scope.scripts ||
            _self.scripts.engine !== scope.engine ||
            _self.resources !== scope.resources ||
            _self.progression !== scope.progression ||
            _self.map !== map ||
            scope.actor.map !== map ||
            _self.mapEpoch !== mapEpoch ||
            _self.scriptEpoch !== scriptEpoch
          )
            throw Error('Original scroll distance requires its current controlled World/Script/Resource tuple')
        }
        review()
        if (!scope) throw Error('Original scroll-distance control is not initialized')
        ScriptEngine.prototype.assertDraft.call(scope.engine, draft)
        // Explicit modern authority control policy: this running world owns
        // its one canonical PC and enables the native control-distance rule.
        // Invocation player/triggerer and client viewport are not suppliers.
        const result = readOriginalScrollDistance({
          guard: body => draft.guard(body),
          enabled: () => {
            review()
            return 1
          },
          controlledObject: () => {
            review()
            return scope.actor
          },
          perception: actor => {
            review()
            if (actor !== scope.actor) throw Error('Original scroll-distance actor changed')
            const value = readAuthorityResourceSourcePcPerception(scope.resources, actor, draft)
            review()
            return value
          },
        })
        review()
        ScriptEngine.prototype.assertDraft.call(scope.engine, draft)
        draft.enlist({ preflightApply: review, apply: review, rollback() {} })
        return result
      },
    },
    ...(_self._p_npcAgendaBootstrap ? { npcAgendaBootstrap: _self._p_npcAgendaBootstrap } : {}),
    objectRotation: {
      set: (id: string, direction: number, draft: ScriptTransactionDraft) => {
        if (!_self.sourceSpellWorld || _self.stopped || _self.worldFault)
          throw Error('Object rotation requires the live Source world')
        setAuthoritySourceNpcScriptRotation(_self.sourceSpellWorld, id, direction, draft)
      },
    },
    manifestPath: _self.options.scriptManifestPath,
    bindings: scriptBindings,
    descriptor: scriptModule,
    initialFlags: _self.options.initialScriptFlags,
    ...(_self.options.nativeCombat
      ? {
          portalFrames: {
            togglePortal: (id: string, draft: ScriptTransactionDraft) => {
              const world = _self.sourceSpellWorld,
                scripts = _self.scripts
              if (_self.stopped || _self.worldFault || !world || !scripts)
                throw new Error('Script Portal frames require the live Source world')
              const module =
                require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
              module.toggleAuthorityOriginalScriptPortalFrames(world, scripts, id, draft)
              if (_self.sourceSpellWorld !== world || _self.scripts !== scripts || _self.stopped || _self.worldFault)
                throw new Error('Script Portal world changed during toggle')
            },
          },
        }
      : {}),
    ...(_self._p_floatingSpeechConfig
      ? {
          floatingSpeech: {
            floatLine: (request: ScriptFloatingSpeechRequest) => _self.prepareOriginalFloatingSpeech(request),
          },
        }
      : {}),
    ...(_self.options.npcRun?.profile === 'selected-source-lukan-scripted-run-v1' ||
    _self.options.npcRun?.profile === 'source-critter-scripted-movement-v1'
      ? {
          queuedMovement: {
            runTo: (id: string | null, first: number, second: number, draft: ScriptTransactionDraft) => {
              const host = _self._p_npcScriptMovement
              if (!host) throw new Error('Original queued RunTo Source host is not initialized')
              runAuthorityOriginalNpcScriptMovement(host, id, first, second, draft)
            },
          },
        }
      : {}),
    ...(meetingSocial
      ? {
          metBefore: (leftId: string | null, rightId: string | null, draft: ScriptTransactionDraft) => {
            if (_self.stopped || _self.worldFault || _self.originalSocial !== meetingSocial)
              throw new Error('Original meeting memory requires its live Social owner')
            const result = nativeMeetingRead.call(meetingSocial, leftId, rightId, draft)
            if (_self.stopped || _self.worldFault || _self.originalSocial !== meetingSocial)
              throw new Error('Original meeting Social owner changed during read')
            return result
          },
        }
      : {}),
    ...(meetingSocial && originalContent
      ? {
          dialogueState: {
            npcInterlocutor: (id: string, draft: ScriptTransactionDraft) => {
              const review = () => {
                if (_self.stopped || _self.worldFault || _self.originalSocial !== meetingSocial)
                  throw new Error('Original NPC dialogue state requires its live Social owner')
              }
              review()
              const result = nativeInterlocutorRead.call(meetingSocial, id, draft)
              review()
              draft.enlist({ preflightApply: review, apply() {}, rollback() {} })
              return result
            },
            applicationState: (_id: string, draft: ScriptTransactionDraft) => {
              const owner = dialogueSessionBox.current
              const review = () => {
                if (
                  _self.stopped ||
                  _self.worldFault ||
                  !owner ||
                  _self.originalConversations !== owner ||
                  _self.originalSocial !== meetingSocial
                )
                  throw new Error('Original application dialogue state requires its live session owner')
              }
              review()
              if (!owner) throw new Error('Original application dialogue session is unavailable')
              const result = nativeApplicationDialogueRead.call(owner, draft)
              review()
              draft.enlist({ preflightApply: review, apply() {}, rollback() {} })
              return result
            },
          },
        }
      : {}),
    // Vicinity selection reads the genuine Source registry/ground order. It
    // does not require a reputation/standpoint mutation roster. The provider
    // is bound after ground-order startup and refuses unsupported worlds.
    select: (selector, invocation, draft) => {
      if (!_self.originalNearbyActors) throw new Error('Original nearby actor queries are not initialized')
      return AuthorityOriginalNearbyActors.prototype.select.call(
        _self.originalNearbyActors,
        selector,
        invocation,
        draft,
      )
    },
    ...(actorMetadataNpcIds
      ? {
          actorMetadata: {
            hasReputation: (id: string, reputationId: number, draft: ScriptTransactionDraft) => {
              if (!_self.originalActorMetadata) throw new Error('Original actor metadata is not initialized')
              return AuthorityOriginalActorMetadata.prototype.hasReputation.call(
                _self.originalActorMetadata,
                id,
                reputationId,
                draft,
              )
            },
            setStandpoint: (
              id: string,
              kind: 'day' | 'night',
              first: number,
              second: number,
              draft: ScriptTransactionDraft,
            ) => {
              if (!_self.originalActorMetadata) throw new Error('Original actor metadata is not initialized')
              AuthorityOriginalActorMetadata.prototype.setStandpoint.call(
                _self.originalActorMetadata,
                id,
                kind,
                first,
                second,
                draft,
              )
            },
          },
        }
      : {}),
    ...(_self.merchantInventoryHost || _self.potionContent || standaloneResourceDocument != null || npcHealingModule
      ? { randomProfile: 'original-lcg15-v1' as const }
      : {}),
    ...(_self.merchantInventoryHost
      ? {
          critterConditions: {
            isDead: (id: string, draft: ScriptTransactionDraft) => {
              if (!_self.stockRefresh) throw new Error('Original critter conditions require reviewed source services')
              return _self.stockRefresh.readTalkConditions(id, draft).dead
            },
            hasSurrendered: (id: string, draft: ScriptTransactionDraft) => {
              if (!_self.stockRefresh) throw new Error('Original critter conditions require reviewed source services')
              return _self.stockRefresh.readTalkConditions(id, draft).surrendered
            },
          },
        }
      : {}),
    items: _self.items,
    resources: {
      read: (id, draft) => {
        if (!_self.combat) throw new Error('Authoritative resources are not initialized')
        return _self.combat.readResources(id, draft)
      },
      healHp: (id, amount, draft) => {
        const npc = id === null ? undefined : _self._p_sourceNpcScriptDamage.get(id)
        if (npc) {
          sourceAttackFactoryApply(sourceNpcHealHp, npc, [id, amount, draft])
          return
        }
        if (_self._p_nativeNpcDamage && id === _self._p_nativeNpcDamageOwners?.actor.sourcePath) {
          healAuthorityNativeNpcHp(_self._p_nativeNpcDamage, id, amount, draft)
          return
        }
        const source = id === null ? undefined : _self._p_sourceNpcResources.get(id)
        if (source) {
          healAuthoritySourceNpcResourceHp(source, id, amount, draft)
          return
        }
        if (!_self.combat) throw new Error('Authoritative resources are not initialized')
        _self.combat.healHp(id, amount, draft)
      },
      healFatigue: (id, amount, draft) => {
        if (!_self.combat) throw new Error('Authoritative resources are not initialized')
        _self.combat.healFatigue(id, amount, draft)
      },
      damage: (id, amount, type, draft, invocation) => {
        const npc = id === null ? undefined : _self._p_sourceNpcScriptDamage.get(id)
        if (npc) {
          sourceAttackFactoryApply(sourceNpcDamage, npc, [id, amount, type, draft, invocation])
          return
        }
        const body = id === null ? undefined : _self._p_sourceNpcResources.get(id)
        if (id !== null && body) {
          if (_self._p_sourceNpcBodyDamageIds.has(id)) {
            damageAuthoritySourceNpcBody(body, id, amount, type, draft)
            return
          }
          throw Object.assign(Error('Source NPC damage requires its actual damage and reaction owners'), {
            code: 'UNSUPPORTED_SOURCE_NPC_DAMAGE',
            actorId: id,
          })
        }
        if (!_self._p_sourcePcScriptDamage)
          throw new Error('Original Source PC damage requires its initialized source coordinator')
        _self._p_sourcePcScriptDamage.damage(id, amount, type, draft, invocation)
      },
    },
    ...(_self.soundSchemes
      ? {
          soundSchemes: {
            select: (music: number, ambient: number, draft: ScriptTransactionDraft) => {
              const id = _self.soundSchemes!.select(music, ambient, draft)
              if (
                !_self.calendar &&
                _self.soundSchemes!.catalog.schemes.some(
                  s => [music, ambient].includes(s.id) && s.tracks.some(t => t.timeStart !== 0 || t.timeEnd !== 23),
                )
              )
                throw new Error('Timed sound schemes require the original campaign calendar')
              return id
            },
          },
        }
      : {}),
    ...(_self.expertiseContent
      ? {
          critterEffects: {
            add: (id: string | null, effect: number, cause: number, draft: ScriptTransactionDraft) => {
              if (!_self._p_expertiseEffects) throw new Error('Expertise owner unavailable')
              _self._p_expertiseEffects.add(id, effect, cause, draft)
            },
            remove: (id: string | null, effect: number, draft: ScriptTransactionDraft) => {
              if (!_self._p_expertiseEffects) throw new Error('Expertise owner unavailable')
              _self._p_expertiseEffects.remove(id, effect, draft)
            },
            expertise: (id: string | null, discipline: number, draft: ScriptTransactionDraft) => {
              if (!_self._p_expertiseEffects) throw new Error('Expertise owner unavailable')
              return _self._p_expertiseEffects.expertise(id, discipline, draft)
            },
          },
        }
      : {}),
    ...(magicTechRules || _self.originalCampaign || _self.expertiseContent
      ? {
          stats: {
            read: (id: string | null, statId: number, draft: ScriptTransactionDraft) => {
              if ((statId === 0 || statId === 4) && _self._p_expertiseEffects)
                return _self._p_expertiseEffects.stat(id, statId, draft)
              if (statId === 19 && _self.originalCampaign && _self.originalSocial && id === _self.player.id)
                return _self.originalSocial.readReviewedAlignment(draft)
              if (statId === 20 && _self.originalCampaign && _self.originalSocial && id === _self.player.id)
                return _self.originalSocial.readReviewedFatePoints(draft)
              if (!_self.magicTech) throw new Error('Authoritative magick/technology is not initialized')
              return _self.magicTech.readStat(id, statId, draft)
            },
          },
        }
      : {}),
    ...(magicTechRules
      ? {
          itemPower: {
            effectiveness: (itemId: string | null, targetId: string | null, draft: ScriptTransactionDraft) => {
              if (!_self.magicTech) throw new Error('Authoritative magick/technology is not initialized')
              return _self.magicTech.effectiveness(itemId, targetId, draft)
            },
          },
        }
      : {}),
    ...(_self.eyeCandyContent
      ? {
          eyeCandy: {
            play: (id: string | null, definitionId: number, draft: ScriptTransactionDraft) => {
              if (!_self.scriptEyeCandy) throw new Error('Authoritative script EyeCandy is not initialized')
              _self.scriptEyeCandy.play(id, definitionId, draft)
            },
          },
        }
      : {}),
    ...(_self.containerBirths
      ? {
          containers: {
            create: (
              basicPrototypeId: number,
              mapId: string,
              location: readonly [number, number],
              draft: ScriptTransactionDraft,
            ) => {
              _self.inventoryRecipePrototypes!.assertCurrent()
              return _self.containerBirths!.create(basicPrototypeId, mapId, [...location], draft)
            },
          },
        }
      : {}),
    ...(_self.itemBirths
      ? {
          newspapers: {
            create: (
              articleId: number,
              mapId: string,
              location: readonly [number, number],
              draft: ScriptTransactionDraft,
            ) => {
              _self.inventoryRecipePrototypes!.assertCurrent()
              return _self.itemBirths!.createNewspaper(articleId, mapId, [...location], draft)
            },
          },
        }
      : {}),
    written: {
      prepare: (kind, row, id, draft) => _self.prepareWrittenPresentation(kind, row, id, draft),
      setStart: (id, row, draft) => {
        if (!_self._p_writtenStarts) throw new Error('Original Written field owner unavailable')
        _self._p_writtenStarts.set(id, row, draft)
      },
      readStart: (id, draft) => {
        if (!_self._p_writtenStarts) throw new Error('Original Written field owner unavailable')
        return _self._p_writtenStarts.read(id, draft)
      },
    },
    ...(_self.namedItemTransfers ? { itemTransfers: _self.namedItemTransfers } : {}),
    ...(_self.gold ? { currency: _self.gold } : {}),
    ammunition: {
      amount: (id, type, draft) => {
        if (!_self.ammunition)
          throw Object.assign(new Error('Authoritative ammunition is unavailable'), { code: 'UNSUPPORTED_OPERATION' })
        return _self.ammunition.amount(id, type, draft)
      },
      consume: (weaponId, actorId, count, discardAll, draft, invocation) => {
        if (!_self.ammunition)
          throw Object.assign(new Error('Authoritative ammunition is unavailable'), { code: 'UNSUPPORTED_OPERATION' })
        return _self.ammunition.consume(weaponId, actorId, count, discardAll, draft, invocation)
      },
      transfer: (fromId, toId, amount, type, draft, invocation) => {
        if (!_self.ammunition)
          throw Object.assign(new Error('Authoritative ammunition is unavailable'), { code: 'UNSUPPORTED_OPERATION' })
        return _self.ammunition.transfer(fromId, toId, amount, type, draft, invocation)
      },
    },
    itemAttachmentSlot: (object, point, draft) =>
      _self.itemBirths?.attachmentSlot(object, point, draft, _self._p_itemSlotRestoreUniverse ?? undefined) ?? null,
    itemObject: (id, draft) => {
      const activeContainer = _self.containerBirths?.isActive(id, draft)
      if (activeContainer === false) return null
      if (activeContainer === true) {
        const owner = _self.ownership.inventoryOwnerRecord(id, draft)
        if (!owner || owner.entity.base.type !== 'Container')
          throw new Error('Active script Container has no authoritative owner')
        const entity = owner.entity
        return {
          id,
          type: 'Container',
          prototype: entity.base.prototype,
          mapId: authorityMapId(entity.map)!,
          location: position(entity),
        }
      }
      if (_self.itemBirths?.isActive(id, draft) === false) return null
      const view = _self.ownership.itemView(id, draft)
      return view
        ? {
            id,
            type: view.entity.base.type,
            prototype: view.entity.base.prototype,
            ...(view.map.id ? { mapId: view.map.id } : {}),
            location: view.location,
          }
        : null
    },
    ...(_self.originalCampaign ? { campaign: _self.campaignService() } : {}),
    ...(originalContent
      ? {
          party: {
            leaderId: (id: string) =>
              _self.originalConversations
                ? _self.originalConversations.leaderId(id)
                : _self.originalSocial!.leaderId(id),
            isJilted: (id: string) =>
              _self.originalConversations
                ? _self.originalConversations.isJilted(id)
                : _self.originalSocial!.isJilted(id),
          },
          prepareDialogues: (requests, draft) => {
            if (!_self.originalConversations || !draft) throw new Error('Original dialogue service is unavailable')
            return _self.originalConversations.prepareDialogues(requests, draft)
          },
        }
      : {}),
    prepareTeleports: (writes, objects, draft) => {
      if (!_self.travel) throw new Error('Teleport requires a declared travel world')
      const prepared = _self.travel.prepareTeleports(writes, objects, draft)
      if (draft) _self.referenceMoves.add(draft)
      return prepared
    },
    stageObjectOff: (write, draft) => {
      if (!_self.objectLights) return
      // Pickup captures the light fields at this exact point. A final Off
      // value cannot replace the order of transitions around that capture.
      _self.objectLightFlags.set(draft, [
        ...(_self.objectLightFlags.get(draft) ?? []),
        {
          targetId: write.targetId,
          off: write.off,
          afterItems: _self.ownership.itemSpatialPlan(draft).operations.length,
          afterBodies: _self._p_npcDestruction?.operationCount(draft) ?? 0,
        },
      ])
    },
    dispatchHostEvent: (event, draft) => {
      if (event.kind === 'original-spell') {
        if ((event.mode !== 1 && event.mode !== 2) || !_self.originalSpellCasting)
          throw Error('Original spell expiry requires its actual component runtime owner')
        dispatchAuthorityOriginalTimedInterrupt(_self.originalSpellCasting, event, draft)
        return
      }
      if (event.kind === 'original-newspaper') {
        if (!_self.originalNewspapers)
          throw new Error('Original newspaper publication requires its world-owned source service')
        _self.originalNewspapers.dispatch(event, draft)
        return
      }
      if (event.kind === 'original-object-lock') {
        if (!_self.sourceObjectLocks)
          throw new Error('Original Lock21 requires its initialized world lock and current-ART owners')
        _self.sourceObjectLocks.dispatch(event, draft)
        return
      }
      if (event.kind === 'original-fatigue') {
        if (_self._p_nativeRunningFatigue && event.holderId === _self._p_nativeRunningFatigueOwners?.actor.sourcePath) {
          sourceAttackFactoryApply(nativeRunningFatigueRecover, _self._p_nativeRunningFatigue, [event, draft])
          return
        }
        if (_self._p_nativeNpcDamage && event.holderId === _self._p_nativeNpcDamageOwners?.actor.sourcePath) {
          sourceAttackFactoryApply(nativeNpcFatigueRecover, _self._p_nativeNpcDamage, [event, draft])
          return
        }
        const npc = _self._p_sourceNpcScriptDamage.get(event.holderId)
        if (npc) {
          sourceAttackFactoryApply(sourceNpcFatigueRecover, npc, [event, draft])
          return
        }
        const source = _self._p_sourceNpcResources.get(event.holderId)
        if (source) {
          sourceAttackFactoryApply(sourceNpcResourceFatigueRecover, source, [event, draft])
          return
        }
        if (!_self._p_sourcePcScriptDamage)
          throw new Error('Original Fatigue requires its initialized Source PC coordinator')
        sourceAttackFactoryApply(sourcePcFatigueRecover, _self._p_sourcePcScriptDamage, [event, draft])
        return
      }
      if (event.kind === 'original-resting') {
        _self.scripts.engine.assertDraft(draft)
        if (_self._p_nativeRunningFatigue && event.holderId === _self._p_nativeRunningFatigueOwners?.actor.sourcePath) {
          sourceAttackFactoryApply(nativeRunningRestingRecover, _self._p_nativeRunningFatigue, [event, draft])
          return
        }
        if (_self._p_nativeNpcDamage && event.holderId === _self._p_nativeNpcDamageOwners?.actor.sourcePath) {
          sourceAttackFactoryApply(nativeNpcRestingRecover, _self._p_nativeNpcDamage, [event, draft])
          return
        }
        const npc = _self._p_sourceNpcScriptDamage.get(event.holderId)
        if (npc) {
          sourceAttackFactoryApply(sourceNpcRestingRecover, npc, [event, draft])
          return
        }
        const source = _self._p_sourceNpcResources.get(event.holderId)
        if (source) {
          sourceAttackFactoryApply(sourceNpcResourceRestingRecover, source, [event, draft])
          return
        }
        if (
          !_self.calendar ||
          event.holderId !== _self.player.id ||
          _self.player.id !== '0' ||
          _self.player.base.type !== 'Pc' ||
          readAuthorityResourceActor(_self.resources, _self.player).profile !== 'original-pc64'
        )
          throw new Error('Original Resting requires the actual Source PC64')
        // Native 0045EA00 consumes a PC event without regeneration, RNG or
        // another enqueue. NPC regeneration remains outside this slice.
        return
      }
      if (event.kind === 'original-corpse-decay') {
        if (_self._p_pcCorpse && event.holderId === _self.player.id) {
          _self._p_pcCorpse.dispatch(event, draft)
          return
        }
        if (_self._p_npcCorpse && event.holderId === _self._p_nativeNpcDamageOwners?.actor.sourcePath) {
          _self._p_npcCorpse.dispatch(event, draft)
          return
        }
        if (!_self.sourceSpellWorld) throw Error('Type24 requires its actual Source lifecycle owner')
        dispatchAuthorityOriginalBloodDecay(_self.sourceSpellWorld, event, draft)
        return
      }
      if (event.kind === 'original-combat-focus') {
        if (!_self.sourceSpellWorld) throw Error('Type26 requires its actual NPC death lifecycle owner')
        dispatchAuthorityOriginalNpcCombatFocus(_self.sourceSpellWorld, event, draft)
        return
      }
      if (event.kind === 'original-item-decay') {
        if (!_self.itemDecay) throw new Error('Original item decay requires its initialized source service')
        _self.itemDecay.dispatch(event, draft)
        return
      }
      if (!_self.stockRefresh) throw new Error('Original stock refresh requires its reviewed source services')
      _self.stockRefresh.dispatch(event, draft, {
        scriptId: 'engine:original-stock-refresh',
        attacheeId: event.holderId,
        triggererId: _self.player.id,
        playerId: _self.player.id,
      })
    },
    discardHostEvent: (event, draft) => {
      if (event.kind === 'original-combat-focus') {
        if (!_self.sourceSpellWorld) throw Error('Discarded type26 requires its actual NPC corpse owner')
        discardAuthorityOriginalNpcCombatFocus(_self.sourceSpellWorld, event, draft)
        return
      }
      if (event.kind === 'original-corpse-decay') {
        if (!_self.sourceSpellWorld) throw Error('Discarded type24 requires its actual Source lifecycle owner')
        discardAuthorityOriginalBloodDecay(_self.sourceSpellWorld, event, draft)
      }
    },
    finalizeDraft: draft => {
      if (!_self._p_fatigueQueueRestorePending) {
        if (_self.originalSpellRuns) validateAuthorityOriginalSpellTimerQueue(_self.originalSpellRuns, draft)
        else if (readScriptFinalizingSpellEvents(_self.scripts.engine, draft).length)
          throw Error('Original spell timer requires its actual run lifetime owner')
      }
      if (_self._p_bloodQueueRestore) {
        const scope = _self._p_bloodQueueRestore
        const world = _self._p_nativeCombatRuntime?.world ?? _self._p_pcCombatFactory?.world
        if (!_self._p_fatigueQueueRestorePending || !world || world !== _self.sourceSpellWorld)
          throw new Error('Blood queue restore requires its actual attachment-registration scope')
        assertScriptFinalizingDraft(_self.scripts.engine, draft)
        if (Boolean(scope.body) !== (scope.image.bloodBodies !== null))
          throw new Error('Blood queue restore body presence differs')
        if (scope.body) {
          if (!_self.bloodBirths || !scope.registration || !scope.image.bloodBodies)
            throw new Error('Blood queue restore requires its actual factory and registration')
          const actual = readAuthorityBloodRestoreImage(
            _self.bloodBirths,
            scope.body.lineage,
            _self.world.entityManager as unknown as Manager,
            scope.registration.entityRegistry,
          )
          if (JSON.stringify(actual) !== JSON.stringify(readOriginalBloodBodiesCheckpoint(scope.image.bloodBodies)))
            throw new Error('Blood queue restore body image differs')
        }
        _self._p_validateNativeBloodEvents(
          scope.image,
          readScriptFinalizingCorpseDecayEvents(_self.scripts.engine, draft),
          scope.pcCorpse !== null,
        )
        _self._p_validateNativeNpcDeathEvents(
          scope.image,
          readScriptFinalizingCorpseDecayEvents(_self.scripts.engine, draft),
          readScriptFinalizingCombatFocusEvents(_self.scripts.engine, draft),
          scope.npcCorpse !== null,
        )
        if (_self._p_bloodQueueRestore !== scope) throw new Error('Blood queue restore scope changed')
      } else if (_self.sourceSpellWorld)
        validateAuthorityOriginalBloodDecayQueue(
          _self.sourceSpellWorld,
          draft,
          _self._p_fatigueQueueRestorePending && _self._p_isStandalonePcDead(),
        )
      else if (readScriptFinalizingCorpseDecayEvents(_self.scripts.engine, draft).length)
        throw Error('Type24 requires its actual Source lifecycle owner')
      // Every type26 must join the actual NPC death owner and its exact request.
      if (_self._p_bloodQueueRestore) {
        /* Saved queue joins its prepared Resource/Source owners in the same restore. */
      } else if (_self.sourceSpellWorld) validateAuthorityOriginalNpcDeathQueues(_self.sourceSpellWorld, draft)
      else if (readScriptFinalizingCombatFocusEvents(_self.scripts.engine, draft).length)
        throw Error('Type26 requires its actual NPC death lifecycle owner')
      if (!_self.sourceObjectLocks && readScriptFinalizingObjectLockEvents(_self.scripts.engine, draft).length)
        throw new Error('Lock21 requires its initialized world lock and current-ART owners')
      const fatigueEvents = readScriptFinalizingFatigueEvents(_self.scripts.engine, draft)
      // A whole-checkpoint restore pairs this Script candidate with its
      // prepared SAVED Resource candidate below. Comparing its timers with
      // current live injuries would reject a valid cold load or rewind.
      // Only the private synchronous outer restore window defers this check.
      if (!_self._p_fatigueQueueRestorePending) {
        _self._p_validateFatigueEvents(fatigueEvents, actor =>
          readAuthorityResourceFinalizingActor(_self.resources, actor, draft),
        )
        _self._p_validateRestingEvents(readScriptFinalizingRestingEvents(_self.scripts.engine, draft), actor =>
          readAuthorityResourceFinalizingActor(_self.resources, actor, draft),
        )
      }
      if (!_self._p_inPcWalkDraft && !_self._p_inEmptyClockTick) _self.inventoryRecipePrototypes?.assertCurrent()
      _self.itemTransactions?.finalizeDraft(draft)
      _self.ownership.finalizeDraft(draft)
      _self.originalSocial?.finalizeDraft(draft)
      _self.originalCampaign?.finalizeDraft(draft)
      _self.originalNewspapers?.validateFinalizingQueue(draft)
      _self.progression.finalizeDraft(draft)
      _self.combat?.finalizeDraft(draft)
      _self.magicTech?.finalizeDraft(draft)
      _self.finalizePartyDraft(draft)
      _self.ownedSpellLights?.finalizeDraft(draft)
      _self.originalActorMetadata?.finalizeDraft(draft)
    },
    prepareFinalizedWorld: (draft, context) => {
      // Checkpoint restoration owns one outer candidate spanning every birth
      // host; an inner script restore must not install a partial roster.
      const moved = _self.referenceMoves.delete(draft)
      const moves = _self.spatialMoves.get(draft) ?? []
      _self.spatialMoves.delete(draft)
      const lightFlags = _self.objectLightFlags.get(draft) ?? []
      _self.objectLightFlags.delete(draft)
      if (!_self.liveReferences || context.restoring) return
      const pcWork =
        _self.options.pcMotion && _self.sourceSpellWorld
          ? (pcWorldFinalizer.call(_self.sourceSpellWorld, draft) as ReturnType<
              AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']
            >)
          : undefined
      let npcWork: PreparedNpcMovementWorld | undefined
      let actorWork: PreparedAuthorityOriginalActorAnimation | undefined
      const finish = (
        common?: PreparedAuthoritySpatialMoves,
        actorIncluded = false,
        healingRegistration?: ReturnType<Manager['prepareStagedEntities']>,
        projectileActor?: PreparedAuthorityOriginalActorAnimation,
      ): PreparedAuthoritySpatialMoves | undefined => {
        let core: PreparedAuthoritySpatialMoves | undefined,
          healingWork: PreparedAuthoritySpatialMoves | undefined,
          healingBody: PreparedAuthoritySpatialMoves | undefined
        try {
          // Physical/registration preparation may still read the genuine
          // candidate clock. Seal the common plan only after it has finished.
          core = _self.sourceSpellWorld
            ? prepareAuthorityOriginalAnimationFinalizedWorld(_self.sourceSpellWorld, draft, projectileActor)
            : undefined
          healingWork = _self._p_npcHealingQueue?.prepareFinalizedWorld(draft)
          healingBody = _self._p_prepareNpcHealingBody(draft, healingRegistration)
          if ((core && healingWork) || (healingBody && !healingWork))
            throw new Error('Standalone healing lost its exclusive common/body finalization')
          if (!core && !healingWork && !healingBody && (!actorWork || actorIncluded)) return common
          // H installs after the genuine common Reference world and undoes
          // before it. Its full preflight still runs on the before-world.
          // Other Core ordering is unchanged; its word helper contains Actor.
          // An inner composer discards its children immediately after undo.
          // Source's common tail must instead wait for this HOST receipt's
          // discard, after Engine has rewound earlier physical participants.
          let tail = common,
            published = false
          const releaseTail = () => {
              if (tail) {
                tail.discard()
                tail = undefined
              }
            },
            currentTail = () => {
              if (!tail) throw new Error('Finalized Source tail expired')
              return tail
            },
            deferred = common
              ? Object.freeze({
                  rollbackBarrier: true,
                  preflightApply: () => currentTail().preflightApply(),
                  apply: () => currentTail().apply(),
                  preflightRollback: () => currentTail().preflightRollback(),
                  rollback: () => currentTail().rollback(),
                  publish: () => {
                    try {
                      currentTail().publish()
                    } finally {
                      published = true
                    }
                  },
                  discard: () => {
                    if (published) releaseTail()
                  },
                })
              : undefined,
            joined = prepareAuthorityWorldCommit(
              [
                ...(healingWork && deferred ? [deferred] : []),
                ...(core ? [core] : []),
                ...(healingWork ? [healingWork] : []),
                ...(healingBody ? [healingBody] : []),
                ...(!actorIncluded && actorWork ? [actorWork] : []),
                ...(!healingWork && deferred ? [deferred] : []),
              ],
              failure => {
                _self.worldFault = failure
              },
            )
          return _self.guardPcWalkPublication(
            Object.freeze({
              rollbackBarrier: true,
              preflightApply: () => joined.preflightApply(),
              apply: () => joined.apply(),
              preflightRollback: () => joined.preflightRollback(),
              rollback: () => joined.rollback(),
              publish: () => joined.publish(),
              discard: () => {
                joined.discard()
                releaseTail()
              },
            }),
          )
        } catch (error) {
          const failures: unknown[] = [error]
          for (const work of [common, healingBody, healingWork, core])
            try {
              work?.discard()
            } catch (cleanup) {
              failures.push(cleanup)
            }
          if (failures.length > 1)
            throw new AggregateError(failures, 'Shared animation world preparation cleanup failed')
          throw error
        }
      }
      try {
        const destructionFrame = _self._p_npcDestruction?.frame(draft)
        actorWork =
          _self.actorAnimationAssets.length && _self.sourceSpellWorld
            ? actorAnimationFinalizer.call(_self.sourceSpellWorld, draft)
            : undefined
        npcWork =
          _self.options.npcMotion && _self.sourceSpellWorld
            ? npcWorldFinalizer.call(_self.sourceSpellWorld, draft)
            : undefined
        const value = _self.itemTransactions?.finalCandidate(draft)
        const pcCorpseFrame = _self._p_pcCorpse?.frame(draft),
          npcCorpseFrame = _self._p_npcCorpse?.frame(draft),
          corpseFrame = pcCorpseFrame ?? npcCorpseFrame
        if (pcCorpseFrame && npcCorpseFrame)
          throw Error('Concurrent corpse retirement requires its complete combined Source frame')
        const spellOperations = _self.originalSpellRuns?.hasDraftOperations(draft) ?? false,
          spellCaptures = _self.originalSpellRuns?.captures(draft)
        const overlayLightOperations = _self.objectLights?.hasOverlayLightOperations(draft) ?? false
        const overlayWordOperations = _self.eyeCandyPool?.hasCurrentWordOperations(draft) ?? false
        // Off/Destroyed and ordinary pose reads remain live properties. A
        // clock-only tick cannot change allocation/activation or map membership.
        const plan = _self.ownership.itemSpatialPlan(draft)
        const projectileRegistration =
          _self.sourceSpellWorld && _self.itemTransactions
            ? prepareAuthorityOriginalProjectileRegistration(
                _self.sourceSpellWorld,
                draft,
                _self.itemTransactions,
                value ?? null,
              )
            : undefined
        const projectilePlan = _self.projectileBirths
          ? readAuthorityProjectileWorldPlan(
              _self.projectileBirths,
              draft,
              projectileRegistration ? { world: _self.sourceSpellWorld!, grant: projectileRegistration } : undefined,
            )
          : undefined
        if (projectileRegistration) {
          if (
            !projectilePlan ||
            !value ||
            pcWork ||
            npcWork ||
            actorWork ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures ||
            overlayWordOperations ||
            hasAuthorityOriginalAttackPresentation(_self.sourceSpellWorld!, draft)
          )
            throw new Error('Native projectile registration requires its actual no-extra-presentation firing frame')
          return _self.prepareNativeProjectileWorldCommit(draft, value, projectileRegistration, projectilePlan)
        }
        const bloodPlan = _self.bloodBirths ? readAuthorityBloodWorldPlan(_self.bloodBirths, draft) : undefined,
          constructorPlan = projectilePlan ?? bloodPlan
        if (
          constructorPlan &&
          (pcWork ||
            npcWork ||
            actorWork ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures ||
            overlayLightOperations ||
            overlayWordOperations)
        )
          throw new Error('Object construction requires its separate quiescent world registration draft')
        const worldPlan = constructorPlan ?? plan
        if (destructionFrame) {
          if (
            pcCorpseFrame ||
            npcCorpseFrame ||
            pcWork ||
            npcWork ||
            moved ||
            moves.length ||
            spellOperations ||
            spellCaptures ||
            plan.unavailable.length ||
            (_self.sourceSpellWorld && hasAuthorityOriginalAttackPresentation(_self.sourceSpellWorld, draft))
          )
            throw Error('Direct NPC destruction requires its complete native/item/body world frame')
          const candidate = value ? readAuthorityItemFinalCandidate(value, _self.itemTransactions!) : undefined,
            universe = _self.captureReferenceUniverse(
              value ? { itemCandidate: { transactions: _self.itemTransactions!, value } } : {},
            ),
            registry =
              candidate?.entityRegistry ??
              (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
          let references: PreparedRuntimeReferences | undefined
          try {
            references = _self.liveReferences.prepareUniverse(registry, universe, candidate?.registration)
            const operations: AuthorityItemSpatialOperation[] = [],
              body = destructionFrame.operations,
              indices = destructionFrame.operationIndices
            let at = 0
            for (let i = 0; i <= plan.operations.length; i++) {
              while (at < body.length && indices[at] === i) {
                operations.push(body[at]!)
                at++
              }
              if (i < plan.operations.length) operations.push(plan.operations[i]!)
            }
            if (at !== body.length) throw Error('NPC destroy tape lost its actual inventory position')
            const lightFlagsAt = lightFlags.map(write => {
              const actor =
                write.targetId === _self.player.id
                  ? _self.player
                  : [...registry.values()].find(entity => entity.sourcePath === write.targetId)
              if (
                !actor ||
                !Number.isSafeInteger(write.afterBodies ?? 0) ||
                (write.afterBodies ?? 0) < 0 ||
                (write.afterBodies ?? 0) > body.length
              )
                throw Error('NPC Off tape lost its actual object/body position')
              return {
                index: write.afterItems + (write.afterBodies ?? 0),
                operation: {
                  kind: 'flags' as const,
                  actor: actor as unknown as AuthorityEntity,
                  flags: 1,
                  set: write.off,
                },
              }
            })
            if (actorWork) {
              const tape = actorAnimationPoseOperations.call(_self.sourceSpellWorld!, draft, actorWork)
              if (tape.moves.length || tape.lights.length)
                throw Error('NPC destruction reached another Actor pose cleanup owner')
            }
            return finish(
              _self.prepareReferenceWorldCommit(references, registry, {
                registration: candidate?.registration,
                npcDestruction: _self._p_npcDestruction!,
                sourceBeforeReferences: actorWork ? [actorWork] : [],
                sourceBeforeDerived: [destructionFrame.physical],
                operations: Object.freeze(operations),
                lightFlagsAt,
                ...(value
                  ? {
                      itemCandidate: { transactions: _self.itemTransactions!, value, draft },
                      ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions!, {
                        draft,
                        engine: _self.scripts.engine,
                        ownership: _self.ownership,
                      }),
                    }
                  : {}),
                seedContext: value ? { draft } : {},
                spellDraft: draft,
                links: _self.spatialJournal!.prepare(Object.freeze(operations), {
                  allocations: references.allocations,
                  registry,
                }),
              }),
              true,
              candidate?.registration,
            )
          } catch (error) {
            references?.discard()
            universe.dispose()
            throw error
          }
        }
        if (actorWork?.wordOperations) {
          if (
            (pcWork && !pcWork.stationaryTurn && !pcWork.stationaryCleanup) ||
            npcWork ||
            value ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures
          )
            throw new Error('Actor rotation requires its separate native current-word frame')
          // An impact may interrupt the defender's turn in the projectile's
          // own pose frame. World joins the real actor receipt before the
          // single shared light/overlay candidate.
          if (_self.sourceSpellWorld && hasAuthorityOriginalAttackPresentation(_self.sourceSpellWorld, draft)) {
            if (pcWork) throw Error('Combined actor/PC turns cannot share an attack presentation')
            return finish(undefined, true, undefined, actorWork)
          }
          return finish(
            _self.prepareActorAnimationWorldCommit(
              draft,
              actorWork,
              overlayLightOperations,
              overlayWordOperations,
              pcWork,
            ),
            true,
          )
        }
        if (corpseFrame) {
          if (value) {
            if (pcCorpseFrame)
              _self.scripts.joinPcCorpseSlots(
                _self._p_pcCorpse!,
                _self.sourceSpellWorld!,
                draft,
                _self.itemTransactions!,
                value,
              )
            else
              _self.scripts.joinNpcCorpseSlots(
                _self._p_npcCorpse!,
                _self.sourceSpellWorld!,
                draft,
                _self.itemTransactions!,
                value,
              )
          }
          if (
            pcWork ||
            npcWork ||
            actorWork?.wordOperations ||
            moved ||
            moves.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures ||
            plan.unavailable.length ||
            (_self.sourceSpellWorld && hasAuthorityOriginalAttackPresentation(_self.sourceSpellWorld, draft))
          )
            throw Error('Corpse cleanup requires its complete combined Source frame')
          const candidate = value ? readAuthorityItemFinalCandidate(value, _self.itemTransactions!) : undefined,
            universe = _self.captureReferenceUniverse(
              value ? { itemCandidate: { transactions: _self.itemTransactions!, value } } : {},
            ),
            registry =
              candidate?.entityRegistry ??
              (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
          let references: PreparedRuntimeReferences | undefined
          try {
            references = _self.liveReferences.prepareUniverse(registry, universe, candidate?.registration)
            const operations = Object.freeze([...plan.operations, ...corpseFrame.operations])
            return finish(
              _self.prepareReferenceWorldCommit(references, registry, {
                registration: candidate?.registration,
                sourceBeforeDerived: corpseFrame.physical ? [corpseFrame.physical] : [],
                ...(pcCorpseFrame ? { pcCorpse: _self._p_pcCorpse! } : { npcCorpse: _self._p_npcCorpse! }),
                operations,
                ...(value
                  ? {
                      itemCandidate: { transactions: _self.itemTransactions!, value, draft },
                      ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions!, {
                        draft,
                        engine: _self.scripts.engine,
                        ownership: _self.ownership,
                      }),
                    }
                  : {}),
                seedContext: value ? { draft } : {},
                spellDraft: draft,
                links: _self.spatialJournal!.prepare(operations, { allocations: references.allocations, registry }),
              }),
              false,
              candidate?.registration,
            )
          } catch (error) {
            references?.discard()
            universe.dispose()
            throw error
          }
        }
        if (_self.sourceSpellWorld && hasAuthorityOriginalAttackPresentation(_self.sourceSpellWorld, draft)) {
          if (
            pcWork ||
            npcWork ||
            actorWork?.wordOperations ||
            value ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures
          )
            throw new Error(
              'Native Attack word frame requires its exact unchanged-reference Source presentation composition',
            )
          // An already-facing defender leaves a genuine Actor receipt with
          // no word invalidations. Join that control work normally; actual
          // word changes still use the exact combined tape branch above.
          return finish()
        }
        const pickupRequest = _self._p_prepareNpcPickupRequestRows(draft, npcWork, value, plan)
        if (pickupRequest) {
          if (pcWork || moved || moves.length || lightFlags.length || spellOperations || spellCaptures)
            throw new Error('Original NPC pickup request requires its exact maintenance/common frame')
          return finish(_self.prepareNpcPickupRequestWorldCommit(draft, pickupRequest, value!, plan))
        }
        const equipmentFlags =
          npcWork &&
          value &&
          _self._p_npcEquipment &&
          isAuthorityOriginalNpcEquipmentDraft(_self._p_npcEquipment, draft) &&
          npcWork.rows.every(
            row =>
              ((row.equipmentFlagsOnly && !row.route) ||
                (row.controlRequestOnly &&
                  _self._p_npcAgenda &&
                  isAuthorityOriginalNpcAgendaDraft(_self._p_npcAgenda, draft))) &&
              row.queue &&
              !row.motion,
          ) &&
          !pcWork &&
          !moved &&
          !moves.length &&
          !lightFlags.length &&
          !spellOperations &&
          !spellCaptures &&
          !overlayLightOperations &&
          !overlayWordOperations
            ? npcWork.rows.flatMap(row => [row.queue!, ...(row.route ? [row.route] : [])])
            : undefined
        const inventoryFlags =
            npcWork &&
            npcWork.rows.every(row => row.inventoryFlagsOnly && row.queue && !row.route && !row.motion) &&
            !pcWork &&
            !moved &&
            !moves.length &&
            !lightFlags.length &&
            !spellOperations &&
            !spellCaptures &&
            !overlayLightOperations &&
            !overlayWordOperations
              ? npcWork.rows.map(row => row.queue!)
              : undefined,
          nativeFlags = equipmentFlags ?? inventoryFlags
        const pickupEffect = _self._p_prepareNpcPickupEffectRows(draft, npcWork, value, plan)
        if (
          pickupEffect &&
          (pcWork ||
            moved ||
            moves.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures ||
            overlayLightOperations ||
            overlayWordOperations)
        )
          throw new Error('Original NPC pickup effect requires its exact no-hooks inventory/common Queue frame')
        if (npcWork && !nativeFlags && !pickupEffect) {
          if (
            pcWork ||
            value ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures
          )
            throw new Error('Source NPC motion requires its separate plain physical/word draft')
          for (const move of npcWork.rows.flatMap(row => row.motion?.movementOperations ?? []))
            if (
              !same([...move.from.location] as Position, [...move.to.location] as Position) &&
              _self.ai?.isReserved([...move.to.location] as Position)
            )
              throw new Error('Source NPC crossing conflicts with a current AI reservation')
          return finish(
            _self.prepareNpcMotionWorldCommit(draft, npcWork, overlayLightOperations, overlayWordOperations),
          )
        }
        if (
          pcWork &&
          (!pcWork.motion ||
            value ||
            moved ||
            moves.length ||
            plan.operations.length ||
            plan.unavailable.length ||
            lightFlags.length ||
            spellOperations ||
            spellCaptures)
        )
          throw new Error('Source PC motion requires its separate plain physical/word draft')
        const nativeMoves = pcWork?.motion?.movementOperations ?? [],
          nativeLights = pcWork?.motion?.lightOperations ?? []
        for (const move of nativeMoves)
          if (
            !same([...move.from.location] as Position, [...move.to.location] as Position) &&
            _self.ai?.isReserved([...move.to.location] as Position)
          )
            throw new Error('Source PC crossing conflicts with a current AI reservation')
        // Each source PC frame keeps its genuine published reference
        // generation. Its one light candidate consumes native pose operations
        // followed by this draft's exact private render/overlay prefix.
        if (pcWork?.currentAid && overlayLightOperations)
          return finish(_self.preparePcMotionWorldCommit(draft, pcWork))
        const physicalUnchanged =
          !nativeFlags &&
          !pcWork &&
          !value &&
          !moved &&
          !moves.length &&
          !plan.operations.length &&
          !plan.unavailable.length &&
          !lightFlags.length &&
          !spellOperations &&
          !spellCaptures
        if (
          physicalUnchanged &&
          overlayLightOperations &&
          _self.objectLights &&
          _self.liveReferences &&
          pcItemColorOnly.call(_self.objectLights, draft)
        ) {
          const color = pcWalkLightFrame.call(_self.objectLights, {
            references: _self.liveReferences,
            registry: _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
            draft,
            operations: [],
          })
          try {
            const words = _self.eyeCandyPool?.prepareFinalizedWorld(draft)
            return finish(
              _self.guardPcWalkPublication(
                prepareAuthorityWorldCommit([color, ...(words ? [words] : [])], failure => {
                  _self.worldFault = failure
                }),
              ),
            )
          } catch (error) {
            color.discard()
            throw error
          }
        }
        const membershipUnchanged = physicalUnchanged && !overlayLightOperations
        if (membershipUnchanged) {
          if (!overlayWordOperations) return finish()
          // A clock-only word candidate has no physical/reference/light work.
          // Every native word setter stages an overlay-light render invalidation,
          // including an empty clear; those retain the full common prefix below.
          const words = _self.eyeCandyPool!.prepareFinalizedWorld(draft)
          return finish(
            words
              ? _self.guardPcWalkPublication(
                  prepareAuthorityWorldCommit([words], failure => {
                    _self.worldFault = failure
                  }),
                )
              : undefined,
          )
        }
        const candidate = value ? readAuthorityItemFinalCandidate(value, _self.itemTransactions!) : undefined
        const universe = _self.captureReferenceUniverse(
          value ? { itemCandidate: { transactions: _self.itemTransactions!, value } } : {},
        )
        try {
          const registry =
              candidate?.entityRegistry ??
              (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>),
            references = _self.liveReferences.prepareUniverse(
              registry,
              universe,
              candidate?.registration,
              spellCaptures,
            )
          try {
            const lightFlagsAt = lightFlags.map(write => {
              const actor =
                write.targetId === _self.player.id
                  ? _self.player
                  : [...registry.values()].find(entity => entity.sourcePath === write.targetId)
              if (!actor) throw new Error('Object light Off target has no final authority allocation')
              return {
                index: write.afterItems,
                operation: {
                  kind: 'flags' as const,
                  actor: actor as unknown as AuthorityEntity,
                  flags: 1,
                  set: write.off,
                },
              }
            })
            return finish(
              _self.prepareReferenceWorldCommit(references, registry, {
                registration: candidate?.registration,
                ...(nativeFlags ? { npcEquipmentFlags: nativeFlags } : {}),
                ...(pickupEffect ? { npcPickupEffect: pickupEffect } : {}),
                ...(value && _self.sourceSpellWorld
                  ? {
                      itemCandidate: { transactions: _self.itemTransactions!, value, draft },
                      ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions!, {
                        draft,
                        engine: _self.scripts!.engine,
                        ownership: _self.ownership,
                      }),
                    }
                  : {}),
                ...(pcWork
                  ? {
                      pcMotion: pcWork,
                      lightOperations: nativeLights,
                      placements: new Map(nativeMoves.map(move => [move.actor, move.to])),
                    }
                  : {}),
                seedContext: value ? { draft } : {},
                operations: [
                  ...worldPlan.operations,
                  ...moves.map(movement => ({ kind: 'move' as const, movement })),
                ],
                lightFlagsAt: [...lightFlagsAt, ...(constructorPlan?.lightFlagsAt ?? [])],
                unavailable: worldPlan.unavailable,
                ...(_self.originalSpellRuns || overlayLightOperations || overlayWordOperations
                  ? { spellDraft: draft }
                  : {}),
                ...(_self.spatialJournal
                  ? {
                      links: _self.spatialJournal.prepareItems(
                        worldPlan,
                        { allocations: references.allocations, registry },
                        [...moves, ...nativeMoves],
                      ),
                    }
                  : {}),
              }),
              false,
              candidate?.registration,
            )
          } catch (error) {
            references.discard()
            throw error
          }
        } catch (error) {
          universe.dispose()
          throw error
        }
      } catch (error) {
        const failures: unknown[] = [error]
        for (const work of [
          actorWork,
          ...(npcWork ? [...npcWork.rows].reverse().flatMap(row => [row.motion, row.route, row.queue]) : []),
          pcWork?.currentAid,
          pcWork?.motion,
        ])
          try {
            work?.discard()
          } catch (cleanup) {
            failures.push(cleanup)
          }
        if (failures.length > 1) throw new AggregateError(failures, 'Source motion world preparation cleanup failed')
        throw error
      }
    },
    effects: effect => {
      if (effect.type === 'sound-scheme') {
        if (effect.targetId !== _self.player.id || effect.catalogId !== _self.soundSchemes?.identity)
          throw Error('Sound request lost its world/player owner')
        _self.lastSoundScheme = { epoch: _self.scriptEpoch, mapId: effect.mapId, effect }
      }
      _self.scriptEffects.push(effect)
    },
  })
  _self.soundSchemes?.bind(_self.scripts.engine)
  // Authenticate active drafts before startup scripts can contribute items.
  // Finalized drafts are revoked, so the item coordinator retains this exact
  // engine association instead of trying to authorize them again afterward.
  _self.itemTransactions!.bindScriptEngine(_self.scripts.engine)
  if (_self.projectileBirthContent) {
    if (!_self.itemBirthTerrains) throw Error('Original projectile births require their byte-backed terrain catalog')
    _self.projectileBirths = new AuthorityProjectileBirths({
      manager: _self.world.entityManager as unknown as Manager,
      engine: _self.scripts.engine,
      transactions: _self.itemTransactions!,
      ownership: _self.ownership,
      map: _self.map,
      player: _self.player,
      maps: _self.maps,
      catalog: _self.projectileBirthContent,
      terrains: _self.itemBirthTerrains,
      ...(_self.projectileArtContent ? { artCatalog: _self.projectileArtContent } : {}),
    })
  }
  if (_self.bloodBirthContent) {
    if (!_self.itemBirthTerrains) throw Error('Original blood births require their byte-backed terrain catalog')
    _self.bloodBirths = new AuthorityBloodBirths({
      manager: _self.world.entityManager as unknown as Manager,
      engine: _self.scripts.engine,
      transactions: _self.itemTransactions!,
      ownership: _self.ownership,
      map: _self.map,
      player: _self.player,
      maps: _self.maps,
      catalog: _self.bloodBirthContent,
      terrains: _self.itemBirthTerrains,
    })
  }
  if (_self.potionContent) {
    const source = _self.potionContent.script
    _self.scripts.assertOriginalScriptSource(source.id, source.source.sourceEntry, source.source.sha256)
    for (const item of _self.potionContent.items) {
      const binding = _self.scripts.engine.peekBinding(`${item.id}#1`)
      if (
        !binding ||
        binding.scriptId !== source.id ||
        binding.flags !== item.template.use.flags ||
        binding.counters.some((value, index) => value !== item.template.use.counters[index])
      )
        throw new Error('Potion Use binding differs from the captured prototype attachment')
    }
  }
  if (_self.merchantInventoryHost)
    _self._p_writtenStarts = new AuthorityOriginalWrittenStarts(_self.scripts, _self.ownership, _self.merchantInventoryHost)
  if (_self.potionInventory) {
    _self.itemDecay = new AuthorityOriginalItemDecay({
      ownership: _self.ownership,
      lifecycle: _self.items,
      profile: _self.potionInventory,
      initialProcessCount: 1,
      editor: false,
      clockIdentity: itemDecayClock!.identity,
      dateTime: draft => itemDecayClock!.dateTime(draft.gameClockMs()),
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
    })
    _self.nativeItemTransfers = new AuthorityWholeItemTransfer({
      ownership: _self.ownership,
      lifecycle: _self.items,
      insertionHost: (id, recipient, draft) => _self.potionInventory!.nativeItemInsertionHost(id, recipient, draft),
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
      stageNpcCheckWield: () => {
        throw new Error('This potion world has no reviewed NPC inventory maintenance')
      },
      cancelDecay: (id, draft) => {
        _self.itemDecay!.cancel(id, draft)
      },
      scheduleDecay: (id, delay, draft) => {
        _self.itemDecay!.schedule(id, delay, draft)
      },
    })
    // These are explicit modern initial placements of retail templates.
    // Their two-day game-time expiry starts at this world's creation; no
    // original save's pending native events are inferred or imported.
    const initialize = _self.scripts.engine.prepareDraft(draft => {
      for (const source of _self.potionContent!.items)
        _self.itemDecay!.schedule(source.id, ORIGINAL_ITEM_TRANSFER_DECAY_MS, draft)
    })
    initialize.commit()
    initialize.flushEffects()
  }
  const groundScriptContent = _self.groundSources ? captureOriginalTileScriptContent(_self.groundSources) : null
  return { actorMetadataNpcIds, standaloneResourceDocument, dialogueSessionBox, scrollDistanceBox, groundScriptContent }
}

export type LoadWorldPhase3 = Awaited<ReturnType<typeof loadWorldPhase3>>
