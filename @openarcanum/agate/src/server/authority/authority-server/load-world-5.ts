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
import type { LoadWorldPhase4 } from './load-world-4'

export async function loadWorldPhase5(_self: AuthorityServer, _p1: LoadWorldPhase1, _p2: LoadWorldPhase2, _p3: LoadWorldPhase3, _p4: LoadWorldPhase4) {
  const { dataPath, capture, selectedIcons, originalContent, itemSpellExecution, originalKeys, originalKeyLifecycle, startup, generatorContent, objectLightContent, ownedObjectLightSeeds, jumpPointContent, calendarContent, newspaperContent, schematicContent, equipmentRules, daggerSources, daggerInventoryIdentity } = _p1
  const { actorMetadataNpcIds } = _p3
  const { originalNpcAi, dynamicFollowers } = _p4
  _self.ai = _self.ais.get(_self.mapId)!
  _self.aiDoors = _self.aiDoorServices.get(_self.mapId)!
  _self.companions = _self.companionsFor(_self.ai)
  _self.scriptedUse = new ScriptUseInteractions(_self.scripts)
  _self.travel = _self.travelRules
    ? new AuthorityTravel(_self.travelRules, _self.maps, _self.player, {
        jumpPoints: jumpPointContent,
        activeMap: () => _self.map,
        canTravel: () => _self.combat.canAct(ACTOR_ID) && !_self.combat.isBusy(ACTOR_ID),
        blocked: (map, point, off) =>
          _self.checkpointLocationBlocked(
            point[0],
            point[1],
            new Map([..._self.doors.states].map(([id, state]) => [id, state.open])),
            {
              ...Object.fromEntries(
                [..._self.map.entityManager.entities.values()].map(entity => [
                  entity.sourcePath,
                  entity.scriptOff ?? entity.base.flags.has('Off'),
                ]),
              ),
              ...off,
            },
            new Map(),
            undefined,
            {},
            map,
          ) || _self.ais.get(map.id!)!.isReserved(point),
        activate: map => _self.prepareActivation(map),
        preparePartyTravel: (map, point, off, draft) => _self.preparePartyTravel(map, point, off, draft),
      })
    : null
  if (_self._p_floatingSpeechConfig && !_self.travel)
    throw new Error('Original floating speech requires the current Source travel registry')
  const referenceUniverse = _self.captureReferenceUniverse()
  try {
    _self.liveReferences = new AuthorityRuntimeReferences({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      universe: referenceUniverse,
      contentIdentity: _self.referenceInitial!.identity,
      ...(_self.referenceSourceRows ? { initialRows: _self.referenceSourceRows } : {}),
      currentMap: () => {
        const mapListId = _self.travelRules?.maps.find(row => row.id === _self.mapId)?.mapListId
        if (mapListId === undefined)
          throw Object.assign(new Error('Native object references require a declared numeric MapList binding'), {
            code: 'UNSUPPORTED_RUNTIME_REFERENCE',
          })
        return { mapId: _self.mapId, nativeMapId: mapListId - 4999 }
      },
      ...(_self.sourceHistory
        ? { sourceHistory: _self.sourceHistory }
        : _self.referenceSourceRows && _self.editorSpatialOrder
          ? {
              staticTemporaryIds: captureOriginalStaticTemporaryIds(
                _self.referenceSourceRows,
                _self.world.entityManager as unknown as Manager,
              ),
            }
          : {}),
    })
  } catch (error) {
    referenceUniverse.dispose()
    throw error
  }
  if (_self.ammoBirthContent) {
    if (
      !_self.merchantInventoryContent ||
      !_self.merchantInventoryHost ||
      !generatorContent ||
      !_self.npcBirths ||
      !originalNpcAi ||
      !_self.itemBirths ||
      !_self.itemTransactions
    )
      throw new Error(
        'Original Ammo ownership requires its genuine Merchant, Generator, normal birth and item coordinator owners',
      )
    const source = new OriginalAmmoSource({
      ownership: _self.ownership,
      manager: _self.world.entityManager as unknown as Manager,
      host: _self.merchantInventoryHost,
      content: _self.merchantInventoryContent,
      npcBirths: _self.npcBirths,
      generator: generatorContent,
      sourceInventories: [..._self._p_sourceAttackInitialMetadata.values()],
      ammoOwner: () => _self.ammunition,
    })
    _self.ammunitionSource = source
    // The private quantity/cache owner is independent of native operation
    // capabilities. No placeholder hook, inventory effect, or transfer grant
    // is installed while the actual native callback owner is unavailable.
    _self.ammunition = new AuthorityAmmo({
      ownership: _self.ownership,
      manager: _self.world.entityManager as unknown as Manager,
      engine: _self.scripts.engine,
      transactions: _self.itemTransactions,
      references: _self.liveReferences,
      source,
      lifecycle: _self.items,
      itemBirths: _self.itemBirths,
      existingIds: [
        ...new Set(
          [..._self.merchantInventoryContent.fixedItems, ..._self.merchantInventoryContent.copiedItems]
            .filter(row => row.type === 'Ammo')
            .map(row => row.sourceId)
            .concat(
              [..._self._p_sourceAttackInitialMetadata.values()].flatMap(content =>
                content.items.filter(item => item.type === 'Ammo').map(item => item.sourcePath),
              ),
            ),
        ),
      ],
      cacheActorIds: [
        ...new Set([
          _self.player.sourcePath,
          generatorContent.copySource.npc.sourceId,
          ...[..._self._p_sourceAttackInitialMetadata.keys()].map(actor => actor.sourcePath),
        ]),
      ],
    })
    _self.itemBirths.bindAmmoOwner(_self.ammunition)
    _self.npcBirths.bindAmmunition(_self.ammunition, source)
    originalNpcAi.bindAmmunition(_self.ammunition)
  }
  if (_self.sourceHistory || _self.editorSpatialOrder) {
    if (!_self.initialSpatialOrder) throw new Error('Source world has no captured acquisition chronology')
    const modernInsertions = _self.initialSpatialOrder.finish(_self.liveReferences, _self.startingInventory)
    _self.initialSpatialOrder = null
    _self._p_npcPlanningSourceOffset = actor => _self.sourceScreenOffset(actor)
    const sourceBloodBirths = _self.bloodBirths
    const hasSourcePose =
      _self.options.pcMotion ||
      _self._p_floatingSpeechConfig ||
      _self._p_sourceAttackInitialMetadata.size > 0 ||
      sourceBloodBirths ||
      dynamicFollowers.some(row => row.locomotion.standingAid !== undefined)
    _self._p_actorAnimationSourceAid = hasSourcePose
      ? actor => {
          const ai = _self.ais.get(actor.map.id!),
            aiWord = ai ? npcPlanningAiAid.call(ai, actor.sourcePath) : null,
            nativeWord = _self.sourceSpellWorld
              ? (peekAuthorityOriginalSourceAttackPose(_self.sourceSpellWorld, actor)?.currentAid ??
                pcGroundPeekAid.call(_self.sourceSpellWorld, actor) ??
                actorAnimationPeekAid.call(_self.sourceSpellWorld, actor) ??
                (sourceBloodBirths ? peekAuthorityCommittedBloodAid(sourceBloodBirths, actor) : null))
              : null
          if (aiWord !== null && nativeWord !== null)
            throw new Error('AI pose projection overlaps a Native current-word owner')
          return nativeWord ?? aiWord
        }
      : null
    _self.sourceGroundOrder = new AuthoritySourceGroundOrder({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      references: _self.liveReferences,
      ...(_self.sourceHistory ? { history: _self.sourceHistory } : { editor: _self.editorSpatialOrder! }),
      initialRows: _self.referenceSourceRows!,
      modernInsertions,
      sourceOffset: _self._p_npcPlanningSourceOffset,
      ...(_self._p_actorAnimationSourceAid ? { sourceCurrentAid: _self._p_actorAnimationSourceAid } : {}),
    })
    _self.draftGroundQueries = new AuthorityDraftGroundQueries({
      ownership: _self.ownership,
      references: _self.liveReferences,
      ground: _self.sourceGroundOrder,
      maps: _self.maps,
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
    })
    _self.spatialJournal = new AuthoritySpatialJournal({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      references: _self.liveReferences,
      order: _self.sourceGroundOrder,
    })
    _self.staticReferenceQueries = new AuthorityStaticReferenceQueries({
      references: _self.liveReferences,
      order: _self.sourceGroundOrder,
      currentMap: () => _self.mapId,
    })
  }
  if (actorMetadataNpcIds && !_self.sourceGroundOrder)
    throw new Error('Original nearby actors require native source ground order')
  if (_self.sourceGroundOrder) {
    _self.originalNearbyActors = new AuthorityOriginalNearbyActors({
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      player: _self.player,
      references: _self.liveReferences,
      ground: _self.sourceGroundOrder,
      scripts: _self.scripts,
    })
  }
  if (
    _self.draftGroundQueries &&
    _self.nativeContainerInventory &&
    _self.containerBirths &&
    _self.gold &&
    _self.nativeItemTransfers &&
    _self.itemDecay &&
    _self.itemBirthTerrains
  ) {
    _self.goldGroundTransfers = new AuthorityGoldGroundTransfers({
      ownership: _self.ownership,
      gold: _self.gold,
      containers: _self.containerBirths,
      inventory: _self.nativeContainerInventory,
      transfers: _self.nativeItemTransfers,
      decay: _self.itemDecay,
      queries: _self.draftGroundQueries,
      maps: _self.maps,
      terrainAt: (mapId, location) => _self.itemBirthTerrains!.terrainAt(mapId, location),
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      // Explicit local-authority execution policy; this is not an imported
      // native process-global multiplayer flag or a client mutation grant.
      executionFlags: () => 0,
    })
  }
  if (_self.goldGroundTransfers && _self.merchantInventoryHost)
    _self.nativeItemDrops = new AuthorityWholeItemDrop({
      ownership: _self.ownership,
      lifecycle: _self.items,
      merchant: _self.merchantInventoryHost,
      groundTransfers: _self.goldGroundTransfers,
      ...(_self.gold ? { gold: _self.gold } : {}),
      ...(daggerSources.size
        ? { removeEquippedDagger: (id, draft) => _self.equipment.stageDaggerRemoval(id, draft) }
        : {}),
      executionFlags: () => 0,
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      invokeDrop: (id, holderId, draft, invocation) => {
        const attachmentId = `${id}#5`,
          binding = draft.attachmentBinding(attachmentId)
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: 5,
              attacheeId: id,
              triggererId: holderId === _self.player.sourcePath ? _self.player.id : holderId,
              playerId: invocation.playerId ?? null,
            })
          : true
      },
    })
  if (originalContent && _self.namedItemTransfers && _self.nativeItemTransfers)
    _self.dialogueItemGifts = new AuthorityDialogueItemGifts({
      ownership: _self.ownership,
      namedTransfers: _self.namedItemTransfers,
      nativeTransfers: _self.nativeItemTransfers,
      lifecycle: _self.items,
      scripts: _self.scripts,
      ...(_self.goldGroundTransfers ? { ground: _self.goldGroundTransfers } : {}),
    })
  if (_self.containerBirths && _self.itemDecay)
    _self.junkPiles = new AuthorityJunkPileMaintenance({
      ownership: _self.ownership,
      containers: _self.containerBirths,
      lifecycle: _self.items,
      decay: _self.itemDecay,
      ...(_self.goldGroundTransfers ? { groundTransfers: _self.goldGroundTransfers } : {}),
      executionFlags: () => 0,
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      invokeDestroyHook: (id, draft, invocation) => {
        const attachmentId = `${id}#2`,
          binding = draft.attachmentBinding(attachmentId)
        return binding
          ? draft.invoke({
              scriptId: binding.scriptId,
              attachmentId,
              attachmentPoint: 2,
              attacheeId: id,
              triggererId: id,
              playerId: invocation.playerId ?? null,
            })
          : true
      },
    })
  if (_self.junkPiles && _self.nativeItemTransfers) _self.nativeItemTransfers.bindJunkPiles(_self.junkPiles)
  if (itemSpellExecution?.kind === 'source') {
    if (!_self.groundSources || !_self.calendar)
      throw new Error('Source map lighting requires original ground and calendar owners')
    _self.originalMapLighting = await loadOriginalMapLightingContent(
      await loadOptionalRules(_self.assetLoader, dataPath, 'rules/OriginalMapLighting.json', 65536),
      { readBytes: path => _self.assetLoader.loadFile(path) },
      { maps: _self.maps, sources: _self.groundSources },
    )
    if (!_self.originalMapLighting) throw new Error('Source spell execution requires recovered map lighting')
  }
  if (objectLightContent) {
    const manager = _self.world.entityManager as unknown as Manager,
      admission = assertOriginalObjectLightGeometry(
        objectLightContent,
        manager,
        _self.maps,
        _self.player,
        _self.originalMapLighting
          ? { content: _self.originalMapLighting, sources: _self.groundSources!, hour: _self.calendar!.hour() }
          : undefined,
      )
    _self.objectLightSeeds = new AuthorityObjectLightSeeds({
      content: objectLightContent,
      manager,
      maps: _self.maps,
      references: _self.liveReferences,
      ...(_self.referenceSourceRows ? { sourceRows: _self.referenceSourceRows } : {}),
      ...(startup ? { startupTemplates: startup.templates } : {}),
      ...(generatorContent ? { generatorContent } : {}),
      ...(_self.npcBirths ? { npcBirths: _self.npcBirths } : {}),
      ...(_self.itemBirths ? { itemBirths: _self.itemBirths } : {}),
      ...(_self.containerBirths ? { containerBirths: _self.containerBirths } : {}),
      ...(_self.gold ? { gold: _self.gold } : {}),
      ...(_self.projectileBirths ? { projectileBirths: _self.projectileBirths } : {}),
      ...(_self.bloodBirths ? { bloodBirths: _self.bloodBirths } : {}),
      ...(ownedObjectLightSeeds ? { owned: ownedObjectLightSeeds } : {}),
    })
    _self.objectLights = new AuthorityObjectLights({
      content: objectLightContent,
      manager,
      maps: _self.maps,
      player: _self.player,
      scripts: _self.scripts,
      initializeOwners: false,
      ambient: admission.ambient,
      ...(_self.options.pcMotion ? { completePopulationReviews: true } : {}),
      sourceOffset: actor => _self.sourceScreenOffset(actor),
    })
    const universe = _self.captureReferenceUniverse(),
      registry = manager.entities,
      references = _self.liveReferences.prepareUniverse(registry, universe)
    let initial: PreparedAuthoritySpatialMoves | undefined,
      started = false,
      publishing = false
    try {
      // Explicit modern bootstrap policy: admit the complete authenticated
      // initial population, then synchronize its unheld objects in registry
      // order. This is not a claim about the native game's bootstrap order.
      const lightOperations: ObjectLightPopulationOperation[] = []
      for (const { row, actor } of readAuthorityRuntimeReferenceCandidate(
        references.allocations,
        _self.liveReferences,
        manager,
        registry,
      )) {
        if (!row.active || !actor) continue
        lightOperations.push({ kind: 'admit', actor })
        if (!actor.base.flags.has('Inventory') && actor.item?.parent == null)
          lightOperations.push({
            kind: 'synchronize',
            actor,
            mapId: actor.map.id!,
            location: position(actor),
            offset: _self.ais.get(actor.map.id!)?.originalScreenOffset(actor.sourcePath) ?? [
              actor.base.offset?.x ?? 0,
              actor.base.offset?.y ?? 0,
            ],
          })
      }
      // Even this metadata-only population bootstrap replaces the reference
      // generation. Rebind the ground journal through the same candidate;
      // its existing links and insertion order remain unchanged.
      initial = _self.prepareReferenceWorldCommit(references, registry, {
        lightOperations,
        ...(_self.spatialJournal
          ? { links: _self.spatialJournal.prepare([], { allocations: references.allocations, registry }) }
          : {}),
      })
      initial.preflightApply()
      started = true
      initial.apply()
      publishing = true
      initial.publish()
    } catch (error) {
      if (started && !publishing) {
        initial!.preflightRollback()
        initial!.rollback()
      } else if (initial) initial.discard()
      else references.discard()
      throw error
    } finally {
      initial?.discard()
    }
  }
  if (itemSpellExecution?.kind !== 'source' && (_self.eyeCandyContent || _self.spellEyeCandyContent)) {
    _self.eyeCandyPool = new AuthorityEyeCandyPool({
      map: _self.map,
      epoch: () => _self.scriptEpoch,
      ...(_self.eyeCandyContent ? { script: _self.eyeCandyContent } : {}),
      ...(_self.spellEyeCandyContent ? { spell: _self.spellEyeCandyContent } : {}),
      assertDraft: draft => _self.scripts.engine.assertDraft(draft),
      actors: _self.resources.publicView().actors.map(actor => {
        const entity =
          actor.id === _self.player.id
            ? _self.player
            : authorityEntities(_self.map).find(row => row.sourcePath === actor.id)
        if (!entity) throw new Error('EyeCandy actor allocation is absent')
        return { id: actor.id, entity }
      }),
    })
    if (_self.eyeCandyContent)
      _self.scriptEyeCandy = new AuthorityScriptEyeCandy({ pool: _self.eyeCandyPool, content: _self.eyeCandyContent })
    if (_self.spellEyeCandyContent)
      _self.spellEyeCandy = new AuthoritySpellEyeCandy({ pool: _self.eyeCandyPool, content: _self.spellEyeCandyContent })
  }
  if (_self.itemSpellContent) {
    if (!_self.merchantInventoryHost || !_self.spellGoalContent)
      throw new Error('Original item spells require their genuine inventory and goal services')
    _self.originalSpellRuns = new AuthorityOriginalSpellRuns({
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      player: _self.player,
      references: _self.liveReferences,
      ownership: _self.ownership,
      merchant: _self.merchantInventoryHost,
      scripts: _self.scripts,
      resources: _self.resources,
      content: _self.itemSpellContent,
      ...(_self.itemSpellContent.definition(189) && _self.calendar && _self.itemBirthTerrains
        ? { timed: { calendar: _self.calendar, terrain: captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains) } }
        : {}),
    })
    if (itemSpellExecution) {
      if (!_self.spellEyeCandyContent) throw new Error('Item-spell execution requires its verified spell artwork')
      const manager = _self.world.entityManager as unknown as Manager
      if (itemSpellExecution.kind === 'owned' && !_self.objectLights)
        _self.ownedSpellLights = new AuthorityObjectLights({
          manager,
          maps: _self.maps,
          player: _self.player,
          scripts: _self.scripts,
          ownedEmpty: {
            profile: 'owned-five-empty-light-slots-v1',
            resources: _self.resources,
            bindings: [{ actor: _self.player, initialRenderWord: 0 }],
          },
        })
      const admission = {
        manager,
        map: _self.map,
        player: _self.player,
        scripts: _self.scripts,
        references: _self.liveReferences,
        resources: _self.resources,
      }
      const geometry = Object.freeze({
        mode: 'isometric' as const,
        origin: Object.freeze({ x: 0n, y: 0n }),
        limits: Object.freeze({
          x: BigInt(_self.map.height * Sector.Height),
          y: BigInt(_self.map.width * Sector.Width),
        }),
        zoom: 0,
      })
      if (itemSpellExecution.kind === 'source' && itemSpellExecution.admission !== 'native') {
        if (!_self.groundSources || !_self.editorSpellSourceBaseline)
          throw new Error('Editor source spell execution lost its captured initial suppliers')
        _self.originalSpellAdmission = new AuthorityEditorSpellAdmissionWorld({
          ...admission,
          doors: _self.doors,
          geometry,
          sources: _self.groundSources,
          baseline: _self.editorSpellSourceBaseline,
        })
        _self.editorSpellSourceBaseline.dispose()
        _self.editorSpellSourceBaseline = null
      } else {
        if (
          itemSpellExecution.kind === 'source' &&
          !(_self.sourceGroundOrder && _self.sourceHistory && _self.referenceSourceRows)
        )
          throw Object.assign(
            new Error(
              'Native source spell execution requires certified runtime aggregate ground history; editor worlds require an explicit editor execution profile',
            ),
            { code: 'UNSUPPORTED_SOURCE_SPELL_ADMISSION_WORLD' },
          )
        _self.originalSpellAdmission =
          _self.sourceGroundOrder && _self.sourceHistory && _self.referenceSourceRows
            ? new AuthorityOriginalSpellAdmissionWorld({
                ...admission,
                order: _self.sourceGroundOrder,
                history: _self.sourceHistory,
                initialRows: _self.referenceSourceRows,
                doors: _self.doors,
                geometry,
              })
            : new AuthorityOriginalSelfSpellAdmissionWorld(admission)
      }
      if (itemSpellExecution.kind === 'source') {
        const target = authorityEntities(_self.map).find(actor => actor.sourcePath === itemSpellExecution.targetId)
        if (_self.itemSpellContent.definition(150)?.range !== 2)
          throw new Error('Selected source Salve execution requires the verified native range2')
        if (
          !target ||
          !objectLightContent ||
          !_self.objectLights ||
          !_self.originalSocial ||
          !_self.originalCampaign ||
          !_self.originalCampaignContent ||
          !(
            _self.originalSpellAdmission instanceof AuthorityOriginalSpellAdmissionWorld ||
            _self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld
          )
        )
          throw new Error(
            'Source item-spell execution requires its genuine world, actor, campaign, light and admission services',
          )
        _self.sourceSpellWorld = new AuthorityOriginalSpellWorld({
          manager,
          map: _self.map,
          maps: _self.maps,
          player: _self.player,
          target,
          scripts: _self.scripts,
          resources: _self.resources,
          references: _self.liveReferences,
          ownership: _self.ownership,
          catalog: originalContent!.catalog,
          social: _self.originalSocial,
          progression: _self.progression,
          campaign: _self.originalCampaign,
          content: _self.originalCampaignContent,
          admission: _self.originalSpellAdmission,
          lightContent: objectLightContent,
          overlayLights: _self.objectLights,
          eyeCandyContent: _self.spellEyeCandyContent,
          ...(_self.options.pcMotion ? { pcMotion: _self.options.pcMotion } : {}),
          realtime: true,
          epoch: () => _self.scriptEpoch,
          retired: _self.itemSpellRetirementNotification(),
        })
        // A synchronous startup supplier may have stopped the server before
        // this newly constructed World was assigned to its real owner.
        if (_self.stopped) retireAuthorityOriginalPickupCounter(_self.sourceSpellWorld)
        _self.eyeCandyPool = _self.sourceSpellWorld.pool
        _self.spellEyeCandy = new AuthoritySpellEyeCandy({
          pool: _self.eyeCandyPool,
          content: _self.spellEyeCandyContent,
        })
      } else {
        if (
          !_self.spellEyeCandy ||
          !_self.combat.supported ||
          _self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld
        )
          throw new Error(
            'Owned item-spell execution requires authored combat and its owned/native admission service',
          )
        _self.ownedItemSpellBackend = new AuthorityOwnedItemSpellBackend({
          manager,
          map: _self.map,
          player: _self.player,
          scripts: _self.scripts,
          resources: _self.resources,
          combat: _self.combat,
          progression: _self.progression,
          ownership: _self.ownership,
          admission: _self.originalSpellAdmission,
          eyeCandy: _self.spellEyeCandy,
          overlayPool: _self.eyeCandyPool!,
          overlayLights: _self.objectLights ?? _self.ownedSpellLights!,
          spellStorage: itemSpellExecution.spellStorage,
          retired: _self.itemSpellRetirementNotification(),
        })
      }
      _self.originalSpellCasting = new AuthorityOriginalSpellCasting({
        manager,
        map: _self.map,
        player: _self.player,
        scripts: _self.scripts,
        runs: _self.originalSpellRuns,
        references: _self.liveReferences,
        content: _self.itemSpellContent,
        goals: _self.spellGoalContent,
        eyeCandy: _self.spellEyeCandyContent,
        backend: _self.itemSpellBackend!,
      })
      if (_self.sourceSpellWorld) sourceWorldBindCasting.call(_self.sourceSpellWorld, _self.originalSpellCasting)
      _self.publishedItemSpellInventoryContext = _self.itemSpellInventoryContext({
        resources: _self.resources.publicView(),
        combat: _self.combat.publicView(),
      })
      _self.publishedItemSpellActionContext = _self.itemSpellActionContext()
    }
  }
  // This explicit optional content remains inside the real startup capture.
  // Source6 has no declaration, so neither its captured records nor its final
  // identity changes. Loading clips does not enable a mutable PC AID owner.
  // v4 also names four death clips, each with four palettes and eight
  // rotations. Bound this asset manifest separately from small gameplay rules.
  const pcMotionDocument = await loadOptionalRules(
    _self.assetLoader,
    dataPath,
    'rules/OriginalPcMotion.json',
    1024 * 1024,
  )
  _self.assertWorldLoading()
  let pcMotionIdentity: string | null = null
  if (pcMotionDocument !== null) {
    if (!_self.sourceSpellWorld) throw new Error('Original PC motion content requires the selected source spell world')
    pcMotionIdentity = await _self.sourceSpellWorld.loadPcMotionContent(capture)
    _self.assertWorldLoading()
  }
  if (_self.options.pcMotion && (!pcMotionIdentity || !_self.pcMotionOwner))
    throw new Error('Controlled source PC Walk requires genuine editor source motion content and owner')
  let npcMotionIdentity: string | null = null
  if (_self.options.npcMotion?.profile === 'source-critter-motion-v1') {
    if (!originalContent || !objectLightContent)
      throw new Error('Generic NPC motion requires genuine Source content and lights')
    npcMotionIdentity = await _self.loadNpcMovementRoster(capture, originalContent.catalog, objectLightContent)
  } else if (_self.options.npcMotion) {
    if (
      !_self.options.pcMotion ||
      !_self.pcMotionOwner ||
      !_self.sourceSpellWorld ||
      !_self.groundSources ||
      !_self.liveReferences ||
      !objectLightContent ||
      !_self.objectLights ||
      !originalContent ||
      !(_self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld)
    )
      throw new Error(
        'Selected source NPC motion requires the genuine source editor, PC motion, inventory and light world',
      )
    const manager = _self.world.entityManager as unknown as Manager,
      actor = authorityEntities(_self.map).find(row => row.sourcePath === NPC_MOTION_SOURCE)
    if (!actor) throw new Error('Selected source NPC motion requires the exact loaded Lukan allocation')
    if (
      [..._self.ais.values()].some(ai =>
        AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === NPC_MOTION_SOURCE),
      )
    )
      throw new Error('Selected source NPC motion cannot share its actor with an existing AI movement owner')
    const reader = captureOriginalNpcMotionContentReader(capture, _self.assetLoader as unknown as AssetLoader)
    _self.npcMotionReader = reader
    let content: OriginalNpcMotionContent | undefined,
      inputs: AuthorityOriginalNpcMotionInputs | undefined,
      motion: AuthorityOriginalNpcMotion | undefined
    try {
      content = await loadOriginalNpcMotionContent({
        manager,
        map: _self.map,
        player: _self.player,
        actor,
        scripts: _self.scripts,
        catalog: originalContent.catalog,
        reader,
        lightContent: objectLightContent,
      })
      _self.assertWorldLoading()
      if (!_self.npcMotionSourceBaseline)
        throw new Error('Selected source NPC motion lost its pre-startup allocation proof')
      inputs = new AuthorityOriginalNpcMotionInputs({
        manager,
        map: _self.map,
        player: _self.player,
        scripts: _self.scripts,
        resources: _self.resources,
        ownership: _self.ownership,
        catalog: originalContent.catalog,
        groundSources: _self.groundSources,
        actorIds: Object.freeze([NPC_MOTION_SOURCE]),
        sourceBaseline: _self.npcMotionSourceBaseline,
      })
      _self.npcMotionSourceBaseline.dispose()
      _self.npcMotionSourceBaseline = null
      motion = new AuthorityOriginalNpcMotion({
        manager,
        maps: _self.maps,
        map: _self.map,
        player: _self.player,
        actor,
        scripts: _self.scripts,
        resources: _self.resources,
        references: _self.liveReferences,
        lights: _self.objectLights,
        catalog: originalContent.catalog,
        inputs,
        content,
      })
      npcWorldBind.call(_self.sourceSpellWorld, motion, inputs, actor)
      // SourceWorld owns these SAME semantic owners; the Server keeps only
      // their trusted alias and immutable content lifetime for bootstrap/stop.
      _self.npcMotionInputs = inputs
      _self.npcMotionActor = actor
      _self.npcMotionContent = content
      npcMotionIdentity = content.identity
      inputs = undefined
      motion = undefined
      content = undefined
    } catch (error) {
      motion?.dispose()
      inputs?.dispose()
      content?.dispose()
      reader.dispose()
      _self.npcMotionReader = null
      throw error
    }
  }
  if (_self._p_floatingSpeechConfig?.profile === 'source-lukan-literal-bubbles-v1') {
    if (
      _self.options.npcMotion ||
      _self.options.npcRun ||
      !_self.options.pcMotion ||
      !_self.pcMotionOwner ||
      !_self.sourceSpellWorld ||
      !_self.groundSources ||
      !_self.liveReferences ||
      !objectLightContent ||
      !_self.objectLights ||
      !originalContent ||
      !(_self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld)
    )
      throw new Error('Original speech turning requires the genuine Source actor-animation world')
    const manager = _self.world.entityManager as unknown as Manager,
      actor = authorityEntities(_self.map).find(row => row.sourcePath === NPC_MOTION_SOURCE)
    if (!actor || !_self.npcMotionSourceBaseline)
      throw new Error('Original speech turning lost its pre-startup actor allocation')
    if (
      [..._self.ais.values()].some(ai =>
        AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === actor.sourcePath),
      )
    )
      throw new Error('Original actor turning cannot share its current-word writer with hybrid movement')
    const reader = captureOriginalNpcMotionContentReader(capture, _self.assetLoader as unknown as AssetLoader)
    let content: OriginalNpcMotionContent | undefined, inputs: AuthorityOriginalNpcMotionInputs | undefined
    try {
      content = await loadOriginalNpcMotionContent({
        manager,
        map: _self.map,
        player: _self.player,
        actor,
        scripts: _self.scripts,
        catalog: originalContent.catalog,
        reader,
        lightContent: objectLightContent,
      })
      _self.assertWorldLoading()
      inputs = new AuthorityOriginalNpcMotionInputs({
        manager,
        map: _self.map,
        player: _self.player,
        scripts: _self.scripts,
        resources: _self.resources,
        ownership: _self.ownership,
        catalog: originalContent.catalog,
        groundSources: _self.groundSources,
        actorIds: Object.freeze([actor.sourcePath]),
        sourceBaseline: _self.npcMotionSourceBaseline,
      })
      _self.npcMotionSourceBaseline.dispose()
      _self.npcMotionSourceBaseline = null
      actorAnimationEnroll.call(_self.sourceSpellWorld, actor, inputs, content)
      _self.actorAnimationInputs = inputs
      _self.actorAnimationAssets.push(Object.freeze({ actor, content, reader }))
      inputs = undefined
      content = undefined
    } catch (error) {
      inputs?.dispose()
      content?.dispose()
      reader.dispose()
      throw error
    }
  }
  _self.contentIdentity = createHash('sha256')
    .update(capture.finish(_self.mapId))
    .update(_self.scripts.contentIdentity)
    .update(generatorContent?.identity ?? '')
    .update(calendarContent?.identity ?? '')
    .update(_self.originalCampaign?.definition.contentIdentity ?? '')
    .update(newspaperContent?.identity ?? '')
    .update(_self.writtenContent?.identity ?? '')
    .update(_self.writtenAssets?.identity ?? '')
    .update(_self.expertiseContent?.identity ?? '')
    .update(_self.inventoryRecipeContent?.identity ?? '')
    .update(_self.containerBirthContent?.identity ?? '')
    .update(_self.merchantBuyContent?.identity ?? '')
    .update(_self.itemBirthTerrains?.identity ?? '')
    .update(_self.groundSources?.identity ?? '')
    .update(_self.groundReferences?.identity ?? '')
    .update(_self.runtimeReferences?.identity ?? '')
    .update(_self.tileScripts?.identity ?? '')
    .update(_self.sectorScripts?.identity ?? '')
    .update(_self.positionTerrain?.identity ?? '')
    .update(_self.objectLights?.identity ?? '')
    .update(_self.townmaps?.identity ?? '')
    .update(jumpPointContent?.identity ?? '')
    .update(originalKeys?.identity ?? '')
    .update(originalKeyLifecycle?.identity ?? '')
    .update(_self.sectorSoundContent ? _self.soundSchemes!.identity : '')
    .digest('hex')
  _self.contentIdentity = createHash('sha256')
    .update(_self.contentIdentity)
    .update(_self.liveReferences.identity)
    .update(_self.sourceGroundOrder?.identity ?? '')
    .update(_self.objectDescriptions?.identity ?? '')
    .update(_self.selectedDetailText?.identity ?? '')
    .update(_self.selectedIcons?.identity ?? '')
    .update(ownedObjectLightSeeds?.identity ?? '')
    .update(_self.potionContent?.identity ?? '')
    .update(_self.ownedInventoryGeometry?.identity ?? '')
    .update(_self.eyeCandyContent?.identity ?? '')
    .update(_self.itemDecay?.contentIdentity ?? '')
    .update(_self.itemSpellContent?.identity ?? '')
    .update(_self.spellGoalContent?.identity ?? '')
    .update(_self.spellEyeCandyContent?.identity ?? '')
    .update(itemSpellExecution?.identity ?? '')
    .update(_self.itemSpellBackend?.policyIdentity ?? '')
    .update(_self.ownedSpellLights?.identity ?? '')
    .update(_self.originalMapLighting?.identity ?? '')
    .digest('hex')
  for (const content of _self._p_sourceAttackMotionContents.values())
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        content.profile === 'source17092-attack-motion-art-v1'
          ? 'source17092-attack-motion-content-v1'
          : 'source17208-attack-motion-content-v1',
      )
      .update(content.identity)
      .digest('hex')
  if (_self._p_nativeCombatPolicy)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self._p_nativeCombatPolicy.profile)
      .update(_self._p_nativeCombatPolicy.actorId)
      .digest('hex')
  if (_self._p_nativeCombatPolicy)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        'source-native-provoked-fighting-v2:game-clock250:original-focus:equipment:4AC6E0:4AC7B0:4AC910:idle2-yields',
      )
      .digest('hex')
  if (_self._p_sourceAttackTargetIdentity)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self._p_sourceAttackTargetIdentity)
      .digest('hex')
  if (_self._p_nativeCombatAiPolicy)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(JSON.stringify(_self._p_nativeCombatAiPolicy))
      .digest('hex')
  if (_self._p_weaponEyeCandyContent)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update('source-weapon-eye-candy-content-v1')
      .update(_self._p_weaponEyeCandyContent.identity)
      .digest('hex')
  if (daggerInventoryIdentity)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update('source-pc-mundane-dagger-v2')
      .update(daggerInventoryIdentity)
      .update(JSON.stringify(equipmentRules!.items))
      .digest('hex')
  if (_self.ammoBirthContent)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self.ammoBirthContent.identity)
      .digest('hex')
  if (_self.projectileBirthContent)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self.projectileBirthContent.identity)
      .digest('hex')
  if (_self.bloodBirthContent)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self.bloodBirthContent.identity)
      .update('source-blood-goal0-v2:explicit-scenery:common-clock:frame:decay24:destruction:rollback')
      .digest('hex')
  if (_self.projectileArtContent)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self.projectileArtContent.identity)
      .digest('hex')
  if (_self._p_nativeAmmoProfileAvailable())
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        'source-existing-pile-ammunition-native-v2:common216-not-found-or-run-bit80:fresh40:post-snapshot-owner-refresh:independent-motion-refused:no-append',
      )
      .digest('hex')
  if (_self._p_floatingSpeechConfig)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self._p_floatingSpeechConfig.identity)
      .digest('hex')
  if (_self._p_nativeCombatPolicy && _self.originalLockContent && _self.calendar)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(sourceObjectLocksIdentity(_self.originalLockContent, _self.calendar))
      .digest('hex')
  if (pcMotionIdentity !== null)
    _self.contentIdentity = createHash('sha256').update(_self.contentIdentity).update(pcMotionIdentity).digest('hex')
  if (_self._p_sourceNpcBodyDamageIds.size)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update('independent-npc-melee-dodge-v1')
      .update('independent-npc-electrical-shield-v1')
      .digest('hex')
  for (const { content } of _self.actorAnimationAssets)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update('original-actor-animation-v1')
      .update(content.identity)
      .digest('hex')
  if (_self.originalActorMetadata)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(_self.originalActorMetadata.contentIdentity)
      .digest('hex')
  if (_self.options.pcMotion)
    _self.contentIdentity = createHash('sha256').update(_self.contentIdentity).update(PC_WALK_POLICY).digest('hex')
  if (npcMotionIdentity !== null)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(npcMotionIdentity)
      .update(
        _self.options.npcMotion?.profile === 'source-critter-motion-v1'
          ? NPC_MOVEMENT_ROSTER_POLICY
          : NPC_MOTION_POLICY,
      )
      .digest('hex')
  if (_self.options.npcRun) {
    if (!originalContent) throw new Error('Source NPC run clock requires the captured source social catalog')
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        _self.options.npcMotion?.profile === 'source-critter-motion-v1'
          ? _self.prepareNpcMovementRoutes(originalContent.catalog)
          : _self.prepareNpcRunRoute(originalContent.catalog),
      )
      .digest('hex')
  }
  if (_self.options.npcAgenda)
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        'source-critter-recurring-agenda-v1:cold-event10:game-clock:source-targets:unimported-realtime-default-ai',
      )
      .digest('hex')
  if (_self.options.npcMotion && _self.sourceSpellWorld) {
    if (
      itemSpellExecution?.kind !== 'source' ||
      !originalContent ||
      _self.scriptEyeCandy ||
      _self.ownedItemSpellBackend ||
      !_self.options.pcMotion
    )
      throw new Error('NPC Source goal policy requires the finite fresh Source writer branch')
    const identity = 'fresh-source-finite-scenery-goals-muted-v1'
    _self.contentIdentity = createHash('sha256').update(_self.contentIdentity).update(identity).digest('hex')
    _self._p_npcRouteSourcePolicy = Object.freeze({
      identity,
      contentIdentity: _self.contentIdentity,
      catalog: originalContent.catalog,
      suppliers: Object.freeze(_self.npcRouteSourceSuppliers(originalContent.catalog)),
    })
    bindNpcRouteSourceServer(_self.sourceSpellWorld, _self)
    if (_self.npcRunRoute) bindAuthorityOriginalNpcRoutePlanningServer(_self.npcRunRoute, _self)
    for (const row of _self._p_npcMovementFactories) bindAuthorityOriginalNpcRoutePlanningServer(row.route, _self)
  }
  // Names are private presentation only. Text edits must not invalidate an
  // otherwise compatible ownership checkpoint, and never hot-reload rules.
  _self.itemDisplay = await loadItemDisplayCatalog(dataPath)
  _self.assertWorldLoading()
  // Notification is irreversible even if a local observer throws.
  const startupPublication = _self.startingInventoryPending
  _self.startingInventoryPending = null
  startupPublication?.publish()
  // The finite Source policy is already sealed; wait for actual startup
  // publication before capturing the quiescent Casting clock/cold Queue.
  // Attest the actual Source factory roles after startup publication. A
  // caller cannot substitute an independently constructed AI or spell world.
  if (
    itemSpellExecution?.kind === 'source' &&
    _self.options.pcMotion &&
    !_self.options.npcMotion &&
    !_self.options.npcRun &&
    _self.sourceSpellWorld &&
    _self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld &&
    _self.originalSpellCasting &&
    _self.eyeCandyPool &&
    _self.originalSocial &&
    _self.liveReferences &&
    originalContent &&
    (actorMetadataNpcIds || _self._p_floatingSpeechConfig?.profile === 'source-sogg-follower-bubbles-v1') &&
    _self.originalNearbyActors &&
    _self.sourceGroundOrder &&
    !_self.scriptEyeCandy &&
    !_self.ownedItemSpellBackend
  ) {
    _self._p_speechFacingOwners = Object.freeze({
      world: _self.sourceSpellWorld,
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      references: _self.liveReferences,
      social: _self.originalSocial,
      admission: _self.originalSpellAdmission,
      casting: _self.originalSpellCasting,
      pool: _self.eyeCandyPool,
      content: originalContent,
      nearby: _self.originalNearbyActors,
      ground: _self.sourceGroundOrder,
    })
  }
  if (
    _self.sourceSpellWorld &&
    _self.options.pcMotion &&
    _self.liveReferences &&
    _self.sourceGroundOrder &&
    _self.staticReferenceQueries
  ) {
    _self._p_sourceDialogueVicinityFactory = Object.freeze({
      world: _self.sourceSpellWorld,
      hostWorld: _self.world,
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      references: _self.liveReferences,
      ground: _self.sourceGroundOrder,
      queries: _self.staticReferenceQueries,
    })
  }
  if (
    _self.sourceSpellWorld &&
    _self.options.pcMotion &&
    _self.liveReferences &&
    _self.sourceGroundOrder &&
    _self.spatialJournal
  ) {
    const experienceSeeds = new Map<AuthorityEntity, OriginalNpcEquipmentContent>()
    for (const source of [
      _self._p_sourceNpcBodyMetadata,
      _self._p_npcEquipmentMetadata,
      _self._p_sourceAttackInitialMetadata,
      _self._p_sourceAttackTargetInitialMetadata,
    ])
      for (const [actor, metadata] of source) {
        const before = experienceSeeds.get(actor)
        npcPlanningCheck(
          !before || before.identity === metadata.identity,
          'Source experience metadata aliases differ',
        )
        assertOriginalNpcEquipmentContent(metadata, {
          sources: _self.groundSources!,
          manager: _self.world.entityManager as unknown as Manager,
          map: _self.map,
          actor,
        })
        if (!before) experienceSeeds.set(actor, metadata)
      }
    const experienceRows = Object.freeze(
      [...experienceSeeds]
        .sort((a, b) => (a[0].sourcePath < b[0].sourcePath ? -1 : a[0].sourcePath > b[0].sourcePath ? 1 : 0))
        .map(([actor, metadata]) => Object.freeze({ actor, metadata })),
    )
    _self._p_pcCombatFactory = Object.freeze({
      experienceSeeds: experienceRows,
      soundPresentation: 'server-muted-v1',
      world: _self.sourceSpellWorld,
      hostWorld: _self.world,
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      references: _self.liveReferences,
      ownership: _self.ownership,
      ground: _self.sourceGroundOrder,
      spatial: _self.spatialJournal,
      terrains: _self.itemBirthTerrains,
      terrain: _self.itemBirthTerrains ? captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains) : null,
    })
    ;(
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).bindAuthorityOriginalPcCombatServer(_self.sourceSpellWorld, _self)
  }
  // The declaration was captured in the initial loader window. Attest only
  // the genuine post-startup runtime identities here; this does not create a
  // Native owner, request an Attack, or borrow speech presentation policy.
  if ((sourceAttackFactoryApply(npcPlanningMapSize, _self._p_sourceAttackInitialMetadata, []) as number) > 0) {
    npcPlanningCheck(
      !_self._p_sourceAttackFactory &&
        !_self.stopped &&
        !_self.worldFault &&
        _self.sourceSpellWorld &&
        _self.originalSpellCasting &&
        _self.eyeCandyPool &&
        _self.liveReferences &&
        _self.sourceGroundOrder &&
        _self.originalSpellAdmission &&
        _self.doors &&
        _self.spatialJournal &&
        sourceAttackFactoryApply(ammoNativeWorldShared, _self.sourceSpellWorld, []) === true,
      'declared Source Attack inputs require the actual shared Source factory',
    )
    _self._p_sourceAttackFactoryWorld = _self.world
    npcPlanningCheck(
      _self.itemSpellContent && !_self._p_sourceAttackSpellContent,
      'initial Source spell content required',
    )
    assertOriginalItemSpellContent(_self.itemSpellContent)
    _self._p_sourceAttackSpellContent = _self.itemSpellContent
    _self._p_sourceAttackFactory = npcPlanningFreeze({
      world: _self.sourceSpellWorld,
      manager: _self.world.entityManager as unknown as Manager,
      maps: _self.maps,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      references: _self.liveReferences,
      casting: _self.originalSpellCasting,
      pool: _self.eyeCandyPool,
      ground: _self.sourceGroundOrder,
      spatial: _self.spatialJournal!,
      admission: _self.originalSpellAdmission!,
      doors: _self.doors,
    })
  }
  if (_self.options.npcRun?.profile === 'source-critter-scripted-movement-v1') _self.bindNpcMovementClocks()
  else if (_self.options.npcRun) _self.bindNpcRunClock()
  if (_self.actorAnimationAssets.some(row => row.kind !== 'native-impact' && row.kind !== 'source-defender'))
    actorAnimationBindServer.call(_self.sourceSpellWorld!, _self)
  if (_self._p_floatingSpeechConfig?.profile === 'source-lukan-literal-bubbles-v1') _self.resetOriginalFloatingSpeech()
  if (_self._p_npcHealingSource) {
    _self.contentIdentity = createHash('sha256')
      .update(_self.contentIdentity)
      .update(
        'source-npc17102-standalone-heal33-34-v2:sole-common216:near1:realtime:raw-zero-offset:modern-render-seed0:idle-checkpoint62:public-H-dialog9-fee-queue-v1',
      )
      .digest('hex')
    _self._p_bindNpcHealingQueue()
  }
  _self._p_bindNativeAmmoRuntime()
  if (_self.expertiseContent) {
    if (!_self.sourceSpellWorld || !_self.liveReferences)
      throw new Error('Expertise effects require the actual Source world and References')
    _self._p_expertiseEffects = new AuthorityOriginalExpertiseEffects({
      world: _self.sourceSpellWorld,
      scripts: _self.scripts,
      resources: _self.resources,
      ownership: _self.ownership,
      references: _self.liveReferences,
      content: _self.expertiseContent,
    })
  }
  if (_self._p_sourceAttackFactory) {
    npcPlanningCheck(
      originalContent &&
        _self.ammunition &&
        _self.groundSources &&
        _self.originalSocial &&
        _self.itemBirthTerrains &&
        _self._p_npcPlanningSourceOffset,
      'Source Attack planning requires actual initial world content',
    )
    _self._p_attackPlanningFactory = npcPlanningFreeze({
      dialogueQueries: _self.staticReferenceQueries,
      portalActions: _self.originalPortals,
      ammunition: _self.ammunition,
      projectiles: _self.projectileBirths,
      soundPresentation: 'server-muted-v1',
      queryExclusionMask: 3,
      attack: _self._p_sourceAttackFactory,
      ownership: _self.ownership,
      social: _self.originalSocial,
      sources: _self.groundSources,
      terrains: _self.itemBirthTerrains,
      tileScripts: _self.tileScripts,
      jumpPoints: jumpPointContent,
      terrain: captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains),
      options: _self.options,
      contentIdentity: _self.contentIdentity,
      scenerySuppliers: npcPlanningFreeze(attackScenerySuppliers(_self)),
      catalog: originalContent.catalog,
    })
  }
  // PC location planning owns its physical factory even when NPC metadata
  // is loaded. A Source attack declaration alone is not a Native runtime.
  if (
    _self._p_pcCombatFactory &&
    originalContent &&
    _self.originalSocial &&
    _self.groundSources &&
    _self.itemBirthTerrains &&
    _self.originalSpellCasting &&
    _self.eyeCandyPool &&
    _self.doors
  ) {
    _self._p_pcLocationPlanningFactory = npcPlanningFreeze({
      attack: npcPlanningFreeze({
        ..._self._p_pcCombatFactory,
        casting: _self.originalSpellCasting,
        pool: _self.eyeCandyPool,
        doors: _self.doors,
      }),
      portalActions: _self.originalPortals,
      soundPresentation: 'server-muted-v1',
      queryExclusionMask: 3,
      ownership: _self.ownership,
      social: _self.originalSocial,
      sources: _self.groundSources,
      terrains: _self.itemBirthTerrains,
      tileScripts: _self.tileScripts,
      jumpPoints: jumpPointContent,
      terrain: captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains),
      options: _self.options,
      contentIdentity: _self.contentIdentity,
      scenerySuppliers: npcPlanningFreeze(attackScenerySuppliers(_self)),
      catalog: originalContent.catalog,
    })
  }
  _self._p_bindNativeCombatRuntime()
  _self._p_bindSourceNpcResources()
  if (_self._p_sourceNpcBodyMetadata.size) {
    if (
      !_self._p_pcCombatFactory ||
      !_self.sourceSpellWorld ||
      !_self.ai ||
      !_self.originalSpellCasting ||
      !_self.eyeCandyPool ||
      !_self.originalSocial ||
      !_self.groundSources
    )
      throw Error('Independent NPC body services are unavailable')
    _self._p_sourceNpcBodyServices = Object.freeze({
      world: _self.sourceSpellWorld,
      ai: _self.ai,
      casting: _self.originalSpellCasting,
      pool: _self.eyeCandyPool,
      social: _self.originalSocial,
      sources: _self.groundSources,
    })
    if (
      !_self._p_nativeCombatRuntime &&
      _self.nativeItemDrops &&
      _self.objectLights &&
      _self.liveReferences &&
      _self.sourceGroundOrder
    ) {
      const token = Object.freeze({})
      _self._p_pcCorpseConstructing = token
      try {
        _self._p_pcCorpse = new AuthorityOriginalPcCorpse(_self, token)
      } finally {
        _self._p_pcCorpseConstructing = null
      }
    }
  }
  for (const asset of _self.actorAnimationAssets)
    if (asset.kind === 'source-defender')
      enrollAuthoritySourceNpcBody(
        _self.sourceSpellWorld!,
        _self,
        asset.actor,
        asset.content as import('../OriginalActorArtContent').OriginalNativeNpcArtContent,
      )
  if (
    _self.itemSpellContent?.definition(189) &&
    _self._p_expertiseEffects &&
    _self._p_sourceAttackFactory &&
    _self.sourceSpellWorld
  ) {
    const backend = ammoNativeApply(ammoNativeBackend, _self.sourceSpellWorld, []) as AuthorityOriginalItemSpellBackend
    bindAuthorityOriginalTimedSpellComponentServer(backend, _self)
  }
  _self._p_bindNpcDestruction()
  if (schematicContent) {
    if (
      !_self.sourceSpellWorld ||
      !_self._p_expertiseEffects ||
      !_self.itemBirths ||
      !_self.nativeItemTransfers ||
      !_self.merchantInventoryHost ||
      !_self.inventoryRecipeContent
    )
      throw new Error('Original schematics require the actual Source item services')
    _self._p_schematics = new AuthorityOriginalSchematics({
      world: _self.sourceSpellWorld,
      scripts: _self.scripts,
      ownership: _self.ownership,
      births: _self.itemBirths,
      lifecycle: _self.items,
      transfers: _self.nativeItemTransfers,
      ammunition: _self.ammunition,
      expertise: _self._p_expertiseEffects,
      merchant: _self.merchantInventoryHost,
      writtenStarts: _self._p_writtenStarts,
      inventory: _self.inventoryRecipeContent,
      content: schematicContent,
      display: _self.itemDisplay,
    })
  }
  if (
    _self.bloodBirths &&
    _self.sourceSpellWorld &&
    _self.sourceGroundOrder &&
    _self.spatialJournal &&
    _self.objectLights &&
    _self.liveReferences
  ) {
    _self._p_bloodAnimationServices = Object.freeze({
      owner: _self.bloodBirths,
      world: _self.sourceSpellWorld,
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      maps: _self.maps,
      player: _self.player,
      scripts: _self.scripts,
      references: _self.liveReferences,
      lights: _self.objectLights,
      ground: _self.sourceGroundOrder,
      spatial: _self.spatialJournal,
      calendar: _self.calendar,
      terrain: captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains!),
    })
    bindAuthorityOriginalBloodAnimationServer(_self.sourceSpellWorld, _self)
  }
  if (
    _self._p_nativeCombatRuntime &&
    _self.originalLockContent &&
    _self.groundSources &&
    _self.liveReferences &&
    _self.calendar
  ) {
    const world = _self._p_nativeCombatRuntime.world,
      content = _self.originalLockContent
    // Source Visual/prototype fields remain initial input. Actual Door
    // words belong to the existing shared World; other inanimate words are
    // immutable Source seeds until their defining artwork writer exists.
    const frame = (entity: AuthorityEntity, draft: ScriptTransactionDraft): number => {
      const source = readOriginalObjectLockSource(content, entity)
      if (!source) throw new Error('Actual Source lock artwork seed required')
      if (source.type === 'Portal' && _self.doors.sourcePortal(source.id, entity.map))
        return originalObjectArtFrame(readAuthorityOriginalScriptPortalAid(world, _self.scripts, source.id, draft))
      return originalObjectArtFrame(source.fields.currentAid.value)
    }
    _self.sourceObjectLocks = new AuthoritySourceObjectLocks({
      sources: _self.groundSources,
      content,
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      references: _self.liveReferences,
      calendar: _self.calendar,
      portalIsOpen: (entity, draft) => frame(entity, draft) !== 0,
      togglePortal: (entity, draft) =>
        toggleAuthorityOriginalScriptPortalFrames(world, _self.scripts, entity.sourcePath, draft),
      currentArtFrame: frame,
      decrementCurrentAid: () => {
        throw new Error('Source Container closing requires its defining current-AID, offset and redraw writers')
      },
    })
    _self.doors.bindSourceLocks(_self.sourceObjectLocks)
    _self.containers.bindSourceLocks(_self.sourceObjectLocks)
    _self.originalPortals?.bindSourceLocks(_self.sourceObjectLocks)
    _self._p_pcItemSkillFactory = Object.freeze({
      world,
      player: _self.player,
      locks: _self.sourceObjectLocks,
      content,
      calendar: _self.calendar,
      queries: _self.staticReferenceQueries,
    })
  }
  if (newspaperContent) {
    _self.originalNewspapers = new AuthorityOriginalNewspapers(
      newspaperContent,
      _self.scripts.engine,
      _self.originalCampaign!,
      _self.calendar!,
    )
    const initialize = _self.scripts.engine.prepareHostDraft(draft => _self.originalNewspapers!.initialize(draft))
    initialize.commit()
    initialize.flushEffects()
  }
  if (originalContent && _self.originalSocial && _self.itemSpellContent && dynamicFollowers.length) {
    _self._p_followerAi = new AuthorityOriginalFollowerAi({
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      maps: _self.maps,
      ais: _self.ais,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      social: _self.originalSocial,
      catalog: originalContent.catalog,
      followerIds: dynamicFollowers.map(row => row.objectId),
      standingArt: _self._p_followerStandingArt,
      canRun: id =>
        !_self.stopped &&
        !_self.worldFault &&
        !_self.paused &&
        !_self.checkpointBusy &&
        !_self.progression.creationRequired &&
        _self.scripts.canRunAi(id) &&
        _self.activeConversation?.targetId !== id &&
        _self.combat.canAct(id) &&
        !_self.sourceSpellWorld?.followerTurnActive(id),
    })
    if (
      _self.options.pcMotion &&
      !_self._p_nativeCombatPolicy &&
      !_self.options.npcMotion &&
      _self.actorAnimationAssets.every(row => row.kind === 'source-defender') &&
      _self._p_followerStandingArt.size &&
      _self.sourceSpellWorld
    ) {
      _self._p_followerAi.bindTurnWorld(_self.sourceSpellWorld, _self)
      for (const id of _self._p_followerStandingArt.keys()) {
        const row = _self.readFollowerTurnFactory(_self.sourceSpellWorld, _self._p_followerAi, id)
        _self.sourceSpellWorld.enrollFollowerRotation(_self, _self._p_followerAi, id)
        _self.actorAnimationAssets.push(Object.freeze({ kind: 'follower', actor: row.actor, content: row.content }))
      }
    }
  }
  if (_self._p_floatingSpeechConfig?.profile === 'source-sogg-follower-bubbles-v1') {
    if (
      !_self._p_followerAi ||
      !_self.sourceSpellWorld ||
      !_self.actorAnimationAssets.some(row => row.kind === 'follower')
    )
      throw Error('Follower speech requires its genuine queued Sogg owner')
    _self.resetOriginalFloatingSpeech()
  }
}
