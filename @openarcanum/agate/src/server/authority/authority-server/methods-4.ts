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
  NPC_MOVEMENT_ROSTER_POLICY,
  healingActionPointMode,
  healingAiSnapshots,
  healingAllocationRow,
  healingAssertDraft,
  healingFatigueRead,
  healingHandleFor,
  healingRenderBind,
  healingRenderBindings,
  healingRenderPrepare,
  healingRenderRead,
  healingResolve,
  healingSkillRead,
  npcMotionOffset,
  npcMotionPose,
  npcPlanningCheck,
  npcPlanningDescriptor,
  npcPlanningFreeze,
  npcPlanningHasOwn,
  npcPlanningMapEntries,
  npcPlanningMapGet,
  npcPlanningMapNext,
  npcPlanningMapSize,
  npcWorldBind,
  npcWorldBindQueue,
  npcWorldMotionFor,
  type NpcMovementAsset,
  type NpcMovementFactory,
  type NpcMovementRuntime,
} from './support'
import {
  SOURCE_NPC_AGENDA_RUNTIME_POLICY,
  npcAgendaBootstrapDelete,
  npcAgendaBootstraps,
  npcAgendaCombatSnapshot,
  npcAgendaDescriptor,
  npcMovementScriptApply,
  npcMovementScriptLegacyOwnersRead,
  npcMovementScriptResolve,
  readAuthorityOriginalSpeechFacingOwners,
  readAuthorityServerPcCombatOwners,
  sourceAttackFactoryApply,
  sourceAttackFactoryMetadata,
  sourceAttackInitialMetadataRead,
  sourceAttackInitialMotionContentRead,
  sourceAttackTargetMetadataRead,
  sourceNpcInitialize,
  sourceNpcResourceInitialize,
  sourcePcElectricalShieldImpact,
  type AuthorityOriginalNpcAgendaScriptsBootstrapView,
} from '../AuthorityServer'

export function _m__p_bindNpcHealingQueue(_self: AuthorityServer): void {
  const source = _self._p_npcHealingSource,
    backend = _self._p_npcHealingBackend,
    grid = _self._p_npcHealingGrid,
    references = _self.liveReferences,
    ground = _self.sourceGroundOrder,
    scripts = _self.scripts,
    engine = _self.scripts.engine,
    resources = _self.resources,
    combat = _self.combat,
    ownership = _self.ownership,
    manager = _self.world.entityManager as unknown as Manager,
    map = _self.map,
    maps = _self.maps,
    world = _self.world,
    calendar = _self.calendar,
    social = _self.originalSocial,
    gold = _self.gold,
    contentIdentity = _self.contentIdentity,
    ais = _self.ais,
    configured = _self.options,
    gameEngine = manager.gameEngine,
    cohort = { mapEpoch: _self.mapEpoch, scriptEpoch: _self.scriptEpoch },
    actor = source?.actor,
    player = _self.player
  if (
    !source ||
    !backend ||
    !grid ||
    !references ||
    !ground ||
    !calendar ||
    !social ||
    !gold ||
    !actor ||
    _self._p_npcHealingQueue ||
    _self._p_npcHealingRender
  )
    throw new Error('Standalone healing requires its complete genuine Source owners')
  const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
      if (!value) throw new Error('Standalone NPC healing: ' + detail)
    },
    render = new AuthorityRenderState({ manager, maps, identity: contentIdentity }),
    blitNames = projectOriginalFlags('BLIT_FLAGS', 0x3fffff),
    baseNames = projectOriginalFlags('FLAGS', 0x7fffffff),
    critterNames = projectOriginalFlags('CRITTER_FLAGS', -1),
    spellNames = projectOriginalFlags('SPELL_FLAGS', -1)
  const carrying = Object.getOwnPropertyDescriptor(grid, 'readEncumbrance')
    ?.value as OriginalNpcHealingGoldGrid['readEncumbrance']
  check(Object.isFrozen(grid) && typeof carrying === 'function', 'actual frozen current-carrying reader required')
  let installing = true,
    owner: AuthorityOriginalNpcHealingAnimation | undefined
  const sourceBlit = createAuthorityRawPlanningData()
  let initialPoint: Position,
    initialRender: unknown,
    initialBlit: number,
    initialAlpha: unknown,
    initialColor: unknown,
    initialScale: unknown
  try {
    const base = planningField(sourceBlit, actor, 'base'),
      at = planningField(sourceBlit, base, 'location'),
      x = planningField(sourceBlit, at, 'x'),
      y = planningField(sourceBlit, at, 'y')
    check(
      typeof x === 'number' && typeof y === 'number' && Number.isSafeInteger(x) && Number.isSafeInteger(y),
      'actual Source NPC location required',
    )
    initialPoint = [x, y]
    initialRender = planningField(sourceBlit, planningField(sourceBlit, actor, 'visual'), 'render')
    check(initialRender, 'Source BLIT projection missing')
    initialBlit = readAuthorityRawPlanningFlags(
      sourceBlit,
      planningField(sourceBlit, initialRender, 'flags'),
      blitNames,
    )
    initialAlpha = planningField(sourceBlit, initialRender, 'alpha')
    initialColor = planningField(sourceBlit, initialRender, 'color')
    initialScale = planningField(sourceBlit, initialRender, 'scale')
    assertAuthorityRawPlanningData(sourceBlit)
  } finally {
    disposeAuthorityRawPlanningData(sourceBlit)
  }
  // This is a declared modern runtime initializer, not a serialized Source
  // RENDER_FLAGS assertion (native147 is not a persisted Source field).
  healingRenderBind.call(render, actor, 'standalone-healing:' + actor.sourcePath, 0)
  _self._p_npcHealingRender = render
  _self._p_npcHealingEpochs = cohort
  const validate = (draft?: ScriptTransactionDraft): void => {
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => planningField(raw, value, key),
      observed = <T>(body: () => T): T => {
        assertAuthorityRawPlanningData(raw)
        let value: T | undefined,
          fault: unknown,
          failed = false
        try {
          value = body()
        } catch (error) {
          fault = error
          failed = true
        }
        try {
          assertAuthorityRawPlanningData(raw)
        } catch (error) {
          if (failed) throw new AggregateError([fault, error], 'Healing host provider and DATA close failed')
          throw error
        }
        if (failed) throw fault
        return value as T
      }
    try {
      check(
        !field(_self, 'stopped') &&
          !field(_self, 'worldFault') &&
          _self._p_npcHealingSource === source &&
          _self._p_npcHealingBackend === backend &&
          _self._p_npcHealingGrid === grid &&
          _self._p_npcHealingRender === render &&
          _self._p_npcHealingEpochs === cohort &&
          (installing ? _self._p_npcHealingQueue === null : _self._p_npcHealingQueue === owner),
        'private Source owner/lifetime changed',
      )
      for (const [key, value] of [
        ['world', world],
        ['map', map],
        ['maps', maps],
        ['player', player],
        ['scripts', scripts],
        ['resources', resources],
        ['combat', combat],
        ['ownership', ownership],
        ['liveReferences', references],
        ['sourceGroundOrder', ground],
        ['calendar', calendar],
        ['originalSocial', social],
        ['gold', gold],
        ['contentIdentity', contentIdentity],
        ['mapEpoch', field(cohort, 'mapEpoch')],
        ['scriptEpoch', field(cohort, 'scriptEpoch')],
        ['ais', ais],
        ['options', configured],
      ] as const)
        check(field(_self, key) === value, 'actual bound Server ' + key + ' changed')
      for (const key of [
        'sourceSpellWorld',
        'originalSpellCasting',
        'npcRunQueue',
        'npcAnimationPump',
        'objectLights',
        'eyeCandyPool',
        'scriptEyeCandy',
        'ownedSpellLights',
        'npcBirths',
      ] as const)
        check(!field(_self, key), 'standalone profile overlaps ' + key)
      check(
        field(field(_self, 'actorAnimationAssets'), 'length') === 0 &&
          !configured.pcMotion &&
          !configured.npcMotion &&
          !configured.npcRun &&
          !configured.npcAgenda &&
          !_self._p_npcEquipment,
        'standalone profile overlaps an actor/native animation writer',
      )
      check(
        field(world, 'entityManager') === manager &&
          field(manager, 'gameEngine') === gameEngine &&
          field(world, 'gameEngine') === gameEngine &&
          field(field(gameEngine, 'options'), 'headless') === true,
        'actual headless world changed',
      )
      check(
        planningMap(raw, field(manager, 'systems')).length === 0 &&
          planningMap(raw, maps).some(([id, value]) => id === field(map, 'id') && value === map),
        'actual headless Manager or canonical map changed',
      )
      const aiRows = planningMap(raw, ais)
      check(field(scripts, 'engine') === engine, 'actual Script engine role changed')
      if (draft) {
        observed(() => healingAssertDraft.call(engine, draft))
        check(!observed(() => draft.objectIsOff(actor.sourcePath)), 'candidate Source healer is Off')
      }
      const base = field(actor, 'base'),
        visual = field(actor, 'visual'),
        currentRender = field(visual, 'render'),
        offset = field(base, 'offset'),
        at = field(base, 'location'),
        critter = field(actor, 'critter'),
        spell = field(actor, 'spell')
      check(
        field(actor, 'manager') === manager &&
          field(actor, 'map') === map &&
          field(actor, 'sourcePath') === source.module.actorId &&
          field(base, 'type') === 'Npc' &&
          field(base, 'prototype') === 17102 &&
          field(at, 'x') === initialPoint[0] &&
          field(at, 'y') === initialPoint[1] &&
          field(offset, 'x') === 0 &&
          field(offset, 'y') === 0 &&
          currentRender === initialRender,
        'Source NPC allocation, pose or BLIT owner changed',
      )
      check(
        (readAuthorityRawPlanningFlags(raw, field(base, 'flags'), baseNames) & 3) === 0 &&
          field(actor, 'scriptOff') !== true &&
          readAuthorityRawPlanningFlags(raw, field(critter, 'flags'), critterNames) === 0 &&
          field(critter, 'flags2') === undefined &&
          originalSocialInt(originalSocialActor(source.catalog, actor.sourcePath), 'CRITTER_FLAGS2') === 0 &&
          readAuthorityRawPlanningFlags(raw, field(spell, 'flags'), spellNames) === 0,
        'Source NPC flags require an expanded host',
      )
      check(
        readAuthorityRawPlanningFlags(raw, field(currentRender, 'flags'), blitNames) === initialBlit &&
          field(currentRender, 'alpha') === initialAlpha &&
          field(currentRender, 'color') === initialColor &&
          field(currentRender, 'scale') === initialScale,
        'immutable Source BLIT projection changed',
      )
      observed(() =>
        assertOriginalNpcHealingAnimationContentBindings(source.animation, {
          sources: source.sources,
          manager,
          map,
          actor,
          metadata: source.metadata,
        }),
      )
      if (draft) observed(() => healingSkillRead.call(backend, draft))
      else observed(() => healingSkillRead.call(backend))
      const pc = observed(() => readAuthorityResourceActor(resources, player, draft))
      check(pc.profile === 'original-pc64' && pc.life !== 'dead', 'actual living Source PC64 required')
      check(
        observed(() => healingActionPointMode.call(combat)) === 'realtime',
        'native turn AP accounting is not enrolled',
      )
      for (const target of [actor, player]) {
        const handle = observed(() => healingHandleFor.call(references, target)),
          row = handle && observed(() => healingResolve.call(references, handle))
        check(
          row && row.entity === target && field(target, 'manager') === manager && field(target, 'map') === map,
          'current Source Reference allocation changed',
        )
      }
      for (const [, ai] of aiRows)
        check(
          !observed(() => healingAiSnapshots.call(ai as AuthorityAi)).some(row => row.id === actor.sourcePath),
          'Source healer has a competing modern AI body writer',
        )
      observed(() => healingRenderBindings.call(render, manager, maps))
      observed(() => healingRenderRead.call(render, actor))
      check(
        _self._p_npcHealingSource === source &&
          _self._p_npcHealingBackend === backend &&
          _self._p_npcHealingRender === render &&
          (installing ? _self._p_npcHealingQueue === null : _self._p_npcHealingQueue === owner),
        'owner changed during Source review',
      )
      assertAuthorityRawPlanningData(raw)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  const pose = (target: AuthorityEntity, draft: ScriptTransactionDraft): Position => {
    validate(draft)
    const raw = createAuthorityRawPlanningData()
    try {
      const base = planningField(raw, target, 'base'),
        at = planningField(raw, base, 'location'),
        x = planningField(raw, at, 'x'),
        y = planningField(raw, at, 'y')
      check(
        typeof x === 'number' &&
          typeof y === 'number' &&
          Number.isSafeInteger(x) &&
          Number.isSafeInteger(y) &&
          planningField(raw, target, 'map') === map,
        'current Source pose required',
      )
      assertAuthorityRawPlanningData(raw)
      const value = draft.stationaryObjectPose(target === player ? player.id : target.sourcePath)
      assertAuthorityRawPlanningData(raw)
      check(
        value.mapId === map.id && value.location[0] === x && value.location[1] === y,
        'pending Source placement is not supported',
      )
      validate(draft)
      assertAuthorityRawPlanningData(raw)
      return [x, y]
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  const facts = (draft: ScriptTransactionDraft) => {
    validate(draft)
    const raw = createAuthorityRawPlanningData(),
      field = (value: unknown, key: PropertyKey) => planningField(raw, value, key)
    try {
      const actorCritter = field(actor, 'critter'),
        actorSpell = field(actor, 'spell'),
        pcBase = field(player, 'base'),
        actorSpellFlags = readAuthorityRawPlanningFlags(raw, field(actorSpell, 'flags'), spellNames),
        actorCritterFlags = readAuthorityRawPlanningFlags(raw, field(actorCritter, 'flags'), critterNames),
        actorCritterFlags2 = 0
      // The genuine converter merges both native flag families into flags.
      // validate authenticates immutableSourceCF2=0, mergedflags0 and absence
      // of a second runtime projection; no CF2 writer is enrolled here.
      let targetBaseFlags = readAuthorityRawPlanningFlags(raw, field(pcBase, 'flags'), baseNames)
      targetBaseFlags = draft.objectIsOff(player.id) ? targetBaseFlags | 2 : targetBaseFlags & ~2
      validate(draft)
      assertAuthorityRawPlanningData(raw)
      return Object.freeze({
        actorSpellFlags,
        actorCritterFlags,
        actorCritterFlags2,
        targetBaseFlags: targetBaseFlags >>> 0,
      })
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  const near = (draft: ScriptTransactionDraft): number => {
    const from = pose(actor, draft),
      to = pose(player, draft),
      probe = createOriginalFollowerWorld(map, {
        canOpen: value => {
          validate(draft)
          check(value === actor, 'foreign Near mover')
          const raw = createAuthorityRawPlanningData()
          try {
            const packetId = planningField(raw, planningField(raw, actor, 'npc'), 'aiData'),
              row = source.catalog.aiPackets.rows.find(row => row.id === packetId)
            check(
              Number.isInteger(packetId) && row && row.values.length === 17,
              'current Source AI packet permission is unavailable',
            )
            const result = row.values[16] !== 0
            validate(draft)
            assertAuthorityRawPlanningData(raw)
            return result
          } finally {
            disposeAuthorityRawPlanningData(raw)
          }
        },
        sourceOffset: entity => {
          validate(draft)
          const value = AuthorityServer._p_healingSourceOffset.call(_self, entity)
          return value ? [value[0], value[1]] : null
        },
        // OriginalNearPortalPermission's normal Server port opens a separate
        // transaction. Never nest it or skip the native PC collision quirk.
        portalPermission: () => {
          throw new OriginalNearUnsupportedError(
            actor.sourcePath,
            'standalone healing reached portal permission without a same-draft native port',
          )
        },
        loadedObjectsAt: point => {
          validate(draft)
          return AuthorityServer._p_healingLoadedObjects.call(_self, map.id!, point)
        },
      })
    const result = originalTalkApproachInRange(from, to, () =>
      probe.nearProbe(actor, player, originalFollowerDirection(from, to)),
    )
      ? 1
      : 0
    validate(draft)
    return result
  }
  const assertContext = (c: OriginalHealingGoalContext, draft: ScriptTransactionDraft) => {
    validate(draft)
    check(
      c.state.actorId === actor.sourcePath &&
        c.state.frames[c.depth] === c.frame &&
        (c.frame.goal === 33 || c.frame.goal === 34),
      'current native H frame required',
    )
    const a = healingHandleFor.call(references, actor),
      p = healingHandleFor.call(references, player)
    check(
      a &&
        p &&
        a.low === c.frame.self.low &&
        a.high === c.frame.self.high &&
        p.low === c.frame.target.low &&
        p.high === c.frame.target.high,
      'native H actor/target handles changed',
    )
    validate(draft)
  }
  _self._p_npcHealingValidate = validate
  try {
    const host: OriginalNpcHealingAnimationSourceHost = Object.freeze<OriginalNpcHealingAnimationSourceHost>({
      validate,
      admitRequest: draft => {
        validate(draft)
        check(near(draft) === 1, 'actual native Near1 is required before publishing a fee/queue request')
      },
      requestTail: (c, draft) => {
        assertContext(c, draft)
        const fatigue = healingFatigueRead.call(backend, draft)
        validate(draft)
        if (fatigue <= 8) return 0x4000
        const burden = carrying.call(grid, draft)
        validate(draft)
        return burden.encumbrance < 4 ? 0x4040 : 0x4000
      },
      recover: (c, row, draft) => {
        assertContext(c, draft)
        check(
          row.params.length === 2 && row.params.every(value => value === -1 || (value >= 0 && value <= 20)),
          'unsupported native selector recovery',
        )
        // All actual object operands were retained as initial Source handles.
        // A destroyed retained kit may remain an inert allocation; this read
        // grants no execution and never reselects a later kit.
        if (c.frame.kit) {
          const item = healingAllocationRow.call(references, c.frame.kit)
          check(
            item &&
              item.actor &&
              item.row.typeId === 14 &&
              item.row.prototypeId === 15199 &&
              source.metadata.items.some(value => value.sourcePath === item.actor!.sourcePath),
            'retained Source kit allocation is unavailable',
          )
        }
        validate(draft)
        return 1
      },
      nearTarget: (c, draft) => {
        assertContext(c, draft)
        check(c.frame.rangeData === 1, 'native parent Near range differs')
        return near(draft)
      },
      facts,
      faceTarget: (c, currentAid, draft) => {
        assertContext(c, draft)
        const f = facts(draft)
        if ((f.actorSpellFlags & 0x10000) !== 0 || (f.actorCritterFlags & 0x60) !== 0)
          return Object.freeze({ result: 0, word: null, fps: null })
        const from = pose(actor, draft),
          to = pose(player, draft),
          rotation = originalSpellRotationBetween({ low: from[1], high: from[0] }, { low: to[1], high: to[0] }),
          word = withOriginalNpcHealingAnimationRotation(source.animation, currentAid, rotation)
        validate(draft)
        return Object.freeze({
          result: 1,
          word: validateOriginalNpcHealingAnimationWord(source.animation, word) === 0 ? word : null,
          fps: null,
        })
      },
      writeAid: (before, after, operation, draft) => {
        validate(draft)
        readOriginalNpcHealingAnimationWord(source.animation, before)
        readOriginalNpcHealingAnimationWord(source.animation, after)
        check(operation === '43EB30' || operation === '43F7F0', 'actual native setter operation required')
        if (operation === '43F7F0') check(before !== after, 'equal frame advance has no native write')
        let work = _self._p_npcHealingBodyWork
        if (work)
          check(work.draft === draft && work.phase === 'preparing', 'another healing body draft is outstanding')
        else {
          check(_self._p_npcHealingBodyRevision < Number.MAX_SAFE_INTEGER, 'body revision exhausted')
          const word = healingRenderRead.call(render, actor)
          work = {
            draft,
            beforeRevision: _self._p_npcHealingBodyRevision,
            afterRevision: _self._p_npcHealingBodyRevision + 1,
            beforeRender: word,
            afterRender: word,
            phase: 'preparing',
            guardApplied: false,
          }
          _self._p_npcHealingBodyWork = work
          const opened = work,
            reserved = (phase: 'sealed' | 'applied') => {
              check(
                _self._p_npcHealingBodyWork === opened &&
                  opened.phase === phase &&
                  _self._p_npcHealingSource === source &&
                  _self._p_npcHealingRender === render &&
                  _self._p_npcHealingValidate === validate &&
                  _self._p_npcHealingBodyRevision ===
                    (phase === 'applied' ? opened.afterRevision : opened.beforeRevision),
                'healing body sealed reservation changed',
              )
            },
            guard = () => {
              validate()
              reserved('sealed')
            }
          // The final body receipt owns full post-Reference checks/writes.
          // This early guard stays private during physical registration.
          try {
            draft.enlist({
              rollbackBarrier: true,
              preflightApply: guard,
              apply: () => {
                reserved('sealed')
                opened.guardApplied = true
              },
              preflightRollback: () => {
                check(
                  opened.phase === 'sealed' || opened.phase === 'applied',
                  'healing body reservation undo phase changed',
                )
                reserved(opened.phase)
              },
              rollback() {},
              publish() {},
              discard: () => {
                if (_self._p_npcHealingBodyWork !== opened) return
                check(opened.phase !== 'applied', 'undo installed healing body first')
                _self._p_npcHealingBodyWork = null
              },
            })
          } catch (error) {
            if (_self._p_npcHealingBodyWork === opened) _self._p_npcHealingBodyWork = null
            throw error
          }
        }
        work.afterRender = (work.afterRender & 0xf7ffffff) >>> 0
        validate(draft)
      },
      actionPoints4: draft => {
        validate(draft)
        check(healingActionPointMode.call(combat) === 'realtime', 'native AP4 realtime branch required')
        validate(draft)
        return 1
      },
      controlledActor: draft => {
        validate(draft)
        check(actor !== player && actor.base.type === 'Npc', 'controlled-slot query requires the selected non-PC')
        return 0
      },
      rawInterruptMode: draft => {
        validate(draft)
        check(healingActionPointMode.call(combat) === 'realtime', 'standalone native mode0 required')
        return 0
      },
      cleanupRoot: (c, scratch, currentAid, draft) => {
        assertContext(c, draft)
        if ((c.state.flags & 0x8000) !== 0) return Object.freeze({ result: 0, scratch, word: null })
        const f = facts(draft)
        check(f.actorCritterFlags === 0, 'native concealed cleanup requires action5 support')
        //43EAF0/4423E0 reached offset reset is exactly0->0 in this admitted
        // immutable Source offset profile; no raw field is patched.
        const word = withOriginalNpcHealingAnimationFrame(
          source.animation,
          withOriginalNpcHealingAnimationAction(source.animation, currentAid, 0),
          0,
        )
        validate(draft)
        return Object.freeze({ result: 1, scratch, word })
      },
      resetPathOnPop: (c, control, scratch, draft) => {
        assertContext(c, draft)
        const path = { ...scratch.path }
        if ((control & 0x01000000) === 0) path.maximumSteps = 0
        if ((control & 0x02000000) !== 0) path.flags = 1
        return Object.freeze({ ...scratch, path })
      },
      resetPathOnTerminate: (c, scratch, draft) => {
        assertContext(c, draft)
        return Object.freeze({
          ...scratch,
          path: { ...scratch.path, ownerDepth: -1, flags: (scratch.path.flags | 1) >>> 0 },
        })
      },
      // Same common Source lane contract as existing Run: these boundaries
      // authenticate the real added/removed frame; the216 owner writes slots.
      goalChanged: (_kind, c, draft) => {
        assertContext(c, draft)
      },
      afterInterrupt: draft => {
        validate(draft)
        const f = facts(draft)
        check(
          (f.actorCritterFlags & 0x40000) === 0 && (f.actorCritterFlags2 & 2) === 0,
          '4B4320 reached an unsupported fidget branch',
        )
      },
    })
    owner = new AuthorityOriginalNpcHealingAnimation({
      sources: source.sources,
      manager,
      map,
      actor,
      metadata: source.metadata,
      player,
      scripts,
      references,
      backend,
      content: source.animation,
      sourceHost: host,
    })
    _self._p_npcHealingQueue = owner
    installing = false
    validate()
  } catch (error) {
    installing = false
    _self._p_npcHealingValidate = null
    _self._p_npcHealingQueue = null
    _self._p_npcHealingEpochs = null
    owner?.dispose()
    render.dispose()
    _self._p_npcHealingRender = null
    throw error
  }
}

export function _m__p_prepareNpcHealingBody(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  registration?: ReturnType<Manager['prepareStagedEntities']>,
): PreparedAuthoritySpatialMoves | undefined {
  const work = _self._p_npcHealingBodyWork
  if (!work) return
  const validate = _self._p_npcHealingValidate,
    render = _self._p_npcHealingRender,
    source = _self._p_npcHealingSource
  if (!validate || !render || !source || work.draft !== draft || work.phase !== 'preparing')
    throw new Error('Healing body finalizer lost its actual draft/owners')
  assertScriptFinalizingDraft(_self.scripts.engine, draft)
  validate()
  const receipt = healingRenderPrepare.call(
    render,
    { writes: [{ actor: source.actor, word: work.afterRender }] },
    registration,
  )
  work.phase = 'sealed'
  const check = (after: boolean) => {
    validate()
    if (
      _self._p_npcHealingBodyWork !== work ||
      _self._p_npcHealingRender !== render ||
      _self._p_npcHealingBodyRevision !== (after ? work.afterRevision : work.beforeRevision)
    )
      throw new Error('Healing body phase prefix changed')
  }
  let renderStarted = false
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => {
      check(false)
      if (work.phase !== 'sealed') throw new Error('Healing body apply replay')
      receipt.preflightApply()
    },
    apply: () => {
      check(false)
      if (work.phase !== 'sealed' || !work.guardApplied)
        throw new Error('Healing body apply replay or missing actualdraftguard')
      renderStarted = true
      receipt.apply()
      _self._p_npcHealingBodyRevision = work.afterRevision
      work.phase = 'applied'
      check(true)
    },
    preflightRollback: () => {
      check(work.phase === 'applied')
      if (renderStarted) receipt.preflightRollback()
    },
    rollback: () => {
      check(work.phase === 'applied')
      if (renderStarted) receipt.rollback()
      _self._p_npcHealingBodyRevision = work.beforeRevision
      work.phase = 'undone'
    },
    publish: () => {
      check(true)
      if (work.phase !== 'applied') throw new Error('Healing body publication before apply')
      receipt.publish()
      work.phase = 'published'
    },
    discard: () => {
      if (work.phase === 'applied') throw new Error('Undo installed healing body before discard')
      receipt.discard()
      if (_self._p_npcHealingBodyWork === work) _self._p_npcHealingBodyWork = null
    },
  })
}

export function _m_stageNpcHealingSkill(_self: AuthorityServer, 
  npcId: string,
  itemId: string | null,
  flags: 0 | 0x2000,
  draft: ScriptTransactionDraft,
  invocation: Readonly<import('../../../shared/scripting/ScriptApi').ScriptInvocation>,
): void {
  const source = _self._p_npcHealingSource,
    queue = _self._p_npcHealingQueue
  if (!source || !queue || npcId !== source.actor.sourcePath)
    throw new Error('Actual standalone Source healer is unavailable')
  // This initial stationary profile explicitly defers native chase paths.
  if (_self.movement) throw new Error('Stop moving before requesting healing')
  queue.request(itemId, flags, draft, invocation)
}

export function _m_resetOriginalFloatingSpeech(_self: AuthorityServer): void {
  _self.retireOriginalFloatingSpeech()
  if (!_self._p_floatingSpeechConfig) return
  const owners = readAuthorityOriginalSpeechFacingOwners(_self)
  // Deferred literal imports avoid adding an eager Server/Facing module cycle.
  const { default: Facing } =
      require('../AuthorityOriginalSpeechFacing') as typeof import('../AuthorityOriginalSpeechFacing'),
    { default: FloatingSpeech } =
      require('../AuthorityOriginalFloatingSpeech') as typeof import('../AuthorityOriginalFloatingSpeech')
  const facing = new Facing(_self)
  let host: AuthorityOriginalFloatingSpeech | null = null
  try {
    host = new FloatingSpeech({
      manager: owners.manager,
      maps: owners.maps,
      map: owners.map,
      player: owners.player,
      scripts: owners.scripts,
      references: owners.references,
      ground: owners.ground,
      nearby: owners.nearby,
      social: owners.social,
      resources: owners.resources,
      content: owners.content,
      facing,
      ...(_self._p_floatingSpeechConfig.profile === 'source-sogg-follower-bubbles-v1'
        ? { follower: Object.freeze({ owner: _self._p_followerAi!, server: _self }) }
        : {}),
    })
    const context = Object.freeze({
      sessionId: randomBytes(16).toString('hex'),
      scriptEpoch: _self.scriptEpoch,
      mapEpoch: _self.mapEpoch,
      map: _self.map,
    })
    _self._p_floatingSpeech = host
    _self._p_floatingSpeechFacing = facing
    _self._p_floatingSpeechContext = context
    if (_self._p_floatingSpeechConfig.profile === 'source-sogg-follower-bubbles-v1')
      _self._p_followerAi!.bindSpeech(_self, host)
  } catch (error) {
    try {
      host?.dispose()
    } finally {
      facing.dispose()
    }
    throw error
  }
}

export function _m_currentOriginalFloatingSpeech(_self: AuthorityServer): AuthorityOriginalFloatingSpeech {
  const host = _self._p_floatingSpeech,
    context = _self._p_floatingSpeechContext
  if (
    !_self._p_floatingSpeechConfig ||
    !host ||
    !context ||
    _self.stopped ||
    context.scriptEpoch !== _self.scriptEpoch ||
    context.mapEpoch !== _self.mapEpoch ||
    context.map !== _self.map
  )
    throw new Error('Original floating speech Source session is unavailable or superseded')
  return host
}

export async function _m_loadNpcMovementRoster(_self: AuthorityServer, 
  capture: ReturnType<typeof captureContentIdentity>,
  catalog: Parameters<typeof loadOriginalNpcMotionContent>[0]['catalog'],
  lightContent: Parameters<typeof loadOriginalNpcMotionContent>[0]['lightContent'],
): Promise<string> {
  const world = _self.sourceSpellWorld,
    manager = _self.world.entityManager as unknown as Manager,
    ids = _self._p_npcMovementDeclared
  if (
    !world ||
    !_self.pcMotionOwner ||
    !_self.groundSources ||
    !_self.liveReferences ||
    !_self.objectLights ||
    !_self.npcMotionSourceBaseline ||
    ids.length < 1 ||
    _self._p_npcMovementAssets.length ||
    !(_self.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld)
  )
    throw new Error('Generic NPC movement requires its complete genuine initial Source roster')
  const actual = authorityEntities(_self.map),
    actors = ids.map(id => {
      const found = actual.filter(actor => actor.sourcePath === id)
      if (
        found.length !== 1 ||
        found[0] === _self.player ||
        found[0]!.map !== _self.map ||
        found[0]!.base.type !== 'Npc'
      )
        throw new Error('Declared NPC movement actor is missing or foreign')
      return found[0]!
    })
  for (const actor of actors)
    if (
      [..._self.ais.values()].some(ai =>
        AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === actor.sourcePath),
      )
    )
      throw new Error('Declared NPC movement actor already has an AI movement writer')
  let inputs: AuthorityOriginalNpcMotionInputs | undefined = new AuthorityOriginalNpcMotionInputs({
      manager,
      map: _self.map,
      player: _self.player,
      scripts: _self.scripts,
      resources: _self.resources,
      ownership: _self.ownership,
      catalog,
      groundSources: _self.groundSources,
      actorIds: ids,
      sourceBaseline: _self.npcMotionSourceBaseline,
    }),
    owned = false
  _self.npcMotionSourceBaseline.dispose()
  _self.npcMotionSourceBaseline = null
  const assets: NpcMovementAsset[] = []
  try {
    for (const actor of actors) {
      const reader = captureOriginalNpcMotionContentReader(capture, _self.assetLoader as unknown as AssetLoader)
      let content: OriginalNpcMotionContent | undefined, motion: AuthorityOriginalNpcMotion | undefined
      try {
        content = await loadOriginalNpcMotionContent({
          manager,
          map: _self.map,
          player: _self.player,
          actor,
          scripts: _self.scripts,
          catalog,
          reader,
          lightContent,
        })
        _self.assertWorldLoading()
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
          catalog,
          inputs,
          content,
        })
        npcWorldBind.call(
          world,
          motion,
          inputs,
          actor,
          Object.freeze({ profile: 'source-critter-motion-v1' as const }),
        )
        owned = true
        assets.push(npcPlanningFreeze({ actor, motion, inputs, content, reader }))
        _self._p_npcMovementAssets = npcPlanningFreeze(assets.slice())
        content = undefined
        motion = undefined
      } catch (error) {
        motion?.dispose()
        content?.dispose()
        reader.dispose()
        throw error
      }
    }
    const identity = createHash('sha256').update(NPC_MOVEMENT_ROSTER_POLICY)
    for (const row of assets) {
      const equipment = _self._p_npcEquipmentMetadata.get(row.actor)
      if (!equipment) throw new Error('NPC equipment Source metadata missing')
      identity.update(row.actor.sourcePath).update(row.content.identity).update(equipment.identity)
    }
    identity.update(
      'source-npc-equipment-maintenance-v3:ordinary-66510-66640-insertion-same-tier:66d60-436fa0:601f0-null-fresh-headless-v1',
    )
    return identity.digest('hex')
  } catch (error) {
    if (!owned) inputs.dispose()
    throw error
  }
}

export function _m_prepareNpcMovementRoutes(_self: AuthorityServer, 
  catalog: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog'],
): string {
  const world = _self.sourceSpellWorld,
    ground = _self.sourceGroundOrder,
    sources = _self.groundSources,
    references = _self.liveReferences,
    portals = _self.originalPortals,
    social = _self.originalSocial
  if (
    _self.options.npcRun?.profile !== 'source-critter-scripted-movement-v1' ||
    !world ||
    !ground ||
    !sources ||
    !references ||
    !portals ||
    !social ||
    !_self.itemBirthTerrains ||
    !_self.originalSpellCasting ||
    _self._p_npcMovementAssets.length !== _self._p_npcMovementDeclared.length ||
    _self._p_npcMovementFactories.length
  )
    throw new Error('Generic NPC movement lost its complete unbound Source services')
  npcPlanningCheck(_self.ais === _self._p_npcPlanningAiMap, 'actual constructor AI Map required')
  const aiRows: (readonly [string, AuthorityAi])[] = [],
    aiIterator = npcPlanningMapEntries.call(_self._p_npcPlanningAiMap),
    aiCount = npcPlanningMapSize.call(_self._p_npcPlanningAiMap) as number
  npcPlanningCheck(aiCount === _self._p_npcPlanningAiRows.length, 'actual bootstrap AI population changed')
  for (let i = 0; i <= aiCount; i++) {
    const next = npcPlanningMapNext.call(aiIterator)
    if (next.done) {
      npcPlanningCheck(i === aiCount, 'AI factory Map changed')
      break
    }
    const old = _self._p_npcPlanningAiRows[i]
    npcPlanningCheck(
      i < aiCount && old && next.value[0] === old[0] && next.value[1] === old[1],
      'AI bootstrap owner/order changed',
    )
    aiRows[i] = old
  }
  const manager = _self.world.entityManager as unknown as Manager,
    terrain = captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains),
    rows: NpcMovementFactory[] = [],
    identity = createHash('sha256')
      .update(NPC_MOVEMENT_ROSTER_POLICY)
      .update(ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY)
      .update(terrain.identity)
  for (const asset of _self._p_npcMovementAssets) {
    const { actor, motion, inputs, content } = asset,
      word = readAuthorityOriginalNpcCurrentAid(motion, actor)
    if (word === null) throw new Error('Declared NPC has no genuine current word')
    assertOriginalNpcMotionStandingWord(content, word)
    const planner = new AuthorityOriginalNpcPlannerInputs({
      manager,
      map: _self.map,
      player: _self.player,
      actor,
      scripts: _self.scripts,
      resources: _self.resources,
      ownership: _self.ownership,
      inputs,
      catalog,
      groundSources: sources,
    })
    try {
      const options = {
          manager,
          maps: _self.maps,
          map: _self.map,
          player: _self.player,
          actor,
          scripts: _self.scripts,
          resources: _self.resources,
          references,
          ground,
          sources,
          world,
          inputs,
          planner,
          motion,
          terrain,
          portals,
          doors: _self.doors,
          ownership: _self.ownership,
          social,
          catalog,
        },
        route = new AuthorityOriginalNpcRouteWorld(options),
        queueOptions = npcPlanningFreeze({ ...options, route }),
        factory = npcPlanningFreeze({
          route,
          options: queueOptions,
          ais: _self._p_npcPlanningAiMap,
          aiRows: npcPlanningFreeze(aiRows),
        })
      rows.push(npcPlanningFreeze({ ...asset, planner, route, options: queueOptions, factory }))
      _self._p_npcMovementFactories = npcPlanningFreeze(rows.slice())
      identity.update(actor.sourcePath).update(planner.profile).update(route.profile)
    } catch (error) {
      planner.dispose()
      throw error
    }
  }
  return identity.digest('hex')
}

export function _m_bindNpcMovementClocks(_self: AuthorityServer): void {
  const world = _self.sourceSpellWorld
  if (
    !world ||
    !_self._p_npcRouteSourcePolicy ||
    _self._p_npcMovementRuntime.length ||
    _self._p_npcMovementFactories.length !== _self._p_npcMovementDeclared.length
  )
    throw new Error('Generic NPC movement requires all genuine factories before Queue binding')
  const rows: NpcMovementRuntime[] = []
  for (const factory of _self._p_npcMovementFactories) {
    const queue = npcWorldBindQueue.call(world, factory.options),
      pump = new AuthorityOriginalNpcAnimationPump({ world, queue, queueOptions: factory.options }),
      owners = npcPlanningFreeze({ options: factory.options, queue, pump })
    rows.push(npcPlanningFreeze({ ...factory, queue, pump, owners }))
    _self._p_npcMovementRuntime = npcPlanningFreeze(rows.slice())
  }
  if (!_self.liveReferences || !_self.groundSources)
    throw new Error('Generic movement Script root lost its actual Source suppliers')
  _self._p_npcMovementScriptRoot = npcPlanningFreeze({
    manager: _self.world.entityManager as unknown as Manager,
    map: _self.map,
    player: _self.player,
    scripts: _self.scripts,
    resources: _self.resources,
    references: _self.liveReferences,
    world,
    ownership: _self.ownership,
    catalog: _self._p_npcRouteSourcePolicy.catalog,
    sources: _self.groundSources,
  })
  _self._p_npcScriptMovement = new AuthorityOriginalNpcScriptMovement(_self)
  // This Source role has no retained MT-AI action-plan owner. Its equipment
  // and planner queries read the current authoritative inventory; a future
  // action-plan cache must join the equipment invalidation transaction before
  // this role may use it. Magic/tech aptitude and spell lanes are separate.
  _self._p_npcEquipment = new AuthorityOriginalNpcEquipment(_self)
  for (const row of _self._p_npcMovementRuntime) {
    const metadata = _self._p_npcEquipmentMetadata.get(row.actor)
    if (!metadata) throw new Error('NPC equipment metadata was lost')
    const expected = { root: _self._p_npcMovementScriptRoot, actor: row.actor, metadata }
    enrollInventoryOriginalNpcEquipment(_self.ownership, _self._p_npcEquipment, expected)
    enrollOriginalSocialNpcEquipment(_self.originalSocial!, _self._p_npcEquipment, expected)
    enrollAuthorityOriginalNpcMotionEquipmentInputs(row.inputs, _self._p_npcEquipment, expected)
    bindAuthorityOriginalNpcPickupEquipment(row.queue, _self._p_npcEquipment, expected)
  }
  if (_self.options.npcAgenda) {
    if (Reflect.apply(npcAgendaCombatSnapshot, _self.combat, []) !== null)
      throw new Error('Source NPC agendas require the fresh unimported no-combat policy')
    _self._p_npcAgendaCombat = _self.combat
    _self._p_npcAgenda = new AuthorityOriginalNpcAgenda(_self)
    for (const row of _self._p_npcMovementRuntime) {
      const metadata = _self._p_npcEquipmentMetadata.get(row.actor)!
      const expected = { root: _self._p_npcMovementScriptRoot, actor: row.actor, metadata }
      enrollOriginalSocialNpcAgenda(_self.originalSocial!, _self._p_npcAgenda, expected)
      enrollAuthorityOriginalNpcMotionAgendaInputs(row.inputs, _self._p_npcAgenda, expected)
    }
    bindAuthorityScriptsNpcAgenda(_self.scripts, _self._p_npcAgenda, _self._p_npcMovementScriptRoot)
    if (_self._p_npcAgendaBootstrap)
      Reflect.apply(npcAgendaBootstrapDelete, npcAgendaBootstraps, [_self._p_npcAgendaBootstrap])
    _self._p_npcAgendaBootstrap = null
    for (const row of _self._p_npcMovementRuntime) {
      const owner = new AuthoritySourceNpcScriptDamage(_self, row.actor)
      _self._p_sourceNpcScriptDamage.set(row.actor.sourcePath, owner)
      try {
        sourceAttackFactoryApply(sourceNpcInitialize, owner, [])
      } catch (error) {
        _self._p_sourceNpcScriptDamage.delete(row.actor.sourcePath)
        owner.dispose()
        throw error
      }
    }
  }
}

export function _m_readNpcAgendaScriptsBootstrap(_self: AuthorityServer, 
  token: object,
  map: AuthorityMap,
  player: AuthorityEntity,
): AuthorityOriginalNpcAgendaScriptsBootstrapView {
  if (
    !_self.options.npcAgenda ||
    _self._p_npcAgendaBootstrap !== token ||
    _self._p_npcAgendaBootstrapUsed ||
    _self.scripts ||
    map !== _self.map ||
    player !== _self.player ||
    _self._p_npcEquipmentMetadata.size !== _self._p_npcMovementDeclared.length ||
    _self._p_npcMovementDeclared.length === 0
  )
    throw new Error('Actual one-use Source agenda startup window required')
  const manager = _self.world.entityManager as unknown as Manager,
    rows = _self._p_npcMovementDeclared.map(id => {
      const found = authorityEntities(map).filter(actor => actor.sourcePath === id),
        actor = found[0]
      if (
        found.length !== 1 ||
        !actor ||
        actor.map !== map ||
        (map.entityManager as unknown) !== manager ||
        manager.entities.get(actor.id) !== (actor as unknown as Entity)
      )
        throw new Error('Source agenda startup actor changed')
      const metadata = _self._p_npcEquipmentMetadata.get(actor)
      if (!metadata) throw new Error('Source agenda startup metadata missing')
      return Object.freeze({ actor, metadata })
    })
  _self._p_npcAgendaBootstrapUsed = true
  return Object.freeze({ map, player, rows: Object.freeze(rows) })
}

export function _m_readNpcAgendaServerContext(_self: AuthorityServer, owner: AuthorityOriginalNpcAgenda | null): AuthorityOriginalNpcAgendaServerContext {
  const root = _self._p_readNpcScriptMovementRoot()
  if (_self.combat !== _self._p_npcAgendaCombat) throw new Error('Source NPC agenda combat policy owner was replaced')
  for (const [key, expected] of [
    ['supported', false],
    ['state', null],
    ['rules', null],
    ['disposed', false],
    ['resources', root.resources],
  ] as const) {
    const field = npcAgendaDescriptor(_self.combat, key)
    if (!field || !Object.hasOwn(field, 'value') || field.value !== expected)
      throw new Error('Source NPC agenda fresh-session policy changed')
  }
  if (
    _self.options.npcAgenda?.profile !== 'source-critter-recurring-agenda-v1' ||
    (owner === null ? _self._p_npcAgenda !== null : _self._p_npcAgenda !== owner) ||
    !_self._p_npcEquipment ||
    !_self.originalActorMetadata ||
    !_self.calendar ||
    !_self.originalSocial
  )
    throw new Error('Agenda requires actual ready Source Server factories')
  const rows = _self._p_npcMovementRuntime.map(row => {
    const metadata = _self._p_npcEquipmentMetadata.get(row.actor),
      owners = Reflect.apply(npcMovementScriptResolve, _self, [
        root,
        row.actor.sourcePath,
      ]) as AuthorityOriginalNpcScriptMovementOwners | null
    if (!metadata || owners !== row.owners) throw new Error('Agenda Source factory was replaced')
    return Object.freeze({ actor: row.actor, metadata, owners, content: row.content })
  })
  return Object.freeze({
    root,
    rows: Object.freeze(rows),
    social: _self.originalSocial,
    equipment: _self._p_npcEquipment,
    actorMetadata: _self.originalActorMetadata,
    calendar: _self.calendar,
    dialogueTargetId: _self.originalConversations?.active?.targetId ?? _self.conversations.active?.targetId ?? null,
    runtimePolicy: SOURCE_NPC_AGENDA_RUNTIME_POLICY,
    restoreSnapshot: _self._p_npcAgendaRestoreSnapshot,
    restoreClockGameMs: _self._p_npcAgendaRestoreClock,
    restoreToken: _self._p_npcAgendaRestoreToken,
    restoreTransaction: _self._p_npcAgendaRestoreTransaction,
  })
}

export function _m__p_bindSourceNpcResources(_self: AuthorityServer): void {
  const factory = _self._p_pcCombatFactory
  if (!factory) return
  if (!_self.calendar || !_self.originalSocial || !_self.groundSources)
    throw Error('Source NPC resources require actual Calendar,Social and Source owners')
  for (const { actor, metadata } of factory.experienceSeeds) {
    if (
      _self._p_sourceNpcScriptDamage.has(actor.sourcePath) ||
      actor === _self._p_nativeNpcDamageOwners?.actor ||
      actor === _self._p_nativeRunningFatigueOwners?.actor
    )
      continue
    const reading = readAuthorityResourceActor(_self.resources, actor)
    if (
      reading.life !== 'conscious' ||
      reading.hitPoints > reading.maxHitPoints ||
      reading.fatiguePoints > reading.maxFatigue
    )
      continue
    const damage = _self._p_sourceNpcBodyDamageIds.has(actor.sourcePath)
      ? Object.freeze({ ownership: _self.ownership, playerId: _self.player.id })
      : null
    const owners: AuthoritySourceNpcResourceOwners = Object.freeze({
      world: factory.world,
      actor,
      metadata,
      manager: factory.manager,
      map: factory.map,
      scripts: factory.scripts,
      resources: factory.resources,
      calendar: _self.calendar,
      social: _self.originalSocial,
      sources: _self.groundSources,
      damage,
    })
    _self._p_sourceNpcResourceOwners.set(actor, owners)
    let owner: AuthoritySourceNpcResources | undefined
    try {
      owner = new AuthoritySourceNpcResources(_self, factory.world, actor)
      _self._p_sourceNpcResources.set(actor.sourcePath, owner)
      sourceAttackFactoryApply(sourceNpcResourceInitialize, owner, [])
    } catch (error) {
      _self._p_sourceNpcResources.delete(actor.sourcePath)
      _self._p_sourceNpcResourceOwners.delete(actor)
      owner?.dispose()
      throw error
    }
  }
}

export function _m__p_sourceDaggerFacts(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft): OriginalSourceWeaponAttackFacts {
  const view = _self.ownership.itemView(id, draft)
  if (
    !_self._p_sourceDaggerEquipment ||
    !_self.groundSources ||
    !_self.referenceSourceRows ||
    !_self.liveReferences ||
    !view ||
    view.destroyed ||
    view.entity.base.type !== 'Weapon' ||
    view.parent !== _self.player.sourcePath ||
    !view.projectedInventory
  )
    throw Object.assign(Error('The player must carry a verified original dagger'), { code: 'INCOMPATIBLE_ITEM' })
  const facts = readOriginalFixedWeaponAttack(
    _self.groundSources,
    _self.referenceSourceRows,
    _self.ownership,
    _self.liveReferences,
    view.entity,
  )
  const raw = facts.integers
  if (
    originalItemCombatWeapon(raw.ITEM_USE_AID_FRAGMENT) !== 2 ||
    raw.ITEM_FLAGS !== 0 ||
    raw.ITEM_MAGIC_TECH_COMPLEXITY !== 0 ||
    raw.WEAPON_AMMO_TYPE !== 10000 ||
    raw.WEAPON_RANGE !== 1 ||
    raw.WEAPON_SPEED_FACTOR < 1 ||
    raw.WEAPON_SPEED_FACTOR > 100 ||
    raw.WEAPON_FLAGS !== 26 ||
    raw.WEAPON_VISUAL_EFFECT_AID !== -1 ||
    raw.WEAPON_MAGIC_HIT_ADJ !== 0 ||
    raw.WEAPON_MAGIC_SPEED_ADJ !== 0 ||
    raw.WEAPON_MAGIC_RANGE_ADJ !== 0 ||
    raw.WEAPON_MAGIC_MIN_STRENGTH_ADJ !== 0 ||
    facts.magicDamageAdjustment.nativeValues.some(value => value !== 0) ||
    facts.damageLower.nativeValues.some(
      (value, i) =>
        value < 0 ||
        value > facts.damageUpper.nativeValues[i]! ||
        (i !== 0 && i !== 4 && facts.damageUpper.nativeValues[i] !== 0),
    )
  )
    throw Object.assign(Error('This dagger requires a separate damage, magic or attack mode'), {
      code: 'INCOMPATIBLE_ITEM',
    })
  if (
    [7, 8, 34, 35].some(slot =>
      draft ? draft.attachmentBinding(id + '#' + slot) : _self.scripts.engine.peekBinding(id + '#' + slot),
    )
  )
    throw Object.assign(Error('This dagger requires weapon script dispatch'), { code: 'INCOMPATIBLE_ITEM' })
  return facts
}

export function _m_stagePcDodgeAgainstNpc(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const runtime = _self._p_nativeCombatRuntime
  if (
    world !== _self.sourceSpellWorld ||
    runtime?.world !== world ||
    attacker.map !== _self.map ||
    (attacker !== runtime.actor && !_self._p_sourceAttackTargetInitialMetadata.has(attacker))
  )
    throw Error('Dodge feedback requires the native attacker in this world')
  _self.scripts.engine.assertDraft(draft)
  _self._p_stageDodgeMessage(world, `You dodged an attack from ${_self.sourceCombatTargetLabel(attacker)}.`, draft)
}

export function _m__p_stageDodgeMessage(_self: AuthorityServer, world: AuthorityOriginalSpellWorld, text: string, draft: ScriptTransactionDraft): void {
  const player = _self.player,
    map = _self.map,
    epoch = _self.scriptEpoch
  draft.enlist({
    apply() {},
    rollback() {},
    publish: () => {
      if (
        !_self.stopped &&
        _self.sourceSpellWorld === world &&
        _self.player === player &&
        _self.map === map &&
        _self.scriptEpoch === epoch
      )
        _self.scriptEffects.push({ type: 'message', text, targetId: player.id })
    },
  })
}

export function _m_applyIndependentNpcMelee(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  source: AuthorityEntity,
  target: AuthorityEntity,
  normal: number,
  fatigue: number,
  draft: ScriptTransactionDraft,
): boolean {
  if (world !== _self.sourceSpellWorld || source !== _self.player)
    throw Error('Independent melee requires the controlled player and actual World')
  world.assertIndependentNpcMelee(target, draft)
  const owner = _self._p_sourceNpcResources.get(target.sourcePath)
  if (
    !owner ||
    !_self._p_sourceNpcBodyDamageIds.has(target.sourcePath) ||
    !owner.applyMelee(source, normal, fatigue, draft)
  )
    return false
  _self._p_applyIndependentArmorHitSpell(world, target, draft)
  return true
}

export function _m__p_applyIndependentArmorHitSpell(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  wearer: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const content = _self.itemSpellContent
  const spell = withAuthoritySourceDefenderInputs(world, _self, wearer, draft, read => {
    let shield: ReturnType<typeof readOriginalArmorHitSpell> = null
    for (let slot = 1000; slot <= 1008; slot++) {
      const armor = read.targetWorn(slot)
      if (!armor || read.intField(armor, 0x14f) !== 7) continue
      // Original item notifications stop at the first 10000, even in a sparse list.
      for (let field = 0x64; field <= 0x68; field++) {
        const id = read.intField(armor, field)
        if (id === 10000) break
        if (!content) throw Error(`Armor impact spell ${id} requires original item spell content`)
        const reaction = readOriginalArmorHitSpell(content, id)
        if (!reaction) continue
        const complexity = read.intField(armor, 0x60)
        if (read.intField(armor, 0x69) !== -1 || complexity <= 0)
          throw Error(`Armor impact spell ${id} requires its original magic item and unlimited mana`)
        // Electrical Shield can fizzle when the wearer's aptitude suppresses the item.
        if (Math.trunc((read.aptitude() + complexity) / 2) > 0) shield = reaction
      }
    }
    return shield
  })
  if (!spell) return
  const state = readOriginalSourceActorState(_self.resources, _self.player, draft)
  if (state.dead || (state.objectFlags & 0x400003) !== 0) return
  assertOriginalElectricalShieldEmptyEyeCandy(_self.spellEyeCandyContent)
  const dagger = _self.sourcePcEquippedDagger(world, draft)
  if (!_self._p_sourcePcScriptDamage || !_self.itemBirthTerrains || !_self.map.id)
    throw Error('Electrical Shield requires the original player damage and terrain owners')
  const terrain = captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains),
    terms = readAuthorityResourceSourceAptitudeTerms(_self.resources, _self.player, draft)
  const aptitude = evaluateOriginalSourceAptitude(terms, () =>
    readOriginalRouteTerrainAptitudeAdjustment(terrain, _self.map.id!, [state.location.high, state.location.low]),
  )
  // Original initial spell admission draws for a negative target aptitude.
  // Its signed threshold cannot pass a roll from 1 through 100.
  if (aptitude < 0) draft.random(1, 100)
  sourceAttackFactoryApply(sourcePcElectricalShieldImpact, _self._p_sourcePcScriptDamage, [
    world,
    wearer,
    dagger?.objectId ?? null,
    draft.random(spell.minimum, spell.maximum),
    draft,
  ])
}

export function _m_readSourceNpcResourceOwners(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthoritySourceNpcResourceOwners {
  const o = _self._p_sourceNpcResourceOwners.get(actor)
  if (
    !o ||
    o.world !== world ||
    (coordinator !== undefined && _self._p_sourceNpcResources.get(actor.sourcePath) !== coordinator)
  )
    throw Error('Actual Source NPC resource factory required')
  const f = readAuthorityServerPcCombatOwners(_self, world)
  for (const key of ['manager', 'map', 'scripts', 'resources'] as const)
    if (f[key] !== o[key]) throw Error('Source NPC resource factory changed: ' + key)
  const own = (key: string) => {
    const d = npcPlanningDescriptor(_self, key)
    if (!d || !npcPlanningHasOwn(d, 'value')) throw Error('Source NPC resource service requires DATA')
    return d.value
  }
  if (
    !f.experienceSeeds.some(row => row.actor === actor && row.metadata === o.metadata) ||
    own('calendar') !== o.calendar ||
    own('originalSocial') !== o.social ||
    own('groundSources') !== o.sources
  )
    throw Error('Source NPC resource metadata or services changed')
  if (
    o.damage &&
    (own('ownership') !== o.damage.ownership ||
      f.player.id !== o.damage.playerId ||
      !_self._p_sourceNpcBodyDamageIds.has(actor.sourcePath) ||
      _self._p_sourceNpcBodyMetadata.get(actor) !== o.metadata)
  )
    throw Error('Source NPC body damage selection or services changed')
  return o
}

export function _m_readSourceNpcBodyOwners(_self: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity) {
  const services = _self._p_sourceNpcBodyServices,
    metadata = _self._p_sourceNpcBodyMetadata.get(actor)
  if (!services || services.world !== world || !metadata)
    throw Error('Actual independent Source NPC body factory required')
  const f = readAuthorityServerPcCombatOwners(_self, world),
    asset = _self.actorAnimationAssets.find(row => row.kind === 'source-defender' && row.actor === actor)
  if (
    !asset ||
    !f.experienceSeeds.some(row => row.actor === actor && row.metadata === metadata) ||
    _self._p_nativeCombatRuntime ||
    actor.map !== f.map ||
    _self.ais.get(f.map.id!) !== services.ai ||
    (_self.map === f.map && _self.ai !== services.ai)
  )
    throw Error('Actual independent Source NPC body metadata and map services required')
  for (const [key, value] of [
    ['originalSpellCasting', services.casting],
    ['eyeCandyPool', services.pool],
    ['originalSocial', services.social],
    ['groundSources', services.sources],
  ] as const) {
    const d = npcPlanningDescriptor(_self, key)
    if (!d || !npcPlanningHasOwn(d, 'value') || d.value !== value)
      throw Error('Source NPC body service changed: ' + key)
  }
  return Object.freeze({
    ...f,
    ...services,
    actor,
    metadata,
    content: asset.content as import('../OriginalActorArtContent').OriginalNativeNpcArtContent,
  })
}

export function _m_readSourceNpcScriptDamageOwners(_self: AuthorityServer, actor: AuthorityEntity, coordinator?: unknown): AuthoritySourceNpcDamageOwners {
  const root = _self._p_readNpcScriptMovementRoot(),
    row = _self._p_npcMovementRuntime.find(row => row.actor === actor)
  if (
    !row ||
    !_self._p_npcAgenda ||
    !_self.calendar ||
    _self.options.npcAgenda?.profile !== 'source-critter-recurring-agenda-v1'
  )
    throw new Error('NPC damage requires its actual complete Source movement/agenda world')
  const metadata = _self._p_npcEquipmentMetadata.get(row.actor)
  if (
    !metadata ||
    (coordinator !== undefined && _self._p_sourceNpcScriptDamage.get(row.actor.sourcePath) !== coordinator) ||
    sourceAttackFactoryApply(npcMovementScriptResolve, _self, [root, row.actor.sourcePath]) !== row.owners
  )
    throw new Error('NPC damage owner or per-actor tuple was replaced')
  return Object.freeze({
    root,
    actor: row.actor,
    owners: row.owners,
    metadata,
    agenda: _self._p_npcAgenda,
    calendar: _self.calendar,
  })
}

export function _m__p_validateFatigueEvents(_self: AuthorityServer, 
  rows: Parameters<typeof validateOriginalFatigueQueue>[0],
  reading: (actor: AuthorityEntity) => ReturnType<typeof readAuthorityResourceActor>,
): void {
  const known = new Set<string>(),
    calendar = _self.calendar
  if (!calendar) {
    if (rows.length) throw new Error('Native Fatigue events require their actual Calendar')
    return
  }
  const checkActor = (actor: AuthorityEntity, id: string, npc = false) => {
    known.add(id)
    const state = reading(actor),
      events = rows.filter(row => row.event.holderId === id)
    // Source NPCs can enter with saved raw fatigue but no imported queue.
    // Only an actual45D5A0 setter (including an equal value) activates type8.
    if (npc && state.fatigueSequence === 0 && events.length)
      throw new Error('Unwritten initial NPC Fatigue cannot invent a native recovery timer')
    //45D5A0 may have queued type8 before lethal HP reaches Dying. A dead
    // holder keeps that existing event until45E610 consumes it and returns
    // without writing FT or scheduling another recovery.
    validateOriginalFatigueQueue(
      events,
      (!npc || state.fatigueSequence > 0) &&
        state.fatiguePoints < state.maxFatigue &&
        (state.life !== 'dead' || events.length !== 0),
      clock => originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(calendar, clock)),
      id,
    )
  }
  if (_self._p_sourcePcScriptDamage) checkActor(_self.player, '0')
  for (const row of _self._p_npcMovementRuntime) {
    const owner = _self._p_sourceNpcScriptDamage.get(row.actor.sourcePath)
    if (!owner) continue
    assertAuthoritySourceNpcScriptDamageCoordinator(owner, _self.resources, row.actor)
    checkActor(row.actor, row.actor.sourcePath, true)
  }
  for (const [actor] of _self._p_sourceNpcResourceOwners) {
    const owner = _self._p_sourceNpcResources.get(actor.sourcePath)
    if (!owner) throw Error('Source NPC recovery coordinator missing')
    assertAuthoritySourceNpcResourceCoordinator(owner, _self.resources, actor)
    checkActor(actor, actor.sourcePath, true)
  }
  if (_self._p_nativeNpcDamage) {
    const actor = _self._p_nativeNpcDamageOwners!.actor
    assertAuthorityNativeNpcDamageCoordinator(_self._p_nativeNpcDamage, _self.resources, actor)
    checkActor(actor, actor.sourcePath, true)
  }
  if (_self._p_nativeRunningFatigue) {
    const actor = _self._p_nativeRunningFatigueOwners!.actor
    assertAuthorityNativeRunningFatigueCoordinator(_self._p_nativeRunningFatigue, _self.resources, actor)
    checkActor(actor, actor.sourcePath, true)
  }
  if (rows.some(row => !known.has(row.event.holderId)))
    throw new Error('Native Fatigue event has no genuine Source actor coordinator')
}

export function _m__p_validateRestingEvents(_self: AuthorityServer, 
  rows: Parameters<typeof validateOriginalRestingQueue>[0],
  reading: (actor: AuthorityEntity) => ReturnType<typeof readAuthorityResourceActor>,
): void {
  const known = new Set<string>(),
    calendar = _self.calendar
  if (!calendar) {
    if (rows.length) throw new Error('Native Resting events require their actual Calendar')
    return
  }
  if (_self._p_sourcePcScriptDamage) known.add('0') // PC Resting remains a no-op; existing PC heal paths need not own a new wound.
  const checkActor = (actor: AuthorityEntity) => {
    known.add(actor.sourcePath)
    const state = reading(actor),
      events = rows.filter(r => r.event.holderId === actor.sourcePath)
    if (state.healthSequence === 0 && events.length)
      throw new Error('Unwritten initial NPC HP cannot invent a Resting timer')
    //45EA00 consumes a dead actor's existing type7 and returns without a
    // new HP setter or timer. As with type8, retain and validate an existing
    // dead-holder request, but do not demand its resurrection after dispatch.
    validateOriginalRestingQueue(
      events,
      state.healthSequence > 0 &&
        state.hitPoints < state.maxHitPoints &&
        (state.life !== 'dead' || events.length !== 0),
      clock => originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(calendar, clock)),
      actor.sourcePath,
    )
  }
  for (const row of _self._p_npcMovementRuntime) {
    const actor = row.actor,
      owner = _self._p_sourceNpcScriptDamage.get(actor.sourcePath)
    if (!owner) continue
    assertAuthoritySourceNpcScriptDamageCoordinator(owner, _self.resources, actor)
    checkActor(actor)
  }
  for (const [actor] of _self._p_sourceNpcResourceOwners) {
    const owner = _self._p_sourceNpcResources.get(actor.sourcePath)
    if (!owner) throw Error('Source NPC recovery coordinator missing')
    assertAuthoritySourceNpcResourceCoordinator(owner, _self.resources, actor)
    checkActor(actor)
  }
  if (_self._p_nativeNpcDamage) {
    const actor = _self._p_nativeNpcDamageOwners!.actor
    assertAuthorityNativeNpcDamageCoordinator(_self._p_nativeNpcDamage, _self.resources, actor)
    checkActor(actor)
  }
  if (_self._p_nativeRunningFatigue) {
    const actor = _self._p_nativeRunningFatigueOwners!.actor
    assertAuthorityNativeRunningFatigueCoordinator(_self._p_nativeRunningFatigue, _self.resources, actor)
    checkActor(actor)
  }
  if (rows.some(row => !known.has(row.event.holderId)))
    throw new Error('Native Resting event has no actual Source actor coordinator')
}

export function _m_readSourceAttackInitialMetadata(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalNpcEquipmentContent {
  const metadata = npcPlanningMapGet.call(_self._p_sourceAttackInitialMetadata, actor) as
    | OriginalNpcEquipmentContent
    | undefined
  if (
    !metadata ||
    _self.stopped ||
    _self.worldFault ||
    _self.sourceSpellWorld !== world ||
    !_self.groundSources ||
    actor.map !== _self.map ||
    (_self.world.entityManager as unknown as Manager).entities.get(actor.id) !== (actor as unknown as Entity)
  )
    throw new Error('Actual initial Source attack metadata is unavailable or superseded')
  assertOriginalNpcEquipmentContent(metadata, {
    sources: _self.groundSources,
    manager: _self.world.entityManager as unknown as Manager,
    map: _self.map,
    actor,
  })
  return metadata
}

export function _m_readSourceAttackTargetMetadata(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  target: AuthorityEntity,
): OriginalNpcEquipmentContent {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, attacker])
  const metadata = sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackTargetInitialMetadata, [target]) as
    | OriginalNpcEquipmentContent
    | undefined
  npcPlanningCheck(metadata && _self.groundSources, 'actual declared Source NPC target metadata required')
  assertOriginalNpcEquipmentContent(metadata, {
    sources: _self.groundSources,
    manager: _self.world.entityManager as unknown as Manager,
    map: _self.map,
    actor: target,
  })
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, attacker])
  npcPlanningCheck(
    sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackTargetInitialMetadata, [target]) === metadata,
    'Source target declaration changed',
  )
  return metadata
}

export function _m_sourceDefenderInputBindings(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
) {
  const movementMetadata = _self._p_npcEquipmentMetadata
  npcPlanningCheck(
    _self.sourceSpellWorld === world &&
      !_self.stopped &&
      !_self.worldFault &&
      _self.groundSources &&
      _self.ownership &&
      _self.originalSocial &&
      _self.resources &&
      _self.liveReferences,
    'actual installed Source defender Server required',
  )
  sourceAttackFactoryApply(healingAssertDraft, _self.scripts.engine, [draft])
  const metadata =
    sourceAttackFactoryApply(npcPlanningMapGet, movementMetadata, [target]) ??
    sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackTargetInitialMetadata, [target]) ??
    sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [target]) ??
    sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceNpcBodyMetadata, [target])
  npcPlanningCheck(metadata && target !== _self.player, 'selected Source NPC has no genuine initial metadata')
  const manager = _self.world.entityManager as unknown as Manager
  assertOriginalNpcEquipmentContent(metadata as OriginalNpcEquipmentContent, {
    sources: _self.groundSources,
    manager,
    map: _self.map,
    actor: target,
  })
  const motion =
    _self._p_npcMovementAssets.find(row => row.actor === target)?.motion ??
    (_self.npcMotionActor === target ? _self.npcMotionOwner : null)
  let motionOffset: readonly [number, number] | null = null
  if (motion) {
    npcPlanningCheck(npcWorldMotionFor.call(world, target) === motion, 'selected defender Motion owner differs')
    // This API reads committed poses. A pending Motion transaction is an
    // explicit refusal; its candidate word cannot be paired with old offsets.
    npcMotionPose.call(motion)
    motionOffset = npcMotionOffset.call(motion, target)
    npcPlanningCheck(motionOffset, 'selected defender Motion offset unavailable')
  }
  return npcPlanningFreeze({
    sources: _self.groundSources,
    manager,
    map: _self.map,
    player: _self.player,
    scripts: _self.scripts,
    resources: _self.resources,
    references: _self.liveReferences,
    ownership: _self.ownership,
    social: _self.originalSocial,
    actor: target,
    metadata: metadata as OriginalNpcEquipmentContent,
    motion,
    motionOffset,
    terrain: _self.itemBirthTerrains,
  })
}

export function _m_readNativeTargetRecoveryBindings(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): import('../OriginalNpcRecoveryQueries').OriginalNpcRecoveryQueryBindings {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, attacker])
  const metadata = sourceAttackFactoryApply(sourceAttackTargetMetadataRead, _self, [
      world,
      attacker,
      target,
    ]) as OriginalNpcEquipmentContent,
    sources = _self.groundSources,
    manager = _self.world.entityManager as unknown as Manager
  npcPlanningCheck(
    sources && _self.ownership && target !== attacker && _self.resources && _self.scripts,
    'actual Native target recovery owners required',
  )
  sourceAttackFactoryApply(healingAssertDraft, _self.scripts.engine, [draft])
  const result = Object.freeze({
    sources,
    manager,
    map: _self.map,
    actor: target,
    player: _self.player,
    scripts: _self.scripts.engine,
    ownership: _self.ownership,
    resources: _self.resources,
    metadata,
  })
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, attacker])
  npcPlanningCheck(
    _self.groundSources === sources &&
      (_self.world.entityManager as unknown) === manager &&
      sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackTargetInitialMetadata, [target]) === metadata,
    'Native recovery Source owners changed',
  )
  return result
}

export function _m_readNativeTargetHeldGold(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): void {
  const runtime = _self._p_nativeCombatRuntime,
    profile = _self._p_nativeTargetGoldGrid
  if (
    !runtime ||
    runtime.world !== world ||
    runtime.inputs !== inputs ||
    _self.sourceSpellWorld !== world ||
    !profile ||
    _self._p_nativeNpcDamageOwners?.actor !== target ||
    profile.actorId !== target.sourcePath ||
    !_self.gold
  )
    throw Error('Held NPC Gold requires its actual World/Input/Native recipient factory')
  profile.reviewHeld(item, draft)
}

export function _m_readNativeTargetOrdinaryHeldWeight(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  inputs: AuthorityOriginalSourceAttackInputs,
  target: AuthorityEntity,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): number {
  const runtime = _self._p_nativeCombatRuntime,
    profile = _self._p_nativeTargetGoldGrid
  if (
    !runtime ||
    runtime.world !== world ||
    runtime.inputs !== inputs ||
    _self.sourceSpellWorld !== world ||
    !profile ||
    _self._p_nativeNpcDamageOwners?.actor !== target ||
    profile.actorId !== target.sourcePath
  )
    throw Error('Held NPC goods require their actual World/Input/Native recipient factory')
  return profile.ordinaryHeldWeight(item, draft)
}

export function _m_readNativeActorEquipmentBindings(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): import('../OriginalNpcDefenderEquipment').OriginalNpcNativeEquipmentBindings {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  const metadata = sourceAttackFactoryApply(sourceAttackInitialMetadataRead, _self, [
      world,
      actor,
    ]) as OriginalNpcEquipmentContent,
    motionContent = sourceAttackFactoryApply(sourceAttackInitialMotionContentRead, _self, [
      world,
      actor,
    ]) as OriginalSourceAttackMotionContent | null,
    sources = _self.groundSources,
    manager = _self.world.entityManager as unknown as Manager,
    ammunition = _self.ammunition,
    itemSpellContent = _self._p_sourceAttackSpellContent,
    spellSlot = npcPlanningDescriptor(_self, 'itemSpellContent')
  npcPlanningCheck(
    sources &&
      _self.ownership &&
      _self.resources &&
      _self.scripts &&
      ammunition &&
      motionContent &&
      itemSpellContent &&
      spellSlot &&
      npcPlanningHasOwn(spellSlot, 'value') &&
      spellSlot.value === itemSpellContent,
    'actual Native actor equipment owners required',
  )
  assertOriginalItemSpellContent(itemSpellContent)
  sourceAttackFactoryApply(healingAssertDraft, _self.scripts.engine, [draft])
  const result = Object.freeze({
    sources,
    manager,
    map: _self.map,
    actor,
    player: _self.player,
    scripts: _self.scripts.engine,
    ownership: _self.ownership,
    resources: _self.resources,
    metadata,
    ammunition,
    motionContent,
    itemSpellContent,
  })
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  const closingSpellSlot = npcPlanningDescriptor(_self, 'itemSpellContent')
  npcPlanningCheck(
    _self.groundSources === sources &&
      (_self.world.entityManager as unknown) === manager &&
      _self.ammunition === ammunition &&
      _self._p_sourceAttackSpellContent === itemSpellContent &&
      closingSpellSlot &&
      npcPlanningHasOwn(closingSpellSlot, 'value') &&
      closingSpellSlot.value === itemSpellContent &&
      sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [actor]) === metadata,
    'Native equipment owners changed',
  )
  return result
}

export function _m_readNpcEquipmentServerContext(_self: AuthorityServer, 
  owner: AuthorityOriginalNpcEquipment | null,
): AuthorityOriginalNpcEquipmentServerContext {
  const root = _self._p_readNpcScriptMovementRoot()
  if (
    _self.options.npcRun?.profile !== 'source-critter-scripted-movement-v1' ||
    (owner === null ? _self._p_npcEquipment !== null : _self._p_npcEquipment !== owner) ||
    !_self.originalSocial ||
    !_self.itemTransactions ||
    !_self.items ||
    !_self.originalSpellRuns ||
    _self._p_npcEquipmentMetadata.size !== _self._p_npcMovementRuntime.length
  )
    throw new Error('Equipment requires actual ready Server factories')
  const rows = _self._p_npcMovementRuntime.map(row => {
    const metadata = _self._p_npcEquipmentMetadata.get(row.actor),
      owners = Reflect.apply(npcMovementScriptResolve, _self, [
        root,
        row.actor.sourcePath,
      ]) as AuthorityOriginalNpcScriptMovementOwners | null
    if (!metadata || owners !== row.owners) throw new Error('Equipment Source factory was replaced')
    return Object.freeze({ actor: row.actor, metadata, owners, content: row.content })
  })
  return Object.freeze({
    root,
    rows: Object.freeze(rows),
    social: _self.originalSocial,
    transactions: _self.itemTransactions,
    lifecycle: _self.items,
    spellRuns: _self.originalSpellRuns,
    merchant: _self.merchantInventoryHost,
    restoreSnapshot: _self._p_npcEquipmentRestoreSnapshot,
    restoreTransaction: _self._p_npcEquipmentRestoreTransaction,
    restoreMovement: _self._p_npcEquipmentRestoreMovement,
  })
}

export function _m__p_readNpcScriptMovementRoot(_self: AuthorityServer): AuthorityOriginalNpcScriptMovementRoot {
  if (_self.options.npcRun?.profile !== 'source-critter-scripted-movement-v1') {
    const old = npcMovementScriptApply(
        npcMovementScriptLegacyOwnersRead,
        _self,
        [],
      ) as AuthorityOriginalNpcScriptMovementOwners,
      o = old.options
    if (!_self._p_npcMovementScriptRoot)
      _self._p_npcMovementScriptRoot = npcPlanningFreeze({
        manager: o.manager,
        map: o.map,
        player: o.player,
        scripts: o.scripts,
        resources: o.resources,
        references: o.references,
        world: o.world,
        ownership: o.ownership,
        catalog: o.catalog,
        sources: o.sources,
      })
  }
  const root = _self._p_npcMovementScriptRoot,
    policy = _self._p_npcRouteSourcePolicy
  if (
    !root ||
    !policy ||
    _self.stopped ||
    _self.worldFault ||
    (_self.world.entityManager as unknown) !== root.manager ||
    root.map !== _self.map ||
    root.player !== _self.player ||
    root.scripts !== _self.scripts ||
    root.resources !== _self.resources ||
    root.references !== _self.liveReferences ||
    root.world !== _self.sourceSpellWorld ||
    root.ownership !== _self.ownership ||
    root.catalog !== policy.catalog ||
    root.sources !== _self.groundSources ||
    _self.contentIdentity !== policy.contentIdentity
  )
    throw new Error('Original queued RunTo root was stopped or replaced')
  if (
    _self.options.npcRun?.profile === 'source-critter-scripted-movement-v1' &&
    (_self._p_npcMovementRuntime.length !== _self._p_npcMovementDeclared.length ||
      _self._p_npcMovementFactories.length !== _self._p_npcMovementDeclared.length)
  )
    throw new Error('Original queued RunTo lost its complete declared movement roster')
  return root
}
