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
  healingAssertDraft,
  healingServiceCollege,
  healingServiceGoldAmount,
  healingServiceGoldRecipient,
  healingServiceGoldTransfer,
  healingServicePermission,
  healingServiceSupplementary,
  healingSkillRead,
  nativeTargetRotationEnroll,
  npcGeneratorSourceData,
  npcPlanningAiAid,
  npcPlanningCheck,
  npcPlanningDescriptor,
  npcPlanningFreeze,
  npcPlanningHasOwn,
  npcPlanningMapGet,
  npcWorldInventoryRunRecipient,
  npcWorldMotionFor,
  pcDialogueWalkInterrupt,
  pcWorldOwner,
  sourceDialogueInputAssertDraft,
  type AmmoNativeStartupContext,
  type AuthorityAmmoNativeServerContext,
  type AuthorityAmmoNativeServerOwners,
  type PartyAiDraft,
} from './support'
import {
  ammoNativeApply,
  ammoNativeBackend,
  ammoNativeJournalDrain,
  ammoNativeServerOwners,
  ammoNativeWorldShared,
  bloodAnimationOwnerBindings,
  followerDialoguePrepare,
  followerTurnFactoryRead,
  followerTurnPoseClaim,
  nativeNpcDamageInitialize,
  nativeRunningFatigueInitialize,
  nativeRunningFatigueOwnersRead,
  readAuthorityServerPcCombatOwners,
  readSpeechFacingOwners,
  sourceAttackFactoryApply,
  sourceAttackFactoryMetadata,
  sourceAttackInitialMetadataRead,
  sourceAttackInitialMotionContentRead,
  sourceAttackTargetMetadataRead,
  sourceNpcHealHp,
  timedSpellAddEffect,
  timedSpellAssertEffects,
  timedSpellAssertOwner,
  timedSpellAssertRun,
  timedSpellHealFatigue,
  timedSpellHealHp,
  timedSpellReadRun,
  timedSpellRemoveEffect,
} from '../AuthorityServer'

export function _m_readOriginalFollowerAiOwner(_self: AuthorityServer): AuthorityOriginalFollowerAi | null {
  const owner = _self._p_followerAi
  if (owner) {
    if (!_self.originalSocial || _self.stopped || _self.worldFault) throw Error('Follower runtime is unavailable')
    assertAuthorityOriginalFollowerAiWorld(
      owner,
      _self.world.entityManager as unknown as Manager,
      _self.maps,
      _self.ais,
      _self.scripts,
      _self.resources,
      _self.originalSocial,
      _self.player,
    )
  }
  return owner
}

export function _m_readFollowerSpeechOwners(_self: AuthorityServer, owner: AuthorityOriginalFollowerAi, host?: AuthorityOriginalFloatingSpeech) {
  if (
    owner !== _self._p_followerAi ||
    _self._p_floatingSpeechConfig?.profile !== 'source-sogg-follower-bubbles-v1' ||
    (host && host !== _self._p_floatingSpeech)
  )
    throw Error('Actual current follower speech session required')
  const o = Reflect.apply(readSpeechFacingOwners, _self, []) as ReturnType<AuthorityServer['readSpeechFacingOwners']>
  assertAuthorityOriginalFollowerAiWorld(
    owner,
    o.manager,
    o.maps,
    _self.ais,
    o.scripts,
    o.resources,
    o.social,
    o.player,
  )
  return Object.freeze({ ...o, host: _self._p_floatingSpeech })
}

export function _m_withSourceDialoguePlayer<T>(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  body: (review: () => void) => T,
): T {
  if (_self._p_sourceDialogueReading) throw Error('Source dialogue input is nonreentrant')
  _self._p_sourceDialogueReading = true
  const raw = createAuthorityRawPlanningData()
  let open = true,
    enlisted = false,
    stamp: ReturnType<typeof captureManagerPlanningAllocation> | undefined
  const f = _self._p_sourceDialogueVicinityFactory,
    close = () => {
      if (stamp && f) {
        disposeManagerPlanningAllocation(f.manager, stamp)
        stamp = undefined
      }
      disposeAuthorityRawPlanningData(raw)
    }
  try {
    if (!f || f.world !== world || f.player !== player)
      throw Error('Source dialogue requires its installed player World')
    const o = readAuthorityOriginalSourceDialogueOwners(world),
      own = (value: unknown, key: PropertyKey) => planningOwn(raw, value, key),
      registry = own(f.manager, 'entities') as ReadonlyMap<string, Entity>
    const prefix = () => {
      if (_self._p_sourceDialogueVicinityFactory !== f || _self.stopped || _self.worldFault)
        throw Error('Source dialogue player World changed')
      for (const [key, value] of [
        ['sourceSpellWorld', world],
        ['world', f.hostWorld],
        ['map', f.map],
        ['player', player],
        ['scripts', f.scripts],
        ['resources', f.resources],
        ['liveReferences', f.references],
        ['originalSocial', o.social],
      ] as const)
        if (own(_self, key) !== value) throw Error('Source dialogue player owner changed: ' + key)
      if (planningField(raw, f.hostWorld, 'entityManager') !== f.manager)
        throw Error('Source dialogue player Manager changed')
      const current = readAuthorityOriginalSourceDialogueOwners(world)
      for (const key of [
        'manager',
        'map',
        'player',
        'scripts',
        'resources',
        'references',
        'social',
        'catalog',
      ] as const)
        if (current[key] !== o[key]) throw Error('Source dialogue player tuple changed')
      assertAuthorityRawPlanningData(raw)
      if (stamp) assertManagerPlanningAllocation(f.manager, stamp, player as unknown as Entity, registry)
    }
    if (
      o.manager !== f.manager ||
      o.map !== f.map ||
      o.player !== player ||
      o.scripts !== f.scripts ||
      o.resources !== f.resources ||
      o.references !== f.references
    )
      throw Error('Source dialogue player tuple differs')
    own(_self, 'scriptEpoch')
    own(_self, 'mapEpoch')
    for (const key of ['manager', 'id', 'sourcePath', 'map', 'base', 'critter', 'spell'] as const) own(player, key)
    stamp = captureManagerPlanningAllocation(f.manager, player as unknown as Entity, registry)
    const review = () => {
      if (!open || !_self._p_sourceDialogueReading) throw Error('Source dialogue player scope expired')
      prefix()
      Reflect.apply(sourceDialogueInputAssertDraft, f.scripts.engine, [draft])
    }
    const result = draft.guard(() => {
      review()
      const value = body(review)
      if (
        value &&
        (typeof value === 'object' || typeof value === 'function') &&
        typeof Reflect.get(value as object, 'then') === 'function'
      ) {
        void Promise.resolve(value).catch(() => {})
        throw Error('Source dialogue player read must finish synchronously')
      }
      review()
      return value
    })
    draft.enlist({ preflightApply: prefix, apply() {}, rollback: close, publish: close, discard: close })
    enlisted = true
    return result
  } finally {
    open = false
    _self._p_sourceDialogueReading = false
    if (!enlisted) close()
  }
}

export function _m_withSourceDialogueNpc<T>(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
  body: (
    review: () => void,
    prepareHybridInterruption: () => void,
    preparePlayerWalkingInterruption: (token: object) => void,
  ) => T,
): T {
  // Private access authenticates the receiver before any supplied property.
  if (_self._p_sourceDialogueReading) throw Error('Source dialogue input is nonreentrant')
  _self._p_sourceDialogueReading = true
  const raw = createAuthorityRawPlanningData()
  let open = true,
    enlisted = false
  const dispose = () => disposeAuthorityRawPlanningData(raw)
  try {
    const o = readAuthorityOriginalSourceDialogueOwners(world),
      own = (value: unknown, key: PropertyKey) => planningOwn(raw, value, key)
    if (
      own(_self, 'sourceSpellWorld') !== world ||
      own(_self, 'map') !== o.map ||
      own(_self, 'player') !== o.player ||
      own(_self, 'scripts') !== o.scripts ||
      own(_self, 'resources') !== o.resources ||
      own(_self, 'originalSocial') !== o.social ||
      own(_self, 'liveReferences') !== o.references ||
      listener !== o.player ||
      planningField(raw, own(_self, 'world'), 'entityManager') !== o.manager ||
      own(_self, 'stopped') ||
      own(_self, 'worldFault')
    )
      throw Error('Source dialogue requires its actual live Server/World tuple')
    own(_self, 'scriptEpoch')
    own(_self, 'mapEpoch')
    const ais = own(_self, 'ais') as ReadonlyMap<string, AuthorityAi>
    const mapId = planningField(raw, o.map, 'id')
    if (typeof mapId !== 'string') throw Error('Source dialogue requires its actual map identity')
    planningMap(raw, ais)
    Reflect.apply(sourceDialogueInputAssertDraft, o.scripts.engine, [draft])
    const source = readOriginalSourceActorState(o.resources, speaker, draft)
    if (source.type !== 16 || planningOwn(raw, speaker, 'map') !== o.map)
      throw Error('Source dialogue speaker requires its actual current-map NPC allocation')
    for (const actor of [speaker, listener])
      for (const key of ['manager', 'id', 'sourcePath', 'map', 'base', 'critter', 'spell'] as const)
        planningOwn(raw, actor, key)
    const prefix = () => {
        assertAuthorityRawPlanningData(raw)
        const now = readAuthorityOriginalSourceDialogueOwners(world)
        for (const key of [
          'manager',
          'map',
          'player',
          'scripts',
          'resources',
          'references',
          'social',
          'catalog',
        ] as const)
          if (now[key] !== o[key]) throw Error('Source dialogue World tuple changed')
      },
      review = () => {
        if (!open || !_self._p_sourceDialogueReading) throw Error('Source dialogue input scope expired')
        prefix()
        Reflect.apply(sourceDialogueInputAssertDraft, o.scripts.engine, [draft])
      },
      prepareHybridInterruption = () => {
        review()
        const ai = sourceAttackFactoryApply(npcPlanningMapGet, ais, [mapId]) as AuthorityAi | undefined
        if (!ai) throw Error('Source dialogue requires its current-map AI owner')
        const receipt = captureAuthorityAiActivity(ai, speaker),
          activity = readAuthorityAiActivity(receipt, ai)
        const main = readAuthorityAiOriginalFollowMainGoal(receipt, ai)
        if (activity.movement || (activity.pendingDoor && !main) || activity.combatTargetId || activity.fault)
          throw Error('Source dialogue interruption requires the defining active hybrid-goal cleanup owner')
        if (main && !_self.partyDrafts.get(draft)?.interruptedIds.has(speaker.sourcePath)) {
          const owner = _self._p_followerAi
          if (!owner) throw Error('Source dialogue interruption requires its actual Follow runtime')
          assertAuthorityOriginalFollowerAiWorld(
            owner,
            o.manager,
            _self.maps,
            ais,
            o.scripts,
            o.resources,
            o.social,
            o.player,
          )
          const cap = Reflect.apply(followerDialoguePrepare, ai, [
            owner,
            speaker.sourcePath,
          ]) as OriginalFollowerDialogueInterruption
          const state = _self.partyDrafts.get(draft)
          if (state) {
            state.interruptions = Object.freeze([...state.interruptions, cap])
            state.interruptedIds = new Set([...state.interruptedIds, speaker.sourcePath])
          } else {
            const created: PartyAiDraft = {
              party: _self.originalSocial!.party.snapshot(),
              orders: [],
              relocations: [],
              rotations: [],
              interruptions: Object.freeze([cap]),
              interruptedIds: new Set([speaker.sourcePath]),
              socialPrepared: false,
            }
            _self.partyDrafts.set(draft, created)
            draft.enlist({
              apply() {
                if (!created.prepared) throw Error('Follow dialogue draft was not sealed')
                created.prepared.apply()
              },
              rollback() {
                created.prepared?.rollback()
              },
            })
          }
        }
        review()
        readAuthorityAiActivity(receipt, ai)
      }
    const preparePlayerWalkingInterruption = (token: object) => {
      review()
      const movement = _self.movement,
        owner = _self.pcMotionOwner,
        prior = _self._p_dialogueWalkingDrafts.get(draft)
      if (prior) {
        if (prior !== movement) throw Error('Source dialogue walking route changed')
        return
      }
      if (!movement) return
      if (
        !owner ||
        !movement.native ||
        _self._p_nativeCombatRuntime ||
        movement.pendingAttack ||
        movement.pendingTravelId
      )
        throw Error('Source dialogue requires its defining walking route owner')
      _self.assertPcWalkDraft(draft)
      Reflect.apply(pcDialogueWalkInterrupt, owner, [world, token, draft])
      _self.stagePcWalkRoute(draft, [
        [_self, 'movement', null],
        [
          _self,
          'lastCommand',
          {
            id: movement.commandId,
            ...(movement.pendingUse ? { type: 'use', targetId: movement.pendingUse.targetId } : {}),
            status: 'interrupted',
            code: 'DIALOGUE_INTERRUPTED',
            message: 'Conversation interrupted movement',
          },
        ],
      ])
      // A committed arrival callback may retire its own host route. This
      // private, reversible receipt authorizes only that exact cancellation.
      const routes = _self._p_dialogueWalkingRoutes
      if (routes.has(movement)) throw Error('Source dialogue walking cancellation was replayed')
      const release = () => {
        _self._p_dialogueWalkingDrafts.delete(draft)
      }
      draft.enlist({
        apply: () => {
          routes.add(movement)
        },
        rollback: () => {
          routes.delete(movement)
          release()
        },
        publish: release,
        discard: release,
      })
      _self._p_dialogueWalkingDrafts.set(draft, movement)
      review()
    }
    const result = draft.guard(() => {
      review()
      const result = body(review, prepareHybridInterruption, preparePlayerWalkingInterruption)
      if (
        result &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof Reflect.get(result as object, 'then') === 'function'
      ) {
        void Promise.resolve(result).catch(() => {})
        throw Error('Source dialogue input body must finish synchronously')
      }
      review()
      return result
    })
    draft.enlist({ preflightApply: prefix, apply() {}, rollback: dispose, publish: dispose, discard: dispose })
    enlisted = true
    return result
  } finally {
    open = false
    _self._p_sourceDialogueReading = false
    if (!enlisted) dispose()
  }
}

export function _m_readFollowerTurnFactory(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalFollowerAi,
  id: string,
  draft?: ScriptTransactionDraft,
  phase: 'live' | 'finalizing' = 'live',
) {
  if (
    owner !== _self._p_followerAi ||
    _self.stopped ||
    _self.worldFault ||
    world !== _self.sourceSpellWorld ||
    !_self.options.pcMotion ||
    _self.options.npcMotion ||
    _self._p_nativeCombatRuntime ||
    _self._p_nativeCombatPolicy ||
    _self.combat.actionPointMode !== 'realtime'
  )
    throw Error('Follower turn requires its genuine noncombat Source world')
  if (draft) {
    if (phase === 'finalizing') assertScriptFinalizingDraft(_self.scripts.engine, draft)
    else _self.scripts.engine.assertDraft(draft)
  }
  const asset = _self._p_followerStandingArt.get(id),
    found = authorityEntities(_self.map).filter(actor => actor.sourcePath === id)
  if (!asset || found.length !== 1 || found[0]!.base.prototype !== 17256)
    throw Error('Follower turn lost its actual Source actor/art')
  assertAuthorityOriginalFollowerAiWorld(
    owner,
    _self.world.entityManager as unknown as Manager,
    _self.maps,
    _self.ais,
    _self.scripts,
    _self.resources,
    _self.originalSocial!,
    _self.player,
  )
  const ai = _self.ais.get(_self.map.id!)!,
    state = draft ? _self.partyDrafts.get(draft) : undefined,
    interruption = state?.interruptedIds.has(id)
      ? state.interruptions[[...state.interruptedIds].indexOf(id)]
      : undefined
  if (state?.interruptedIds.has(id) && !interruption) throw Error('Follower dialogue cleanup prefix expired')
  if (interruption) readOriginalFollowerDialogueInterruption(interruption, ai, id)
  return Object.freeze({ ...asset, actor: found[0]!, ai, partyPending: !!state, interruption })
}

export function _m_composeFollowerTurnPose(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalFollowerAi,
  id: string,
  word: number,
  draft: ScriptTransactionDraft,
  rotation: PreparedOriginalFollowerRotation,
): PreparedScriptParticipant {
  const factory = Reflect.apply(followerTurnFactoryRead, _self, [world, owner, id, draft, 'finalizing']) as ReturnType<
      AuthorityServer['readFollowerTurnFactory']
    >,
    state = _self.partyDrafts.get(draft)
  Reflect.apply(followerTurnPoseClaim, world, [owner, id, word, draft])
  if (!state) return rotation
  if (!state.prepared) throw Error('Compound follower Party candidate was not sealed')
  const rotations = Object.freeze([...state.rotations, rotation]),
    prepared = AuthorityAi.prepareWorldFollowers(
      _self.ais,
      state.party,
      _self.scripts.clockMs,
      state.relocations,
      state.orders,
      rotations,
      state.interruptions,
    ),
    pose = prepared.byMap.get(factory.actor.map.id!)?.originalPoses?.get(id)
  if (!pose || pose.mainGoal || pose.currentAid !== word)
    throw Error('Compound follower turn lost its final idle AI pose')
  // Facing cannot alter the already sealed movement tape. Compare only
  // bounded values and real identities, never stringify linked ECS graphs.
  const before = state.prepared.movementOperations,
    after = prepared.movementOperations,
    samePoint = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n, i) => n === b[i])
  if (
    before.length !== after.length ||
    before.some((a, i) => {
      const b = after[i]!
      return (
        a.actor !== b.actor ||
        a.reason !== b.reason ||
        a.from.map !== b.from.map ||
        a.to.map !== b.to.map ||
        !samePoint(a.from.location, b.from.location) ||
        !samePoint(a.to.location, b.to.location) ||
        !samePoint(a.from.offset, b.from.offset) ||
        !samePoint(a.to.offset, b.to.offset)
      )
    })
  )
    throw Error('Compound follower facing changed the sealed movement tape')
  state.rotations = rotations
  state.prepared = prepared
  let phase: 'prepared' | 'applied' | 'undone' | 'closed' = 'prepared'
  const current = () => {
    if (Reflect.apply(npcPlanningAiAid, factory.ai, [id]) !== word)
      throw Error('Compound follower pose was not installed by Party AI')
  }
  return Object.freeze({
    apply: () => {
      if (phase !== 'prepared') throw Error('Compound follower pose apply replay')
      current()
      phase = 'applied'
    },
    rollback: () => {
      if (phase === 'prepared' || phase === 'undone') return
      if (phase !== 'applied') throw Error('Closed compound follower pose rollback')
      current()
      phase = 'undone'
    },
    publish: () => {
      if (phase !== 'applied') throw Error('Unapplied compound follower pose publication')
      current()
      rotation.discard()
      phase = 'closed'
    },
    discard: () => {
      if (phase === 'closed') return
      if (phase === 'applied') throw Error('Undo compound follower pose before discard')
      rotation.discard()
      phase = 'closed'
    },
  })
}

export function _m_readBloodAnimationServices(_self: AuthorityServer, world: AuthorityOriginalSpellWorld): AuthorityOriginalBloodAnimationServices {
  if (_self.stopped || _self.worldFault) throw Error('Source blood server stopped or faulted')
  const b = _self._p_bloodAnimationServices
  if (
    !b ||
    b.world !== world ||
    _self.sourceSpellWorld !== world ||
    _self.bloodBirths !== b.owner ||
    _self.world.entityManager !== (b.manager as unknown) ||
    _self.map !== b.map ||
    _self.maps !== b.maps ||
    _self.player !== b.player ||
    _self.scripts !== b.scripts ||
    _self.liveReferences !== b.references ||
    _self.objectLights !== b.lights ||
    _self.sourceGroundOrder !== b.ground ||
    _self.spatialJournal !== b.spatial ||
    _self.calendar !== b.calendar ||
    !_self.itemBirthTerrains ||
    captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains) !== b.terrain
  )
    throw Error('Actual captured Source blood services required')
  Reflect.apply(bloodAnimationOwnerBindings, b.owner, [b.manager, b.scripts.engine, _self.ownership])
  return b
}

export function _m__p_pcCorpseServiceValues(_self: AuthorityServer): AuthorityPcCorpseServices {
  const runtime = _self._p_nativeCombatRuntime,
    world = runtime?.world ?? _self._p_pcCombatFactory?.world
  if (!world || (!runtime && !_self._p_sourceNpcBodyServices) || _self.stopped || _self.worldFault)
    throw Error('Actual active PC corpse runtime required')
  const field = (key: string): unknown => {
    const d = Object.getOwnPropertyDescriptor(_self, key)
    if (!d || !Object.hasOwn(d, 'value')) throw Error('PC corpse services require own DATA')
    return d.value
  }
  if (
    field('sourceSpellWorld') !== world ||
    !_self.nativeItemDrops ||
    !_self.sourceGroundOrder ||
    !_self.objectLights ||
    !_self.liveReferences
  )
    throw Error('Actual complete PC corpse services required')
  if (runtime) assertAuthorityOriginalSourceAttackNativeMetadata(runtime.world, runtime.native)
  // Standalone corpse services are world-owned. The PC's physical map can
  // change through the admitted native temple activation.
  const map = runtime ? _self.map : readAuthorityServerPcCombatOwners(_self, world).map
  return Object.freeze({
    world,
    native: runtime?.native ?? null,
    player: _self.player,
    map,
    manager: _self.world.entityManager as unknown as Manager,
    scripts: _self.scripts,
    resources: _self.resources,
    lights: _self.objectLights,
    pool: _self.eyeCandyPool!,
    references: _self.liveReferences,
    ground: _self.sourceGroundOrder,
    drops: _self.nativeItemDrops,
    ownership: _self.ownership,
  })
}

export function _m_pcCorpseRestoreRequest(_self: AuthorityServer, 
  owner: AuthorityOriginalPcCorpse,
  raw: unknown,
  death: OriginalPcDeathCheckpoint | null,
  resources: PreparedAuthorityResources,
): void {
  const scope = _self._p_pcCorpseRestoring
  if (
    !scope ||
    scope.owner !== owner ||
    owner !== _self._p_pcCorpse ||
    scope.raw !== raw ||
    scope.death !== death ||
    scope.resources !== resources
  )
    throw Error('Actual checkpoint corpse restore request required')
  _self._p_pcCorpseServiceValues()
}

export function _m__p_npcDestructionRoleValues(_self: AuthorityServer): AuthorityNpcDestructionServices {
  const s = _self._p_npcDestructionRoles
  if (
    !s ||
    _self.stopped ||
    _self.worldFault ||
    _self.sourceSpellWorld !== s.world ||
    (_self.world.entityManager as unknown) !== s.manager ||
    _self.map !== s.map ||
    _self.player !== s.player ||
    _self.scripts !== s.scripts ||
    _self.resources !== s.resources ||
    _self.items !== s.items ||
    _self.ownership !== s.ownership ||
    _self.liveReferences !== s.references ||
    _self.sourceGroundOrder !== s.ground ||
    _self.objectLights !== s.lights ||
    _self.eyeCandyPool !== s.pool ||
    _self.nativeItemDrops !== s.drops ||
    _self._p_npcCorpse !== s.corpse
  )
    throw Error('Actual Source NPC lifetime services are unavailable or replaced')
  for (const row of s.actors)
    if (row.kind === 'native-impact') {
      const runtime = _self._p_nativeCombatRuntime,
        damage = _self._p_nativeNpcDamageOwners
      if (
        !runtime ||
        runtime.world !== s.world ||
        runtime.native !== row.native ||
        runtime.inputs !== row.inputs ||
        !damage ||
        damage.actor !== row.actor ||
        damage.world !== s.world ||
        _self._p_sourceAttackTargetInitialMetadata.get(row.actor) !== row.metadata
      )
        throw Error('Actual World/Input/Native NPC lifetime tuple required')
    } else _self.readSpeechFacingOwners()
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityNpcDestructionRoster(s.world, _self, s.actors)
  return s
}

export function _m_assertNpcDestructionRestore(_self: AuthorityServer, 
  owner: AuthorityOriginalNpcDestruction,
  raw: unknown,
  clockMs: number,
  off: Readonly<Record<string, boolean>>,
): void {
  const r = _self._p_npcDestructionRestoring
  if (
    !r ||
    r.owner !== owner ||
    r.raw !== raw ||
    r.clockMs !== clockMs ||
    r.off !== off ||
    owner !== _self._p_npcDestruction
  )
    throw Error('Actual checkpoint lifetime restore request required')
  _self._p_npcDestructionRoleValues()
}

export function _m_assertNpcDestructionAiEventsAbsent(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalNpcDestruction,
  draft: ScriptTransactionDraft,
): void {
  const s = readAuthorityNpcDestructionOperation(owner, world, draft, 'ai'),
    actor = s.actor
  if (_self._p_npcDestruction !== owner || _self._p_npcDestructionRoleValues().world !== world)
    throw Error('Actual executing direct NPC AI removal required')
  if (_self._p_npcAgenda && _self.readNpcAgendaServerContext(_self._p_npcAgenda).rows.some(row => row.actor === actor))
    throw Error('Direct NPC destruction requires its actual Source agenda event10 cancellation')
  if (
    _self._p_npcMovementRuntime.some(row => row.actor === actor) ||
    [..._self.ais.values()].some(ai =>
      AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === actor.sourcePath),
    )
  )
    throw Error('Direct NPC destruction reached another AI or movement owner')
}

export function _m__p_bindNpcDestruction(_self: AuthorityServer): void {
  if (_self.actorAnimationAssets.every(row => row.kind === 'source-defender' || row.kind === 'follower')) return
  if (
    (!_self._p_speechFacingOwners && !_self._p_nativeCombatRuntime) ||
    !_self.sourceSpellWorld ||
    !_self.objectLights ||
    !_self.eyeCandyPool ||
    !_self.liveReferences ||
    !_self.sourceGroundOrder ||
    !_self.nativeItemDrops ||
    !_self.actorAnimationAssets.length
  )
    return
  if (_self._p_npcDestruction || _self._p_npcDestructionRoles) throw Error('NPC lifetime is already bound')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'),
    actors = api.readAuthorityNpcDestructionRoster(_self.sourceSpellWorld, _self)
  if (actors.length === 0) return
  _self._p_npcDestructionRoles = Object.freeze({
    world: _self.sourceSpellWorld,
    manager: _self.world.entityManager as unknown as Manager,
    map: _self.map,
    player: _self.player,
    scripts: _self.scripts,
    resources: _self.resources,
    items: _self.items,
    lights: _self.objectLights,
    pool: _self.eyeCandyPool,
    references: _self.liveReferences,
    ground: _self.sourceGroundOrder,
    drops: _self.nativeItemDrops,
    ownership: _self.ownership,
    corpse: _self._p_npcCorpse,
    actors,
  })
  const token = Object.freeze({})
  _self._p_npcDestructionConstructing = token
  try {
    _self._p_npcDestruction = new AuthorityOriginalNpcDestruction(_self, token)
    api.bindAuthorityNpcDestructionWorld(_self.sourceSpellWorld, _self, _self._p_npcDestruction, actors)
    _self.items.bindNpcDestruction(_self._p_npcDestruction)
    _self.scripts.bindNpcDestruction(_self._p_npcDestruction)
  } catch (error) {
    _self._p_npcDestruction?.dispose()
    _self._p_npcDestruction = null
    _self._p_npcDestructionRoles = null
    throw error
  } finally {
    _self._p_npcDestructionConstructing = null
  }
}

export function _m__p_npcCorpseServiceValues(_self: AuthorityServer): AuthorityNpcCorpseServices {
  const common = _self._p_pcCorpseServiceValues(),
    damage = _self._p_nativeNpcDamageOwners
  if (
    !damage ||
    !_self._p_nativeNpcDamage ||
    damage.world !== common.world ||
    damage.native !== common.native ||
    damage.resources !== common.resources ||
    damage.actor === _self.player ||
    damage.actor === _self._p_nativeCombatRuntime!.actor ||
    damage.actor.base.type !== 'Npc' ||
    _self._p_sourceAttackTargetInitialMetadata.get(damage.actor) !== damage.metadata
  )
    throw Error('Actual declared NPC corpse factory tuple required')
  const items = Object.getOwnPropertyDescriptor(_self, 'items')
  if (
    !items ||
    !Object.hasOwn(items, 'value') ||
    items.value !== _self.items ||
    _self.items.ownership !== common.ownership
  )
    throw Error('Actual NPC corpse item lifecycle required')
  return Object.freeze({ ...common, native: damage.native, actor: damage.actor, items: _self.items })
}

export function _m__p_corpseInteractionValues(_self: AuthorityServer): CorpseInteractionServices {
  const common = _self._p_npcCorpseServiceValues()
  if (
    !_self._p_npcCorpse ||
    !_self.gold ||
    _self.gold.ownership !== common.ownership ||
    !_self._p_nativeTargetGoldGrid ||
    _self._p_nativeTargetGoldGrid.actorId !== common.actor.sourcePath
  )
    throw Error('Actual declared NPC Gold corpse services required')
  return Object.freeze({
    ...common,
    corpse: _self._p_npcCorpse,
    gold: _self.gold,
    nativeInventory: _self._p_nativeTargetGoldGrid,
  })
}

export function _m_npcCorpseRestoreRequest(_self: AuthorityServer, 
  owner: AuthorityOriginalNpcCorpse,
  raw: unknown,
  death: OriginalNpcDeathCheckpoint | null,
  resources: PreparedAuthorityResources,
): void {
  const scope = _self._p_npcCorpseRestoring
  if (
    !scope ||
    scope.owner !== owner ||
    owner !== _self._p_npcCorpse ||
    scope.raw !== raw ||
    scope.death !== death ||
    scope.resources !== resources
  )
    throw Error('Actual checkpoint NPC corpse restore request required')
  _self._p_npcCorpseServiceValues()
}

export function _m_assertNpcCorpseAiEventsAbsent(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalNpcCorpse,
  draft: ScriptTransactionDraft,
): void {
  const s = readAuthorityNpcCorpseOperation(owner, world, draft, 'ai'),
    actor = s.actor
  if (s.world !== world || _self._p_npcCorpse !== owner || _self._p_npcCorpseServiceValues().actor !== actor)
    throw Error('Actual executing NPC corpse AI removal required')
  // The declared defender is an initial Source allocation, not a generated
  // copy. Its only possible initial event10 owner is the actual Source
  // agenda. A matched row needs that owner's complete cancellation path.
  if (_self._p_npcAgenda && _self.readNpcAgendaServerContext(_self._p_npcAgenda).rows.some(row => row.actor === actor))
    throw Error('NPC corpse requires its actual Source agenda event10 cancellation')
  if (
    _self._p_npcMovementRuntime.some(row => row.actor === actor) ||
    [..._self.ais.values()].some(ai =>
      AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === actor.sourcePath),
    )
  )
    throw Error('NPC corpse cannot absorb another actor AI or movement owner')
}

export function _m__p_bindNativeCombatRuntime(_self: AuthorityServer): void {
  const policy = _self._p_nativeCombatPolicy
  if (!policy) return
  const world = _self.sourceSpellWorld,
    actor = [..._self._p_sourceAttackInitialMetadata.keys()].find(row => row.sourcePath === policy.actorId)
  if (
    _self._p_nativeCombatRuntime ||
    !world ||
    !actor ||
    _self._p_sourceAttackInitialMetadata.size !== 1 ||
    !_self._p_attackPlanningFactory ||
    !_self.merchantInventoryHost ||
    !_self.groundSources ||
    !_self.projectileBirths
  )
    throw new Error('Native combat requires its complete actual startup declaration and factory')
  const metadata = sourceAttackFactoryApply(sourceAttackInitialMetadataRead, _self, [
      world,
      actor,
    ]) as OriginalNpcEquipmentContent,
    motion = sourceAttackFactoryApply(sourceAttackInitialMotionContentRead, _self, [
      world,
      actor,
    ]) as OriginalSourceAttackMotionContent | null
  if (!motion) throw new Error('Native combat requires sealed startup motion content')
  const inputs = new AuthorityOriginalSourceAttackInputs({
    world,
    host: _self.merchantInventoryHost,
    sources: _self.groundSources,
    metadata,
    actor,
  })
  let native: AuthorityOriginalAttackNative | undefined
  try {
    native = new AuthorityOriginalAttackNative(world, inputs)
    bindAuthorityOriginalSourceAttack(world, native, _self)
    bindOriginalSourceAttackMotionContent(motion, world, inputs)
    for (const asset of _self.actorAnimationAssets)
      if (asset.kind === 'native-impact')
        Reflect.apply(nativeTargetRotationEnroll, world, [
          native,
          asset.content as import('../OriginalActorArtContent').OriginalNativeNpcArtContent,
        ])
    _self._p_nativeCombatRuntime = Object.freeze({
      world,
      actor,
      inputs,
      native,
      motion,
      home: Object.freeze(position(actor)),
    })
    const corpseToken = Object.freeze({})
    _self._p_pcCorpseConstructing = corpseToken
    try {
      _self._p_pcCorpse = new AuthorityOriginalPcCorpse(_self, corpseToken)
    } finally {
      _self._p_pcCorpseConstructing = null
    }
    if (!_self.calendar) throw new Error('Native running fatigue requires its actual Calendar')
    _self._p_nativeRunningFatigueOwners = Object.freeze({
      world,
      native,
      actor,
      metadata,
      manager: _self.world.entityManager as unknown as Manager,
      map: _self.map,
      scripts: _self.scripts,
      resources: _self.resources,
      calendar: _self.calendar,
      sources: _self.groundSources,
      social: _self.originalSocial!,
    })
    _self._p_nativeRunningFatigue = new AuthorityNativeRunningFatigue(_self, world, actor)
    sourceAttackFactoryApply(nativeRunningFatigueInitialize, _self._p_nativeRunningFatigue, [])
    for (const [target, metadata] of _self._p_sourceAttackTargetInitialMetadata) {
      if (_self._p_nativeNpcDamage || !_self.calendar || !_self.originalSocial)
        throw new Error('One declared Native defender requires actual Calendar and Social owners')
      _self._p_nativeNpcDamageOwners = Object.freeze({
        world,
        native,
        attacker: actor,
        actor: target,
        metadata,
        manager: _self.world.entityManager as unknown as Manager,
        map: _self.map,
        scripts: _self.scripts,
        resources: _self.resources,
        calendar: _self.calendar,
        social: _self.originalSocial,
        sources: _self.groundSources,
      })
      _self._p_nativeNpcDamage = new AuthorityNativeNpcDamage(_self, world, target)
      sourceAttackFactoryApply(nativeNpcDamageInitialize, _self._p_nativeNpcDamage, [])
    }
    if (_self._p_nativeNpcDamage) {
      const token = Object.freeze({})
      _self._p_npcCorpseConstructing = token
      try {
        _self._p_npcCorpse = new AuthorityOriginalNpcCorpse(_self, token)
        _self.items.bindNpcCorpse(_self._p_npcCorpse)
      } finally {
        _self._p_npcCorpseConstructing = null
      }
    }
    _self._p_nativeTargetGoldBootstrap = false
    if (_self._p_npcCorpse) {
      const token = Object.freeze({})
      _self._p_corpseInteractionConstructing = token
      try {
        _self._p_corpseInteractions = new CorpseInteractions(_self, token)
      } finally {
        _self._p_corpseInteractionConstructing = null
      }
    }
  } catch (error) {
    _self._p_corpseInteractions?.clear()
    _self._p_corpseInteractions = null
    _self._p_nativeTargetGoldBootstrap = false
    _self._p_sourceDialogueVicinityFactory = null
    _self._p_pcCombatFactory = null
    _self._p_npcCorpse?.dispose()
    _self._p_npcCorpse = null
    _self._p_pcCorpse?.dispose()
    _self._p_pcCorpse = null
    _self._p_nativeRunningFatigue?.dispose()
    _self._p_nativeRunningFatigue = null
    _self._p_nativeRunningFatigueOwners = null
    _self._p_nativeNpcDamage?.dispose()
    _self._p_nativeNpcDamage = null
    _self._p_nativeNpcDamageOwners = null
    _self._p_nativeCombatRuntime = null
    if (native) disposeAuthorityOriginalAttackNative(native)
    inputs.dispose()
    throw error
  }
}

export function _m_readNativeRunningFatigueOwners(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthorityNativeRunningFatigueOwners {
  const runtime = _self._p_nativeCombatRuntime,
    o = _self._p_nativeRunningFatigueOwners
  if (
    !runtime ||
    !o ||
    world !== runtime.world ||
    world !== o.world ||
    actor !== runtime.actor ||
    actor !== o.actor ||
    runtime.native !== o.native ||
    (coordinator !== undefined && coordinator !== _self._p_nativeRunningFatigue)
  )
    throw new Error('Actual Native actor running-fatigue factory required')
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, runtime.actor])
  if (sourceAttackFactoryApply(sourceAttackInitialMetadataRead, _self, [world, actor]) !== o.metadata)
    throw new Error('Native actor fatigue metadata changed')
  for (const [key, value] of [
    ['calendar', o.calendar],
    ['groundSources', o.sources],
    ['originalSocial', o.social],
  ] as const) {
    const d = npcPlanningDescriptor(_self, key)
    if (!d || !npcPlanningHasOwn(d, 'value') || d.value !== value)
      throw new Error('Native fatigue supplier changed: ' + key)
  }
  return o
}

export function _m_readNativeRunningFatigueCoordinator(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityNativeRunningFatigue {
  const o = sourceAttackFactoryApply(nativeRunningFatigueOwnersRead, _self, [
      world,
      actor,
    ]) as AuthorityNativeRunningFatigueOwners,
    owner = _self._p_nativeRunningFatigue
  if (!owner) throw new Error('Actual Native running-fatigue coordinator unavailable')
  assertAuthorityNativeRunningFatigueCoordinator(owner, o.resources, o.actor)
  return owner
}

export function _m_readNativeNpcDamageOwners(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthorityNativeNpcDamageOwners {
  const runtime = _self._p_nativeCombatRuntime,
    o = _self._p_nativeNpcDamageOwners
  if (
    !runtime ||
    !o ||
    world !== runtime.world ||
    world !== o.world ||
    actor !== o.actor ||
    runtime.native !== o.native ||
    runtime.actor !== o.attacker ||
    (coordinator !== undefined && coordinator !== _self._p_nativeNpcDamage)
  )
    throw new Error('Actual declared Native defender damage factory required')
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, runtime.actor])
  for (const [key, value] of [
    ['calendar', o.calendar],
    ['originalSocial', o.social],
    ['groundSources', o.sources],
  ] as const) {
    const d = npcPlanningDescriptor(_self, key)
    if (!d || !npcPlanningHasOwn(d, 'value') || d.value !== value)
      throw new Error('Native defender damage supplier changed: ' + key)
  }
  if (sourceAttackFactoryApply(sourceAttackTargetMetadataRead, _self, [world, runtime.actor, actor]) !== o.metadata)
    throw new Error('Native defender metadata changed')
  return o
}

export function _m_assertTimedSpellComponentOwner(_self: AuthorityServer, backend: AuthorityOriginalItemSpellBackend): void {
  const f = _self._p_sourceAttackFactory
  npcPlanningCheck(
    f &&
      !_self.stopped &&
      !_self.worldFault &&
      _self._p_sourceAttackFactoryWorld === _self.world &&
      f.world === _self.sourceSpellWorld &&
      f.casting === _self.originalSpellCasting &&
      f.manager === (_self.world.entityManager as unknown) &&
      f.map === _self.map &&
      f.maps === _self.maps &&
      f.player === _self.player &&
      f.scripts === _self.scripts &&
      f.resources === _self.resources &&
      f.references === _self.liveReferences &&
      _self.originalSpellRuns &&
      _self.itemSpellContent === _self._p_sourceAttackSpellContent &&
      _self._p_sourceAttackSpellContent?.definition(189) &&
      _self._p_expertiseEffects,
    'actual Source timed component factory required',
  )
  npcPlanningCheck(
    ammoNativeApply(ammoNativeBackend, f.world, []) === backend,
    'timed component backend belongs to another World',
  )
  assertAuthorityOriginalTimedComponentRunOwner(f.casting, backend, f.world, _self.originalSpellRuns)
  assertAuthorityOriginalCastingSourceBindingMetadata(f.casting, backend, f.world)
  timedSpellAssertEffects(_self._p_expertiseEffects, _self.resources, _self.player)
}

export function _m_assertTimedSpellComponentRun(_self: AuthorityServer, 
  backend: AuthorityOriginalItemSpellBackend,
  token: AuthorityOriginalSpellRun,
  target: AuthorityEntity,
  operation: 'add' | 'remove' | 'hp' | 'fatigue' | 'fx-forward' | 'fx-reverse',
  draft: ScriptTransactionDraft,
): void {
  timedSpellAssertOwner.call(_self, backend)
  _self.scripts.engine.assertDraft(draft)
  draft.guard(() => {
    const row = timedSpellReadRun.call(_self.originalSpellRuns!, token, draft),
      f = row.fields
    npcPlanningCheck(
      f.definitionId === 189 &&
        f.sourceType === -1 &&
        row.source === null &&
        row.parent === _self.player &&
        row.target === target &&
        f.attacker.currentHandle.low === 0 &&
        f.attacker.currentHandle.high === 0 &&
        (operation === 'remove' || operation === 'fx-reverse'
          ? f.action === 2 && f.flags === 0x15
          : f.action === 0 && f.flags === 5),
      'actual consumed189 component phase and retained actors required',
    )
  })
}

export function _m_stageTimedSpellComponent(_self: AuthorityServer, 
  backend: AuthorityOriginalItemSpellBackend,
  token: AuthorityOriginalSpellRun,
  target: AuthorityEntity,
  operation: 'add' | 'remove' | 'hp' | 'fatigue',
  draft: ScriptTransactionDraft,
): void {
  timedSpellAssertRun.call(_self, backend, token, target, operation, draft)
  draft.guard(() => {
    if (operation === 'add') timedSpellAddEffect.call(_self._p_expertiseEffects!, target.sourcePath, 318, 6, draft)
    else if (operation === 'remove')
      timedSpellRemoveEffect.call(_self._p_expertiseEffects!, target.sourcePath, 318, draft)
    else if (operation === 'hp') {
      if (target === _self.player) {
        timedSpellHealHp.call(_self.resources, '0', 25, draft)
        return
      }
      // Match the existing script-healing route: the genuine NPC owner owns
      // health notifications, native recovery enrollment and agenda state.
      const npc = _self._p_sourceNpcScriptDamage.get(target.sourcePath)
      if (npc) sourceAttackFactoryApply(sourceNpcHealHp, npc, [target.sourcePath, 25, draft])
      else {
        npcPlanningCheck(
          _self._p_nativeNpcDamage && _self._p_nativeNpcDamageOwners?.actor === target,
          'actual timed Heal NPC coordinator required',
        )
        healAuthorityNativeNpcHp(_self._p_nativeNpcDamage, target.sourcePath, 25, draft)
      }
    } else {
      npcPlanningCheck(operation === 'fatigue', 'unknown timed component operation')
      timedSpellHealFatigue.call(_self.resources, target === _self.player ? '0' : target.sourcePath, 25, draft)
    }
  })
}

export function _m_nativeDialogueVicinityServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const runtime = _self._p_nativeCombatRuntime,
    f = _self._p_attackPlanningFactory,
    queries = f?.dialogueQueries
  npcPlanningCheck(
    runtime &&
      runtime.world === world &&
      runtime.native === native &&
      f &&
      f.attack === _self._p_sourceAttackFactory &&
      f.attack.world === world &&
      f.attack.player === player &&
      queries,
    'actual installed Native dialogue vicinity tuple required',
  )
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityNativeDialogueVicinityServices(world, _self, native, player, draft)
  const raw = createAuthorityRawPlanningData(),
    review = () => {
      npcPlanningCheck(
        _self._p_nativeCombatRuntime === runtime &&
          _self._p_attackPlanningFactory === f &&
          f.attack === _self._p_sourceAttackFactory &&
          !_self.stopped &&
          !_self.worldFault,
        'Native dialogue vicinity factory changed',
      )
      for (const [key, value] of [
        ['sourceSpellWorld', world],
        ['player', player],
        ['scripts', f.attack.scripts],
        ['resources', f.attack.resources],
        ['liveReferences', f.attack.references],
        ['sourceGroundOrder', f.attack.ground],
        ['staticReferenceQueries', queries],
      ] as const)
        npcPlanningCheck(
          planningOwn(raw, _self, key) === value,
          'Native dialogue vicinity installed owner changed: ' + key,
        )
      assertAuthorityRawPlanningData(raw)
    }
  let retained = false,
    released = false
  const close = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, f.attack.scripts.engine, [draft])
    draft.enlist({ preflightApply: review, apply() {}, rollback: close, publish: close, discard: close })
    retained = true
    return npcPlanningFreeze({ queries, ground: f.attack.ground, review })
  } finally {
    if (!retained) close()
  }
}

export function _m_sourceDialogueVicinityServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  token: object,
) {
  const f = _self._p_sourceDialogueVicinityFactory
  npcPlanningCheck(
    f && f.world === world && f.player === player,
    'actual installed Source dialogue vicinity tuple required',
  )
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthoritySourceDialogueVicinityServices(world, _self, player, draft, token)
  const raw = createAuthorityRawPlanningData(),
    review = () => {
      npcPlanningCheck(
        _self._p_sourceDialogueVicinityFactory === f && !_self.stopped && !_self.worldFault,
        'Source dialogue vicinity factory changed',
      )
      for (const [key, value] of [
        ['sourceSpellWorld', world],
        ['world', f.hostWorld],
        ['map', f.map],
        ['player', player],
        ['scripts', f.scripts],
        ['resources', f.resources],
        ['liveReferences', f.references],
        ['sourceGroundOrder', f.ground],
        ['staticReferenceQueries', f.queries],
      ] as const)
        npcPlanningCheck(
          planningOwn(raw, _self, key) === value,
          'Source dialogue vicinity installed owner changed: ' + key,
        )
      npcPlanningCheck(
        planningField(raw, f.hostWorld, 'entityManager') === f.manager,
        'Source dialogue vicinity Manager changed',
      )
      assertAuthorityRawPlanningData(raw)
    }
  let retained = false,
    released = false
  const close = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, f.scripts.engine, [draft])
    draft.enlist({ preflightApply: review, apply() {}, rollback: close, publish: close, discard: close })
    retained = true
    return npcPlanningFreeze({ queries: f.queries, ground: f.ground, review })
  } finally {
    if (!retained) close()
  }
}

export function _m_nativePcDeathResourceRestore(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative | null,
  resources: AuthorityResources,
  player: AuthorityEntity,
  raw: unknown,
  clockMs: number,
  character: unknown,
): OriginalPcDeathCheckpoint {
  const scope = _self._p_pcDeathResourceRestore,
    runtime = _self._p_nativeCombatRuntime
  if (
    !scope ||
    scope.runtime !== runtime ||
    (runtime?.native ?? null) !== native ||
    (runtime?.world ?? _self._p_pcCombatFactory?.world) !== world ||
    _self.sourceSpellWorld !== world ||
    resources !== _self.resources ||
    player !== _self.player ||
    raw !== scope.raw ||
    clockMs !== scope.clockMs ||
    character !== scope.character ||
    _self.stopped ||
    _self.worldFault
  )
    throw new Error('Actual native PC death Resource restore request required')
  if (native) assertAuthorityOriginalSourceAttackNativeMetadata(world, native)
  else readAuthorityServerPcCombatOwners(_self, world)
  return scope.death
}

export function _m_nativePcUnconsciousResourceRestore(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  resources: AuthorityResources,
  player: AuthorityEntity,
  raw: unknown,
  clockMs: number,
  character: unknown,
): OriginalNativeCombatCheckpoint {
  const scope = _self._p_pcUnconsciousResourceRestore,
    runtime = _self._p_nativeCombatRuntime
  if (
    !scope ||
    scope.runtime !== runtime ||
    !runtime ||
    runtime.world !== world ||
    runtime.native !== native ||
    _self.sourceSpellWorld !== world ||
    resources !== _self.resources ||
    player !== _self.player ||
    raw !== scope.raw ||
    clockMs !== scope.clockMs ||
    character !== scope.character ||
    _self.stopped ||
    _self.worldFault
  )
    throw new Error('Actual native unconsciousness Resource restore request required')
  assertAuthorityOriginalSourceAttackNativeMetadata(world, native)
  return scope.image
}

export function _m_nativeNpcDeathResourceRestore(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
  resources: AuthorityResources,
  raw: unknown,
  clockMs: number,
  character: unknown,
) {
  const scope = _self._p_npcDeathResourceRestore,
    runtime = _self._p_nativeCombatRuntime
  if (
    !scope ||
    scope.runtime !== runtime ||
    !runtime ||
    runtime.world !== world ||
    runtime.native !== native ||
    _self.sourceSpellWorld !== world ||
    resources !== _self.resources ||
    raw !== scope.raw ||
    clockMs !== scope.clockMs ||
    character !== scope.character ||
    _self.stopped ||
    _self.worldFault
  )
    throw new Error('Actual native NPC death Resource restore request required')
  assertAuthorityOriginalSourceAttackNativeMetadata(world, native)
  return Object.freeze({ npcDeath: scope.npcDeath, pcDeath: scope.pcDeath })
}

export function _m__p_validateNativeBloodTimers(_self: AuthorityServer, 
  image: Pick<OriginalNativeCombatCheckpoint, 'pcDeath' | 'npcDeath' | 'blood'>,
  engine: Pick<ReturnType<ScriptEngine['snapshot']>, 'scheduled'>,
  consumed = _self._p_pcCorpse?.consumed() ?? false,
  npcConsumed = _self._p_npcCorpse?.consumed() ?? false,
): void {
  const events = engine.scheduled.flatMap(call =>
    call.event?.kind === 'original-corpse-decay' ? [{ dueMs: call.dueMs, event: call.event }] : [],
  )
  _self._p_validateNativeBloodEvents(image, events, consumed)
  _self._p_validateNativeNpcDeathEvents(
    image,
    events,
    engine.scheduled.flatMap(call =>
      call.event?.kind === 'original-combat-focus' ? [{ dueMs: call.dueMs, event: call.event }] : [],
    ),
    npcConsumed,
  )
}

export function _m__p_validateNativeNpcDeathEvents(_self: AuthorityServer, 
  image: Pick<OriginalNativeCombatCheckpoint, 'npcDeath'>,
  events: ReturnType<typeof readScriptFinalizingCorpseDecayEvents>,
  focus: ReturnType<typeof readScriptFinalizingCombatFocusEvents>,
  consumed = _self._p_npcCorpse?.consumed() ?? false,
): void {
  validateOriginalNpcDeathQueues(
    image.npcDeath,
    events.filter(row => row.event.holderId === image.npcDeath?.actorId),
    focus,
    clock => {
      if (!_self.calendar) throw new Error('NPC death checkpoint requires its actual Calendar')
      const at = readOriginalCalendarDateTimeAtElapsed(_self.calendar, clock)
      return { seconds: originalItemDecayGameSeconds(at), second: Math.floor((at.milliseconds >>> 0) / 1000) % 60 }
    },
    consumed,
  )
}

export function _m__p_validateNativeBloodEvents(_self: AuthorityServer, 
  image: Pick<OriginalNativeCombatCheckpoint, 'pcDeath' | 'npcDeath' | 'blood'>,
  events: ReturnType<typeof readScriptFinalizingCorpseDecayEvents>,
  consumed = false,
): void {
  const pc = events.filter(row => row.event.holderId === _self.player.id)
  validateOriginalPcDeathDecayQueue(
    image.pcDeath?.result ?? null,
    _self.player.id,
    pc,
    clock => {
      if (!_self.calendar) throw new Error('PC corpse checkpoint requires its actual calendar')
      const at = readOriginalCalendarDateTimeAtElapsed(_self.calendar, clock)
      return { seconds: originalItemDecayGameSeconds(at), second: Math.floor((at.milliseconds >>> 0) / 1000) % 60 }
    },
    consumed,
  )
  validateOriginalBloodDecayQueue(
    image.blood.map(row => ({ id: row.state.actorId, decays: row.decays })),
    events.filter(row => row.event.holderId !== _self.player.id && row.event.holderId !== image.npcDeath?.actorId),
    clock => {
      if (!_self.calendar) throw new Error('Blood decay checkpoint requires its actual calendar')
      return originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(_self.calendar, clock))
    },
  )
}

export function _m__p_nativeCombatAiFacts(_self: AuthorityServer, 
  draft?: ScriptTransactionDraft,
): NativeCombatDecisionFacts & NativeRetaliationFacts & { regroup: NativeCombatRegroupFacts } {
  const runtime = _self._p_nativeCombatRuntime,
    policy = _self._p_nativeCombatAiPolicy
  if (!runtime || runtime.world !== _self.sourceSpellWorld || _self.stopped || _self.worldFault)
    throw new Error('Native AI requires its actual startup owner')
  // Authenticate the Native/World tuple before observing actors or services.
  assertAuthorityOriginalSourceAttackNativeMetadata(runtime.world, runtime.native)
  const status = readAuthorityOriginalSourceAttackStatus(runtime.world, runtime.native),
    actor = runtime.actor,
    player = _self.player,
    sameMap = actor.map === player.map && actor.map === _self.map,
    actorLife = readAuthorityResourceActor(_self.resources, actor, draft),
    playerLife = readAuthorityResourceActor(_self.resources, player, draft),
    enabled = (entity: AuthorityEntity) =>
      !entity.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) &&
      !(draft
        ? draft.objectIsOff(entity === player ? player.id : entity.sourcePath)
        : (entity.scriptOff ?? entity.base.flags.has('Off'))),
    heartbeatId = `${actor.sourcePath}#19`,
    liveHeartbeat = _self.scripts.engine.peekBinding(heartbeatId),
    pendingHeartbeat = draft?.attachmentBinding(heartbeatId),
    heartbeatAllowed = draft
      ? !pendingHeartbeat ||
        (pendingHeartbeat.scriptId === liveHeartbeat?.scriptId && _self.scripts.canRunAi(actor.sourcePath))
      : _self.scripts.canRunAi(actor.sourcePath),
    actorAvailable =
      sameMap &&
      actorLife.life === 'conscious' &&
      enabled(actor) &&
      heartbeatAllowed &&
      _self.activeConversation?.targetId !== actor.sourcePath,
    targetAvailable = sameMap && playerLife.life === 'conscious' && enabled(player),
    origin = draft ? draft.stationaryObjectPose(actor.sourcePath).location : position(actor),
    target = draft ? draft.stationaryObjectPose(player.id).location : position(player),
    withinSight =
      !!policy &&
      Math.max(Math.abs(origin[0] - target[0]), Math.abs(origin[1] - target[1])) <= policy.sightRangeTiles,
    targetVisible =
      actorAvailable &&
      targetAvailable &&
      withinSight &&
      hasTileLineOfSight(origin, target, (x, y) => isAuthorityTileOpaque(actor.map, _self.doors, x, y))
  const atHome = origin[0] === runtime.home[0] && origin[1] === runtime.home[1]
  const enemyInReach = targetVisible && Math.abs(origin[0] - target[0]) + Math.abs(origin[1] - target[1]) === 1
  const posture = combatRetreatPosture(
    (100 * actorLife.hitPoints) / actorLife.maxHitPoints,
    policy?.retreatAtHealthPercent,
    atHome,
    enemyInReach,
  )
  const regroup = Object.freeze({
    posture,
    postReachable: posture === 'return-to-post' && actorAvailable && !actor.map.isTileBlocked(...runtime.home),
    ownsIdleGoal: status.rootGoal === 2,
  })
  return Object.freeze({
    clockMs: draft ? draft.gameClockMs() : _self.scripts.clockMs,
    actorAvailable,
    targetAvailable,
    targetVisible,
    sourceFightFocus: readAuthorityOriginalNativeFightFocus(runtime.world, _self, runtime.native, draft),
    nativeActive: status.active,
    nativePending: status.pending,
    nativeCanYieldToAttack: nativeCombatGoalCanYield(status.active, status.pending, status.rootGoal),
    nativeCanYieldToRetaliation: nativeCombatGoalCanYield(status.active, status.pending, status.rootGoal),
    regroup,
  })
}

export function _m__p_advanceNativeCombatAi(_self: AuthorityServer, previousClockMs: number): boolean {
  const policy = _self._p_nativeCombatAiPolicy
  if (!_self._p_nativeCombatRuntime) return false
  const sourceDue = nativeCombatDecisionDue(previousClockMs, _self.scripts.clockMs, 250),
    moduleDue = !!policy && nativeCombatDecisionDue(previousClockMs, _self.scripts.clockMs, policy.thinkGameMs)
  if (!sourceDue && !moduleDue) return false
  const facts = _self._p_nativeCombatAiFacts()
  const intent = chooseNativeCombatAction(facts, sourceDue, moduleDue, facts.regroup)
  if (intent !== 'retaliate' && intent !== 'attack' && intent !== 'return-to-post') return false
  const runtime = _self._p_nativeCombatRuntime!
  // An authored hostile intent still honors the original WillKos22 hook.
  // Scripts and the native request share one authoritative transaction/RNG.
  const transaction = _self.scripts.engine.prepareHostDraft(
    draft => {
      const current = () => {
        const state = _self._p_nativeCombatAiFacts(draft)
        return chooseNativeCombatAction(state, sourceDue, moduleDue, state.regroup)
      }
      if (intent === 'return-to-post') {
        if (current() === 'return-to-post') {
          const [x, y] = runtime.home
          requestAuthorityOriginalSourceMove(runtime.world, runtime.native, { low: y, high: x }, 0, draft)
        }
        return
      }
      if (intent === 'retaliate') {
        executeNativeRetaliation(_self._p_nativeCombatAiFacts(draft), {
          stillEligible: () => current() === 'retaliate',
          requestFightingAction: () =>
            requestAuthorityOriginalNativeRetaliation(runtime.world, _self, runtime.native, draft),
        })
        return
      }
      executeNativeCombatDecision(_self._p_nativeCombatAiFacts(draft), {
        checkPermission: () => {
          const id = `${runtime.actor.sourcePath}#22`,
            binding = draft.attachmentBinding(id)
          return (
            !binding ||
            draft.invoke({
              scriptId: binding.scriptId,
              attachmentId: id,
              attachmentPoint: 22,
              triggererId: _self.player.id,
              attacheeId: runtime.actor.sourcePath,
              playerId: _self.player.id,
            })
          )
        },
        stillEligible: () => current() === 'attack',
        requestAttack: () =>
          requestAuthorityOriginalSourceAttack(runtime.world, runtime.native, _self.player, 0, draft) === 1,
      })
    },
    { scriptId: 'engine:native-combat-ai', line: 0 },
  )
  transaction.commit()
  transaction.flushEffects()
  if (transaction.publicationErrors.length)
    throw new AggregateError(transaction.publicationErrors, 'Native AI publication failed')
  _self.aiActionsChanged = true
  return true // A veto may still have committed script effects.
}

export function _m__p_nativeAmmoProfileAvailable(_self: AuthorityServer): boolean {
  return (
    !_self.stopped &&
    !_self.worldFault &&
    !!_self.ammunition &&
    !!_self.ammunitionSource &&
    !!_self.ammoBirthContent &&
    !!_self.sourceSpellWorld &&
    ammoNativeApply(ammoNativeWorldShared, _self.sourceSpellWorld, []) &&
    !!_self.originalSpellCasting &&
    !!_self.liveReferences &&
    !!_self.merchantInventoryHost &&
    !!_self.merchantInventoryContent &&
    !!_self.originalSocial &&
    !!_self.itemBirths &&
    !!_self.npcBirths &&
    !!_self.gold &&
    !_self.ownedItemSpellBackend &&
    !_self._p_npcHealingSource &&
    !_self._p_npcHealingBackend &&
    !_self._p_npcHealingQueue &&
    !_self._p_npcHealingRender
  )
}

export function _m__p_bindNativeAmmoRuntime(_self: AuthorityServer): void {
  if (!_self._p_nativeAmmoProfileAvailable()) return
  if (
    _self._p_ammoNativeContext ||
    _self._p_ammoNativeService ||
    _self._p_ammoNativeJournal ||
    _self._p_ammoNativeCache ||
    _self._p_ammoNativeEffects
  )
    throw new Error('Native ammunition runtime may activate only once')
  const manager = _self.world.entityManager as unknown as Manager,
    ownership = _self.ownership,
    engine = _self.scripts.engine,
    references = _self.liveReferences!,
    ammo = _self.ammunition!,
    source = _self.ammunitionSource!,
    sourceWorld = _self.sourceSpellWorld!,
    host = _self.merchantInventoryHost!,
    social = _self.originalSocial!,
    casting = _self.originalSpellCasting!,
    backend = ammoNativeApply(ammoNativeBackend, sourceWorld, []) as AuthorityOriginalItemSpellBackend,
    content = _self.ammoBirthContent!,
    merchantContent = _self.merchantInventoryContent!,
    itemBirths = _self.itemBirths!,
    npcBirths = _self.npcBirths!,
    gold = _self.gold!
  let cache: AuthorityOriginalMtAiCache | undefined,
    journal: AuthorityOriginalInventoryPresentation | undefined,
    effects: AuthorityOriginalInventoryEffects | undefined,
    service: AuthorityOriginalAmmunitionNative | undefined
  try {
    cache = new AuthorityOriginalMtAiCache({
      manager,
      ownership,
      engine,
      references,
      initial: 'fresh-empty-mt-ai-40-v1',
    })
    journal = new AuthorityOriginalInventoryPresentation({ manager, ownership, engine, references, ammo, cache })
    effects = new AuthorityOriginalInventoryEffects({
      manager,
      ownership,
      engine,
      references,
      ammo,
      world: sourceWorld,
      presentation: journal,
    })
    const owners: AuthorityAmmoNativeServerOwners = npcPlanningFreeze({
        manager,
        ownership,
        engine,
        references,
        scripts: _self.scripts,
        player: _self.player,
        entityWorld: _self.world,
        maps: _self.maps,
        sourceWorld,
        casting,
        backend,
        host,
        social,
        ammo,
        source,
        content,
        merchantContent,
        itemBirths,
        npcBirths,
        gold,
        effects,
      }),
      token = npcPlanningFreeze({
        profile: 'source-existing-pile-ammunition-native-v1',
      }) as unknown as AuthorityAmmoNativeServerContext,
      context: AmmoNativeStartupContext = {
        token,
        owners,
        phase: 'preparing',
        service: null,
        pcMotion: ammoNativeApply(pcWorldOwner, sourceWorld, []) as AuthorityOriginalPcMotion | null,
        npcActor: npcGeneratorSourceData(_self, 'npcMotionActor'),
        npcAssets: _self._p_npcMovementAssets,
        npcRuntime: _self._p_npcMovementRuntime,
      }
    _self._p_ammoNativeContext = context
    service = new AuthorityOriginalAmmunitionNative(_self, token)
    if (context.phase !== 'preparing' || _self.stopped)
      throw new Error('Native ammunition startup retired during construction')
    context.service = service
    context.phase = 'bound'
    bindAuthorityAmmoNativeOperations(ammo, service)
    _self._p_ammoNativeCache = cache
    _self._p_ammoNativeJournal = journal
    _self._p_ammoNativeEffects = effects
    _self._p_ammoNativeService = service
  } catch (error) {
    if (_self._p_ammoNativeContext) _self._p_ammoNativeContext.phase = 'retired'
    const failures: unknown[] = [error]
    for (const dispose of [
      () => service?.dispose(),
      () => effects?.dispose(),
      () => journal?.dispose(),
      () => cache?.dispose(),
    ])
      try {
        dispose()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    _self._p_ammoNativeContext = null
    if (failures.length > 1)
      throw new AggregateError(failures, 'Native ammunition startup and independent cleanup failed')
    throw error
  }
}

export function _m__p_ammoNativeServerHeader(_self: AuthorityServer, 
  token: AuthorityAmmoNativeServerContext,
  service?: AuthorityOriginalAmmunitionNative,
): AuthorityAmmoNativeServerOwners {
  const context = _self._p_ammoNativeContext
  if (
    !context ||
    context.token !== token ||
    context.phase === 'retired' ||
    (service === undefined
      ? context.phase !== 'preparing' || context.service !== null
      : context.phase !== 'bound' || context.service !== service)
  )
    throw Object.assign(new Error('Native ammunition startup context is foreign or expired'), {
      code: 'UNSUPPORTED_OPERATION',
    })
  const o = context.owners,
    field = npcGeneratorSourceData
  const close = () => {
    if (
      field(_self, 'stopped') ||
      field(_self, 'worldFault') ||
      field(_self, 'world') !== o.entityWorld ||
      field(o.entityWorld, 'entityManager') !== o.manager ||
      field(_self, 'maps') !== o.maps ||
      field(_self, 'player') !== o.player ||
      field(_self, 'ownership') !== o.ownership ||
      field(o.ownership, 'actor') !== o.player ||
      field(_self, 'scripts') !== o.scripts ||
      field(o.scripts, 'engine') !== o.engine ||
      field(_self, 'liveReferences') !== o.references ||
      field(_self, 'sourceSpellWorld') !== o.sourceWorld ||
      field(_self, 'originalSpellCasting') !== o.casting ||
      ammoNativeApply(ammoNativeBackend, o.sourceWorld, []) !== o.backend ||
      field(_self, 'merchantInventoryHost') !== o.host ||
      field(_self, 'merchantInventoryContent') !== o.merchantContent ||
      field(_self, 'originalSocial') !== o.social ||
      field(_self, 'ammunition') !== o.ammo ||
      field(_self, 'ammunitionSource') !== o.source ||
      field(_self, 'ammoBirthContent') !== o.content ||
      field(_self, 'itemBirths') !== o.itemBirths ||
      field(_self, 'npcBirths') !== o.npcBirths ||
      field(_self, 'gold') !== o.gold ||
      field(_self, 'ownedItemSpellBackend') ||
      !ammoNativeApply(ammoNativeWorldShared, o.sourceWorld, []) ||
      ammoNativeApply(pcWorldOwner, o.sourceWorld, []) !== context.pcMotion ||
      field(_self, 'npcMotionActor') !== context.npcActor ||
      _self._p_npcMovementAssets !== context.npcAssets ||
      _self._p_npcMovementRuntime !== context.npcRuntime ||
      _self._p_npcHealingSource ||
      _self._p_npcHealingBackend ||
      _self._p_npcHealingQueue ||
      _self._p_npcHealingRender
    )
      throw Object.assign(
        new Error('Native ammunition actual Server services or outside-common goal policy changed'),
        { code: 'UNSUPPORTED_OPERATION' },
      )
  }
  close()
  assertAuthorityOriginalCastingSourceBindingMetadata(o.casting, o.backend, o.sourceWorld)
  assertOriginalAmmoSourceNativeMetadata(o.source, o.ownership, o.host)
  assertAuthorityAmmoNativeMetadata(o.ammo, o.ownership, o.source)
  close()
  return o
}

export function _m_assertAmmoNativeRecipient(_self: AuthorityServer, 
  token: AuthorityAmmoNativeServerContext,
  service: AuthorityOriginalAmmunitionNative,
  actor: AuthorityEntity,
): void {
  const o = ammoNativeApply(ammoNativeServerOwners, _self, [token, service]) as AuthorityAmmoNativeServerOwners,
    context = _self._p_ammoNativeContext!
  const commonRun = ammoNativeApply(npcWorldInventoryRunRecipient, o.sourceWorld, [actor]) as boolean
  if (
    (actor === o.player && context.pcMotion !== null) ||
    (!commonRun &&
      (actor === context.npcActor || ammoNativeApply(npcWorldMotionFor, o.sourceWorld, [actor]) !== null))
  )
    throw Object.assign(
      new Error('Native inventory speed reset for this independent motion recipient is not implemented'),
      { code: 'UNSUPPORTED_OPERATION' },
    )
  for (let i = 0; i < context.npcAssets.length; i++)
    if (context.npcAssets[i]!.actor === actor && !commonRun)
      throw Object.assign(
        new Error('Native inventory speed reset for a declared NPC motion owner is not implemented'),
        { code: 'UNSUPPORTED_OPERATION' },
      )
  for (let i = 0; i < context.npcRuntime.length; i++)
    if (context.npcRuntime[i]!.actor === actor && !commonRun)
      throw Object.assign(
        new Error('Native inventory speed reset for a queued NPC motion owner is not implemented'),
        { code: 'UNSUPPORTED_OPERATION' },
      )
  ammoNativeApply(ammoNativeServerOwners, _self, [token, service])
}

export function _m__p_drainNativeAmmoInventoryPresentation(_self: AuthorityServer): boolean {
  const journal = _self._p_ammoNativeJournal
  if (!journal) return false
  let refresh = false
  try {
    ammoNativeApply(ammoNativeJournalDrain, journal, [
      (event: OriginalInventoryPresentationEvent) => {
        // Both native UI refresh callbacks project onto the actual current owner
        // and stale inspected-container invalidation. Network revision is stamped below,
        // after this publish's snapshots; journal.revision is lifecycle only.
        if (event.stage.kind === 'pc-inventory-refresh' || event.stage.kind === 'inventory-refresh') refresh = true
        else
          throw Object.assign(new Error('Native Ammo append/button/hotkey presentation is not activated'), {
            code: 'UNSUPPORTED_OPERATION',
          })
      },
    ])
  } catch (error) {
    _self.worldFault = error instanceof Error ? error : new Error('Native ammunition presentation delivery failed')
    throw error
  }
  return refresh
}

export function _m__p_retireNativeAmmoRuntime(_self: AuthorityServer): void {
  if (_self._p_ammoNativeContext) _self._p_ammoNativeContext.phase = 'retired'
  _self._p_ammoNativeService?.dispose()
  _self._p_ammoNativeService = null
  _self._p_ammoNativeEffects?.dispose()
  _self._p_ammoNativeEffects = null
  _self._p_ammoNativeJournal?.dispose()
  _self._p_ammoNativeJournal = null
  _self._p_ammoNativeCache?.dispose()
  _self._p_ammoNativeCache = null
  _self._p_ammoNativeContext = null
}

export function _m__p_npcHealingServiceAdapter(_self: AuthorityServer, 
  labels: OriginalDialogueServiceContent,
  content: OriginalConversationContent,
): Readonly<OriginalHealingServices> {
  const source = _self._p_npcHealingSource
  if (!source || source.catalog !== content.catalog)
    throw new Error('Original H service requires its captured Source module/catalog')
  const actorId = source.actor.sourcePath
  const current = (id: string, draft?: ScriptTransactionDraft) => {
    const backend = _self._p_npcHealingBackend,
      queue = _self._p_npcHealingQueue,
      gold = _self.gold,
      validate = _self._p_npcHealingValidate
    if (
      id !== actorId ||
      _self._p_npcHealingSource !== source ||
      _self.stopped ||
      _self.worldFault ||
      !backend ||
      !queue ||
      !gold ||
      !validate
    )
      throw new Error('Original H service requires its live fixed Source healer, Gold and queue owners')
    validate(draft)
    if (
      _self._p_npcHealingSource !== source ||
      _self._p_npcHealingBackend !== backend ||
      _self._p_npcHealingQueue !== queue ||
      _self.gold !== gold ||
      _self._p_npcHealingValidate !== validate
    )
      throw new Error('Original H service owners changed during Source review')
    return { backend, queue, gold, validate }
  }
  const observe = <T>(
    id: string,
    draft: ScriptTransactionDraft,
    body: (owners: ReturnType<typeof current>) => T,
  ): T => {
    // Source validate authenticates the actual captured Engine/draft before
    // entering its guard; never obtain that role through a public getter.
    const owners = current(id, draft)
    return draft.guard(() => {
      let value: T | undefined,
        fault: unknown,
        failed = false
      try {
        value = body(owners)
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        const after = current(id, draft)
        if (
          after.backend !== owners.backend ||
          after.queue !== owners.queue ||
          after.gold !== owners.gold ||
          after.validate !== owners.validate
        )
          throw new Error('Original H service owner changed across its native operation')
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'Original H operation and Source close failed')
        throw error
      }
      if (failed) throw fault
      return value as T
    })
  }
  const invocation = (
    id: string,
    draft: ScriptTransactionDraft,
  ): Readonly<import('../../../shared/scripting/ScriptApi').ScriptInvocation> => {
    const attachmentId = `${id}#9`,
      binding = draft.attachmentBinding(attachmentId)
    if (!binding || !content.programs.has(binding.scriptId))
      throw new Error('Original H requires the current Source Dialog9 attachment')
    return Object.freeze({
      scriptId: binding.scriptId,
      attachmentId,
      attachmentPoint: 9,
      attacheeId: id,
      triggererId: _self.player.id,
      extraId: null,
      playerId: _self.player.id,
    })
  }
  return Object.freeze<OriginalHealingServices>({
    basicSkillName: skillId => {
      current(actorId)
      return readOriginalDialogueServiceBasicSkillName(labels, skillId)
    },
    pcGold: draft =>
      observe(actorId, draft, ({ gold }) => healingServiceGoldAmount.call(gold, _self.player.sourcePath, draft)),
    transferFee: (id, amount, draft) => {
      observe(id, draft, ({ gold }) => {
        const call = invocation(id, draft)
        healingServiceGoldRecipient.call(gold, id, draft)
        // Native418B30 ignores the ordinary464830 transfer result. Hook and
        // allocation failures still poison this exact fee/queue ScriptDraft.
        healingServiceGoldTransfer.call(gold, _self.player.id, id, amount, draft, call)
      })
    },
    npcHealingCollege: (id, draft) => observe(id, draft, ({ backend }) => healingServiceCollege.call(backend, draft)),
    healingSupplementary: (id, draft) =>
      observe(id, draft, ({ backend }) => healingServiceSupplementary.call(backend, draft)),
    healingPermission: (id, item, draft) =>
      observe(id, draft, ({ backend }) => healingServicePermission.call(backend, item, draft)),
    npcHealingLevel: (id, draft) =>
      observe(id, draft, ({ backend }) => healingSkillRead.call(backend, draft).effectiveLevel),
    npcHealingTraining: (id, draft) =>
      observe(id, draft, ({ backend }) => healingSkillRead.call(backend, draft).training),
    queueHealingSkill: (id, itemId, flags, draft) => {
      observe(id, draft, () => {
        AuthorityServer._p_healingServiceRequest.call(_self, id, itemId, flags, draft, invocation(id, draft))
      })
    },
  })
}
