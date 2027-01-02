import { authorityProfile } from '../../../shared/profiler/runtime'
import { cancelUncommittedCombatWindup, refundSupersededTurnBasedMove } from './methods-7'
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
import GameplayRuntime, {
  isBetaCommandType,
  type BetaAuthoritativeMapEntitySeed,
  type GameplayCheckpoint,
} from '../GameplayRuntime'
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
  PROTOCOL_VERSION,
  actorAnimationSnapshot,
  checkpointError,
  npcWorldCheckpoint,
  npcWorldMovementCheckpoint,
  npcWorldRunCheckpoint,
  pcWorldCheckpoint,
  readNpcMotionWorldCheckpoint,
  resourceNpcCheckpoint,
  type AttributeCommand,
  type BuyMerchantCommand,
  type CloseConversationCommand,
  type CloseMerchantCommand,
  type CommandBase,
  type CommandSocket,
  type CraftCommand,
  type DisciplineCommand,
  type GroundCommand,
  type OriginalNpcMotionWorldCheckpoint,
  type ReplyCommand,
  type SellMerchantCommand,
  type SkillCommand,
  type TargetCommand,
  type TransferCommand,
} from './support'
import {
  sourceNpcExperienceSnapshot,
} from '../AuthorityServer'

export function _m_buyAttribute(_self: AuthorityServer, command: AttributeCommand) {
  try {
    _self.originalConversations?.invalidate()
  } catch (error) {
    return _self.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error))
  }
  if (!_self.currentRevision(command.expectedRevision)) {
    return _self.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before purchasing')
  }
  let transaction: Transaction | undefined, character: ReturnType<CharacterProgression['view']>
  let inventory: ActorInventory
  try {
    transaction = prepareOwnWrites(_self.progression.purchaseWrites(command.statId))
    transaction.apply()
    character = _self.characterView()
    const owned = _self.ownership.actorInventory()
    if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
    inventory = _self.privateItemResult({ kind: 'buy-attribute', inventory: owned }).inventory!
  } catch (failure) {
    transaction?.rollback()
    const code = [
      'INSUFFICIENT_POINTS',
      'ATTRIBUTE_AT_MAX',
      'PROGRESSION_UNAVAILABLE',
      'INVENTORY_UNAVAILABLE',
    ].includes(String(errorCode(failure)))
      ? String(errorCode(failure))
      : 'PROGRESSION_UNAVAILABLE'
    return _self.reject(
      command.id,
      code,
      code === 'INSUFFICIENT_POINTS'
        ? 'Not enough Character Points.'
        : code === 'ATTRIBUTE_AT_MAX'
          ? 'Attribute is at its maximum.'
          : code === 'INVENTORY_UNAVAILABLE'
            ? 'Carried item weights could not be safely verified.'
            : 'Character progression could not be safely updated',
    )
  }
  _self.invalidateConversations()
  // Attribute choices, balances and derived values stay in the owner's ACK.
  _self.lastCommand = { id: command.id, type: 'buy-attribute', status: 'completed', result: { kind: 'buy-attribute' } }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: { kind: 'buy-attribute', statId: command.statId, character, inventory },
    revision: _self.revision,
  }
}

export function _m_buySkill(_self: AuthorityServer, command: SkillCommand) {
  if (_self.progression.disciplineRules) return _self.buyTechnical(command)
  try {
    _self.originalConversations?.invalidate()
  } catch (error) {
    return _self.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error))
  }
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before purchasing')
  let transaction: Transaction | undefined, character: ReturnType<CharacterProgression['view']>
  try {
    transaction = prepareOwnWrites(_self.progression.skillPurchaseWrites(command.skillId))
    transaction.apply()
    character = _self.characterView()
  } catch (error) {
    transaction?.rollback()
    const code = errorCode(error)
    return _self.reject(
      command.id,
      [
        'INSUFFICIENT_POINTS',
        'SKILL_AT_MAX',
        'SKILL_STAT_LIMIT',
        'SKILLS_UNAVAILABLE',
        'CREATION_REQUIRED',
        'INVALID_COMMAND',
      ].includes(String(code))
        ? String(code)
        : 'PROGRESSION_UNAVAILABLE',
      errorMessage(error),
    )
  }
  _self.invalidateConversations()
  // Rank choices and the remaining CP bank belong only to the owner's ACK.
  _self.lastCommand = { id: command.id, type: 'buy-skill', status: 'completed', result: { kind: 'buy-skill' } }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: { kind: 'buy-skill', skillId: command.skillId, character },
    revision: _self.revision,
  }
}

export function _m_inspectSchematics(_self: AuthorityServer, command: CommandBase) {
  try {
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: _self._p_schematics?.view() ?? { kind: 'schematics', supported: false },
    }
  } catch (error) {
    return _self.reject(command.id, 'SCHEMATICS_UNAVAILABLE', errorMessage(error))
  }
}

export function _m_craftSchematic(_self: AuthorityServer, command: CraftCommand) {
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh schematics before combining items')
  if (!_self._p_schematics)
    return _self.reject(command.id, 'SCHEMATICS_UNAVAILABLE', 'Schematic crafting is unavailable for this character')
  let tx: PreparedScriptTransaction | undefined,
    published = false
  try {
    let outputs: readonly string[] = []
    tx = _self.scripts.engine.prepareDraft(draft => {
      outputs = _self._p_schematics!.craft(command.schematicId, draft)
    })
    tx.commit()
    const owned = _self.ownership.actorInventory()
    if (owned.code !== undefined) throw new Error(owned.message)
    const { kind: _kind, ...inventory } = _self.privateItemResult({ kind: 'inventory', ...owned }),
      schematics = _self._p_schematics.view()
    // Keep every projection inside the undo window, including recipe
    // readiness after consumption. Publication is the irreversible boundary.
    published = true
    tx.flushEffects()
    if (tx.publicationErrors.length) throw new Error(tx.publicationErrors[0]!.message)
    _self.assertHealthyWorld()
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.lastCommand = { id: command.id, type: 'craft', status: 'completed', result: { kind: 'craft' } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      revision: _self.revision,
      result: { kind: 'craft', schematicId: command.schematicId, outputs: [...outputs], inventory, schematics },
    }
  } catch (error) {
    if (!published) tx?.rollback()
    else {
      _self.worldFault ??= new Error('Crafting committed but publication failed: ' + errorMessage(error))
      void _self.stop()
    }
    return _self.reject(command.id, published ? 'CRAFT_COMMITTED' : 'CRAFT_FAULT', errorMessage(error))
  }
}

export function _m_buyTechnical(_self: AuthorityServer, command: DisciplineCommand | SkillCommand) {
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before learning')
  if (!_self._p_expertiseEffects || !_self.progression.disciplineRules)
    return _self.reject(command.id, 'DISCIPLINES_UNAVAILABLE', 'Technical learning is unavailable for this character')
  let tx: PreparedScriptTransaction | undefined,
    published = false
  try {
    tx = _self.scripts.engine.prepareDraft(draft => {
      if (command.type === 'learn-discipline') _self._p_expertiseEffects!.learn(command.disciplineId, draft)
      else _self._p_expertiseEffects!.purchaseSkill(command.skillId, draft)
    })
    tx.commit()
    const character = _self.characterView(),
      owned = _self.ownership.actorInventory()
    if (owned.code !== undefined) throw new Error(owned.message)
    const { kind: _kind, ...inventory } = _self.privateItemResult({ kind: 'inventory', ...owned })
    // Every private projection is prepared while rollback is still possible.
    published = true
    tx.flushEffects()
    if (tx.publicationErrors.length) throw new Error(tx.publicationErrors[0]!.message)
    _self.assertHealthyWorld()
    _self.invalidateConversations()
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: {
        kind: command.type,
        ...(command.type === 'learn-discipline'
          ? { disciplineId: command.disciplineId }
          : { skillId: command.skillId }),
        character,
        inventory,
      },
      revision: _self.revision,
    }
  } catch (error) {
    if (!published) tx?.rollback()
    else {
      _self.worldFault ??= new Error('Technical learning committed but publication failed: ' + errorMessage(error))
      void _self.stop()
    }
    // A guarded native draft adds source diagnostics around a domain error.
    // Preserve only these known purchase refusals through that bounded chain.
    const refusals = [
      'INSUFFICIENT_POINTS',
      'DISCIPLINE_AT_MAX',
      'DISCIPLINE_INTELLIGENCE',
      'SKILL_AT_MAX',
      'SKILL_STAT_LIMIT',
    ]
    let code = 'DISCIPLINES_UNAVAILABLE',
      cause: unknown = error
    for (let depth = 0; depth < 8 && cause instanceof Error; depth++, cause = cause.cause) {
      const value = String(errorCode(cause))
      if (refusals.includes(value)) {
        code = value
        break
      }
    }
    return _self.reject(command.id, published ? 'LEARNING_COMMITTED' : code, errorMessage(error))
  }
}

export function _m_converse(_self: AuthorityServer, socket: CommandSocket, command: TargetCommand | ReplyCommand | CloseConversationCommand) {
  if (command.type === 'reply' && !_self.currentRevision(command.expectedRevision)) {
    return _self.reject(command.id, 'STALE_REVISION', 'The world changed; speak to the NPC again')
  }
  const source = _self.originalConversations?.targets.has(command.targetId) ? _self.originalConversations : null
  let outcome
  try {
    if (command.type === 'talk') {
      _self.merchants?.invalidate(socket)
      if (source && _self.conversations.active && _self.conversations.active.socket !== socket)
        return _self.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
      if (!source) {
        if (_self.originalConversations?.active && _self.originalConversations.active.socket !== socket)
          return _self.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
        _self.originalConversations?.invalidate(socket)
      }
    }
    const service = source ?? _self.conversations
    outcome =
      command.type === 'talk'
        ? service.talk(command.targetId, socket, _self.player)
        : command.type === 'close-conversation'
          ? service.closeConversation(command, socket, _self.player)
          : service.reply(command as ReplyCommand, socket, _self.player)
  } catch (_) {
    return _self.reject(command.id, 'QUEST_UNAVAILABLE', 'The conversation could not be safely read')
  }
  if (outcome.code !== undefined) return _self.reject(command.id, outcome.code, outcome.message)
  let interruptedAction = false
  if (!_self.options.pcMotion && command.type === 'talk') {
    if (cancelUncommittedCombatWindup(_self)) interruptedAction = true
    if (_self.movement) {
      refundSupersededTurnBasedMove(_self, _self.movement)
      _self.movement = null
      interruptedAction = true
    }
  }
  if (source && command.type === 'talk') _self.conversations.invalidate()
  const aiChanged = _self.ai?.cancel(_self.activeConversation?.targetId, 'conversation') ?? false
  if (outcome.changed) {
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    _self.publish()
  } else if (interruptedAction) {
    _self.publish()
  } else if (aiChanged) _self.publish(false)
  source?.recordRevision(_self.mutationRevision)
  if (outcome.result.kind === 'merchant') _self.merchants?.recordRevision(_self.mutationRevision)
  const result =
    source && outcome.result.kind === 'conversation'
      ? { ...outcome.result, journal: _self.conversations.journal(), character: _self.characterView() }
      : outcome.result
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result,
    revision: _self.revision,
  }
}

export function _m_closeMerchant(_self: AuthorityServer, socket: CommandSocket, command: CloseMerchantCommand) {
  if (!_self.merchants) return _self.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
  try {
    const result = _self.merchants.close(socket, _self.player, command.targetId, command.sessionId)
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result,
      revision: _self.revision,
    }
  } catch (error) {
    return _self.reject(
      command.id,
      errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT',
      errorMessage(error),
    )
  }
}

export function _m_buyMerchant(_self: AuthorityServer, socket: CommandSocket, command: BuyMerchantCommand) {
  if (!_self.merchants) return _self.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh the merchant before purchasing')
  const unchanged = () =>
    _self.merchants!.offerUnchanged(socket, _self.player, command.targetId, command.sessionId, command.offerId)
  try {
    const purchased = _self.merchants.buy(socket, _self.player, command.targetId, command.sessionId, command.offerId)
    if (purchased.publicationFault) console.error('Committed merchant publication:', purchased.publicationFault)
    if (!purchased.outcome.ok) {
      if (purchased.outcome.hooksRan) {
        _self.lastCommand = {
          id: command.id,
          type: command.type,
          status: 'completed',
          result: { kind: 'merchant-purchase-rejected' },
        }
        _self.publish()
      }
      return {
        ..._self.reject(
          command.id,
          purchased.outcome.reason === 'insufficient-funds' ? 'INSUFFICIENT_GOLD' : 'MERCHANT_ITEM_REJECTED',
          purchased.outcome.reason === 'insufficient-funds'
            ? 'You do not have enough Gold for this offer'
            : 'The item transfer was refused; no payment was made',
        ),
        ...(!purchased.outcome.hooksRan && unchanged() ? { merchantUnchanged: true } : {}),
      }
    }
    _self.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'merchant' } }
    // Successful preparation installed a replacement lease with no revision
    // yet. It survives this purchase publication, then binds to that mutation.
    try {
      _self.publish()
      _self.merchants.recordRevision(_self.mutationRevision)
    } catch {
      // Goods/Gold already committed. Revoke the undisclosed replacement
      // capability; a later mutation must never inherit an unbound lease.
      _self.merchants.retire(socket)
      return _self.reject(
        command.id,
        'PURCHASE_COMMITTED',
        'The purchase committed, but its view could not be published. Refresh your inventory and speak to the merchant again',
      )
    }
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: purchased.page!,
      revision: _self.revision,
    }
  } catch (error) {
    return {
      ..._self.reject(
        command.id,
        errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT',
        errorMessage(error),
      ),
      ...(unchanged() ? { merchantUnchanged: true } : {}),
    }
  }
}

export function _m_sellMerchant(_self: AuthorityServer, socket: CommandSocket, command: SellMerchantCommand) {
  if (!_self.merchants) return _self.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
  if (!_self.currentRevision(command.expectedRevision))
    return _self.reject(command.id, 'STALE_REVISION', 'Refresh the merchant before selling')
  const unchanged = () =>
    _self.merchants!.offerUnchanged(socket, _self.player, command.targetId, command.sessionId, command.offerId, 'sell')
  try {
    const sold = _self.merchants.sell(socket, _self.player, command.targetId, command.sessionId, command.offerId)
    if (sold.publicationFault) console.error('Committed merchant publication:', sold.publicationFault)
    _self.lastCommand = {
      id: command.id,
      type: command.type,
      status: 'completed',
      result: { kind: sold.outcome.ok ? 'merchant' : 'merchant-sale-rejected' },
    }
    // Goods, payment and permitted hook effects have already committed.
    // Revoke a replacement capability if publishing fails; an ACK failure
    // must never imply that retrying the old sale is safe.
    try {
      _self.publish()
      _self.merchants.recordRevision(_self.mutationRevision)
    } catch {
      _self.merchants.retire(socket)
      return _self.reject(
        command.id,
        'SALE_COMMITTED',
        'The merchant transaction committed, but its view could not be published. Refresh your inventory and speak to the merchant again',
      )
    }
    if (!sold.outcome.ok)
      return _self.reject(command.id, 'MERCHANT_ITEM_REJECTED', 'The item transfer was refused; no payment was made')
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result: sold.page!,
      revision: _self.revision,
    }
  } catch (error) {
    return {
      ..._self.reject(
        command.id,
        errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT',
        errorMessage(error),
      ),
      ...(unchanged() ? { merchantUnchanged: true } : {}),
    }
  }
}

export function _m_itemSpellActionContext(_self: AuthorityServer): string | null {
  if (_self._p_nativeAwayFromCombatMap()) return null
  if (!_self.itemSpellBackend) return null
  const canAct = _self.combat.canAct(_self.player.id),
    isBusy = _self.combat.isBusy(_self.player.id)
  if (!_self.sourceSpellWorld) return JSON.stringify([canAct, isBusy])
  const has189 = Boolean(_self.itemSpellContent?.definition(189) && _self.spellEyeCandyContent?.definition(189, 2))
  if (!_self.originalSpellCasting)
    return JSON.stringify([canAct, isBusy, false, false, has189 ? [false, false] : false])
  const npcTarget = _self._p_findLiveSourceItemSpellTarget(ORIGINAL_SALVE_17190_TARGET)
  const pcTarget = _self._p_findLiveSourceItemSpellTarget(_self.player.id)
  const requests: { target: AuthorityEntity; spellId: 150 | 189 }[] = []
  let npc150 = -1,
    pc150 = -1,
    npc189 = -1,
    pc189 = -1
  if (npcTarget) {
    npc150 = requests.length
    requests.push({ target: npcTarget, spellId: 150 })
  }
  if (pcTarget) {
    pc150 = requests.length
    requests.push({ target: pcTarget, spellId: 150 })
  }
  if (has189) {
    if (npcTarget) {
      npc189 = requests.length
      requests.push({ target: npcTarget, spellId: 189 })
    }
    if (pcTarget) {
      pc189 = requests.length
      requests.push({ target: pcTarget, spellId: 189 })
    }
  }
  const results = requests.length
    ? AuthorityOriginalSpellWorld.prototype.readPrivateInventoryItemUseEligibilities.call(
        _self.sourceSpellWorld,
        requests,
      )
    : []
  const ready = (index: number) => index >= 0 && results[index]!.ready
  return JSON.stringify([canAct, isBusy, ready(npc150), ready(pc150), has189 ? [ready(npc189), ready(pc189)] : false])
}

export function _m_itemSpellInventoryContext(_self: AuthorityServer, 
  snapshot: {
    resources?: ReturnType<AuthorityResources['publicView']>
    combat?: ReturnType<AuthorityCombat['publicView']>
  },
  actionContext?: string | null,
): string | null {
  if (!_self.itemSpellBackend || _self._p_nativeAwayFromCombatMap()) return null
  const resolvedAction = actionContext !== undefined ? actionContext : _self.itemSpellActionContext()
  if (_self.sourceSpellWorld) {
    const rows = snapshot.resources?.actors.filter(
      actor => actor.id === _self.player.id || actor.id === ORIGINAL_SALVE_17190_TARGET,
    )
    if (!rows || rows.length !== 2) throw new Error('Selected source item-spell inventory context is unavailable')
    return JSON.stringify([
      _self.scriptEpoch,
      _self.mapId,
      snapshot.resources!.epoch,
      rows.map(actor => [
        actor.id,
        actor.profile,
        actor.life,
        actor.hitPoints,
        actor.maxHitPoints,
        actor.fatiguePoints,
        actor.maxFatigue,
      ]),
      resolvedAction,
    ])
  }
  const resources = snapshot.resources,
    actor = resources?.actors.find(row => row.id === _self.player.id),
    combat = snapshot.combat?.actors.find(row => row.id === _self.player.id)
  if (!resources || !actor || !combat) throw new Error('Controlled item-spell inventory context is unavailable')
  return JSON.stringify([
    _self.scriptEpoch,
    _self.mapId,
    resources.epoch,
    actor.id,
    actor.profile,
    actor.life,
    actor.hitPoints,
    actor.maxHitPoints,
    actor.fatiguePoints,
    actor.maxFatigue,
    resolvedAction,
  ])
}

export function _m_privateItemResult<T extends ItemResult>(_self: AuthorityServer, result: T): T {
  // Ownership validation, approach signatures and the immutable ledger retain
  // their generic rows. Only the requesting owner's ACK receives these names.
  const rows = (items: InventoryItem[]) =>
    (_self.equipment?.annotate(_self.ownership.privateItems(items)) || _self.ownership.privateItems(items)).map(row => {
      const entity = _self.ownership.items.get(row.id)?.entity,
        potion = entity && _self.potionInventory?.source(entity)
      if (row.type === 'Ammo') {
        if (!entity || entity.base.type !== 'Ammo' || !_self.ammunition)
          throw new Error('Private Ammo item requires its genuine quantity owner')
        const ammunition = readAuthorityAmmoItemProjection(_self.ammunition, entity)
        if (!ammunition) throw new Error('Private Ammo item is outside the genuine quantity owner')
        return {
          id: row.id,
          slot: row.slot,
          label: _self.itemDisplay?.labelFor(entity, row.label) || row.label,
          type: 'Ammo',
          prototypeId: row.prototypeId,
          quantity: ammunition.quantity,
          ammunition: { profile: 'original-ammunition-v1' as const, type: ammunition.type },
          ...(row.weight === undefined ? {} : { weight: row.weight }),
        }
      }
      const transfer = potion && _self.admittedPotion(row.id),
        holder = transfer?.parent ? _self.ownership.owners.get(transfer.parent) : undefined
      const canTransfer =
        transfer &&
        (transfer.parent === _self.player.sourcePath ||
          (holder?.entity.base.type === 'Container' && holder.usableContainer))
      const nativeGold = _self.admittedGroundGold(row.id),
        canTransferGold =
          nativeGold &&
          _self.gold!.amount(row.id) > 0 &&
          (nativeGold.parent === _self.player.sourcePath ||
            (nativeGold.parent !== null &&
              (_self.ownership.isNativeContainerOwner(nativeGold.parent) ||
                (nativeGold.parent === _self._p_corpseInteractions?.targetId &&
                  _self._p_corpseInteractions.canTakeGold(row.id)))))
      const ordinary = _self.admittedOrdinaryItem(row.id),
        ordinaryHolder = ordinary?.parent ? _self.ownership.inventoryOwnerRecord(ordinary.parent) : undefined,
        canTransferOrdinary =
          ordinary &&
          (ordinary.parent === _self.player.sourcePath ||
            (ordinaryHolder?.entity.base.type === 'Container' && ordinaryHolder.usableContainer) ||
            (ordinary.parent === _self._p_corpseInteractions?.targetId &&
              _self._p_corpseInteractions.canTakeOrdinary(row.id)))
      return {
        ...row,
        label: potion?.label || _self.itemDisplay?.labelFor(entity, row.label) || row.label,
        ...(canTransferGold
          ? { transfer: { profile: 'original-gold-transfer-v1' as const } }
          : canTransferOrdinary
            ? { transfer: { profile: 'original-item-transfer-v1' as const } }
            : canTransfer
              ? { transfer: { profile: 'original-potion-transfer-v1' as const } }
              : {}),
        ...(_self.heldPotion(row.id)
          ? { use: { profile: 'original-potion-use-v1' as const } }
          : _self.heldNewspaper(row.id)
            ? { use: { profile: 'original-newspaper-use-v1' as const, targetIds: [_self.player.id] as [string] } }
            : _self.heldSchematic(row.id)
              ? { use: { profile: 'original-schematic-use-v1' as const, targetIds: [_self.player.id] as [string] } }
              : _self.heldWrittenText(row.id)
                ? { use: { profile: 'original-written-use-v1' as const, targetIds: [_self.player.id] as [string] } }
                : _self.heldTechnicalManual(row.id)
                  ? { use: { profile: 'original-manual-use-v1' as const, targetIds: [_self.player.id] as [string] } }
                  : _self.heldItemSpell(row.id)
                    ? {
                        use: {
                          profile: 'original-item-spell-use-v1' as const,
                          targetIds: (_self.sourceSpellWorld
                            ? [_self.player.id, ORIGINAL_SALVE_17190_TARGET]
                            : [_self.player.id]
                          ).filter(id => _self.itemSpellTarget(id, _self.heldItemSpell(row.id)!.spellId) !== null),
                        },
                      }
                    : {}),
        ...(_self.heldGroundGold(row.id) ||
        ordinary?.parent === _self.player.sourcePath ||
        _self.ownership.canDrop(row.id) ||
        (potion &&
          _self.nativeItemTransfers &&
          _self.itemDecay &&
          _self.ownership.itemView(row.id)?.parent === _self.player.sourcePath)
          ? { canDrop: true }
          : {}),
      }
    })
  const sourceTarget = _self.sourceSpellWorld
    ? (_self.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET, 150) ??
      (_self.itemSpellContent?.definition(189) && _self.spellEyeCandyContent?.definition(189, 2)
        ? _self.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET, 189)
        : null))
    : null
  const useTargets =
    _self.potionInventory ||
    _self.originalSpellCasting ||
    _self.originalNewspapers ||
    _self.writtenContent ||
    _self._p_schematics
      ? {
          useTargets: [
            ...(_self.originalNewspapers || _self.writtenContent || _self._p_schematics
              ? [{ id: _self.player.id, label: 'You' }]
              : []),
            ...(_self.sourceSpellWorld &&
            (_self.itemSpellTarget(_self.player.id, 150) ||
              (_self.itemSpellContent?.definition(189) &&
                _self.spellEyeCandyContent?.definition(189, 2) &&
                _self.itemSpellTarget(_self.player.id, 189)))
              ? [{ id: _self.player.id, label: 'You' }]
              : []),
            ...(_self.combat?.publicView()?.actors ?? []).flatMap(actor =>
              _self.potionTarget(actor.id)
                ? [{ id: actor.id, label: actor.id === _self.player.id ? 'You' : _self.combat.label(actor.id)! }]
                : [],
            ),
            ...(sourceTarget
              ? [
                  {
                    id: sourceTarget.sourcePath,
                    label: (_self.itemDisplay?.labelFor(sourceTarget, 'NPC') ?? 'NPC').trim().slice(0, 128) || 'NPC',
                  },
                ]
              : []),
          ].filter((row, index, rows) => rows.findIndex(other => other.id === row.id) === index),
        }
      : {}
  const equipment = _self.equipment?.view()
  const nativeCombatMode =
    _self.options.pcMotion && _self.sourceSpellWorld
      ? (
          require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
        ).readAuthorityOriginalPcCombatMode(_self.sourceSpellWorld, _self.player)
      : null
  const equipmentView = equipment?.supported
    ? {
        equipment:
          _self._p_sourceDaggerEquipment && nativeCombatMode
            ? { ...equipment, combatMode: nativeCombatMode.enabled }
            : equipment,
      }
    : nativeCombatMode
      ? { nativeCombatMode }
      : {}
  const expertise = _self._p_expertiseEffects ? { expertise: _self._p_expertiseEffects.projection() } : {}
  // Ordinary crate contents can include original ammo outside this world's
  // quantity roster. Such rows cannot be offered through the inventory UI.
  const containerItems =
    _self._p_sourceDaggerEquipment && result.targetId && _self.containers.states.has(result.targetId)
      ? result.items?.filter(row => row.type !== 'Ammo' || _self.ownership.isNativeItem(row.id))
      : result.items
  return {
    ...result,
    ...(result.kind === 'inventory' ? { ...equipmentView, ...useTargets, ...expertise } : {}),
    ...(Array.isArray(containerItems) ? { items: rows(containerItems) } : {}),
    ...(result.ground ? { ground: _self.groundDescriptor(result.ground) } : {}),
    ...(result.inventory
      ? {
          inventory: {
            ...result.inventory,
            items: rows(result.inventory.items),
            ...equipmentView,
            ...useTargets,
            ...expertise,
          },
        }
      : {}),
  }
}

export function _m_admittedOrdinaryItem(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.merchantInventoryHost || !_self.nativeItemTransfers || !_self.itemDecay || !_self.nativeItemDrops)
    return null
  const view = _self.ownership.itemView(id, draft)
  // Starting clothing has an internal lifecycle owner for corpse spill and
  // destruction. That proof does not implement the ordinary public transfer,
  // pickup replica or equipment contract for Armor.
  const dagger =
    view &&
    _self.ownership.hasNativeDaggerSource(id, draft) &&
    (view.parent === null || view.parent !== _self.ownership.items.get(id)?.initialOwner)
  return view &&
    !view.destroyed &&
    (['Food', 'Generic', 'Written'].includes(view.entity.base.type) || dagger) &&
    _self.ownership.isNativeItem(id, draft) &&
    _self.merchantInventoryHost.reviewNativeItem(view.entity)
    ? view
    : null
}

export function _m_transferOrdinaryItem(_self: AuthorityServer, command: GroundCommand | TransferCommand, native = false) {
  let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined
  let published = false
  try {
    const itemId = command.type === 'pickup' ? command.targetId : 'itemId' in command ? command.itemId : null
    if (!itemId) return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer these scripted items individually')
    const admitted = (id: string, draft?: ScriptTransactionDraft) =>
      native ? _self.admittedOrdinaryItem(id, draft) : _self.admittedPotion(id, draft)
    const incoming = admitted(itemId)
    if (!incoming)
      return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'This item has no admitted native transfer capability')
    const taking = command.type === 'take' || command.type === 'pickup'
    if (!taking && _self.ownership.hasNativeDaggerSource(itemId) && _self.equipment.containsEquipped(itemId))
      return _self.reject(command.id, 'ITEM_EQUIPPED', 'Unequip the dagger before moving it')
    const expectedParent =
      command.type === 'pickup' ? null : command.type === 'take' ? command.targetId : _self.player.sourcePath
    if (incoming.parent !== expectedParent)
      return _self.reject(command.id, 'UNKNOWN_ITEM', 'The item is no longer in the expected inventory')
    if (command.type === 'pickup') {
      const target = _self.ownership.groundTarget(itemId)
      if (target.code !== undefined) return _self.reject(command.id, target.code, target.message)
      const origin = position(_self.player),
        point = position(incoming.entity)
      if (
        incoming.map !== _self.map ||
        incoming.entity.scriptOff === true ||
        incoming.entity.base.flags.hasAny(['Off', 'DontDraw']) ||
        Math.abs(origin[0] - point[0]) + Math.abs(origin[1] - point[1]) > 1
      )
        return _self.reject(command.id, 'OUT_OF_RANGE', 'Reach a cardinal neighbor of this item')
    }
    let refused: string | undefined
    transaction = _self.scripts.engine.prepareDraft(draft => {
      const current = admitted(itemId, draft)
      if (!current || current.entity !== incoming.entity || current.parent !== expectedParent)
        throw new Error('Native item changed before transfer')
      if (command.type === 'take' && command.targetId === _self._p_corpseInteractions?.targetId)
        _self._p_corpseInteractions.assertTakeOrdinary(itemId, draft)
      const invocation = {
        scriptId: 'engine:native-item-command',
        attacheeId: itemId,
        triggererId: _self.player.id,
        playerId: _self.player.id,
      }
      if (command.type === 'drop') {
        if (native) {
          const result = _self.dropNativeOrdinaryItem(itemId, draft, invocation)
          if (!result.ok)
            refused =
              result.reason === 'script-veto'
                ? 'The item script prevented dropping'
                : `Native item drop was refused (${result.code})`
          return
        }
        const binding = draft.attachmentBinding(`${itemId}#5`)
        if (
          binding &&
          !draft.invoke({
            ...invocation,
            scriptId: binding.scriptId,
            attachmentId: `${itemId}#5`,
            attachmentPoint: 5,
          })
        ) {
          refused = 'The item script prevented dropping'
          return
        }
        const afterHook = admitted(itemId, draft)
        if (!afterHook || afterHook.parent !== _self.player.sourcePath)
          throw new Error('Drop hook changed the item holder')
        if (
          originalWholeItemRemoveCheck(
            afterHook.entity.item.flags.has('NoDrop') ? 0x20 : 0,
            afterHook.invLocation,
          ) !== 0
        ) {
          refused = 'This item cannot be removed'
          return
        }
        // Explicit owned placement policy: drop at the CURRENT holder tile.
        // Native junk-pile/container merging466E50 is not inferred here.
        const pose = draft.stationaryObjectPose(_self.player.id)
        const token = _self.items.forceRemove(itemId, _self.player.sourcePath, draft, invocation)
        _self.ownership.finishDrop(itemId, token, { mapId: pose.mapId, location: [...pose.location] }, draft)
        _self.itemDecay!.schedule(itemId, ORIGINAL_ITEM_TRANSFER_DECAY_MS, draft)
      } else {
        const recipient = taking ? _self.player.sourcePath : command.targetId
        const result = _self.nativeItemTransfers!.transfer(itemId, recipient, draft, invocation)
        if (!result.ok)
          refused =
            result.reason === 'script-veto'
              ? 'The item script prevented this transfer'
              : `Native inventory rejected this transfer (${result.code})`
      }
    })
    transaction.commit()
    if (native) {
      published = true
      try {
        transaction.flushEffects()
        if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
        _self.assertHealthyWorld()
      } catch (failure) {
        _self.worldFault ??= Object.assign(
          new Error(`Native item committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`),
          { code: 'TRANSFER_COMMITTED' },
        )
        void _self.stop()
        throw _self.worldFault
      }
    }
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    let result: ItemResult = {
      kind: command.type,
      ...(command.type === 'drop'
        ? { itemId }
        : command.type === 'take' || command.type === 'put'
          ? { targetId: command.targetId, itemId }
          : { targetId: command.targetId }),
      inventory,
    }
    if (command.type === 'drop') result.ground = _self.ownership.groundItems().find(row => row.id === itemId)
    if (command.type === 'take' || command.type === 'put') {
      if (_self.ownership.nativeContainerState(command.targetId)?.destroyed) result.items = []
      else {
        const inspected =
          command.targetId === _self._p_corpseInteractions?.targetId
            ? _self._p_corpseInteractions.inspect(command.targetId, _self.player)
            : _self.containers.inspect(command.targetId, _self.player)
        if (inspected.code !== undefined) throw new Error(inspected.message)
        result.items = inspected.result.items
      }
    }
    result = _self.privateItemResult(result)
    if (!native) {
      published = true
      transaction.flushEffects()
    }
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.invalidateConversations()
    _self.lastCommand = {
      id: command.id,
      type: command.type,
      status: 'completed',
      result: {
        kind: command.type,
        ...(command.type === 'drop' && result.ground
          ? { targetId: itemId }
          : command.type === 'take' || command.type === 'put'
            ? { targetId: command.targetId }
            : {}),
      },
    }
    _self.publish()
    if (refused) return _self.reject(command.id, 'TRANSFER_REJECTED', refused)
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result,
      revision: _self.revision,
    }
  } catch (error) {
    if (!published) transaction?.rollback()
    return _self.reject(
      command.id,
      published ? 'TRANSFER_COMMITTED' : 'TRANSFER_FAULT',
      published ? 'Transfer committed; refresh inventory before another action' : errorMessage(error),
    )
  }
}

export function _m_transferNativeItemBatch(_self: AuthorityServer, command: TransferCommand & { type: 'take-all' }, expectedIds: readonly string[]) {
  let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined,
    published = false
  try {
    if (!_self.nativeItemTransfers || !expectedIds.length) throw new Error('Native Take All services are unavailable')
    let itemIds: readonly string[] = []
    transaction = _self.scripts.engine.prepareDraft(draft => {
      for (const id of expectedIds) {
        const current = _self.admittedOrdinaryItem(id, draft)
        if (
          !current ||
          current.parent !== command.targetId ||
          !['Food', 'Generic', 'Written'].includes(current.entity.base.type)
        )
          throw new Error('Native Take All selection changed before transfer')
      }
      itemIds = _self.nativeItemTransfers!.takeAll(command.targetId, draft, {
        scriptId: 'engine:native-item-batch',
        triggererId: _self.player.id,
        playerId: _self.player.id,
      })
      if (JSON.stringify(itemIds) !== JSON.stringify(expectedIds))
        throw new Error('Native Take All selection changed during preparation')
    })
    transaction.commit()
    published = true
    try {
      transaction.flushEffects()
      if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
      _self.assertHealthyWorld()
    } catch (failure) {
      _self.worldFault ??= Object.assign(
        new Error(`Native Take All committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`),
        { code: 'TRANSFER_COMMITTED' },
      )
      void _self.stop()
      throw _self.worldFault
    }
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    const inspected = _self.ownership.nativeContainerState(command.targetId)?.destroyed
      ? null
      : _self.containers.inspect(command.targetId, _self.player)
    if (inspected?.code !== undefined) throw new Error(inspected.message)
    const result = _self.privateItemResult({
      kind: 'take-all',
      targetId: command.targetId,
      itemIds: [...itemIds],
      items: inspected?.result.items ?? [],
      inventory,
    })
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.invalidateConversations()
    _self.lastCommand = {
      id: command.id,
      type: 'take-all',
      targetId: command.targetId,
      status: 'completed',
      result: { kind: 'take-all', targetId: command.targetId },
    }
    _self.publish()
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result,
      revision: _self.revision,
    }
  } catch (failure) {
    if (!published) transaction?.rollback()
    return _self.reject(
      command.id,
      published
        ? 'TRANSFER_COMMITTED'
        : isAuthorityNativeItemBatchRefusal(failure)
          ? 'TRANSFER_REJECTED'
          : 'TRANSFER_FAULT',
      published ? 'Transfer committed; refresh inventory before another action' : errorMessage(failure),
    )
  }
}

export function _m_admittedGroundGold(_self: AuthorityServer, id: string, draft?: ScriptTransactionDraft) {
  if (!_self.goldGroundTransfers || !_self.gold) return null
  const view = _self.ownership.itemView(id, draft)
  return view &&
    !view.destroyed &&
    view.entity.base.type === 'Gold' &&
    view.entity.base.prototype === 9076 &&
    _self.gold.reviewGold(view.entity) &&
    _self.gold.isActive(id, draft) === true
    ? view
    : null
}

export function _m_transferGroundGold(_self: AuthorityServer, command: GroundCommand | Exclude<TransferCommand, { type: 'take-all' }>) {
  let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined,
    published = false
  try {
    const itemId = command.type === 'pickup' ? command.targetId : command.itemId,
      incoming = _self.admittedGroundGold(itemId),
      expectedParent =
        command.type === 'pickup' ? null : command.type === 'take' ? command.targetId : _self.player.sourcePath
    if (!incoming || incoming.parent !== expectedParent)
      return _self.reject(command.id, 'UNKNOWN_ITEM', 'The Gold pile is no longer in the expected place')
    const quantity =
      command.type === 'drop' ? (command.quantity ?? _self.gold!.amount(itemId)) : _self.gold!.amount(itemId)
    if (!integer(quantity) || quantity < 1 || quantity > _self.gold!.amount(itemId))
      return _self.reject(command.id, 'INVALID_QUANTITY', 'Choose an amount held in this Gold pile')
    if (command.type === 'drop' && !_self.heldGroundGold(itemId))
      return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'Select the current native Gold pile before dropping')
    if (command.type === 'pickup') {
      const target = _self.ownership.groundTarget(itemId)
      if (target.code !== undefined) return _self.reject(command.id, target.code, target.message)
      const origin = position(_self.player),
        point = position(incoming.entity)
      if (
        incoming.map !== _self.map ||
        incoming.entity.scriptOff === true ||
        incoming.entity.base.flags.hasAny(['Off', 'DontDraw']) ||
        Math.abs(origin[0] - point[0]) + Math.abs(origin[1] - point[1]) > 1
      )
        return _self.reject(command.id, 'OUT_OF_RANGE', 'Reach a cardinal neighbor of this Gold pile')
    }
    let droppedId: string | undefined,
      preferredHeld: string | undefined,
      merged: boolean | undefined,
      refused: string | undefined
    transaction = _self.scripts.engine.prepareDraft(draft => {
      const current = _self.admittedGroundGold(itemId, draft)
      if (!current || current.entity !== incoming.entity || current.parent !== expectedParent)
        throw new Error('Gold allocation changed before transfer')
      if (command.type === 'take' && command.targetId === _self._p_corpseInteractions?.targetId)
        _self._p_corpseInteractions.assertTakeGold(itemId, draft)
      const invocation = {
        scriptId: 'engine:native-gold-ground',
        attacheeId: itemId,
        triggererId: _self.player.id,
        playerId: _self.player.id,
      }
      if (command.type === 'drop') {
        const outcome = _self.gold!.dropToGround(
          itemId,
          _self.player.sourcePath,
          quantity,
          draft,
          invocation,
          _self.goldGroundTransfers!.groundHost(_self.mapId, draft, invocation),
        )
        droppedId = outcome.droppedId
        preferredHeld = outcome.heldId
      } else {
        const outcome =
          command.type === 'pickup'
            ? _self.gold!.pickupFromGround(
                itemId,
                _self.player.sourcePath,
                draft,
                invocation,
                _self.goldGroundTransfers!.decayHost(draft),
              )
            : _self.gold!.transferNativeGold(
                itemId,
                command.type === 'put' ? command.targetId : _self.player.sourcePath,
                draft,
                invocation,
                _self.goldGroundTransfers!.decayHost(draft),
              )
        if (!outcome.ok) {
          refused =
            outcome.reason === 'script-veto'
              ? 'The Gold script prevented this transfer'
              : `Native Gold transfer was refused (${outcome.code})`
          return
        }
        if (!outcome.gold) throw new Error('Native Gold insertion produced no outcome')
        preferredHeld = outcome.gold.heldId
        merged = outcome.gold.merged
      }
    })
    transaction.commit()
    published = true
    try {
      transaction.flushEffects()
      if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
      _self.assertHealthyWorld()
    } catch (failure) {
      _self.worldFault ??= Object.assign(
        new Error(`Native Gold committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`),
        { code: 'TRANSFER_COMMITTED' },
      )
      void _self.stop()
      throw _self.worldFault
    }
    const inventory = _self.ownership.actorInventory()
    if (inventory.code !== undefined) throw new Error(inventory.message)
    const heldId = _self.finalHeldGold(preferredHeld)
    let result: ItemResult = {
      kind: command.type,
      inventory,
      ...(command.type === 'drop'
        ? { itemId }
        : command.type === 'pickup'
          ? { targetId: itemId }
          : { targetId: command.targetId, itemId }),
    }
    if (!refused) {
      result.gold = {
        sourceId: itemId,
        quantity,
        ...(heldId ? { heldId } : {}),
        ...(command.type === 'drop' ? { droppedId: droppedId! } : { merged: merged! }),
      }
      if (droppedId) result.ground = _self.ownership.groundItems().find(row => row.id === droppedId)
    }
    if (command.type === 'take' || command.type === 'put') {
      if (_self.ownership.nativeContainerState(command.targetId)?.destroyed) result.items = []
      else {
        const inspected =
          command.targetId === _self._p_corpseInteractions?.targetId
            ? _self._p_corpseInteractions.inspect(command.targetId, _self.player)
            : _self.containers.inspect(command.targetId, _self.player)
        if (inspected.code !== undefined) throw new Error(inspected.message)
        result.items = inspected.result.items
      }
    }
    result = _self.privateItemResult(result)
    _self.syncAi()
    _self.aiActionsChanged = false
    _self.invalidateConversations()
    _self.lastCommand = {
      id: command.id,
      type: command.type,
      status: 'completed',
      result: { kind: command.type, ...(result.ground ? { targetId: result.ground.id } : {}) },
    }
    _self.publish()
    if (refused) return _self.reject(command.id, 'TRANSFER_REJECTED', refused)
    return {
      ok: true,
      version: PROTOCOL_VERSION,
      id: command.id,
      actorId: ACTOR_ID,
      status: 'completed',
      result,
      revision: _self.revision,
    }
  } catch (error) {
    if (!published) transaction?.rollback()
    return _self.reject(
      command.id,
      published ? 'TRANSFER_COMMITTED' : 'TRANSFER_FAULT',
      published ? 'Transfer committed; refresh inventory before another action' : errorMessage(error),
    )
  }
}

export function _m_transferGroundItem(_self: AuthorityServer, command: GroundCommand) {
  if (!_self.currentRevision(command.expectedRevision)) {
    return _self.reject(command.id, 'STALE_REVISION', 'The world changed; inspect the current state again')
  }
  const itemId = command.type === 'drop' ? command.itemId : command.targetId
  if (command.type === 'pickup' && _self._p_guestClaimedItems.has(itemId)) {
    return _self.reject(command.id, 'UNKNOWN_ITEM', 'That ground item was already claimed by another player')
  }
  const amountSource = _self.ownership.items.get(itemId)?.entity
  if (
    command.type === 'drop' &&
    command.quantity !== undefined &&
    (!amountSource || !_self.gold?.reviewGold(amountSource))
  )
    return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'An amount may only be supplied for native Gold')
  const finalizeSucceededPickupInterrupt = <T extends { ok: boolean; revision?: number }>(out: T): T => {
    if (!out.ok || command.type !== 'pickup' || _self.options.pcMotion) return out
    let changed = false
    if (cancelUncommittedCombatWindup(_self)) changed = true
    if (_self.movement) {
      refundSupersededTurnBasedMove(_self, _self.movement)
      _self.movement = null
      changed = true
    }
    if (!changed) return out
    _self.publish()
    return { ...out, revision: _self.revision }
  }
  if (_self.admittedGroundGold(itemId)) {
    return finalizeSucceededPickupInterrupt(_self.transferGroundGold(command))
  }
  if (_self.admittedOrdinaryItem(itemId)) {
    return finalizeSucceededPickupInterrupt(_self.transferOrdinaryItem(command, true))
  }
  if (_self.admittedPotion(itemId)) {
    return finalizeSucceededPickupInterrupt(_self.transferOrdinaryItem(command))
  }
  const transferred =
    command.type === 'drop' ? _self.ownership.drop(command.itemId) : _self.ownership.pickup(command.targetId)
  if (transferred.code !== undefined) return _self.reject(command.id, transferred.code, transferred.message)
  if (command.type === 'pickup' && !_self.options.pcMotion) {
    cancelUncommittedCombatWindup(_self)
    if (_self.movement) {
      refundSupersededTurnBasedMove(_self, _self.movement)
      _self.movement = null
    }
  }
  _self.invalidateConversations()
  // A picked-up identity stops being public in the same committed snapshot.
  // Drop reveals only the item that now visibly exists on the floor.
  _self.lastCommand = {
    id: command.id,
    type: command.type,
    status: 'completed',
    result: { kind: command.type, ...(command.type === 'drop' ? { targetId: command.itemId } : {}) },
  }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    result: _self.privateItemResult(transferred.result),
    revision: _self.revision,
  }
}

export function _m_transferItem(_self: AuthorityServer, command: TransferCommand) {
  if (!_self.currentRevision(command.expectedRevision)) {
    return _self.reject(command.id, 'STALE_REVISION', 'The inspected world changed; inspect the container again')
  }
  const inspected =
    command.targetId === _self._p_corpseInteractions?.targetId
      ? _self._p_corpseInteractions.inspect(command.targetId, _self.player)
      : _self.containers.inspect(command.targetId, _self.player)
  if (inspected.code !== undefined) return _self.reject(command.id, inspected.code, inspected.message)
  if (command.targetId === _self._p_corpseInteractions?.targetId) {
    if (command.type !== 'take')
      return _self.reject(command.id, 'UNSUPPORTED_CORPSE_ACTION', 'Take supported corpse items individually')
    if (_self._p_corpseInteractions.canTakeOrdinary(command.itemId) && _self.admittedOrdinaryItem(command.itemId))
      return _self.transferOrdinaryItem(command, true)
    if (!_self._p_corpseInteractions.canTakeGold(command.itemId))
      return _self.reject(command.id, 'UNKNOWN_ITEM', 'That item is no longer held by this corpse')
    return _self.transferGroundGold(command)
  }
  const state = _self.containers.states.get(command.targetId)!
  if (
    command.type === 'take-all' &&
    inspected.result.items.length &&
    inspected.result.items.every(
      row => ['Food', 'Generic', 'Written'].includes(row.type) && _self.admittedOrdinaryItem(row.id),
    )
  )
    return _self.transferNativeItemBatch(
      command,
      inspected.result.items.map(row => row.id),
    )
  if (command.type === 'take-all' && inspected.result.items.some(row => _self.admittedGroundGold(row.id)))
    return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer native Gold individually')
  if (command.type !== 'take-all' && _self.admittedGroundGold(command.itemId)) {
    const owner = _self.ownership.inventoryOwnerRecord(command.targetId),
      member = owner && _self.containerBirths?.sourceMember(owner.entity)
    if (!member || !_self.ownership.isNativeContainerOwner(command.targetId))
      return _self.reject(command.id, 'UNSUPPORTED_CONTAINER', 'Native Gold requires a genuine junk-pile inventory')
    member.assertCurrent()
    return _self.transferGroundGold(command)
  }
  if (command.type === 'take-all' && inspected.result.items.some(row => _self.admittedOrdinaryItem(row.id)))
    return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer native items individually')
  const returnsDaggerToSource =
    command.type === 'put' &&
    _self.ownership.hasNativeDaggerSource(command.itemId) &&
    _self.ownership.items.get(command.itemId)?.initialOwner === command.targetId
  if (command.type !== 'take-all' && !returnsDaggerToSource && _self.admittedOrdinaryItem(command.itemId))
    return _self.transferOrdinaryItem(command, true)
  if (command.type === 'take-all' && inspected.result.items.some(row => _self.admittedPotion(row.id)))
    return _self.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer these scripted items individually')
  if (command.type !== 'take-all' && _self.admittedPotion(command.itemId)) return _self.transferOrdinaryItem(command)
  const transferred =
    command.type === 'take-all'
      ? _self.ownership.takeAll(state.entity)
      : _self.ownership[command.type](state.entity, command.itemId)
  if (transferred.code !== undefined) return _self.reject(command.id, transferred.code, transferred.message)
  _self.invalidateConversations()
  // Item ids, counts and contents never enter public state or late joins.
  _self.lastCommand = {
    id: command.id,
    type: command.type,
    targetId: command.targetId,
    status: 'completed',
    result: { kind: command.type, targetId: command.targetId },
  }
  _self.publish()
  return {
    ok: true,
    version: PROTOCOL_VERSION,
    id: command.id,
    actorId: ACTOR_ID,
    status: 'completed',
    targetId: command.targetId,
    result: _self.privateItemResult(transferred.result),
    revision: _self.revision,
  }
}

export function _m__p_npcHealingCheckpointImage(_self: AuthorityServer) {
  const queue = _self._p_npcHealingQueue,
    backend = _self._p_npcHealingBackend,
    render = _self._p_npcHealingRender,
    source = _self._p_npcHealingSource
  if (!queue) return null
  if (!backend || !render || !source || !_self.paused || _self.movement || _self._p_npcHealingBodyWork)
    throw checkpointError(
      'CHECKPOINT_INVALID',
      new Error('Standalone healing checkpoints require paused, complete quiescent owners'),
    )
  const queueImage = queue.checkpoint(),
    uses = backend.uses.snapshot(),
    renderImage = render.snapshot()
  if (
    renderImage.words.length !== 1 ||
    renderImage.words[0]!.key !== render.key(source.actor) ||
    renderImage.words[0]!.word !== 0
  )
    throw checkpointError('CHECKPOINT_INVALID', new Error('Standalone modern render seed/mask profile differs'))
  return Object.freeze({
    version: 2 as const,
    profile: 'source-npc17102-healing-checkpoint-v2' as const,
    queue: queueImage,
    uses,
    render: renderImage,
  })
}

export function _m__p_prepareNpcHealingRestore(_self: AuthorityServer, 
  input: unknown,
  registration: ReturnType<Manager['prepareStagedEntities']> | undefined,
  context?: OriginalNpcHealingCheckpointRestoreContext,
): PreparedAuthoritySpatialMoves | undefined {
  const queue = _self._p_npcHealingQueue,
    backend = _self._p_npcHealingBackend,
    render = _self._p_npcHealingRender,
    source = _self._p_npcHealingSource,
    cohort = _self._p_npcHealingEpochs,
    validate = _self._p_npcHealingValidate,
    beforeRevision = _self._p_npcHealingBodyRevision
  if (!queue) {
    if (input !== null) throw new Error('Unexpected standalone healing checkpoint')
    return
  }
  if (
    !backend ||
    !render ||
    !source ||
    !cohort ||
    !validate ||
    !context ||
    _self._p_npcHealingBodyWork ||
    beforeRevision >= Number.MAX_SAFE_INTEGER
  )
    throw new Error('Standalone healing restore requires its complete quiescent Source owners')
  if (
    !record(input) ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    !exactKeys(input, ['version', 'profile', 'queue', 'uses', 'render']) ||
    !['version', 'profile', 'queue', 'uses', 'render'].every(key => {
      const d = Object.getOwnPropertyDescriptor(input, key)
      return d && Object.hasOwn(d, 'value')
    }) ||
    input.version !== 2 ||
    input.profile !== 'source-npc17102-healing-checkpoint-v2'
  )
    throw new Error('Invalid standalone healing checkpoint')
  const savedRender = input.render
  if (!record(savedRender) || types.isProxy(savedRender)) throw new Error('Missing actual standalone render image')
  const words = Object.getOwnPropertyDescriptor(savedRender, 'words')
  if (
    !words ||
    !Object.hasOwn(words, 'value') ||
    !Array.isArray(words.value) ||
    types.isProxy(words.value) ||
    words.value.length !== 1
  )
    throw new Error('Standalone render image requires its sole actual Doc binding')
  const word = Object.getOwnPropertyDescriptor(words.value, '0')
  if (
    !word ||
    !Object.hasOwn(word, 'value') ||
    !record(word.value) ||
    types.isProxy(word.value) ||
    !exactKeys(word.value, ['key', 'word']) ||
    Object.getOwnPropertyDescriptor(word.value, 'key')?.value !== render.key(source.actor) ||
    Object.getOwnPropertyDescriptor(word.value, 'word')?.value !== 0
  )
    throw new Error('Standalone render image is outside its seed0/mask-only profile')
  validate()
  const leaves: PreparedScriptParticipant[] = [],
    started: boolean[] = []
  try {
    // These are the genuine owner participants. No synthetic ScriptDraft or
    // copied DTO is a Source/registration permission.
    leaves.push(backend.uses.prepareRestore(input.uses))
    leaves.push(queue.prepareCheckpointRestore(input.queue, context))
    leaves.push(
      render.prepareRestore(
        savedRender,
        [{ actor: source.actor, key: render.key(source.actor), initialWord: 0 }],
        registration,
      ),
    )
  } catch (error) {
    const failures: unknown[] = [error]
    for (let i = leaves.length - 1; i >= 0; i--)
      try {
        leaves[i]!.discard?.()
      } catch (cleanup) {
        failures.push(cleanup)
      }
    if (failures.length > 1) throw new AggregateError(failures, 'Healing restore preparation and release failed')
    throw error
  }
  let phase: 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared',
    bodyApplied = false
  const bound = () => {
    if (
      _self._p_npcHealingQueue !== queue ||
      _self._p_npcHealingBackend !== backend ||
      _self._p_npcHealingRender !== render ||
      _self._p_npcHealingSource !== source ||
      _self._p_npcHealingEpochs !== cohort ||
      _self._p_npcHealingValidate !== validate ||
      _self._p_npcHealingBodyWork ||
      _self._p_npcHealingBodyRevision !== (bodyApplied ? beforeRevision + 1 : beforeRevision)
    )
      throw new Error('Healing restore owner/phase changed')
    validate()
  }
  const closing = (body: () => void) => {
    let failed = false,
      fault: unknown
    try {
      body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      bound()
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'Healing restore phase and Source close failed')
      throw error
    }
    if (failed) throw fault
  }
  const preflightRollback = () => {
    if (phase !== 'prepared' && phase !== 'applying' && phase !== 'applied')
      throw new Error('Healing restore is no longer reversible')
    bound()
    closing(() => {
      for (let i = leaves.length - 1; i >= 0; i--) if (started[i]) leaves[i]!.preflightRollback?.()
    })
  }
  return Object.freeze({
    rollbackBarrier: true,
    preflightApply: () => {
      if (phase !== 'prepared') throw new Error('Healing restore preflight replay')
      bound()
      closing(() => {
        for (const leaf of leaves) leaf.preflightApply?.()
      })
    },
    apply: () => {
      if (phase !== 'prepared') throw new Error('Healing restore apply replay')
      bound()
      phase = 'applying'
      closing(() => {
        for (let i = 0; i < leaves.length; i++) {
          started[i] = true
          leaves[i]!.apply()
        }
        _self._p_npcHealingBodyRevision = beforeRevision + 1
        bodyApplied = true
        phase = 'applied'
      })
    },
    preflightRollback,
    rollback: () => {
      preflightRollback()
      closing(() => {
        for (let i = leaves.length - 1; i >= 0; i--)
          if (started[i]) {
            leaves[i]!.rollback()
            started[i] = false
          }
        _self._p_npcHealingBodyRevision = beforeRevision
        bodyApplied = false
        phase = 'undone'
      })
    },
    publish: () => {
      if (phase !== 'applied') throw new Error('Healing restore publication before apply')
      bound()
      const failures: unknown[] = []
      // Publication cannot leave another applied leaf reserved because one
      // notification failed. Actual registration still exists at this point.
      for (let i = leaves.length - 1; i >= 0; i--) {
        try {
          leaves[i]!.publish?.()
        } catch (error) {
          failures.push(error)
        }
      }
      try {
        bound()
      } catch (error) {
        failures.push(error)
      }
      phase = 'published'
      if (failures.length) throw new AggregateError(failures, 'Healing restore publication failed')
    },
    discard: () => {
      if (phase === 'discarded') return
      if (phase === 'applying' || phase === 'applied')
        throw new Error('Undo or publish healing restore before discard')
      // Queue's UNDONE reservation survives the outer Manager/Source/epoch
      // rewind. Terminal owner discard is callback-free and idempotent.
      const failures: unknown[] = []
      for (let i = leaves.length - 1; i >= 0; i--)
        try {
          leaves[i]!.discard?.()
        } catch (error) {
          failures.push(error)
        }
      phase = 'discarded'
      if (failures.length) throw new AggregateError(failures, 'Healing restore release failed')
    },
  })
}

export function _m_pcCheckpointImage(_self: AuthorityServer, loading = false) {
  if (!_self.options.pcMotion) return null
  if (!_self.paused || _self.movement || !_self.sourceSpellWorld)
    throw checkpointError(
      'CHECKPOINT_INVALID',
      new Error('Source PC checkpoints require paused, centered idle motion'),
    )
  if (loading && _self._p_isStandalonePcDead()) {
    _self.sourceSpellWorld.assertStandalonePcDeathCheckpointable()
    return null
  }
  return pcWorldCheckpoint.call(_self.sourceSpellWorld)
}

export function _m_npcMovementCheckpointImage(_self: AuthorityServer): OriginalNpcMovementSnapshot | null {
  if (_self.options.npcMotion?.profile !== 'source-critter-motion-v1') return null
  const world = _self.sourceSpellWorld
  if (!world || _self._p_npcMovementRuntime.length !== _self._p_npcMovementDeclared.length)
    throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  const image = readOriginalNpcMovementSnapshot(npcWorldMovementCheckpoint.call(world))
  if (image.actors.length !== _self._p_npcMovementDeclared.length) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  for (let i = 0; i < image.actors.length; i++) {
    const saved = image.actors[i]!,
      actual = _self._p_npcMovementRuntime[i]
    if (
      !actual ||
      saved.sourcePath !== _self._p_npcMovementDeclared[i] ||
      saved.sourcePath !== actual.actor.sourcePath ||
      saved.motion.contentIdentity !== actual.content.identity ||
      saved.motion.mapId !== _self.mapId ||
      saved.run === null
    )
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
  }
  return image
}

export function _m_npcCheckpointImage(_self: AuthorityServer): OriginalNpcMotionWorldCheckpoint | null {
  if (_self.options.npcMotion?.profile === 'source-critter-motion-v1') return null
  if (!_self.options.npcMotion) return null
  const world = _self.sourceSpellWorld,
    actor = _self.npcMotionActor,
    owner = _self.npcMotionOwner
  if (!_self.paused || _self.movement || !world || !actor || !owner || actor.map !== _self.map)
    throw checkpointError(
      'CHECKPOINT_INVALID',
      new Error('Source NPC checkpoints require pause and an idle controlled PC'),
    )
  // The bound Queue profile persists committed route/process state and its
  // private offset. Every profile still refuses pending physical receipts.
  const motion = npcWorldCheckpoint.call(world)
  if (!motion) throw checkpointError('CHECKPOINT_INVALID')
  return readNpcMotionWorldCheckpoint(
    { version: 1, actor: { id: actor.sourcePath, mapId: actor.map.id, location: position(actor) }, motion },
    motion.profile === 'selected-source-npc17106-queued-motion-checkpoint-v1',
  )
}

export function _m_createCheckpoint(_self: AuthorityServer) {
  const originalNativeCombat = _self._p_nativeCombatCheckpoint()
  const originalPcMotion = originalNativeCombat ? null : _self.pcCheckpointImage(),
    standaloneDeath = originalPcMotion?.version === 4 ? originalPcMotion : null
  if (!originalNativeCombat?.image.npcDeath) resourceNpcCheckpoint.call(_self.resources)
  if (!originalNativeCombat?.image.pcDeath && !originalNativeCombat?.image.npcDeath && !standaloneDeath)
    _self.resources.assertCheckpointable()
  if (!originalNativeCombat) _self.projectileBirths?.assertCheckpointable()
  if (!originalNativeCombat && !standaloneDeath) {
    if (_self.bloodBirths && _self._p_pcCombatFactory) {
      if (snapshotAuthorityBloodBodies(_self.bloodBirths).bodies.length) throw checkpointError('CHECKPOINT_INVALID')
    } else _self.bloodBirths?.assertCheckpointable()
  }
  _self.assertHealthyWorld()
  const originalNpcHealing = _self._p_npcHealingCheckpointImage(),
    originalNpcMotion = _self.npcCheckpointImage(),
    originalNpcMovement = _self.npcMovementCheckpointImage(),
    originalNpcRun =
      _self.options.npcMotion?.profile === 'source-critter-motion-v1'
        ? null
        : _self.sourceSpellWorld
          ? npcWorldRunCheckpoint.call(_self.sourceSpellWorld)
          : null,
    originalActorAnimation = _self.actorAnimationAssets.length
      ? actorAnimationSnapshot.call(_self.sourceSpellWorld!)
      : null,
    originalAnimationScheduler = originalNativeCombat
      ? null
      : _self.sourceSpellWorld
        ? snapshotAuthorityOriginalAnimationScheduler(_self.sourceSpellWorld)
        : null
  _self.originalConversations?.invalidate()
  let ownership,
    quests,
    character,
    equipment,
    combat,
    resources,
    currency,
    ammunition,
    originalStartup,
    originalGenerators,
    originalItems,
    originalContainers,
    groundOrder,
    originalTileScripts,
    originalSectorScripts,
    critterTerrain
  try {
    _self.inventoryRecipePrototypes?.assertCurrent()
    ownership = _self.ownership.checkpointStates()
    currency = _self.gold?.checkpoint() ?? null
    ammunition = _self.ammunition?.snapshot() ?? null
    originalStartup = _self.startingInventory?.snapshot() ?? null
    originalGenerators = _self.npcBirths?.snapshot() ?? null
    originalItems = _self.itemBirths?.checkpoint() ?? null
    originalContainers = _self.containerBirths?.checkpoint() ?? null
    groundOrder = _self.groundOrder?.snapshot() ?? null
    originalTileScripts = _self.tileScripts?.snapshot() ?? null
    originalSectorScripts = _self.sectorScripts?.snapshot() ?? null
    critterTerrain = _self.critterTerrainState!.snapshot({
      ...(_self.itemBirths ? { omittedFutureItems: _self.itemBirths.omittedFutureTerrain() } : {}),
      ...(_self.containerBirths ? { omittedFutureContainers: _self.containerBirths.omittedFutureTerrain() } : {}),
      ...(_self.gold ? { omittedFutureGold: _self.gold.omittedFutureTerrain() } : {}),
      ...(_self.bloodBirths ? { omittedFutureBlood: { owner: _self.bloodBirths } } : {}),
      ...(_self.projectileBirths ? { omittedFutureProjectiles: { owner: _self.projectileBirths } } : {}),
    })
    if (_self.startingInventory) _self.startingInventory.validateCheckpoint(originalStartup)
    quests = _self.conversations.checkpointStates()
    character = _self.progression.checkpointState()
    equipment = _self.equipment.checkpointState()
    combat = _self.combat.snapshot()
    resources = _self.resources.snapshot()
    _self.ownership.validateCheckpointWeight(ownership, _self.progression.carryCapacity())
  } catch (error) {
    throw checkpointError('CHECKPOINT_INVALID', error)
  }
  const scripts = _self.scripts.snapshot(),
    originalItemDecay = _self.itemDecay?.snapshot() ?? null,
    originalObjectLocks = _self.sourceObjectLocks?.snapshot() ?? null
  _self.itemBirths?.validateSourceAttachments(scripts.engine.attachments)
  if (originalNativeCombat) _self._p_validateNativeBloodTimers(originalNativeCombat.image, scripts.engine)
  if (standaloneDeath)
    _self._p_validateNativeBloodTimers(
      { pcDeath: standaloneDeath.death, npcDeath: null, blood: standaloneDeath.blood },
      scripts.engine,
    )
  _self.sourceObjectLocks?.validateQueue(scripts.engine)
  _self.itemDecay?.validateQueue(scripts.engine)
  return {
    format: CHECKPOINT_FORMAT,
    version: CHECKPOINT_SCHEMA_VERSION,
    originalNpcExperience: _self.sourceSpellWorld ? sourceNpcExperienceSnapshot(_self.sourceSpellWorld) : null,
    originalSchematics: _self._p_schematics?.snapshot() ?? null,
    originalExpertiseEffects: _self._p_expertiseEffects?.snapshot() ?? null,
    originalWrittenStarts: _self._p_writtenStarts?.snapshot() ?? null,
    originalNpcDestruction: _self._p_npcDestruction?.snapshot() ?? null,
    originalPcCorpse: _self._p_pcCorpse?.snapshot() ?? null,
    originalNpcCorpse: _self._p_npcCorpse?.snapshot() ?? null,
    originalObjectLocks,
    originalNativeCombat,
    originalNpcHealing,
    originalNpcAgenda: _self._p_npcAgenda ? snapshotAuthorityOriginalNpcAgendaOwner(_self._p_npcAgenda) : null,
    rulesVersion: RULES_VERSION,
    resources,
    originalItemDecay,
    originalPcMotion,
    originalNpcMotion,
    originalNpcRun,
    originalNpcMovement,
    originalActorAnimation,
    originalAnimationScheduler,
    originalActorMetadata: _self.originalActorMetadata?.snapshot() ?? null,
    originalOverlayWords: originalNativeCombat
      ? snapshotAuthorityOriginalOverlayWords(_self._p_sourceAttackFactory!.pool)
      : (_self.sourceSpellWorld?.snapshot() ?? null),
    originalSpellRuns: _self.originalSpellRuns?.snapshot() ?? null,
    originalSpellCasting: originalNativeCombat
      ? snapshotAuthorityOriginalNativeCasting(
          _self._p_sourceAttackFactory!.casting,
          _self._p_nativeCombatRuntime!.world,
          _self._p_nativeCombatRuntime!.native,
        )
      : (_self.originalSpellCasting?.snapshot() ?? null),
    ownedSpellLights: _self.ownedSpellLights?.snapshot() ?? null,
    objectReferences: _self.liveReferences!.snapshot(),
    sourceGroundOrder: _self.sourceGroundOrder?.snapshot() ?? null,
    mapId: _self.mapId,
    contentIdentity: _self.contentIdentity,
    savedAt: new Date().toISOString(),
    actor: { id: ACTOR_ID, location: [_self.player.base.location.x, _self.player.base.location.y] },
    ...(_self.hostPolicy.maxPlayers > 1 && _self.sessions?.checkpoint().length
      ? { multiplayer: { guests: _self.sessions.checkpoint() } }
      : {}),
    ...(_self.hostPolicy.maxPlayers > 1 && _self.actorStates.list().length > 1
      ? { actorStates: _self.actorStates.toCheckpoint() }
      : {}),
    ...(_self.gameplayRuntime?.needsCheckpoint ? { betaGameplay: _self.gameplayRuntime.toCheckpoint() } : {}),
    doors: _self.doors.checkpointStates(),
    ownership,
    currency,
    ammunition,
    originalStartup,
    originalGenerators,
    originalItems,
    originalContainers,
    groundOrder,
    originalTileScripts,
    originalSectorScripts,
    objectTerrain: critterTerrain,
    objectLights: _self.objectLights?.snapshot() ?? null,
    townmaps: _self.townmaps?.snapshot() ?? null,
    originalCalendar: _self.calendar?.snapshot() ?? null,
    originalCampaign: _self.originalCampaign?.snapshot() ?? null,
    quests,
    character,
    equipment,
    combat,
    originalSocial: _self.originalSocial?.snapshot() ?? null,
    scripts,
    ai: AuthorityAi.snapshotWorld(_self.ais),
  }
}
