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
  CHECKPOINT_FORMAT,
  CHECKPOINT_SCHEMA_VERSION,
  NPC_MOTION_SOURCE,
  actorAnimationSnapshot,
  checkpointError,
  npcPlanningDeref,
  readNativeCombatCheckpoint,
  readNpcMotionWorldCheckpoint,
  type CheckpointCandidate,
  type NativeCombatCheckpoint,
  type OriginalNpcMotionWorldCheckpoint,
} from './support'
import {
  readAuthorityServerPcCombatOwners,
  validateSourceNpcExperience,
} from '../AuthorityServer'

export function _m__p_validateWorldCheckpoint(_self: AuthorityServer, document: unknown): CheckpointCandidate {
  const nativeRuntime = _self._p_nativeCombatRuntime
  if (nativeRuntime) _self._p_nativeCombatCheckpoint()
  else {
    _self.projectileBirths?.assertCheckpointable()
    if (!_self._p_pcCombatFactory) _self.bloodBirths?.assertCheckpointable()
  }
  _self.assertHealthyWorld()
  if (!nativeRuntime) _self.pcCheckpointImage(true)
  _self.npcCheckpointImage()
  _self.npcMovementCheckpointImage()
  _self._p_npcHealingCheckpointImage()
  if (
    record(document) &&
    document.format === CHECKPOINT_FORMAT &&
    integer(document.version) &&
    document.version >= 1 &&
    document.version < 82
  )
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const checkpointKeys = [
    'format',
    'version',
    'rulesVersion',
    'mapId',
    'contentIdentity',
    'savedAt',
    'actor',
    'originalSchematics',
    'originalExpertiseEffects',
    'originalWrittenStarts',
    'originalNpcDestruction',
    'originalPcCorpse',
    'originalNpcCorpse',
    'doors',
    'ownership',
    'currency',
    'ammunition',
    'originalStartup',
    'originalGenerators',
    'originalItems',
    'originalContainers',
    'groundOrder',
    'sourceGroundOrder',
    'originalTileScripts',
    'originalSectorScripts',
    'objectTerrain',
    'objectReferences',
    'objectLights',
    'ownedSpellLights',
    'originalOverlayWords',
    'originalPcMotion',
    'originalNpcMotion',
    'originalNpcRun',
    'originalNpcMovement',
    'originalNpcAgenda',
    'originalNpcHealing',
    'originalNpcExperience',
    'originalActorAnimation',
    'originalAnimationScheduler',
    'originalNativeCombat',
    'originalActorMetadata',
    'townmaps',
    'originalCalendar',
    'originalCampaign',
    'originalItemDecay',
    'originalObjectLocks',
    'originalSpellRuns',
    'originalSpellCasting',
    'quests',
    'character',
    'equipment',
    'combat',
    'resources',
    'scripts',
    'ai',
    'originalSocial',
    ...(record(document) && Object.hasOwn(document, 'multiplayer') ? ['multiplayer'] : []),
    ...(record(document) && Object.hasOwn(document, 'actorStates') ? ['actorStates'] : []),
    ...(record(document) && Object.hasOwn(document, 'betaGameplay') ? ['betaGameplay'] : []),
  ]
  if (
    !exactKeys(document, checkpointKeys) ||
    typeof document.savedAt !== 'string' ||
    !Number.isFinite(Date.parse(document.savedAt)) ||
    new Date(document.savedAt).toISOString() !== document.savedAt ||
    !exactKeys(document.actor, ['id', 'location']) ||
    document.actor.id !== ACTOR_ID ||
    !validPosition(document.actor.location) ||
    typeof document.contentIdentity !== 'string' ||
    !/^[a-f0-9]{64}$/.test(document.contentIdentity)
  ) {
    throw checkpointError('CHECKPOINT_INVALID')
  }
  let multiplayerGuests: CheckpointCandidate['multiplayerGuests']
  let actorStatesCheckpoint: CheckpointCandidate['actorStatesCheckpoint']
  if (record(document) && Object.hasOwn(document, 'actorStates')) {
    const probe = new ActorSessionStateStore()
    try {
      probe.fromCheckpoint(document.actorStates)
    } catch {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    actorStatesCheckpoint = probe.toCheckpoint()
  }
  let betaGameplayCheckpoint: CheckpointCandidate['betaGameplayCheckpoint']
  if (record(document) && Object.hasOwn(document, 'betaGameplay')) {
    const probeStore = new ActorSessionStateStore()
    const probeRuntime = new BetaGameplayRuntime(probeStore, _self.hostPolicy.maxPlayers > 1, {
      initialMapId: _self.mapId,
    })
    try {
      probeRuntime.fromCheckpoint(document.betaGameplay)
    } catch {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    betaGameplayCheckpoint = probeRuntime.toCheckpoint()
  }
  if (Object.hasOwn(document, 'multiplayer')) {
    const mp = document.multiplayer
    if (!record(mp) || !exactKeys(mp, ['guests']) || !Array.isArray(mp.guests) || mp.guests.length > 16) {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    const seenPlayers = new Set<string>(),
      seenActors = new Set<string>()
    const validatedGuests: {
      readonly playerId: string
      readonly actorId: string
      readonly displayName: string
      readonly mapId: string
      readonly location: readonly [number, number]
      readonly resumeToken: string
    }[] = []
    for (const row of mp.guests) {
      if (
        !record(row) ||
        !exactKeys(row, ['playerId', 'actorId', 'displayName', 'mapId', 'location', 'resumeToken']) ||
        typeof row.playerId !== 'string' ||
        !row.playerId ||
        row.playerId === 'owner' ||
        seenPlayers.has(row.playerId) ||
        typeof row.actorId !== 'string' ||
        !/^pc-\d+$/.test(row.actorId) ||
        seenActors.has(row.actorId) ||
        typeof row.displayName !== 'string' ||
        !row.displayName ||
        row.displayName.length > 32 ||
        typeof row.mapId !== 'string' ||
        !_self.maps.has(row.mapId) ||
        !validPosition(row.location) ||
        typeof row.resumeToken !== 'string' ||
        row.resumeToken.length < 32
      ) {
        throw checkpointError('CHECKPOINT_INVALID')
      }
      seenPlayers.add(row.playerId)
      seenActors.add(row.actorId)
      validatedGuests.push(
        Object.freeze({
          playerId: row.playerId,
          actorId: row.actorId,
          displayName: row.displayName,
          mapId: row.mapId,
          location: Object.freeze([row.location[0], row.location[1]] as const),
          resumeToken: row.resumeToken,
        }),
      )
    }
    multiplayerGuests = Object.freeze(validatedGuests)
  }
  if (
    document.format !== CHECKPOINT_FORMAT ||
    document.version !== CHECKPOINT_SCHEMA_VERSION ||
    document.rulesVersion !== RULES_VERSION ||
    document.contentIdentity !== _self.contentIdentity ||
    typeof document.mapId !== 'string' ||
    !_self.maps.has(document.mapId)
  ) {
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  }
  const candidateMap = _self.maps.get(document.mapId as string)!
  const corpseSaved = readOriginalPcCorpseCheckpoint(document.originalPcCorpse)
  if (corpseSaved && !_self._p_pcCorpse) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const npcDestructionSaved = readOriginalNpcDestructionCheckpoint(document.originalNpcDestruction)
  if (!!npcDestructionSaved !== !!_self._p_npcDestruction) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const npcCorpseSaved = readOriginalNpcCorpseCheckpoint(document.originalNpcCorpse)
  if (npcDestructionSaved) {
    const members = _self._p_npcDestructionRoleValues().actors,
      ids = new Set(npcDestructionSaved.actors.map(row => row.actorId))
    if (npcDestructionSaved.actors.some(row => !members.some(member => member.actor.sourcePath === row.actorId)))
      throw checkpointError('CHECKPOINT_INVALID')
    // Placement reads the saved lifetime, including revival on rewind. This
    // scoped map is derived from authenticated Source allocations, never a
    // caller-supplied capability or a mutation of current collision flags.
    _self._p_checkpointNpcLifetimeFlags = new Map(
      members.map(({ actor }) => [
        actor,
        ids.has(actor.sourcePath) ||
          (npcCorpseSaved?.actorId === actor.sourcePath && npcCorpseSaved.destroyed === true),
      ]),
    )
  }
  if (npcCorpseSaved && !_self._p_npcCorpse) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const nativeField = Object.getOwnPropertyDescriptor(document, 'originalNativeCombat')
  if (!nativeField || !Object.hasOwn(nativeField, 'value')) throw checkpointError('CHECKPOINT_INVALID')
  if (Boolean(nativeRuntime) !== (nativeField.value !== null)) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const experienceField = Object.getOwnPropertyDescriptor(document, 'originalNpcExperience')
  if (!experienceField || !Object.hasOwn(experienceField, 'value')) throw checkpointError('CHECKPOINT_INVALID')
  const experienceImage = _self.sourceSpellWorld
    ? validateSourceNpcExperience(_self.sourceSpellWorld, experienceField.value)
    : null
  if (!_self.sourceSpellWorld && experienceField.value !== null) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  let nativeSaved: NativeCombatCheckpoint | null = null
  if (nativeRuntime) {
    nativeSaved = readNativeCombatCheckpoint(nativeField.value)
    if (
      candidateMap !== _self.map ||
      nativeSaved.image.sourceActorId !== nativeRuntime.actor.sourcePath ||
      nativeSaved.image.playerId !== _self.player.sourcePath ||
      nativeSaved.image.pcMotion.mapId !== candidateMap.id ||
      nativeSaved.image.pcMotion.location[0] !== document.actor.location[0] ||
      nativeSaved.image.pcMotion.location[1] !== document.actor.location[1] ||
      document.originalPcMotion !== null ||
      document.originalAnimationScheduler !== null
    )
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  }
  if (_self._p_npcHealingQueue && candidateMap !== _self.map) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const pcMapRestore = _self._p_supportsNativeTempleMap(_self.map) && _self._p_supportsNativeTempleMap(candidateMap)
  if (
    _self.options.pcMotion
      ? (candidateMap !== _self.map && !pcMapRestore) || (!nativeSaved && document.originalPcMotion === null)
      : document.originalPcMotion !== null
  )
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const sourcePcSaved =
    _self.options.pcMotion && !nativeSaved ? readOriginalPcMotionWorldCheckpoint(document.originalPcMotion) : null
  const standaloneSaved = sourcePcSaved?.version === 4 ? sourcePcSaved : null,
    savedPcDeath = nativeSaved?.image.pcDeath ?? standaloneSaved?.death ?? null
  if (
    standaloneSaved &&
    (!_self._p_pcCombatFactory ||
      !_self._p_pcCorpse ||
      Boolean(_self.bloodBirths) !== (standaloneSaved.bloodBodies !== null))
  )
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const deathTimers =
    nativeSaved?.image ??
    (standaloneSaved
      ? {
          pcDeath: standaloneSaved.death,
          npcDeath: null,
          blood: standaloneSaved.blood,
          bloodBodies: standaloneSaved.bloodBodies,
        }
      : null)
  const npcField = Object.getOwnPropertyDescriptor(document, 'originalNpcMotion')
  if (!npcField || !Object.hasOwn(npcField, 'value')) throw checkpointError('CHECKPOINT_INVALID')
  const runField = Object.getOwnPropertyDescriptor(document, 'originalNpcRun')
  if (!runField || !Object.hasOwn(runField, 'value')) throw checkpointError('CHECKPOINT_INVALID')
  const genericMovement = _self.options.npcMotion?.profile === 'source-critter-motion-v1'
  let movementImage: OriginalNpcMovementSnapshot | null = null,
    runImage: ReturnType<typeof readOriginalNpcRunSharedSnapshot> | null = null,
    npcImage: OriginalNpcMotionWorldCheckpoint | null = null
  try {
    if (genericMovement) {
      if (npcField.value !== null || runField.value !== null) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
      movementImage = readOriginalNpcMovementSnapshot(document.originalNpcMovement)
    } else {
      if (document.originalNpcMovement !== null) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
      runImage = runField.value === null ? null : readOriginalNpcRunSharedSnapshot(runField.value)
      npcImage = _self.options.npcMotion ? readNpcMotionWorldCheckpoint(npcField.value, runImage !== null) : null
    }
  } catch (error) {
    throw checkpointError('CHECKPOINT_INVALID', error)
  }
  if (movementImage) {
    if (movementImage.actors.length !== _self._p_npcMovementDeclared.length)
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    for (let i = 0; i < movementImage.actors.length; i++) {
      const row = movementImage.actors[i]!,
        owner = _self._p_npcMovementRuntime[i]
      if (
        !owner ||
        row.sourcePath !== _self._p_npcMovementDeclared[i] ||
        row.sourcePath !== owner.actor.sourcePath ||
        row.motion.contentIdentity !== owner.content.identity ||
        row.motion.mapId !== candidateMap.id ||
        row.run === null
      )
        throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
  }
  if (runImage && !npcImage) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  if ((!_self.options.npcMotion && npcField.value !== null) || (npcImage && npcImage.actor.mapId !== candidateMap.id))
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  if (
    _self.actorAnimationAssets.length
      ? document.originalActorAnimation === null
      : document.originalActorAnimation !== null
  )
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  for (const asset of _self.actorAnimationAssets)
    if (asset.kind === 'native-impact') {
      if (!_self._p_sourceAttackFactory || !nativeSaved || !nativeRuntime)
        throw checkpointError('CHECKPOINT_INCOMPATIBLE')
      // World authenticates saved damage FX after the actual Native payload
      // and restored Reference candidates join the same Source generation.
    }
  if (
    !nativeSaved &&
    (_self.sourceSpellWorld
      ? document.originalAnimationScheduler === null
      : document.originalAnimationScheduler !== null)
  )
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const doors = _self.doors.validateCheckpoint(document.doors)
  if (doors.code !== undefined) throw checkpointError('CHECKPOINT_INVALID')
  let ownership,
    quests,
    progression,
    equipment,
    combat,
    scripts,
    worldAi,
    equipmentFlags: import('../OriginalConversationState').OriginalSocialNpcEquipmentRestore | undefined,
    gold: ReturnType<AuthorityGold['prepareRestore']> | undefined
  let ammunition: PreparedAuthorityAmmoRestore | undefined, ammoWeight: AuthorityAmmoRestoreWeightContext | undefined
  let ammoChange: AuthorityAmmoSavedChange | undefined,
    ammoChanged = false
  let groundOrder: ReturnType<OwnedGroundOrder['prepareRestore']> | undefined
  let resources: PreparedAuthorityResources | undefined
  let corpseRestore: PreparedAuthoritySpatialMoves | undefined,
    npcCorpseRestore: PreparedAuthoritySpatialMoves | undefined,
    npcDestructionRestore: PreparedAuthoritySpatialMoves | undefined
  let tileScripts: PreparedScriptParticipant | undefined
  let sectorScripts: PreparedScriptParticipant | undefined
  let townmaps: PreparedScriptParticipant | undefined
  let critterTerrain: PreparedScriptParticipant | undefined
  let objectReferences: PreparedAuthoritySpatialMoves | undefined
  let npcHealing: PreparedAuthoritySpatialMoves | undefined
  let pendingReferences: PreparedRuntimeReferences | undefined,
    pendingReferenceLinks: PreparedAuthoritySpatialMoves | undefined
  let calendar: PreparedOriginalCalendar | undefined
  let itemDecay: PreparedScriptParticipant | undefined, sourceObjectLocks: PreparedScriptParticipant | undefined
  let originalActorMetadata: PreparedOriginalActorMetadata | undefined
  let originalSchematics: PreparedScriptParticipant | undefined,
    writtenStarts: PreparedOriginalWrittenStarts | undefined,
    expertiseEffects: PreparedOriginalExpertiseEffects | undefined
  let spellRuns: PreparedAuthorityOriginalSpellRunRestore | undefined,
    spellCasting: PreparedScriptParticipant | undefined
  let sourceSpellRestore: ReturnType<AuthorityOriginalSpellWorld['prepareRestore']> | undefined
  let originalNpcAgenda: PreparedAuthorityOriginalNpcAgendaRestore | undefined
  let ownedSpellLights: PreparedScriptParticipant | undefined
  let campaign: PreparedScriptParticipant | undefined,
    originalQuestIds: readonly number[] = []
  let campaignSnapshot: ReturnType<OriginalCampaignState['validateCheckpoint']> | undefined
  let npcResources: PreparedNpcBirthResources | undefined,
    npcBirths: PreparedNpcBirthWorld | undefined,
    registration: ReturnType<Manager['prepareStagedEntities']> | undefined
  let goldResources: ReturnType<AuthorityGold['stageRestore']> | undefined
  let itemResources: PreparedItemBirthRestoreResources | undefined, itemBirths: PreparedItemBirthRestore | undefined
  let containerResources: PreparedContainerBirthRestoreResources | undefined,
    containerBirths: PreparedContainerBirthRestore | undefined
  let bloodResources: PreparedBloodBirthRestoreResources | undefined, blood: PreparedBloodBirthRestore | undefined
  let projectileResources: PreparedProjectileBirthRestoreResources | undefined,
    projectiles: PreparedProjectileBirthRestore | undefined,
    nativePlacement: PreparedPartyPlacement | undefined
  let social: readonly PreparedScriptParticipant[] = [],
    conversations: PreparedScriptParticipant | undefined
  let candidateParty: ReturnType<OriginalConversationState['snapshot']>['party'] | undefined
  let npcMotionPlacement: CheckpointCandidate['npcMotionPlacement']
  const npcMotionPlacements: Readonly<{
    actor: AuthorityEntity
    map: AuthorityMap
    location: Position
    offset: Position
  }>[] = []
  const candidateNpcMaps = new Map<string, AuthorityMap | null>()
  const candidateNpcs = new Map<string, Position>()
  const sectors = new AuthoritySectorPlacement()
  try {
    _self.inventoryRecipePrototypes?.assertCurrent()
    if (_self.ammunition) {
      ammoChange = prepareAuthorityAmmoSavedChange(_self.ammunition, document.ammunition)
      ammoChanged = readAuthorityAmmoSavedChange(_self.ammunition, ammoChange)
    } else if (document.ammunition !== null) throw new Error('Unexpected ammunition checkpoint')
    if (_self.originalActorMetadata)
      originalActorMetadata = _self.originalActorMetadata.prepareRestore(document.originalActorMetadata)
    else if (document.originalActorMetadata !== null) throw new Error('Unexpected original actor metadata checkpoint')
    if (_self.townmaps) townmaps = _self.townmaps.prepareRestore(document.townmaps)
    else if (document.townmaps !== null) throw new Error('Unexpected townmap checkpoint')
    if (_self.tileScripts) tileScripts = _self.tileScripts.prepareRestore(document.originalTileScripts)
    else if (document.originalTileScripts !== null) throw new Error('Unexpected tile script checkpoint')
    if (_self.sectorScripts) sectorScripts = _self.sectorScripts.prepareRestore(document.originalSectorScripts)
    else if (document.originalSectorScripts !== null) throw new Error('Unexpected sector script checkpoint')
    if (_self.startingInventory) _self.startingInventory.validateCheckpoint(document.originalStartup)
    else if (document.originalStartup !== null) throw new Error('Unexpected original startup checkpoint')
    if (_self.calendar) {
      if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs))
        throw new Error('Missing calendar game clock')
      calendar = _self.calendar.prepareRestore(document.originalCalendar, document.scripts.engine.clockMs)
    } else if (document.originalCalendar !== null) throw new Error('Unexpected original calendar checkpoint')
    if (_self.originalCampaign) {
      if (!calendar) throw new Error('Missing original campaign calendar')
      // These detached counts are only a consistency witness. The complete
      // ordered progression candidate is validated before any restore applies.
      const skillPoints = _self.progression.skillRules
        ? {
            skillPoints: [
              {
                playerId: _self.player.id,
                points: readCharacterSkillsState(
                  record(document.character) ? document.character.skills : undefined,
                ).points.slice(0, 12),
              },
            ],
          }
        : undefined
      const snapshot = _self.originalCampaign.validateCheckpoint(
        document.originalCampaign,
        calendar.candidate,
        skillPoints,
      )
      for (const player of snapshot.players) {
        const baseline = _self.originalCampaign.definition.players.find(initial => initial.id === player.id)!
        // Progression owns rank bits; only the controlled PC's apprentice
        // tier may differ. Controlled alignment is checked below against
        // the fully validated ordered quest-award history.
        if (
          (player.id !== _self.player.id && player.alignment !== baseline.alignment) ||
          player.skills.some(
            (packed, index) =>
              (packed & ~0xff) !== (baseline.skills[index] & ~0xff) ||
              ((packed & 0xc0) !== (baseline.skills[index] & 0xc0) &&
                (player.id !== _self.player.id || ((packed >>> 6) & 3) > 1)),
          )
        )
          throw new Error('Unreviewed saved original alignment or training')
      }
      originalQuestIds = Object.freeze(
        snapshot.players
          .find(player => player.id === _self.player.id)!
          .quests.filter(quest => quest.rewarded)
          .map(quest => quest.id),
      )
      campaignSnapshot = snapshot
    } else if (document.originalCampaign !== null) throw new Error('Unexpected original campaign checkpoint')
    if (_self.npcBirths) {
      if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs))
        throw new Error('Missing generator game clock')
      npcResources = _self.npcBirths.stageRestore(document.originalGenerators, document.scripts.engine.clockMs)
    } else if (document.originalGenerators !== null) throw new Error('Unexpected original generator checkpoint')
    if (_self.containerBirths)
      containerResources = _self.containerBirths.stageRestore(document.originalContainers, document.ownership)
    else if (document.originalContainers !== null) throw new Error('Unexpected original Container birth checkpoint')
    if (_self.itemBirths)
      itemResources = _self.itemBirths.stageRestore(
        document.originalItems,
        document.ownership,
        record(document.scripts) && record(document.scripts.engine) ? document.scripts.engine.attachments : undefined,
      )
    else if (document.originalItems !== null) throw new Error('Unexpected original item birth checkpoint')
    if (_self.gold) goldResources = _self.gold.stageRestore(document.currency, document.ownership)
    else if (document.currency !== null) throw new Error('Unexpected currency checkpoint')
    if (nativeSaved) {
      if (!nativeRuntime || !_self.projectileBirths)
        throw new Error('Native body restoration requires its actual startup owner')
      projectileResources = stageAuthorityProjectileBirthRestore(
        _self.projectileBirths,
        nativeSaved.image.projectileBodies,
      )
    }
    if (deathTimers) {
      if (Boolean(_self.bloodBirths) !== (deathTimers.bloodBodies !== null))
        throw new Error('Blood body catalog presence differs')
      if (_self.bloodBirths)
        bloodResources = stageAuthorityBloodBirthRestore(_self.bloodBirths, deathTimers.bloodBodies)
    } else if (_self.bloodBirths && _self._p_isStandalonePcDead()) {
      const live = snapshotAuthorityBloodBodies(_self.bloodBirths)
      if (live.bodies.length)
        bloodResources = stageAuthorityBloodBirthRestore(_self.bloodBirths, { ...live, nextSequence: 1, bodies: [] })
    }
    if (_self._p_npcEquipment) {
      if (_self._p_npcEquipmentRestoreToken || _self._p_npcEquipmentRestoreSnapshot !== undefined)
        throw new Error('NPC equipment checkpoint already reserved')
      _self._p_npcEquipmentRestoreMovement = movementImage ?? null
      _self._p_npcEquipmentRestoreSnapshot = document.ownership
      _self._p_npcEquipmentRestoreToken = prepareAuthorityOriginalNpcEquipmentOwnershipRestore(
        _self._p_npcEquipment,
        document.ownership,
      )
    }
    if (
      npcResources ||
      containerResources ||
      itemResources ||
      goldResources ||
      projectileResources ||
      bloodResources
    ) {
      const allocations = [
        ...(npcResources?.allocations ?? []),
        ...(containerResources?.allocations ?? []),
        ...(itemResources?.allocations ?? []),
        ...(goldResources?.allocations ?? []),
        ...(projectileResources?.allocations ?? []),
        ...(bloodResources?.allocations ?? []),
      ]
      registration =
        _self.itemTransactions?.prepareRegistration(allocations) ??
        _self.world.entityManager.prepareStagedEntities(allocations)
      npcBirths = npcResources?.prepare(registration, sectors)
      containerBirths = containerResources?.prepare(registration, sectors, npcBirths?.universe)
      itemBirths = itemResources?.prepare(registration, sectors, containerBirths?.universe ?? npcBirths?.universe)
      gold = goldResources?.prepare(
        sectors,
        itemBirths?.universe ?? containerBirths?.universe ?? npcBirths?.universe,
        registration,
        _self._p_npcEquipment && _self._p_npcEquipmentRestoreToken
          ? { owner: _self._p_npcEquipment, token: _self._p_npcEquipmentRestoreToken }
          : undefined,
        npcBirths?.universe,
        ammoChanged,
      )
      projectiles = projectileResources?.prepare(registration)
      blood = bloodResources?.prepare(registration)
    }
    const universe = gold?.universe ?? itemBirths?.universe ?? containerBirths?.universe ?? npcBirths?.universe
    if (_self._p_schematics) originalSchematics = _self._p_schematics.prepareRestore(document.originalSchematics)
    else if (document.originalSchematics !== null) throw new Error('Unexpected schematic knowledge')
    if (!_self._p_expertiseEffects && document.originalExpertiseEffects !== null)
      throw new Error('Unexpected expertise state')
    if (_self._p_writtenStarts)
      writtenStarts = _self._p_writtenStarts.prepareRestore(document.originalWrittenStarts, registration, universe)
    else if (document.originalWrittenStarts !== null) throw new Error('Unexpected original Written state')
    const referenceUniverse = _self.captureReferenceUniverse({
      ...(registration ? { registration } : {}),
      ...(universe ? { ownershipUniverse: universe } : {}),
      ...(projectiles ? { projectileRestore: projectiles.lineage } : {}),
      ...(blood ? { bloodRestore: blood.lineage } : {}),
      ...(gold ? { goldOwnershipUniverse: gold.universe } : {}),
      ...(npcBirths ? { npcOwnershipUniverse: npcBirths.universe } : {}),
    })
    try {
      const registry =
        registration?.entityRegistry ?? (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
      pendingReferences = _self.liveReferences!.prepareRestore(
        document.objectReferences,
        registry,
        referenceUniverse,
        registration,
      )
      objectReferences = pendingReferences
      try {
        if (_self.sourceGroundOrder)
          pendingReferenceLinks = _self.sourceGroundOrder.prepareRestore(document.sourceGroundOrder, {
            allocations: pendingReferences.allocations,
            registry,
          })
        else {
          if (document.sourceGroundOrder !== null) throw new Error('Unexpected original source ground checkpoint')
        }
      } catch (error) {
        pendingReferences.discard()
        throw error
      }
    } catch (error) {
      referenceUniverse.dispose()
      throw error
    }
    ownership =
      gold?.ownership ??
      (_self._p_npcEquipment && _self._p_npcEquipmentRestoreToken
        ? prepareInventoryOriginalNpcEquipmentRestore(
            _self.ownership,
            _self._p_npcEquipment,
            _self._p_npcEquipmentRestoreToken,
            document.ownership,
            sectors,
            universe,
          )
        : _self.ownership.validateCheckpoint(document.ownership, sectors, universe))
    if (_self.ammunition) {
      if (!registration || !universe || !ownership.terrainFlags || !pendingReferences || !ammoChange)
        throw new Error('Saved Ammo requires actual registration, final Ownership universe, terrain and References')
      ammunition = _self.ammunition.prepareRestore(document.ammunition, {
        registration,
        registry: registration.entityRegistry,
        ownership: ownership.terrainFlags,
        references: pendingReferences.allocations,
        universe,
        ...(npcBirths ? { npcOwnershipUniverse: npcBirths.universe } : {}),
        ...(itemBirths ? { itemBirths } : {}),
        savedChange: ammoChange,
      })
      if (!ammunition.weightView) throw new Error('Saved Ammo did not retain its prepared weight capability')
      ammoWeight = Object.freeze({ owner: _self.ammunition, view: ammunition.weightView })
    }
    if (_self._p_npcEquipmentRestoreToken) _self._p_npcEquipmentRestoreTransaction = ownership
    critterTerrain = _self.critterTerrainState!.prepareRestore(document.objectTerrain, registration, {
      ...(npcBirths ? { omittedFutureNpcs: npcBirths.omittedFutureTerrain } : {}),
      ...(itemBirths ? { omittedFutureItems: itemBirths.omittedFutureTerrain } : {}),
      ...(containerBirths ? { omittedFutureContainers: containerBirths.omittedFutureTerrain } : {}),
      ...(gold ? { omittedFutureGold: gold.omittedFutureTerrain } : {}),
      ...(blood && _self.bloodBirths
        ? { omittedFutureBlood: { owner: _self.bloodBirths, restore: blood.lineage } }
        : {}),
      ...(projectiles && _self.projectileBirths
        ? { omittedFutureProjectiles: { owner: _self.projectileBirths, restore: projectiles.lineage } }
        : {}),
      ...(ownership.terrainFlags ? { ownershipFlags: ownership.terrainFlags } : {}),
    })
    if (_self.groundOrder)
      groundOrder = _self.groundOrder.prepareRestore(
        document.groundOrder,
        document.ownership as unknown as OwnershipSnapshot,
        registration?.entityRegistry ?? (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>),
      )
    else if (document.groundOrder !== null) throw new Error('Unexpected ordered ground checkpoint')
    if (_self._p_fatigueQueueRestorePending) throw new Error('Fatigue checkpoint restore is already being prepared')
    if (_self._p_bloodQueueRestore) throw new Error('Blood checkpoint attachment restore is already being prepared')
    if (deathTimers)
      _self._p_bloodQueueRestore = Object.freeze({
        image: deathTimers,
        pcCorpse: corpseSaved,
        npcCorpse: npcCorpseSaved,
        ...(blood ? { body: blood } : {}),
        ...(registration ? { registration } : {}),
      })
    _self._p_fatigueQueueRestorePending = true
    _self._p_itemSlotRestoreUniverse = itemBirths?.universe ?? null
    try {
      scripts = _self.scripts.prepareRestore(
        document.scripts,
        gold || itemBirths || containerBirths
          ? id => {
              const owner = containerBirths?.getObject(id)
              if (owner !== undefined) return owner
              const item = itemBirths?.getObject(id)
              if (item !== undefined) return item
              const candidate = gold?.getObject(id)
              return candidate === undefined ? _self.scripts.engine.host.getObject(id) : candidate
            }
          : undefined,
        npcBirths?.scripts,
      )
    } finally {
      _self._p_fatigueQueueRestorePending = false
      _self._p_bloodQueueRestore = null
      _self._p_itemSlotRestoreUniverse = null
    }
    if (
      nativeSaved?.image.pcMotion.profile === 'selected-source-pc16086-native-checkpoint-v1' &&
      nativeSaved.image.pcMotion.frameStartGameMs > scripts.transaction.candidate.clockMs
    )
      throw new Error('Saved PC motion starts after its actual saved game clock')
    if (_self.sourceObjectLocks)
      sourceObjectLocks = _self.sourceObjectLocks.prepareRestore(
        document.originalObjectLocks,
        scripts.transaction.candidate,
      )
    else if (
      document.originalObjectLocks !== null ||
      scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-object-lock')
    )
      throw new Error('Unexpected Source lock checkpoint')
    if (_self._p_npcAgenda) {
      if (_self._p_npcAgendaRestoreToken || _self._p_npcAgendaRestoreSnapshot !== undefined)
        throw new Error('Source NPC agenda restore already reserved')
      _self._p_npcAgendaRestoreSnapshot = document.originalNpcAgenda
      _self._p_npcAgendaRestoreClock = scripts.transaction.candidate.clockMs
      const prepared = prepareAuthorityOriginalNpcAgendaRestore(
        _self._p_npcAgenda,
        document.originalNpcAgenda,
        scripts.transaction.candidate.clockMs,
      )
      _self._p_npcAgendaRestoreToken = prepared.token
      originalNpcAgenda = prepared.transaction
      _self._p_npcAgendaRestoreTransaction = originalNpcAgenda
    } else if (document.originalNpcAgenda !== null) throw new Error('Unexpected Source NPC agenda checkpoint')
    if (_self.originalNewspapers) _self.originalNewspapers.validateQueue(scripts.transaction.candidate)
    else if (scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-newspaper'))
      throw new Error('Unexpected newspaper publication checkpoint')
    if (
      !_self.originalSpellRuns &&
      scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-spell')
    )
      throw Error('Original spell timer checkpoint requires its actual run lifetime owner')
    if (_self.stockRefresh) _self.stockRefresh.validateQueue(scripts.transaction.candidate)
    if (
      scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-resting') &&
      (!_self.calendar || readAuthorityResourceActor(_self.resources, _self.player).profile !== 'original-pc64')
    )
      throw new Error('Unexpected original Resting checkpoint')
    if (_self.itemDecay) {
      _self.itemDecay.validateQueue(scripts.transaction.candidate, universe?.records)
      itemDecay = _self.itemDecay.prepareRestore(document.originalItemDecay)
    } else if (
      document.originalItemDecay !== null ||
      scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-item-decay')
    )
      throw new Error('Unexpected original item-decay checkpoint')
    if (_self.originalSocial) {
      const rows = (document.ownership as ReturnType<InventoryOwnership['checkpointStates']>).destroyed
      const removedNpcHolders = new Set(
        rows
          .map(row => (universe?.records ?? _self.ownership.items).get(row.id)?.initialOwner)
          .filter((id): id is string => !!id && _self.ownership.owners.get(id)?.entity.base.type === 'Npc'),
      )
      const prepared = _self.originalSocial.prepareRestore(
        document.originalSocial,
        _self.originalSocial.checkpointCheckWield(removedNpcHolders),
        npcBirths?.socialUniverse,
      )
      social = prepared.participants
      candidateParty = prepared.party
      equipmentFlags = prepared.equipmentFlags
      if (npcBirths)
        conversations = _self.prepareNpcConversations?.(npcBirths, scripts.transaction.candidate.attachments)
    } else if (document.originalSocial !== null) throw new Error('Unexpected original social checkpoint')
    // The headless facade refines real ECS entities into the reviewed
    // authority shapes; the Gold service has validated this exact universe.
    const registeredGold = gold?.registration.entityRegistry as unknown as
      | ReadonlyMap<string, AuthorityEntity>
      | undefined
    const itemRegistry = itemBirths
      ? reviewItemAiRegistry(registration!.entityRegistry, _self.itemBirths!, universe!)
      : undefined
    const containerRegistry = containerBirths
      ? reviewContainerAiRegistry(registration!.entityRegistry, _self.containerBirths!, _self.ownership, universe!)
      : undefined
    const projectileRegistry = projectiles
      ? reviewProjectileAiRegistry(
          registration!.entityRegistry,
          _self.projectileBirths!,
          projectiles.lineage,
          _self.world.entityManager as unknown as Manager,
          _self.maps,
        )
      : undefined
    const bloodRegistry = blood
      ? reviewBloodAiRegistry(
          registration!.entityRegistry,
          _self.bloodBirths!,
          blood.lineage,
          _self.world.entityManager as unknown as Manager,
          _self.maps,
        )
      : undefined
    worldAi = AuthorityAi.prepareWorldRestore(
      _self.ais,
      document.ai,
      scripts.transaction.candidate.clockMs,
      candidateParty,
      npcBirths ? undefined : registeredGold,
      npcBirths?.aiRegistry,
      itemRegistry,
      containerRegistry,
      projectileRegistry,
      bloodRegistry,
    )
    for (const [mapId, prepared] of worldAi.byMap)
      for (const [id, point] of prepared.positions) {
        candidateNpcs.set(id, point)
        candidateNpcMaps.set(id, _self.maps.get(mapId)!)
      }
    if (nativeSaved && nativeRuntime) {
      const id = nativeRuntime.actor.sourcePath,
        point = Object.freeze([
          nativeSaved.image.actorWords.location.high,
          nativeSaved.image.actorWords.location.low,
        ]) as Position
      if (candidateNpcs.has(id) || nativeRuntime.actor.map !== _self.map)
        throw new Error('Native combat actor cannot share an AI placement owner')
      candidateNpcs.set(id, point)
      candidateNpcMaps.set(id, candidateMap)
    }
    if (npcImage) {
      const actor = _self.npcMotionActor,
        registry = registration?.entityRegistry ?? _self.world.entityManager.entities,
        point = npcImage.actor.location,
        off = { ...scripts.transaction.candidate.off, ...npcBirths?.off }
      if (
        !actor ||
        actor !== _self.npcMotionActor ||
        actor.base.type !== 'Npc' ||
        actor.sourcePath !== NPC_MOTION_SOURCE ||
        actor.map !== _self.map ||
        (checkpointOwnedRegistryMetadata(registry)
          ? checkpointOwnedRegistryGet<string, unknown>(registry, actor.id)
          : Map.prototype.get.call(registry, actor.id)) !== actor ||
        candidateNpcs.has(actor.sourcePath) ||
        candidateNpcMaps.has(actor.sourcePath) ||
        (off[actor.sourcePath] ?? actor.base.flags.has('Off'))
      )
        throw checkpointError('CHECKPOINT_INVALID')
      const offset =
        npcImage.motion.profile === 'selected-source-npc17106-queued-motion-checkpoint-v1'
          ? npcImage.motion.locomotion.screenOffset
          : [0, 0]
      npcMotionPlacement = Object.freeze({
        actor,
        map: candidateMap,
        location: Object.freeze([...point]) as Position,
        offset: Object.freeze([...offset]) as Position,
      })
      candidateNpcs.set(actor.sourcePath, npcMotionPlacement.location)
      candidateNpcMaps.set(actor.sourcePath, candidateMap)
    }
    if (movementImage) {
      const registry = registration?.entityRegistry ?? _self.world.entityManager.entities,
        off = { ...scripts.transaction.candidate.off, ...npcBirths?.off }
      for (const saved of movementImage.actors) {
        const owner = _self._p_npcMovementRuntime.find(row => row.actor.sourcePath === saved.sourcePath),
          actor = owner?.actor,
          point = saved.motion.location
        if (
          !owner ||
          !actor ||
          actor.map !== _self.map ||
          actor.base.type !== 'Npc' ||
          (checkpointOwnedRegistryMetadata(registry)
            ? checkpointOwnedRegistryGet<string, unknown>(registry, actor.id)
            : Map.prototype.get.call(registry, actor.id)) !== actor ||
          candidateNpcs.has(saved.sourcePath) ||
          candidateNpcMaps.has(saved.sourcePath) ||
          (off[saved.sourcePath] ?? actor.base.flags.has('Off'))
        )
          throw checkpointError('CHECKPOINT_INVALID')
        const offset = 'locomotion' in saved.motion ? saved.motion.locomotion.screenOffset : [0, 0],
          placement = Object.freeze({
            actor,
            map: candidateMap,
            location: Object.freeze([...point]) as Position,
            offset: Object.freeze([...offset]) as Position,
          })
        npcMotionPlacements.push(placement)
        candidateNpcs.set(saved.sourcePath, placement.location)
        candidateNpcMaps.set(saved.sourcePath, candidateMap)
      }
    }
    quests = _self.conversations.validateCheckpoint(document.quests)
    const encounters = _self.combat.checkpointEncounters(document.combat)
    const character = _self.progression.checkpointCandidate(
      document.character,
      document.quests,
      encounters,
      originalQuestIds,
    )
    if (campaignSnapshot) {
      const player = campaignSnapshot.players.find(row => row.id === _self.player.id)!,
        baseline = _self.originalCampaign!.definition.players.find(row => row.id === _self.player.id)!,
        apprentice = player.skills.some(
          (packed, index) => (packed & 0xc0) !== (baseline.skills[index] & 0xc0) && ((packed >>> 6) & 3) === 1,
        )
      // Native clamps each completion in order; summing rewards or sorting
      // quest IDs changes results near the bounds. XP awards coerced to
      // other-completed/botched do not run4C4E60's alignment branch.
      const completed = new Set(player.quests.filter(quest => quest.state === 4).map(quest => quest.id))
      let expectedAlignment = baseline.alignment
      for (const event of character?.history ?? [])
        if (event.kind === 'original-quest' && completed.has(event.questId)) {
          const quest = _self.originalCampaign!.definition.quests.find(quest => quest.id === event.questId)
          if (!quest) throw new Error('Missing original alignment quest definition')
          expectedAlignment = originalQuestAlignment(expectedAlignment, quest.alignmentAdjustment).alignment
        }
      if (player.alignment !== expectedAlignment)
        throw new Error('Saved original alignment disagrees with ordered quest rewards')
      if (apprentice) {
        const content = _self.originalCampaignContent
        if (
          !character ||
          character.creation ||
          !_self.originalSocial ||
          !content ||
          content.contentIdentity !== _self.originalCampaign!.definition.contentIdentity
        )
          throw new Error('Missing saved original apprentice source profile')
        // Authenticate the actual neutral Source/effect owner, then use the
        // fully replayed SAVED progression candidate for its governing stats.
        // Current live ranks/attributes may legitimately differ on rewind.
        _self.originalSocial.campaignPrimaryStats()
        const primary = ATTRIBUTE_IDS.map(id => character.attributes[id])
        for (let skill = 0; skill < player.skills.length; skill++) {
          const packed = player.skills[skill]!
          if (
            (packed & 0xc0) !== (baseline.skills[skill]! & 0xc0) &&
            ((packed >>> 6) & 3) === 1 &&
            originalCampaignBasicSkill(content, player.id, skill, packed, primary) < 1
          )
            throw new Error('Unreviewed saved original apprentice prerequisites')
        }
      }
      campaign = _self.originalCampaign!.prepareRestore(
        campaignSnapshot,
        calendar!.candidate,
        character?.skills
          ? { skillPoints: [{ playerId: _self.player.id, points: character.skills.points.slice(0, 12) }] }
          : undefined,
      )
    }
    const combatPositions = new Map<string, Position>(
      [..._self.map.entityManager.entities.values()]
        .filter(entity => entity.base.type === 'Npc')
        .map(entity => [entity.sourcePath, [entity.base.location.x, entity.base.location.y]]),
    )
    for (const [id, point] of candidateNpcs) combatPositions.set(id, point)
    combatPositions.set(ACTOR_ID, document.actor.location)
    if (nativeSaved?.image.npcDeath) {
      if (!nativeRuntime || _self._p_npcDeathResourceRestore)
        throw new Error('Native NPC death Resource restore is already reserved')
      _self._p_npcDeathResourceRestore = Object.freeze({
        runtime: nativeRuntime,
        raw: document.resources,
        clockMs: scripts.transaction.candidate.clockMs,
        character,
        npcDeath: nativeSaved.image.npcDeath,
        pcDeath: nativeSaved.image.pcDeath,
      })
      try {
        resources = prepareAuthorityResourceNativeNpcDeathRestore(
          _self.resources,
          nativeRuntime.world,
          document.resources,
          scripts.transaction.candidate.clockMs,
          character,
        )
      } finally {
        _self._p_npcDeathResourceRestore = null
      }
    } else if (savedPcDeath) {
      if (!_self.sourceSpellWorld || _self._p_pcDeathResourceRestore)
        throw new Error('PC death Resource restore requires its unreserved Source World')
      _self._p_pcDeathResourceRestore = Object.freeze({
        runtime: nativeRuntime,
        raw: document.resources,
        clockMs: scripts.transaction.candidate.clockMs,
        character,
        death: savedPcDeath,
      })
      try {
        resources = prepareAuthorityResourceNativePcDeathRestore(
          _self.resources,
          _self.sourceSpellWorld,
          document.resources,
          scripts.transaction.candidate.clockMs,
          character,
        )
      } finally {
        _self._p_pcDeathResourceRestore = null
      }
    } else if (nativeSaved) {
      if (!nativeRuntime || _self._p_pcUnconsciousResourceRestore)
        throw new Error('Native unconsciousness Resource restore is reserved')
      _self._p_pcUnconsciousResourceRestore = Object.freeze({
        runtime: nativeRuntime,
        raw: document.resources,
        clockMs: scripts.transaction.candidate.clockMs,
        character,
        image: nativeSaved.image,
      })
      try {
        resources = (
          require('../AuthorityResources') as typeof import('../AuthorityResources')
        ).prepareAuthorityResourceNativePcUnconsciousRestore(
          _self.resources,
          nativeRuntime.world,
          document.resources,
          scripts.transaction.candidate.clockMs,
          character,
        )
      } finally {
        _self._p_pcUnconsciousResourceRestore = null
      }
    } else
      resources = _self.resources.prepareRestore(document.resources, scripts.transaction.candidate.clockMs, character)
    if (_self._p_expertiseEffects)
      expertiseEffects = _self._p_expertiseEffects.prepareRestore(document.originalExpertiseEffects, resources)
    const fatigueEvents = scripts.transaction.candidate.scheduled.flatMap(call =>
      call.event?.kind === 'original-fatigue' ? [{ dueMs: call.dueMs, event: call.event }] : [],
    )
    _self._p_validateFatigueEvents(fatigueEvents, actor =>
      readAuthorityResourceActor(_self.resources, actor, undefined, resources),
    )
    const restingEvents = scripts.transaction.candidate.scheduled.flatMap(call =>
      call.event?.kind === 'original-resting' ? [{ dueMs: call.dueMs, event: call.event }] : [],
    )
    _self._p_validateRestingEvents(restingEvents, actor =>
      readAuthorityResourceActor(_self.resources, actor, undefined, resources),
    )
    if (deathTimers)
      _self._p_validateNativeBloodTimers(
        deathTimers,
        scripts.transaction.candidate,
        corpseSaved !== null,
        npcCorpseSaved !== null,
      )
    combat = _self.combat.prepareRestore(
      document.combat,
      scripts.transaction.candidate.clockMs,
      combatPositions,
      character,
      new Map([[ACTOR_ID, candidateMap], ...[...candidateNpcMaps].map(([id, map]) => [id, map!] as const)]),
      resources,
    )
    progression = prepareOwnWrites(
      _self.progression.checkpointWrites(document.character, document.quests, encounters, originalQuestIds),
    )
    const equipmentRestore =
      _self._p_npcEquipment && _self._p_npcEquipmentRestoreToken
        ? { owner: _self._p_npcEquipment, token: _self._p_npcEquipmentRestoreToken }
        : undefined
    equipment = _self.equipment.prepareRestore(
      document.equipment,
      document.ownership,
      character,
      universe,
      equipmentRestore,
      ammoWeight ? ownership.terrainFlags : undefined,
    )
    _self.ownership.validateCheckpointWeight(
      document.ownership,
      _self.progression.checkpointCarryCapacity(document.character, document.quests, encounters, originalQuestIds),
      universe,
      equipmentRestore,
      ammoWeight,
    )
    const [x, y] = document.actor.location
    // Native440700 forces critter bypass (flags OR5). A genuine restored
    // Source mover can therefore share the controlled PC's tile, including
    // mid-step with a nonzero screen offset. Keep ordinary AI occupancy
    // strict; the actual Native image/Source/placement joins are checked below.
    const nativePlayerOverlapActor = nativeSaved && nativeRuntime ? nativeRuntime.actor.sourcePath : undefined
    if (
      x < 0 ||
      y < 0 ||
      x >= candidateMap.width * Sector.Width ||
      y >= candidateMap.height * Sector.Height ||
      _self.checkpointLocationBlocked(
        x,
        y,
        doors.candidate,
        { ...scripts.transaction.candidate.off, ...npcBirths?.off },
        candidateNpcs,
        nativePlayerOverlapActor,
        combat.lifeById,
        candidateMap,
        candidateNpcMaps,
        npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>,
        nativeSaved || (sourcePcSaved && 'stance' in sourcePcSaved)
          ? { poses: new Map(), flags: new Map(), nativePlayer: _self.player }
          : undefined,
      )
    )
      throw checkpointError('CHECKPOINT_INVALID')
    if (nativeSaved && nativeRuntime) {
      const point = candidateNpcs.get(nativeRuntime.actor.sourcePath)!,
        poses = new Map<AuthorityEntity, AuthoritySpatialPose>(
          (ownership.objectPoses ?? []).map(row => [row.actor, row.pose]),
        ),
        flags = new Map<AuthorityEntity, AuthorityEntity['base']['flags']>(),
        registry = registration!.entityRegistry
      if (ownership.terrainFlags)
        for (const row of readOwnershipTerrainFlags(
          ownership.terrainFlags,
          _self.world.entityManager as unknown as Manager,
          registry,
        ).rows)
          flags.set(row.entity as unknown as AuthorityEntity, row.after)
      if (
        point[0] < 0 ||
        point[1] < 0 ||
        point[0] >= candidateMap.width * Sector.Width ||
        point[1] >= candidateMap.height * Sector.Height ||
        _self.checkpointLocationBlocked(
          point[0],
          point[1],
          doors.candidate,
          { ...scripts.transaction.candidate.off, ...npcBirths?.off },
          candidateNpcs,
          nativeRuntime.actor.sourcePath,
          combat.lifeById,
          candidateMap,
          candidateNpcMaps,
          registry as unknown as ReadonlyMap<string, AuthorityEntity>,
          { poses, flags, nativeActor: nativeRuntime.actor },
        )
      )
        throw checkpointError('CHECKPOINT_INVALID')
      nativePlacement = _self.prepareNativeCheckpointPlacement(
        candidateMap,
        document.actor.location,
        worldAi,
        nativeRuntime.actor,
        point,
        sectors,
      )
    }
    if (npcMotionPlacement) {
      const registry = registration?.entityRegistry ?? _self.world.entityManager.entities,
        poses = new Map<AuthorityEntity, AuthoritySpatialPose>(
          (ownership.objectPoses ?? []).map(row => [row.actor, row.pose]),
        ),
        flags = new Map<AuthorityEntity, AuthorityEntity['base']['flags']>()
      if (ownership.terrainFlags)
        for (const row of readOwnershipTerrainFlags(
          ownership.terrainFlags,
          _self.world.entityManager as unknown as Manager,
          registry as unknown as ReadonlyMap<string, Entity>,
        ).rows)
          flags.set(row.entity as unknown as AuthorityEntity, row.after)
      const [nx, ny] = npcMotionPlacement.location
      if (
        nx < 0 ||
        ny < 0 ||
        nx >= candidateMap.width * Sector.Width ||
        ny >= candidateMap.height * Sector.Height ||
        (nx === x && ny === y) ||
        _self.checkpointLocationBlocked(
          nx,
          ny,
          doors.candidate,
          { ...scripts.transaction.candidate.off, ...npcBirths?.off },
          candidateNpcs,
          npcMotionPlacement.actor.sourcePath,
          combat.lifeById,
          candidateMap,
          candidateNpcMaps,
          registry as unknown as ReadonlyMap<string, AuthorityEntity>,
          { poses, flags },
        )
      )
        throw checkpointError('CHECKPOINT_INVALID')
    }
    if (npcMotionPlacements.length) {
      const registry = registration?.entityRegistry ?? _self.world.entityManager.entities,
        poses = new Map<AuthorityEntity, AuthoritySpatialPose>(
          (ownership.objectPoses ?? []).map(row => [row.actor, row.pose]),
        ),
        flags = new Map<AuthorityEntity, AuthorityEntity['base']['flags']>()
      if (ownership.terrainFlags)
        for (const row of readOwnershipTerrainFlags(
          ownership.terrainFlags,
          _self.world.entityManager as unknown as Manager,
          registry as unknown as ReadonlyMap<string, Entity>,
        ).rows)
          flags.set(row.entity as unknown as AuthorityEntity, row.after)
      for (const row of npcMotionPlacements) {
        const [nx, ny] = row.location
        if (
          nx < 0 ||
          ny < 0 ||
          nx >= candidateMap.width * Sector.Width ||
          ny >= candidateMap.height * Sector.Height ||
          (nx === x && ny === y) ||
          _self.checkpointLocationBlocked(
            nx,
            ny,
            doors.candidate,
            { ...scripts.transaction.candidate.off, ...npcBirths?.off },
            candidateNpcs,
            row.actor.sourcePath,
            combat.lifeById,
            candidateMap,
            candidateNpcMaps,
            registry as unknown as ReadonlyMap<string, AuthorityEntity>,
            { poses, flags },
          )
        )
          throw checkpointError('CHECKPOINT_INVALID')
      }
    }
    for (const [id, prepared] of worldAi.byMap)
      _self.validateAiPlacements(
        _self.maps.get(id)!,
        prepared,
        scripts,
        combat,
        doors.candidate,
        candidateMap,
        document.actor.location,
        candidateNpcs,
        candidateNpcMaps,
        npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>,
        npcBirths?.off,
      )
    if (!_self.objectLights && document.objectLights !== null)
      throw new Error('Unexpected original object light checkpoint')
    if (_self.originalMapLighting) {
      if (!calendar) throw new Error('Original map lighting checkpoint requires the canonical calendar')
      const expected = _self.originalMapLighting.colors(
          candidateMap.id!,
          [Math.floor(x / Sector.Width), Math.floor(y / Sector.Height)],
          originalDateTimeHour({ days: calendar.candidate.days, milliseconds: calendar.candidate.milliseconds }),
        ),
        image = document.objectLights,
        pair = record(image) ? Object.getOwnPropertyDescriptor(image, 'ambient') : undefined,
        colors: unknown = pair && Object.hasOwn(pair, 'value') ? pair.value : undefined,
        indoor = record(colors) ? Object.getOwnPropertyDescriptor(colors, 'indoor') : undefined,
        outdoor = record(colors) ? Object.getOwnPropertyDescriptor(colors, 'outdoor') : undefined
      if (
        !indoor ||
        !outdoor ||
        !Object.hasOwn(indoor, 'value') ||
        !Object.hasOwn(outdoor, 'value') ||
        indoor.value !== expected.indoor ||
        outdoor.value !== expected.outdoor
      )
        throw new Error('Saved object ambient differs from the canonical map, sector or hour')
    }
    const registry =
        registration?.entityRegistry ?? (_self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>),
      placements = new Map<AuthorityEntity, AuthoritySpatialPose>(
        (ownership.objectPoses ?? []).map(row => [row.actor, row.pose]),
      )
    const bySource = new Map(
      [...registry.values()].map(actor => [actor.sourcePath, actor as unknown as AuthorityEntity]),
    )
    // Physical Source motion owns this offset; Base.offset is immutable
    // retail input. Derived Ground/light candidates must join the same pose
    // which the actual Motion restore participant installs below.
    const playerOffset: AuthoritySpatialPose['offset'] =
      nativeSaved?.image.pcMotion.profile === 'selected-source-pc16086-native-checkpoint-v1'
        ? nativeSaved.image.pcMotion.screenOffset
        : (sourcePcSaved?.motion.screenOffset ?? [_self.player.base.offset?.x ?? 0, _self.player.base.offset?.y ?? 0])
    placements.set(_self.player, { map: candidateMap, location: document.actor.location, offset: playerOffset })
    for (const [mapId, prepared] of worldAi.byMap)
      for (const [id, location] of prepared.positions) {
        const actor = bySource.get(id)
        if (!actor || !prepared.screenOffsets?.has(id))
          throw new Error('Saved NPC light pose has no validated AI candidate')
        placements.set(actor, { map: _self.maps.get(mapId)!, location, offset: prepared.screenOffsets.get(id)! })
      }
    if (npcMotionPlacement)
      placements.set(npcMotionPlacement.actor, {
        map: npcMotionPlacement.map,
        location: npcMotionPlacement.location,
        offset: npcMotionPlacement.offset,
      })
    for (const row of npcMotionPlacements)
      placements.set(row.actor, { map: row.map, location: row.location, offset: row.offset })
    if (nativeSaved && nativeRuntime)
      placements.set(nativeRuntime.actor, {
        map: candidateMap,
        location: candidateNpcs.get(nativeRuntime.actor.sourcePath)!,
        offset: nativeSaved.image.actorWords.screenOffset,
      })
    if (_self.actorAnimationAssets.length) {
      const words = readOriginalActorAnimationCheckpointWords(document.originalActorAnimation),
        active = readOriginalActorAnimationCheckpointActiveSubjects(document.originalActorAnimation)
      if (words.length !== _self.actorAnimationAssets.length) throw new Error('Saved actor pose roster differs')
      for (const asset of _self.actorAnimationAssets) {
        const actorId = asset.actor.sourcePath,
          word = words.find(row => row.actorId === actorId)
        const poseMap =
          asset.kind === 'follower'
            ? candidateNpcMaps.get(actorId)
            : pcMapRestore && asset.kind === 'source-defender'
              ? _self._p_pcCombatFactory!.map
              : candidateMap
        if (!word || word.contentIdentity !== asset.content.identity || !poseMap || asset.actor.map !== poseMap)
          throw new Error('Saved actor pose lost its declared Source content')
        if (
          word.hitStartedAtMs !== undefined &&
          (asset.kind !== 'source-defender' || !_self._p_sourceNpcBodyDamageIds.has(asset.actor.sourcePath))
        )
          throw new Error('Saved independent NPC hit has no admitted impact')
        if (asset.kind === 'follower') {
          const candidate = worldAi.byMap.get(poseMap.id!),
            pose = candidate?.originalPoses?.get(actorId),
            offset = candidate?.screenOffsets?.get(actorId),
            turning = active.has(actorId)
          if (
            bySource.get(actorId) !== asset.actor ||
            !pose ||
            !offset ||
            (turning && (pose.mainGoal || pose.currentAid !== word.currentAid))
          )
            throw Error('Saved follower turn conflicts with its authoritative AI pose')
          if (poseMap !== candidateMap) {
            // The PC can leave a dormant follower behind. Its retained AI
            // partition owns the pose, while the original turn owner stays
            // with the same allocation on its source map.
            const member = candidateParty?.members.find(row => row.id === actorId)
            if (
              !pcMapRestore ||
              turning ||
              pose.mainGoal ||
              (member?.state !== 'waiting' && member?.state !== 'unaffiliated')
            )
              throw new Error('Saved follower across maps requires a dormant actor on its retained map')
          }
          continue // The validated AI candidate owns this pose, not the queue's idle-word cache.
        }
        // This owner changes words and offsets only. An unmanaged stationary
        // Source actor has no AI position row; its genuine physical location
        // stays under the existing enrollment/restore-generation lease.
        const point =
          candidateNpcs.get(asset.actor.sourcePath) ??
          (Object.freeze([asset.actor.base.location.x, asset.actor.base.location.y]) as Position)
        const initial = asset.actor.base.offset
        placements.set(asset.actor, {
          map: poseMap,
          location: point,
          offset: word.screenOffset ?? [initial?.x ?? 0, initial?.y ?? 0],
        })
      }
    }
    if (projectiles)
      for (const body of projectiles.image.bodies) {
        const actor = bySource.get(body.declaration.id)
        if (!actor) throw new Error('Saved projectile has no canonical candidate')
        placements.set(actor, { map: candidateMap, location: body.location, offset: body.offset })
      }
    if (blood)
      for (const body of blood.image.bodies) {
        const actor = bySource.get(body.declaration.id)
        if (!actor) throw new Error('Saved blood has no canonical candidate')
        placements.set(actor, { map: candidateMap, location: body.location, offset: body.offset })
      }
    if (_self.ownedSpellLights)
      ownedSpellLights = _self.ownedSpellLights.prepareRestore(document.ownedSpellLights, {
        placements: [
          { actor: _self.player, mapId: candidateMap.id!, location: document.actor.location, offset: playerOffset },
        ],
        ...(registration ? { registration } : {}),
      })
    else if (document.ownedSpellLights !== null) throw new Error('Unexpected owned spell-light checkpoint')
    if (_self.originalSpellRuns) {
      spellRuns = _self.originalSpellRuns.prepareRestore(document.originalSpellRuns, {
        references: pendingReferences!,
        registry,
        resources,
        scriptRestore: scripts.transaction,
        ...(universe ? { universe } : {}),
        destroyedSourceIds: new Set((document.ownership as OwnershipSnapshot).destroyed.map(row => row.id)),
      })
    } else if (document.originalSpellRuns !== null) throw new Error('Unexpected original spell run checkpoint')
    validateOriginalPcCorpseDeath(corpseSaved, savedPcDeath, scripts.transaction.candidate.clockMs)
    if (_self._p_pcCorpse) {
      _self._p_pcCorpseRestoring = Object.freeze({
        owner: _self._p_pcCorpse,
        raw: document.originalPcCorpse,
        death: savedPcDeath,
        resources,
      })
      try {
        corpseRestore = _self._p_pcCorpse.prepareRestore(document.originalPcCorpse, savedPcDeath, resources)
      } finally {
        _self._p_pcCorpseRestoring = null
      }
    }
    validateOriginalNpcCorpseDeath(
      npcCorpseSaved,
      nativeSaved?.image.npcDeath ?? null,
      scripts.transaction.candidate.clockMs,
    )
    if (_self._p_npcCorpse) {
      _self._p_npcCorpseRestoring = Object.freeze({
        owner: _self._p_npcCorpse,
        raw: document.originalNpcCorpse,
        death: nativeSaved?.image.npcDeath ?? null,
        resources,
      })
      try {
        npcCorpseRestore = _self._p_npcCorpse.prepareRestore(
          document.originalNpcCorpse,
          nativeSaved?.image.npcDeath ?? null,
          resources,
        )
      } finally {
        _self._p_npcCorpseRestoring = null
      }
    }
    if (_self._p_npcDestruction) {
      _self._p_npcDestructionRestoring = Object.freeze({
        owner: _self._p_npcDestruction,
        raw: document.originalNpcDestruction,
        clockMs: scripts.transaction.candidate.clockMs,
        off: scripts.transaction.candidate.off,
      })
      try {
        npcDestructionRestore = _self._p_npcDestruction.prepareRestore(
          document.originalNpcDestruction,
          scripts.transaction.candidate.clockMs,
          scripts.transaction.candidate.off,
        )
      } finally {
        _self._p_npcDestructionRestoring = null
      }
    }
    if (_self.sourceSpellWorld) {
      if (!spellRuns || !_self.originalSpellCasting)
        throw new Error('Source spell restore requires its genuine run and casting owners')
      sourceSpellRestore = _self.sourceSpellWorld.prepareRestore(document.originalOverlayWords, {
        npcExperienceSnapshot: experienceImage,
        resources,
        references: pendingReferences!,
        registry,
        ...(!nativeSaved && blood ? { standaloneBloodRestore: blood.lineage } : {}),
        ...(_self._p_pcCorpse && corpseRestore ? { pcCorpse: { owner: _self._p_pcCorpse, restore: corpseRestore } } : {}),
        ...(_self._p_npcCorpse && npcCorpseRestore
          ? { npcCorpse: { owner: _self._p_npcCorpse, restore: npcCorpseRestore } }
          : {}),
        ...(_self._p_npcDestruction && npcDestructionRestore
          ? { npcDestruction: { owner: _self._p_npcDestruction, restore: npcDestructionRestore } }
          : {}),
        ...(registration ? { registration } : {}),
        restoredEpoch: _self.scriptEpoch + 1,
        casting: _self.originalSpellCasting,
        ...(_self.options.pcMotion
          ? {
              ...(!nativeSaved ? { pcMotionSnapshot: document.originalPcMotion } : {}),
              pcLocation: document.actor.location,
              ...(pcMapRestore ? { pcMap: candidateMap } : {}),
            }
          : {}),
        ...(nativeSaved && nativeRuntime && nativePlacement && projectiles
          ? {
              nativeCombat: {
                native: nativeRuntime.native,
                image: nativeSaved.image,
                budget: nativeSaved.budget,
                placement: nativePlacement,
                motionContent: nativeRuntime.motion,
                projectiles: projectiles.lineage,
                ...(blood ? { blood: blood.lineage } : {}),
              },
            }
          : {}),
        ...(npcImage ? { npcMotionSnapshot: npcImage.motion, npcLocation: npcMotionPlacement!.location } : {}),
        actorAnimationSnapshot: document.originalActorAnimation,
        animationSnapshot: document.originalAnimationScheduler,
        npcRunSnapshot: runImage,
        ...(movementImage
          ? {
              npcMovementSnapshot: movementImage,
              npcLocations: new Map(npcMotionPlacements.map(row => [row.actor, row.location])),
            }
          : {}),
        ...(ownership.terrainFlags ? { ownershipFlags: ownership.terrainFlags } : {}),
        ...(_self._p_npcEquipment && _self._p_npcEquipmentRestoreToken && equipmentFlags
          ? {
              equipmentFlags: {
                owner: _self._p_npcEquipment,
                root: _self._p_npcMovementScriptRoot!,
                token: _self._p_npcEquipmentRestoreToken,
                proof: equipmentFlags,
                transaction: ownership,
              },
            }
          : {}),
        ...(_self._p_npcAgenda && _self._p_npcAgendaRestoreToken && originalNpcAgenda && equipmentFlags
          ? {
              agendaFlags: {
                owner: _self._p_npcAgenda,
                root: _self._p_npcMovementScriptRoot!,
                token: _self._p_npcAgendaRestoreToken,
                proof: equipmentFlags,
                transaction: originalNpcAgenda,
              },
            }
          : {}),
        castingSnapshot: document.originalSpellCasting,
        runs: spellRuns,
      })
    } else if (document.originalOverlayWords !== null) throw new Error('Unexpected source overlay checkpoint')
    if (_self.originalSpellCasting && !_self.sourceSpellWorld) {
      if (!spellRuns) throw new Error('Spell casting restore requires its genuine run candidate')
      spellCasting = _self.originalSpellCasting.prepareRestore(document.originalSpellCasting, spellRuns)
    } else if (!_self.sourceSpellWorld && document.originalSpellCasting !== null)
      throw new Error('Unexpected original spell casting checkpoint')
    let beforeDerived = sourceSpellRestore?.beforeDerived
    if (projectiles || blood) {
      if (!beforeDerived?.length || (!nativeSaved && !standaloneSaved && !_self._p_isStandalonePcDead()))
        throw new Error('Body publication requires its actual Source parent')
      const bodies = [projectiles, blood].filter(
        (v): v is PreparedProjectileBirthRestore | PreparedBloodBirthRestore => !!v,
      )
      let published = false
      const release: PreparedAuthoritySpatialMoves = Object.freeze({
        preflightApply() {},
        apply() {},
        preflightRollback() {
          if (published) throw new Error('Native bodies already published')
        },
        rollback() {},
        discard() {},
        publish() {
          if (published) throw new Error('Native body publication replay')
          for (const body of bodies) {
            body.physical.publish?.()
            body.metadata.publish?.()
          }
          published = true
        },
      })
      beforeDerived = nativeSaved
        ? Object.freeze([beforeDerived[0]!, release, ...beforeDerived.slice(1)])
        : Object.freeze([prepareAuthorityWorldCommit([beforeDerived[0]!, release]), ...beforeDerived.slice(1)])
    }
    if (corpseRestore || npcCorpseRestore || npcDestructionRestore) {
      const corpses = [
        ...(corpseRestore ? [corpseRestore] : []),
        ...(npcCorpseRestore ? [npcCorpseRestore] : []),
        ...(npcDestructionRestore ? [npcDestructionRestore] : []),
      ]
      const joined = corpses.length === 1 ? corpses[0]! : prepareAuthorityWorldCommit(corpses)
      beforeDerived = Object.freeze([joined, ...(beforeDerived ?? [])])
    }
    objectReferences = _self.prepareReferenceWorldCommit(pendingReferences!, registry, {
      registration,
      ammoRestore: true as const,
      ...(sourceSpellRestore ? { sourceRestore: true as const, sourceBeforeDerived: beforeDerived } : {}),
      spellRestore: sourceSpellRestore
        ? sourceSpellRestore.participants
        : [
            ...(ownedSpellLights ? [ownedSpellLights] : []),
            ...(spellRuns ? [spellRuns] : []),
            ...(spellCasting ? [spellCasting] : []),
          ],
      ...(pendingReferenceLinks ? { links: pendingReferenceLinks } : {}),
      placements,
      seedContext: {
        ...(universe ? { ownershipUniverse: universe } : {}),
        ...(gold ? { goldOwnershipUniverse: gold.universe } : {}),
        ...(npcBirths ? { npcOwnershipUniverse: npcBirths.universe } : {}),
        ...(projectiles ? { projectileRestore: projectiles.lineage } : {}),
        ...(blood ? { bloodRestore: blood.lineage } : {}),
      },
      ...(_self.objectLights ? { restore: document.objectLights } : {}),
    })
    pendingReferenceLinks = undefined
    if (_self._p_npcHealingSource) {
      const id = _self._p_npcHealingSource.actor.sourcePath
      if (scripts.transaction.candidate.off[id] || scripts.transaction.candidate.off[_self._p_npcHealingSource.actor.id])
        throw new Error('Saved standalone healer is Off')
    }
    if (_self._p_npcHealingQueue) {
      if (!pendingReferences || !ownership.terrainFlags)
        throw new Error('Active healing restore requires the actual Reference and Ownership candidates')
      npcHealing = _self._p_prepareNpcHealingRestore(document.originalNpcHealing, registration, {
        allocations: pendingReferences.allocations,
        registry,
        resources,
        ownership: ownership.terrainFlags,
        scripts,
      })
    } else npcHealing = _self._p_prepareNpcHealingRestore(document.originalNpcHealing, registration)
  } catch (error) {
    originalSchematics?.discard?.()
    expertiseEffects?.discard()
    writtenStarts?.discard()
    npcDestructionRestore?.discard()
    npcCorpseRestore?.discard()
    corpseRestore?.discard()
    ammunition?.discard()
    if (_self.ammunition && registration) _self.ammunition.discardPreparingWorld(registration)
    npcHealing?.discard()
    originalActorMetadata?.discard()
    objectReferences?.discard()
    sourceSpellRestore?.discard()
    spellCasting?.discard?.()
    spellRuns?.discard()
    ownedSpellLights?.discard?.()
    resources?.discard()
    pendingReferenceLinks?.discard()
    pendingReferences?.discard()
    critterTerrain?.discard?.()
    groundOrder?.discard()
    conversations?.discard?.()
    itemDecay?.discard?.()
    sourceObjectLocks?.discard?.()
    scripts?.transaction.rollback()
    gold?.discard()
    goldResources?.discard()
    itemResources?.discard()
    containerResources?.discard()
    npcResources?.discard()
    projectileResources?.discard()
    bloodResources?.discard()
    calendar?.discard()
    originalNpcAgenda?.discard()
    _self.releaseNpcAgendaRestore()
    _self.releaseNpcEquipmentRestore()
    throw checkpointError('CHECKPOINT_INVALID', error)
  }
  return {
    ...(multiplayerGuests ? { multiplayerGuests } : {}),
    ...(actorStatesCheckpoint ? { actorStatesCheckpoint } : {}),
    ...(betaGameplayCheckpoint ? { betaGameplayCheckpoint } : {}),
    ...(originalSchematics ? { originalSchematics } : {}),
    ...(expertiseEffects ? { expertiseEffects } : {}),
    ...(writtenStarts ? { writtenStarts } : {}),
    ...(nativePlacement ? { nativePlacement } : {}),
    ...(projectiles ? { projectiles, projectileResources } : {}),
    ...(blood ? { blood, bloodResources } : {}),
    ...(ammunition ? { ammunition } : {}),
    ...(npcHealing ? { npcHealing } : {}),
    ...(originalNpcAgenda ? { originalNpcAgenda } : {}),
    ...(npcMotionPlacements.length ? { npcMotionPlacements: Object.freeze(npcMotionPlacements) } : {}),
    ...(npcMotionPlacement ? { npcMotionPlacement } : {}),
    ...(originalActorMetadata ? { originalActorMetadata } : {}),
    objectReferences: objectReferences!,
    resources: resources!,
    sectors,
    social,
    ...(sourceSpellRestore ? { sourceSpellRestore } : {}),
    ...(itemDecay ? { itemDecay } : {}),
    ...(sourceObjectLocks ? { sourceObjectLocks } : {}),
    ...(townmaps ? { townmaps } : {}),
    critterTerrain: critterTerrain!,
    ...(sectorScripts ? { sectorScripts } : {}),
    ...(tileScripts ? { tileScripts } : {}),
    ...(groundOrder ? { groundOrder } : {}),
    ...(conversations ? { conversations } : {}),
    ...(campaign ? { campaign } : {}),
    ...(calendar ? { calendar } : {}),
    ...(registration ? { registration } : {}),
    ...(npcBirths ? { npcBirths, npcResources } : {}),
    ...(containerBirths ? { containerBirths, containerResources } : {}),
    ...(itemBirths ? { itemBirths, itemResources } : {}),
    map: candidateMap,
    worldAi: worldAi!,
    location: new Location(document.actor.location),
    doors: doors.candidate,
    ownership,
    ...(gold ? { gold } : {}),
    quests,
    progression,
    equipment: equipment!,
    combat: combat!,
    scripts: scripts!,
  }
}

export function _m_prepareNativeCheckpointPlacement(_self: AuthorityServer, 
  map: AuthorityMap,
  playerPoint: Position,
  worldAi: PreparedWorldAiRestore,
  actor: AuthorityEntity,
  point: Position,
  sectors: AuthoritySectorPlacement,
): PreparedPartyPlacement {
  const rows: PartyPlacementRow[] = [{ entity: _self.player, destination: map, position: playerPoint }],
    entities = new Map([..._self.world.entityManager.entities.values()].map(row => [row.sourcePath, row]))
  for (const [mapId, prepared] of worldAi.byMap)
    for (const [id, location] of prepared.positions) {
      const entity = entities.get(id),
        destination = _self.maps.get(mapId)
      if (!entity || !destination || entity.base.type !== 'Npc' || entity === actor)
        throw new Error('Native checkpoint AI placement ownership changed')
      rows.push({ entity, destination, position: location })
    }
  if (entities.get(actor.sourcePath) !== actor || actor.map !== _self.map)
    throw new Error('Native checkpoint lost its actual Source actor')
  rows.push({ entity: actor, destination: map, position: point, sourceOffset: [0, 0] })
  return preparePartyPlacement(rows, 'validated-overlap', sectors, 'restore')
}

export function _m_validateAiPlacements(_self: AuthorityServer, 
  map: AuthorityMap,
  ai: AiRestoreMetadata,
  scripts: PreparedAuthorityRestore,
  combat: ReturnType<AuthorityCombat['prepareRestore']>,
  doors: Map<string, boolean>,
  playerMap: AuthorityMap,
  playerPoint: Position,
  candidateNpcs: ReadonlyMap<string, Position>,
  candidateMaps: ReadonlyMap<string, AuthorityMap | null>,
  candidateRegistry: ReadonlyMap<string, AuthorityEntity> = _self.map.entityManager.entities,
  generatedOff: Readonly<Record<string, boolean>> = {},
) {
  const candidateOff = { ...scripts.transaction.candidate.off, ...generatedOff }
  const [x, y] = playerPoint
  // Validate all NPC placements and reservations against the restored world,
  // including the restored player, rather than against their current poses.
  const occupied = new Set<string>()
  for (const [id, point] of ai.positions) {
    const disabled =
      (candidateOff[id] ??
        [...candidateRegistry.values()].find(entity => entity.sourcePath === id)!.base.flags.has('Off')) ||
      combat.lifeById[id] === 'dead'
    if (
      (!disabled &&
        _self.checkpointLocationBlocked(
          point[0],
          point[1],
          doors,
          candidateOff,
          candidateNpcs,
          id,
          combat.lifeById,
          map,
          candidateMaps,
          candidateRegistry,
        )) ||
      (!disabled && map === playerMap && point[0] === x && point[1] === y)
    )
      throw checkpointError('CHECKPOINT_INVALID')
    if (!disabled) occupied.add(point.join(','))
  }
  const reserved = new Set<string>()
  for (const point of ai.reservations) {
    if (
      reserved.has(point.join(',')) ||
      occupied.has(point.join(',')) ||
      (map === playerMap && point[0] === x && point[1] === y) ||
      _self.checkpointLocationBlocked(
        point[0],
        point[1],
        doors,
        candidateOff,
        candidateNpcs,
        undefined,
        combat.lifeById,
        map,
        candidateMaps,
        candidateRegistry,
      )
    )
      throw checkpointError('CHECKPOINT_INVALID')
    reserved.add(point.join(','))
  }
  for (const segment of ai.segments) {
    if (segment.from[0] === segment.to[0] || segment.from[1] === segment.to[1]) continue
    const corners: Position[] = [
      [segment.from[0], segment.to[1]],
      [segment.to[0], segment.from[1]],
    ]
    for (const point of corners) {
      if (
        reserved.has(point.join(',')) ||
        (map === playerMap && point[0] === x && point[1] === y) ||
        _self.checkpointLocationBlocked(
          point[0],
          point[1],
          doors,
          candidateOff,
          candidateNpcs,
          undefined,
          combat.lifeById,
          map,
          candidateMaps,
          candidateRegistry,
        )
      )
        throw checkpointError('CHECKPOINT_INVALID')
    }
  }
  for (const pending of ai.pendingDoors) {
    const actor = [...candidateRegistry.values()].find(entity => entity.sourcePath === pending.actorId)
    const origin = ai.positions.get(pending.actorId),
      door = _self.doors.states.get(pending.id)
    const disabled = actor && (candidateOff[pending.actorId] ?? actor.base.flags.has('Off'))
    if (
      !actor ||
      (candidateMaps.get(pending.actorId) ?? actor.map) !== map ||
      !origin ||
      disabled ||
      !door ||
      !doors.has(pending.id) ||
      door.entity.base.location.x !== pending.location[0] ||
      door.entity.base.location.y !== pending.location[1] ||
      Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) !== 1 ||
      !_self.aiDoorServices
        .get(map.id!)!
        .canRestorePending(actor, pending, candidateMaps.get(pending.actorId) ?? actor.map)
    )
      throw checkpointError('CHECKPOINT_INVALID')
  }
  for (const segment of ai.segments)
    if (combat.lifeById[segment.id] !== undefined && combat.lifeById[segment.id] !== 'conscious')
      throw checkpointError('CHECKPOINT_INVALID')
}

export function _m_checkpointLocationBlocked(_self: AuthorityServer, 
  x: number,
  y: number,
  candidateDoors: Map<string, boolean>,
  candidateOff: Readonly<Record<string, boolean>>,
  candidateNpcs: ReadonlyMap<string, Position> = new Map(),
  exceptId?: string,
  candidateLife: Readonly<Record<string, string>> = {},
  geometry: AuthorityMap = _self.map,
  candidateMaps: ReadonlyMap<string, AuthorityMap | null> = new Map(),
  candidateRegistry: ReadonlyMap<string, AuthorityEntity> = _self.map.entityManager.entities,
  candidateObjects?: Readonly<{
    poses: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>
    flags: ReadonlyMap<AuthorityEntity, AuthorityEntity['base']['flags']>
    nativeActor?: AuthorityEntity
    nativePlayer?: AuthorityEntity
  }>,
) {
  // Authenticate this Server before any optional candidate supplier access.
  const native = _self._p_nativeCombatRuntime,
    nativeActor = candidateObjects?.nativeActor,
    nativePlayer = candidateObjects?.nativePlayer
  if (nativePlayer) {
    const playerWorld = native?.world ?? _self.sourceSpellWorld
    const templePlacement =
      !native &&
      nativePlayer === _self.player &&
      nativePlayer.map === _self.map &&
      _self._p_supportsNativeTempleMap(_self.map) &&
      _self._p_supportsNativeTempleMap(geometry)
    if (
      !playerWorld ||
      (!native && !_self._p_pcCombatFactory) ||
      nativePlayer !== _self.player ||
      playerWorld !== _self.sourceSpellWorld ||
      (nativePlayer.map !== geometry && !templePlacement) ||
      _self.options.pcMotion?.profile !== 'selected-source-pc16086-private-walk-v1'
    )
      throw new Error('Original PC checkpoint occupancy requires its actual Source player and World')
    if (native) {
      const owners = readAuthorityOriginalSourcePcPlanningOwners(playerWorld, nativePlayer)
      if (
        owners.map !== geometry ||
        owners.player !== nativePlayer ||
        owners.manager !== _self.world.entityManager ||
        npcPlanningDeref.call(owners.server) !== _self
      )
        throw new Error('Native PC checkpoint occupancy lost its defining physical owners')
    } else {
      // Placement does not grant a path search. The search-only owner rejects
      // NPC Motion worlds; the actual PC factory remains valid in those worlds.
      const owners = readAuthorityServerPcCombatOwners(_self, playerWorld),
        pc = (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalPcCombatInputOwners(playerWorld)
      if (
        (owners.map !== geometry && !templePlacement) ||
        owners.player !== nativePlayer ||
        owners.manager !== _self.world.entityManager ||
        pc.player !== nativePlayer ||
        pc.resources !== owners.resources ||
        pc.motion !== _self.pcMotionOwner
      )
        throw new Error('Source PC checkpoint occupancy lost its defining physical owners')
    }
  }
  if (
    nativeActor &&
    (_self._p_nativeCombatRuntime?.actor !== nativeActor ||
      nativeActor.sourcePath !== exceptId ||
      nativeActor.map !== geometry ||
      candidateNpcs.get(exceptId!)?.[0] !== x ||
      candidateNpcs.get(exceptId!)?.[1] !== y)
  )
    throw new Error('Native checkpoint occupancy requires the actual saved Source mover')
  const tile = geometry.getTile(x, y)
  // Original5/61 can be interrupted between the LOCATION normalizations
  // of a diagonal step. Its actual42B090 cleanup centers that intermediate
  // LOCATION, even on a SEC-masked cell. Restoring that saved Source pose
  // does not start a new walk. Preserve loaded-tile and bulk occupancy checks;
  // PC/AI profiles without the original motion owner keep the grid policy.
  if (!tile?.type || (!nativePlayer && tile.blocked)) return true
  // Inspect the candidate without editing live collision state or moving the
  // player temporarily. The current player occupancy is replaced on load.
  for (const entity of candidateRegistry.values()) {
    const pose = candidateObjects?.poses.get(entity),
      flags = candidateObjects?.flags.get(entity) ?? entity.base.flags,
      candidatePosition = candidateNpcs.get(entity.sourcePath) ??
        pose?.location ?? [entity.base.location.x, entity.base.location.y]
    if (
      entity === _self.player ||
      entity.sourcePath === exceptId ||
      (candidateMaps.has(entity.sourcePath) ? candidateMaps.get(entity.sourcePath) : (pose?.map ?? entity.map)) !==
        geometry ||
      !entity.base ||
      candidatePosition[0] !== x ||
      candidatePosition[1] !== y ||
      !['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type) ||
      flags.has('Inventory') ||
      (_self._p_checkpointNpcLifetimeFlags?.get(entity) ?? flags.has('Destroyed')) ||
      (candidateOff[entity.sourcePath] ?? flags.has('Off')) ||
      (candidateLife[entity.sourcePath] ?? entity.combatLife) === 'dead'
    )
      continue
    // Native43FE00 stores Wall/Portal boundaries on cell edges for both
    // Source mover types. A restored LOCATION does not cross those edges,
    // even when a Door was jammed/closed after the player reached its cell.
    // Only the NPC440700 profile bypasses Critters (flags OR5). Keep PC
    // Critter/bulk occupancy and ordinary grid restoration strict.
    if (
      (nativeActor && ['Wall', 'Portal', 'Pc', 'Npc'].includes(entity.base.type)) ||
      (nativePlayer && ['Wall', 'Portal'].includes(entity.base.type))
    )
      continue
    const door = _self.doors.states.get(entity.sourcePath)
    if (entity.base.type === 'Portal' && door?.artSupported && candidateDoors.has(door.id)) {
      if (candidateDoors.get(door.id)) continue
      return true
    }
    if (!flags.has('NoBlock')) return true
  }
  return false
}
