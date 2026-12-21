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

export function bindAuthorityServerPrototype(ctor: typeof AuthorityServer): void {
  npcPlanningScreenOffset = Object.getOwnPropertyDescriptor(ctor.prototype, 'sourceScreenOffset')!.value
  npcPlanningPcOwnerGetter = Object.getOwnPropertyDescriptor(ctor.prototype, 'pcMotionOwner')!.get!
  npcPlanningNpcOwnerGetter = Object.getOwnPropertyDescriptor(ctor.prototype, 'npcMotionOwner')!.get!
  assertNpcRouteSourceServerPolicy = ctor.prototype.assertNpcRouteSourceServerPolicy
  npcScriptMovementOwners = ctor.prototype.readNpcScriptMovementOwners
  npcPlanningCapture = ctor.prototype.captureNpcPlanningServices
  npcPlanningAssert = ctor.prototype.assertNpcPlanningServices
  npcPlanningRead = ctor.prototype.readNpcPlanningServices
  npcPlanningDispose = ctor.prototype.disposeNpcPlanningServices
  sourceAttackFactoryRead = ctor.prototype.readSourceAttackFactoryOwners
  timedSpellAssertOwner = ctor.prototype.assertTimedSpellComponentOwner
  timedSpellAssertRun = ctor.prototype.assertTimedSpellComponentRun
  timedSpellStage = ctor.prototype.stageTimedSpellComponent
  sourcePcCombatDamageRead = ctor.prototype.readSourcePcCombatDamageCoordinator
  sourceNpcOwners = ctor.prototype.readSourceNpcScriptDamageOwners
  nativeNpcDamageOwnersRead = ctor.prototype.readNativeNpcDamageOwners
  nativeNpcDamageCoordinatorRead = ctor.prototype.readNativeNpcDamageCoordinator
  sourcePcFatigueCoordinatorRead = ctor.prototype.readSourcePcFatigueCoordinator
  sourceAttackSoundPolicy = ctor.prototype.readSourceAttackSoundPolicy
  readSpeechFacingOwners = ctor.prototype.readSpeechFacingOwners
  npcMovementScriptLegacyOwnersRead = ctor.prototype.readNpcScriptMovementOwners
  npcMovementScriptRootRead = ctor.prototype.readNpcScriptMovementRoot
  npcMovementScriptResolve = ctor.prototype.resolveNpcScriptMovementOwners
  sourceAttackInitialMetadataRead = ctor.prototype.readSourceAttackInitialMetadata
  sourceDefenderInputBindingsRead = ctor.prototype.sourceDefenderInputBindings
  sourceAttackTargetMetadataRead = ctor.prototype.readSourceAttackTargetMetadata
  sourceAttackTargetMetadataFind = ctor.prototype.findSourceAttackTargetMetadata
  nativeTargetRecoveryBindingsRead = ctor.prototype.readNativeTargetRecoveryBindings
  nativeActorEquipmentBindingsRead = ctor.prototype.readNativeActorEquipmentBindings
  nativeCombatOwnersRead = ctor.prototype.nativeCombatOwners
  followerSpeechOwnersRead = ctor.prototype.readFollowerSpeechOwners
  followerTurnFactoryRead = ctor.prototype.readFollowerTurnFactory
  followerTurnPoseCompose = ctor.prototype.composeFollowerTurnPose
  npcEquipmentContextRead = ctor.prototype.readNpcEquipmentServerContext
  npcEquipmentStage = ctor.prototype.stageNpcEquipment
  npcAgendaBootstrapRead = ctor.prototype.readNpcAgendaScriptsBootstrap
  npcAgendaContextRead = ctor.prototype.readNpcAgendaServerContext
  npcAgendaSnapshotRead = ctor.prototype.snapshotNpcAgenda
  npcAgendaDuePrepare = ctor.prototype.prepareNpcAgendaDueCallback
  npcAgendaDiagnosticsRead = ctor.prototype.readNpcAgendaDiagnostics
  npcPickupEffectPerform = ctor.prototype.performNpcPickupEffect
  npcRouteRevisionDiagnosticsRead = ctor.prototype.readNpcRouteRevisionDiagnostics
  ammoNativeServerOwners = ctor.prototype.readAmmoNativeServerOwners
  ammoNativeRecipient = ctor.prototype.assertAmmoNativeRecipient
  ammoNativeServerMetadata = ctor.prototype.assertAmmoNativeServerMetadata
  sourceAttackFactoryMetadata = ctor.prototype.assertSourceAttackFactoryMetadata
  sourceProjectileBirthOwnerRead = ctor.prototype.readSourceProjectileBirthOwner
  sourceAttackWeaponContentRead = ctor.prototype.readSourceAttackWeaponEyeCandyContent
  sourceAttackDamageContentRead = ctor.prototype.readSourceAttackDamageEyeCandyContent
  sourceAttackInitialMotionContentRead = ctor.prototype.readSourceAttackInitialMotionContent
  attackPlanningCapture = ctor.prototype.captureAttackPlanningServices
  attackPlanningAssert = ctor.prototype.assertAttackPlanningServices
  attackPlanningScenery = ctor.prototype.assertAttackPlanningSceneryGoalPolicy
  attackPlanningRead = ctor.prototype.readAttackPlanningServices
  attackPlanningDispose = ctor.prototype.disposeAttackPlanningServices
  attackPlanningCount = ctor.prototype.attackPlanningServiceCount
  attackCrossingRefresh = ctor.prototype.captureAttackCrossingRefresh
  sourceAttackInitialTerrainRead = ctor.prototype.readSourceAttackInitialTerrain
  nativeRunningFatigueOwnersRead = ctor.prototype.readNativeRunningFatigueOwners
  nativeRunningFatigueCoordinatorRead = ctor.prototype.readNativeRunningFatigueCoordinator
  sourcePortalArtContentRead = ctor.prototype.readSourcePortalArtContent
  pcPlanningServicesCapture = ctor.prototype.capturePcPlanningServices
  pcPlanningServicesAssert = ctor.prototype.assertPcPlanningServices
  pcPlanningServicesRead = ctor.prototype.readPcPlanningServices
  pcPlanningServicesDispose = ctor.prototype.disposePcPlanningServices
  pcPlanningServicesCount = ctor.prototype.pcPlanningServiceCount
  pcCrossingCapture = ctor.prototype.capturePcCrossing
  pcCenterPerform = ctor.prototype.performPcCenter
  pcCenterQueriesAssert = ctor.prototype.assertPcCenterQueries
  pcPlanningSceneryAssert = ctor.prototype.assertPcPlanningSceneryGoalPolicy
  pcItemSkillRead = ctor.prototype.pcItemSkillServices
  pcCombatModeServicesRead = ctor.prototype.pcCombatModeServices
  pcCombatOwnersRead = ctor.prototype.pcCombatOwners
  bloodAnimationServicesRead = ctor.prototype.readBloodAnimationServices
  pcDeathRestoreRequest = ctor.prototype.nativePcDeathResourceRestore
  pcCorpseFactoryRead = ctor.prototype.pcCorpseFactory
  pcCorpseServicesRead = ctor.prototype.pcCorpseServices
  pcCorpseOwnerRead = ctor.prototype.pcCorpseOwner
  pcCorpseRestoreAssert = ctor.prototype.pcCorpseRestoreRequest
  npcDeathRestoreRequest = ctor.prototype.nativeNpcDeathResourceRestore
  npcCorpseFactoryRead = ctor.prototype.npcCorpseFactory
  npcCorpseServicesRead = ctor.prototype.npcCorpseServices
  npcCorpseOwnerRead = ctor.prototype.npcCorpseOwner
  npcCorpseRestoreAssert = ctor.prototype.npcCorpseRestoreRequest
  npcCorpseAiAssert = ctor.prototype.assertNpcCorpseAiEventsAbsent
  nativeTargetHeldGold = ctor.prototype.readNativeTargetHeldGold
  nativeTargetOrdinaryHeldWeight = ctor.prototype.readNativeTargetOrdinaryHeldWeight
  corpseInteractionFactory = ctor.prototype.corpseInteractionFactory
  corpseInteractionServices = ctor.prototype.corpseInteractionServices
  pcAttackRequestServices = ctor.prototype.pcAttackRequestServices
  pcCombatIntentionServicesRead = ctor.prototype.pcCombatIntentionServices
  pcStrikeServices = ctor.prototype.pcStrikeServices
  sourceDialogueNpcInputs = ctor.prototype.withSourceDialogueNpc
  sourceDialoguePlayerInputs = ctor.prototype.withSourceDialoguePlayer
  nativeDialogueVicinityServices = ctor.prototype.nativeDialogueVicinityServices
  sourceDialogueVicinityServices = ctor.prototype.sourceDialogueVicinityServices
  pcStrikeCleanupServices = ctor.prototype.pcStrikeCleanupServices
  npcDestructionFactoryRead = ctor.prototype.npcDestructionFactory
  npcDestructionServicesRead = ctor.prototype.npcDestructionServices
  npcDestructionRestoreAssert = ctor.prototype.assertNpcDestructionRestore
  npcDestructionAiAssert = ctor.prototype.assertNpcDestructionAiEventsAbsent
  npcDirectPhysicalRead = ctor.prototype.npcDirectPhysicalExpected
  pcUnconsciousRestoreRequest = ctor.prototype.nativePcUnconsciousResourceRestore
  followerAiOwnerRead = ctor.prototype.readOriginalFollowerAiOwner
  sourceNpcResourceOwnersRead = ctor.prototype.readSourceNpcResourceOwners
  sourceNpcBodyOwnersRead = ctor.prototype.readSourceNpcBodyOwners
  applyIndependentNpcMelee = ctor.prototype.applyIndependentNpcMelee
}


export function createAuthorityServer(options: AuthorityOptions) {
  return new AuthorityServer(options)
}

export let assertNpcRouteSourceServerPolicy!: typeof AuthorityServer.prototype.assertNpcRouteSourceServerPolicy
export let npcScriptMovementOwners!: typeof AuthorityServer.prototype.readNpcScriptMovementOwners
/** Captured entry point for the original-script adapter; no supplied provider. */
export function readAuthorityOriginalNpcScriptMovementOwners(
  server: AuthorityServer,
): AuthorityOriginalNpcScriptMovementOwners {
  return npcScriptMovementOwners.call(server)
}
/** Deferred captured intrinsic: no Server prototype is read by an importer. */
export function assertAuthorityOriginalNpcRouteSourceServerPolicy(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  expected: import('../AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings,
): Readonly<{
  profile: 'fresh-source-finite-scenery-goals-muted-v1'
  identity: string
  soundPresentation: 'server-muted-v1'
}> {
  return assertNpcRouteSourceServerPolicy.call(server, world, expected)
}

// Inert declaration wrappers are safe for the Server -> World -> Route -> Server
// import cycle. No caller reads AuthorityServer.prototype during evaluation.
export let npcPlanningCapture!: typeof AuthorityServer.prototype.captureNpcPlanningServices
export let npcPlanningAssert!: typeof AuthorityServer.prototype.assertNpcPlanningServices
export let npcPlanningRead!: typeof AuthorityServer.prototype.readNpcPlanningServices
export let npcPlanningDispose!: typeof AuthorityServer.prototype.disposeNpcPlanningServices
export let npcPlanningScreenOffset!: typeof AuthorityServer.prototype.sourceScreenOffset
export let npcPlanningPcOwnerGetter!: () => AuthorityServer['pcMotionOwner']
export let npcPlanningNpcOwnerGetter!: () => AuthorityServer['npcMotionOwner']
export function captureAuthorityServerNpcPlanningServices(
  server: AuthorityServer,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): AuthorityServerNpcPlanningServices {
  return npcPlanningCapture.call(server, route, expected)
}
export function assertAuthorityServerNpcPlanningServices(
  server: AuthorityServer,
  cap: AuthorityServerNpcPlanningServices,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): void {
  npcPlanningAssert.call(server, cap, route, expected)
}
export function readAuthorityServerNpcPlanningServices(
  server: AuthorityServer,
  cap: AuthorityServerNpcPlanningServices,
  route: AuthorityOriginalNpcRouteWorld,
  expected: AuthorityOriginalNpcRouteWorldOptions,
): AuthorityServerNpcPlanningServiceOwners {
  return npcPlanningRead.call(server, cap, route, expected)
}
export function disposeAuthorityServerNpcPlanningServices(
  server: AuthorityServer,
  cap: AuthorityServerNpcPlanningServices,
): void {
  npcPlanningDispose.call(server, cap)
}

/** Factory-attested Source roles; returned identity fields grant no mutation. */
export interface AuthorityOriginalSpeechFacingOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly social: OriginalConversationState
  readonly admission: AuthorityEditorSpellAdmissionWorld
  readonly casting: AuthorityOriginalSpellCasting
  readonly pool: AuthorityEyeCandyPool
  /** Actual factory content and query owners; no floating-speech activation. */
  readonly content: OriginalConversationContent
  readonly nearby: AuthorityOriginalNearbyActors
  readonly ground: AuthoritySourceGroundOrder
}
/** Minimal actual post-startup Source roles; no speech profile or action grant. */
export interface AuthorityOriginalSourceAttackFactoryOwners {
  readonly world: AuthorityOriginalSpellWorld
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly references: AuthorityRuntimeReferences
  readonly casting: AuthorityOriginalSpellCasting
  readonly pool: AuthorityEyeCandyPool
  readonly ground: AuthoritySourceGroundOrder
  readonly spatial: AuthoritySpatialJournal
  readonly admission: AuthoritySpellAdmissionWorld | AuthorityOriginalSelfSpellAdmissionWorld
  readonly doors: DoorInteractions
}
export const sourceAttackFactoryApply = Reflect.apply
export let sourceAttackFactoryRead!: typeof AuthorityServer.prototype.readSourceAttackFactoryOwners
export let timedSpellAssertOwner!: typeof AuthorityServer.prototype.assertTimedSpellComponentOwner
export let timedSpellAssertRun!: typeof AuthorityServer.prototype.assertTimedSpellComponentRun
export let timedSpellStage!: typeof AuthorityServer.prototype.stageTimedSpellComponent
export const timedSpellReadRun = AuthorityOriginalSpellRuns.prototype.readStagedRun
export const timedSpellAddEffect = AuthorityOriginalExpertiseEffects.prototype.add
export const timedSpellRemoveEffect = AuthorityOriginalExpertiseEffects.prototype.remove
export const timedSpellHealFatigue = AuthorityResources.prototype.healFatigue
export const timedSpellHealHp = AuthorityResources.prototype.healHp
export const timedSpellAssertEffects: typeof AuthorityOriginalExpertiseEffects.assertResources =
  AuthorityOriginalExpertiseEffects.assertResources
export function assertAuthorityOriginalTimedSpellComponentOwner(
  server: AuthorityServer,
  backend: AuthorityOriginalItemSpellBackend,
): void {
  timedSpellAssertOwner.call(server, backend)
}
export function assertAuthorityOriginalTimedSpellComponentRun(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertTimedSpellComponentRun']>
): void {
  sourceAttackFactoryApply(timedSpellAssertRun, server, args)
}
export function stageAuthorityOriginalTimedSpellComponent(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['stageTimedSpellComponent']>
): void {
  sourceAttackFactoryApply(timedSpellStage, server, args)
}
export function readAuthorityOriginalSourceAttackFactoryOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityOriginalSourceAttackFactoryOwners & { readonly ai: AuthorityAi } {
  return sourceAttackFactoryApply(sourceAttackFactoryRead, server, [world, actor])
}
export const sourcePcDamageBinding = AuthoritySourcePcScriptDamage.prototype.assertBinding
export let sourcePcCombatDamageRead!: typeof AuthorityServer.prototype.readSourcePcCombatDamageCoordinator
export const sourcePcFatigueRecover = AuthoritySourcePcScriptDamage.prototype.recoverFatigue
export const sourcePcElectricalShieldImpact = AuthoritySourcePcScriptDamage.prototype.electricalShieldImpact
export const sourceNpcFatigueRecover = AuthoritySourceNpcScriptDamage.prototype.recoverFatigue,
  sourceNpcDamage = AuthoritySourceNpcScriptDamage.prototype.damage,
  sourceNpcInitialize = AuthoritySourceNpcScriptDamage.prototype.initialize,
  sourceNpcHealHp = AuthoritySourceNpcScriptDamage.prototype.healHp,
  sourceNpcRestingRecover = AuthoritySourceNpcScriptDamage.prototype.recoverResting
export let sourceNpcOwners!: typeof AuthorityServer.prototype.readSourceNpcScriptDamageOwners
export function readAuthoritySourceNpcScriptDamageOwners(
  server: AuthorityServer,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthoritySourceNpcDamageOwners {
  return sourceAttackFactoryApply(sourceNpcOwners, server, [actor, coordinator])
}
export let nativeNpcDamageOwnersRead!: typeof AuthorityServer.prototype.readNativeNpcDamageOwners
export let nativeNpcDamageCoordinatorRead!: typeof AuthorityServer.prototype.readNativeNpcDamageCoordinator
export const nativeNpcDamageInitialize = AuthorityNativeNpcDamage.prototype.initialize
export const nativeNpcFatigueRecover = AuthorityNativeNpcDamage.prototype.recoverFatigue
export const nativeNpcRestingRecover = AuthorityNativeNpcDamage.prototype.recoverResting
export function readAuthorityNativeNpcDamageOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthorityNativeNpcDamageOwners {
  return sourceAttackFactoryApply(nativeNpcDamageOwnersRead, server, [world, actor, coordinator])
}
export function readAuthorityNativeNpcDamageCoordinator(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityNativeNpcDamage {
  return sourceAttackFactoryApply(nativeNpcDamageCoordinatorRead, server, [world, actor])
}
export function readAuthoritySourcePcCombatDamageCoordinator(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthoritySourcePcScriptDamage {
  return sourceAttackFactoryApply(sourcePcCombatDamageRead, server, [world, actor])
}
export let sourcePcFatigueCoordinatorRead!: typeof AuthorityServer.prototype.readSourcePcFatigueCoordinator
export function readAuthoritySourcePcFatigueCoordinator(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  player: AuthorityEntity,
): AuthoritySourcePcScriptDamage {
  return sourceAttackFactoryApply(sourcePcFatigueCoordinatorRead, server, [world, player])
}
export let sourceAttackSoundPolicy!: typeof AuthorityServer.prototype.readSourceAttackSoundPolicy
export function readAuthorityOriginalSourceAttackSoundPolicy(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): 'server-muted-v1' {
  return sourceAttackFactoryApply(sourceAttackSoundPolicy, server, [world, actor])
}

export let readSpeechFacingOwners!: typeof AuthorityServer.prototype.readSpeechFacingOwners
export function readAuthorityOriginalSpeechFacingOwners(
  server: AuthorityServer,
): AuthorityOriginalSpeechFacingOwners & { readonly ai: AuthorityAi } {
  return readSpeechFacingOwners.call(server)
}

export const npcMovementScriptApply = Reflect.apply
export let npcMovementScriptLegacyOwnersRead!: typeof AuthorityServer.prototype.readNpcScriptMovementOwners
export let npcMovementScriptRootRead!: typeof AuthorityServer.prototype.readNpcScriptMovementRoot
export let npcMovementScriptResolve!: typeof AuthorityServer.prototype.resolveNpcScriptMovementOwners
export function readAuthorityOriginalNpcScriptMovementRoot(
  server: AuthorityServer,
): AuthorityOriginalNpcScriptMovementRoot {
  return npcMovementScriptApply(npcMovementScriptRootRead, server, []) as AuthorityOriginalNpcScriptMovementRoot
}
export function resolveAuthorityOriginalNpcScriptMovementOwners(
  server: AuthorityServer,
  root: AuthorityOriginalNpcScriptMovementRoot,
  targetId: string,
): AuthorityOriginalNpcScriptMovementOwners | null {
  return npcMovementScriptApply(npcMovementScriptResolve, server, [
    root,
    targetId,
  ]) as AuthorityOriginalNpcScriptMovementOwners | null
}

export let sourceAttackInitialMetadataRead!: typeof AuthorityServer.prototype.readSourceAttackInitialMetadata
export let sourceDefenderInputBindingsRead!: typeof AuthorityServer.prototype.sourceDefenderInputBindings
export let sourceAttackTargetMetadataRead!: typeof AuthorityServer.prototype.readSourceAttackTargetMetadata
export let sourceAttackTargetMetadataFind!: typeof AuthorityServer.prototype.findSourceAttackTargetMetadata
export let nativeTargetRecoveryBindingsRead!: typeof AuthorityServer.prototype.readNativeTargetRecoveryBindings
export let nativeActorEquipmentBindingsRead!: typeof AuthorityServer.prototype.readNativeActorEquipmentBindings
export function readAuthorityNativeActorEquipmentBindings(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityServer['readNativeActorEquipmentBindings']> {
  return Reflect.apply(nativeActorEquipmentBindingsRead, server, [world, actor, draft])
}
export function readAuthorityNativeTargetRecoveryBindings(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityServer['readNativeTargetRecoveryBindings']> {
  return Reflect.apply(nativeTargetRecoveryBindingsRead, server, [world, attacker, target, draft])
}
export let nativeCombatOwnersRead!: typeof AuthorityServer.prototype.nativeCombatOwners
export function readAuthorityServerNativeCombatOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
): NativeCombatRuntime {
  return Reflect.apply(nativeCombatOwnersRead, server, [world])
}
export function readAuthorityOriginalSourceAttackInitialMetadata(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalNpcEquipmentContent {
  return Reflect.apply(sourceAttackInitialMetadataRead, server, [world, actor])
}
export let followerSpeechOwnersRead!: typeof AuthorityServer.prototype.readFollowerSpeechOwners
export function readAuthorityOriginalFollowerSpeechOwners(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['readFollowerSpeechOwners']>
): ReturnType<AuthorityServer['readFollowerSpeechOwners']> {
  return Reflect.apply(followerSpeechOwnersRead, server, args)
}
export let followerTurnFactoryRead!: typeof AuthorityServer.prototype.readFollowerTurnFactory
export let followerTurnPoseCompose!: typeof AuthorityServer.prototype.composeFollowerTurnPose
export const followerTurnPoseClaim = AuthorityOriginalSpellWorld.prototype.assertFollowerTurnPoseClaim
export function readAuthorityOriginalFollowerTurnFactory(
  ...args: [AuthorityServer, ...Parameters<AuthorityServer['readFollowerTurnFactory']>]
): ReturnType<AuthorityServer['readFollowerTurnFactory']> {
  const [server, ...rest] = args
  return Reflect.apply(followerTurnFactoryRead, server, rest)
}
export function composeAuthorityOriginalFollowerTurnPose(
  ...args: [AuthorityServer, ...Parameters<AuthorityServer['composeFollowerTurnPose']>]
): ReturnType<AuthorityServer['composeFollowerTurnPose']> {
  const [server, ...rest] = args
  return Reflect.apply(followerTurnPoseCompose, server, rest)
}
export function readAuthorityOriginalSourceAttackTargetMetadata(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  target: AuthorityEntity,
): OriginalNpcEquipmentContent {
  return Reflect.apply(sourceAttackTargetMetadataRead, server, [world, attacker, target])
}
export function findAuthorityOriginalSourceAttackTargetMetadata(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  attacker: AuthorityEntity,
  target: AuthorityEntity,
): OriginalNpcEquipmentContent | null {
  return Reflect.apply(sourceAttackTargetMetadataFind, server, [world, attacker, target])
}

export let npcEquipmentContextRead!: typeof AuthorityServer.prototype.readNpcEquipmentServerContext
export function readAuthorityOriginalNpcEquipmentServerContext(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcEquipment | null,
): AuthorityOriginalNpcEquipmentServerContext {
  return Reflect.apply(npcEquipmentContextRead, server, [owner])
}

export let npcEquipmentStage!: typeof AuthorityServer.prototype.stageNpcEquipment
export function stageAuthorityOriginalNpcEquipment(
  server: AuthorityServer,
  actorId: string,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(npcEquipmentStage, server, [actorId, draft])
}

export interface AuthorityOriginalNpcAgendaScriptsBootstrapView {
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly rows: readonly Readonly<{ actor: AuthorityEntity; metadata: OriginalNpcEquipmentContent }>[]
}
export const SOURCE_NPC_AGENDA_RUNTIME_POLICY = Object.freeze({
    profile: 'source-npc-unimported-realtime-default-ai-v1' as const,
    defaultAiEnabled: true as const,
    combatActive: false as const,
  }),
  npcAgendaCombatSnapshot = AuthorityCombat.prototype.snapshot,
  npcAgendaDescriptor = Object.getOwnPropertyDescriptor
export const npcAgendaWeakMap = WeakMap,
  npcAgendaWeakRef = WeakRef,
  npcAgendaBootstrapGet = WeakMap.prototype.get,
  npcAgendaBootstrapSet = WeakMap.prototype.set,
  npcAgendaBootstrapDelete = WeakMap.prototype.delete,
  npcAgendaDeref = WeakRef.prototype.deref,
  npcAgendaBootstraps = new npcAgendaWeakMap<object, WeakRef<AuthorityServer>>()
export let npcAgendaBootstrapRead!: typeof AuthorityServer.prototype.readNpcAgendaScriptsBootstrap
export let npcAgendaContextRead!: typeof AuthorityServer.prototype.readNpcAgendaServerContext
export let npcAgendaSnapshotRead!: typeof AuthorityServer.prototype.snapshotNpcAgenda
export let npcAgendaDuePrepare!: typeof AuthorityServer.prototype.prepareNpcAgendaDueCallback
export let npcAgendaDiagnosticsRead!: typeof AuthorityServer.prototype.readNpcAgendaDiagnostics
export function readAuthorityOriginalNpcAgendaScriptsBootstrap(
  token: object,
  map: AuthorityMap,
  player: AuthorityEntity,
): AuthorityOriginalNpcAgendaScriptsBootstrapView {
  const ref = Reflect.apply(npcAgendaBootstrapGet, npcAgendaBootstraps, [token]) as
      | WeakRef<AuthorityServer>
      | undefined,
    server = ref ? (Reflect.apply(npcAgendaDeref, ref, []) as AuthorityServer | undefined) : undefined
  if (!server) throw new Error('Not an actual Source agenda startup token')
  return Reflect.apply(npcAgendaBootstrapRead, server, [token, map, player])
}
export function readAuthorityOriginalNpcAgendaServerContext(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcAgenda | null,
): AuthorityOriginalNpcAgendaServerContext {
  return Reflect.apply(npcAgendaContextRead, server, [owner])
}
export function snapshotAuthorityOriginalNpcAgendaServer(
  server: AuthorityServer,
): AuthorityOriginalNpcAgendaSnapshot | null {
  return Reflect.apply(npcAgendaSnapshotRead, server, [])
}
export function prepareAuthorityOriginalNpcAgendaServerDueCallback(
  server: AuthorityServer,
  id: string,
): PreparedScriptTransaction | null {
  return Reflect.apply(npcAgendaDuePrepare, server, [id])
}

export function readAuthorityOriginalNpcAgendaServerDiagnostics(
  server: AuthorityServer,
): AuthorityOriginalNpcAgendaHostDiagnostics | null {
  return npcMovementScriptApply(npcAgendaDiagnosticsRead, server, [])
}

export let npcPickupEffectPerform!: typeof AuthorityServer.prototype.performNpcPickupEffect
/** Only the genuine Equipment owner plus a live Queue callback permit can enter. */
export function performAuthorityOriginalNpcPickupEffect(
  server: AuthorityServer,
  equipment: AuthorityOriginalNpcEquipment,
  queue: AuthorityOriginalNpcRunQueue,
  permit: AuthorityOriginalNpcPickupEffect,
  draft: ScriptTransactionDraft,
): 0 | 1 {
  return Reflect.apply(npcPickupEffectPerform, server, [equipment, queue, permit, draft])
}

export let npcRouteRevisionDiagnosticsRead!: typeof AuthorityServer.prototype.readNpcRouteRevisionDiagnostics
export function readAuthorityServerNpcRouteRevisionDiagnostics(
  server: AuthorityServer,
): AuthorityNpcRouteRevisionDiagnostics {
  return npcRouteDiagApply(npcRouteRevisionDiagnosticsRead, server, [])
}

export const ammoNativeApply = Reflect.apply
export let ammoNativeServerOwners!: typeof AuthorityServer.prototype.readAmmoNativeServerOwners
export let ammoNativeRecipient!: typeof AuthorityServer.prototype.assertAmmoNativeRecipient
export let ammoNativeServerMetadata!: typeof AuthorityServer.prototype.assertAmmoNativeServerMetadata
export const ammoNativeWorldShared = AuthorityOriginalSpellWorld.prototype.usesSharedAnimationScheduler
export const ammoNativeBackend = Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype, 'backend')!.get!
export const ammoNativeJournalDrain = AuthorityOriginalInventoryPresentation.prototype.drain
export const ammoNativeDiscardPrepared = ScriptEngine.prototype.discardPreparedTransactions
export function readAuthorityAmmoNativeServerOwners(
  server: AuthorityServer,
  token: AuthorityAmmoNativeServerContext,
  service?: AuthorityOriginalAmmunitionNative,
): AuthorityAmmoNativeServerOwners {
  return ammoNativeApply(ammoNativeServerOwners, server, [token, service])
}
export function assertAuthorityAmmoNativeRecipient(
  server: AuthorityServer,
  token: AuthorityAmmoNativeServerContext,
  service: AuthorityOriginalAmmunitionNative,
  actor: AuthorityEntity,
): void {
  ammoNativeApply(ammoNativeRecipient, server, [token, service, actor])
}
export function assertAuthorityAmmoNativeServerMetadata(
  server: AuthorityServer,
  token: AuthorityAmmoNativeServerContext,
  service: AuthorityOriginalAmmunitionNative,
  expected: AuthorityAmmoNativeServerOwners,
): void {
  ammoNativeApply(ammoNativeServerMetadata, server, [token, service, expected])
}

export let sourceAttackFactoryMetadata!: typeof AuthorityServer.prototype.assertSourceAttackFactoryMetadata
export let sourceProjectileBirthOwnerRead!: typeof AuthorityServer.prototype.readSourceProjectileBirthOwner
export function readAuthorityOriginalSourceProjectileBirthOwner(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityProjectileBirths | null {
  return sourceAttackFactoryApply(sourceProjectileBirthOwnerRead, server, [world, actor])
}
/** Final identity/lifetime only; no Source/Reference/AI supplier or verdict. */
export function assertAuthorityOriginalSourceAttackFactoryMetadata(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): void {
  sourceAttackFactoryApply(sourceAttackFactoryMetadata, server, [world, actor])
}

export let sourceAttackWeaponContentRead!: typeof AuthorityServer.prototype.readSourceAttackWeaponEyeCandyContent
export function readAuthorityOriginalSourceWeaponEyeCandyContent(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalWeaponEyeCandyContent | null {
  return Reflect.apply(sourceAttackWeaponContentRead, server, [world, actor])
}
export let sourceAttackDamageContentRead!: typeof AuthorityServer.prototype.readSourceAttackDamageEyeCandyContent
export function readAuthorityOriginalSourceDamageEyeCandyContent(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalAnimEyeCandyContent | null {
  return sourceAttackFactoryApply(sourceAttackDamageContentRead, server, [world, actor])
}

export let sourceAttackInitialMotionContentRead!: typeof AuthorityServer.prototype.readSourceAttackInitialMotionContent
export function readAuthorityOriginalSourceAttackInitialMotionContent(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalSourceAttackMotionContent | null {
  return Reflect.apply(sourceAttackInitialMotionContentRead, server, [world, actor])
}

// Defining methods are captured once; service operations never dispatch a
// supplied override. Native imports are lazy to preserve the startup cycle.
export let attackPlanningCapture!: typeof AuthorityServer.prototype.captureAttackPlanningServices
export let attackPlanningAssert!: typeof AuthorityServer.prototype.assertAttackPlanningServices
export let attackPlanningScenery!: typeof AuthorityServer.prototype.assertAttackPlanningSceneryGoalPolicy
export let attackPlanningRead!: typeof AuthorityServer.prototype.readAttackPlanningServices
export let attackPlanningDispose!: typeof AuthorityServer.prototype.disposeAttackPlanningServices
export let attackPlanningCount!: typeof AuthorityServer.prototype.attackPlanningServiceCount
export let attackPlanningNative:
  | Readonly<
      Pick<
        typeof import('../AuthorityOriginalAttackNative'),
        | 'readAuthorityOriginalAttackNativeBindings'
        | 'readAuthorityOriginalAttackNativeActivePlanning'
        | 'readAuthorityOriginalAttackNativePlanningActorState'
        | 'assertAuthorityOriginalAttackNativePlanningActorState'
        | 'readAuthorityOriginalAttackNativeCrossingPlanningClaim'
      >
    >
  | undefined
export function attackPlanningNativeRoutes() {
  if (!attackPlanningNative) {
    const m = require('../AuthorityOriginalAttackNative') as typeof import('../AuthorityOriginalAttackNative')
    attackPlanningNative = npcPlanningFreeze({
      readAuthorityOriginalAttackNativeBindings: m.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: m.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningActorState: m.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningActorState: m.assertAuthorityOriginalAttackNativePlanningActorState,
      readAuthorityOriginalAttackNativeCrossingPlanningClaim: m.readAuthorityOriginalAttackNativeCrossingPlanningClaim,
    })
  }
  return attackPlanningNative
}
export function captureAuthorityServerAttackPlanningServices(
  server: AuthorityServer,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityServerAttackPlanningServices {
  return sourceAttackFactoryApply(attackPlanningCapture, server, [native, capture, draft])
}
export function assertAuthorityServerAttackPlanningServices(
  server: AuthorityServer,
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  sourceAttackFactoryApply(attackPlanningAssert, server, [token, native, capture, draft, phase])
}
export function assertAuthorityServerAttackPlanningSceneryGoalPolicy(
  server: AuthorityServer,
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  sourceAttackFactoryApply(attackPlanningScenery, server, [token, native, capture, draft, phase])
}
export function readAuthorityServerAttackPlanningServices(
  server: AuthorityServer,
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityServerAttackPlanningOwners {
  return sourceAttackFactoryApply(attackPlanningRead, server, [token, native, capture, draft])
}
export function disposeAuthorityServerAttackPlanningServices(
  server: AuthorityServer,
  token: AuthorityServerAttackPlanningServices,
): void {
  sourceAttackFactoryApply(attackPlanningDispose, server, [token])
}
export function readAuthorityServerAttackPlanningServiceCount(server: AuthorityServer): number {
  return sourceAttackFactoryApply(attackPlanningCount, server, [])
}

export let attackCrossingRefresh!: typeof AuthorityServer.prototype.captureAttackCrossingRefresh
export const attackTileUseCapture = AuthorityTileScripts.prototype.captureNativeUse
export function captureAuthorityServerAttackCrossingRefresh(
  server: AuthorityServer,
  token: AuthorityServerAttackPlanningServices,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'check' | 'refresh',
  callback: import('../AuthorityOriginalAttackPayload').AuthorityOriginalAttackCallback,
): void {
  sourceAttackFactoryApply(attackCrossingRefresh, server, [token, native, capture, draft, phase, callback])
}

export let sourceAttackInitialTerrainRead!: typeof AuthorityServer.prototype.readSourceAttackInitialTerrain
export function readAuthorityOriginalSourceAttackInitialTerrain(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): ReturnType<AuthorityServer['readSourceAttackInitialTerrain']> {
  return sourceAttackFactoryApply(sourceAttackInitialTerrainRead, server, [world, actor])
}

export let nativeRunningFatigueOwnersRead!: typeof AuthorityServer.prototype.readNativeRunningFatigueOwners
export let nativeRunningFatigueCoordinatorRead!: typeof AuthorityServer.prototype.readNativeRunningFatigueCoordinator
export const nativeRunningFatigueInitialize = AuthorityNativeRunningFatigue.prototype.initialize
export const nativeRunningFatigueRecover = AuthorityNativeRunningFatigue.prototype.recover
export const nativeRunningRestingRecover = AuthorityNativeRunningFatigue.prototype.recoverResting
export function readAuthorityNativeRunningFatigueOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthorityNativeRunningFatigueOwners {
  return sourceAttackFactoryApply(nativeRunningFatigueOwnersRead, server, [world, actor, coordinator])
}
export function readAuthorityNativeRunningFatigueCoordinator(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): AuthorityNativeRunningFatigue {
  return sourceAttackFactoryApply(nativeRunningFatigueCoordinatorRead, server, [world, actor])
}

export let sourcePortalArtContentRead!: typeof AuthorityServer.prototype.readSourcePortalArtContent
export function readAuthorityOriginalSourcePortalArtContent(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
): OriginalPortalArtContent | null {
  return Reflect.apply(sourcePortalArtContentRead, server, [world, actor])
}

export let pcPlanningServicesCapture!: typeof AuthorityServer.prototype.capturePcPlanningServices
export let pcPlanningServicesAssert!: typeof AuthorityServer.prototype.assertPcPlanningServices
export let pcPlanningServicesRead!: typeof AuthorityServer.prototype.readPcPlanningServices
export let pcPlanningServicesDispose!: typeof AuthorityServer.prototype.disposePcPlanningServices
export let pcPlanningServicesCount!: typeof AuthorityServer.prototype.pcPlanningServiceCount
export let pcCrossingCapture!: typeof AuthorityServer.prototype.capturePcCrossing
export const pcTileUseCapture = AuthorityTileScripts.prototype.capturePcNativeUse
export let pcCenterPerform!: typeof AuthorityServer.prototype.performPcCenter
export let pcCenterQueriesAssert!: typeof AuthorityServer.prototype.assertPcCenterQueries
export const pcCenterGroundRows = AuthoritySourceGroundOrder.prototype.queryLoadedRows
export const pcCenterResolve = AuthorityRuntimeReferences.prototype.resolve
export function performAuthorityServerPcCenter(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['performPcCenter']>
): ReturnType<AuthorityServer['performPcCenter']> {
  return sourceAttackFactoryApply(pcCenterPerform, server, args)
}
export function assertAuthorityServerPcCenterQueries(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertPcCenterQueries']>
): void {
  sourceAttackFactoryApply(pcCenterQueriesAssert, server, args)
}
export function captureAuthorityServerPcCrossing(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['capturePcCrossing']>
): void {
  sourceAttackFactoryApply(pcCrossingCapture, server, args)
}
export function captureAuthorityServerPcPlanningServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['capturePcPlanningServices']>
): AuthorityServerPcPlanningServices {
  return sourceAttackFactoryApply(pcPlanningServicesCapture, server, args)
}
export function assertAuthorityServerPcPlanningServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertPcPlanningServices']>
): void {
  sourceAttackFactoryApply(pcPlanningServicesAssert, server, args)
}
export function readAuthorityServerPcPlanningServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['readPcPlanningServices']>
): AuthorityServerPcPlanningOwners {
  return sourceAttackFactoryApply(pcPlanningServicesRead, server, args)
}
export function disposeAuthorityServerPcPlanningServices(
  server: AuthorityServer,
  cap: AuthorityServerPcPlanningServices,
): void {
  sourceAttackFactoryApply(pcPlanningServicesDispose, server, [cap])
}
export function readAuthorityServerPcPlanningServiceCount(server: AuthorityServer): number {
  return sourceAttackFactoryApply(pcPlanningServicesCount, server, [])
}

export let pcPlanningSceneryAssert!: typeof AuthorityServer.prototype.assertPcPlanningSceneryGoalPolicy
export function assertAuthorityServerPcPlanningSceneryGoalPolicy(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertPcPlanningSceneryGoalPolicy']>
): void {
  sourceAttackFactoryApply(pcPlanningSceneryAssert, server, args)
}

export const pcServicesEngineCapture = ScriptEngine.prototype.captureNativePlanningState,
  pcServicesEngineAssert = ScriptEngine.prototype.assertNativePlanningState,
  pcServicesEngineTransactionAssert = ScriptEngine.prototype.assertNativePlanningTransactionState,
  pcServicesEngineRelease = ScriptEngine.prototype.releaseNativePlanningState
export let pcItemSkillRead!: typeof AuthorityServer.prototype.pcItemSkillServices
export function readAuthorityServerPcItemSkillServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcItemSkillServices']>
): ReturnType<AuthorityServer['pcItemSkillServices']> {
  return sourceAttackFactoryApply(pcItemSkillRead, server, args)
}
export let pcCombatModeServicesRead!: typeof AuthorityServer.prototype.pcCombatModeServices
export let pcCombatOwnersRead!: typeof AuthorityServer.prototype.pcCombatOwners
export function readAuthorityServerPcCombatOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityServer['pcCombatOwners']> {
  return sourceAttackFactoryApply(pcCombatOwnersRead, server, [world])
}
export function readAuthorityServerPcCombatModeServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcCombatModeServices']>
): ReturnType<AuthorityServer['pcCombatModeServices']> {
  return sourceAttackFactoryApply(pcCombatModeServicesRead, server, args)
}

export const bloodAnimationOwnerBindings = AuthorityBloodBirths.prototype.assertBindings
export let bloodAnimationServicesRead!: typeof AuthorityServer.prototype.readBloodAnimationServices
export function readAuthorityOriginalBloodAnimationServices(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalBloodAnimationServices {
  return Reflect.apply(bloodAnimationServicesRead, server, [world])
}
export let pcDeathRestoreRequest!: typeof AuthorityServer.prototype.nativePcDeathResourceRestore
export function readAuthorityServerPcDeathResourceRestore(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['nativePcDeathResourceRestore']>
): OriginalPcDeathCheckpoint {
  return sourceAttackFactoryApply(pcDeathRestoreRequest, server, args)
}

export let pcCorpseFactoryRead!: typeof AuthorityServer.prototype.pcCorpseFactory
export let pcCorpseServicesRead!: typeof AuthorityServer.prototype.pcCorpseServices
export let pcCorpseOwnerRead!: typeof AuthorityServer.prototype.pcCorpseOwner
export function readAuthorityPcCorpseFactory(server: AuthorityServer, token: object): AuthorityPcCorpseServices {
  return Reflect.apply(pcCorpseFactoryRead, server, [token])
}
export function readAuthorityPcCorpseServices(
  server: AuthorityServer,
  owner: AuthorityOriginalPcCorpse,
): AuthorityPcCorpseServices {
  return Reflect.apply(pcCorpseServicesRead, server, [owner])
}
export function readAuthorityPcCorpseOwner(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalPcCorpse | null {
  return Reflect.apply(pcCorpseOwnerRead, server, [world])
}

export let pcCorpseRestoreAssert!: typeof AuthorityServer.prototype.pcCorpseRestoreRequest
export function assertAuthorityPcCorpseRestore(
  server: AuthorityServer,
  owner: AuthorityOriginalPcCorpse,
  raw: unknown,
  death: OriginalPcDeathCheckpoint | null,
  resources: PreparedAuthorityResources,
): void {
  return Reflect.apply(pcCorpseRestoreAssert, server, [owner, raw, death, resources])
}

export let npcDeathRestoreRequest!: typeof AuthorityServer.prototype.nativeNpcDeathResourceRestore
export function readAuthorityServerNpcDeathResourceRestore(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['nativeNpcDeathResourceRestore']>
): ReturnType<AuthorityServer['nativeNpcDeathResourceRestore']> {
  return sourceAttackFactoryApply(npcDeathRestoreRequest, server, args)
}

export let npcCorpseFactoryRead!: typeof AuthorityServer.prototype.npcCorpseFactory
export let npcCorpseServicesRead!: typeof AuthorityServer.prototype.npcCorpseServices
export let npcCorpseOwnerRead!: typeof AuthorityServer.prototype.npcCorpseOwner
export let npcCorpseRestoreAssert!: typeof AuthorityServer.prototype.npcCorpseRestoreRequest
export let npcCorpseAiAssert!: typeof AuthorityServer.prototype.assertNpcCorpseAiEventsAbsent
export function readAuthorityNpcCorpseFactory(server: AuthorityServer, token: object): AuthorityNpcCorpseServices {
  return Reflect.apply(npcCorpseFactoryRead, server, [token])
}
export function readAuthorityNpcCorpseServices(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcCorpse,
): AuthorityNpcCorpseServices {
  return Reflect.apply(npcCorpseServicesRead, server, [owner])
}
export function readAuthorityNpcCorpseOwner(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
): AuthorityOriginalNpcCorpse | null {
  return Reflect.apply(npcCorpseOwnerRead, server, [world])
}
export function assertAuthorityNpcCorpseRestore(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcCorpse,
  raw: unknown,
  death: OriginalNpcDeathCheckpoint | null,
  resources: PreparedAuthorityResources,
): void {
  Reflect.apply(npcCorpseRestoreAssert, server, [owner, raw, death, resources])
}
export function assertAuthorityNpcCorpseAiEventsAbsent(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  owner: AuthorityOriginalNpcCorpse,
  draft: ScriptTransactionDraft,
): void {
  Reflect.apply(npcCorpseAiAssert, server, [world, owner, draft])
}
export const nativeNpcInventoryChanged = AuthorityOriginalInventoryEffects.prototype.inventoryChanged
export let nativeTargetHeldGold!: typeof AuthorityServer.prototype.readNativeTargetHeldGold
export function readAuthorityNativeTargetHeldGold(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['readNativeTargetHeldGold']>
): void {
  Reflect.apply(nativeTargetHeldGold, server, args)
}
export let nativeTargetOrdinaryHeldWeight!: typeof AuthorityServer.prototype.readNativeTargetOrdinaryHeldWeight
export function readAuthorityNativeTargetOrdinaryHeldWeight(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['readNativeTargetOrdinaryHeldWeight']>
): number {
  return Reflect.apply(nativeTargetOrdinaryHeldWeight, server, args)
}

export let corpseInteractionFactory!: typeof AuthorityServer.prototype.corpseInteractionFactory
export let corpseInteractionServices!: typeof AuthorityServer.prototype.corpseInteractionServices
export function readAuthorityCorpseInteractionFactory(
  server: AuthorityServer,
  token: object,
): CorpseInteractionServices {
  return Reflect.apply(corpseInteractionFactory, server, [token])
}
export function readAuthorityCorpseInteractionServices(
  server: AuthorityServer,
  owner: CorpseInteractions,
): CorpseInteractionServices {
  return Reflect.apply(corpseInteractionServices, server, [owner])
}

export let pcAttackRequestServices!: typeof AuthorityServer.prototype.pcAttackRequestServices
export function readAuthorityServerPcAttackRequestServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcAttackRequestServices']>
): ReturnType<AuthorityServer['pcAttackRequestServices']> {
  return sourceAttackFactoryApply(pcAttackRequestServices, server, args)
}
export let pcCombatIntentionServicesRead!: typeof AuthorityServer.prototype.pcCombatIntentionServices
export function readAuthorityServerPcCombatIntentionServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcCombatIntentionServices']>
): ReturnType<AuthorityServer['pcCombatIntentionServices']> {
  return sourceAttackFactoryApply(pcCombatIntentionServicesRead, server, args)
}

export let pcStrikeServices!: typeof AuthorityServer.prototype.pcStrikeServices
export let sourceDialogueNpcInputs!: typeof AuthorityServer.prototype.withSourceDialogueNpc
export let sourceDialoguePlayerInputs!: typeof AuthorityServer.prototype.withSourceDialoguePlayer
export function withAuthoritySourceDialoguePlayer<T>(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  player: AuthorityEntity,
  draft: ScriptTransactionDraft,
  body: (review: () => void) => T,
): T {
  return sourceAttackFactoryApply(sourceDialoguePlayerInputs, server, [world, player, draft, body]) as T
}
export function withAuthoritySourceDialogueNpc<T>(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  speaker: AuthorityEntity,
  listener: AuthorityEntity,
  draft: ScriptTransactionDraft,
  body: (
    review: () => void,
    prepareNpcInterruption: () => void,
    preparePlayerWalkingInterruption: (token: object) => void,
  ) => T,
): T {
  return sourceAttackFactoryApply(sourceDialogueNpcInputs, server, [world, speaker, listener, draft, body]) as T
}
export let nativeDialogueVicinityServices!: typeof AuthorityServer.prototype.nativeDialogueVicinityServices
export let sourceDialogueVicinityServices!: typeof AuthorityServer.prototype.sourceDialogueVicinityServices
export function readAuthoritySourceDialogueVicinityServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['sourceDialogueVicinityServices']>
): ReturnType<AuthorityServer['sourceDialogueVicinityServices']> {
  return sourceAttackFactoryApply(sourceDialogueVicinityServices, server, args)
}
export function readAuthorityNativeDialogueVicinityServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['nativeDialogueVicinityServices']>
): ReturnType<AuthorityServer['nativeDialogueVicinityServices']> {
  return sourceAttackFactoryApply(nativeDialogueVicinityServices, server, args)
}
export function readAuthorityServerPcStrikeServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcStrikeServices']>
): ReturnType<AuthorityServer['pcStrikeServices']> {
  return sourceAttackFactoryApply(pcStrikeServices, server, args)
}
export let pcStrikeCleanupServices!: typeof AuthorityServer.prototype.pcStrikeCleanupServices
export function readAuthorityServerPcStrikeCleanupServices(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['pcStrikeCleanupServices']>
): ReturnType<AuthorityServer['pcStrikeCleanupServices']> {
  return sourceAttackFactoryApply(pcStrikeCleanupServices, server, args)
}

export let npcDestructionFactoryRead!: typeof AuthorityServer.prototype.npcDestructionFactory
export let npcDestructionServicesRead!: typeof AuthorityServer.prototype.npcDestructionServices
export let npcDestructionRestoreAssert!: typeof AuthorityServer.prototype.assertNpcDestructionRestore
export let npcDestructionAiAssert!: typeof AuthorityServer.prototype.assertNpcDestructionAiEventsAbsent
export function readAuthorityNpcDestructionFactory(
  server: AuthorityServer,
  token: object,
): AuthorityNpcDestructionServices {
  return Reflect.apply(npcDestructionFactoryRead, server, [token])
}
export function readAuthorityNpcDestructionServices(
  server: AuthorityServer,
  owner: AuthorityOriginalNpcDestruction,
): AuthorityNpcDestructionServices {
  return Reflect.apply(npcDestructionServicesRead, server, [owner])
}
export function assertAuthorityNpcDestructionRestore(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertNpcDestructionRestore']>
): void {
  Reflect.apply(npcDestructionRestoreAssert, server, args)
}
export function assertAuthorityNpcDestructionAiEventsAbsent(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['assertNpcDestructionAiEventsAbsent']>
): void {
  Reflect.apply(npcDestructionAiAssert, server, args)
}

export let npcDirectPhysicalRead!: typeof AuthorityServer.prototype.npcDirectPhysicalExpected
export function readAuthorityNpcDirectPhysicalExpected(
  server: AuthorityServer,
  corpse: AuthorityOriginalNpcCorpse,
  actor: AuthorityEntity,
): boolean {
  return Reflect.apply(npcDirectPhysicalRead, server, [corpse, actor])
}

export let pcUnconsciousRestoreRequest!: typeof AuthorityServer.prototype.nativePcUnconsciousResourceRestore
export function readAuthorityServerPcUnconsciousResourceRestore(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['nativePcUnconsciousResourceRestore']>
): OriginalNativeCombatCheckpoint {
  return sourceAttackFactoryApply(pcUnconsciousRestoreRequest, server, args)
}
export let followerAiOwnerRead!: typeof AuthorityServer.prototype.readOriginalFollowerAiOwner
export const followerDialoguePrepare = AuthorityAi.prototype.prepareOriginalFollowerDialogueInterruption
export function readAuthorityOriginalFollowerAiOwner(server: AuthorityServer): AuthorityOriginalFollowerAi | null {
  return Reflect.apply(followerAiOwnerRead, server, [])
}

export function readAuthorityServerSourceDefenderInputBindings(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  target: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityServer['sourceDefenderInputBindings']> {
  return Reflect.apply(sourceDefenderInputBindingsRead, server, [world, target, draft])
}

export let sourceExperienceRoutes:
  | Pick<
      typeof import('../AuthorityOriginalSpellWorld'),
      'snapshotAuthorityOriginalSourceNpcExperience' | 'validateAuthorityOriginalSourceNpcExperience'
    >
  | undefined
export function sourceExperienceApi() {
  return (sourceExperienceRoutes ??=
    require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
}
export function sourceNpcExperienceSnapshot(world: AuthorityOriginalSpellWorld) {
  return sourceExperienceApi().snapshotAuthorityOriginalSourceNpcExperience(world)
}
export function validateSourceNpcExperience(world: AuthorityOriginalSpellWorld, input: unknown) {
  return sourceExperienceApi().validateAuthorityOriginalSourceNpcExperience(world, input)
}

export const sourceNpcResourceInitialize = AuthoritySourceNpcResources.prototype.initialize,
  sourceNpcResourceFatigueRecover = AuthoritySourceNpcResources.prototype.recoverFatigue,
  sourceNpcResourceRestingRecover = AuthoritySourceNpcResources.prototype.recoverResting
export let sourceNpcResourceOwnersRead!: typeof AuthorityServer.prototype.readSourceNpcResourceOwners
export function readAuthoritySourceNpcResourceOwners(
  server: AuthorityServer,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  coordinator?: unknown,
): AuthoritySourceNpcResourceOwners {
  return sourceAttackFactoryApply(sourceNpcResourceOwnersRead, server, [world, actor, coordinator])
}
export let sourceNpcBodyOwnersRead!: typeof AuthorityServer.prototype.readSourceNpcBodyOwners
export function readAuthoritySourceNpcBodyOwners(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['readSourceNpcBodyOwners']>
): ReturnType<AuthorityServer['readSourceNpcBodyOwners']> {
  return sourceAttackFactoryApply(sourceNpcBodyOwnersRead, server, args)
}

export let applyIndependentNpcMelee!: typeof AuthorityServer.prototype.applyIndependentNpcMelee
export function applyAuthorityIndependentNpcMelee(
  server: AuthorityServer,
  ...args: Parameters<AuthorityServer['applyIndependentNpcMelee']>
): boolean {
  return Reflect.apply(applyIndependentNpcMelee, server, args)
}
