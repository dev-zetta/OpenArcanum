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
  NPC_RUN_SERVER_POLICY,
  NPC_SCRIPTED_RUN_SERVER_POLICY,
  attackScenerySuppliers,
  healingAssertDraft,
  npcPickupDecayCancel,
  npcPickupHandle,
  npcPickupInventoryOwner,
  npcPickupIsNative,
  npcPickupItemView,
  npcPickupPlan,
  npcPickupRegistration,
  npcPickupStageInsertion,
  npcPickupStagePickup,
  npcPickupTransfer,
  npcPickupTransferImplementation,
  npcPickupWield,
  npcPlanningAiAid,
  npcPlanningAiOffset,
  npcPlanningCheck,
  npcPlanningDeref,
  npcPlanningDescriptor,
  npcPlanningFreeze,
  npcPlanningHasOwn,
  npcPlanningIsProxy,
  npcPlanningMapEntries,
  npcPlanningMapGet,
  npcPlanningMapMethods,
  npcPlanningMapNext,
  npcPlanningMapSize,
  npcPlanningPrototype,
  npcPlanningSetAdd,
  npcPlanningSetDelete,
  npcPlanningWeakDelete,
  npcPlanningWeakGet,
  npcPlanningWeakSet,
  npcRouteDiagApply,
  npcRouteDiagData,
  npcRouteDiagFreeze,
  npcRouteDiagPush,
  npcRouteDiagSafe,
  npcWorldBindQueue,
  type AttackPlanningServices,
  type AuthorityNpcRouteRevisionDiagnostics,
  type AuthorityServerAttackPlanningOwners,
  type AuthorityServerAttackPlanningServices,
  type AuthorityServerPcPlanningOwners,
  type AuthorityServerPcPlanningServices,
  type NpcMovementRuntime,
  type NpcPickupEffectExecution,
  type NpcPickupEffectRecord,
  type NpcPickupStage,
  type PcLocationPlanningFactory,
  type PcPlanningServices,
  type PreparedNpcMovementWorld,
} from './support'
import {
  attackPlanningAssert,
  attackPlanningNativeRoutes,
  npcMovementScriptApply,
  npcMovementScriptLegacyOwnersRead,
  npcMovementScriptRootRead,
  npcPlanningScreenOffset,
  pcCenterGroundRows,
  pcCenterQueriesAssert,
  pcCenterResolve,
  pcPlanningServicesAssert,
  pcServicesEngineAssert,
  pcServicesEngineCapture,
  pcServicesEngineRelease,
  pcServicesEngineTransactionAssert,
  pcTileUseCapture,
  readAuthorityServerPcCombatOwners,
  sourceAttackFactoryApply,
  sourceAttackFactoryMetadata,
  sourceAttackFactoryRead,
  sourceAttackInitialMetadataRead,
  sourcePcCombatDamageRead,
  sourcePcDamageBinding,
  type AuthorityOriginalSourceAttackFactoryOwners,
  type AuthorityOriginalSpeechFacingOwners,
} from '../AuthorityServer'

export function _m_readNpcRouteRevisionDiagnostics(_self: AuthorityServer): AuthorityNpcRouteRevisionDiagnostics {
  const policy = _self._p_npcRouteSourcePolicy,
    factories = _self._p_npcMovementFactories,
    runtime = _self._p_npcMovementRuntime,
    declared = _self._p_npcMovementDeclared
  if (!policy || npcRouteDiagData(_self, 'stopped') !== false || npcRouteDiagData(_self, 'worldFault') !== null)
    throw new Error('NPC Route diagnostics require a live Source Server')
  const world = npcRouteDiagData(_self, 'world'),
    manager = npcRouteDiagData(world, 'entityManager'),
    map = npcRouteDiagData(_self, 'map'),
    maps = npcRouteDiagData(_self, 'maps'),
    scripts = npcRouteDiagData(_self, 'scripts'),
    resources = npcRouteDiagData(_self, 'resources'),
    references = npcRouteDiagData(_self, 'liveReferences'),
    ground = npcRouteDiagData(_self, 'sourceGroundOrder'),
    sources = npcRouteDiagData(_self, 'groundSources'),
    animation = npcRouteDiagData(_self, 'sourceSpellWorld'),
    player = npcRouteDiagData(_self, 'player'),
    ownership = npcRouteDiagData(_self, 'ownership'),
    mapId = npcRouteDiagData(_self, 'mapId'),
    mapEpoch = npcRouteDiagData(_self, 'mapEpoch'),
    registry = sourceOwnedRegistryProperty(manager, 'entities') ?? npcRouteDiagData(manager, 'entities'),
    actors: Readonly<{ id: string } & OriginalNpcRouteRevisionCounters>[] = [],
    aggregate = { shared: 0, fallback: 0, faults: 0 }
  if (
    typeof mapId !== 'string' ||
    npcRouteDiagData(map, 'id') !== mapId ||
    !npcRouteDiagSafe(mapEpoch) ||
    mapEpoch < 1 ||
    npcRouteDiagData(scripts, 'disposed') !== false
  )
    throw new Error('NPC Route diagnostics lost the actual world cohort')
  const append = (
    route: AuthorityOriginalNpcRouteWorld,
    options: AuthorityOriginalNpcRunQueueOptions,
    expectedId?: string,
  ) => {
    const actor = npcRouteDiagData(options, 'actor'),
      id = npcRouteDiagData(actor, 'sourcePath'),
      runtimeId = npcRouteDiagData(actor, 'id')
    if (
      typeof id !== 'string' ||
      !id ||
      typeof runtimeId !== 'string' ||
      !runtimeId ||
      (expectedId !== undefined && id !== expectedId) ||
      npcRouteDiagData(actor, 'manager') !== manager ||
      npcRouteDiagData(actor, 'map') !== map ||
      checkpointOwnedRegistryGet(registry, runtimeId) !== actor
    )
      throw new Error('NPC Route diagnostics actor allocation changed')
    for (const [key, value] of [
      ['manager', manager],
      ['map', map],
      ['maps', maps],
      ['player', player],
      ['scripts', scripts],
      ['resources', resources],
      ['references', references],
      ['ground', ground],
      ['sources', sources],
      ['world', animation],
      ['ownership', ownership],
      ['catalog', policy.catalog],
      ['route', route],
    ] as const)
      if (npcRouteDiagData(options, key) !== value)
        throw new Error('NPC Route diagnostics factory belongs to another world')
    const counters = readAuthorityOriginalNpcRouteRevisionDiagnostics(route, options)
    for (const key of ['shared', 'fallback', 'faults'] as const) {
      const count = npcRouteDiagData(counters, key)
      if (!npcRouteDiagSafe(count) || count < 0 || !npcRouteDiagSafe(aggregate[key] + count))
        throw new Error('NPC Route diagnostic counter overflow')
      aggregate[key] += count
    }
    npcRouteDiagApply(npcRouteDiagPush, actors, [
      npcRouteDiagFreeze({ id, shared: counters.shared, fallback: counters.fallback, faults: counters.faults }),
    ])
  }
  const count = npcRouteDiagData(factories, 'length')
  if (!npcRouteDiagSafe(count) || count < 0 || count > 4096) throw new Error('NPC Route diagnostics roster bound')
  if (count) {
    if (npcRouteDiagData(runtime, 'length') !== count || npcRouteDiagData(declared, 'length') !== count)
      throw new Error('NPC Route diagnostics incomplete actual roster')
    for (let i = 0; i < count; i++) {
      const factory = npcRouteDiagData(factories, '' + i),
        live = npcRouteDiagData(runtime, '' + i),
        route = npcRouteDiagData(factory, 'route'),
        options = npcRouteDiagData(factory, 'options')
      if (
        npcRouteDiagData(live, 'route') !== route ||
        npcRouteDiagData(live, 'actor') !== npcRouteDiagData(factory, 'actor') ||
        npcRouteDiagData(live, 'options') !== options ||
        npcRouteDiagData(live, 'factory') !== npcRouteDiagData(factory, 'factory') ||
        npcRouteDiagData(options, 'actor') !== npcRouteDiagData(factory, 'actor')
      )
        throw new Error('NPC Route diagnostics private factory/runtime changed')
      append(route, options, npcRouteDiagData(declared, '' + i))
    }
  } else {
    const route = npcRouteDiagData(_self, 'npcRunRoute'),
      options = npcRouteDiagData(_self, 'npcRunOptions'),
      factory = _self._p_npcPlanningFactory
    if (
      !route ||
      !options ||
      !factory ||
      npcRouteDiagData(factory, 'route') !== route ||
      npcRouteDiagData(factory, 'options') !== options
    )
      throw new Error('NPC Route diagnostics have no actual movement Route')
    append(route, options)
  }
  if (
    _self._p_npcRouteSourcePolicy !== policy ||
    _self._p_npcMovementFactories !== factories ||
    _self._p_npcMovementRuntime !== runtime ||
    _self._p_npcMovementDeclared !== declared ||
    npcRouteDiagData(_self, 'stopped') !== false ||
    npcRouteDiagData(_self, 'world') !== world ||
    npcRouteDiagData(world, 'entityManager') !== manager ||
    (sourceOwnedRegistryProperty(manager, 'entities') ?? npcRouteDiagData(manager, 'entities')) !== registry
  )
    throw new Error('NPC Route diagnostics cohort ended')
  return npcRouteDiagFreeze({
    mapId,
    mapEpoch,
    actors: npcRouteDiagFreeze(actors),
    aggregate: npcRouteDiagFreeze(aggregate),
  })
}

export function _m_resolveNpcScriptMovementOwners(_self: AuthorityServer, 
  root: AuthorityOriginalNpcScriptMovementRoot,
  targetId: string,
): AuthorityOriginalNpcScriptMovementOwners | null {
  if (root !== _self._p_readNpcScriptMovementRoot() || typeof targetId !== 'string' || !targetId)
    throw new Error('Original queued RunTo received a foreign root or target')
  if (_self.options.npcRun?.profile !== 'source-critter-scripted-movement-v1') {
    const row = npcMovementScriptApply(
        npcMovementScriptLegacyOwnersRead,
        _self,
        [],
      ) as AuthorityOriginalNpcScriptMovementOwners,
      a = row.options.actor
    return targetId === a.sourcePath || targetId === a.id ? row : null
  }
  let found: NpcMovementRuntime | undefined
  for (const row of _self._p_npcMovementRuntime)
    if (row.actor.sourcePath === targetId || row.actor.id === targetId) {
      if (found) throw new Error('Original queued RunTo target identity is ambiguous')
      found = row
    }
  if (!found) return null
  const o = found.options,
    factory = _self._p_npcMovementFactoryFor(found.route)
  if (
    factory?.factory !== found.factory ||
    !factory ||
    factory.options !== o ||
    factory.actor !== found.actor ||
    factory.motion !== found.motion ||
    factory.inputs !== found.inputs ||
    found.owners.options !== o ||
    found.owners.queue !== found.queue ||
    found.owners.pump !== found.pump ||
    o.world !== root.world ||
    o.manager !== root.manager ||
    o.maps !== _self.maps ||
    o.map !== root.map ||
    o.player !== root.player ||
    o.scripts !== root.scripts ||
    o.resources !== root.resources ||
    o.references !== root.references ||
    o.ownership !== root.ownership ||
    o.catalog !== root.catalog ||
    o.sources !== root.sources ||
    o.actor !== found.actor ||
    o.motion !== found.motion ||
    o.inputs !== found.inputs ||
    o.planner !== found.planner ||
    o.route !== found.route ||
    o.ground !== _self.sourceGroundOrder ||
    o.social !== _self.originalSocial ||
    o.portals !== _self.originalPortals ||
    o.doors !== _self.doors
  )
    throw new Error('Original queued RunTo per-actor factory was replaced')
  return found.owners
}

export function _m_prepareNpcRunRoute(_self: AuthorityServer, 
  catalog: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog'],
): string {
  const world = _self.sourceSpellWorld,
    actor = _self.npcMotionActor,
    motion = _self.npcMotionOwner,
    inputs = _self.npcMotionInputs,
    ground = _self.sourceGroundOrder,
    sources = _self.groundSources,
    references = _self.liveReferences,
    portals = _self.originalPortals,
    social = _self.originalSocial
  if (
    !_self.options.npcRun ||
    !_self.options.pcMotion ||
    !_self.options.npcMotion ||
    !world ||
    !actor ||
    !motion ||
    !inputs ||
    !ground ||
    !sources ||
    !references ||
    !portals ||
    !social ||
    !_self.itemBirthTerrains ||
    !_self.originalSpellCasting ||
    !_self.npcMotionContent ||
    _self.npcRunOptions
  )
    throw new Error('Source NPC run clock requires its complete unbound genuine Source world')
  const initialWord = readAuthorityOriginalNpcCurrentAid(motion, actor)
  if (initialWord === null) throw new Error('Source NPC run clock requires its actual initial current word')
  assertOriginalNpcMotionStandingWord(_self.npcMotionContent, initialWord)
  const manager = _self.world.entityManager as unknown as Manager,
    terrain = captureOriginalRouteTerrainCatalog(_self.itemBirthTerrains),
    planner = new AuthorityOriginalNpcPlannerInputs({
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
      route = new AuthorityOriginalNpcRouteWorld(options)
    _self.npcRunPlanner = planner
    _self.npcRunRoute = route
    _self.npcRunOptions = Object.freeze({ ...options, route })
    npcPlanningCheck(_self.ais === _self._p_npcPlanningAiMap, 'actual constructor AI Map required')
    const aiRows: (readonly [string, AuthorityAi])[] = [],
      aiIterator = npcPlanningMapEntries.call(_self._p_npcPlanningAiMap),
      aiCount = npcPlanningMapSize.call(_self._p_npcPlanningAiMap) as number
    npcPlanningCheck(aiCount === _self._p_npcPlanningAiRows.length, 'actual bootstrap AI population changed')
    for (let index = 0; index <= aiCount; index++) {
      const next = npcPlanningMapNext.call(aiIterator)
      if (next.done) {
        npcPlanningCheck(index === aiCount, 'AI factory Map changed')
        break
      }
      const original = _self._p_npcPlanningAiRows[index]
      npcPlanningCheck(
        index < aiCount && original && next.value[0] === original[0] && next.value[1] === original[1],
        'AI bootstrap owner/order changed',
      )
      aiRows[index] = original
    }
    _self._p_npcPlanningFactory = Object.freeze({
      route,
      options: _self.npcRunOptions,
      ais: _self._p_npcPlanningAiMap,
      aiRows: Object.freeze(aiRows),
    })
    const policy =
      _self.options.npcRun.profile === 'selected-source-lukan-scripted-run-v1'
        ? NPC_SCRIPTED_RUN_SERVER_POLICY
        : NPC_RUN_SERVER_POLICY
    return createHash('sha256')
      .update(policy)
      .update(ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY)
      .update(terrain.identity)
      .update(planner.profile)
      .update(route.profile)
      .digest('hex')
  } catch (error) {
    planner.dispose()
    throw error
  }
}

export function _m_bindNpcRunClock(_self: AuthorityServer): void {
  const world = _self.sourceSpellWorld,
    options = _self.npcRunOptions
  if (
    !_self.options.npcRun ||
    !world ||
    !options ||
    !_self._p_npcRouteSourcePolicy ||
    _self.npcAnimationPump ||
    _self.npcRunQueue
  )
    throw new Error('Source NPC run clock requires the captured finite Source policy')
  const queue = npcWorldBindQueue.call(world, options)
  _self.npcRunQueue = queue
  _self.npcAnimationPump = new AuthorityOriginalNpcAnimationPump({ world, queue, queueOptions: options })
  if (_self.options.npcRun.profile === 'selected-source-lukan-scripted-run-v1') {
    _self._p_npcScriptMovementOwners = Object.freeze({ options, queue, pump: _self.npcAnimationPump })
    _self._p_npcScriptMovement = new AuthorityOriginalNpcScriptMovement(_self)
  }
}

export function _m_readNpcScriptMovementOwners(_self: AuthorityServer): AuthorityOriginalNpcScriptMovementOwners {
  const owned = _self._p_npcScriptMovementOwners,
    options = owned?.options,
    factory = _self._p_npcPlanningFactory
  if (
    !owned ||
    !options ||
    _self.stopped ||
    _self.worldFault ||
    _self.options.npcRun?.profile !== 'selected-source-lukan-scripted-run-v1' ||
    !_self._p_npcRouteSourcePolicy ||
    !factory ||
    factory.options !== options ||
    _self.npcRunOptions !== options ||
    factory.route !== options.route ||
    _self.npcRunQueue !== owned.queue ||
    _self.npcAnimationPump !== owned.pump ||
    _self.sourceSpellWorld !== options.world ||
    (_self.world.entityManager as unknown) !== options.manager ||
    _self.maps !== options.maps ||
    _self.map !== options.map ||
    _self.player !== options.player ||
    _self.npcMotionActor !== options.actor ||
    _self.npcMotionOwner !== options.motion ||
    _self.npcMotionInputs !== options.inputs ||
    _self.scripts !== options.scripts ||
    _self.resources !== options.resources ||
    _self.liveReferences !== options.references ||
    _self.sourceGroundOrder !== options.ground ||
    _self.groundSources !== options.sources ||
    _self.ownership !== options.ownership ||
    _self.originalSocial !== options.social ||
    _self.originalPortals !== options.portals ||
    _self.doors !== options.doors ||
    _self.npcRunPlanner !== options.planner ||
    _self.npcRunRoute !== options.route ||
    _self._p_npcRouteSourcePolicy.catalog !== options.catalog
  )
    throw new Error('Original queued RunTo requires its current factory-owned Source world')
  if (readAuthorityOriginalNpcRunCasting(options.world, owned.queue, options) !== _self.originalSpellCasting)
    throw new Error('Original queued RunTo Casting owner was replaced')
  return owned
}

export function _m_readSourceAttackWeaponEyeCandyContent(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalWeaponEyeCandyContent | null {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  const content = _self._p_weaponEyeCandyContent
  if (content) {
    const loader = _self.assetLoader
    assertConstructedAssetLoader(loader)
    assertOriginalWeaponEyeCandyContent(content, loader)
  }
  npcPlanningCheck(_self._p_weaponEyeCandyContent === content, 'Source weapon-effect content retired during read')
  return content
}

export function _m_readSourceAttackDamageEyeCandyContent(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalAnimEyeCandyContent | null {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  const content = _self._p_damageEyeCandyContent
  if (content) {
    const loader = _self.assetLoader
    assertConstructedAssetLoader(loader)
    assertOriginalAnimEyeCandyContent(content, loader)
  }
  npcPlanningCheck(_self._p_damageEyeCandyContent === content, 'Source damage-effect content retired during read')
  return content
}

export function _m_readSourceAttackInitialMotionContent(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalSourceAttackMotionContent | null {
  const roster = _self._p_sourceAttackMotionContents,
    content = sourceAttackFactoryApply(npcPlanningMapGet, roster, [actor]) as
      | OriginalSourceAttackMotionContent
      | undefined,
    metadata = sourceAttackFactoryApply(sourceAttackInitialMetadataRead, _self, [
      world,
      actor,
    ]) as OriginalNpcEquipmentContent
  if (!content) return null
  const source = Object.getOwnPropertyDescriptor(_self, 'groundSources')
  npcPlanningCheck(
    source && Object.hasOwn(source, 'value') && source.value,
    'actual initial Source content root required',
  )
  const o = _self._p_sourceAttackFactory
  npcPlanningCheck(o, 'Source motion factory retired')
  assertOriginalSourceAttackMotionContentInitialBindings(content, o.manager, o.map, actor, source.value, metadata)
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  npcPlanningCheck(
    _self._p_sourceAttackMotionContents === roster &&
      sourceAttackFactoryApply(npcPlanningMapGet, roster, [actor]) === content,
    'Source motion content retired or replaced',
  )
  return content
}

export function _m_assertSourceAttackFactoryMetadata(_self: AuthorityServer, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity): void {
  const o = _self._p_sourceAttackFactory
  npcPlanningCheck(
    o && world === o.world,
    'actual Source Attack factory metadata expired or belongs to another World',
  )
  const metadata = sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [actor]) as
    | OriginalNpcEquipmentContent
    | undefined
  npcPlanningCheck(metadata, 'actual initial Source Attack actor declaration required')
  const data = (value: unknown, key: PropertyKey): any => {
    npcPlanningCheck(
      value && typeof value === 'object' && !npcPlanningIsProxy(value),
      'Source Attack factory metadata requires actual DATA owners',
    )
    const d = npcPlanningDescriptor(value, key)
    npcPlanningCheck(d && npcPlanningHasOwn(d, 'value'), 'Source Attack factory metadata accessor refused')
    return d.value
  }
  npcPlanningCheck(
    data(_self, 'stopped') === false &&
      !data(_self, 'worldFault') &&
      data(_self, 'ais') === _self._p_npcPlanningAiMap &&
      data(_self, 'sourceSpellWorld') === o.world &&
      data(_self, 'world') === _self._p_sourceAttackFactoryWorld &&
      data(data(_self, 'world'), 'entityManager') === o.manager &&
      data(_self, 'maps') === o.maps &&
      data(_self, 'map') === o.map &&
      data(_self, 'player') === o.player &&
      data(_self, 'scripts') === o.scripts &&
      data(_self, 'resources') === o.resources &&
      data(_self, 'liveReferences') === o.references &&
      data(_self, 'originalSpellCasting') === o.casting &&
      data(_self, 'eyeCandyPool') === o.pool &&
      data(_self, 'sourceGroundOrder') === o.ground &&
      data(_self, 'originalSpellAdmission') === o.admission &&
      data(_self, 'doors') === o.doors &&
      data(_self, 'spatialJournal') === o.spatial,
    'Source Attack factory metadata roles ended or were replaced',
  )
  npcPlanningCheck(
    _self._p_sourceAttackFactory === o &&
      sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [actor]) === metadata,
    'Source Attack factory metadata or declaration expired',
  )
}

export function _m_readSourcePcCombatDamageCoordinator(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthoritySourcePcScriptDamage {
  const o = sourceAttackFactoryApply(sourceAttackFactoryRead, _self, [
      world,
      actor,
    ]) as AuthorityOriginalSourceAttackFactoryOwners,
    coordinator = _self._p_sourcePcScriptDamage
  npcPlanningCheck(coordinator, 'actual Source PC damage coordinator is unavailable')
  sourceAttackFactoryApply(sourcePcDamageBinding, coordinator, [o.resources, o.player])
  return coordinator
}

export function _m_readSourcePcFatigueCoordinator(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  player: AuthorityEntity,
): AuthoritySourcePcScriptDamage {
  if (_self._p_nativeCombatRuntime) {
    npcPlanningCheck(
      _self._p_nativeCombatRuntime.world === world && player === _self.player,
      'actual Native player fatigue tuple required',
    )
    return sourceAttackFactoryApply(sourcePcCombatDamageRead, _self, [world, _self._p_nativeCombatRuntime.actor])
  }
  const f = readAuthorityServerPcCombatOwners(_self, world),
    coordinator = _self._p_sourcePcScriptDamage
  npcPlanningCheck(f.player === player && coordinator, 'actual standalone PC fatigue coordinator required')
  sourceAttackFactoryApply(sourcePcDamageBinding, coordinator, [f.resources, player])
  return coordinator
}

export function _m_readSourceProjectileBirthOwner(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityProjectileBirths | null {
  sourceAttackFactoryApply(sourceAttackFactoryRead, _self, [world, actor])
  const factory = _self._p_attackPlanningFactory,
    current = npcPlanningDescriptor(_self, 'projectileBirths')
  npcPlanningCheck(
    factory &&
      factory.attack === _self._p_sourceAttackFactory &&
      current &&
      npcPlanningHasOwn(current, 'value') &&
      current.value === factory.projectiles,
    'actual Source projectile factory owner required',
  )
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [world, actor])
  return factory.projectiles
}

export function _m_readSourceAttackInitialTerrain(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): ReturnType<typeof captureOriginalRouteTerrainCatalog> {
  const owners = sourceAttackFactoryApply(sourceAttackFactoryRead, _self, [world, actor]),
    factory = _self._p_attackPlanningFactory
  npcPlanningCheck(
    factory && factory.attack === _self._p_sourceAttackFactory && owners.world === world,
    'actual Source terrain factory required',
  )
  assertOriginalRouteTerrainCatalog(factory.terrain)
  return factory.terrain
}

export function _m_readSourceAttackFactoryOwners(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalSourceAttackFactoryOwners & { readonly ai: AuthorityAi } {
  // Private brand/captured-role admission precedes every supplied operand.
  const o = _self._p_sourceAttackFactory
  npcPlanningCheck(o && world === o.world, 'actual Source Attack factory is unavailable or belongs to another World')
  const metadata = sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [actor]) as
    | OriginalNpcEquipmentContent
    | undefined
  npcPlanningCheck(metadata, 'actor has no genuine initial Source Attack declaration')
  const data = (value: unknown, key: PropertyKey): any => {
    npcPlanningCheck(
      value && typeof value === 'object' && !npcPlanningIsProxy(value),
      'Source Attack factory requires actual DATA owners',
    )
    const d = npcPlanningDescriptor(value, key)
    npcPlanningCheck(d && npcPlanningHasOwn(d, 'value'), 'Source Attack factory accessor refused')
    return d.value
  }
  npcPlanningCheck(
    data(_self, 'stopped') === false &&
      !data(_self, 'worldFault') &&
      data(_self, 'ais') === _self._p_npcPlanningAiMap &&
      data(_self, 'sourceSpellWorld') === o.world &&
      data(_self, 'world') === _self._p_sourceAttackFactoryWorld &&
      data(data(_self, 'world'), 'entityManager') === o.manager &&
      data(_self, 'maps') === o.maps &&
      data(_self, 'map') === o.map &&
      data(_self, 'player') === o.player &&
      data(_self, 'scripts') === o.scripts &&
      data(_self, 'resources') === o.resources &&
      data(_self, 'liveReferences') === o.references &&
      data(_self, 'originalSpellCasting') === o.casting &&
      data(_self, 'eyeCandyPool') === o.pool &&
      data(_self, 'sourceGroundOrder') === o.ground &&
      data(_self, 'originalSpellAdmission') === o.admission &&
      data(_self, 'doors') === o.doors &&
      data(_self, 'spatialJournal') === o.spatial,
    'Source Attack factory roles ended or were replaced',
  )
  const id = data(actor, 'id'),
    path = data(actor, 'sourcePath'),
    record = data(metadata, 'actorSource'),
    registry = sourceOwnedRegistryProperty(o.manager, 'entities') ?? data(o.manager, 'entities')
  npcPlanningCheck(
    typeof id === 'string' &&
      path === data(record, 'sourcePath') &&
      data(actor, 'manager') === o.manager &&
      data(actor, 'map') === o.map &&
      checkpointOwnedRegistryGet(registry, id) === (actor as unknown as Entity),
    'declared Source Attack allocation is no longer current',
  )
  const count = sourceAttackFactoryApply(npcPlanningMapSize, _self._p_npcPlanningAiMap, []) as number,
    iterator = sourceAttackFactoryApply(npcPlanningMapEntries, _self._p_npcPlanningAiMap, []),
    mapId = data(o.map, 'id')
  npcPlanningCheck(count === _self._p_npcPlanningAiRows.length, 'Source Attack AI factory population changed')
  let ai: AuthorityAi | undefined
  for (let index = 0; index <= count; index++) {
    const next = sourceAttackFactoryApply(npcPlanningMapNext, iterator, []),
      row = _self._p_npcPlanningAiRows[index]
    if (next.done) {
      npcPlanningCheck(index === count, 'Source Attack AI Map ended early')
      break
    }
    npcPlanningCheck(
      index < count && row && next.value[0] === row[0] && next.value[1] === row[1],
      'Source Attack AI factory owner/order changed',
    )
    if (row[0] === mapId) {
      npcPlanningCheck(data(row[1], 'map') === o.map, 'Source Attack AI map changed')
      ai = row[1]
    }
  }
  npcPlanningCheck(
    ai &&
      _self._p_sourceAttackFactory === o &&
      sourceAttackFactoryApply(npcPlanningMapGet, _self._p_sourceAttackInitialMetadata, [actor]) === metadata,
    'Source Attack factory or declaration expired',
  )
  return npcPlanningFreeze({ ...o, ai })
}

export function _m_readSpeechFacingOwners(_self: AuthorityServer): AuthorityOriginalSpeechFacingOwners & { readonly ai: AuthorityAi } {
  const o = _self._p_speechFacingOwners
  npcPlanningCheck(
    o &&
      !_self.stopped &&
      !_self.worldFault &&
      _self.ais === _self._p_npcPlanningAiMap &&
      _self.sourceSpellWorld === o.world &&
      (_self.world.entityManager as unknown) === o.manager &&
      _self.maps === o.maps &&
      _self.map === o.map &&
      _self.player === o.player &&
      _self.scripts === o.scripts &&
      _self.resources === o.resources &&
      _self.liveReferences === o.references &&
      _self.originalSocial === o.social &&
      _self.originalSpellAdmission === o.admission &&
      _self.originalSpellCasting === o.casting &&
      _self.eyeCandyPool === o.pool &&
      _self.originalNearbyActors === o.nearby &&
      _self.sourceGroundOrder === o.ground &&
      _self.options.pcMotion?.profile === 'selected-source-pc16086-private-walk-v1' &&
      !_self.options.npcMotion &&
      !_self.options.npcRun &&
      !_self.scriptEyeCandy &&
      !_self.ownedItemSpellBackend,
    'actual finite Source speech owners are unavailable or replaced',
  )
  const count = npcPlanningMapSize.call(_self._p_npcPlanningAiMap) as number,
    iterator = npcPlanningMapEntries.call(_self._p_npcPlanningAiMap)
  npcPlanningCheck(count === _self._p_npcPlanningAiRows.length, 'actual speech AI population changed')
  let ai: AuthorityAi | undefined
  for (let index = 0; index <= count; index++) {
    const next = npcPlanningMapNext.call(iterator),
      row = _self._p_npcPlanningAiRows[index]
    if (next.done) {
      npcPlanningCheck(index === count, 'speech AI Map ended early')
      break
    }
    npcPlanningCheck(
      index < count && row && next.value[0] === row[0] && next.value[1] === row[1],
      'speech AI factory owner/order changed',
    )
    if (row[0] === o.map.id) {
      const mapBinding = npcPlanningDescriptor(row[1], 'map')
      npcPlanningCheck(
        mapBinding && npcPlanningHasOwn(mapBinding, 'value') && mapBinding.value === o.map,
        'speech AI map changed',
      )
      ai = row[1]
    }
  }
  npcPlanningCheck(ai, 'actual selected-map AI owner required')
  return Object.freeze({ ...o, ai })
}

export function _m__p_npcPickupCallback(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  itemId: string,
  actorId: string,
  stage: NpcPickupStage,
): NpcPickupEffectExecution | null {
  const effect = _self._p_npcPickupExecuting
  if (!effect) return null
  npcPlanningCheck(
    effect.draft === draft &&
      effect.record.itemId === itemId &&
      effect.record.actorId === actorId &&
      effect.record.stage === stage,
    'pickup native callback order or operands changed',
  )
  assertAuthorityRawPlanningData(effect.raw)
  readAuthorityOriginalNpcPickupEffectOperand(effect.queue, effect.equipment, effect.permit, draft)
  return effect
}

export function _m__p_observeNpcPickup<T>(_self: AuthorityServer, effect: NpcPickupEffectExecution, body: () => T): T {
  return reviewAuthorityOriginalNpcPickupEffectSupplier(
    effect.queue,
    effect.equipment,
    effect.permit,
    effect.draft,
    () => {
      assertAuthorityRawPlanningData(effect.raw)
      let value: T | undefined,
        fault: unknown,
        failed = false
      try {
        value = body()
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        assertAuthorityRawPlanningData(effect.raw)
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'Native pickup provider and Server DATA close failed')
        throw error
      }
      if (failed) throw fault
      return value as T
    },
  )
}

export function _m_performNpcPickupEffect(_self: AuthorityServer, 
  equipment: AuthorityOriginalNpcEquipment,
  queue: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  const raw = createAuthorityRawPlanningData()
  let ownedExecution: NpcPickupEffectExecution | null = null
  try {
    npcPlanningCheck(
      !_self._p_npcPickupExecuting && !_self._p_npcPickupEffects.has(draft) && _self._p_npcEquipment === equipment,
      'actual single Source pickup Equipment invocation required',
    )
    const operand = readAuthorityOriginalNpcPickupEffectOperand(queue, equipment, permit, draft),
      root = Reflect.apply(npcMovementScriptRootRead, _self, []) as AuthorityOriginalNpcScriptMovementRoot,
      row = _self._p_npcMovementRuntime.find(row => row.queue === queue),
      service = _self._p_npcPickupTransfer
    npcPlanningCheck(
      row &&
        row.actor === operand.actor &&
        row.options.world === root.world &&
        root === _self._p_npcMovementScriptRoot &&
        service &&
        service.owner === _self.nativeItemTransfers &&
        service.options.ownership === root.ownership &&
        service.options.lifecycle === _self.items &&
        _self.itemTransactions?.factory === root.manager &&
        operand.registry === root.manager.entities,
      'actual native pickup Server factory tuple required',
    )
    for (const key of [
      'nativeItemTransfers',
      'ownership',
      'items',
      'itemTransactions',
      'originalSocial',
      'itemDecay',
      'liveReferences',
      'sourceSpellWorld',
      'world',
      'map',
      'player',
      'scripts',
      'resources',
      'stopped',
      'worldFault',
    ] as const)
      planningOwn(raw, _self, key)
    npcPlanningCheck(
      planningOwn(raw, _self.world, 'entityManager') === root.manager &&
        planningOwn(raw, service.owner, 'options') === service.options &&
        planningOwn(raw, service.owner, 'ownership') === root.ownership,
      'pickup actual service DATA changed',
    )
    for (const [key, value] of service.callbacks)
      npcPlanningCheck(
        planningOwn(raw, service.options, key) === value,
        'pickup original callback was replaced: ' + key,
      )
    for (const [key, value] of npcPickupTransferImplementation)
      npcPlanningCheck(
        planningField(raw, service.owner, key) === value,
        'pickup native transfer implementation changed: ' + key,
      )
    const methods: readonly (readonly [object, string, unknown])[] = [
      [root.ownership, 'itemView', npcPickupItemView],
      [root.ownership, 'itemSpatialPlan', npcPickupPlan],
      [root.ownership, 'isNativeItem', npcPickupIsNative],
      [root.ownership, 'inventoryOwnerRecord', npcPickupInventoryOwner],
      [root.ownership, 'stageItemPickup', npcPickupStagePickup],
      [root.ownership, 'stageItemInsertion', npcPickupStageInsertion],
      [root.references, 'handleFor', npcPickupHandle],
      [_self.originalSocial!, 'stageNpcCheckWield', npcPickupWield],
      [_self.itemDecay!, 'cancel', npcPickupDecayCancel],
      [root.manager, 'assertStagedRegistration', npcPickupRegistration],
    ]
    for (const [owner, key, value] of methods)
      npcPlanningCheck(
        planningField(raw, owner, key) === value,
        'pickup genuine service implementation changed: ' + key,
      )
    const record: NpcPickupEffectRecord = {
        queue: new WeakRef(queue),
        equipment: new WeakRef(equipment),
        actor: new WeakRef(operand.actor),
        item: new WeakRef(operand.item),
        actorId: operand.actorId,
        itemId: operand.itemId,
        registry: new WeakRef(operand.registry),
        stage: 'entered',
        nativeReturn: null,
        location: null,
        code: null,
        planNonce: null,
      },
      effect: NpcPickupEffectExecution = { record, queue, equipment, permit, draft, raw },
      observe = <T>(body: () => T) => _self._p_observeNpcPickup(effect, body)
    _self._p_npcPickupExecuting = effect
    ownedExecution = effect
    _self._p_npcPickupEffects.set(draft, record)
    const initial = observe(() => npcPickupPlan.call(root.ownership, draft))
    npcPlanningCheck(
      initial.operations.length === 0 && initial.unavailable.length === 0,
      'pickup cannot absorb unrelated prior inventory operations',
    )
    // Native681A0 before parent resolution or accounting.
    if (observe(() => readAuthorityOriginalNpcPickupCounter(root.world, queue, row.options, draft)) === 0) {
      record.stage = 'counter-zero'
      record.nativeReturn = 0
      record.planNonce = initial.nonce
      return 0
    }
    const item = observe(() => npcPickupItemView.call(root.ownership, operand.itemId, draft))
    npcPlanningCheck(
      item && item.entity === operand.item && item.parent === null,
      'original pickup held-parent continuation is not implemented',
    )
    observe(() => accountAuthorityOriginalNpcRun(root.world, queue, row.options, draft, 'debit', 1))
    const actorHandle = observe(() => npcPickupHandle.call(root.references, operand.actor)),
      playerHandle = observe(() => npcPickupHandle.call(root.references, root.player))
    npcPlanningCheck(
      actorHandle && playerHandle && (actorHandle.low !== playerHandle.low || actorHandle.high !== playerHandle.high),
      'original controlled pickup presentation is not implemented',
    )
    npcPlanningCheck(
      observe(() => readAuthorityOriginalNpcRunCombatMode(root.world, queue, row.options, draft)) === 0,
      'original pickup requires current mode0',
    )
    const result = observe(() =>
      npcPickupTransfer.call(
        service.owner,
        operand.itemId,
        operand.actorId,
        draft,
        Object.freeze({
          scriptId: 'engine:original-npc-pickup',
          attacheeId: operand.itemId,
          triggererId: operand.actorId,
          playerId: null,
        }),
      ),
    )
    if (result.ok) {
      npcPlanningCheck(
        result.source === 'ground' &&
          record.stage === 'done' &&
          record.code === 0 &&
          record.location === result.inventoryLocation,
        'pickup success lacks its genuine native insertion/notification tail',
      )
      record.nativeReturn = 1
    } else {
      npcPlanningCheck(
        result.reason === 'cannot-insert' &&
          record.stage === 'refused' &&
          (record.code === 1 || record.code === 2 || record.code === 15) &&
          result.code === record.code,
        'pickup refusal lacks its actual native checker decision',
      )
      record.nativeReturn = 0
    }
    const finalPlan = observe(() => npcPickupPlan.call(root.ownership, draft))
    record.planNonce = finalPlan.nonce
    _self._p_assertNpcPickupPlan(record, finalPlan)
    return record.nativeReturn
  } finally {
    if (ownedExecution && _self._p_npcPickupExecuting === ownedExecution) _self._p_npcPickupExecuting = null
    disposeAuthorityRawPlanningData(raw)
  }
}

export function _m__p_assertNpcPickupPlan(_self: AuthorityServer, record: NpcPickupEffectRecord, plan: AuthorityItemSpatialPlan): void {
  npcPlanningCheck(!plan.unavailable.length, 'pickup reached an unsupported inventory spatial operation')
  if (record.nativeReturn === 0) {
    npcPlanningCheck(plan.operations.length === 0, 'native pickup refusal changed inventory')
    return
  }
  const [pickup, insert] = plan.operations,
    item = record.item.deref(),
    actor = record.actor.deref()
  npcPlanningCheck(
    record.nativeReturn === 1 &&
      item &&
      actor &&
      plan.operations.length === 2 &&
      pickup?.kind === 'pickup' &&
      insert?.kind === 'held-insert' &&
      pickup.actor === item &&
      insert.actor === item &&
      pickup.from &&
      insert.from &&
      pickup.from.parent === null &&
      pickup.to.parent === record.actorId &&
      insert.from.parent === record.actorId &&
      insert.to.parent === record.actorId,
    'pickup must own exactly its ground and native list-link operations',
  )
  for (const state of [pickup.from, pickup.to, insert.from, insert.to])
    npcPlanningCheck(
      state.map === actor.map &&
        state.location[0] === pickup.from.location[0] &&
        state.location[1] === pickup.from.location[1] &&
        state.offset[0] === pickup.from.offset[0] &&
        state.offset[1] === pickup.from.offset[1],
      'pickup unexpectedly changed original item pose',
    )
}

export function _m__p_prepareNpcPickupEffectRows(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  work: PreparedNpcMovementWorld | undefined,
  value: AuthorityItemFinalCandidate | null | undefined,
  plan: AuthorityItemSpatialPlan,
): readonly import('../AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue[] | undefined {
  const record = _self._p_npcPickupEffects.get(draft),
    rows = work?.rows.filter(row => row.pickupEffectOnly)
  if (!record && !rows?.length) return undefined
  npcPlanningCheck(
    record && rows?.length === 1 && work?.rows.length === 1 && !_self._p_npcPickupExecuting,
    'pickup finalized world lost its single genuine callback receipt',
  )
  const row = rows[0]!,
    runtime = _self._p_npcMovementRuntime.find(value => value.queue === record.queue.deref()),
    equipment = _self._p_npcEquipment
  npcPlanningCheck(
    runtime && row.queue && !row.route && !row.motion && equipment === record.equipment.deref(),
    'pickup finalized world includes unrelated movement',
  )
  const effect = readAuthorityOriginalNpcRunPickupEffect(runtime.queue, row.queue, draft)
  npcPlanningCheck(
    effect.actor === record.actor.deref() &&
      effect.item === record.item.deref() &&
      effect.actorId === record.actorId &&
      effect.itemId === record.itemId &&
      effect.registry === record.registry.deref() &&
      effect.nativeReturn === record.nativeReturn &&
      effect.notified === (record.nativeReturn === 1) &&
      effect.location === record.location &&
      record.planNonce === plan.nonce,
    'pickup finalized world associations differ',
  )
  _self._p_assertNpcPickupPlan(record, plan)
  if (record.nativeReturn === 0) {
    npcPlanningCheck(!value, 'native pickup refusal unexpectedly created an item candidate')
    return undefined
  }
  npcPlanningCheck(
    value && _self.itemTransactions && _self.itemTransactions.factory === _self.world.entityManager,
    'pickup requires its actual lifecycle ItemTransactions',
  )
  const candidate = readAuthorityItemFinalCandidate(value, _self.itemTransactions)
  npcPlanningCheck(
    candidate.draft === draft &&
      candidate.entityRegistry === effect.registry &&
      candidate.entityRegistry === (_self.world.entityManager.entities as unknown) &&
      candidate.registration.entities.length === 0 &&
      candidate.contributorCount === 0 &&
      candidate.metadataCount === 0,
    'pickup must retain its genuine allocation-free lifecycle-only registration',
  )
  npcPickupRegistration.call(_self.world.entityManager, candidate.registration)
  readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions, {
    draft,
    engine: _self.scripts.engine,
    ownership: _self.ownership,
  })
  return Object.freeze([row.queue])
}

export function _m__p_prepareNpcPickupRequestRows(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  work: PreparedNpcMovementWorld | undefined,
  value: AuthorityItemFinalCandidate | null | undefined,
  plan: AuthorityItemSpatialPlan,
): PreparedNpcMovementWorld | undefined {
  if (!value || !work?.rows.some(row => row.pickupRequestOnly)) return undefined
  npcPlanningCheck(
    work.rows.length === 1 &&
      _self._p_npcAgenda &&
      isAuthorityOriginalNpcAgendaDraft(_self._p_npcAgenda, draft) &&
      _self._p_npcEquipment &&
      isAuthorityOriginalNpcEquipmentDraft(_self._p_npcEquipment, draft) &&
      _self.itemTransactions &&
      _self.itemTransactions.factory === _self.world.entityManager,
    'pickup mixed frame requires its actual Agenda and Equipment producers',
  )
  const row = work.rows[0]!,
    runtime = _self._p_npcMovementRuntime.find(value => value.actor === row.actor),
    asset = _self._p_npcMovementAssetFor(row.actor)
  npcPlanningCheck(
    _self.options.npcMotion?.profile === 'source-critter-motion-v1' &&
      runtime &&
      asset &&
      row.queue &&
      row.pickupRequestOnly &&
      row.queueOwner === runtime.queue &&
      row.routeOwner === runtime.route &&
      row.motionOwner === asset.motion,
    'pickup mixed frame lost its actual Source factories',
  )
  const candidate = readAuthorityItemFinalCandidate(value, _self.itemTransactions)
  npcPlanningCheck(
    candidate.draft === draft &&
      candidate.entityRegistry === (_self.world.entityManager.entities as unknown) &&
      candidate.registration.entities.length === 0 &&
      candidate.contributorCount === 0 &&
      candidate.metadataCount === 0,
    'pickup maintenance requires its genuine allocation-free lifecycle-only registration',
  )
  npcPickupRegistration.call(_self.world.entityManager, candidate.registration)
  readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions, {
    draft,
    engine: _self.scripts.engine,
    ownership: _self.ownership,
  })
  assertAuthorityOriginalNpcEquipmentMaintenancePlan(_self._p_npcEquipment, row.actor, draft, plan)
  return work
}

export function _m_capturePcPlanningServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityServerPcPlanningServices {
  const f = _self._p_pcLocationPlanningFactory
  npcPlanningCheck(
    f && f.attack.world === world && f.attack.player === parent,
    'actual live Server PC planning pair required',
  )
  const w = readAuthorityOriginalSourcePcPlanningOwners(world, parent),
    raw = createAuthorityRawPlanningData()
  let proof: ScriptNativePlanningState | undefined,
    engine: ScriptEngine | undefined,
    off: PcPlanningServices['off'] = []
  try {
    npcPlanningCheck(
      f &&
        f.attack.world === world &&
        npcPlanningDeref.call(w.server) === _self &&
        npcPlanningPrototype(_self) === AuthorityServer.prototype,
      'actual captured PC physical Server required',
    )
    const roles = [
      ['sourceSpellWorld', world],
      ['maps', w.maps],
      ['map', w.map],
      ['player', parent],
      ['scripts', w.scripts],
      ['resources', w.resources],
      ['liveReferences', w.references],
      ['sourceGroundOrder', f.attack.ground],
      ['groundSources', f.sources],
      ['ownership', w.ownership],
      ['originalSocial', w.social],
      ['originalSpellAdmission', w.editor],
      ['doors', f.attack.doors],
      ['options', f.options],
      ['contentIdentity', f.contentIdentity],
    ] as const
    for (const [key, value] of roles)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC Server planning role changed: ' + key)
    for (const key of ['mapEpoch', 'scriptEpoch', 'mapId', 'stopped', 'worldFault', 'world', 'ais'] as const)
      planningOwn(raw, _self, key)
    npcPlanningCheck(
      planningOwn(raw, _self, 'originalPortals') === f.portalActions,
      'actual PC Portal service changed',
    )
    engine = planningOwn(raw, w.scripts, 'engine') as ScriptEngine
    sourceAttackFactoryApply(healingAssertDraft, engine, [draft])
    const script = sourceAttackFactoryApply(pcServicesEngineCapture, engine, [draft]) as ReturnType<
      ScriptEngine['captureNativePlanningState']
    >
    proof = script.proof
    off = script.values.off
    npcPlanningCheck(
      !_self.stopped &&
        !_self.worldFault &&
        planningOwn(raw, _self.world, 'entityManager') === w.manager &&
        _self.ais === _self._p_npcPlanningAiMap &&
        _self._p_npcPlanningSourceOffset,
      'PC planning Server lifetime changed',
    )
    npcPlanningCheck(
      planningField(raw, _self, 'sourceScreenOffset') === npcPlanningScreenOffset,
      'actual PC Source offset implementation required',
    )
    const maps = planningMap(raw, _self.maps),
      ais = planningMap(raw, _self.ais),
      rows: AuthorityServerPcPlanningOwners['ais'][number][] = []
    npcPlanningCheck(ais.length === _self._p_npcPlanningAiRows.length, 'PC planning AI roster changed')
    for (let i = 0; i < ais.length; i++) {
      const [id, ai] = ais[i]!,
        initial = _self._p_npcPlanningAiRows[i]!
      npcPlanningCheck(
        id === initial[0] && ai === initial[1] && ai && npcPlanningPrototype(ai) === AuthorityAi.prototype,
        'PC planning AI owner/order differs',
      )
      const map = planningOwn(raw, ai, 'map')
      npcPlanningCheck(
        maps.some(row => row[0] === id && row[1] === map),
        'PC planning AI belongs to another map',
      )
      npcPlanningCheck(
        planningField(raw, ai, 'originalScreenOffset') === npcPlanningAiOffset &&
          planningField(raw, ai, 'originalCurrentAid') === npcPlanningAiAid,
        'PC planning AI offset implementation replaced',
      )
    }
    for (const [id, map] of maps) {
      npcPlanningCheck(
        typeof id === 'string' &&
          map &&
          npcPlanningPrototype(map) === GameMap.prototype &&
          planningOwn(raw, map, 'id') === id,
        'canonical PC planning map required',
      )
      for (const [name, method] of npcPlanningMapMethods) {
        npcPlanningCheck(npcPlanningDescriptor(map, name) === undefined, 'PC map method shadow refused')
        planningOwn(raw, map, name)
        npcPlanningCheck(planningField(raw, map, name) === method, 'PC map implementation replaced')
      }
      const ai = ais.find(row => row[0] === id)?.[1] as AuthorityAi | undefined
      rows.push(npcPlanningFreeze({ mapId: id, owner: ai ? new WeakRef(ai) : null }))
    }
    assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground, _self._p_npcPlanningSourceOffset)
    assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground, _self._p_actorAnimationSourceAid)
    npcPlanningCheck(w.restrictionMode === 0, 'PC planning legacy network restrictions require their own owner')
    npcPlanningCheck(
      w.editor instanceof AuthorityEditorSpellAdmissionWorld,
      'actual PC Editor planning owner required',
    )
    const value: AuthorityServerPcPlanningOwners = npcPlanningFreeze({
        portalActions: f.portalActions ? new WeakRef(f.portalActions) : null,
        soundPresentation: f.soundPresentation,
        queryExclusionMask: f.queryExclusionMask,
        ground: f.attack.ground,
        doors: f.attack.doors,
        sources: f.sources,
        terrain: f.terrain,
        pcMotion: new WeakRef(w.pcMotion),
        currentAid: new WeakRef(w.currentAid),
        editor: new WeakRef(w.editor),
        ais: npcPlanningFreeze(rows),
        restrictionMode: w.restrictionMode,
      }),
      cap: AuthorityServerPcPlanningServices = npcPlanningFreeze({
        profile: 'authority-server-pc-planning-services-v1',
        version: 1,
      })
    npcPlanningWeakSet.call(_self._p_pcPlanningServices, cap, {
      world: new WeakRef(world),
      player: new WeakRef(parent),
      draft: new WeakRef(draft),
      engine: new WeakRef(engine),
      proof,
      factory: new WeakRef(f),
      raw,
      value,
      sceneryRequired: false,
      crossings: [],
      off,
      centers: [],
    })
    npcPlanningSetAdd.call(_self._p_pcPlanningOpen, cap)
    try {
      pcPlanningServicesAssert.call(_self, cap, world, parent, draft)
    } catch (error) {
      npcPlanningWeakDelete.call(_self._p_pcPlanningServices, cap)
      npcPlanningSetDelete.call(_self._p_pcPlanningOpen, cap)
      throw error
    }
    return cap
  } catch (error) {
    if (proof && engine) sourceAttackFactoryApply(pcServicesEngineRelease, engine, [proof])
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}

export function _m_pcItemSkillServices(_self: AuthorityServer, world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
  const factory = _self._p_pcItemSkillFactory,
    f = _self._p_attackPlanningFactory
  npcPlanningCheck(
    factory &&
      factory.world === world &&
      factory.player === parent &&
      f &&
      f.attack === _self._p_sourceAttackFactory &&
      f.attack.world === world &&
      f.attack.player === parent,
    'actual installed Server PC item-skill tuple required',
  )
  const expected = readAuthorityOriginalSourcePcPlanningOwners(world, parent),
    raw = createAuthorityRawPlanningData()
  const review = () => {
    npcPlanningCheck(
      _self._p_pcItemSkillFactory === factory &&
        _self._p_attackPlanningFactory === f &&
        npcPlanningDeref.call(expected.server) === _self,
      'PC item-skill Server lifetime changed',
    )
    for (const [key, value] of [
      ['sourceSpellWorld', world],
      ['player', parent],
      ['scripts', expected.scripts],
      ['resources', expected.resources],
      ['liveReferences', expected.references],
      ['ownership', expected.ownership],
      ['originalSpellAdmission', expected.editor],
      ['sourceGroundOrder', f.attack.ground],
      ['sourceObjectLocks', factory.locks],
      ['originalLockContent', factory.content],
      ['calendar', factory.calendar],
      ['staticReferenceQueries', factory.queries],
    ] as const)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC item-skill installed owner changed: ' + key)
    assertAuthorityRawPlanningData(raw)
  }
  let retained = false,
    released = false
  const release = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, expected.scripts.engine, [draft])
    // The callback lease closes before commit. Keep the consumed installed
    // owner identities alive through that transaction's apply/undo boundary.
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: review,
      apply: review,
      preflightRollback: review,
      rollback: release,
      publish: release,
      discard: release,
    })
    retained = true
    let closed = false
    return npcPlanningFreeze({
      ground: f.attack.ground,
      terrain: f.terrain,
      locks: factory.locks,
      content: factory.content,
      calendar: factory.calendar,
      queries: factory.queries,
      review: () => {
        npcPlanningCheck(!closed && !released, 'PC item-skill services expired')
        review()
      },
      dispose: () => {
        closed = true
      },
    })
  } finally {
    if (!retained) release()
  }
}

export function _m_pcCombatOwners(_self: AuthorityServer, world: AuthorityOriginalSpellWorld) {
  const f = _self._p_pcCombatFactory
  npcPlanningCheck(
    f && f.world === world && !_self.stopped && !_self.worldFault,
    'actual installed Server PC combat factory required',
  )
  const map = activeAuthorityMap(f.map)
  npcPlanningCheck(map === f.map || _self._p_supportsNativeTempleMap(map), 'PC combat installed map changed')
  const raw = createAuthorityRawPlanningData()
  try {
    for (const [key, value] of [
      ['sourceSpellWorld', world],
      ['world', f.hostWorld],
      ['map', map],
      ['maps', f.maps],
      ['player', f.player],
      ['scripts', f.scripts],
      ['resources', f.resources],
      ['liveReferences', f.references],
      ['ownership', f.ownership],
      ['sourceGroundOrder', f.ground],
      ['spatialJournal', f.spatial],
    ] as const)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC combat installed owner changed: ' + key)
    npcPlanningCheck(planningField(raw, f.hostWorld, 'entityManager') === f.manager, 'PC combat Manager changed')
    assertAuthorityRawPlanningData(raw)
    return f
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}

export function _m_pcCombatModeServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'command' | 'fidget' | 'knockdown' = 'command',
) {
  const f = readAuthorityServerPcCombatOwners(_self, world)
  npcPlanningCheck(f.player === parent, 'actual installed Server PC combat actor required')
  const routes = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  if (kind === 'command') routes.assertAuthorityOriginalPcCombatCommandServices(world, parent, draft)
  else if (kind === 'fidget') routes.assertAuthorityOriginalPcFidgetServices(world, parent, draft)
  else {
    npcPlanningCheck(kind === 'knockdown', 'actual PC physical service kind required')
    routes.assertAuthorityOriginalPcKnockdownServices(world, parent, draft)
  }
  const raw = createAuthorityRawPlanningData(),
    review = () => {
      npcPlanningCheck(
        _self._p_pcCombatFactory === f && !_self.stopped && !_self.worldFault,
        'PC combat Server lifetime changed',
      )
      for (const [key, value] of [
        ['sourceSpellWorld', world],
        ['world', f.hostWorld],
        ['map', f.map],
        ['player', parent],
        ['scripts', f.scripts],
        ['resources', f.resources],
        ['liveReferences', f.references],
        ['ownership', f.ownership],
        ['sourceGroundOrder', f.ground],
        ['spatialJournal', f.spatial],
      ] as const)
        npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC combat installed owner changed: ' + key)
      npcPlanningCheck(planningField(raw, f.hostWorld, 'entityManager') === f.manager, 'PC combat Manager changed')
      assertAuthorityRawPlanningData(raw)
    }
  let retained = false,
    released = false
  const release = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, f.scripts.engine, [draft])
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: review,
      apply: review,
      preflightRollback: review,
      rollback: release,
      publish: release,
      discard: release,
    })
    retained = true
    return npcPlanningFreeze({ ground: f.ground, spatial: f.spatial, review })
  } finally {
    if (!retained) release()
  }
}

export function _m__p_pcAttackGroundServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  intention: boolean,
) {
  const f = readAuthorityServerPcCombatOwners(_self, world)
  npcPlanningCheck(f.player === parent, 'actual installed Server PC attack request tuple required')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  if (intention) api.assertAuthorityOriginalPcCombatIntentionServices(world, parent, draft)
  else api.assertAuthorityOriginalPcAttackRequestServices(world, parent, draft)
  const raw = createAuthorityRawPlanningData()
  const review = () => {
    npcPlanningCheck(
      readAuthorityServerPcCombatOwners(_self, world) === f && !_self.stopped && !_self.worldFault,
      'PC attack request Server lifetime changed',
    )
    for (const [key, value] of [
      ['sourceSpellWorld', world],
      ['player', parent],
      ['scripts', f.scripts],
      ['resources', f.resources],
      ['liveReferences', f.references],
      ['ownership', f.ownership],
      ['sourceGroundOrder', f.ground],
    ] as const)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC attack request installed owner changed: ' + key)
    assertAuthorityRawPlanningData(raw)
  }
  let retained = false,
    released = false
  const release = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, f.scripts.engine, [draft])
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: review,
      apply: review,
      preflightRollback: review,
      rollback: release,
      publish: release,
      discard: release,
    })
    retained = true
    return npcPlanningFreeze({ ground: f.ground, review })
  } finally {
    if (!retained) release()
  }
}

export function _m__p_pcStrikePhysicalServices(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  cleanup: boolean,
) {
  const f = readAuthorityServerPcCombatOwners(_self, world)
  npcPlanningCheck(f.player === parent && f.terrain && f.terrains, 'actual installed Server PC strike tuple required')
  const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  if (cleanup) api.assertAuthorityOriginalPcStrikeCleanupServices(world, parent, draft)
  else api.assertAuthorityOriginalPcStrikeServices(world, parent, draft)
  const raw = createAuthorityRawPlanningData(),
    queries = _self.staticReferenceQueries,
    terrain = f.terrain
  const review = () => {
    npcPlanningCheck(
      readAuthorityServerPcCombatOwners(_self, world) === f && !_self.stopped && !_self.worldFault,
      'PC strike Server lifetime changed',
    )
    for (const [key, value] of [
      ['sourceSpellWorld', world],
      ['player', parent],
      ['scripts', f.scripts],
      ['resources', f.resources],
      ['liveReferences', f.references],
      ['ownership', f.ownership],
      ['sourceGroundOrder', f.ground],
      ['staticReferenceQueries', queries],
      ['itemBirthTerrains', f.terrains],
    ] as const)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'PC strike installed owner changed: ' + key)
    npcPlanningCheck(captureOriginalRouteTerrainCatalog(f.terrains!) === terrain, 'PC strike terrain catalog changed')
    assertAuthorityRawPlanningData(raw)
  }
  let retained = false,
    released = false
  const release = () => {
    if (!released) {
      released = true
      disposeAuthorityRawPlanningData(raw)
    }
  }
  try {
    review()
    Reflect.apply(healingAssertDraft, f.scripts.engine, [draft])
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: review,
      apply: review,
      preflightRollback: review,
      rollback: release,
      publish: release,
      discard: release,
    })
    retained = true
    return npcPlanningFreeze({
      ground: f.ground,
      spatial: f.spatial,
      terrain,
      queries,
      soundPresentation: f.soundPresentation,
      review,
    })
  } finally {
    if (!retained) release()
  }
}

export function _m_assertPcPlanningServices(_self: AuthorityServer, 
  cap: AuthorityServerPcPlanningServices,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  const row =
    cap && typeof cap === 'object' && !types.isProxy(cap)
      ? (npcPlanningWeakGet.call(_self._p_pcPlanningServices, cap) as PcPlanningServices | undefined)
      : undefined
  npcPlanningCheck(
    row &&
      npcPlanningDeref.call(row.world) === world &&
      npcPlanningDeref.call(row.player) === parent &&
      npcPlanningDeref.call(row.draft) === draft &&
      npcPlanningDeref.call(row.factory) === _self._p_pcLocationPlanningFactory,
    'foreign, disposed or retired PC Server planning capsule',
  )
  assertAuthorityRawPlanningData(row.raw)
  const engine = npcPlanningDeref.call(row.engine) as ScriptEngine | undefined
  npcPlanningCheck(engine, 'PC planning Engine lifetime expired')
  // The defining Engine proof authenticates its exact prepared execution
  // during commit too; a revoked public draft or a phase DTO is insufficient.
  sourceAttackFactoryApply(
    row.crossings.length || row.centers.length ? pcServicesEngineTransactionAssert : pcServicesEngineAssert,
    engine,
    [row.proof, draft],
  )
  const w = readAuthorityOriginalSourcePcPlanningOwners(world, parent)
  npcPlanningCheck(_self._p_pcLocationPlanningFactory, 'installed PC planning factory retired')
  npcPlanningCheck(
    _self._p_pcLocationPlanningFactory.queryExclusionMask === 3 &&
      row.value.queryExclusionMask === _self._p_pcLocationPlanningFactory.queryExclusionMask,
    'PC normal-game query policy changed',
  )
  npcPlanningCheck(
    npcPlanningDeref.call(w.server) === _self &&
      _self.sourceSpellWorld === world &&
      _self.player === parent &&
      npcPlanningDeref.call(row.value.pcMotion) === w.pcMotion &&
      npcPlanningDeref.call(row.value.currentAid) === w.currentAid &&
      npcPlanningDeref.call(row.value.editor) === w.editor &&
      row.value.restrictionMode === w.restrictionMode,
    'PC planning World roles changed',
  )
  npcPlanningCheck(_self._p_npcPlanningSourceOffset, 'PC Source offset provider retired')
  assertAuthoritySourceGroundPlanningOffsetProvider(row.value.ground, _self._p_npcPlanningSourceOffset)
  assertAuthoritySourceGroundPlanningCurrentAidProvider(row.value.ground, _self._p_actorAnimationSourceAid)
  if (row.sceneryRequired)
    w.peerNative
      ? _self._p_assertAttackPlanningSceneryPolicy(_self._p_attackPlanningFactory!, w.peerNative)
      : _self._p_assertPcLocationSceneryPolicy(_self._p_pcLocationPlanningFactory!)
  for (const crossing of row.crossings) _self._p_assertPcCrossing(_self._p_pcLocationPlanningFactory, crossing)
  if (row.centers.length)
    npcPlanningCheck(
      row.value.terrain === _self._p_pcLocationPlanningFactory.terrain &&
        _self.itemBirthTerrains === _self._p_pcLocationPlanningFactory.terrains,
      'PC center terrain supplier changed',
    )
  assertAuthorityRawPlanningData(row.raw)
}

export function _m_disposePcPlanningServices(_self: AuthorityServer, cap: AuthorityServerPcPlanningServices): void {
  const row =
    cap && typeof cap === 'object'
      ? (npcPlanningWeakGet.call(_self._p_pcPlanningServices, cap) as PcPlanningServices | undefined)
      : undefined
  if (!row) return
  for (const crossing of row.crossings) crossing.tile.dispose()
  const engine = npcPlanningDeref.call(row.engine) as ScriptEngine | undefined
  if (engine) sourceAttackFactoryApply(pcServicesEngineRelease, engine, [row.proof])
  disposeAuthorityRawPlanningData(row.raw)
  npcPlanningWeakDelete.call(_self._p_pcPlanningServices, cap)
  npcPlanningSetDelete.call(_self._p_pcPlanningOpen, cap)
}

export function _m_capturePcCrossing(_self: AuthorityServer, 
  cap: AuthorityServerPcPlanningServices,
  world: AuthorityOriginalSpellWorld,
  motion: AuthorityOriginalPcMotion,
  token: import('../AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
): void {
  const routes = require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion'),
    claim = routes.readAuthorityOriginalPcActionCrossingClaim(motion, world, token, draft, phase),
    b = claim.bindings
  pcPlanningServicesAssert.call(_self, cap, world, b.player, draft)
  const row = npcPlanningWeakGet.call(_self._p_pcPlanningServices, cap) as PcPlanningServices,
    f = _self._p_pcLocationPlanningFactory!
  npcPlanningCheck(
    npcPlanningDeref.call(row.value.pcMotion) === motion &&
      b.map === _self.map &&
      b.scripts === _self.scripts &&
      b.manager === (_self.world.entityManager as unknown),
    'actual PC crossing Server tuple required',
  )
  if (phase === 'refresh') {
    const prior = row.crossings[row.crossings.length - 1]
    npcPlanningCheck(prior && prior.claim === claim, 'actual captured PC crossing required')
    prior.tile.invoke(motion, world, token)
    pcPlanningServicesAssert.call(_self, cap, world, b.player, draft)
    return
  }
  npcPlanningCheck(
    phase === 'check' &&
      f.jumpPoints &&
      f.tileScripts &&
      _self.tileScripts === f.tileScripts &&
      _self.itemBirthTerrains === f.terrains,
    'PC crossing requires its real jump/tile/terrain content',
  )
  const override = planningOwn(row.raw, b.player, 'terrainWading')
  npcPlanningCheck(override === undefined || typeof override === 'boolean', 'canonical PC Wading override required')
  npcPlanningCheck(
    override === undefined || override === ((claim.actorFlags & 0x20000) !== 0),
    'PC Wading projection requires its canonical writer',
  )
  const location = npcPlanningFreeze([claim.location.high, claim.location.low]) as Position,
    terrain = (claim.actorFlags & 0x4000000) !== 0 ? null : f.terrains.terrainAt(b.map.id!, location),
    tile = sourceAttackFactoryApply(pcTileUseCapture, f.tileScripts, [
      motion,
      world,
      token,
      draft,
    ]) as import('../AuthorityTileScripts').AuthorityPcNativeTileUse,
    crossing = npcPlanningFreeze({
      actor: b.player,
      mapId: b.map.id!,
      location,
      flags: claim.actorFlags,
      terrainIdentity: terrain?.identity ?? null,
      claim,
      tile,
    })
  try {
    _self._p_assertPcCrossing(f, crossing)
    npcPlanningCheck(row.crossings.length < 64, 'bounded PC crossing tape required')
    row.crossings.push(crossing)
    pcPlanningServicesAssert.call(_self, cap, world, b.player, draft)
  } catch (error) {
    if (!row.crossings.includes(crossing)) tile.dispose()
    throw error
  }
}

export function _m__p_assertPcCrossing(_self: AuthorityServer, f: PcLocationPlanningFactory, crossing: PcPlanningServices['crossings'][number]): void {
  npcPlanningCheck(
    _self._p_pcLocationPlanningFactory === f &&
      _self.tileScripts === f.tileScripts &&
      f.tileScripts &&
      _self.itemBirthTerrains === f.terrains &&
      f.jumpPoints,
    'actual PC position suppliers retired',
  )
  if ((crossing.flags & 0x4000000) === 0) {
    const terrain = f.terrains.terrainAt(crossing.mapId, crossing.location)
    npcPlanningCheck(
      terrain.identity === crossing.terrainIdentity && terrain.wading === ((crossing.flags & 0x20000) !== 0),
      'PC crossing Wading change requires its canonical transition writer',
    )
  }
  const jump = f.jumpPoints.lookup(crossing.mapId, crossing.location)
  npcPlanningCheck(jump.covered, 'PC crossing lacks original jump-map coverage')
  npcPlanningCheck(jump.point === null, 'PC jump tile requires its native pending-request owner')
  crossing.tile.assert()
}

export function _m_performPcCenter(_self: AuthorityServer, 
  cap: AuthorityServerPcPlanningServices,
  world: AuthorityOriginalSpellWorld,
  motion: AuthorityOriginalPcMotion,
  token: import('../AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
  operation: import('../AuthorityOriginalPcMotion').AuthorityOriginalPcCenterOperation,
): readonly Readonly<{ low: number; high: number }>[] | 0 | 8 | undefined {
  const routes = require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion'),
    claim = routes.readAuthorityOriginalPcActionCenterClaim(motion, world, token, draft, operation),
    b = claim.bindings
  pcPlanningServicesAssert.call(_self, cap, world, b.player, draft)
  const row = npcPlanningWeakGet.call(_self._p_pcPlanningServices, cap) as PcPlanningServices,
    f = _self._p_pcLocationPlanningFactory!
  npcPlanningCheck(
    npcPlanningDeref.call(row.value.pcMotion) === motion &&
      b.map === _self.map &&
      b.manager === (_self.world.entityManager as unknown) &&
      b.scripts === _self.scripts,
    'actual PC center Server tuple required',
  )
  const location = npcPlanningFreeze([claim.location.high, claim.location.low]) as Position,
    mapId = b.map.id!
  let center = row.centers.find(
    value => value.mapId === mapId && value.location[0] === location[0] && value.location[1] === location[1],
  )
  if (!center) {
    npcPlanningCheck(
      operation === 'query' && row.centers.length === 0 && _self.itemBirthTerrains === f.terrains,
      'actual first PC center query required',
    )
    const rows = sourceAttackFactoryApply(pcCenterGroundRows, row.value.ground, [
      { mapId, location },
      0x20000,
      0,
    ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
    for (const item of rows) {
      const entity = (
        sourceAttackFactoryApply(pcCenterResolve, b.references, [item.handle]) as ReturnType<
          AuthorityRuntimeReferences['resolve']
        >
      )?.entity
      if (entity) {
        const candidate = row.off.find(pair => pair[0] === entity.sourcePath)?.[1]
        npcPlanningCheck(
          candidate === undefined || candidate === ((item.facts.baseFlags & 2) !== 0),
          'PC Trap candidate Off requires installed Ground state',
        )
      }
    }
    center = {
      mapId,
      location,
      rows,
      handles: npcPlanningFreeze(rows.filter(item => (item.facts.baseFlags & 3) === 0).map(item => item.handle)),
      slippery: null,
    }
    row.centers.push(center)
  }
  pcCenterQueriesAssert.call(_self, cap, world, b.player, draft)
  claim.review()
  if (operation === 'query') return center.handles
  if (operation === 'slippery') {
    // Preserve the kernel's short circuits: air and Critter2 bit1000 must
    // not read tile metadata or consume RNG merely because Trap was queried.
    if (center.slippery === null)
      center.slippery = readOriginalRouteTerrainSlippery(row.value.terrain, mapId, location)
    pcCenterQueriesAssert.call(_self, cap, world, b.player, draft)
    return center.slippery
  }
  npcPlanningCheck(
    operation === 'use' && claim.trap && center.handles[0] === claim.trap,
    'actual first PC center Trap required',
  )
  throw Object.assign(new Error('Original PC center Trap Use1 requires its native441980 restriction/header owner'), {
    code: 'UNSUPPORTED_SOURCE_PC_ITEM_USE',
    operation: 'Trap Use1 wrapper',
    callback: 0x4305d0,
    goal: 61,
    row: 2,
  })
}

export function _m_assertPcCenterQueries(_self: AuthorityServer, 
  cap: AuthorityServerPcPlanningServices,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  pcPlanningServicesAssert.call(_self, cap, world, parent, draft)
  const row = npcPlanningWeakGet.call(_self._p_pcPlanningServices, cap) as PcPlanningServices
  for (const center of row.centers) {
    const rows = sourceAttackFactoryApply(pcCenterGroundRows, row.value.ground, [
      { mapId: center.mapId, location: center.location },
      0x20000,
      0,
    ]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
    npcPlanningCheck(rows.length === center.rows.length, 'PC center Trap membership changed')
    for (let i = 0; i < rows.length; i++) {
      const before = center.rows[i]!,
        after = rows[i]!
      npcPlanningCheck(
        before.key === after.key &&
          before.incarnation === after.incarnation &&
          before.handle.low === after.handle.low &&
          before.handle.high === after.handle.high &&
          before.facts.baseFlags === after.facts.baseFlags,
        'PC center Trap ordered facts changed',
      )
    }
    if (center.slippery !== null)
      npcPlanningCheck(
        readOriginalRouteTerrainSlippery(row.value.terrain, center.mapId, center.location) === center.slippery,
        'PC center slippery terrain changed',
      )
  }
}

export function _m_captureAttackPlanningServices(_self: AuthorityServer, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityServerAttackPlanningServices {
  const f = _self._p_attackPlanningFactory
  npcPlanningCheck(f && f.attack === _self._p_sourceAttackFactory, 'actual initial Attack planning factory required')
  const n = attackPlanningNativeRoutes(),
    o = n.readAuthorityOriginalAttackNativeBindings(native)
  npcPlanningCheck(
    o.world === f.attack.world && n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual paired active Native capture required',
  )
  const state = n.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft),
    raw = createAuthorityRawPlanningData()
  try {
    npcPlanningCheck(
      npcPlanningPrototype(_self) === AuthorityServer.prototype,
      'canonical actual Server prototype required',
    )
    sourceAttackFactoryApply(sourceAttackFactoryRead, _self, [o.world, o.actor])
    const world = readAuthorityOriginalAttackPlanningOwners(o.world, native)
    npcPlanningCheck(
      o.ownership === f.ownership &&
        world.ownership === f.ownership &&
        world.catalog === o.catalog &&
        world.inputs === o.inputs &&
        world.actor === o.actor &&
        world.pcMotion &&
        world.pcInputs &&
        world.editor instanceof AuthorityEditorSpellAdmissionWorld &&
        world.social === f.social,
      'actual World native planning roles required',
    )
    const roles = [
      ['maps', f.attack.maps],
      ['map', o.map],
      ['player', o.player],
      ['scripts', o.scripts],
      ['resources', o.resources],
      ['liveReferences', o.references],
      ['sourceGroundOrder', f.attack.ground],
      ['groundSources', f.sources],
      ['ownership', f.ownership],
      ['originalSocial', f.social],
      ['originalSpellAdmission', world.editor],
      ['doors', f.attack.doors],
      ['itemBirthTerrains', f.terrains],
      ['tileScripts', f.tileScripts],
      ['options', f.options],
      ['contentIdentity', f.contentIdentity],
    ] as const
    for (const [key, value] of roles)
      npcPlanningCheck(planningOwn(raw, _self, key) === value, 'Native Server planning role changed: ' + key)
    npcPlanningCheck(
      planningOwn(raw, _self, 'originalPortals') === f.portalActions,
      'actual Native Portal action service changed',
    )
    for (const key of [
      'mapEpoch',
      'scriptEpoch',
      'mapId',
      'stopped',
      'worldFault',
      'world',
      'sourceSpellWorld',
      'ais',
      'originalSpellCasting',
      'originalSpellRuns',
      'eyeCandyPool',
      'objectLights',
      'scriptEyeCandy',
      'ownedItemSpellBackend',
    ] as const)
      planningOwn(raw, _self, key)
    npcPlanningCheck(
      planningOwn(raw, _self.world, 'entityManager') === o.manager &&
        _self.sourceSpellWorld === o.world &&
        !_self.stopped &&
        !_self.worldFault &&
        _self.ais === _self._p_npcPlanningAiMap,
      'Native planning Server lifetime changed',
    )
    npcPlanningCheck(
      planningField(raw, _self, 'sourceScreenOffset') === npcPlanningScreenOffset && _self._p_npcPlanningSourceOffset,
      'actual Native Source offset implementation required',
    )
    const maps = planningMap(raw, _self.maps),
      ais = planningMap(raw, _self.ais),
      rows: Readonly<{ mapId: string; owner: WeakRef<AuthorityAi> | null }>[] = []
    npcPlanningCheck(ais.length === _self._p_npcPlanningAiRows.length, 'Native AI roster changed')
    for (let i = 0; i < ais.length; i++) {
      const [id, ai] = ais[i]!,
        initial = _self._p_npcPlanningAiRows[i]!
      npcPlanningCheck(
        id === initial[0] && ai === initial[1] && ai && npcPlanningPrototype(ai) === AuthorityAi.prototype,
        'Native AI owner/order differs',
      )
      const map = planningOwn(raw, ai, 'map')
      npcPlanningCheck(
        maps.some(row => row[0] === id && row[1] === map),
        'Native AI belongs to another registered map',
      )
      npcPlanningCheck(
        planningField(raw, ai, 'originalScreenOffset') === npcPlanningAiOffset &&
          planningField(raw, ai, 'originalCurrentAid') === npcPlanningAiAid,
        'Native AI offset implementation replaced',
      )
    }
    for (const [id, map] of maps) {
      npcPlanningCheck(
        typeof id === 'string' &&
          map &&
          npcPlanningPrototype(map) === GameMap.prototype &&
          planningOwn(raw, map, 'id') === id,
        'canonical Native planning map required',
      )
      for (const [name, method] of npcPlanningMapMethods) {
        npcPlanningCheck(npcPlanningDescriptor(map, name) === undefined, 'Native map method shadow refused')
        planningOwn(raw, map, name)
        npcPlanningCheck(planningField(raw, map, name) === method, 'Native map implementation replaced')
      }
      const ai = ais.find(row => row[0] === id)?.[1] as AuthorityAi | undefined
      rows.push(npcPlanningFreeze({ mapId: id, owner: ai ? new WeakRef(ai) : null }))
    }
    const scenery = attackScenerySuppliers(_self, raw)
    npcPlanningCheck(
      scenery.length === f.scenerySuppliers.length &&
        scenery.every((value, index) => value === f.scenerySuppliers[index]),
      'Native Scenery startup suppliers changed',
    )
    if (_self.inventoryRecipeContent) {
      const templates = planningArray(raw, planningOwn(raw, _self.inventoryRecipeContent, 'templates'))
      for (const template of templates) planningOwn(raw, template, 'type')
    }
    planningArray(raw, planningOwn(raw, _self, 'actorAnimationAssets'))
    assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground, _self._p_npcPlanningSourceOffset)
    assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground, _self._p_actorAnimationSourceAid)
    npcPlanningCheck(
      planningOwn(raw, _self, 'ammunition') === f.ammunition,
      'actual captured ammunition owner required',
    )
    npcPlanningCheck(
      planningOwn(raw, _self, 'projectileBirths') === f.projectiles,
      'actual captured projectile owner required',
    )
    const token: AuthorityServerAttackPlanningServices = npcPlanningFreeze({
        profile: 'authority-server-native-attack-planning-v1',
        version: 1,
      }),
      value: AuthorityServerAttackPlanningOwners = npcPlanningFreeze({
        portalActions: f.portalActions ? new WeakRef(f.portalActions) : null,
        ammunition: new WeakRef(f.ammunition),
        ...(f.projectiles ? { projectiles: new WeakRef(f.projectiles) } : {}),
        soundPresentation: f.soundPresentation,
        queryExclusionMask: f.queryExclusionMask,
        pcMotion: new WeakRef(world.pcMotion),
        pcInputs: new WeakRef(world.pcInputs),
        currentAid: new WeakRef(world.currentAid),
        editor: new WeakRef(world.editor),
        social: new WeakRef(f.social),
        sources: f.sources,
        terrain: f.terrain,
        ais: npcPlanningFreeze(rows),
      }),
      row: AttackPlanningServices = {
        factory: new WeakRef(f),
        native: new WeakRef(native),
        capture: new WeakRef(capture),
        draft: new WeakRef(draft),
        state: new WeakRef(state),
        raw,
        value,
        sceneryRequired: false,
        crossings: [],
      }
    npcPlanningWeakSet.call(_self._p_attackPlanningServices, token, row)
    npcPlanningSetAdd.call(_self._p_attackPlanningOpen, token)
    try {
      attackPlanningAssert.call(_self, token, native, capture, draft, 'pre-motion')
    } catch (error) {
      npcPlanningWeakDelete.call(_self._p_attackPlanningServices, token)
      npcPlanningSetDelete.call(_self._p_attackPlanningOpen, token)
      throw error
    }
    return token
  } catch (error) {
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}
