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
import {
  ACTOR_ID,
  DEFAULT_MAP,
  DEFAULT_STEP_DURATION_MS,
  PC_WALK_MAX_FRAMES,
  PROTOCOL_VERSION,
  checkpointError,
  npcPlanningCheck,
  npcPlanningFreeze,
  npcPlanningMapGet,
  npcPlanningSetDelete,
  npcPlanningWeakDelete,
  npcPlanningWeakGet,
  npcRouteDiagApply,
  npcWorldOwner,
  pcHasTravel,
  pcWalkFrame,
  pcWalkPose,
  pcWorldOwner,
  tokenMatches,
  validateMapId,
  type AmmoNativeStartupContext,
  type AttackPlanningFactory,
  type AttackPlanningServices,
  type AttributeCommand,
  type AuthorityAmmoNativeServerContext,
  type AuthorityAmmoNativeServerOwners,
  type AuthorityAssetLoader,
  type AuthorityCore,
  type AuthorityNpcRouteRevisionDiagnostics,
  type AuthorityOptions,
  type AuthorityServerAttackPlanningOwners,
  type AuthorityServerAttackPlanningServices,
  type AuthorityServerNpcPlanningServiceOwners,
  type AuthorityServerNpcPlanningServices,
  type AuthorityServerPcPlanningOwners,
  type AuthorityServerPcPlanningServices,
  type BuyMerchantCommand,
  type ChatCommand,
  type CheckpointCandidate,
  type CheckpointStatus,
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
  type DisciplineCommand,
  type EquipmentCommand,
  type ExamineCommand,
  type GroundCommand,
  type HeadlessEngine,
  type HeadlessWorld,
  type ItemUseCommand,
  type LastCommand,
  type Logger,
  type ModerationCommand,
  type Movement,
  type NativeCombatCheckpoint,
  type NativeCombatRuntime,
  type NpcCapturedReview,
  type NpcMovementAsset,
  type NpcMovementFactory,
  type NpcMovementRuntime,
  type NpcPickupEffectExecution,
  type NpcPickupEffectRecord,
  type NpcPickupStage,
  type NpcPlanningFactoryBinding,
  type NpcPlanningServices,
  type PartyAiDraft,
  type PcLocationPlanningFactory,
  type PcPlanningServices,
  type PendingItemUse,
  type PendingUseKind,
  type PlainCommand,
  type PreparedNpcMovementWorld,
  type PublicLightFrameContext,
  type ReplyCommand,
  type ResolvedOptions,
  type SellMerchantCommand,
  type SkillCommand,
  type TargetCommand,
  type TownmapCommand,
  type TransferCommand,
  type TravelCommand,
} from './support'
import { AuthorityServer } from '../AuthorityServer'

export function* _m__p_nativeMovementSteps(_self: AuthorityServer, 
  elapsed: number,
): Generator<void, { moved: boolean; changed: boolean; eyeCandyChanged: boolean; calendarAdvanced?: boolean }, void> {
  if (_self.sourceSpellWorld && _self.originalSpellCasting) return yield* _self._p_sourceAnimationSteps(elapsed)
  if (_self.options.npcRun) throw new Error('Selected Source NPC run clock was not bound')
  const owner = _self.pcMotionOwner
  if (!owner) throw new Error('Source PC Walk owner is unavailable')
  let moved = false,
    changed = false,
    eyeCandyChanged = false
  for (let count = 0; count < PC_WALK_MAX_FRAMES; count++) {
    const stepElapsed = count === 0 ? Math.min(250, Math.max(0, elapsed)) : 0,
      movement = _self.movement,
      from = position(_self.player)
    let frame: OriginalPcMotionFrameResult | undefined
    const tickChanged = _self.scripts.tick(stepElapsed, _self.player, draft => {
      _self.assertPcWalkDraft(draft)
      if (_self.originalSpellCasting?.hasPending()) throw new Error('Source PC Walk cannot share an active spell goal')
      if (_self.eyeCandyPool?.usesOriginalOverlayWords)
        eyeCandyChanged = _self.eyeCandyPool.stageAdvance(stepElapsed, false, draft) || eyeCandyChanged
      // Keep the existing empty casting clock; public casts are not admitted.
      _self.originalSpellCasting?.advance(Math.min(250, Math.round(stepElapsed)), false, draft)
      if (movement) {
        if (!movement.native || _self.movement !== movement)
          throw new Error('Source PC route changed during its clock draft')
        frame = _self.nativePcSegmentReserved(movement)
          ? { status: 'blocked', crossings: 0, segmentCompleted: false }
          : pcWalkFrame.call(owner, draft, _self.nativePcActualReservation())
      }
    })
    if (_self.scripts.fault) throw new Error(`Source PC clock stopped: ${_self.scripts.fault.message}`)
    _self.assertHealthyWorld()
    changed = tickChanged || changed
    if (!movement || !frame || frame.status === 'idle' || frame.status === 'not-due') break
    if (_self.movement !== movement) throw new Error('Source PC route changed during frame publication')
    if (frame.status === 'blocked') {
      moved =
        _self.interruptNativeMovement(movement, 'BLOCKED', 'The route became blocked during native movement') || moved
      break
    }
    moved = true
    const to = position(_self.player),
      crossed = !same(from, to)
    if (frame.crossings !== (crossed ? 1 : 0))
      throw new Error('Source PC physical crossing differs from its committed native frame')
    if (crossed) _self.nativePcArrival(movement, from, to)
    if (_self.movement !== movement) break
    if (frame.segmentCompleted) _self.completeNativeSegment(movement)
    if (!_self.movement) break
  }
  return { moved, changed, eyeCandyChanged }
}

export function* _m__p_sourceAnimationSteps(_self: AuthorityServer, 
  elapsed: number,
): Generator<void, { moved: boolean; changed: boolean; eyeCandyChanged: boolean; calendarAdvanced: true }, void> {
  const world = _self.sourceSpellWorld,
    owner = _self.pcMotionOwner,
    commonOrigin = position(_self.player)
  if (
    !world ||
    !_self.originalSpellCasting ||
    !_self.eyeCandyPool?.usesOriginalOverlayWords ||
    (_self.options.pcMotion && !owner) ||
    (_self.options.npcRun &&
      (!_self.calendar ||
        (_self.options.npcRun.profile === 'source-critter-scripted-movement-v1'
          ? _self._p_npcMovementRuntime.length !== _self._p_npcMovementDeclared.length
          : !_self.npcAnimationPump))) ||
    _self.paused ||
    _self.checkpointBusy ||
    _self.progression?.creationRequired
  )
    throw new Error('Source animation requires its genuine resumed common-clock owners')
  // The original scheduler accepts integer real milliseconds. Quantize once
  // before both clocks scale by8; rounding Script milliseconds after scaling
  // would let its clock drift away from accepted native frame deadlines.
  const clockElapsed = Math.min(250, Math.max(0, Math.round(elapsed)))
  let eyeCandyChanged = false,
    changed = false
  // A restored committed pump already accepted its Script/calendar tick.
  // Resume it exactly once before accepting another clock or scheduled SCR.
  if (readAuthorityOriginalAnimationView(world)?.phase === 'pumping')
    changed = (yield* iterateAuthorityOriginalAnimationScheduler(world)).operations > 0
  const advanceWorld = (draft: ScriptTransactionDraft) => {
      if (_self.options.pcMotion) _self.assertSourceAnimationDraft(draft)
      if (_self.calendar) draft.enlist(_self.calendar.prepareAdvance(draft.gameClockMs()))
      eyeCandyChanged = _self.eyeCandyPool!.stageAdvance(clockElapsed, false, draft) || eyeCandyChanged
    },
    beforeScheduled = (draft: ScriptTransactionDraft) => {
      if (_self.options.pcMotion) _self.assertSourceAnimationDraft(draft)
      stageAuthorityOriginalAnimationClock(world, Math.min(250, Math.round(clockElapsed)), false, draft)
    }
  const emptyClock = _self._p_gameTimePassage === null && !_self.scripts.hasDueClockWork(clockElapsed)
  _self._p_inEmptyClockTick = emptyClock
  try {
    changed =
      (_self._p_gameTimePassage === null
        ? _self.scripts.tick(clockElapsed, _self.player, advanceWorld, beforeScheduled)
        : _self.scripts.passGameTime(_self._p_gameTimePassage, _self.player, advanceWorld, beforeScheduled)) || changed
  } finally {
    _self._p_inEmptyClockTick = false
  }
  if (_self.scripts.fault) throw new Error('Source common animation clock stopped: ' + _self.scripts.fault.message)
  _self.assertHealthyWorld()
  const dispatched = yield* iterateAuthorityOriginalAnimationScheduler(world)
  changed = dispatched.operations > 0 || changed
  let moved = !same(commonOrigin, position(_self.player))
  _self.completeSourcePcLocationMove()
  // Ordinary non-PC-motion Source movement retains its existing host path.
  // Only the admitted native PC owner can consume plain native frame debt.
  if (_self.options.pcMotion)
    for (let count = 0; count < PC_WALK_MAX_FRAMES; count++) {
      const movement = _self.movement
      if (!movement) break
      const from = position(_self.player)
      let frame: OriginalPcMotionFrameResult | undefined
      _self.commitPcWalk((actual, draft) => {
        if (actual !== owner || !movement.native || _self.movement !== movement)
          throw new Error('Source PC route changed after accepted common clock')
        frame = _self.nativePcSegmentReserved(movement)
          ? { status: 'blocked', crossings: 0, segmentCompleted: false }
          : pcWalkFrame.call(actual, draft, _self.nativePcActualReservation())
      }, [])
      if (!frame || frame.status === 'idle' || frame.status === 'not-due') break
      if (_self.movement !== movement) throw new Error('Source PC route changed during common-frame publication')
      if (frame.status === 'blocked') {
        moved =
          _self.interruptNativeMovement(movement, 'BLOCKED', 'The route became blocked during native movement') ||
          moved
        break
      }
      moved = true
      const to = position(_self.player),
        crossed = !same(from, to)
      if (frame.crossings !== (crossed ? 1 : 0))
        throw new Error('Source PC crossing differs from its committed common frame')
      if (crossed) _self.nativePcArrival(movement, from, to)
      if (_self.movement !== movement) break
      if (frame.segmentCompleted) _self.completeNativeSegment(movement)
      if (!_self.movement) break
    }
  return { moved, changed, eyeCandyChanged, calendarAdvanced: true }
}

export function* _m__p_setPausedSteps(_self: AuthorityServer, command: PlainCommand, cooperative = false) {
  _self.assertHealthyWorld()
  if (!_self.options.allowPause)
    return _self.reject(command.id, 'PAUSE_UNAVAILABLE', 'This host does not allow pausing')
  _self.invalidateConversations()
  const paused = command.type === 'pause'
  if (paused !== _self.paused) {
    // Explicit simulation frames and the live timer share one accepted wall
    // timeline. A command must not rewind a later accepted frame timestamp.
    const now = Math.max(performance.now(), _self.scriptTickAt)
    if (paused) {
      // Commit all progress through _self instant, including an interaction
      // that genuinely completes before the pause. Later ticks are frozen.
      yield* _self._p_advanceSimulationSteps(now, cooperative)
      if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      _self.assertHealthyWorld()
      _self.pausedAt = now
    } else {
      // Acknowledge the pause boundary before unpausing: absolute light
      // timers must observe _self interval without advancing animation time.
      yield* _self._p_advanceSimulationSteps(now, cooperative)
      if (_self.stopped) return _self.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      _self.assertHealthyWorld()
      if (_self.movement && !_self.movement.native) _self.movement.startedAt += Math.max(0, now - _self.pausedAt!)
      _self.scriptTickAt = now
      _self.pausedAt = null
    }
    _self.paused = paused
    _self.publish()
  }
  // A pause command must not replace the active movement's completion record.
  // Owners observe _self separate capability/state and the private ACK instead.
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: { kind: command.type, paused: _self.paused },
    revision: _self.revision,
  }
}

export function* _m__p_advanceSimulationSteps(_self: AuthorityServer, now: number, cooperative = false): Generator<void, void, void> {
  // Preserve one monotonic accepted timestamp for elapsed and absolute clocks.
  // In particular, a stale live timer cannot rewind explicit paused frames.
  now = Math.max(now, _self.scriptTickAt)
  const elapsed = Math.max(0, now - _self.scriptTickAt)
  _self.scriptTickAt = now
  if (_self.stopped) return
  try {
    _self.assertHealthyWorld()
  } catch (error) {
    console.error('Authoritative world halted:', errorMessage(error))
    void _self.stop()
    return
  }
  let lightsChanged = false
  let eyeCandyChanged = false
  try {
    const paused = _self.paused || _self.checkpointBusy || _self.progression?.creationRequired === true
    // Source words and their light/render invalidations join the genuine
    // script clock draft below. The ordinary presentation owner has no
    // canonical word participant and retains its existing clock path.
    if (!_self.eyeCandyPool?.usesOriginalOverlayWords)
      eyeCandyChanged = _self.eyeCandyPool?.advance(elapsed, paused) ?? false
  } catch (error) {
    console.error('Authoritative script EyeCandy halted:', errorMessage(error))
    void _self.stop()
    return
  }
  try {
    const options = { paused: _self.paused || _self.checkpointBusy || _self.progression?.creationRequired === true }
    const sourceChanged =
      !_self.eyeCandyPool?.usesOriginalOverlayWords || options.paused
        ? (_self.objectLights?.advanceServerClock(now, options) ?? false)
        : false
    const ownedChanged = _self.ownedSpellLights?.advance(now, options) ?? false
    lightsChanged = sourceChanged || ownedChanged
  } catch (error) {
    console.error('Authoritative original object lighting halted:', errorMessage(error))
    void _self.stop()
    return
  }
  if (_self.paused || _self.checkpointBusy || _self.progression?.creationRequired) {
    if (lightsChanged || eyeCandyChanged) _self.publish(false)
    return
  }
  const wasMoving = !!_self.movement,
    scriptClockBefore = _self.scripts.clockMs
  const npcHitClockBefore = _self.sourceSpellWorld?.independentNpcHitClock() ?? 0
  const priorItemLifecycle = _self.ownership.lifecycleRevision
  let moved: boolean,
    changed: boolean,
    calendarAdvanced = false
  try {
    if (_self.options.pcMotion) {
      const result = cooperative ? yield* _self._p_nativeMovementSteps(elapsed) : _self.advanceNativeMovement(elapsed)
      moved = result.moved
      changed = result.changed
      eyeCandyChanged = result.eyeCandyChanged || eyeCandyChanged
      calendarAdvanced = result.calendarAdvanced === true
    } else {
      moved = _self.advanceMovement(now, false)
      _self.assertHealthyWorld()
      if (_self._p_npcHealingQueue) {
        const queue = _self._p_npcHealingQueue,
          clockElapsed = Math.min(250, Math.max(0, Math.round(elapsed)))
        // A restored committed pump owns its already accepted clock. Finish
        // that continuation before accepting another Script/Calendar clock.
        const resumed = queue.drain()
        changed = _self.scripts.tick(
          clockElapsed,
          _self.player,
          draft => {
            draft.enlist(_self.calendar!.prepareAdvance(draft.gameClockMs()))
          },
          draft => {
            queue.stageClock(clockElapsed, false, draft)
          },
        )
        if (_self.scripts.fault) throw new Error('Standalone healing clock stopped: ' + _self.scripts.fault.message)
        const dispatched = queue.drain()
        changed = resumed.operations > 0 || dispatched.operations > 0 || changed
        calendarAdvanced = true
      } else if (_self.sourceSpellWorld && _self.originalSpellCasting) {
        const result = cooperative ? yield* _self._p_sourceAnimationSteps(elapsed) : _self.advanceSourceAnimation(elapsed)
        changed = result.changed
        eyeCandyChanged = result.eyeCandyChanged || eyeCandyChanged
        calendarAdvanced = true
      } else {
        let castingChanged = false
        changed = _self.scripts.tick(
          elapsed,
          _self.player,
          _self.originalSpellCasting || _self.eyeCandyPool?.usesOriginalOverlayWords
            ? draft => {
                if (_self.eyeCandyPool?.usesOriginalOverlayWords)
                  eyeCandyChanged = _self.eyeCandyPool.stageAdvance(elapsed, false, draft)
                // The native animation pump consumes integer milliseconds. The
                // renderer/server performance clock is fractional; quantize once here.
                if (_self.originalSpellCasting) {
                  const result = _self.originalSpellCasting.advance(Math.min(250, Math.round(elapsed)), false, draft)
                  castingChanged = result.trace.length > 0 || result.completed.length > 0
                }
              }
            : undefined,
        )
        if (_self.eyeCandyPool?.usesOriginalOverlayWords && _self.scripts.fault) {
          throw new Error(`Original overlay clock stopped: ${_self.scripts.fault.message}`)
        }
        changed ||= castingChanged
      }
    }
    _self.assertHealthyWorld()
  } catch (error) {
    _self.worldFault ??= error instanceof Error ? error : new Error(String(error))
    console.error('Authoritative movement/scripts halted:', authorityFaultReasons(error))
    void _self.stop()
    return
  }
  try {
    changed = (_self._p_npcAgenda ? _self.advanceNpcAgenda() : _self.advanceNpcEquipment()) || changed
  } catch (error) {
    console.error('Authoritative Source NPC equipment halted:', errorMessage(error))
    void _self.stop()
    return
  }
  // A source overlay continuation can retire its light. Advance remaining
  // source-light timers only after that common word/light transaction, while
  // preserving the ordinary profile's pre-movement light clock above.
  if (_self.eyeCandyPool?.usesOriginalOverlayWords)
    try {
      lightsChanged = (_self.objectLights?.advanceServerClock(now, { paused: false }) ?? false) || lightsChanged
    } catch (error) {
      console.error('Authoritative original object lighting halted:', errorMessage(error))
      void _self.stop()
      return
    }
  const movementFinished = wasMoving && !_self.movement
  try {
    if (_self.calendar && !calendarAdvanced) {
      const advance = _self.calendar.prepareAdvance(_self.scripts.clockMs)
      advance.apply()
      advance.publish()
      advance.discard()
    }
  } catch (error) {
    console.error('Authoritative original calendar halted:', errorMessage(error))
    void _self.stop()
    return
  }
  try {
    lightsChanged = _self.refreshOriginalMapLighting() || lightsChanged
  } catch (error) {
    console.error('Authoritative original map lighting halted:', errorMessage(error))
    void _self.stop()
    return
  }
  try {
    changed = _self.advanceOriginalGenerators(_self.scripts.clockMs) || changed
  } catch (error) {
    console.error('Authoritative original generator halted:', errorMessage(error))
    void _self.stop()
    return
  }
  changed ||= _self.ownership.lifecycleRevision !== priorItemLifecycle
  let combatTick: ReturnType<AuthorityCombat['tick']> | undefined
  try {
    combatTick = _self.combat?.tick(_self.scripts.clockMs)
    combatTick?.transaction.apply()
  } catch (error) {
    // A corrupt rules binding must not turn into an uncaught timer exception
    // or leave a host running with an uncommitted combat clock.
    combatTick?.transaction.rollback()
    combatTick?.transaction.discard()
    console.error('Authoritative combat halted:', errorMessage(error))
    void _self.stop()
    return
  }
  combatTick?.transaction.publish()
  combatTick?.transaction.discard()
  if (_self.movement?.native && !_self.combat.canAct(ACTOR_ID)) {
    console.error('Authoritative source PC Walk halted: incapacitation requires a prepared motion cancellation')
    void _self.stop()
    return
  }
  if (_self.movement && !_self.combat.canAct(ACTOR_ID)) {
    _self.lastCommand = {
      id: _self.movement.commandId,
      status: 'interrupted',
      code: 'COMBAT_INCAPACITATED',
      message: 'Combat interrupted movement',
    }
    _self.movement = null
  }
  if (_self.originalSocial?.dueWaits().length) {
    try {
      _self.invalidateConversations()
      if (_self.originalSocial.expireWaits(_self.scripts.engine)) changed = true
    } catch (error) {
      console.error('Authoritative original party halted:', errorMessage(error))
      void _self.stop()
      return
    }
  }
  let aiChanged: boolean
  try {
    const nativeAiChanged = _self._p_advanceNativeCombatAi(scriptClockBefore)
    aiChanged = _self.syncAi() || nativeAiChanged
    if (_self._p_followerAi) {
      if (!_self.originalSocial) throw Error('Follower runtime lost its Social owner')
      assertAuthorityOriginalFollowerAiWorld(
        _self._p_followerAi,
        _self.world.entityManager as unknown as Manager,
        _self.maps,
        _self.ais,
        _self.scripts,
        _self.resources,
        _self.originalSocial,
        _self.player,
      )
      const followerChanged = _self._p_followerAi.tick(_self.scripts.clockMs)
      aiChanged = followerChanged || aiChanged
      if (followerChanged) _self.aiActionsChanged = true
    }
  } catch (error) {
    console.error('Authoritative AI halted:', authorityFaultReasons(error))
    void _self.stop()
    return
  }
  const actionsChanged = _self.aiActionsChanged
  _self.aiActionsChanged = false
  // A stun can expire underneath ordinary Hit feedback while the public pose
  // stays Hit. Its real eligibility change still needs a private view refresh.
  let itemSpellReadinessChanged: boolean, precheckedActionContext: string | null
  try {
    precheckedActionContext = _self.itemSpellActionContext()
    itemSpellReadinessChanged = precheckedActionContext !== _self.publishedItemSpellActionContext
  } catch (error) {
    console.error('Authoritative item-spell readiness halted:', errorMessage(error))
    void _self.stop()
    return
  }
  // Animation/private readiness publishes without expiring unrelated
  // inventory/dialogue/travel views on every light tick.
  const npcHitFrameChanged = _self.sourceSpellWorld?.independentNpcHitFrameChanged(npcHitClockBefore)
  if (
    moved ||
    lightsChanged ||
    eyeCandyChanged ||
    changed ||
    aiChanged ||
    actionsChanged ||
    combatTick?.changed ||
    _self.vitalsChanged ||
    _self.scriptEffects.length ||
    itemSpellReadinessChanged ||
    _self._p_pendingScriptedDialogues.length ||
    _self._p_itemSpellRetirementPending ||
    npcHitFrameChanged
  )
    _self.publish(
      movementFinished ||
        changed ||
        actionsChanged ||
        combatTick?.changed ||
        _self.vitalsChanged ||
        _self.scriptEffects.length > 0 ||
        _self._p_pendingScriptedDialogues.length > 0,
      precheckedActionContext,
    )
}
