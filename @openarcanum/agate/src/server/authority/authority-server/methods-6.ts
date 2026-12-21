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
  NpcCapturedWeakRef,
  actorAnimationPose,
  actorAnimationPoseOperations,
  attackSceneryContainerBindings,
  attackSceneryItemBindings,
  attackScenerySuppliers,
  npcCapturedDerivedParticipant,
  npcCapturedReviewScope,
  npcMotionOffset,
  npcPlanningAiAid,
  npcPlanningAiOffset,
  npcPlanningCheck,
  npcPlanningDeref,
  npcPlanningDescriptor,
  npcPlanningExpected,
  npcPlanningFreeze,
  npcPlanningKeys,
  npcPlanningMapGet,
  npcPlanningMapMethods,
  npcPlanningPrototype,
  npcPlanningSetAdd,
  npcPlanningSetDelete,
  npcPlanningWeakDelete,
  npcPlanningWeakGet,
  npcPlanningWeakSet,
  npcRegisteredDerivedParticipant,
  npcRegisteredFinalizedWorld,
  npcRegisteredReferenceParticipant,
  npcRegisteredReviewScope,
  npcWorldMotionFor,
  pcWalkLightFrame,
  pcWalkOffset,
  type AttackPlanningFactory,
  type AttackPlanningServices,
  type AuthorityServerAttackPlanningServices,
  type AuthorityServerNpcPlanningServices,
  type NpcCapturedReview,
  type NpcPlanningServices,
  type PcLocationPlanningFactory,
  type PreparedNpcMovementWorld,
} from './support'
import {
  attackPlanningAssert,
  attackPlanningNativeRoutes,
  attackTileUseCapture,
  npcPlanningAssert,
  npcPlanningNpcOwnerGetter,
  npcPlanningPcOwnerGetter,
  npcPlanningScreenOffset,
  sourceAttackFactoryApply,
  sourceAttackFactoryMetadata,
} from '../AuthorityServer'

export function _m_assertAttackPlanningServices(_self: AuthorityServer, 
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  const row =
    token && typeof token === 'object'
      ? (npcPlanningWeakGet.call(_self._p_attackPlanningServices, token) as AttackPlanningServices | undefined)
      : undefined
  npcPlanningCheck(row, 'foreign or disposed Native Server planning capsule')
  const f = _self._p_attackPlanningFactory
  npcPlanningCheck(
    f &&
      f === npcPlanningDeref.call(row.factory) &&
      f.attack === _self._p_sourceAttackFactory &&
      native === npcPlanningDeref.call(row.native) &&
      capture === npcPlanningDeref.call(row.capture) &&
      draft === npcPlanningDeref.call(row.draft),
    'Native capsule owner/factory/Work changed',
  )
  assertAuthorityRawPlanningData(row.raw)
  npcPlanningCheck(
    _self.originalPortals === f.portalActions &&
      (row.value.portalActions ? npcPlanningDeref.call(row.value.portalActions) : null) === f.portalActions,
    'Native Portal action service replaced',
  )
  npcPlanningCheck(
    _self.ammunition === f.ammunition && npcPlanningDeref.call(row.value.ammunition) === f.ammunition,
    'Native ammunition owner replaced',
  )
  readAuthorityAmmoOwnerIdentity(f.ammunition, f.ownership)
  npcPlanningCheck(phase === 'pre-motion' || phase === 'outer-undo', 'Native planning comparison phase required')
  const n = attackPlanningNativeRoutes(),
    o = n.readAuthorityOriginalAttackNativeBindings(native),
    state = npcPlanningDeref.call(row.state) as AuthorityOriginalAttackNativeActorState | undefined
  npcPlanningCheck(state && o.world === f.attack.world, 'Native planning candidate expired')
  n.assertAuthorityOriginalAttackNativePlanningActorState(native, capture, state, draft, phase)
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, _self, [o.world, o.actor])
  const world = readAuthorityOriginalAttackPlanningOwners(o.world, native)
  npcPlanningCheck(
    o.ownership === f.ownership &&
      world.ownership === f.ownership &&
      world.catalog === o.catalog &&
      world.actor === o.actor &&
      world.inputs === o.inputs &&
      world.pcMotion === npcPlanningDeref.call(row.value.pcMotion) &&
      world.pcInputs === npcPlanningDeref.call(row.value.pcInputs) &&
      world.currentAid === npcPlanningDeref.call(row.value.currentAid) &&
      world.editor === npcPlanningDeref.call(row.value.editor) &&
      world.social === npcPlanningDeref.call(row.value.social),
    'actual World Native planning role changed',
  )
  npcPlanningCheck(_self._p_npcPlanningSourceOffset, 'Native Source offset provider retired')
  assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground, _self._p_npcPlanningSourceOffset)
  assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground, _self._p_actorAnimationSourceAid)
  npcPlanningCheck(
    f.soundPresentation === 'server-muted-v1' && row.value.soundPresentation === f.soundPresentation,
    'Native server sound policy changed',
  )
  npcPlanningCheck(
    f.queryExclusionMask === 3 && row.value.queryExclusionMask === f.queryExclusionMask,
    'Native normal-game query policy changed',
  )
  if (row.sceneryRequired) _self._p_assertAttackPlanningSceneryPolicy(f, native)
  for (const crossing of row.crossings) _self._p_assertAttackCrossingRefresh(f, crossing)
  assertAuthorityRawPlanningData(row.raw)
}

export function _m_captureAttackCrossingRefresh(_self: AuthorityServer, 
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
  callback: import('../AuthorityOriginalAttackPayload').AuthorityOriginalAttackCallback,
): void {
  attackPlanningAssert.call(_self, token, native, capture, draft, 'pre-motion')
  const row = npcPlanningWeakGet.call(_self._p_attackPlanningServices, token) as AttackPlanningServices,
    f = _self._p_attackPlanningFactory!
  const n = attackPlanningNativeRoutes(),
    o = n.readAuthorityOriginalAttackNativeBindings(native),
    claim = n.readAuthorityOriginalAttackNativeCrossingPlanningClaim(native, capture, draft, phase)
  npcPlanningCheck(
    claim.capture === capture &&
      npcPlanningDeref.call(claim.services.server) === _self &&
      claim.services.token === token,
    'crossing must retain this actual Server service capsule',
  )
  if (phase === 'refresh') {
    const crossing = row.crossings[row.crossings.length - 1]
    npcPlanningCheck(
      crossing && crossing.claim === claim && crossing.actor === o.actor,
      'actual captured Native tile crossing required',
    )
    crossing.tile.invoke(native, o.world, callback)
    attackPlanningAssert.call(_self, token, native, capture, draft, 'pre-motion')
    return
  }
  npcPlanningCheck(phase === 'check', 'actual Native crossing phase required')
  const to = claim.location
  // Capture the real mutable instance override through the same raw planning
  // read set. A changed Wading branch cannot masquerade as immutable Source.
  const override = planningOwn(row.raw, o.actor, 'terrainWading')
  npcPlanningCheck(
    override === undefined || typeof override === 'boolean',
    'canonical native Wading override required',
  )
  const wading = (claim.actorFlags & 0x20000) !== 0
  npcPlanningCheck(
    override === undefined || override === wading,
    'Native Wading projection requires its canonical terrain producer',
  )
  npcPlanningCheck(
    _self.tileScripts === f.tileScripts && f.tileScripts && _self.itemBirthTerrains === f.terrains,
    'actual Native tile/terrain suppliers required',
  )
  const location = npcPlanningFreeze([to.high, to.low]) as Position,
    terrain = (claim.actorFlags & 0x4000000) !== 0 ? null : f.terrains.terrainAt(o.map.id!, location),
    tile = sourceAttackFactoryApply(attackTileUseCapture, f.tileScripts, [
      o.actor,
      o.map.id!,
      location,
      draft,
    ]) as import('../AuthorityTileScripts').AuthorityNativeTileUse,
    crossing = npcPlanningFreeze({
      actor: o.actor,
      mapId: o.map.id!,
      location,
      flags: claim.actorFlags,
      terrainIdentity: terrain?.identity ?? null,
      claim,
      tile,
    })
  _self._p_assertAttackCrossingRefresh(f, crossing)
  npcPlanningCheck(row.crossings.length < 64, 'bounded Native crossing refresh tape required')
  row.crossings.push(crossing)
  attackPlanningAssert.call(_self, token, native, capture, draft, 'pre-motion')
}

export function _m__p_assertAttackCrossingRefresh(_self: AuthorityServer, f: AttackPlanningFactory, crossing: AttackPlanningServices['crossings'][number]): void {
  npcPlanningCheck(
    _self._p_attackPlanningFactory === f &&
      _self.tileScripts === f.tileScripts &&
      f.tileScripts &&
      _self.itemBirthTerrains === f.terrains,
    'actual Native position refresh suppliers retired',
  )
  if ((crossing.flags & 0x4000000) === 0) {
    const terrain = f.terrains.terrainAt(crossing.mapId, crossing.location)
    npcPlanningCheck(
      terrain.identity === crossing.terrainIdentity && terrain.wading === ((crossing.flags & 0x20000) !== 0),
      'Native crossing requires its canonical Wading transition producer',
    )
  }
  crossing.tile.assert()
}

export function _m_assertAttackPlanningSceneryGoalPolicy(_self: AuthorityServer, 
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  attackPlanningAssert.call(_self, token, native, capture, draft, phase)
  const row = npcPlanningWeakGet.call(_self._p_attackPlanningServices, token) as AttackPlanningServices
  row.sceneryRequired = true
  attackPlanningAssert.call(_self, token, native, capture, draft, phase)
}

export function _m__p_assertPcLocationSceneryPolicy(_self: AuthorityServer, f: PcLocationPlanningFactory): void {
  npcPlanningCheck(
    _self._p_pcLocationPlanningFactory === f &&
      !_self._p_nativeCombatRuntime &&
      _self._p_pcCombatFactory?.world === f.attack.world &&
      !_self.options.npcMotion &&
      !_self.options.npcRun &&
      !_self.options.npcAgenda &&
      !_self._p_npcAgenda &&
      _self._p_npcMovementAssets.length === 0 &&
      _self.actorAnimationAssets.every(row => row.kind !== 'native-impact') &&
      _self.scriptEyeCandy === null &&
      _self.ownedItemSpellBackend === null &&
      _self.originalSpellCasting === f.attack.casting &&
      _self.originalSpellRuns &&
      _self.eyeCandyPool === f.attack.pool,
    'PC Scenery requires its installed finite Source writer branch',
  )
  const now = attackScenerySuppliers(_self)
  npcPlanningCheck(
    now.length === f.scenerySuppliers.length && now.every((value, i) => value === f.scenerySuppliers[i]),
    'PC Scenery writer suppliers changed',
  )
  if (_self.itemBirths) {
    npcPlanningCheck(_self.inventoryRecipeContent && _self.itemTransactions, 'PC Source item catalog retired')
    sourceAttackFactoryApply(attackSceneryItemBindings, _self.itemBirths, [
      _self.ownership,
      _self.itemTransactions,
      _self.inventoryRecipeContent,
    ])
    npcPlanningCheck(
      _self.inventoryRecipeContent.templates.every(row =>
        ['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'].includes(
          row.type,
        ),
      ),
      'PC Source item factory admits another family',
    )
  }
  if (_self.containerBirths) {
    npcPlanningCheck(_self.containerBirthContent && _self.itemTransactions, 'PC Source Container catalog retired')
    sourceAttackFactoryApply(attackSceneryContainerBindings, _self.containerBirths, [
      _self.ownership,
      _self.itemTransactions,
      _self.containerBirthContent,
    ])
  }
  npcPlanningCheck(
    !_self.npcBirths || npcPlanningPrototype(_self.npcBirths) === AuthorityNpcBirths.prototype,
    'PC Source NPC factory replaced',
  )
  npcPlanningCheck(
    !_self.gold || npcPlanningPrototype(_self.gold) === AuthorityGold.prototype,
    'PC Source Gold factory replaced',
  )
  ;(
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
  ).assertAuthorityOriginalPcLocationSceneryGoalPolicy(f.attack.world, _self)
}

export function _m__p_assertAttackPlanningSceneryPolicy(_self: AuthorityServer, f: AttackPlanningFactory, native: AuthorityOriginalAttackNative): void {
  npcPlanningCheck(
    _self._p_attackPlanningFactory === f &&
      f.attack === _self._p_sourceAttackFactory &&
      _self.options.pcMotion?.profile === 'selected-source-pc16086-private-walk-v1' &&
      !_self.options.npcMotion &&
      !_self.options.npcRun &&
      !_self.options.npcAgenda &&
      !_self._p_npcAgenda &&
      _self._p_npcMovementAssets.length === 0 &&
      _self._p_npcMovementFactories.length === 0 &&
      _self.actorAnimationAssets.length <= 1 &&
      _self.actorAnimationAssets.every(
        row => row.kind === 'native-impact' && _self._p_sourceAttackTargetInitialMetadata.has(row.actor),
      ) &&
      _self.scriptEyeCandy === null &&
      _self.ownedItemSpellBackend === null &&
      _self.originalSpellCasting === f.attack.casting &&
      _self.originalSpellRuns &&
      _self.eyeCandyPool === f.attack.pool,
    'Native Scenery requires the captured finite fresh Source writer branch',
  )
  // Social's retained planning proof already authenticates catalog/map/PC.
  // Stock refresh creates through the finite item/Container factories below;
  // validating every unrelated social entity is not a Scenery writer proof.
  const world = readAuthorityOriginalAttackPlanningOwners(f.attack.world, native)
  npcPlanningCheck(world.catalog === f.catalog && world.social === f.social, 'Native Source social catalog changed')
  if (_self.itemBirths) {
    npcPlanningCheck(_self.inventoryRecipeContent && _self.itemTransactions, 'Native Source item catalog retired')
    sourceAttackFactoryApply(attackSceneryItemBindings, _self.itemBirths, [
      _self.ownership,
      _self.itemTransactions,
      _self.inventoryRecipeContent,
    ])
    npcPlanningCheck(
      _self.inventoryRecipeContent.templates.every(row =>
        ['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'].includes(
          row.type,
        ),
      ),
      'Native Source item factory admits another family',
    )
  }
  if (_self.containerBirths) {
    npcPlanningCheck(_self.containerBirthContent && _self.itemTransactions, 'Native Source Container catalog retired')
    sourceAttackFactoryApply(attackSceneryContainerBindings, _self.containerBirths, [
      _self.ownership,
      _self.itemTransactions,
      _self.containerBirthContent,
    ])
  }
  npcPlanningCheck(
    !_self.npcBirths || npcPlanningPrototype(_self.npcBirths) === AuthorityNpcBirths.prototype,
    'Native Source NPC factory replaced',
  )
  npcPlanningCheck(
    !_self.gold || npcPlanningPrototype(_self.gold) === AuthorityGold.prototype,
    'Native Source Gold factory replaced',
  )
  assertAuthorityOriginalSourceAttackSceneryGoalPolicy(f.attack.world, native)
}

export function _m_captureNpcPlanningServices(_self: AuthorityServer, 
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): AuthorityServerNpcPlanningServices {
  const cohort = _self.options.npcMotion?.profile === 'source-critter-motion-v1',
    movement = cohort ? _self._p_npcMovementFactoryFor(route) : undefined,
    tuple = npcPlanningExpected(expected),
    factory = cohort ? movement?.factory : _self._p_npcPlanningFactory,
    options = factory?.options,
    world = options?.world,
    policy = _self._p_npcRouteSourcePolicy,
    raw = createAuthorityRawPlanningData()
  try {
    npcPlanningCheck(
      npcPlanningPrototype(_self) === AuthorityServer.prototype,
      'canonical actual Server prototype required',
    )
    const ownFields = [
      'npcRunOptions',
      'npcRunRoute',
      'sourceSpellWorld',
      'world',
      'map',
      'maps',
      'ais',
      'player',
      'scripts',
      'resources',
      'liveReferences',
      'sourceGroundOrder',
      'groundSources',
      'ownership',
      'originalSocial',
      'originalPortals',
      'doors',
      'npcMotionActor',
      'npcMotionInputs',
      'npcRunPlanner',
      'options',
      'contentIdentity',
      'mapEpoch',
      'scriptEpoch',
      'mapId',
      'stopped',
      'worldFault',
    ] as const
    for (let index = 0; index < ownFields.length; index++) planningOwn(raw, _self, ownFields[index]!)
    npcPlanningCheck(
      policy &&
        options &&
        world &&
        factory &&
        factory.route === route &&
        (cohort
          ? movement?.options === options
          : factory.options === _self.npcRunOptions && _self.npcRunRoute === route) &&
        world === _self.sourceSpellWorld &&
        factory.ais === _self.ais &&
        options.route === route &&
        _self._p_npcPlanningSourceOffset &&
        !_self.stopped &&
        !_self.worldFault,
      'actual privately bound Source Route required',
    )
    for (let index = 0; index < npcPlanningKeys.length; index++) {
      const key = npcPlanningKeys[index]!
      npcPlanningCheck(options[key] === tuple[key], 'Route belongs to another Server supplier: ' + key)
    }
    const roles = [
      ['maps', 'maps'],
      ['map', 'map'],
      ['player', 'player'],
      ['actor', 'npcMotionActor'],
      ['scripts', 'scripts'],
      ['resources', 'resources'],
      ['references', 'liveReferences'],
      ['ground', 'sourceGroundOrder'],
      ['sources', 'groundSources'],
      ['inputs', 'npcMotionInputs'],
      ['planner', 'npcRunPlanner'],
      ['portals', 'originalPortals'],
      ['doors', 'doors'],
      ['ownership', 'ownership'],
      ['social', 'originalSocial'],
    ] as const
    for (let index = 0; index < roles.length; index++) {
      const role = roles[index]!,
        key = role[0],
        field = role[1],
        actual =
          cohort && key === 'actor'
            ? movement?.actor
            : cohort && key === 'inputs'
              ? movement?.inputs
              : cohort && key === 'planner'
                ? movement?.planner
                : planningOwn(raw, _self, field)
      npcPlanningCheck(actual === options[key], 'Server service role changed: ' + key)
    }
    npcPlanningCheck(
      options.catalog === policy.catalog && _self.contentIdentity === policy.contentIdentity,
      'captured Source catalog/content policy changed',
    )
    const owned = readAuthorityOriginalNpcPlanningOwners(world, expected)
    npcPlanningCheck(
      owned.pcMotion && owned.npcMotion && owned.npcMotion === options.motion,
      'actual Source PC/NPC Motion owners required',
    )
    npcPlanningCheck(
      planningOwn(raw, _self.world, 'entityManager') === options.manager,
      'actual Server Manager changed',
    )
    npcPlanningCheck(
      _self.options.npcRun?.profile === 'selected-source-lukan-native-run-clock2-v1' ||
        _self.options.npcRun?.profile === 'selected-source-lukan-scripted-run-v1' ||
        (cohort && _self.options.npcRun?.profile === 'source-critter-scripted-movement-v1'),
      'reviewed Source Run profile required',
    )
    const profiles = [
      ['pcMotion', 'selected-source-pc16086-private-walk-v1'],
      ['npcMotion', cohort ? 'source-critter-motion-v1' : 'selected-source-npc17106-private-walk-run-v1'],
      ['npcRun', _self.options.npcRun!.profile],
    ] as const
    for (let index = 0; index < profiles.length; index++) {
      const profile = profiles[index]!,
        option = planningOwn(raw, _self.options, profile[0])
      npcPlanningCheck(
        option && typeof option === 'object' && planningOwn(raw, option, 'profile') === profile[1],
        'exact Source motion option required',
      )
    }
    npcPlanningCheck(
      planningField(raw, _self, 'sourceScreenOffset') === npcPlanningScreenOffset,
      'Source offset implementation was replaced',
    )
    const getters = [
      ['pcMotionOwner', npcPlanningPcOwnerGetter],
      ['npcMotionOwner', npcPlanningNpcOwnerGetter],
    ] as const
    for (let index = 0; index < getters.length; index++) {
      const getter = getters[index]!
      npcPlanningCheck(npcPlanningDescriptor(_self, getter[0]) === undefined, 'Source Motion getter shadow refused')
      if (!cohort || getter[0] !== 'npcMotionOwner') planningOwn(raw, _self, getter[0])
      planningAccessor(raw, AuthorityServer.prototype, getter[0], getter[1])
    }
    npcPlanningCheck(planningField(raw, _self.ais, 'get') === npcPlanningMapGet, 'AI native Map lookup was replaced')
    const maps = planningMap(raw, _self.maps),
      ais = planningMap(raw, _self.ais),
      rows: Readonly<{ mapId: string; owner: WeakRef<AuthorityAi> | null }>[] = []
    npcPlanningCheck(ais.length === factory.aiRows.length, 'actual AI factory population changed')
    for (let index = 0; index < ais.length; index++) {
      const pair = ais[index]!,
        id = pair[0],
        ai = pair[1],
        initial = factory.aiRows[index]!
      npcPlanningCheck(id === initial[0] && ai === initial[1], 'AI factory owner/order changed')
      npcPlanningCheck(
        typeof id === 'string' && ai && typeof ai === 'object' && npcPlanningPrototype(ai) === AuthorityAi.prototype,
        'actual per-map AI owner required',
      )
      const aiMap = planningOwn(raw, ai, 'map')
      let found = false
      for (let mapIndex = 0; mapIndex < maps.length; mapIndex++) {
        const row = maps[mapIndex]!
        if (row[0] === id && row[1] === aiMap) found = true
      }
      npcPlanningCheck(found, 'AI belongs to another registered map')
      npcPlanningCheck(
        planningField(raw, ai, 'originalScreenOffset') === npcPlanningAiOffset &&
          planningField(raw, ai, 'originalCurrentAid') === npcPlanningAiAid,
        'AI Source offset implementation was replaced',
      )
    }
    for (let index = 0; index < maps.length; index++) {
      const pair = maps[index]!,
        id = pair[0],
        map = pair[1]
      npcPlanningCheck(
        typeof id === 'string' && map && typeof map === 'object' && planningOwn(raw, map, 'id') === id,
        'canonical Server map required',
      )
      npcPlanningCheck(npcPlanningPrototype(map) === GameMap.prototype, 'planning requires actual GameMap prototype')
      for (let methodIndex = 0; methodIndex < npcPlanningMapMethods.length; methodIndex++) {
        const entry = npcPlanningMapMethods[methodIndex]!,
          name = entry[0],
          method = entry[1]
        npcPlanningCheck(npcPlanningDescriptor(map, name) === undefined, 'map method shadow refused: ' + name)
        planningOwn(raw, map, name)
        npcPlanningCheck(planningField(raw, map, name) === method, 'native map method replaced: ' + name)
      }
      let ai: AuthorityAi | undefined
      for (let aiIndex = 0; aiIndex < ais.length; aiIndex++) {
        const entry = ais[aiIndex]!
        if (entry[0] === id) ai = entry[1] as AuthorityAi
      }
      rows[index] = npcPlanningFreeze({ mapId: id, owner: ai ? new WeakRef(ai) : null })
    }
    assertAuthoritySourceGroundPlanningOffsetProvider(options.ground, _self._p_npcPlanningSourceOffset)
    const cap: AuthorityServerNpcPlanningServices = npcPlanningFreeze({
        profile: 'authority-server-npc-planning-services-v1',
        version: 1,
      }),
      binding: NpcPlanningServices = {
        movementRoot: cohort ? new WeakRef(_self._p_npcMovementFactories) : null,
        factory: new WeakRef(factory),
        route: new WeakRef(route),
        raw,
        policy: new WeakRef(policy),
        options: new WeakRef(options),
        value: npcPlanningFreeze({
          pcMotion: new WeakRef(owned.pcMotion),
          npcMotion: new WeakRef(owned.npcMotion),
          currentAid: new WeakRef(owned.currentAid),
          ais: npcPlanningFreeze(rows),
        }),
      }
    npcPlanningWeakSet.call(_self._p_npcPlanningServices, cap, binding)
    npcPlanningSetAdd.call(_self._p_npcPlanningOpen, cap)
    try {
      npcPlanningAssert.call(_self, cap, route, expected)
    } catch (error) {
      npcPlanningWeakDelete.call(_self._p_npcPlanningServices, cap)
      npcPlanningSetDelete.call(_self._p_npcPlanningOpen, cap)
      throw error
    }
    return cap
  } catch (error) {
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}

export function _m_assertNpcPlanningServices(_self: AuthorityServer, 
  cap: AuthorityServerNpcPlanningServices,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): void {
  const binding =
    cap && typeof cap === 'object'
      ? (npcPlanningWeakGet.call(_self._p_npcPlanningServices, cap) as NpcPlanningServices | undefined)
      : undefined
  npcPlanningCheck(binding, 'foreign or disposed Server role capsule')
  assertAuthorityRawPlanningData(binding.raw)
  const tuple = npcPlanningExpected(expected),
    movement = binding.movementRoot ? _self._p_npcMovementFactoryFor(route) : undefined,
    options = binding.movementRoot ? movement?.options : _self.npcRunOptions,
    world = _self.sourceSpellWorld,
    factory = binding.movementRoot ? movement?.factory : _self._p_npcPlanningFactory
  npcPlanningCheck(
    options &&
      world &&
      factory === npcPlanningDeref.call(binding.factory) &&
      _self._p_npcRouteSourcePolicy === npcPlanningDeref.call(binding.policy) &&
      options === npcPlanningDeref.call(binding.options) &&
      route === npcPlanningDeref.call(binding.route) &&
      (binding.movementRoot
        ? npcPlanningDeref.call(binding.movementRoot) === _self._p_npcMovementFactories && movement?.route === route
        : _self.npcRunRoute === route) &&
      options.route === route &&
      !_self.stopped &&
      !_self.worldFault &&
      _self._p_npcPlanningSourceOffset,
    'foreign, expired or replaced Server role capsule',
  )
  for (let index = 0; index < npcPlanningKeys.length; index++) {
    const key = npcPlanningKeys[index]!
    npcPlanningCheck(options[key] === tuple[key], 'Route supplier tuple changed: ' + key)
  }
  assertAuthoritySourceGroundPlanningOffsetProvider(options.ground, _self._p_npcPlanningSourceOffset)
  const owned = readAuthorityOriginalNpcPlanningOwners(world, expected)
  npcPlanningCheck(
    owned.pcMotion === npcPlanningDeref.call(binding.value.pcMotion) &&
      owned.npcMotion === npcPlanningDeref.call(binding.value.npcMotion) &&
      owned.currentAid === npcPlanningDeref.call(binding.value.currentAid),
    'private World planning service owner changed',
  )
}

export function _m_npcRouteSourceSuppliers(_self: AuthorityServer, 
  catalog: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog'],
): unknown[] {
  return [
    _self.sourceSpellWorld,
    _self.world.entityManager,
    _self.maps,
    _self.map,
    _self.player,
    ...(_self.options.npcMotion?.profile === 'source-critter-motion-v1'
      ? [_self._p_npcMovementAssets, _self._p_npcMovementFactories]
      : [_self.npcMotionActor, _self.npcMotionOwner, _self.npcMotionInputs]),
    _self.scripts,
    _self.resources,
    _self.liveReferences,
    _self.sourceGroundOrder,
    _self.groundSources,
    _self.ownership,
    _self.originalSocial,
    catalog,
    _self.eyeCandyPool,
    _self.originalSpellCasting,
    _self.originalSpellRuns,
    _self.originalSpellAdmission,
    _self.itemBirths,
    _self.containerBirths,
    _self.npcBirths,
    _self.gold,
    _self.itemTransactions,
    _self.inventoryRecipeContent,
    _self.containerBirthContent,
    _self.objectLights,
    _self.travelRules,
    _self.travel,
    _self.options.pcMotion,
    _self.options.npcMotion,
    _self.options.npcRun,
  ]
}

export function _m_assertNpcRouteSourceServerPolicy(_self: AuthorityServer, 
  world: AuthorityOriginalSpellWorld,
  expected: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings,
): Readonly<{
  profile: 'fresh-source-finite-scenery-goals-muted-v1'
  identity: string
  soundPresentation: 'server-muted-v1'
}> {
  const policy = _self._p_npcRouteSourcePolicy
  if (!policy) throw new Error('NPC Source writer/presentation policy is not enrolled')
  const current = _self.npcRouteSourceSuppliers(policy.catalog)
  if (
    !policy ||
    _self.stopped ||
    _self.worldFault ||
    _self.sourceSpellWorld !== world ||
    _self.contentIdentity !== policy.contentIdentity ||
    _self.scriptEyeCandy !== null ||
    _self.ownedItemSpellBackend !== null ||
    _self.options.pcMotion?.profile !== 'selected-source-pc16086-private-walk-v1' ||
    (_self.options.npcMotion?.profile !== 'selected-source-npc17106-private-walk-run-v1' &&
      _self.options.npcMotion?.profile !== 'source-critter-motion-v1') ||
    !_self.originalSocial ||
    !_self.originalSpellCasting ||
    !_self.originalSpellRuns ||
    _self.eyeCandyPool !== world.pool ||
    current.length !== policy.suppliers.length ||
    current.some((row, index) => row !== policy.suppliers[index])
  )
    throw new Error('NPC Source writer/presentation policy was superseded')
  const movement =
    _self.options.npcMotion?.profile === 'source-critter-motion-v1'
      ? _self._p_npcMovementAssets.find(row => row.actor === expected.actor)
      : undefined
  if (_self.options.npcMotion?.profile === 'source-critter-motion-v1' && !movement)
    throw new Error('NPC Source policy has no actual declared actor')
  const actual = {
    manager: _self.world.entityManager,
    maps: _self.maps,
    map: _self.map,
    player: _self.player,
    actor: movement?.actor ?? _self.npcMotionActor,
    motion: movement?.motion ?? _self.npcMotionOwner,
    inputs: movement?.inputs ?? _self.npcMotionInputs,
    scripts: _self.scripts,
    resources: _self.resources,
    references: _self.liveReferences,
    ownership: _self.ownership,
    social: _self.originalSocial,
    catalog: policy.catalog,
  }
  for (const key of Object.keys(actual) as (keyof typeof actual)[])
    if (actual[key] !== expected[key]) throw new Error('NPC Source policy belongs to another world supplier')
  OriginalConversationState.prototype.assertStockRefreshBindings.call(
    _self.originalSocial,
    policy.catalog,
    _self.map,
    _self.player,
  )
  // Travel rules are loaded source content. The retained PC profile refuses
  // map activation in prepareActivation and controlled-PC teleports in the
  // Script host before placement; data presence is not a travel writer.
  // These are the exact current Source allocation factories, not an inference
  // from the presently registered population. Their identities are retained.
  if (_self.itemBirths) {
    if (!_self.inventoryRecipeContent || !_self.itemTransactions)
      throw new Error('Source item factory lost its catalog')
    AuthorityItemBirths.prototype.assertBindings.call(
      _self.itemBirths,
      _self.ownership,
      _self.itemTransactions,
      _self.inventoryRecipeContent,
    )
    if (
      _self.inventoryRecipeContent.templates.some(
        row =>
          !['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Written', 'Generic'].includes(
            row.type,
          ),
      )
    )
      throw new Error('Source item factory admits a non-item family')
  }
  if (_self.containerBirths) {
    if (!_self.containerBirthContent || !_self.itemTransactions)
      throw new Error('Source Container factory lost its catalog')
    AuthorityContainerBirths.prototype.assertBindings.call(
      _self.containerBirths,
      _self.ownership,
      _self.itemTransactions,
      _self.containerBirthContent,
    )
  }
  if (_self.npcBirths && Object.getPrototypeOf(_self.npcBirths) !== AuthorityNpcBirths.prototype)
    throw new Error('Source NPC copy factory was replaced')
  if (_self.gold && Object.getPrototypeOf(_self.gold) !== AuthorityGold.prototype)
    throw new Error('Source Gold factory was replaced')
  return Object.freeze({
    profile: 'fresh-source-finite-scenery-goals-muted-v1',
    identity: policy.identity,
    soundPresentation: 'server-muted-v1',
  })
}

export function _m_refreshOriginalMapLighting(_self: AuthorityServer): boolean {
  const profileSpan = authorityProfile.begin('light', 'Map lighting')
  try {
    if (!_self.originalMapLighting) return false
    if (!_self.objectLights || !_self.calendar || !_self.groundSources)
      throw new Error('Original map lighting lost its world services')
    _self.originalMapLighting.assertWorld(_self.maps, _self.groundSources)
    const point = position(_self.player),
      colors = _self.originalMapLighting.colors(
        _self.mapId,
        [Math.floor(point[0] / Sector.Width), Math.floor(point[1] / Sector.Height)],
        _self.calendar.hour(),
      ),
      previous = _self.objectLights.readAmbient()
    if (colors.indoor === previous.indoor && colors.outdoor === previous.outdoor) return false
    const prepared = _self.objectLights.prepareAmbient(colors)
    let applied = false,
      published = false
    try {
      prepared.preflight()
      prepared.apply()
      applied = true
      prepared.publish()
      published = true
    } catch (error) {
      if (applied && !published) {
        prepared.preflightRollback()
        prepared.rollback()
      }
      throw error
    } finally {
      prepared.discard()
    }
    return true
  } finally {
    authorityProfile.end(profileSpan)
  }
}

export function _m_sourceScreenOffset(_self: AuthorityServer, actor: AuthorityEntity): readonly [number, number] | null {
  const attack = _self.sourceSpellWorld ? peekAuthorityOriginalSourceAttackPose(_self.sourceSpellWorld, actor) : null
  if (attack) return attack.screenOffset
  const animation = _self.sourceSpellWorld ? actorAnimationPose.call(_self.sourceSpellWorld, actor) : null
  if (animation) return animation.screenOffset
  if (_self.options.npcMotion?.profile === 'source-critter-motion-v1') {
    const row = _self._p_npcMovementAssetFor(actor)
    if (row) {
      const actual = npcWorldMotionFor.call(_self.sourceSpellWorld!, actor)
      if (actual !== row.motion) throw new Error('Declared NPC offset owner was replaced')
      return npcMotionOffset.call(row.motion, actor)
    }
  }
  if (_self.options.npcMotion && actor === _self.npcMotionActor) {
    const npc = _self.npcMotionOwner
    if (!npc) throw new Error('Selected source NPC offset lost its genuine owner')
    return npcMotionOffset.call(npc, actor)
  }
  const motion = _self.options.pcMotion ? _self.pcMotionOwner : null,
    pc = motion ? pcWalkOffset.call(motion, actor) : null
  return pc ?? _self.ais.get(actor.map.id!)?.originalScreenOffset(actor.sourcePath) ?? null
}

export function _m_preparePcMotionWorldCommit(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  pc: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>,
): PreparedAuthoritySpatialMoves {
  if (
    !_self.options.pcMotion ||
    !_self.pcMotionOwner ||
    !pc.motion ||
    !pc.currentAid ||
    !_self.objectLights ||
    !_self.liveReferences
  )
    throw new Error('Source PC frame requires its genuine motion/Aid/light/reference composition')
  const participants: PreparedAuthoritySpatialMoves[] = [pc.motion]
  try {
    const operations = pc.motion.movementOperations,
      registry = _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
      lightOperations = pc.motion.lightOperations.map(operation => {
        const prefix = operation.prefix
        if (operation.kind === 'offset')
          return Object.freeze({
            kind: 'offset' as const,
            actor: operation.actor,
            offset: operation.offset,
            ...(prefix ? { prefix } : {}),
          })
        if (operation.kind === 'move')
          return Object.freeze({
            kind: 'move' as const,
            actor: operation.actor,
            mapId: operation.mapId,
            location: operation.location,
            offset: operation.offset,
            ...(prefix ? { prefix } : {}),
          })
        throw new Error('Source PC frame cannot supply a non-motion light operation')
      })
    const lights = { references: _self.liveReferences, registry, draft, operations: lightOperations }
    const roster =
      (operations.length === 1 || operations.length === 0) && _self.spatialJournal
        ? captureAuthorityRosterVersion(_self.world.entityManager as unknown as Manager)
        : undefined
    const localLight =
      roster &&
      (operations.length === 0
        ? _self.objectLights.tryPrepareWalkWordFrame(lights, roster)
        : lightOperations[0]?.kind === 'move'
          ? _self.objectLights.tryPrepareWalkTileFrame(lights, roster)
          : _self.objectLights.tryPrepareWalkOffsetFrame(lights, roster))
    if (localLight) {
      participants.push(localLight)
      // A word-only center has no physical write. Local frames preserve
      // physical -> Ground -> Light -> AID, including reverse undo.
      if (operations.length)
        participants.splice(
          1,
          0,
          lightOperations[0]?.kind === 'move'
            ? _self.spatialJournal!.prepareWalkTile(operations[0]!, roster!)
            : _self.spatialJournal!.prepareWalkOffset(operations[0]!, roster!),
        )
    } else {
      if (_self.spatialJournal) participants.push(_self.spatialJournal.prepareMoves(operations))
      participants.push(pcWalkLightFrame.call(_self.objectLights, lights))
    }
    participants.push(pc.currentAid)
    const words = _self.eyeCandyPool?.prepareFinalizedWorld(draft)
    if (words) participants.push(words)
    return _self.guardPcWalkPublication(
      prepareAuthorityWorldCommit(participants, failure => {
        _self.worldFault = failure
      }),
    )
  } catch (error) {
    for (const participant of participants.reverse()) participant.discard()
    throw error
  }
}

export function _m_prepareActorAnimationWorldCommit(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  actor: PreparedAuthorityOriginalActorAnimation,
  overlayLightOperations: boolean,
  overlayWordOperations: boolean,
  pc?: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>,
): PreparedAuthoritySpatialMoves {
  const participants: PreparedAuthoritySpatialMoves[] = [...(pc?.motion ? [pc.motion] : []), actor]
  try {
    if (
      !_self.sourceSpellWorld ||
      !_self.actorAnimationAssets.length ||
      !_self.objectLights ||
      !_self.liveReferences ||
      !actor.wordOperations ||
      !overlayLightOperations ||
      actor.movementOperations.length ||
      actor.lightOperations.length
    )
      throw new Error('Actor rotation lost its canonical word/light composition')
    const tape = actorAnimationPoseOperations.call(_self.sourceSpellWorld, draft, actor)
    if (
      pc &&
      ((!pc.stationaryTurn && !pc.stationaryCleanup) ||
        !pc.motion ||
        !pc.currentAid ||
        tape.moves.length ||
        tape.lights.length ||
        (!pc.stationaryCleanup && (pc.motion.movementOperations.length || pc.motion.lightOperations.length)))
    )
      throw Error('Combined actor/PC turns require actual stationary turn or native cleanup owners')
    const pcMoves = pc?.motion?.movementOperations ?? [],
      pcLights = pc?.motion?.lightOperations ?? []
    for (const move of pcMoves)
      if (
        move.actor !== _self.player ||
        move.from.location[0] !== move.to.location[0] ||
        move.from.location[1] !== move.to.location[1] ||
        move.to.offset[0] !== 0 ||
        move.to.offset[1] !== 0
      )
        throw Error('Dialogue cleanup must retain the actual PC tile and center its own offset')
    for (const light of pcLights)
      if (light.actor !== _self.player || light.kind !== 'offset' || light.offset[0] !== 0 || light.offset[1] !== 0)
        throw Error('Dialogue cleanup must retain its exact PC light pose')
    const moves = [...pcMoves, ...tape.moves]
    if (moves.length) {
      if (!_self.spatialJournal) throw new Error('Actor pose lost its genuine Ground journal')
      participants.push(_self.spatialJournal.prepareMoves(moves))
    }
    participants.push(
      pcWalkLightFrame.call(_self.objectLights, {
        references: _self.liveReferences,
        registry: _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
        draft,
        operations: [...pcLights, ...tape.lights],
      }),
    )
    if (pc?.currentAid) participants.push(pc.currentAid)
    const words = _self.eyeCandyPool?.prepareFinalizedWorld(draft)
    if (words) participants.push(words)
    else if (overlayWordOperations) throw new Error('Actor rotation lost a pending overlay-word receipt')
    return _self.guardPcWalkPublication(
      prepareAuthorityWorldCommit(participants, failure => {
        _self.worldFault = failure
      }),
    )
  } catch (error) {
    const failures: unknown[] = [error]
    for (const participant of participants.reverse())
      try {
        participant.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Actor animation world preparation cleanup failed')
    throw error
  }
}

export function _m_prepareNpcMotionWorldCommit(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  bundle: PreparedNpcMovementWorld,
  overlayLightOperations: boolean,
  overlayWordOperations: boolean,
): PreparedAuthoritySpatialMoves {
  if (
    !_self.options.npcMotion ||
    !_self.objectLights ||
    !_self.liveReferences ||
    bundle.rows.length < 1 ||
    bundle.rows.length > 128
  )
    throw new Error('Source NPC frame requires its complete genuine motion/light/reference composition')
  const participants: PreparedAuthoritySpatialMoves[] = [],
    operations: AuthoritySpatialMove[] = [],
    lightOperations: ObjectLightSourceFrameOperation[] = [],
    seen = new Set<AuthorityEntity>()
  try {
    const captures = _self.sourceSpellWorld
      ? prepareAuthorityOriginalNpcRunCaptureFinalizedWorld(_self.sourceSpellWorld, draft)
      : undefined
    if (captures) participants.push(captures)
    for (const row of bundle.rows) {
      if (seen.has(row.actor)) throw new Error('Source NPC frame repeated an actor owner')
      seen.add(row.actor)
      if (_self.options.npcMotion.profile === 'source-critter-motion-v1') {
        const asset = _self._p_npcMovementAssetFor(row.actor),
          runtime = _self._p_npcMovementRuntime.find(actual => actual.actor === row.actor)
        if (
          !asset ||
          asset.motion !== row.motionOwner ||
          row.queueOwner !== (runtime?.queue ?? null) ||
          row.routeOwner !== (runtime?.route ?? null)
        )
          throw new Error('Source NPC frame lost its declared actor factory')
      } else if (
        row.actor !== _self.npcMotionActor ||
        row.motionOwner !== _self.npcMotionOwner ||
        row.queueOwner !== (_self.npcRunQueue ?? null) ||
        row.routeOwner !== (_self.npcRunRoute ?? null)
      )
        throw new Error('Selected Source NPC frame owner was replaced')
      for (const work of [row.queue, row.route, row.motion]) if (work) participants.push(work)
      for (const move of row.motion?.movementOperations ?? []) {
        if (move.actor !== row.actor) throw new Error('Source NPC frame supplied another actor movement')
        operations.push(move)
      }
      for (const operation of row.motion?.lightOperations ?? []) {
        if (operation.actor !== row.actor) throw new Error('Source NPC frame supplied another actor light pose')
        if (operation.kind === 'offset')
          lightOperations.push(
            Object.freeze({ kind: 'offset' as const, actor: operation.actor, offset: operation.offset }),
          )
        else if (operation.kind === 'move')
          lightOperations.push(
            Object.freeze({
              kind: 'move' as const,
              actor: operation.actor,
              mapId: operation.mapId,
              location: operation.location,
              offset: operation.offset,
            }),
          )
        else throw new Error('Source NPC frame cannot supply a non-motion light operation')
      }
    }
    if (!overlayLightOperations) {
      // Every genuine native word setter invalidates the overlay-light prefix.
      // With none, compose only queue/control and the one Pool clock receipt.
      if (operations.length || lightOperations.length)
        throw new Error('Source NPC no-overlay frame cannot contain pose or current-word writes')
      if (overlayWordOperations) {
        const words = _self.eyeCandyPool?.prepareFinalizedWorld(draft)
        if (!words) throw new Error('Source NPC clock-only Pool receipt is unavailable')
        participants.push(words)
      }
    } else {
      if (_self.spatialJournal && operations.length) {
        const ground = _self.spatialJournal.prepareMoves(operations)
        participants.push(ground)
        for (const row of bundle.rows)
          if (row.routeOwner) bindAuthorityOriginalNpcRoutePlanningGroundRewind(row.routeOwner, draft, ground)
      }
      participants.push(
        pcWalkLightFrame.call(_self.objectLights, {
          references: _self.liveReferences,
          registry: _self.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
          draft,
          operations: lightOperations,
        }),
      )
      const words = _self.eyeCandyPool?.prepareFinalizedWorld(draft)
      if (words) participants.push(words)
    }
    const common = prepareAuthorityWorldCommit(participants, failure => {
      _self.worldFault = failure
    })
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => common.preflightApply(),
      apply: () => common.apply(),
      preflightRollback: () => common.preflightRollback(),
      rollback: () => common.rollback(),
      discard: () => common.discard(),
      publish: () => {
        try {
          common.publish()
        } catch (failure) {
          let detail = 'unavailable publication failure'
          try {
            detail = errorMessage(failure).slice(0, 1024)
          } catch {}
          _self.worldFault ??= Object.assign(new Error('Source NPC motion publication failed: ' + detail), {
            code: 'NPC_MOTION_PUBLICATION_FAILED',
          })
          throw _self.worldFault
        }
      },
    })
  } catch (error) {
    const failures: unknown[] = [error]
    for (const work of participants.reverse())
      try {
        work.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Source NPC common frame preparation cleanup failed')
    throw error
  }
}

export function _m_prepareNpcPickupRequestWorldCommit(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  bundle: PreparedNpcMovementWorld,
  value: AuthorityItemFinalCandidate,
  plan: AuthorityItemSpatialPlan,
): PreparedAuthoritySpatialMoves {
  if (!_self.sourceSpellWorld || !_self.liveReferences || !_self.itemTransactions || !_self.objectLights)
    throw new Error('NPC pickup mixed world services are unavailable')
  const candidate = readAuthorityItemFinalCandidate(value, _self.itemTransactions),
    registry = candidate.entityRegistry,
    world = _self.sourceSpellWorld,
    operations: AuthoritySpatialMove[] = [],
    lights: ObjectLightPopulationOperation[] = [],
    children: PreparedAuthoritySpatialMoves[] = [],
    placements = new Map<AuthorityEntity, AuthoritySpatialPose>()
  let joined: ReturnType<typeof prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld>,
    references: PreparedRuntimeReferences | undefined,
    universe: ReturnType<typeof captureAuthorityReferenceUniverse> | undefined,
    links: ReturnType<AuthoritySpatialJournal['prepareItems']> | undefined,
    linksDelegated = false
  try {
    withAuthorityOriginalNpcRunCaptureSuppliers(world, draft, supplierReview => {
      universe = _self.captureReferenceUniverse(
        { itemCandidate: { transactions: _self.itemTransactions!, value } },
        supplierReview,
      )
    })
    if (!universe) throw new Error('Actual captured NPC reference universe was not prepared')
    joined = prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(
      world,
      draft,
      registry,
      universe,
      candidate.registration,
    )
    references = joined?.references ?? _self.liveReferences.prepareUniverse(registry, universe, candidate.registration)
    const actualReferences = references,
      review = npcCapturedReviewScope(
        new NpcCapturedWeakRef(world),
        new NpcCapturedWeakRef(draft),
        new NpcCapturedWeakRef(actualReferences),
        !!joined,
      )
    return review(() => {
      for (const row of bundle.rows) {
        for (const child of [row.queue, row.route, row.motion]) if (child) children.push(child)
        for (const operation of row.motion?.movementOperations ?? []) {
          if (operation.actor !== row.actor) throw new Error('NPC pickup cleanup supplied another actor movement')
          if (
            !same([...operation.from.location] as Position, [...operation.to.location] as Position) &&
            _self.ai?.isReserved([...operation.to.location] as Position)
          )
            throw new Error('NPC pickup cleanup crossing conflicts with AI reservation')
          operations.push(operation)
          placements.set(operation.actor, operation.to)
        }
        for (const operation of row.motion?.lightOperations ?? []) {
          if (operation.actor !== row.actor) throw new Error('NPC pickup cleanup supplied another light actor')
          if (operation.kind === 'offset')
            lights.push(Object.freeze({ kind: 'offset', actor: operation.actor, offset: operation.offset }))
          else if (operation.kind === 'move')
            lights.push(
              Object.freeze({
                kind: 'move',
                actor: operation.actor,
                mapId: operation.mapId,
                location: operation.location,
                offset: operation.offset,
              }),
            )
          else throw new Error('NPC pickup cleanup supplied a non-motion light operation')
        }
      }
      links = _self.spatialJournal?.prepareItems(
        plan,
        { allocations: actualReferences.allocations, registry },
        operations,
      )
      if (links)
        for (const row of bundle.rows)
          if (row.routeOwner) bindAuthorityOriginalNpcRoutePlanningGroundRewind(row.routeOwner, draft, links)
      const options: NonNullable<Parameters<AuthorityServer['prepareReferenceWorldCommit']>[2]> = {
        registration: candidate.registration,
        npcPickupRequest: { referenceParticipant: joined?.participant ?? actualReferences, children, review },
        itemCandidate: { transactions: _self.itemTransactions!, value, draft },
        ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, _self.itemTransactions!, {
          draft,
          engine: _self.scripts.engine,
          ownership: _self.ownership,
        }),
        seedContext: { draft },
        spellDraft: draft,
        placements,
        lightOperations: lights,
        operations: [...plan.operations, ...operations.map(movement => ({ kind: 'move' as const, movement }))],
        unavailable: plan.unavailable,
        ...(links ? { links } : {}),
      }
      linksDelegated = true
      return _self.prepareReferenceWorldCommit(actualReferences, registry, options)
    })
  } catch (error) {
    const failures: unknown[] = [error]
    if (links && !linksDelegated)
      try {
        links.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    try {
      if (joined) joined.participant.discard()
      else if (references) references.discard()
      else universe?.dispose()
    } catch (cleanup) {
      failures.push(cleanup)
    }
    if (failures.length > 1) throw new AggregateError(failures, 'NPC pickup mixed world preparation cleanup failed')
    throw error
  }
}

export function _m_prepareNativeProjectileWorldCommit(_self: AuthorityServer, 
  draft: ScriptTransactionDraft,
  value: AuthorityItemFinalCandidate,
  grant: AuthorityOriginalProjectileRegistration,
  plan: ReturnType<typeof readAuthorityProjectileWorldPlan> & {},
) {
  if (!_self.sourceSpellWorld || !_self.itemTransactions || !_self.liveReferences)
    throw Error('Actual Native projectile World services required')
  const world = _self.sourceSpellWorld,
    transactions = _self.itemTransactions,
    candidate = readAuthorityItemFinalCandidate(value, transactions),
    delivery = prepareAuthorityProjectileWorldDelivery(transactions, world, grant, draft, value)
  let references: PreparedRuntimeReferences | undefined,
    links: PreparedSourceGroundOrder | undefined,
    bindings: ReturnType<typeof prepareAuthorityOriginalProjectileBindings> | undefined,
    derived: PreparedAuthoritySpatialMoves | undefined,
    core: PreparedAuthoritySpatialMoves | undefined
  const universe = _self.captureReferenceUniverse({ itemCandidate: { transactions, value } })
  try {
    references = _self.liveReferences.prepareUniverse(candidate.entityRegistry, universe, candidate.registration)
    if (!_self.spatialJournal) throw Error('Actual projectile Ground journal required')
    links = _self.spatialJournal.prepareItems(
      plan,
      { allocations: references.allocations, registry: candidate.entityRegistry },
      [],
    )
    bindings = prepareAuthorityOriginalProjectileBindings(world, grant, draft, references, links)
    derived = _self.prepareReferenceWorldCommit(references, candidate.entityRegistry, {
      registration: candidate.registration,
      itemCandidate: { transactions, value, draft },
      ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, transactions, {
        draft,
        engine: _self.scripts!.engine,
        ownership: _self.ownership,
      }),
      seedContext: { draft },
      operations: plan.operations,
      lightFlagsAt: plan.lightFlagsAt,
      unavailable: plan.unavailable,
      spellDraft: draft,
      links,
    })
    core = prepareAuthorityOriginalAnimationFinalizedWorld(world, draft)
    if (!core) throw Error('Actual Native/common projectile receipt required')
    return _self.guardPcWalkPublication(
      prepareAuthorityWorldCommit([core, delivery, derived, bindings], failure => {
        _self.worldFault = failure
      }),
    )
  } catch (error) {
    const failures: unknown[] = [error]
    for (const work of [bindings, derived, links, core, delivery])
      try {
        work?.discard()
      } catch (cause) {
        failures.push(cause)
      }
    try {
      references?.discard()
    } catch (cause) {
      failures.push(cause)
    }
    try {
      universe.dispose()
    } catch (cause) {
      failures.push(cause)
    }
    if (failures.length > 1) throw new AggregateError(failures, 'Native projectile World preparation cleanup failed')
    throw error
  }
}

export function _m_prepareReferenceWorldCommit(_self: AuthorityServer, 
  references: PreparedRuntimeReferences,
  registry: ReadonlyMap<string, Entity>,
  options: {
    registration?: ReturnType<Manager['prepareStagedEntities']>
    links?: PreparedAuthoritySpatialMoves
    operations?: readonly (
      | AuthorityItemSpatialOperation
      | { readonly kind: 'move'; readonly movement: AuthoritySpatialMove }
    )[]
    unavailable?: readonly unknown[]
    lightOperations?: readonly ObjectLightPopulationOperation[]
    lightFlagsAt?: readonly Readonly<{ index: number; operation: ObjectLightPopulationOperation }>[]
    seedContext?: NonNullable<Parameters<AuthorityObjectLightSeeds['capture']>[1]>
    spellDraft?: ScriptTransactionDraft
    spellRestore?: readonly PreparedScriptParticipant[]
    placements?: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>
    restore?: unknown
    /** Saved Ammo metadata has its own outer physical participant. */
    ammoRestore?: true
    /** Full checkpoint source binding already belongs to spellRestore. */
    sourceRestore?: true
    /** Actor cleanup validates the still-current light/reference population. */
    sourceBeforeReferences?: readonly PreparedAuthoritySpatialMoves[]
    /** Genuine restore owners install after References, before derived readers. */
    sourceBeforeDerived?: readonly PreparedAuthoritySpatialMoves[]
    /** Exact Ownership participant paired with this runtime registration. */
    ownershipFlags?: OwnershipTerrainFlags
    /** Sealed exact draft, including allocation-free inventory writes. */
    itemCandidate?: {
      readonly transactions: AuthorityItemTransactions
      readonly value: AuthorityItemFinalCandidate
      readonly draft: ScriptTransactionDraft
    }
    sourceRegistrationPrefix?: AuthorityOriginalSourceRegistrationPrefix
    pcCorpse?: AuthorityOriginalPcCorpse
    npcCorpse?: AuthorityOriginalNpcCorpse
    npcDestruction?: AuthorityOriginalNpcDestruction
    registrationReview?: NpcCapturedReview
    registrationReference?: PreparedAuthoritySpatialMoves
    npcPickupRequest?: {
      readonly referenceParticipant: PreparedAuthoritySpatialMoves
      readonly children: readonly PreparedAuthoritySpatialMoves[]
      readonly review: NpcCapturedReview
    }
    npcEquipmentFlags?: readonly (
      | import('../AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue
      | import('../AuthorityOriginalNpcRouteWorld').PreparedAuthorityOriginalNpcRouteRead
    )[]
    npcPickupEffect?: readonly import('../AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue[]
    pcMotion?: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>
  } = {},
): PreparedAuthoritySpatialMoves {
  const referenceParticipant =
      options.registrationReference ?? options.npcPickupRequest?.referenceParticipant ?? references,
    participants: PreparedAuthoritySpatialMoves[] = options.npcPickupRequest
      ? [referenceParticipant, ...options.npcPickupRequest.children, ...(options.sourceBeforeDerived ?? [])]
      : [
          ...(options.npcEquipmentFlags ?? []),
          ...(options.npcPickupEffect ?? []),
          ...(options.pcMotion?.motion ? [options.pcMotion.motion] : []),
          ...(options.sourceBeforeReferences ?? []),
          referenceParticipant,
          ...(options.sourceBeforeDerived ?? []),
        ]
  let ammoWorld: PreparedAuthorityAmmoRestore | undefined,
    ammoInstalled = false,
    ammoPublished = false
  let sourceRegistration: ReturnType<AuthorityOriginalSpellWorld['prepareRegistration']> | undefined
  let sourceItemFlags: ReturnType<AuthorityOriginalSpellWorld['prepareItemFlagsFinalizedWorld']>
  let corpseWords: PreparedAuthoritySpatialMoves | undefined
  if (options.links) participants.push(options.links)
  try {
    if (_self.ammunition && !options.ammoRestore && options.seedContext?.ownershipUniverse) {
      if (!options.registration || !options.ownershipFlags)
        throw new Error('Ammo copied world requires the actual common registration and physical Ownership receipt')
      ammoWorld = _self.ammunition.prepareCurrentWorld({
        registration: options.registration,
        registry,
        ownership: options.ownershipFlags,
        references: references.allocations,
        universe: options.seedContext.ownershipUniverse,
        ...(options.seedContext.npcOwnershipUniverse
          ? { npcOwnershipUniverse: options.seedContext.npcOwnershipUniverse }
          : {}),
      })
      const selected = ammoWorld
      participants.unshift(
        Object.freeze({
          preflightApply: () => selected.preflight?.(false),
          apply: () => {
            selected.apply()
            ammoInstalled = true
          },
          preflightRollback: () => selected.preflight?.(ammoInstalled),
          rollback: () => {
            selected.rollback()
            ammoInstalled = false
          },
          publish: () => {
            try {
              selected.publish()
            } finally {
              ammoPublished = true
            }
          },
          discard: () => {
            if (!ammoPublished) selected.discard()
          },
        }),
      )
    }
    if (options.pcMotion && (!_self.objectLights || !options.spellDraft))
      throw new Error('Source PC motion requires one common light/Aid draft')
    if (_self.objectLights) {
      if (!_self.objectLightSeeds || !_self.liveReferences)
        throw new Error('Object-light population services are unavailable')
      if (options.unavailable?.length)
        throw new Error('Object-light population requires the actual supported item operation sequence')
      const poses = new Map<AuthorityEntity, AuthoritySpatialPose>()
      for (const operation of options.operations ?? []) {
        const actor = operation.kind === 'move' ? operation.movement.actor : operation.actor,
          to = operation.kind === 'move' ? operation.movement.to : operation.to
        poses.set(actor, to)
      }
      for (const [actor, pose] of options.placements ?? []) poses.set(actor, pose)
      const bindings = readAuthorityRuntimeReferenceCandidate(
        references.allocations,
        _self.liveReferences,
        _self.world.entityManager as unknown as Manager,
        registry,
      ).flatMap(({ row, actor }) => {
        if (!row.active || !actor) return []
        const pose = poses.get(actor) ?? {
          map: actor.map,
          location: position(actor),
          offset: _self.sourceScreenOffset(actor) ?? ([actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0] as const),
        }
        return [
          {
            actor,
            seed: _self.objectLightSeeds!.capture(actor, {
              ...options.seedContext,
              allocations: references.allocations,
              registry,
              ...(options.registration ? { registration: options.registration } : {}),
            }),
            initialRenderWord: 0,
            mapId: pose.map.id!,
            location: pose.location,
            offset: pose.offset,
          },
        ]
      })
      const byActor = new Map(bindings.map(binding => [binding.actor, binding]))
      let modernBirthAdmission = false
      for (const operation of options.operations ?? [])
        if (operation.kind === 'birth') {
          const binding = byActor.get(operation.actor)
          if (
            !binding ||
            readAuthorityObjectLightSeed(binding.seed, {
              actor: operation.actor,
              manager: _self.world.entityManager as unknown as Manager,
              references: _self.liveReferences,
              registry,
              allocations: references.allocations,
              registration: options.registration,
              phase: 'before',
            }).seed.provenance !== 'owned-five-slots'
          ) {
            throw new Error('Compatibility object birth requires its explicitly authored owned five-slot policy')
          }
          // The owned producer's modern birth admits fields only. It does not
          // infer the native world-entry call or synchronize a held Gold item.
          modernBirthAdmission = true
        }
      const orderedLights: ObjectLightPopulationOperation[] = [],
        operations = options.operations ?? [],
        flagsAt = new Map<number, ObjectLightPopulationOperation[]>()
      for (const row of options.lightFlagsAt ?? []) {
        if (!Number.isSafeInteger(row.index) || row.index < 0 || row.index > operations.length)
          throw new Error('Object Off operation index is outside its producer sequence')
        const flags = flagsAt.get(row.index) ?? []
        flags.push(row.operation)
        flagsAt.set(row.index, flags)
      }
      for (let index = 0; index <= operations.length; index++) {
        orderedLights.push(...(flagsAt.get(index) ?? []))
        if (index < operations.length)
          orderedLights.push(...objectLightOperations([operations[index]!], { modernBirthAdmission }))
      }
      participants.push(
        _self.objectLights.preparePopulation({
          references: _self.liveReferences,
          allocations: references.allocations,
          registry,
          ...(options.registration ? { registration: options.registration } : {}),
          bindings,
          ...(options.spellDraft ? { draft: options.spellDraft } : {}),
          operations: [...orderedLights, ...(options.lightOperations ?? [])],
          ...(options.restore === undefined ? {} : { restore: options.restore }),
        }),
      )
    }
    if (options.pcMotion?.currentAid) participants.push(options.pcMotion.currentAid)
    // Prepare the source binding after the light candidate has captured the
    // current pose. Its early bindings install after genuine references,
    // before links/lights; semantic owners follow the derived light prefix.
    // Consume-only ItemTransactions uses genuine unchanged registration and
    // MUST bypass this quiescent path when its source draft receipts exist.
    if (options.npcDestruction) {
      if (
        !options.spellDraft ||
        !_self.eyeCandyPool ||
        !_self.sourceSpellWorld ||
        options.pcCorpse ||
        options.npcCorpse
      )
        throw Error('Direct NPC world requires one actual lifetime/Pool draft')
      _self.eyeCandyPool.adoptNpcDestructionLifecycles(
        options.npcDestruction,
        _self.sourceSpellWorld,
        options.spellDraft,
      )
      corpseWords = _self.eyeCandyPool.prepareFinalizedWorld(options.spellDraft)
    }
    if (options.pcCorpse || options.npcCorpse) {
      if (
        !options.spellDraft ||
        !_self.eyeCandyPool ||
        !_self.sourceSpellWorld ||
        (options.pcCorpse && options.npcCorpse)
      )
        throw Error('Corpse world requires one actual Pool draft')
      if (options.pcCorpse)
        _self.eyeCandyPool.adoptPcCorpseLifecycle(options.pcCorpse, _self.sourceSpellWorld, options.spellDraft)
      else _self.eyeCandyPool.adoptNpcCorpseLifecycle(options.npcCorpse!, _self.sourceSpellWorld, options.spellDraft)
      corpseWords = _self.eyeCandyPool.prepareFinalizedWorld(options.spellDraft)
    }
    if (
      _self.sourceSpellWorld &&
      !options.sourceRestore &&
      registry !== (_self.world.entityManager as unknown as Manager).entities
    ) {
      if (!options.registration) throw new Error('Source registry change requires genuine registration')
      const sourceDraft = options.spellDraft ?? options.itemCandidate?.draft
      const sourceContext = {
        references,
        registry,
        registration: options.registration,
        ...(options.pcCorpse ? { pcCorpse: options.pcCorpse } : {}),
        ...(options.npcCorpse ? { npcCorpse: options.npcCorpse } : {}),
        ...(options.npcDestruction ? { npcDestruction: options.npcDestruction } : {}),
        ...(sourceDraft ? { draft: sourceDraft } : {}),
        ...(options.ownershipFlags ? { ownershipFlags: options.ownershipFlags } : {}),
      }
      sourceRegistration = options.sourceRegistrationPrefix
        ? _self.sourceSpellWorld.prepareRegistration(sourceContext, options.sourceRegistrationPrefix)
        : _self.sourceSpellWorld.prepareRegistration(sourceContext)
      participants.splice(
        participants.indexOf(referenceParticipant) + 1,
        0,
        ...(sourceRegistration.beforeDerived ?? []),
      )
      participants.push(...sourceRegistration.participants)
    } else if (_self.sourceSpellWorld && !options.sourceRestore && options.itemCandidate) {
      sourceItemFlags = _self.sourceSpellWorld.prepareItemFlagsFinalizedWorld({
        ...options.itemCandidate,
        allocations: references.allocations,
        registry,
      })
      if (sourceItemFlags) participants.splice(participants.indexOf(referenceParticipant) + 1, 0, sourceItemFlags)
    }
    // Pool installation follows physical item changes and the common
    // reference/light prefix. Its undo must run before that prefix rewinds.
    const spellRuns =
      options.spellDraft && _self.originalSpellRuns?.prepareFinalizedWorld(options.spellDraft, references, registry)
    if (spellRuns) participants.push(spellRuns)
    const overlayWords =
      corpseWords ?? (options.spellDraft && _self.eyeCandyPool?.prepareFinalizedWorld(options.spellDraft))
    if (overlayWords) participants.push(overlayWords)
    for (const participant of options.spellRestore ?? [])
      participants.push({
        preflightApply: () => participant.preflightApply?.(),
        apply: () => participant.apply(),
        preflightRollback: () => participant.preflightRollback?.(),
        rollback: () => participant.rollback(),
        publish: () => participant.publish?.(),
        discard: () => participant.discard?.(),
      })
    if (_self.ammunition) {
      const owner = _self.ammunition
      participants.push(
        Object.freeze({
          preflightApply: () => readAuthorityAmmoOwnerIdentity(owner, _self.ownership),
          apply: () => {
            activateAuthorityAmmoReferences(owner)
            owner.validateCurrent()
          },
          preflightRollback: () => {},
          rollback: () => {},
          publish: () => {},
          discard: () => {},
        }),
      )
    }
    const review = options.registrationReview ?? options.npcPickupRequest?.review,
      reviewed = review
        ? participants.map(work =>
            work === referenceParticipant
              ? work
              : options.registrationReview
                ? npcRegisteredDerivedParticipant(review, work)
                : npcCapturedDerivedParticipant(review, work),
          )
        : participants,
      common = _self.guardPcWalkPublication(
        prepareAuthorityWorldCommit(reviewed, failure => {
          _self.worldFault = failure
        }),
      )
    const binding = sourceRegistration ?? sourceItemFlags
    if (!binding) return common
    // common.rollback discards derived participants BEFORE outer item/NPC
    // registration rewind. Retain the source quarantine until the host's
    // later outer discard callback, after that rewind has really completed.
    let undone = false
    return Object.freeze({
      rollbackBarrier: true,
      preflightApply: () => common.preflightApply(),
      apply: () => common.apply(),
      preflightRollback: () => common.preflightRollback(),
      rollback: () => {
        common.rollback()
        undone = true
      },
      publish: () => {
        common.publish()
        if (options.registrationReview) options.registrationReview(() => binding.discard())
        else binding.discard()
      },
      discard: () => {
        common.discard()
        if (undone)
          try {
            if (review) review(() => binding.rollbackComplete())
            else binding.rollbackComplete()
            undone = false
          } catch (failure) {
            // This tail is outside the inner WorldCommit undo barrier. A
            // refused outer rewind is an authoritative host fault as well.
            let detail = 'unavailable rollback failure'
            try {
              detail = errorMessage(failure).slice(0, 2048)
            } catch {
              /* non-coercible failure */
            }
            _self.worldFault ??= Object.assign(new Error(`Source binding rollback completion failed: ${detail}`), {
              code: 'WORLD_DERIVED_ROLLBACK_FAILED',
            })
            throw _self.worldFault
          }
        if (options.registrationReview) options.registrationReview(() => binding.discard())
        else binding.discard()
      },
    })
  } catch (error) {
    // The caller retains the reference participant until this composition
    // succeeds. Release only derived participants acquired here.
    if (options.registrationReview) {
      const failures: unknown[] = [error]
      for (const participant of participants.filter(value => value !== referenceParticipant).reverse())
        try {
          participant.discard()
        } catch (cleanup) {
          failures.push(cleanup)
        }
      if (sourceRegistration)
        try {
          sourceRegistration.discard()
        } catch (cleanup) {
          failures.push(cleanup)
        }
      if (failures.length > 1)
        throw new AggregateError(failures, 'Registered NPC preparation and independent derived cleanup failed')
      throw error
    }
    for (const participant of participants.filter(value => value !== referenceParticipant).reverse())
      participant.discard()
    corpseWords?.discard()
    throw error
  }
}

export function _m_prepareMovementCommit(_self: AuthorityServer, 
  operations: readonly AuthoritySpatialMove[],
  playerPlacement?: PreparedPartyPlacement,
): PreparedAuthoritySpatialMoves {
  const participants: PreparedAuthoritySpatialMoves[] = []
  try {
    if (_self.spatialJournal)
      participants.push(
        playerPlacement && operations.length === 1
          ? _self.spatialJournal.preparePlayerStep(operations[0]!, playerPlacement)
          : _self.spatialJournal.prepareMoves(operations),
      )
    if (_self.objectLights) {
      // One AI tick can cross several centers and emit several offset frames.
      // The journal retains that complete ordered path. Light membership is
      // installed once per actor, at its final committed pose.
      const moves = new Map<AuthorityEntity, Parameters<AuthorityObjectLights['prepareMoves']>[0][number]>()
      for (const operation of operations) {
        const previous = moves.get(operation.actor),
          offsetOnly =
            operation.from.map === operation.to.map && same([...operation.from.location], [...operation.to.location])
        moves.set(operation.actor, {
          actor: operation.actor,
          mapId: operation.to.map.id!,
          location: operation.to.location,
          offset: operation.to.offset,
          offsetOnly: offsetOnly && (previous?.offsetOnly ?? true),
        })
      }
      participants.push(_self.objectLights.prepareMoves([...moves.values()]))
    }
    return prepareAuthorityWorldCommit(participants, failure => {
      _self.worldFault = failure
    })
  } catch (error) {
    for (const participant of participants.reverse()) participant.discard()
    throw error
  }
}

export function _m_originalLoadedObjectsAt(_self: AuthorityServer, mapId: string, location: Position): readonly AuthorityEntity[] {
  const queries = _self.staticReferenceQueries,
    references = _self.liveReferences
  if (!queries || !references)
    throw new OriginalNearUnsupportedError(null, 'Original loaded order is not initialized')
  if (mapId !== _self.mapId || _self.maps.get(mapId) !== _self.map || _self.map.id !== mapId)
    throw new OriginalNearUnsupportedError(null, 'Original loaded query requires the active canonical map')
  // Native LOCATION stores original x/y; runtime coordinates transpose once.
  // The ordinary mask excludes Off/Destroyed before any execution resolution.
  const query = queries.queryLocation({ low: location[1], high: location[0] }, 0x3ffff)
  try {
    return queries.handles(query).map(handle => {
      const actor = references.resolve(handle)?.entity
      if (!actor) throw new OriginalNearUnsupportedError(null, 'Loaded source object has no execution allocation')
      return actor
    })
  } finally {
    queries.cleanupQuery(query)
  }
}

export function _m_prepareRegisteredNpcWorld(_self: AuthorityServer, 
  world: PreparedNpcBirthWorld,
  registration: ReturnType<Manager['prepareStagedEntities']>,
  ownershipFlags?: OwnershipTerrainFlags,
): PreparedAuthoritySpatialMoves {
  const source = _self.sourceSpellWorld,
    owner = _self.liveReferences,
    manager = _self.world.entityManager as unknown as Manager
  if (!source || !owner || !_self.referenceInitial)
    throw new Error('Registered NPC world requires the actual Source/reference owners')
  const registry = registration.entityRegistry,
    prefix = prepareAuthorityOriginalSourceRegistrationPrefix(source, registration, registry)
  let universe: ReturnType<typeof captureAuthorityRegisteredReferenceUniverse> | undefined,
    references: PreparedRuntimeReferences | undefined,
    common: PreparedAuthoritySpatialMoves | undefined,
    links: PreparedAuthoritySpatialMoves | undefined,
    linksDelegated = false
  try {
    withAuthorityOriginalSourceRegistrationSuppliers(source, prefix, (_operation, supplierReview) => {
      completeAuthorityOriginalSourceRegistrationPrefix(source, prefix)
      universe = captureAuthorityRegisteredReferenceUniverseNative(
        {
          initial: _self.referenceInitial!,
          registration,
          ownershipUniverse: world.universe,
          ...(_self.npcBirths ? { npcBirths: _self.npcBirths } : {}),
          ...(_self.itemBirths ? { itemBirths: _self.itemBirths } : {}),
          ...(_self.projectileBirths ? { projectileBirths: _self.projectileBirths } : {}),
          ...(_self.bloodBirths ? { bloodBirths: _self.bloodBirths } : {}),
          ...(_self.containerBirths ? { containerBirths: _self.containerBirths } : {}),
          ...(_self.gold ? { gold: _self.gold } : {}),
        },
        supplierReview,
      )
      references = prepareAuthorityRuntimeReferenceRegistrationUniverse(
        owner,
        registry,
        universe,
        registration,
        supplierReview,
      )
    })
    const prepared = references!
    withAuthorityOriginalSourceRegistrationSuppliers(source, prefix, () =>
      bindAuthorityOriginalSourceRegistrationReferences(source, prefix, prepared),
    )
    const review = npcRegisteredReviewScope(
      new NpcCapturedWeakRef(source),
      new NpcCapturedWeakRef(owner),
      new NpcCapturedWeakRef(prepared),
      prefix,
    )
    // Keep Reference native phase metadata through the outer Manager,
    // Ownership, Sector and Script rewind. Inner common discard is earlier.
    const referenceParticipant = npcRegisteredReferenceParticipant(prepared, review)
    const plan = review(() =>
      readAuthorityNpcSpatialPlan(
        world.spatialPlan,
        { references: owner, allocations: prepared.allocations, manager, registry },
        body => reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier(owner, prepared, body),
      ),
    )
    if (_self.spatialJournal)
      review(() => {
        links = _self.spatialJournal!.prepare(plan.operations, {
          allocations: prepared.allocations,
          registry,
          selectedRegistration: registration,
        })
      })
    review(() => {
      common = _self.prepareReferenceWorldCommit(prepared, registry, {
        registration,
        ...(ownershipFlags ? { ownershipFlags } : {}),
        sourceRegistrationPrefix: prefix,
        registrationReview: review,
        registrationReference: referenceParticipant,
        operations: plan.operations,
        seedContext: { ownershipUniverse: world.universe, npcOwnershipUniverse: world.universe },
        ...(links ? { links } : {}),
      })
      linksDelegated = true
    })
    return npcRegisteredFinalizedWorld(new NpcCapturedWeakRef(source), prefix, prepared, common!)
  } catch (error) {
    const failures: unknown[] = [error]
    if (common)
      try {
        common.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    else if (links && !linksDelegated)
      try {
        links.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (references)
      try {
        references.discard()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    else if (universe)
      try {
        universe.dispose()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    try {
      disposeAuthorityOriginalSourceRegistrationPrefix(source, prefix)
    } catch (cleanup) {
      failures.push(cleanup)
    }
    if (failures.length === 1) throw error
    throw new AggregateError(failures, 'Registered NPC world preparation and cleanup failed')
  }
}

export function _m_captureReferenceUniverse(_self: AuthorityServer, 
  options: Omit<
    Parameters<typeof captureAuthorityReferenceUniverse>[0],
    'initial' | 'npcBirths' | 'itemBirths' | 'containerBirths' | 'projectileBirths' | 'bloodBirths' | 'gold'
  > = {},
  supplierReview?: Parameters<typeof captureAuthorityReferenceUniverse>[1],
) {
  if (!_self.referenceInitial) throw new Error('Initial object-reference allocations are unavailable')
  return captureAuthorityReferenceUniverse(
    {
      initial: _self.referenceInitial,
      ...options,
      ...(_self.npcBirths ? { npcBirths: _self.npcBirths } : {}),
      ...(_self.itemBirths ? { itemBirths: _self.itemBirths } : {}),
      ...(_self.projectileBirths ? { projectileBirths: _self.projectileBirths } : {}),
      ...(_self.bloodBirths ? { bloodBirths: _self.bloodBirths } : {}),
      ...(_self.containerBirths ? { containerBirths: _self.containerBirths } : {}),
      ...(_self.gold ? { gold: _self.gold } : {}),
    },
    supplierReview,
  )
}

export function _m_campaignServices(_self: AuthorityServer): Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'> {
  const character = (id: string, draft: import('../../../shared/scripting/ScriptApi').ScriptTransactionDraft) => {
    if (!_self.originalCampaign || !_self.originalSocial || id !== _self.player.id || _self.stopped)
      throw new Error('Original campaign character is unavailable')
    return _self.originalSocial.campaignPrimaryStats(draft)
  }
  return {
    dateTime: draft => {
      if (!_self.calendar) throw new Error('Original campaign calendar is unavailable')
      return _self.calendar.dateTimeAt(draft.gameClockMs())
    },
    awardQuestExperience: (id, questId, amount, completed, draft) => {
      character(id, draft)
      if (
        !_self.combat.alive(id) ||
        _self.player.combatLife === 'dead' ||
        _self.originalCampaign!.definition.quests.find(quest => quest.id === questId)?.experience !== amount
      )
        throw new Error('Unreviewed original quest XP death or reward policy')
      // The captured neutral PC has no XP modifier op in its reviewed
      // source effect. Reward difficulty was fixed when content loaded.
      _self.progression.stageOriginalQuestAwards(draft, [questId], completed)
    },
    adjustAlignment: (id, before, delta, draft) => {
      character(id, draft)
      return _self.originalSocial!.adjustCampaignAlignment(id, before, delta, draft)
    },
    effectiveBasicSkill: (id, skill, packed, draft) => {
      if (
        !_self.originalCampaignContent ||
        _self.originalCampaignContent.contentIdentity !== _self.originalCampaign?.definition.contentIdentity
      )
        throw new Error('Original campaign source binding changed')
      return originalCampaignBasicSkill(_self.originalCampaignContent, id, skill, packed, character(id, draft))
    },
    trainingChanged: (id, _skill, draft) => {
      // Both the content loader and the live social profile require source
      // background0. Native Educator propagation runs only for background51.
      character(id, draft)
    },
    notify: (notification, draft) => {
      character(notification.playerId, draft)
      draft.enlist({
        apply() {},
        rollback() {},
        publish: () => {
          _self.scriptEffects.push({
            type: 'message',
            text: notification.kind === 'quest' ? 'Quest journal updated.' : 'World map updated.',
            targetId: notification.playerId,
          })
        },
      })
    },
  }
}

export function _m_campaignService(_self: AuthorityServer): ScriptCampaign {
  const campaign = _self.originalCampaign
  if (!campaign) throw new Error('Original campaign is unavailable')
  const host: OriginalCampaignHost = {
    ..._self.campaignServices(),
    reaction: () => {
      throw new Error('Quest-giver reaction requires its social draft')
    },
    adjustReaction: () => {
      throw new Error('Quest-giver reaction requires its social draft')
    },
  }
  return {
    queueNewspaper: (article, priority, draft) => campaign.queueNewspaper(article, priority, draft),
    markMapLocation: (id, area, draft) => {
      //4CAFD0/4CAF50: null and noncontrolled targets do nothing in the native
      // singleplayer branch. This authoritative world owns one controlled PC;
      // future multi-client worlds must bind their actual player-area owner.
      if (id !== _self.player.id) return
      if (
        _self.stopped ||
        _self.originalCampaign !== campaign ||
        _self.world.entityManager.entities.get(_self.player.id) !== _self.player
      )
        throw new Error('Original map discovery lost its actual controlled PC')
      readAuthorityResourceActor(_self.resources, _self.player, draft)
      campaign.revealArea(id, area, draft, host)
    },
    storyState: draft => campaign.storyState(draft),
    advanceStory: (value, draft) => campaign.advanceStory(value, draft),
    questState: (id, quest, draft) => campaign.questState(id, quest, draft),
    advanceQuest: (id, quest, state, draft) => {
      campaign.advanceQuest(id, quest, state, null, draft, host)
    },
    setQuestState: (id, quest, state, draft, invocation) => {
      if (!_self.originalSocial || id !== _self.player.id)
        throw new Error('Original script global/non-PC quest writes are unavailable')
      const giverId = invocation.attacheeId ?? null,
        giver = giverId === null ? null : _self.scripts.engine.host.getObject(giverId, draft)
      if (giverId !== null && (!giver || typeof giver.type !== 'string'))
        throw new Error('Original script quest attachee is unavailable')
      //4C4E60 may receive an item attachee.4C0D00's non-NPC reaction and
      //4C0DE0's NPC-only write leave no giver effect for it. Keep the real
      //NPC path's social/reaction proof; non-NPC attachees grant none.
      _self.originalSocial.advanceScriptQuest(id, quest, state, giver?.type === 'Npc' ? giver.id : null, draft)
    },
    grantFatePoint: (id, draft) => {
      if (!_self.originalSocial || id !== _self.player.id || _self.stopped)
        throw new Error('Original script Fate character is unavailable')
      _self.originalSocial.readReviewedFatePoints(draft)
      _self.progression.stageOriginalFatePoint(draft)
    },
    knowsRumor: (id, rumor, draft) => campaign.knowsRumor(id, rumor, draft),
    learnRumor: (id, rumor, draft) => campaign.learnRumor(id, rumor, draft, host),
    areaKnown: (id, area, draft) => campaign.areaKnown(id, area, draft),
    revealArea: (id, area, draft) => campaign.revealArea(id, area, draft, host),
    skillTraining: (id, skill, draft) => campaign.skillTraining(id, skill, draft),
    train: (id, skill, tier, draft) => {
      campaign.train(id, skill, tier, draft, host)
    },
  }
}

export function _m_originalNearPortalPermission(_self: AuthorityServer, 
  actor: AuthorityEntity,
  portal: AuthorityEntity,
  rotation: number,
): OriginalNearPortalPermission {
  if (!_self.originalPortals?.supports(portal.sourcePath)) return 'unsupported'
  const hadUnlock = !!_self.scripts.engine.peekBinding(`${portal.sourcePath}#3`)?.scriptId
  let prepared: ReturnType<OriginalPortalActions['preparePermission']> | undefined
  try {
    prepared = _self.originalPortals.preparePermission(actor, portal, rotation)
    prepared.transaction.commit()
  } catch (error) {
    prepared?.transaction.rollback()
    throw new OriginalNearUnsupportedError(portal.sourcePath, `Unlock permission failed: ${errorMessage(error)}`)
  }
  // Delivery failures occur after commit and cannot undo or replay Unlock.
  try {
    prepared.transaction.flushEffects()
    _self.assertSourceUsePublication(prepared.transaction)
    if (hadUnlock || prepared.transaction.objectWrites.length) {
      _self.aiActionsChanged = true
      _self.invalidateConversations()
    }
    _self.assertSourceUsePublication(prepared.transaction)
  } catch (error) {
    if (_self.options.pcMotion) throw _self.sourceUsePublicationFault(error)
    throw error
  }
  return prepared.result === 0 ? 'allow' : 'deny'
}
