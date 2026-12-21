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
import type { LoadWorldPhase3 } from './load-world-3'

export async function loadWorldPhase4(_self: AuthorityServer, _p1: LoadWorldPhase1, _p2: LoadWorldPhase2, _p3: LoadWorldPhase3) {
  const { dataPath, capture, sourceWorld, originalContent, followerDefinitions, originalKeys, startup, generatorContent, positionTerrainContent, objectLightContent, townmapContent, townmapNoteIcons, magicTechRules } = _p1
  const { healingSource } = _p2
  const { actorMetadataNpcIds, standaloneResourceDocument, dialogueSessionBox, scrollDistanceBox, groundScriptContent } = _p3
  const sectorSounds = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalSectorSounds.json', 16384)
  if (sectorSounds !== null) {
    if (
      !exactKeys(sectorSounds, ['format', 'version']) ||
      sectorSounds.format !== 'openarcanum-original-sector-sounds' ||
      sectorSounds.version !== 1 ||
      !groundScriptContent ||
      !_self.soundSchemes ||
      !_self.calendar ||
      groundScriptContent.maps.length !== _self.maps.size ||
      !groundScriptContent.maps.every(row => _self.maps.has(row.mapId))
    ) {
      throw new Error('Sector sound defaults require declared same-world sector sources, sound catalog and calendar')
    }
    const declaredSchemes = new Set(_self.soundSchemes.catalog.schemes.map(scheme => scheme.id))
    for (const map of groundScriptContent.maps)
      for (const sector of map.sectors) {
        const sounds = sector.metadata?.sounds
        if (
          !sounds ||
          sounds.flags !== 0 ||
          !declaredSchemes.has(sounds.musicScheme) ||
          !declaredSchemes.has(sounds.ambientScheme)
        ) {
          throw new Error(`Unsupported sector sound defaults at ${sector.sourceEntry}`)
        }
      }
    _self.sectorSoundContent = groundScriptContent
  }
  _self.tileScripts = groundScriptContent
    ? new AuthorityTileScripts({
        content: groundScriptContent,
        sources: _self.groundSources!,
        references: _self.groundReferences!,
        maps: _self.maps,
        manager: _self.world.entityManager as unknown as Manager,
        scripts: _self.scripts,
        player: _self.player,
      })
    : null
  _self.sectorScripts = groundScriptContent
    ? new AuthoritySectorScripts({
        content: groundScriptContent,
        sources: _self.groundSources!,
        references: _self.groundReferences!,
        maps: _self.maps,
        manager: _self.world.entityManager as unknown as Manager,
        scripts: _self.scripts,
        player: _self.player,
      })
    : null
  _self.originalSocial?.bindScriptEngine(_self.scripts.engine)
  if (actorMetadataNpcIds)
    _self.originalActorMetadata = new AuthorityOriginalActorMetadata({
      scripts: _self.scripts,
      map: _self.map,
      player: _self.player,
      catalog: originalContent!.catalog,
      npcIds: actorMetadataNpcIds,
    })
  _self.followerNewSector = _self.originalSocial
    ? new AuthorityFollowerNewSector({
        party: _self.originalSocial.party,
        maps: _self.maps,
        manager: _self.world.entityManager as unknown as Manager,
        scripts: _self.scripts,
        player: _self.player,
      })
    : null
  _self.positionTerrain = positionTerrainContent
    ? new AuthorityPositionTerrain({
        content: positionTerrainContent,
        maps: _self.maps,
        manager: _self.world.entityManager as unknown as Manager,
        player: _self.player,
        ...(_self.groundSources ? { sources: _self.groundSources } : {}),
      })
    : null
  _self.critterTerrainState = new AuthorityCritterTerrainState({
    maps: _self.maps,
    manager: _self.world.entityManager as unknown as Manager,
    player: _self.player,
  })
  _self.townmaps = townmapContent
    ? new AuthorityTownmaps({
        content: townmapContent,
        maps: _self.maps,
        manager: _self.world.entityManager as unknown as Manager,
        player: _self.player,
        ...(townmapNoteIcons ? { noteIcons: townmapNoteIcons } : {}),
      })
    : null
  // Modern host startup completes one initial PC position refresh. Checkpoint
  // restoration uses saved discovery bits and never repeats this hook.
  _self.townmaps?.prepareRefresh(_self.player, position(_self.player)).apply()
  let originalNpcAi: AuthorityOriginalNpcAi | null = null
  if (generatorContent) {
    const members = generatorContent.sourceIds.map(
      id => authorityEntities(_self.map).find(entity => entity.sourcePath === id)!,
    )
    const map = _self.maps.get(generatorContent.mapId)!
    const [x, y] = generatorContent.definition.location
    if (!originalContent || !_self.originalSocial || !_self.calendar)
      throw new Error('Native generator AI requires its reviewed social world and calendar')
    originalNpcAi = new AuthorityOriginalNpcAi({
      content: generatorContent,
      map,
      player: _self.player,
      scripts: _self.scripts,
      calendar: _self.calendar,
      ownership: _self.ownership,
      sourceCatalog: originalContent.catalog,
      lifecycle: entity => ({
        dead: entity.combatLife === 'dead' || !_self.combat.alive(entity.sourcePath),
        unconscious: entity.combatLife === 'unconscious',
        dialogue: _self.activeConversation?.targetId === entity.sourcePath,
        busy: _self.combat.isBusy(entity.sourcePath),
        turnBased: false,
      }), // This server implements real-time combat only.
      hasNavigation: entity => {
        if (entity === _self.player) return !!_self.movement
        const mapId = entity.map.id
        if (typeof mapId !== 'string') throw new Error('Native AI navigation requires the actual map identity')
        const ai = _self.ais.get(mapId)
        if (!ai) return false
        const activity = readAuthorityAiActivity(captureAuthorityAiActivity(ai, entity), ai)
        return activity.managed && (!!activity.movement || activity.pendingDoor || activity.originalFollowActive)
      },
      // This bounded peaceful profile requires no party relationship in
      // either direction, including a newly assigned leader on a target.
      hasFollowers: entity => {
        const id = entity === _self.player ? entity.id : entity.sourcePath
        return _self.originalSocial!.party.snapshot().members.some(
          row => row.leaderId === id || (row.id === id && row.leaderId !== null),
        )
      },
      critterFlags2: entity =>
        _self.originalSocial!.readFlags(entity === _self.player ? entity.id : entity.sourcePath).critterFlags2,
      readNpcFlags: (graph, draft) => _self.originalSocial!.readFlags(graph.npc.sourcePath, draft).npcFlags,
      stageNpcFlags: (graph, before, after, draft) =>
        _self.originalSocial!.stageNativeAiFlags(graph.npc.sourcePath, before, after, draft),
      pcReaction: graph => _self.originalSocial!.generatedNpcReaction(graph.npc.sourcePath),
      ...(_self.merchantInventoryHost
        ? {
            copiedInventory: (
              graph: import('../OriginalNpcCopyEcs').StagedOriginalNpcCopy,
              draft?: ScriptTransactionDraft,
            ) => _self.merchantInventoryHost!.assertCopiedInventory(graph, draft),
          }
        : {}),
    })
    _self.npcBirths = new AuthorityNpcBirths({
      content: generatorContent,
      map,
      manager: _self.world.entityManager as unknown as Manager,
      npc: members[0]!,
      children: members.slice(1),
      ownership: _self.ownership,
      scripts: _self.scripts,
      originalAi: originalNpcAi,
      social: _self.originalSocial,
      prepareConversations: world => _self.prepareNpcConversations?.(world),
      prepareFinalizedWorld: (world, registration, ownershipFlags) => {
        if (!_self.liveReferences) return
        if (_self.sourceSpellWorld && hasAuthorityOriginalSourceRetainedNpcPickupTarget(_self.sourceSpellWorld))
          return _self.prepareRegisteredNpcWorld(world, registration, ownershipFlags)
        const universe = _self.captureReferenceUniverse({ registration, ownershipUniverse: world.universe })
        try {
          const references = _self.liveReferences.prepareUniverse(registration.entityRegistry, universe, registration)
          try {
            if (!_self.spatialJournal && !_self.objectLights && !_self.ammunition) return references
            const plan = readAuthorityNpcSpatialPlan(world.spatialPlan, {
              references: _self.liveReferences,
              allocations: references.allocations,
              manager: _self.world.entityManager as unknown as Manager,
              registry: registration.entityRegistry,
            })
            return _self.prepareReferenceWorldCommit(references, registration.entityRegistry, {
              registration,
              ...(ownershipFlags ? { ownershipFlags } : {}),
              operations: plan.operations,
              seedContext: { ownershipUniverse: world.universe, npcOwnershipUniverse: world.universe },
              ...(_self.spatialJournal
                ? {
                    links: _self.spatialJournal.prepare(plan.operations, {
                      allocations: references.allocations,
                      registry: registration.entityRegistry,
                    }),
                  }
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
      clockGameMs: _self.scripts.clockMs,
      nearestDistance:
        _self.player.map === map
          ? Math.max(Math.abs(_self.player.base.location.x - x), Math.abs(_self.player.base.location.y - y))
          : null,
      reviewSource: (supplierReview?: import('../OriginalNpcCopyEcs').OriginalNpcCopySupplierReview) => {
        if (supplierReview) return npcReviewGeneratorSource(_self, members, generatorContent, supplierReview)
        return members.every(
          (entity, index) =>
            _self.world.entityManager.entities.get(entity.id) === entity &&
            matchesOriginalGeneratorDocument(
              entity,
              currentGeneratorSourceDocument(
                _self,
                entity,
                index ? generatorContent.copySource.children[index - 1]!.raw : generatorContent.copySource.npc.raw,
              ),
            ),
        )
      },
    })
    const sourceScreen = new Location(x, y).worldToScreen(),
      frame = generatorContent.artFrame
    const sourceRect = {
      x: sourceScreen.x - frame.hotspot[0],
      y: sourceScreen.y - frame.hotspot[1],
      width: frame.width,
      height: frame.height,
    }
    // This server approves one fixed 1280x900 interest region following the
    // controlled actor. Observers share it; client camera coordinates grant
    // no ability to force native off-screen births. Both day/night bits are
    // enabled in this reviewed source profile, so the gate is time-neutral.
    _self.generatorContext = clockGameMs => {
      const nearby = _self.player.map === map
      return {
        clockGameMs,
        nearestDistance: nearby
          ? Math.max(Math.abs(_self.player.base.location.x - x), Math.abs(_self.player.base.location.y - y))
          : null,
        day: _self.calendar!.isDay(),
        generatorDisabled: false,
        sourceRect,
        viewports: authorityInterestRegions(
          generatorContent.mapId,
          nearby ? [{ actorId: _self.player.id, mapId: generatorContent.mapId, location: position(_self.player) }] : [],
        ),
        visibility: AUTHORITY_INTEREST_PROFILE,
      }
    }
  }
  const combatRules = parseCombatRules(
    await loadOptionalRules(_self.assetLoader, dataPath, 'rules/Combat.json', 1024 * 1024),
  )
  const ownedResourceRules = _self.player.critter?.combatSupported === true ? combatRules : null
  // Speaking does not enroll an NPC in follower locomotion. Only source
  // programs with the supported recruitment/wait-return effects need this
  // policy; other speakers retain their own AI and script attachments.
  const resourceActorDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalResourceActors.json',
    65536,
  )
  const resourceMapId = _self.map.id
  if (
    resourceActorDocument != null &&
    (!originalContent || !_self.itemSpellContent || typeof resourceMapId !== 'string')
  )
    throw new Error('Original resource actors require the source catalog, map and native Resource host')
  const declaredResourceActors =
    originalContent && typeof resourceMapId === 'string'
      ? readOriginalResourceActorIds(resourceActorDocument, originalContent.catalog, resourceMapId)
      : []
  if (
    standaloneResourceDocument != null &&
    (_self.itemSpellContent ||
      resourceActorDocument != null ||
      ownedResourceRules?.actors.some(actor => actor.id === ACTOR_ID))
  )
    throw new Error('Standalone Source PC resources cannot overlap another resource enrollment')
  const standaloneResources = await loadOriginalSourceResourceContent(standaloneResourceDocument, {
    readBytes: filename => readSelectedSupplier(dataPath, filename, 32 * 1024 * 1024, _self.assetLoader),
    world: sourceWorld,
  })
  _self.resources = new AuthorityResources({
    map: _self.map,
    player: _self.player,
    progression: _self.progression,
    ownedRules: ownedResourceRules,
    // The selected source catalog names these inputs. The resource owner
    // separately verifies each actual allocation, component, prototype and
    // source seed; a matching prototype number alone grants no resources.
    ...(standaloneResources
      ? { retail: { catalog: standaloneResources.catalog, actorIds: [ACTOR_ID], realtime: true as const } }
      : _self.itemSpellContent
        ? {
            retail: {
              catalog: originalContent!.catalog,
              realtime: true as const,
              actorIds: [
                ...new Set([
                  ACTOR_ID,
                  ...originalContent!.catalog.actors
                    .filter(row => row.role === 'source' && row.type === 'Npc' && row.prototype === 17190)
                    .map(row => row.sourcePath),
                  ...declaredResourceActors,
                  // Only the reviewed Sogg82/71 follower profile gains life resources.
                  // Recruitment scripts select it; capture authenticates every seed.
                  ...followerDefinitions
                    .filter(row =>
                      originalContent!.catalog.actors.some(
                        actor => actor.sourcePath === row.id && actor.prototype === 17256,
                      ),
                    )
                    .map(row => row.id),
                ]),
              ].filter(id => !ownedResourceRules?.actors.some(actor => actor.id === id)),
            },
          }
        : {}),
    assertDraft: draft => _self.scripts.engine.assertDraft(draft),
    assertFinalizingDraft: draft => assertScriptFinalizingDraft(_self.scripts.engine, draft),
    ...(_self.calendar
      ? {
          requestOriginalResting: (actor: AuthorityEntity, draft: ScriptTransactionDraft): void => {
            _self.scripts.engine.assertDraft(draft)
            let holderId = '0'
            if (actor === _self.player) {
              if (
                actor.id !== '0' ||
                actor.base.type !== 'Pc' ||
                readAuthorityResourceActor(_self.resources, actor, draft).profile !== 'original-pc64'
              )
                throw new Error('Original Resting requires actual Source PC64')
            } else {
              if (
                isAuthorityResourceEffectRecoveryRequest(_self.resources, actor, draft, 'hp') ||
                isAuthorityResourceHealingRecoveryRequest(_self.resources, actor, draft, 'hp')
              ) {
                /* genuine resource setter already owns its native queue join */
              } else if (_self._p_nativeRunningFatigue && actor === _self._p_nativeRunningFatigueOwners?.actor)
                assertAuthorityNativeActorHealthCoordinator(_self._p_nativeRunningFatigue, _self.resources, actor, draft)
              else if (_self._p_nativeNpcDamage && actor === _self._p_nativeNpcDamageOwners?.actor)
                assertAuthorityNativeNpcDamageCoordinator(_self._p_nativeNpcDamage, _self.resources, actor, draft)
              else {
                const source = _self._p_sourceNpcResources.get(actor.sourcePath)
                if (source) assertAuthoritySourceNpcResourceCoordinator(source, _self.resources, actor, draft)
                else {
                  const owner = _self._p_sourceNpcScriptDamage.get(actor.sourcePath)
                  if (!owner) throw new Error('Original NPC Resting requires its actual damage coordinator')
                  assertAuthoritySourceNpcScriptDamageCoordinator(owner, _self.resources, actor, draft)
                }
              }
              holderId = actor.sourcePath
            }
            const scheduledAtSeconds = originalItemDecayGameSeconds(_self.calendar!.dateTimeAt(draft.gameClockMs()))
            draft.enqueueHostEvent(
              { kind: 'original-resting', nativeType: 7, holderId, scheduledAtSeconds },
              ORIGINAL_RESTING_DELAY_MS,
            )
          },
          requestOriginalFatigueRecovery: (actor: AuthorityEntity, draft: ScriptTransactionDraft): void => {
            _self.scripts.engine.assertDraft(draft)
            let holderId = '0'
            if (actor === _self.player) {
              if (
                actor.id !== '0' ||
                actor.base.type !== 'Pc' ||
                readAuthorityResourceActor(_self.resources, actor, draft).profile !== 'original-pc64'
              )
                throw new Error('Original Fatigue requires actual Source PC64')
            } else {
              if (
                isAuthorityResourceEffectRecoveryRequest(_self.resources, actor, draft, 'fatigue') ||
                isAuthorityResourceHealingRecoveryRequest(_self.resources, actor, draft, 'fatigue')
              ) {
                /* genuine resource setter already owns its native queue join */
              } else if (_self._p_nativeRunningFatigue && actor === _self._p_nativeRunningFatigueOwners?.actor)
                assertAuthorityNativeRunningFatigueCoordinator(
                  _self._p_nativeRunningFatigue,
                  _self.resources,
                  actor,
                  draft,
                )
              else if (_self._p_nativeNpcDamage && actor === _self._p_nativeNpcDamageOwners?.actor)
                assertAuthorityNativeNpcDamageCoordinator(_self._p_nativeNpcDamage, _self.resources, actor, draft)
              else {
                const source = _self._p_sourceNpcResources.get(actor.sourcePath)
                if (source) assertAuthoritySourceNpcResourceCoordinator(source, _self.resources, actor, draft)
                else {
                  const owner = _self._p_sourceNpcScriptDamage.get(actor.sourcePath)
                  if (!owner) throw new Error('Original NPC Fatigue requires its actual coordinator')
                  assertAuthoritySourceNpcScriptDamageCoordinator(owner, _self.resources, actor, draft)
                }
              }
              holderId = actor.sourcePath
            }
            const scheduledAtSeconds = originalItemDecayGameSeconds(_self.calendar!.dateTimeAt(draft.gameClockMs()))
            draft.enqueueHostEvent(
              { kind: 'original-fatigue', nativeType: 8, holderId, subtype: 0, scheduledAtSeconds },
              ORIGINAL_FATIGUE_RECOVERY_DELAY_MS,
            )
          },
        }
      : {}),
    publishVitals: changes => {
      if (changes.length) _self.vitalsChanged = true
    },
  })
  if (
    _self.calendar &&
    _self.resources.has(ACTOR_ID) &&
    readAuthorityResourceActor(_self.resources, _self.player).profile === 'original-pc64'
  )
    _self._p_sourcePcScriptDamage = new AuthoritySourcePcScriptDamage({
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      actor: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      ownership: _self.ownership,
      deathRuntime: () =>
        _self._p_nativeCombatRuntime
          ? Object.freeze({ world: _self._p_nativeCombatRuntime.world, native: _self._p_nativeCombatRuntime.native })
          : null,
      fatigueRuntime: () =>
        _self._p_nativeCombatRuntime
          ? Object.freeze({ world: _self._p_nativeCombatRuntime.world, native: _self._p_nativeCombatRuntime.native })
          : _self.sourceSpellWorld && _self.pcMotionOwner && _self._p_pcCombatFactory && !_self.movement
            ? Object.freeze({ world: _self.sourceSpellWorld, native: null })
            : null,
      gameSeconds: draft => {
        _self.scripts.engine.assertDraft(draft)
        if (!_self.calendar) throw new Error('Source Fatigue Calendar ended')
        return originalItemDecayGameSeconds(_self.calendar.dateTimeAt(draft.gameClockMs()))
      },
    })
  if (healingSource) {
    if (
      !_self.gold ||
      !_self.calendar ||
      readAuthorityResourceActor(_self.resources, _self.player).profile !== 'original-pc64'
    )
      throw new Error('Original NPC healing requires actual Source PC64 Resources, Gold and Calendar')
    _self._p_npcHealingBackend = new AuthorityOriginalNpcHealSkill({
      sources: healingSource.sources,
      manager: healingSource.manager,
      map: healingSource.map,
      actor: healingSource.actor,
      player: _self.player,
      scripts: _self.scripts.engine,
      ownership: _self.ownership,
      catalog: healingSource.catalog,
      metadata: healingSource.metadata,
      resources: _self.resources,
      lifecycle: _self.items,
      gold: _self.gold,
    })
  }
  _self.combat = new AuthorityCombat(
    _self.map,
    _self.player,
    _self.progression,
    _self.equipment,
    combatRules,
    {
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      canAttackActor: id =>
        id === ACTOR_ID
          ? !_self.movement && !_self.activeConversation
          : _self.scripts.canRunAi(id) && _self.activeConversation?.targetId !== id,
      rewardWrites: ids => _self.progression.encounterWritesBatch(ids),
    },
    _self.resources,
  )
  originalNpcAi?.bindOwnedActivity({ ais: _self.ais, combat: _self.combat })
  _self.progression.bindEncounters(_self.combat.encounterRewards, () => _self.combat.completedEncounterIds)
  if (magicTechRules)
    _self.magicTech = new AuthorityMagicTech({
      map: _self.map,
      player: _self.player,
      progression: _self.progression,
      rules: magicTechRules,
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      itemComplexity: (id, draft) => {
        const item = _self.ownership.itemView(id, draft),
          source = item && _self.potionInventory?.source(item.entity)
        return source
          ? Object.freeze({ value: source.complexity, validate: () => _self.potionInventory!.assertCurrent(id) })
          : null
      },
    })
  const packets = new Map(
    loadAiDoorPermissions(await loadOptionalRules(_self.assetLoader, dataPath, 'rules/AiPackets.json', 1024 * 1024)),
  )
  for (const packet of originalContent?.catalog.aiPackets.rows || []) {
    const canOpen = packet.values[16] !== 0
    if (packet.values.length !== 17 || (packets.has(packet.id) && packets.get(packet.id) !== canOpen))
      throw new Error('Original AI packet door permission disagrees with the module projection')
    packets.set(packet.id, canOpen)
  }
  if (originalContent && _self.originalSocial)
    _self.originalPortals = new OriginalPortalActions({
      map: _self.map,
      doors: _self.doors,
      lockContent: _self.originalLockContent ?? undefined,
      scripts: _self.scripts,
      ownership: _self.ownership,
      social: _self.originalSocial,
      calendar: _self.calendar,
      packets,
      noncombat: () => _self.combat.actionPointMode === 'realtime',
      ...(originalKeys
        ? {
            keys: captureOriginalKeyItems(
              originalKeys,
              new Map(authorityEntities(_self.map).map(entity => [entity.sourcePath, entity])),
            ),
          }
        : {}),
    })
  const authoredAi = await loadOptionalRules(_self.assetLoader, dataPath, 'rules/AiProfiles.json', 1024 * 1024)
  const originalAi = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalWaypointProfiles.json',
    1024 * 1024,
  )
  // Every map receives the immutable follower catalogue. A migrated follower
  // keeps its original home, including when initially owned elsewhere.
  const dynamicFollowers = await Promise.all(
    followerDefinitions.map(async row => {
      const entity = authorityEntities(_self.map).find(entity => entity.sourcePath === row.id)!
      return {
        objectId: row.id,
        policy: 'original-follow-v1' as const,
        home: [entity.base.location.x, entity.base.location.y] as Position,
        label: row.label,
        locomotion: await loadOriginalFollowerLocomotion(originalContent!.catalog, entity, _self.assetLoader),
        commandRange: 16,
        stepGameMs: 1000,
        thinkGameMs: 250,
        switchMargin: 0.1,
        minCommitGameMs: 250,
      }
    }),
  )
  if (dynamicFollowers.length) _self.options.tickMs = Math.min(_self.options.tickMs, 25)
  for (const [id, map] of _self.maps) {
    const aiDoors = new AiDoorActions(
      map,
      _self.doors,
      _self.scripts,
      packets,
      () => {
        _self.aiActionsChanged = true
        _self.invalidateConversations()
      },
      _self.originalPortals ?? undefined,
    )
    _self.aiDoorServices.set(id, aiDoors)
    let originalCatalog = originalAi
    if (_self.travelRules && record(originalAi) && Array.isArray(originalAi.bindings)) {
      originalCatalog = {
        ...originalAi,
        bindings: originalAi.bindings.filter(
          row =>
            record(row) &&
            [...map.entityManager.entities.values()].some(
              entity => entity.sourcePath === row.objectId && entity.map === map,
            ),
        ),
      }
    }
    const waypointProfiles = prepareOriginalWaypointProfiles(map, authoredAi, originalCatalog)
    const ai = new AuthorityAi(
      map,
      waypointProfiles.rules,
      new Map([[_self.player.id, _self.player]]),
      (x, y) => isAuthorityTileOpaque(map, _self.doors, x, y),
      aiDoors,
      waypointProfiles.bindings,
      {
        available: actorId => _self.combat.isConscious(actorId),
        busy: actorId => _self.combat.isBusy(actorId),
        lastHostileHitAtMs: (victimId, attackerId) => _self.combat.lastHostileHitAtMs(victimId, attackerId),
        healthPercent: actorId => {
          if (!_self.combat.has(actorId)) return null
          const { hitPoints, maxHitPoints } = _self.resources.readCurrent(actorId)
          return (100 * hitPoints) / maxHitPoints
        },
        strike: (actorId, targetId) => {
          try {
            const action = _self.combat.attack(actorId, targetId)
            action.apply()
            action.publish()
            action.discard()
            _self.aiActionsChanged = true
            return true
          } catch (_) {
            return false
          }
        },
      },
      dynamicFollowers,
      originalContent
        ? createOriginalFollowerWorld(map, {
            canOpen: actor => integer(actor.npc?.aiData) && packets.get(actor.npc.aiData) === true,
            sourceOffset: entity => _self.ais.get(map.id!)?.originalScreenOffset(entity.sourcePath) ?? null,
            portalPermission: (actor, portal, rotation) => _self.originalNearPortalPermission(actor, portal, rotation),
            ...(_self.sourceHistory || _self.editorSpatialOrder
              ? { loadedObjectsAt: (location: Position) => _self.originalLoadedObjectsAt(id, location) }
              : {}),
          })
        : undefined,
      (entity, point) => {
        _self.executePositionTerrain(entity, point)
        return _self.executePositionScripts(entity, point, 1) > 0
      },
      _self.sourceHistory || _self.editorSpatialOrder || objectLightContent
        ? operations => {
            if ((_self.sourceHistory || _self.editorSpatialOrder) && !_self.spatialJournal)
              throw new Error('Source movement requires the initialized spatial journal')
            return _self.prepareMovementCommit(operations)
          }
        : undefined,
    )
    npcPlanningCheck(_self.ais === _self._p_npcPlanningAiMap, 'bootstrap AI Map was replaced')
    _self._p_npcPlanningAiRows[_self._p_npcPlanningAiRows.length] = Object.freeze([id, ai])
    _self.ais.set(id, ai)
  }
  const dialogueScope = {
    world: _self.world,
    map: _self.map,
    actor: _self.player,
    scripts: _self.scripts,
    engine: _self.scripts.engine,
    combat: _self.combat,
    resources: _self.resources,
    progression: _self.progression,
  }
  scrollDistanceBox.current = Object.freeze(dialogueScope)
  if (originalContent)
    _self.originalConversations = dialogueSessionBox.current = new OriginalConversations({
      map: _self.map,
      scripts: _self.scripts,
      world: _self.originalSocial!,
      currentRevision: revision => _self.currentRevision(revision),
      definitions: originalContent.definitions,
      programs: originalContent.programs,
      text: originalContent.text,
      mapEpoch: () => _self.mapEpoch,
      mutationRevision: () => _self.mutationRevision,
      scriptedOwner: (playerId, draft, request, requestedSocket) => {
        const owner = dialogueSessionBox.current
        if (
          !owner ||
          _self.originalConversations !== owner ||
          _self.world !== dialogueScope.world ||
          _self.map !== dialogueScope.map ||
          _self.player !== dialogueScope.actor ||
          _self.scripts !== dialogueScope.scripts ||
          _self.scripts.engine !== dialogueScope.engine ||
          _self.combat !== dialogueScope.combat ||
          _self.resources !== dialogueScope.resources ||
          _self.progression !== dialogueScope.progression ||
          _self.stopped ||
          _self.worldFault
        )
          throw new Error('Automatic dialogue requires its live World and conversation owner')
        if (playerId !== dialogueScope.actor.id)
          throw new Error('Automatic dialogue player is not controlled by this host')
        const entry = [..._self._p_dialogueConnections].find(
          ([socket, connection]) =>
            (requestedSocket === undefined || socket === requestedSocket) &&
            _self._p_currentDialogueConnection(socket, connection),
        )
        if (!entry) return null
        const [socket, connection] = entry,
          scriptEpoch = _self.scriptEpoch,
          mapEpoch = _self.mapEpoch
        const validate = () => {
          if (
            _self.stopped ||
            _self.worldFault ||
            _self.originalConversations !== owner ||
            _self.world !== dialogueScope.world ||
            _self.map !== dialogueScope.map ||
            _self.player !== dialogueScope.actor ||
            _self.scripts !== dialogueScope.scripts ||
            _self.scripts.engine !== dialogueScope.engine ||
            _self.combat !== dialogueScope.combat ||
            _self.resources !== dialogueScope.resources ||
            _self.progression !== dialogueScope.progression ||
            _self.scriptEpoch !== scriptEpoch ||
            _self.mapEpoch !== mapEpoch ||
            !_self._p_currentDialogueConnection(socket, connection)
          )
            throw new Error('Automatic dialogue owner expired')
          if (
            _self.checkpointBusy ||
            _self.progression.creationRequired ||
            _self.merchants?.active ||
            (!_self.options.pcMotion &&
              (_self.movement || !_self.combat.canAct(ACTOR_ID) || _self.combat.isBusy(ACTOR_ID)))
          )
            throw new Error('Automatic dialogue requires an available controlled actor')
        }
        validate()
        ScriptEngine.prototype.assertDraft.call(dialogueScope.engine, draft)
        // Native567460 also owns interruption, facing and combat-mode changes.
        // Do not substitute tile movement cancellation or direct pose writes.
        let lifecycle: import('../OriginalConversations').OriginalScriptedDialogueLifecycle | undefined
        if (_self.options.pcMotion) {
          const runtime = _self._p_nativeCombatRuntime,
            world = _self.sourceSpellWorld
          if (!world || (runtime && runtime.world !== world))
            throw new Error('Automatic Source dialogue requires its actual player World')
          const speakers = [..._self.world.entityManager.entities.values()].filter(
            actor => actor.sourcePath === request.npcId,
          )
          if (speakers.length !== 1) throw new Error('Automatic native dialogue speaker is not uniquely registered')
          // Use the existing bounded native quota for world preparation. A
          // nested WillKos SCR/public API still consumes its original quota.
          const native = <T>(current: ScriptTransactionDraft, body: () => T): T =>
            sourceDialogueNativeEffect.call(dialogueScope.engine, current, body) as T
          const speaker = speakers[0]!,
            sourceOwner = () => {
              validate()
              if (_self.sourceSpellWorld !== world || _self._p_nativeCombatRuntime !== runtime)
                throw new Error('Automatic Source dialogue World expired')
            },
            admitPlayer = (current: ScriptTransactionDraft) =>
              native(current, () => {
                sourceOwner()
                const resources = readAuthorityResourceActor(_self.resources, dialogueScope.actor, current)
                if (resources.profile !== 'original-pc64')
                  throw new Error('Automatic native dialogue requires the canonical Source PC')
                if (originalCritterIsDead(resources.hitPoints)) return false
                const state = readOriginalSourceActorState(_self.resources, dialogueScope.actor, current)
                if (
                  originalCritterIsUnconscious(dialogueScope.actor, {
                    guard: body => current.guard(body),
                    objectType: () => state.type,
                    critterFlags: () => state.critterFlags,
                    currentFatigue: () => resources.fatiguePoints,
                  })
                )
                  return false
                if (sourceDialogueAdmission.call(world, _self, speaker, dialogueScope.actor, current) !== 0)
                  return false
                if (runtime) {
                  const combat = readAuthorityOriginalPcCombatMode(world, dialogueScope.actor, current)
                  if (!combat) throw new Error('Automatic native dialogue requires the actual PC combat-mode owner')
                  if (combat.enabled) {
                    if (
                      sourceDialogueCombatExit.call(world, _self, runtime.native, dialogueScope.actor, current) === 0
                    )
                      return false
                    leaveAuthorityOriginalPcCombatMode(world, runtime.native, current)
                  }
                } else {
                  if (sourceDialogueIndependentCombatExit.call(world, _self, dialogueScope.actor, current) === 0)
                    return false
                  if ((state.critterFlags & 0x40000) !== 0)
                    (
                      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
                    ).setAuthorityOriginalPcCombatMode(world, dialogueScope.actor, false, current)
                }
                return true
              })
          if (!admitPlayer(draft)) return null
          lifecycle = {
            canContinue: current =>
              native(current, () => {
                sourceOwner()
                if (runtime) assertAuthorityOriginalSourceAttackNativeMetadata(world, runtime.native)
                // Modern server continuation policy, independent of the old
                // page's text: both real actors must remain alive/conscious and
                // the genuine temporary reaction slot must still name this PC.
                for (const actor of [dialogueScope.actor, speaker]) {
                  const state = readOriginalSourceActorState(_self.resources, actor, current),
                    resources = state.resources
                  if (
                    originalCritterIsDead(resources.hitPoints) ||
                    originalCritterIsUnconscious(actor, {
                      guard: body => current.guard(body),
                      objectType: () => state.type,
                      critterFlags: () => state.critterFlags,
                      currentFatigue: () => resources.fatiguePoints,
                    })
                  )
                    return false
                }
                return (
                  nativeInterlocutorRead.call(_self.originalSocial!, speaker.sourcePath, current) ===
                  dialogueScope.actor.id
                )
              }),
            beforeBegin: (current, reopening) =>
              native(current, () => {
                sourceOwner()
                if (reopening && !admitPlayer(current)) return false
                return sourceDialogueAdmission.call(world, _self, speaker, dialogueScope.actor, current) === 0
              }),
            afterBegin: current =>
              native(current, () => {
                sourceOwner()
                const reason = runtime
                  ? readAuthorityOriginalNativeDialogueHostility(
                      world,
                      _self,
                      runtime.native,
                      speaker,
                      dialogueScope.actor,
                      current,
                    )
                  : readAuthoritySourceDialogueHostility(world, _self, speaker, dialogueScope.actor, current)
                if (reason !== 0)
                  throw new Error(
                    `Automatic native dialogue refusal ${reason} requires original refusal speech and cleanup`,
                  )
              }),
            prepareActors: current =>
              native(current, () => {
                sourceOwner()
                if (runtime)
                  prepareAuthorityOriginalSourceDialogueActors(
                    world,
                    _self,
                    runtime.native,
                    dialogueScope.actor,
                    speaker,
                    current,
                  )
                else prepareAuthoritySourceDialogueActors(world, _self, dialogueScope.actor, speaker, current)
              }),
            prepareSpeech: (current, speechId) =>
              native(current, () => {
                sourceOwner()
                //5688D0 has no audio work for -1. Until a speech asset owner is
                //bound, reached voiced lines must not silently lose their audio.
                if (speechId !== -1)
                  throw new Error(`Automatic native dialogue speech ${speechId} requires its audio owner`)
                if (runtime)
                  prepareAuthorityOriginalNativeDialogueSpeechFacing(
                    world,
                    _self,
                    runtime.native,
                    speaker,
                    dialogueScope.actor,
                    current,
                  )
                else prepareAuthoritySourceDialogueSpeechFacing(world, _self, speaker, dialogueScope.actor, current)
                //Explicit modern presentation policy: the committed page goes
                //only to its authenticated owner, replacing the legacy bubble.
              }),
          }
        }
        if (
          _self.resources.has(ACTOR_ID) &&
          readAuthorityResourceActor(_self.resources, dialogueScope.actor, draft).life !== 'conscious'
        )
          throw new Error('Automatic dialogue actor is incapacitated in this transaction')
        return {
          actor: dialogueScope.actor,
          socket,
          validate,
          ...(lifecycle ? { lifecycle } : {}),
          publish: (page: OriginalConversationPage) => {
            validate()
            if (_self._p_pendingScriptedDialogues.length >= 4)
              throw new Error('Too many committed private dialogue pages')
            _self._p_pendingScriptedDialogues.push({
              socket,
              connection,
              owner,
              ...dialogueScope,
              scriptEpoch,
              mapEpoch,
              page: structuredClone(page),
            })
          },
        }
      },
      approachProbe: (actor, target) =>
        createOriginalFollowerWorld(actor.map, {
          canOpen: value =>
            value.base.type === 'Pc' || (integer(value.npc?.aiData) && packets.get(value.npc.aiData) === true),
          sourceOffset: entity => {
            const offset = _self.sourceScreenOffset(entity)
            return offset ? [offset[0], offset[1]] : null
          },
          portalPermission: (value, portal, rotation) => _self.originalNearPortalPermission(value, portal, rotation),
          ...(_self.sourceHistory || _self.editorSpatialOrder
            ? { loadedObjectsAt: (location: Position) => _self.originalLoadedObjectsAt(actor.map.id!, location) }
            : {}),
        }).nearProbe(actor, target, originalFollowerDirection(position(actor), position(target))),
      openMerchant: (socket, actor, merchant, speaker, draft, close) => {
        if (!_self.merchants) throw new Error('Original merchant services are unavailable')
        return _self.merchants.open(socket, actor, merchant, speaker, draft, close)
      },
    })
  if (originalContent && _self.originalConversations)
    _self.prepareNpcConversations = (world, restoredBindings) => {
      // A checkpoint may remove or replace Dialog9 while retaining its native
      // attachment identity. Capture the actual validated script candidate;
      // source slot metadata supplies only a new birth's initial bindings.
      const bindings: ReadonlyMap<string, string | null> = restoredBindings
        ? new Map(Object.entries(restoredBindings).map(([id, row]) => [id, row.scriptId]))
        : new Map(
            world.scripts.attachments.flatMap(row =>
              Object.entries(row.slots).map(
                ([point, state]) => [`${row.objectId}#${point}`, state.scriptId] as const,
              ),
            ),
          )
      const binding = (id: string) => {
        const scriptId = bindings.get(id)
        return scriptId ? { scriptId } : null
      }
      const declarations = world.socialUniverse.actors
        .filter(actor => actor.active)
        .flatMap(actor => {
          const current = binding(`${actor.id}#9`)
          return current && originalContent.programs.has(current.scriptId)
            ? [
                {
                  id: actor.id,
                  sourcePath: actor.sourcePath,
                  scriptId: current.scriptId,
                  label: originalContent.names.npcName(actor.sourcePath),
                },
              ]
            : []
        })
      return _self.originalConversations!.prepareGeneratedTargets({
        definitions: declarations,
        entityRegistry: world.socialUniverse.entityRegistry,
        binding,
        assertLineage: (definition, entity) => {
          const actor = world.socialUniverse.actors.find(
            row => row.id === definition.id && row.sourcePath === definition.sourcePath && row.active,
          )
          if (!actor) throw new Error('Generated dialogue has no active source actor')
          world.socialUniverse.assertLineage(actor, entity)
        },
      })
    }
  if (_self.stockGeneration && _self.npcBirths && _self.originalSocial && originalContent && generatorContent) {
    _self.stockRefresh = new AuthorityOriginalStockRefresh({
      content: _self.merchantInventoryContent!,
      socialCatalog: originalContent.catalog,
      generatorContent,
      map: _self.map,
      player: _self.player,
      ownership: _self.ownership,
      npcBirths: _self.npcBirths,
      social: _self.originalSocial,
      generation: _self.stockGeneration,
      host: _self.merchantInventoryHost!,
      leaderId: (id, draft) => _self.originalConversations!.leaderId(id, draft),
      pcLeaderId: (id, draft) => _self.originalConversations!.pcLeaderId(id, draft),
      pose: (entity, draft) => {
        _self.scripts.engine.assertDraft(draft)
        const pose = draft.stationaryObjectPose(entity === _self.player ? entity.id : entity.sourcePath)
        if (pose.mapId !== entity.map.id || !same([...pose.location], position(entity)))
          throw new Error('Original restock does not support pending placement')
        return pose
      },
    })
    _self.merchants = new AuthorityOriginalMerchants({
      player: _self.player,
      stockId: _self.merchantInventoryContent!.stockId,
      ownership: _self.ownership,
      gold: _self.gold!,
      inventory: _self.merchantInventoryHost!,
      refresh: _self.stockRefresh,
      social: _self.originalSocial,
      scripts: _self.scripts,
      nativeTransfers: _self.nativeItemTransfers!,
      mapEpoch: () => _self.mapEpoch,
      ...(_self.merchantBuyContent
        ? { buyContent: _self.merchantBuyContent, buyRecipes: _self.inventoryRecipeContent! }
        : {}),
      leaderId: (id, draft) => _self.originalSocial!.leaderId(id, draft),
      pcLeaderId: (id, draft) => _self.originalSocial!.pcLeaderId(id, draft),
      itemLabel: id => {
        const entity = _self.ownership.itemView(id)?.entity
        return _self.itemDisplay?.labelFor(entity, entity?.base.type ?? 'Item') ?? entity?.base.type ?? 'Item'
      },
    })
  }
  return { originalNpcAi, dynamicFollowers }
}

export type LoadWorldPhase4 = Awaited<ReturnType<typeof loadWorldPhase4>>
