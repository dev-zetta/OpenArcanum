import AuthoritySoundSchemes from './AuthoritySoundSchemes'
import {AUTHORITY_HEARTBEAT_TIMEOUT_MS} from '../../shared/AuthorityTimeouts'
import {CooperativeFrame,runSynchronousFrame} from './CooperativeFrame'
import {readAuthorityOriginalSourceAttackPublicPose} from './AuthorityOriginalSpellWorld'
import {assertAuthoritySourceGroundPlanningCurrentAidProvider} from './AuthoritySourceGroundOrder'
import type AuthorityOriginalPcMotionInputs from './AuthorityOriginalPcMotionInputs'
import AuthorityOriginalAttackNative,{disposeAuthorityOriginalAttackNative} from './AuthorityOriginalAttackNative'
import AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import {readOriginalNativeCombatCheckpoint,type OriginalNativeCombatCheckpoint} from './OriginalNativeCombatCheckpoint'
import {validateOriginalPcDeathDecayQueue,type OriginalPcDeathCheckpoint} from './OriginalPcDeathCheckpoint'
import {validateOriginalNpcDeathQueues,type OriginalNpcDeathCheckpoint} from './OriginalNpcDeathCheckpoint'
import {prepareAuthorityResourceNativeNpcDeathRestore} from './AuthorityResources'
import {prepareAuthorityResourceNativePcDeathRestore} from './AuthorityResources'
import {assertAuthorityOriginalPcStationaryDeathClock} from './AuthorityOriginalPcMotion'
import {readOriginalBloodBodiesCheckpoint,validateOriginalBloodDecayQueue} from './OriginalBloodCheckpoint'
import {restoreOriginalNpcPlanningBudget,captureOriginalNpcPlanningBudget,type OriginalNpcPlanningBudgetImage} from './AuthorityOriginalNpcPlanningBudget'
import type {AuthorityOriginalAttackPlanningCapture,AuthorityOriginalAttackNativeActorState} from './AuthorityOriginalAttackNative'
import {readOwnedRegistryGenerationMetadata,readOwnedRegistryProperty,registryMapGet} from '../../shared/entity/OwnedRegistryGeneration'
import {bindAuthorityOriginalNpcRouteSourceServer as bindNpcRouteSourceServer} from './AuthorityOriginalSpellWorld'
import {readAuthorityOriginalNpcRouteRevisionDiagnostics,type OriginalNpcRouteRevisionCounters} from './AuthorityOriginalNpcRouteWorld'
const checkpointOwnedRegistryMetadata=readOwnedRegistryGenerationMetadata,checkpointOwnedRegistryGet=registryMapGet,sourceOwnedRegistryProperty=readOwnedRegistryProperty,sourceRegistryIsProxy=types.isProxy
import type { Socket } from 'socket.io'
import type { AddressInfo } from 'node:net'
import type { AttributeId } from '../../shared/character/NeutralStats'
import type { InventoryItem, ItemResult, GroundItem, ActorInventory } from './InventoryOwnership'
import { exactKeys, record, integer, validPosition, position, samePosition as same, errorCode, errorMessage, type AuthorityEntity, type ItemEntity, type ActorEntity, type AuthorityMap, type Position, type PendingUse, type OwnWrite, type Transaction, type Outcome, type UseResult } from './AuthorityTypes'
import fs from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { Server } from 'socket.io'
import AssetLoader from '../../shared/assets/AssetLoader'
import EventEmitter from '../../shared/misc/EventEmitter'
import GameWorld from '../../shared/GameWorld'
import Location from '../../shared/Location'
import Utils from '../../shared/misc/Utils'
import Sector from '../../shared/map/Sector'
import GameMap, { MAX_LOADED_SECTORS } from '../../shared/map/GameMap'
import StreamZip from 'node-stream-zip'
import DoorInteractions from './DoorInteractions'
import AuthorityCompanions from './AuthorityCompanions'
import { COMPANION_ORDERS, type CompanionOrderName } from '../../shared/ai/Companion'
import AuthorityAi, { captureAuthorityAiActivity, readAuthorityAiActivity, reviewItemAiRegistry, reviewContainerAiRegistry, reviewProjectileAiRegistry, reviewBloodAiRegistry, type AiRestoreMetadata, type PreparedWorldAiRestore, type ManagedNpcPlacement } from './AuthorityAi'
import { isAuthorityTileOpaque } from './AuthorityPerception'
import {hasTileLineOfSight} from '../../shared/ai/LineOfSight'
import {nativeCombatGoalCanYield,nativeCombatDecisionDue, chooseNativeCombatIntent, executeNativeCombatDecision, chooseNativeCombatAction, chooseNativeRetaliationIntent, executeNativeRetaliation, type NativeCombatDecisionFacts, type NativeRetaliationFacts} from '../../shared/ai/NativeCombatDecision'
import {authorityFaultReasons} from './AuthorityFault'
import {requestAuthorityOriginalSourcePcMove,readAuthorityOriginalSourcePcMoveStatus,requestAuthorityOriginalSourceAttack, readAuthorityOriginalSourceAttackStatus, readAuthorityOriginalNativeFightFocus, requestAuthorityOriginalNativeRetaliation} from './AuthorityOriginalSpellWorld'
import AiDoorActions from './AiDoorActions'
import OriginalPortalActions from './OriginalPortalActions'
import { loadOriginalKeyContent, captureOriginalKeyItems } from './OriginalKeyContent'
import { loadOriginalKeyLifecycleContent, captureOriginalKeyLifecycle } from './OriginalKeyLifecycleContent'
import AuthorityNamedItemTransfers from './AuthorityNamedItemTransfers'
import { loadAiDoorPermissions } from './AiPackets'
import { prepareOriginalWaypointProfiles } from './OriginalWaypointProfiles'
import AuthorityScripts, { type PreparedAuthorityRestore } from './AuthorityScripts'
import AuthorityOriginalActorMetadata, { type PreparedOriginalActorMetadata } from './AuthorityOriginalActorMetadata'
import {readOriginalResourceActorIds} from './OriginalResourceSources'
import {loadOriginalSourceResourceContent} from './OriginalSourceResourceContent'
import AuthorityOriginalNearbyActors from './AuthorityOriginalNearbyActors'
import {readOriginalScrollDistance} from './OriginalScrollDistance'
import {readAuthorityResourceSourcePcPerception} from './AuthorityResources'
import ScriptEngine,{assertScriptFinalizingDraft,readScriptFinalizingSpellEvents,readScriptFinalizingFatigueEvents,readScriptFinalizingCorpseDecayEvents,readScriptFinalizingCombatFocusEvents,readScriptFinalizingRestingEvents,readScriptFinalizingObjectLockEvents,type ScriptNativePlanningState,type PreparedScriptTransaction} from '../../shared/scripting/ScriptEngine'
import type { ScriptPresentation, ScriptTransactionDraft, ScriptFloatingSpeechRequest } from '../../shared/scripting/ScriptApi'
import {readOriginalFloatingSpeechConfig,type OriginalFloatingSpeechConfig,type OriginalFloatingSpeechState,type OriginalFloatingSpeechEnvelope} from '../../shared/render/OriginalFloatingSpeech'
import type AuthorityOriginalFloatingSpeech from './AuthorityOriginalFloatingSpeech'
import type AuthorityOriginalSpeechFacing from './AuthorityOriginalSpeechFacing'
import { createHash } from 'node:crypto'
import ContainerInteractions from './ContainerInteractions'
import GroundInteractions from './GroundInteractions'
import ConversationInteractions from './ConversationInteractions'
import OriginalConversations, {type OriginalConversationPage} from './OriginalConversations'
import {originalCritterIsDead,originalCritterIsUnconscious} from '../../shared/scripting/OriginalCritterConditions'
import {readOriginalSpellActorState} from './OriginalSpellActorState'
import type {ScriptedConversationEvent} from '../../shared/ScriptedConversation'
import OriginalConversationState,{type OriginalHealingServices} from './OriginalConversationState'
import OriginalCampaignState, { type OriginalCampaignHost } from './OriginalCampaignState'
import {originalQuestAlignment} from './OriginalQuestAlignment'
import AuthorityOriginalFollowerAi,{assertAuthorityOriginalFollowerAiWorld} from './AuthorityOriginalFollowerAi'
import { loadOriginalCampaignContent, originalCampaignBasicSkill, type OriginalCampaignDefinition } from '../dialogue/OriginalCampaignContent'
import {loadOriginalNewspaperContent} from './OriginalNewspaperContent'
import {loadOriginalWrittenContent,type OriginalWrittenContent} from './OriginalWrittenContent'
import {readWrittenPresentationDocument,type WrittenPresentationDocument} from '../../shared/written/WrittenImage'
import type {ScriptWrittenKind,ScriptWrittenPresentation} from '../../shared/scripting/ScriptApi'
import {loadOriginalWrittenAssets,type OriginalWrittenAssets} from '../../shared/written/OriginalWrittenAssets'
import {readPrivateWrittenDocument} from '../../shared/written/ReadWrittenDocument'
import type {OriginalWrittenDocument,OriginalWrittenTextKind} from '../../shared/written/WrittenDocument'
import AuthorityOriginalNewspapers from './AuthorityOriginalNewspapers'
import AuthorityOriginalWrittenStarts,{type PreparedOriginalWrittenStarts} from './AuthorityOriginalWrittenStarts'
import AuthorityOriginalExpertiseEffects,{type PreparedOriginalExpertiseEffects} from './AuthorityOriginalExpertiseEffects'
import {loadOriginalExpertiseContent,type OriginalExpertiseContent} from './OriginalExpertiseContent'
import AuthorityOriginalSchematics from './AuthorityOriginalSchematics'
import {loadOriginalSchematicContent} from './OriginalSchematicContent'
import { loadOriginalConversationContent, type OriginalConversationContent } from '../dialogue/OriginalConversationContent'
import {loadOriginalDialogueServiceContent,readOriginalDialogueServiceBasicSkillName,type OriginalDialogueServiceContent} from '../dialogue/OriginalDialogueServiceContent'
import { authorityEntities, authorityMapId } from './AuthorityWorldScope'
import type { PreparedScriptParticipant, ScriptCampaign } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import {parseCharacterSkillsRules, readCharacterSkillsState, readCharacterBasicTrainingView, isCharacterSkillId, type CharacterSkillId} from '../../shared/character/CharacterSkills'
import { ATTRIBUTE_IDS, deriveNeutralStats } from '../../shared/character/NeutralStats'
import { parseCreationRules } from '../../shared/character/CharacterCreation'
import InventoryOwnership, { prepareOwnWrites, prepareExactWrites, readOwnershipTerrainFlags, type OwnershipTerrainFlags } from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityWholeItemTransfer, {isAuthorityNativeItemBatchRefusal, type AuthorityWholeItemTransferOptions} from './AuthorityWholeItemTransfer'
import AuthorityGold from './AuthorityGold'
import AuthorityAmmo, {bindAuthorityAmmoNativeOperations,assertAuthorityAmmoNativeMetadata,readAuthorityAmmoOwnerIdentity,readAuthorityAmmoItemProjection,readAuthorityAmmoActorProjection,activateAuthorityAmmoReferences,prepareAuthorityAmmoSavedChange,readAuthorityAmmoSavedChange,type PreparedAuthorityAmmoRestore,type AuthorityAmmoRestoreWeightContext,type AuthorityAmmoSavedChange} from './AuthorityAmmo'
import OriginalAmmoSource,{assertOriginalAmmoSourceNativeMetadata} from './OriginalAmmoSource'
import AuthorityOriginalMtAiCache from './AuthorityOriginalMtAiCache'
import AuthorityOriginalInventoryPresentation,{type OriginalInventoryPresentationEvent} from './AuthorityOriginalInventoryPresentation'
import AuthorityOriginalInventoryEffects from './AuthorityOriginalInventoryEffects'
import AuthorityOriginalAmmunitionNative,{beginAuthorityOriginalAmmunitionRetirement,type AuthorityOriginalAmmunitionRetirement} from './AuthorityOriginalAmmunitionNative'
import AuthorityItemTransactions, {prepareAuthorityProjectileWorldDelivery,readAuthorityItemFinalCandidate, readAuthorityItemFinalCandidateOwnershipFlags, type AuthorityItemFinalCandidate} from './AuthorityItemTransactions'
import OwnedGroundOrder from './OwnedGroundOrder'
import type { OwnershipSnapshot } from './InventoryOwnership'
import type Entity from '../../shared/entity/Entity'
import AuthorityItemBirths, { type PreparedItemBirthRestore, type PreparedItemBirthRestoreResources } from './AuthorityItemBirths'
import {readPrivateNewspaperDocument} from '../../shared/written/ReadNewspaperDocument'
import type {OriginalNewspaperDocument} from '../../shared/written/NewspaperDocument'
import AuthorityContainerBirths, { type PreparedContainerBirthRestore, type PreparedContainerBirthRestoreResources } from './AuthorityContainerBirths'
import AuthorityNpcBirths, {readAuthorityNpcSpatialPlan, type PreparedNpcBirthResources, type PreparedNpcBirthWorld } from './AuthorityNpcBirths'
import AuthorityOriginalNpcAi from './AuthorityOriginalNpcAi'
import AuthoritySourcePcScriptDamage from './AuthoritySourcePcScriptDamage'
import AuthoritySourceNpcScriptDamage,{assertAuthoritySourceNpcScriptDamageCoordinator,type AuthoritySourceNpcDamageOwners} from './AuthoritySourceNpcScriptDamage'
import AuthorityNativeNpcDamage,{assertAuthorityNativeNpcDamageCoordinator,healAuthorityNativeNpcHp,type AuthorityNativeNpcDamageOwners} from './AuthorityNativeNpcDamage'
import AuthorityNativeRunningFatigue,{assertAuthorityNativeActorHealthCoordinator,assertAuthorityNativeRunningFatigueCoordinator,type AuthorityNativeRunningFatigueOwners} from './AuthorityNativeRunningFatigue'
import AuthorityOriginalNpcAgenda,{advanceAuthorityOriginalNpcAgenda,disposeAuthorityOriginalNpcAgenda,isAuthorityOriginalNpcAgendaDraft,
 prepareAuthorityOriginalNpcAgendaRestore,releaseAuthorityOriginalNpcAgendaRestore,snapshotAuthorityOriginalNpcAgendaOwner,readAuthorityOriginalNpcAgendaOwnerDiagnostics,
 prepareAuthorityOriginalNpcAgendaOwnerDueCallback,type AuthorityOriginalNpcAgendaServerContext,type PreparedAuthorityOriginalNpcAgendaRestore,
 type AuthorityOriginalNpcAgendaSnapshot} from './AuthorityOriginalNpcAgenda'
import type {AuthorityOriginalNpcAgendaHostDiagnostics} from './AuthorityOriginalNpcAgendaHost'
import {enrollOriginalSocialNpcAgenda} from './OriginalConversationState'
import {enrollAuthorityOriginalNpcMotionAgendaInputs} from './AuthorityOriginalNpcMotionInputs'
import {bindAuthorityScriptsNpcAgenda} from './AuthorityScripts'
import { loadOriginalGenerators, matchesOriginalGeneratorDocument } from './OriginalGenerators'
import { loadOriginalInventorySources } from './OriginalInventorySources'
import { loadOriginalMerchantInventory, type OriginalMerchantInventoryContent } from './OriginalMerchantInventoryContent'
import OriginalMerchantInventoryHost, {readOriginalItemSpellSource,reviewOriginalInventoryMetadataSupplier,reviewOriginalNpcInventoryItem,readOriginalNpcInventoryItemWeight} from './OriginalMerchantInventoryHost'
import { loadOriginalInventoryRecipes, type OriginalInventoryRecipeContent } from './OriginalInventoryRecipeContent'
import {loadOriginalAmmoBirthContent,type OriginalAmmoBirthContent} from './OriginalAmmoBirthContent'
import { loadOriginalMerchantBuyContent, type OriginalMerchantBuyContent } from './OriginalMerchantBuyContent'
import { loadOriginalItemBirthTerrains, captureOriginalRouteTerrainCatalog, assertOriginalRouteTerrainCatalog, readOriginalRouteTerrainSlippery, type OriginalItemBirthTerrains } from './OriginalItemBirthTerrain'
import { loadOriginalContainerBirthContent, type OriginalContainerBirthContent } from './OriginalContainerBirthContent'
import { loadOriginalGroundSources, originalGroundSourceMapIds, type OriginalGroundSources } from './OriginalGroundSources'
import { captureOriginalGroundReferences, type OriginalGroundReferences } from './OriginalGroundReferences'
import { captureOriginalRuntimeReferences, captureOriginalRuntimeInitialRows, captureOriginalStaticTemporaryIds, type OriginalRuntimeReferences, type OriginalRuntimeInitialRows } from './OriginalRuntimeReferences'
import {captureOriginalSourceHistory, supportsOriginalSourceHistory, type OriginalSourceHistory} from './OriginalSourceHistory'
import AuthorityRuntimeReferences, {reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier,prepareAuthorityRuntimeReferenceRegistrationUniverse,withAuthorityRuntimeReferenceRegistrationUniverse,readAuthorityRuntimeReferenceCandidate, type PreparedRuntimeReferences} from './AuthorityRuntimeReferences'
import AuthoritySourceGroundOrder,{type PreparedSourceGroundOrder} from './AuthoritySourceGroundOrder'
import {loadOriginalSelectedDetailContent, type OriginalSelectedDetailContent} from './OriginalSelectedDetailContent'
import {loadOriginalSelectedIconContent, type OriginalSelectedIconContent} from './OriginalSelectedIconContent'
import {describeAuthoritySelectedObject} from './AuthoritySelectedDetails'
import {OriginalSelectedDetailsError} from './OriginalSelectedDetails'
import type {SelectedObjectDetails} from '../../shared/render/SelectedObjectDetails'
import AuthorityStaticReferenceQueries from './AuthorityStaticReferenceQueries'
import AuthoritySpatialJournal from './AuthoritySpatialJournal'
import {prepareAuthorityWorldCommit} from './AuthorityWorldCommit'
import {captureAuthorityInitialSpatialOrder, type AuthorityInitialSpatialOrder} from './AuthorityInitialSpatialOrder'
import {captureAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder} from './AuthorityEditorSpatialOrder'
import type {AuthoritySpatialMove, AuthoritySpatialPose, PreparedAuthoritySpatialMoves} from './AuthoritySpatialOperations'
import type {AuthorityItemSpatialOperation,AuthorityItemSpatialPlan} from './AuthorityItemSpatialOperations'
import {callbackFreeMetadataOwn as npcGeneratorSourceOwn} from './AuthorityCallbackFreeMetadata'
import {callAuthorityReferenceSupplier,captureAuthorityRegisteredReferenceUniverse,captureAuthorityRegisteredReferenceUniverseNative,captureAuthorityReferenceInitialWorld, captureAuthorityReferenceUniverse} from './AuthorityReferenceUniverse'
import AuthorityBloodBirths,{readAuthorityBloodRestoreImage,stageAuthorityBloodBirthRestore,type PreparedBloodBirthRestore,type PreparedBloodBirthRestoreResources,readAuthorityBloodWorldPlan,readAuthorityBloodPublicObjects,peekAuthorityCommittedBloodAid} from './AuthorityBloodBirths'
import {dispatchAuthorityOriginalNpcCombatFocus,validateAuthorityOriginalNpcDeathQueues,bindAuthorityOriginalBloodAnimationServer,dispatchAuthorityOriginalBloodDecay,discardAuthorityOriginalBloodDecay,validateAuthorityOriginalBloodDecayQueue,type AuthorityOriginalBloodAnimationServices} from './AuthorityOriginalSpellWorld'
import {readOriginalBloodArtFrame,loadOriginalBloodBirthContent,type OriginalBloodBirthContent} from './OriginalBloodBirthContent'
import {readAuthorityProjectileWorldPlan} from './AuthorityProjectileBirths'
import AuthorityProjectileBirths,{stageAuthorityProjectileBirthRestore,type PreparedProjectileBirthRestore,type PreparedProjectileBirthRestoreResources} from './AuthorityProjectileBirths'
import {loadOriginalProjectileBirthContent,type OriginalProjectileBirthContent} from './OriginalProjectileBirthContent'
import {loadOriginalProjectileArtContent,type OriginalProjectileArtContent} from './OriginalProjectileArtContent'
import { captureOriginalTileScriptContent } from './OriginalTileScriptContent'
import AuthorityTileScripts from './AuthorityTileScripts'
import AuthoritySectorScripts from './AuthoritySectorScripts'
import AuthorityFollowerNewSector from './AuthorityFollowerNewSector'
import AuthorityPositionTerrain from './AuthorityPositionTerrain'
import AuthorityTownmaps from './AuthorityTownmaps'
import AuthorityObjectLights, {type ObjectLightPopulationOperation,type ObjectLightSourceFrameOperation} from './AuthorityObjectLights'
import AuthorityObjectLightSeeds from './AuthorityObjectLightSeeds'
import {loadOwnedObjectLightSeeds, readAuthorityObjectLightSeed} from './AuthorityObjectLightSeeds'
import {objectLightOperations} from './AuthorityObjectLightOperations'
import {loadOriginalObjectLightContent, captureOriginalObjectLightContent} from './OriginalObjectLightContent'
import {assertOriginalObjectLightGeometry} from './OriginalObjectLightWorld'
import {loadOriginalMapLightingContent, type OriginalMapLightingContent} from './OriginalMapLightingContent'
import {loadOriginalTownmapContent} from './OriginalTownmapContent'
import {loadOriginalTownmapNoteIconContent} from './OriginalTownmapNoteIconContent'
import {prepareAuthorityRelocationState} from './AuthorityRelocationState'
import {executeAuthorityPositionScripts, type AuthorityPositionScriptMode} from './AuthorityPositionScripts'
import AuthorityCritterTerrainState from './AuthorityCritterTerrainState'
import {loadOriginalPositionTerrainContent} from './OriginalPositionTerrainContent'
import {loadOriginalJumpPointContent,type OriginalJumpPointContent} from './OriginalJumpPointContent'
import {effectiveWading} from '../../shared/entity/EntityTerrain'
import { captureOriginalGroundOwnership, mergeOriginalGroundInventorySources, mergeOriginalGroundUnlistedInventory } from './OriginalGroundOwnership'
import AuthorityNativeItemPublication, { NativeItemAudienceLimitError, nativeItemTemplateDeclaration, type NativeItemTemplateDefinition, type NativeItemPublicationRecord } from './AuthorityNativeItemPublication'
import AuthorityNativeContainerPublication, { NativeContainerAudienceLimitError, nativeContainerTemplateDeclaration, type NativeContainerTemplateDefinition, type NativeContainerPublicationRecord } from './AuthorityNativeContainerPublication'
import AuthorityNativeBloodPublication, { NativeBloodAudienceLimitError, nativeBloodTemplateDeclaration, type NativeBloodTemplateDefinition, type NativeBloodPublicationRecord } from './AuthorityNativeBloodPublication'
import AuthorityOriginalStockGeneration from './AuthorityOriginalStockGeneration'
import AuthorityOriginalStockRefresh from './AuthorityOriginalStockRefresh'
import AuthorityOriginalMerchants from './AuthorityOriginalMerchants'
import { authorityInterestRegions, AUTHORITY_INTEREST_PROFILE } from './AuthorityInterestRegions'
import { initializeOriginalBirthPrototypes, type OriginalBirthPrototypeInitialization } from './OriginalInventoryRecipePrototypes'
import { reviewOriginalGaylin } from '../dialogue/OriginalMerchantProfile'
import type { OriginalGeneratorContext } from './OriginalGenerator'
import OriginalCalendar, { loadOriginalCalendar, originalDateTimeHour, readOriginalCalendarDateTimeAtElapsed, type PreparedOriginalCalendar } from './OriginalCalendar'
import { parseGoldRules } from './GoldRules'
import OriginalStartingInventory, { type PreparedOriginalStartingInventory } from './OriginalStartingInventory'
import { loadOriginalStartup } from './OriginalStartup'
import { createOriginalStartingInventoryEcsHost, originalStartingInventoryEcsItemMatches, type OriginalStartingInventoryEcsOptions } from './OriginalStartingInventoryEcs'
import { originalStartupGoldGrid } from './OriginalStartupGoldGrid'
import Manager, {type InitialSpatialAcquisition} from '../../shared/entity/Manager'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { loadReviewedWineDestruction } from './ReviewedItemDestruction'
import AuthorityEquipment from './AuthorityEquipment'
import { parseEquipmentRules, isEquipmentSlot, type EquipmentSlot } from '../../shared/equipment/Equipment'
import AuthorityCombat from './AuthorityCombat'
import AuthorityResources, {readAuthorityResourceActor,readAuthorityResourceFinalizingActor,isAuthorityResourceEffectRecoveryRequest,isAuthorityResourceHealingRecoveryRequest, type PreparedAuthorityResources} from './AuthorityResources'
import {validateOriginalFatigueQueue,ORIGINAL_FATIGUE_RECOVERY_DELAY_MS} from '../combat/OriginalFatigue'
import {validateOriginalRestingQueue,ORIGINAL_RESTING_DELAY_MS} from '../combat/OriginalResting'
import {loadOriginalItemSpellContent, assertOriginalItemSpellContent, type OriginalItemSpellContent} from './OriginalItemSpellContent'
import {loadOriginalSpellGoalContent, type OriginalSpellGoalContent} from './OriginalSpellGoalContent'
import AuthorityOriginalSpellRuns, {validateAuthorityOriginalSpellTimerQueue,type AuthorityOriginalSpellRun,type PreparedAuthorityOriginalSpellRunRestore} from './AuthorityOriginalSpellRuns'
import AuthorityOriginalSpellCasting,{assertAuthorityOriginalTimedComponentRunOwner,dispatchAuthorityOriginalTimedInterrupt,snapshotAuthorityOriginalNativeCasting,assertAuthorityOriginalCastingSourceGoalPolicy,assertAuthorityOriginalCastingSourceBindingMetadata} from './AuthorityOriginalSpellCasting'
import AuthorityOriginalSpellAdmissionWorld from './AuthorityOriginalSpellAdmissionWorld'
import AuthorityEditorSpellAdmissionWorld, {captureAuthorityEditorSpellSourceBaseline, type AuthorityEditorSpellSourceBaseline} from './AuthorityEditorSpellAdmissionWorld'
import {type AuthoritySpellAdmissionWorld, authoritySpellRangeAllows, authoritySpellRayAllows} from './AuthoritySpellAdmissionWorld'
import AuthorityOriginalSelfSpellAdmissionWorld from './AuthorityOriginalSelfSpellAdmissionWorld'
import AuthorityOwnedItemSpellBackend from './AuthorityOwnedItemSpellBackend'
import {loadItemSpellExecution} from './ItemSpellExecution'
import AuthorityMagicTech from './AuthorityMagicTech'
import {parseMagicTechRules} from '../../shared/character/MagicTechRules'
import {loadOriginalPotionContent, type OriginalPotionContent} from './OriginalPotionContent'
import OriginalPotionInventoryProfile from './OriginalPotionInventoryProfile'
import {loadOwnedInventoryGeometry, type OwnedInventoryGeometry} from './OwnedInventoryGeometry'
import AuthorityScriptEyeCandy from './AuthorityScriptEyeCandy'
import type {LightProjection} from '../../shared/render/LightProjection'
import AuthoritySpellEyeCandy from './AuthoritySpellEyeCandy'
import AuthorityEyeCandyPool,{snapshotAuthorityOriginalOverlayWords} from './AuthorityEyeCandyPool'
import {snapshotAuthorityOriginalNativeCombat,bindAuthorityOriginalSourceAttack,readAuthorityOriginalAttackSearchBudget,assertAuthorityOriginalSourceAttackNativeMetadata} from './AuthorityOriginalSpellWorld'
import {prepareAuthorityOriginalSourceDialogueActors,readAuthorityOriginalNativeDialogueHostility,prepareAuthorityOriginalNativeDialogueSpeechFacing,
  readAuthorityOriginalPcCombatMode,leaveAuthorityOriginalPcCombatMode} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalSpellWorld, {hasAuthorityOriginalSourceRetainedNpcPickupTarget,prepareAuthorityOriginalSourceRegistrationPrefix,completeAuthorityOriginalSourceRegistrationPrefix,withAuthorityOriginalSourceRegistrationSuppliers,bindAuthorityOriginalSourceRegistrationReferences,disposeAuthorityOriginalSourceRegistrationPrefix,type AuthorityOriginalSourceRegistrationPrefix,prepareAuthorityOriginalNpcRunCaptureFinalizedWorld,prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld,withAuthorityOriginalNpcRunCapturedUniverse,withAuthorityOriginalNpcRunCaptureSuppliers,retireAuthorityOriginalPickupCounter,type PreparedAuthorityOriginalNpcQueuedWorld, stageAuthorityOriginalAnimationClock,
  iterateAuthorityOriginalAnimationScheduler, prepareAuthorityOriginalAnimationFinalizedWorld, snapshotAuthorityOriginalAnimationScheduler,readAuthorityOriginalAnimationView,readAuthorityOriginalNpcRunCasting} from './AuthorityOriginalSpellWorld'
import AuthorityOriginalPcMotion, {type OriginalPcMotionFrameResult} from './AuthorityOriginalPcMotion'
import AuthorityOriginalNpcMotion, {readOriginalNpcMotionIdleCheckpoint, readAuthorityOriginalNpcCurrentAid, type OriginalNpcMotionIdleCheckpoint,
  readOriginalNpcMotionQueuedCheckpoint,type OriginalNpcMotionQueuedCheckpoint} from './AuthorityOriginalNpcMotion'
import AuthorityOriginalNpcMotionInputs, {readAuthorityOriginalNpcMotionInputs,captureOriginalNpcMotionInputSourceBaseline, type OriginalNpcMotionInputSourceBaseline} from './AuthorityOriginalNpcMotionInputs'
import AuthorityOriginalNpcPlannerInputs from './AuthorityOriginalNpcPlannerInputs'
import AuthorityOriginalNpcRouteWorld, {bindAuthorityOriginalNpcRoutePlanningServer,bindAuthorityOriginalNpcRoutePlanningGroundRewind, type AuthorityOriginalNpcRouteWorldOptions} from './AuthorityOriginalNpcRouteWorld'
import {readAuthorityOriginalSourcePcPlanningOwners,readAuthorityOriginalNpcPlanningOwners,readAuthorityOriginalNpcPickupCounter,readAuthorityOriginalNpcRunCombatMode,accountAuthorityOriginalNpcRun} from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalCurrentAid from './AuthorityOriginalCurrentAid'
import {assertAuthoritySourceGroundPlanningOffsetProvider} from './AuthoritySourceGroundOrder'
import {createAuthorityRawPlanningData, readAuthorityRawPlanningFlags, readAuthorityRawPlanningOwn as planningOwn, readAuthorityRawPlanningField as planningField, readAuthorityRawPlanningMap as planningMap, readAuthorityRawPlanningArray as planningArray, pinAuthorityRawPlanningAccessor as planningAccessor, assertAuthorityRawPlanningData, disposeAuthorityRawPlanningData, type AuthorityRawPlanningData} from './AuthorityRawPlanningData'
import type AuthorityOriginalNpcRunQueue from './AuthorityOriginalNpcRunQueue'
import {readOriginalNpcRunSharedSnapshot,bindAuthorityOriginalNpcPickupEquipment,readAuthorityOriginalNpcPickupEffectOperand,reviewAuthorityOriginalNpcPickupEffectSupplier,readAuthorityOriginalNpcRunPickupEffect,type AuthorityOriginalNpcPickupEffect,type AuthorityOriginalNpcPickupEffectOperand} from './AuthorityOriginalNpcRunQueue'
import type {PreparedAuthorityOriginalActorAnimation} from './AuthorityOriginalActorAnimation'
import {readOriginalActorAnimationCheckpointWords,readOriginalActorAnimationCheckpointActiveSubjects} from './OriginalActorAnimationPose'
import type {AuthorityOriginalNpcRunQueueOptions} from './AuthorityOriginalNpcRunQueue'
import AuthorityOriginalNpcAnimationPump, {ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY,assertAuthorityOriginalNpcAnimationPumpCanDispose} from './AuthorityOriginalNpcAnimationPump'
import {readOriginalNpcMovementSnapshot,type OriginalNpcMovementSnapshot} from './OriginalNpcMovementCheckpoint'
import AuthorityOriginalNpcScriptMovement, {runAuthorityOriginalNpcScriptMovement,disposeAuthorityOriginalNpcScriptMovement, type AuthorityOriginalNpcScriptMovementOwners,type AuthorityOriginalNpcScriptMovementRoot} from './AuthorityOriginalNpcScriptMovement'
import AuthorityOriginalNpcEquipment, {checkAuthorityOriginalNpcEquipmentInsertion,reviewAuthorityOriginalNpcEquipmentInsertion,completeAuthorityOriginalNpcEquipmentInsertion,disposeAuthorityOriginalNpcEquipment,prepareAuthorityOriginalNpcEquipmentOwnershipRestore,releaseAuthorityOriginalNpcEquipmentOwnershipRestore,type AuthorityOriginalNpcEquipmentServerContext,type AuthorityOriginalNpcEquipmentOwnershipRestore,stageDirtyAuthorityOriginalNpcEquipment,isAuthorityOriginalNpcEquipmentDraft,assertAuthorityOriginalNpcEquipmentMaintenancePlan} from './AuthorityOriginalNpcEquipment'
import {captureOriginalNpcEquipmentContent,assertOriginalNpcEquipmentContent,type OriginalNpcEquipmentContent} from './OriginalNpcEquipmentContent'
import {assertConstructedAssetLoader} from '../../shared/assets/AssetLoader'
import {loadOriginalWeaponEyeCandyContent,assertOriginalWeaponEyeCandyContent,type OriginalWeaponEyeCandyContent} from './OriginalWeaponEyeCandyContent'
import {loadCapturedOriginalAnimEyeCandyContent,assertOriginalAnimEyeCandyContent,type OriginalAnimEyeCandyContent} from './OriginalAnimEyeCandyContent'
import {captureOriginalSourceAttackMotionContentReader,loadOriginalSourceAttackMotionContent,bindOriginalSourceAttackMotionContent,assertOriginalSourceAttackMotionContentInitialBindings,type OriginalSourceAttackMotionContent} from './OriginalSourceAttackMotionContent'
import {loadOriginalPortalArtContent,readOriginalPortalArtInfo,type OriginalPortalArtContent} from './OriginalPortalArtContent'
import AuthorityOriginalNpcHealSkill from './AuthorityOriginalNpcHealSkill'
import {readOriginalNpcHealingModule,readOriginalNpcHealingDescriptor,type OriginalNpcHealingModule} from './OriginalNpcHealingModule'
import {loadOriginalNpcHealingInventoryArt,type OriginalNpcHealingInventoryArt} from './OriginalNpcHealingInventoryArt'
import {originalNpcHealingGoldGrid,type OriginalNpcHealingGoldGrid} from './OriginalNpcHealingGoldGrid'
import {originalNativeNpcGoldGrid,type OriginalNativeNpcGoldGrid} from './OriginalNativeNpcGoldGrid'
import {readAuthorityResourceSourceNpcCarryCapacity} from './AuthorityResources'
import AuthorityOriginalNpcHealingAnimation,{type OriginalNpcHealingAnimationSourceHost,type OriginalNpcHealingCheckpointRestoreContext} from './AuthorityOriginalNpcHealingAnimation'
import AuthorityRenderState from './AuthorityRenderState'
import {type OriginalHealingGoalContext} from './OriginalNpcHealingGoalRun'
import {originalSpellRotationBetween} from './OriginalSpellGeometry'
import {originalTalkApproachInRange} from '../dialogue/OriginalDialogueRange'
import {originalSocialActor,originalSocialInt} from '../dialogue/OriginalSocialCatalog'
import {projectOriginalFlags} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {captureOriginalNpcHealingAnimationContentReader,loadOriginalNpcHealingAnimationContent,type OriginalNpcHealingAnimationContent,assertOriginalNpcHealingAnimationContentBindings,readOriginalNpcHealingAnimationWord,validateOriginalNpcHealingAnimationWord,withOriginalNpcHealingAnimationAction,withOriginalNpcHealingAnimationFrame,withOriginalNpcHealingAnimationRotation} from './OriginalNpcHealingAnimationContent'
import type {OriginalNpcHealingBindings} from './OriginalNpcHealingInputs'
import {enrollInventoryOriginalNpcEquipment,prepareInventoryOriginalNpcEquipmentRestore} from './InventoryOwnership'
import {enrollOriginalSocialNpcEquipment} from './OriginalConversationState'
import {enrollAuthorityOriginalNpcMotionEquipmentInputs} from './AuthorityOriginalNpcMotionInputs'
import {captureOriginalNpcMotionContentReader, loadOriginalNpcMotionContent, assertOriginalNpcMotionStandingWord, type OriginalNpcMotionContent, type OriginalNpcMotionContentReader} from './OriginalNpcMotionContent'
import {ORIGINAL_SALVE_17190_TARGET,bindAuthorityOriginalTimedSpellComponentServer} from './AuthorityOriginalItemSpellBackend'
import type AuthorityOriginalItemSpellBackend from './AuthorityOriginalItemSpellBackend'
import {AUTHORITY_PROTOCOL_VERSION} from '../../shared/AuthorityProtocol'
import {readAuthorityOriginalAttackPlanningOwners,assertAuthorityOriginalSourceAttackSceneryGoalPolicy,peekAuthorityOriginalSourceAttackPose,hasAuthorityOriginalAttackPresentation,prepareAuthorityOriginalProjectileRegistration,prepareAuthorityOriginalProjectileBindings,type AuthorityOriginalProjectileRegistration} from './AuthorityOriginalSpellWorld'
import {readOriginalNpcBodyPose,type OriginalNpcBodyPose} from '../../shared/render/OriginalNpcBodyPose'
import {loadOriginalSpellEyeCandyContent, type OriginalSpellEyeCandyContent} from './OriginalSpellEyeCandyContent'
import {loadOriginalScriptEyeCandyContent, type OriginalScriptEyeCandyContent} from './OriginalScriptEyeCandyContent'
import AuthorityOriginalPcCorpse, {type AuthorityPcCorpseServices} from './AuthorityOriginalPcCorpse'
import {readOriginalPcCorpseCheckpoint,validateOriginalPcCorpseDeath,type OriginalPcCorpseCheckpoint} from './OriginalPcCorpseCheckpoint'
import AuthorityOriginalNpcCorpse, {readAuthorityNpcCorpseOperation,type AuthorityNpcCorpseServices} from './AuthorityOriginalNpcCorpse'
import AuthorityOriginalNpcDestruction,{readAuthorityNpcDestructionOperation,readAuthorityNpcDirectPhysicalExpected as readNpcDirectPhysicalExpected,type AuthorityNpcDestructionServices} from './AuthorityOriginalNpcDestruction'
import {readOriginalNpcDestructionCheckpoint} from './OriginalNpcDestructionCheckpoint'
import {discardAuthorityOriginalNpcCombatFocus} from './AuthorityOriginalSpellWorld'
import {readOriginalNpcCorpseCheckpoint,validateOriginalNpcCorpseDeath,type OriginalNpcCorpseCheckpoint} from './OriginalNpcCorpseCheckpoint'
import AuthorityOriginalItemDecay, {originalItemDecayGameSeconds} from './AuthorityOriginalItemDecay'
import {captureOriginalObjectLockContent, type OriginalObjectLockContent} from './OriginalObjectLockContent'
import {readOriginalObjectLockSource} from './OriginalObjectLockContent'
import AuthoritySourceObjectLocks, {sourceObjectLocksIdentity} from './AuthoritySourceObjectLocks'
import {originalObjectArtFrame} from './OriginalObjectLocks'
import {readAuthorityOriginalScriptPortalAid,toggleAuthorityOriginalScriptPortalFrames} from './AuthorityOriginalSpellWorld'
import AuthorityNativeContainerInventory from './AuthorityNativeContainerInventory'
import AuthorityDraftGroundQueries from './AuthorityDraftGroundQueries'
import AuthorityGoldGroundTransfers from './AuthorityGoldGroundTransfers'
import AuthorityJunkPileMaintenance from './AuthorityJunkPileMaintenance'
import AuthorityWholeItemDrop from './AuthorityWholeItemDrop'
import {loadOwnedItemDecayClock} from './OwnedItemDecayClock'
import {ORIGINAL_ITEM_TRANSFER_DECAY_MS, originalWholeItemRemoveCheck} from '../trade/OriginalWholeItemTransfer'
import { parseCombatRules } from '../../shared/combat/Combat'
import { loadItemDisplayCatalog } from './ItemDisplayCatalog'
import {loadOriginalObjectDescriptionContent, describeOriginalObject, ORIGINAL_OBJECT_DESCRIPTION_LIMITS, type OriginalObjectDescriptionContent} from './OriginalObjectDescription'
import {readConvertedDescriptionField, readConvertedPlayerName} from './ConvertedObjectDescription'
import CheckpointStore from './CheckpointStore'
import { parseTravelRules, type TravelRules } from '../../shared/travel/Travel'
import { bindAuthorityWorld } from './AuthorityWorldScope'
import { preparePartyPlacement, type PartyPlacementRow,type PreparedPartyPlacement } from './AuthorityPartyPlacement'
import AuthorityTravel from './AuthorityTravel'
import { travellingFollowers, partyArrivalPositions } from './AuthorityPartyTravel'
import type { PartySnapshot } from './PartyMembership'
import { originalFollowerDirection, type OriginalFollowerOrder } from './OriginalFollowerPolicy'
import { loadOriginalFollowerLocomotion } from './OriginalFollowerContent'
import { createOriginalFollowerWorld } from './OriginalFollowerWorld'
import { OriginalNearUnsupportedError, type OriginalNearPortalPermission } from './OriginalFollowerNear'
import CorpseInteractions,{type CorpseInteractionServices} from './CorpseInteractions'
import ScriptUseInteractions from './ScriptUseInteractions'
import { captureContentIdentity, readCapturedContentJson, CHECKPOINT_RULES_VERSION as RULES_VERSION } from './ContentIdentity'
import { assertOriginalCharacterSkillBaseline,assertOriginalCharacterDisciplineBaseline } from './OriginalCharacterSkillProfile'
import {parseCharacterDisciplinesRules,isTechnicalDisciplineId,type TechnicalDisciplineId} from '../../shared/character/CharacterDisciplines'
import AuthorityDialogueItemGifts from './AuthorityDialogueItemGifts'
import { applyOriginalDialogueMoney } from '../trade/OriginalDialogueMoney'

export const PROTOCOL_VERSION = AUTHORITY_PROTOCOL_VERSION
export const DEFAULT_MAP = 'Bates Mansion Lev 2'
const STEP_DURATION_MS = 1000
// Explicit experimental host policy. One elapsed tick preserves the existing
// 250ms clamp/time scale; at most eight zero-time drafts repay due frame debt.
const PC_WALK_POLICY = 'selected-source-pc16086-motion-server-v9:plain-move-walk-run:use-approach-walk:native-encumbrance:route-run-request:ordinary-empty-flags:max128:max9:clock250:current-occupancy:actual-unit-crossing-corners:reserved-segment-and-actual-crossings:center-drift-replan:same-allocation-registry-rebind:generator-births-enabled:no-travel:paused-centered-idle-checkpoints:fresh-phase-reference-light-roster-readback:protected-initial-allocation-structure:complete-light-read-populations:idle-skill-point-purchases:idle-in-range-source-salve-use:no-item-approach'
const NPC_MOTION_SOURCE = 'Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
const NPC_MOVEMENT_ROSTER_POLICY = 'source-critter-motion-server-v1:complete-initial-declaration:one-word-owner-per-allocation:shared216-clock-events-budget:aggregate-physical-frame:all-row-checkpoint-restore:native-loose-pickup16-nohooks-lifecycle-v1:pickup-final-standing-native-fps-v1:native61-debit4-v1'
const NPC_MOTION_POLICY = 'selected-source-npc17106-motion-server-v2:private-adjacent-walk-run:source-palette1:plain-drafts:current-occupancy:common-source-frame:exclusive-from-hybrid-ai:no-script-run-to:no-goal-pump:paused-centered-idle-checkpoints:same-owner-new-source-epoch:independent-physical-placement'
/** Explicit MMO owner ordering. This is not an observation of005DE6D0. */
const NPC_RUN_SERVER_POLICY = 'selected-source-lukan-native-run-clock2-v3:shared-complete-goal-writers:common216-first-free:clock-before-scheduled-scr:main-pending-inflight:one-script-calendar-pool-clock:current-event-base:common-before-plain-pc-debt:max9-pc-frames:callback-budget100:clock2-pop-cap501:host-bound4096:owner-pause:atomic-scalar-native-path-v1:private-install-fence:source-unlock-absence:no-script-run-to:queued-continuation-checkpoint:resume-before-new-clock'
const NPC_SCRIPTED_RUN_SERVER_POLICY = 'selected-source-lukan-scripted-run-v1:shared-complete-goal-writers:common216-first-free:clock-before-scheduled-scr:main-pending-inflight:one-script-calendar-pool-clock:current-event-base:common-before-plain-pc-debt:max9-pc-frames:callback-budget100:clock2-pop-cap501:host-bound4096:owner-pause:atomic-scalar-native-path-v1:private-install-fence:source-unlock-absence:native-scr74-selected-actor:signed-point-pack:opaque3:ignored-admission-return:same-draft-request-and-retarget:queued-continuation-checkpoint:resume-before-new-clock'
const npcMotionOffset = AuthorityOriginalNpcMotion.prototype.sourceOffset, npcMotionPose = AuthorityOriginalNpcMotion.prototype.sourcePose,
  npcWorldFinalizer = AuthorityOriginalSpellWorld.prototype.prepareNpcMovementFinalizedWorld,
  npcWorldMovementCheckpoint = AuthorityOriginalSpellWorld.prototype.npcMovementCheckpointSnapshot, npcWorldMotionFor = AuthorityOriginalSpellWorld.prototype.npcMotionFor, npcWorldInventoryRunRecipient = AuthorityOriginalSpellWorld.prototype.supportsInventoryRunRecipient, npcWorldMovementCanDispose=AuthorityOriginalSpellWorld.prototype.assertNpcMovementCanDispose,
  npcWorldCheckpoint = AuthorityOriginalSpellWorld.prototype.npcMotionCheckpointSnapshot,
  npcWorldRunCheckpoint = AuthorityOriginalSpellWorld.prototype.npcRunCheckpointSnapshot,
  npcWorldBind = AuthorityOriginalSpellWorld.prototype.bindNpcMotion, npcWorldBindQueue = AuthorityOriginalSpellWorld.prototype.bindNpcRunQueue,
  sourceWorldBindCasting = AuthorityOriginalSpellWorld.prototype.bindSourceCasting,
  npcWorldOwner = Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype, 'npcMotion')!.get!
const resourceNpcCheckpoint = AuthorityResources.prototype.assertNpcCheckpointable
const actorAnimationEnroll = AuthorityOriginalSpellWorld.prototype.enrollActorAnimationRotation,
  nativeTargetRotationEnroll = AuthorityOriginalSpellWorld.prototype.enrollNativeTargetRotation,
  actorAnimationBindServer = AuthorityOriginalSpellWorld.prototype.bindActorAnimationSourceServer,
  actorAnimationFinalizer = AuthorityOriginalSpellWorld.prototype.prepareActorAnimationFinalizedWorld,
  actorAnimationPose = AuthorityOriginalSpellWorld.prototype.readActorAnimationPose,
  actorAnimationBody = AuthorityOriginalSpellWorld.prototype.readActorAnimationBody,
  actorAnimationLifecycle = AuthorityOriginalSpellWorld.prototype.readActorAnimationLifecycle,
  actorAnimationPoseOperations = AuthorityOriginalSpellWorld.prototype.readActorAnimationPoseOperations,
  pcGroundPeekAid = AuthorityOriginalSpellWorld.prototype.peekPcGroundAid,
  actorAnimationPeekAid = AuthorityOriginalSpellWorld.prototype.peekActorAnimationAid,
  actorAnimationSnapshot = AuthorityOriginalSpellWorld.prototype.actorAnimationSnapshot
const sourceDialogueAdmission=AuthorityOriginalSpellWorld.prototype.prepareNativeDialogueAdmission,
  sourceDialogueCombatExit=AuthorityOriginalSpellWorld.prototype.canNativeDialoguePlayerExitCombat,
  sourceDialogueNativeEffect=ScriptEngine.prototype.runNativeEffect
const healingAiSnapshots=AuthorityAi.prototype.snapshots,healingAssertDraft=ScriptEngine.prototype.assertDraft,
  healingSkillRead=AuthorityOriginalNpcHealSkill.prototype.readSkill,healingFatigueRead=AuthorityOriginalNpcHealSkill.prototype.readFatigue,
  healingHandleFor=AuthorityRuntimeReferences.prototype.handleFor,healingResolve=AuthorityRuntimeReferences.prototype.resolve,
  healingAllocationRow=AuthorityRuntimeReferences.prototype.allocationRow,
  healingActionPointMode=Object.getOwnPropertyDescriptor(AuthorityCombat.prototype,'actionPointMode')!.get!,
  healingRenderBind=AuthorityRenderState.prototype.bind,healingRenderRead=AuthorityRenderState.prototype.read,
  healingRenderBindings=AuthorityRenderState.prototype.assertBindings,healingRenderPrepare=AuthorityRenderState.prototype.prepareChanges,
  nativeMeetingRead=OriginalConversationState.prototype.readNativeMetBefore,
  nativeInterlocutorRead=OriginalConversationState.prototype.readNativeCurrentInterlocutor,
  nativeApplicationDialogueRead=OriginalConversations.prototype.readNativeApplicationDialogue,
  healingServiceCollege=AuthorityOriginalNpcHealSkill.prototype.readCollege,healingServiceSupplementary=AuthorityOriginalNpcHealSkill.prototype.readSupplementary,
  healingServicePermission=AuthorityOriginalNpcHealSkill.prototype.servicePermission,healingServiceGoldAmount=AuthorityGold.prototype.amount,
  healingServiceGoldRecipient=AuthorityGold.prototype.stageRecipient,healingServiceGoldTransfer=AuthorityGold.prototype.scriptTransfer
const PC_WALK_MAX_POINTS = 128, PC_WALK_MAX_FRAMES = 9
const pcWalkBegin = AuthorityOriginalPcMotion.prototype.stageBeginSegment,
  pcWalkContinue = AuthorityOriginalPcMotion.prototype.stageContinueSegment, pcWalkFrame = AuthorityOriginalPcMotion.prototype.stageFrame,
  pcWalkFinish = AuthorityOriginalPcMotion.prototype.stageFinishSegment, pcWalkInterrupt = AuthorityOriginalPcMotion.prototype.stageInterrupt,
  pcWalkOffset = AuthorityOriginalPcMotion.prototype.sourceOffset, pcWalkPose = AuthorityOriginalPcMotion.prototype.sourcePose,
  pcWorldFinalizer = AuthorityOriginalSpellWorld.prototype.preparePcMotionFinalizedWorld,
  pcWorldCheckpoint = AuthorityOriginalSpellWorld.prototype.pcMotionCheckpointSnapshot,
  pcWorldOwner = Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype, 'pcMotion')!.get!,
  pcPrepareDraft = ScriptEngine.prototype.prepareDraft, pcHasTravel = ScriptEngine.prototype.hasPendingTravel,
  pcWalkLightFrame = AuthorityObjectLights.prototype.prepareSourceFrame,
  pcItemColorOnly = AuthorityObjectLights.prototype.hasOnlyObjectColorOperations
const PC_MOVEMENT_MODES=Object.freeze(['walk','run'] as const)
const ACTOR_ID = '0'
const beginEditorAcquisition = Manager.prototype.beginInitialSpatialAcquisition,
  disposeEditorAcquisition = Manager.prototype.disposeInitialSpatialAcquisition
const CHECKPOINT_FORMAT = 'openarcanum-local-checkpoint'
const CHECKPOINT_ERRORS = {
  CHECKPOINT_NOT_FOUND: 'No local checkpoint has been saved yet',
  CHECKPOINT_INVALID: 'The local checkpoint is invalid or cannot be safely restored',
  CHECKPOINT_INCOMPATIBLE: 'The local checkpoint belongs to different content or rules',
  CHECKPOINT_IO_ERROR: 'The local checkpoint could not be read or written',
}

export interface AuthorityOptions { soundDirectory?:string; dataPath: string; mapId?: string; port?: number; tickMs?: number; allowPause?: boolean; ownerToken?: string; observerToken?: string; checkpointPath?: string; sessionFile?: string; scriptManifestPath?: string; initialScriptFlags?: Record<string, Record<number, 0 | 1>>; pcMotion?: {readonly profile: 'selected-source-pc16086-private-walk-v1'}; npcMotion?: {readonly profile: 'selected-source-npc17106-private-walk-run-v1'|'source-critter-motion-v1'}; npcRun?: {readonly profile:'selected-source-lukan-native-run-clock2-v1'|'selected-source-lukan-scripted-run-v1'|'source-critter-scripted-movement-v1'}; npcAgenda?:{readonly profile:'source-critter-recurring-agenda-v1'} }
export interface AuthorityOptions { nativeCombat?:Readonly<{profile:'declared-source-native-combat-v1';actorId:string}> }
export interface AuthorityOptions { nativeCombatAi?:Readonly<{profile:'module-hostile-player-v1';sightRangeTiles:number;thinkGameMs:number}> }
interface ResolvedOptions extends AuthorityOptions { port: number; tickMs: number; allowPause: boolean }
interface AuthorityCore { config: { dataPath: string }; Utils: typeof Utils; getDataPath(value?: string): string; getAppPath(value?: string): string }
type Logger = (...args: unknown[]) => void
interface AuthorityGlobals { AGate?: AuthorityCore; lll?: Logger; lle?: Logger }
const globals = globalThis as unknown as AuthorityGlobals
interface ArchiveEntry extends StreamZip.ZipEntry { zipId: number }
interface ArchiveTree extends Map<string, ArchiveTree | ArchiveEntry> {}
interface GeometryArchive extends StreamZip { once(event: 'error', listener: (error: Error) => void): this; once(event: 'ready', listener: () => void): this }
interface AuthorityAssetLoader { archives: GeometryArchive[]; archiveEntries: ArchiveTree; loadFile(filename: string): Promise<Buffer | undefined>; loadJsonFile(filename: string, ...args: unknown[]): Promise<unknown>; findFiles: AssetLoader['findFiles'] }
interface HeadlessEngine { options: { headless: true; standaloneMode: true }; assetLoader: AuthorityAssetLoader; events: EventEmitter }
interface HeadlessWorld { init(options: object): Promise<void>; loadMap(mapId: string): Promise<AuthorityMap & { loadSector(x: number, y: number): Promise<unknown>; getLoadableSectorCoordinates(): readonly (readonly [number, number])[] }>; addPlayer(location: Location, map?: AuthorityMap): Promise<ActorEntity>; entityManager: Pick<Manager, 'stageEntity' | 'prepareStagedEntities' | 'loadPrototype' | 'prototypes' | 'enableAuthorityRegistry' | 'clearEntities'> & { systems: Map<string, unknown>; entities: ReadonlyMap<string, AuthorityEntity>; dynamicEntities: Map<string, AuthorityEntity> } }
// The headless host deliberately provides only the subset consumed by loading
// converted geometry. No renderer, physics or legacy network engine is created.
const HeadlessAssetLoader = AssetLoader as unknown as { new(): AuthorityAssetLoader }
const HeadlessGameWorld = GameWorld as unknown as { new(engine: HeadlessEngine, options: { id: string }): HeadlessWorld }
interface CommandBase { mapEpoch?: number; version: number; id: number; actorId: string }
type TargetType = 'use' | 'inspect' | 'talk'
type PlainType = 'schematics' | 'creation' | 'combat' | 'companions' | 'inventory' | 'journal' | 'character' | 'save' | 'load' | 'pause' | 'resume'
type TargetCommand = CommandBase & { type: TargetType; targetId: string }
type PlainCommand = CommandBase & { type: PlainType }
type TownmapCommand = CommandBase & {type: 'townmap'; townmapId?: number}
type ExamineCommand = CommandBase & {type: 'examine'; targetId: string | null; scriptEpoch: number}
type ItemUseCommand = CommandBase & {type: 'use-item'; itemId: string; targetId: string; expectedRevision: number; scriptEpoch: number}
type TransferCommand = CommandBase & ({ type: 'take' | 'put'; targetId: string; itemId: string; expectedRevision: number } | { type: 'take-all'; targetId: string; expectedRevision: number })
type GroundCommand = CommandBase & ({ type: 'drop'; itemId: string; expectedRevision: number; quantity?: number } | { type: 'pickup'; targetId: string; expectedRevision: number })
type CloseConversationCommand = CommandBase & { type: 'close-conversation'; targetId: string; conversationId: string }
type CloseMerchantCommand = CommandBase & { type: 'close-merchant'; targetId: string; sessionId: string }
type BuyMerchantCommand = CommandBase & { type: 'buy-merchant'; targetId: string; sessionId: string; offerId: string; expectedRevision: number }
type SellMerchantCommand = Omit<BuyMerchantCommand, 'type'> & { type: 'sell-merchant' }
type ReplyCommand = CommandBase & { type: 'reply'; targetId: string; conversationId: string; optionId: string; expectedRevision: number }
type AttributeCommand = CommandBase & { type: 'buy-attribute'; statId: AttributeId; expectedRevision: number }
type SkillCommand = CommandBase & {type: 'buy-skill'; skillId: CharacterSkillId; expectedRevision: number}
type DisciplineCommand=CommandBase&{type:'learn-discipline';disciplineId:TechnicalDisciplineId;expectedRevision:number}
type CreationCommand = CommandBase & ({ type: 'preview-character'; build: unknown } | { type: 'create-character'; build: unknown; expectedRevision: number })
type CompanionOrderCommand = CommandBase & { type: 'companion-order'; targetId: string; order: CompanionOrderName; expectedRevision: number }
type EquipmentCommand = CommandBase & ({ type: 'equip'; itemId: string; slot: EquipmentSlot; expectedRevision: number } |
  { type: 'unequip'; slot: EquipmentSlot; expectedRevision: number } | { type: 'combat-mode'; enabled: boolean; expectedRevision: number; scriptEpoch?:number })
type MoveCommand = CommandBase & { type: 'move'; target: Position; runRequested?: boolean }
type CombatCommand = CommandBase & {scriptEpoch?:number} & ({ type: 'attack'; targetId: string; expectedRevision: number } | { type: 'cancel-attack'; expectedRevision: number })
type TravelCommand = CommandBase & { type: 'travel'; targetId: string; expectedRevision: number }
type CraftCommand=CommandBase&{type:'craft';schematicId:number;expectedRevision:number;scriptEpoch:number}
type Command = CraftCommand | DisciplineCommand | ItemUseCommand | ExamineCommand | TownmapCommand | CreationCommand | TravelCommand | TargetCommand | PlainCommand | TransferCommand | GroundCommand | ReplyCommand | CloseConversationCommand | CloseMerchantCommand | BuyMerchantCommand | SellMerchantCommand | AttributeCommand | SkillCommand | CompanionOrderCommand | EquipmentCommand | MoveCommand | CombatCommand
interface CommandSocket { data: { joined?: boolean; role?: string } }
interface LastCommand { id?: number; type?: string; targetId?: string; status: string; code?: string; message?: string; result?: { kind?: string; targetId?: string; open?: boolean; savedAt?: string; defaultAction?: 'skip' | 'run' } }
interface PendingItemUse {readonly itemId: string; readonly targetId: string; readonly map: AuthorityMap; readonly epoch: number; readonly item: AuthorityEntity; readonly target: AuthorityEntity; readonly itemLease: {isCurrent(): boolean}; readonly targetLease: {isCurrent(): boolean}}
type PendingUseKind = 'corpse' | 'container' | 'ground' | 'conversation' | 'original-conversation' | 'door' | 'script'
interface NativePendingUseContext {readonly manager: Manager; readonly map: AuthorityMap; readonly mapEpoch: number; readonly scriptEpoch: number; readonly targetLease: {isCurrent(): boolean}}
interface PendingAttack {
  readonly targetId: string; readonly target: AuthorityEntity; readonly map: AuthorityMap
  readonly player: ActorEntity; readonly combat: AuthorityCombat; readonly scripts: AuthorityScripts; readonly world: HeadlessWorld
  readonly manager: Manager; readonly playerLease: {isCurrent(): boolean}
  readonly mapEpoch: number; readonly scriptEpoch: number; readonly combatEpoch: number
  readonly targetLease: {isCurrent(): boolean}; targetPosition: Position; steps: number; replans: number
}
interface Movement { native?: true; readonly runRequested?: boolean; commandId: number; path: Position[]; index: number; elapsedMs: number; durationMs: number; startedAt: number; pendingUse?: PendingUse; pendingUseKind?: PendingUseKind; readonly nativePendingUse?: NativePendingUseContext; pendingTravelId?: string; pendingItemUse?: PendingItemUse; pendingAttack?: PendingAttack }
interface PublicLightFrameContext {
  readonly owner: AuthorityObjectLights | null
  readonly ambientOwner: AuthorityObjectLights | null
  readonly lighting: OriginalMapLightingContent | null
  readonly mapId: string; readonly scriptEpoch: number; readonly mapEpoch: number
  readonly revision: number; readonly lightRevision: number | null
}
interface CheckpointStatus { supported: boolean; busy: boolean; lastAction?: string; savedAt?: string; error?: { code: string; message: string } }
interface OriginalNpcMotionWorldCheckpoint {readonly version:1;readonly actor:Readonly<{id:string;mapId:string;location:readonly [number,number]}>;readonly motion:OriginalNpcMotionIdleCheckpoint|OriginalNpcMotionQueuedCheckpoint}
interface CheckpointCandidate {ammunition?:PreparedAuthorityAmmoRestore;npcMotionPlacements?:readonly Readonly<{actor:AuthorityEntity;map:AuthorityMap;location:Position;offset:Position}>[];npcMotionPlacement?:Readonly<{actor:AuthorityEntity;map:AuthorityMap;location:Position;offset:Position}>;objectReferences: PreparedAuthoritySpatialMoves; resources: PreparedAuthorityResources; itemDecay?: PreparedScriptParticipant; sourceObjectLocks?: PreparedScriptParticipant;
  sourceSpellRestore?: ReturnType<AuthorityOriginalSpellWorld['prepareRestore']>; originalActorMetadata?: PreparedOriginalActorMetadata}
interface CheckpointCandidate {originalSchematics?:PreparedScriptParticipant;writtenStarts?:PreparedOriginalWrittenStarts;expertiseEffects?:PreparedOriginalExpertiseEffects}
interface CheckpointCandidate {blood?:PreparedBloodBirthRestore;bloodResources?:PreparedBloodBirthRestoreResources;nativePlacement?:PreparedPartyPlacement;projectiles?:PreparedProjectileBirthRestore;projectileResources?:PreparedProjectileBirthRestoreResources}
interface NativeCombatCheckpoint {readonly image:OriginalNativeCombatCheckpoint;readonly budget:OriginalNpcPlanningBudgetImage}
interface NativeCombatRuntime {readonly world:AuthorityOriginalSpellWorld;readonly actor:AuthorityEntity;readonly inputs:AuthorityOriginalSourceAttackInputs;readonly native:AuthorityOriginalAttackNative;readonly motion:OriginalSourceAttackMotionContent}
interface CheckpointCandidate { npcHealing?:PreparedAuthoritySpatialMoves; originalNpcAgenda?:PreparedAuthorityOriginalNpcAgendaRestore; townmaps?: PreparedScriptParticipant; critterTerrain: PreparedScriptParticipant; sectorScripts?: PreparedScriptParticipant; tileScripts?: PreparedScriptParticipant; groundOrder?: ReturnType<OwnedGroundOrder['prepareRestore']>; campaign?: PreparedScriptParticipant; calendar?: PreparedOriginalCalendar; registration?: ReturnType<Manager['prepareStagedEntities']>; npcBirths?: PreparedNpcBirthWorld; npcResources?: PreparedNpcBirthResources; containerBirths?: PreparedContainerBirthRestore; containerResources?: PreparedContainerBirthRestoreResources; itemBirths?: PreparedItemBirthRestore; itemResources?: PreparedItemBirthRestoreResources; sectors: AuthoritySectorPlacement; social: readonly PreparedScriptParticipant[]; conversations?: PreparedScriptParticipant; map: AuthorityMap; worldAi: PreparedWorldAiRestore; location: Location; doors: Map<string, boolean>; ownership: Transaction; gold?: ReturnType<AuthorityGold['prepareRestore']>; quests: Transaction; progression: Transaction; equipment: Transaction; combat: ReturnType<AuthorityCombat['prepareRestore']>; scripts: PreparedAuthorityRestore }
interface PartyAiDraft { party: PartySnapshot; orders: readonly OriginalFollowerOrder[]; relocations: readonly ManagedNpcPlacement[]; prepared?: PreparedWorldAiRestore }
type CheckpointErrorCode = keyof typeof CHECKPOINT_ERRORS

function checkpointError(code: CheckpointErrorCode, cause?: unknown) {
  return Object.assign(new Error(CHECKPOINT_ERRORS[code], cause === undefined ? undefined : { cause }), { code })
}
function readNativeCombatCheckpoint(input:unknown):NativeCombatCheckpoint {
  if(!input||typeof input!=='object'||types.isProxy(input)||![Object.prototype,null].includes(Object.getPrototypeOf(input))||Reflect.ownKeys(input).length!==2)throw checkpointError('CHECKPOINT_INVALID')
  const image=Object.getOwnPropertyDescriptor(input,'image'),budget=Object.getOwnPropertyDescriptor(input,'budget')
  if(!image||!budget||!Object.hasOwn(image,'value')||!Object.hasOwn(budget,'value'))throw checkpointError('CHECKPOINT_INVALID')
  return Object.freeze({image:readOriginalNativeCombatCheckpoint(image.value),budget:captureOriginalNpcPlanningBudget(restoreOriginalNpcPlanningBudget(budget.value,0),0)})
}
/** JSON only. Placement is validated independently against the genuine current
 * actor and restored world; neither this image nor its inner motion grants one. */
function readDeclaredNpcMovementActors(input:unknown,mapId:string):readonly string[] {
  const data=(v:unknown,names:readonly string[]):Record<string,unknown>=>{if(!v||typeof v!=='object'||types.isProxy(v)||![Object.prototype,null].includes(Object.getPrototypeOf(v))||Reflect.ownKeys(v).length!==names.length)throw new Error('Generic NPC movement requires exact declaration DATA');const out:Record<string,unknown>={__proto__:null} as any;for(const key of names){const d=Object.getOwnPropertyDescriptor(v,key);if(!d||!Object.hasOwn(d,'value'))throw new Error('Generic NPC declaration accessors are unsupported');out[key]=d.value}return out}
  const rule=data(input,['format','version','profile','actors']),rows=rule.actors
  if(rule.format!=='openarcanum-original-npc-motion'||rule.version!==1||rule.profile!=='source-critter-walk-run-content-v1'||!Array.isArray(rows)||types.isProxy(rows)||Object.getPrototypeOf(rows)!==Array.prototype||rows.length<1||rows.length>128||Reflect.ownKeys(rows).length!==rows.length+1)throw new Error('Generic NPC movement requires the complete bounded generic declaration')
  const ids:string[]=[]
  for(let i=0;i<rows.length;i++){const d=Object.getOwnPropertyDescriptor(rows,String(i));if(!d||!Object.hasOwn(d,'value'))throw new Error('Generic NPC declaration must be dense DATA');const row=data(d.value,['actorId','sourceSha256','prototypeSha256','missingArt','clips']),id=row.actorId
    if(typeof id!=='string'||id.length>1024||id.includes('\\')||id.split('/').some(v=>!v||v==='.'||v==='..')||!id.startsWith(mapId+'/Sector/')||!/\/Npc\/[^/]+\.json$/.test(id)||/[\x00-\x1f\x7f]/.test(id)||ids.includes(id))throw new Error('Generic NPC declaration requires unique current-map Source NPC paths')
    ids.push(id)
  }
  return Object.freeze(ids.sort())
}
function readNpcMotionWorldCheckpoint(input:unknown,queued=false):OriginalNpcMotionWorldCheckpoint {
  const data=(value:unknown,keys:readonly string[]):Record<string,unknown>=>{
    if (!value || typeof value!=='object' || types.isProxy(value) || ![Object.prototype,null].includes(Object.getPrototypeOf(value)) ||
        Reflect.ownKeys(value).length!==keys.length) throw checkpointError('CHECKPOINT_INVALID')
    const copy:Record<string,unknown>={}
    for (const key of keys) {const field=Object.getOwnPropertyDescriptor(value,key);if(!field||!Object.hasOwn(field,'value'))throw checkpointError('CHECKPOINT_INVALID');copy[key]=field.value}
    return copy
  }
  const image=data(input,['version','actor','motion']),actor=data(image.actor,['id','mapId','location']),
    motion=queued?readOriginalNpcMotionQueuedCheckpoint(image.motion):readOriginalNpcMotionIdleCheckpoint(image.motion),point=actor.location
  if (image.version!==1 || actor.id!==NPC_MOTION_SOURCE || actor.id!==motion.sourcePath || actor.mapId!==motion.mapId ||
      !Array.isArray(point) || types.isProxy(point) || Object.getPrototypeOf(point)!==Array.prototype ||
      Reflect.ownKeys(point).length!==3 || Object.getOwnPropertyDescriptor(point,'length')?.value!==2) throw checkpointError('CHECKPOINT_INVALID')
  const x=Object.getOwnPropertyDescriptor(point,'0'),y=Object.getOwnPropertyDescriptor(point,'1')
  if (!x||!y||!Object.hasOwn(x,'value')||!Object.hasOwn(y,'value')||!validPosition([x.value,y.value]) ||
      x.value!==motion.location[0] || y.value!==motion.location[1]) throw checkpointError('CHECKPOINT_INVALID')
  return Object.freeze({version:1,actor:Object.freeze({id:actor.id,mapId:motion.mapId,location:Object.freeze([x.value,y.value]) as readonly [number,number]}),motion})
}

function tokenMatches(actual: unknown, expected: string) {
  if (typeof actual !== 'string') return false
  const left = Buffer.from(actual)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

function validateMapId(mapId: unknown): string {
  if (typeof mapId !== 'string' || !mapId.trim() || mapId.length > 128 ||
      /[\\/\x00-\x1f]/.test(mapId) || mapId === '.' || mapId === '..') {
    throw new Error('mapId must be a converted map directory name')
  }
  return mapId
}

function openGeometryArchive(loader: AuthorityAssetLoader, filename: string): Promise<GeometryArchive> {
  return new Promise((resolve, reject) => {
    const zipId = loader.archives.length
    const archive = new StreamZip({ file: filename, storeEntries: false,
      skipEntryNameValidation: true }) as GeometryArchive
    // Retain the handle before indexing, so failed or interrupted startup can
    // close it as reliably as a successfully loaded map.
    loader.archives.push(archive)
    archive.on('entry', entry => {
      if (entry.isDirectory) return
      const parts = entry.name.split('/')
      let parent = loader.archiveEntries
      for (let index = 0; index < parts.length; index++) {
        const part = parts[index]
        if (index === parts.length - 1) {
          (entry as ArchiveEntry).zipId = zipId
          parent.set(part, entry as ArchiveEntry)
        } else {
          if (!parent.has(part)) parent.set(part, new Map())
          parent = parent.get(part) as ArchiveTree
        }
      }
    })
    archive.once('error', reject)
    archive.once('ready', () => resolve(archive))
  })
}

async function loadOptionalRules(loader: AuthorityAssetLoader, dataPath: string, filename: string, maxBytes: number) {
  const [directory, name] = filename.split('/')
  let present = (loader.archiveEntries.get(directory) as ArchiveTree | undefined)?.has(name) === true
  try { await fs.access(path.join(dataPath, filename)); present = true }
  catch (error) { if (errorCode(error) !== 'ENOENT') throw error }
  if (!present) return null
  const bytes = await loader.loadFile(filename)
  if (bytes && bytes.length > maxBytes) throw new Error('Authored rules are too large')
  const rules = await loader.loadJsonFile(filename)
  if (!rules) throw new Error('Authored rules could not be read')
  return rules
}

/** Explicit loose selected-detail suppliers. Catalog loaders hash the captured
 * bytes; geometry archive precedence cannot silently choose another UI file. */
async function readSelectedSupplier(dataPath: string, filename: string, maximumBytes = 64 * 1024 * 1024): Promise<Uint8Array> {
  const resolved = await fs.realpath(path.join(dataPath, filename)), relative = path.relative(dataPath, resolved)
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error('Selected detail source escaped the module')
  const handle = await fs.open(resolved, 'r')
  try {
    const before = await handle.stat()
    if (!before.isFile() || !Number.isSafeInteger(before.size) || before.size < 0 || before.size > maximumBytes) throw new Error('Selected detail source exceeds its file bound')
    const bytes = Buffer.alloc(before.size)
    let offset = 0
    while (offset < bytes.length) {
      const read = await handle.read(bytes, offset, bytes.length - offset, offset)
      if (!read.bytesRead) throw new Error('Selected detail source changed while reading')
      offset += read.bytesRead
    }
    for (const after of [await handle.stat(), await fs.stat(resolved)]) if (after.dev !== before.dev || after.ino !== before.ino ||
        after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs) throw new Error('Selected detail source changed while reading')
    return bytes
  } finally {await handle.close()}
}

// Scalar diagnostics use DATA only; they never enter Source/read providers.
const npcRouteDiagApply=Reflect.apply,npcRouteDiagOwn=Object.getOwnPropertyDescriptor,npcRouteDiagHas=Object.hasOwn,npcRouteDiagProxy=types.isProxy,npcRouteDiagFreeze=Object.freeze,
 npcRouteDiagPush=Array.prototype.push,npcRouteDiagSafe=Number.isSafeInteger
function npcRouteDiagData(value:unknown,key:PropertyKey):any {
 if(!value||typeof value!=='object'||npcRouteDiagProxy(value))throw new Error('NPC Route diagnostics require own DATA')
 const d=npcRouteDiagOwn(value,key);if(!d||!npcRouteDiagHas(d,'value'))throw new Error('NPC Route diagnostics refuse accessors');return d.value
}
/**
 * A single-actor local authority checkpoint. Geometry and pathfinding belong to
 * the host; clients submit only an integer destination and render snapshots.
 * This is not the legacy multiplayer experiment or a public hosting service.
 */
export interface AuthorityServerNpcPlanningServices {readonly profile:'authority-server-npc-planning-services-v1';readonly version:1}
/** Trusted materializer owner joins only. These WeakRefs never enter the pure
 * numeric host; null means actual native AI Map absence for that exact map. */
export interface AuthorityServerNpcPlanningServiceOwners {
  readonly pcMotion:WeakRef<AuthorityOriginalPcMotion>;readonly npcMotion:WeakRef<AuthorityOriginalNpcMotion>;readonly currentAid:WeakRef<AuthorityOriginalCurrentAid>
  readonly ais:readonly Readonly<{mapId:string;owner:WeakRef<AuthorityAi>|null}>[]
}
export interface AuthorityNpcRouteRevisionDiagnostics {readonly mapId:string;readonly mapEpoch:number;readonly actors:readonly Readonly<{id:string}&OriginalNpcRouteRevisionCounters>[];readonly aggregate:OriginalNpcRouteRevisionCounters}
interface NpcPlanningFactoryBinding {readonly route:AuthorityOriginalNpcRouteWorld;readonly options:AuthorityOriginalNpcRunQueueOptions;readonly ais:Map<string,AuthorityAi>;readonly aiRows:readonly (readonly[string,AuthorityAi])[]}
interface NpcMovementAsset {readonly actor:AuthorityEntity;readonly motion:AuthorityOriginalNpcMotion;readonly inputs:AuthorityOriginalNpcMotionInputs;readonly content:OriginalNpcMotionContent;readonly reader:OriginalNpcMotionContentReader}
interface NpcMovementFactory extends NpcMovementAsset {readonly planner:AuthorityOriginalNpcPlannerInputs;readonly route:AuthorityOriginalNpcRouteWorld;readonly options:AuthorityOriginalNpcRunQueueOptions;readonly factory:NpcPlanningFactoryBinding}
interface NpcMovementRuntime extends NpcMovementFactory {readonly queue:AuthorityOriginalNpcRunQueue;readonly pump:AuthorityOriginalNpcAnimationPump;readonly owners:AuthorityOriginalNpcScriptMovementOwners}
type NpcPickupStage='counter-zero'|'entered'|'get4'|'refused'|'checked'|'before-link'|'linked'|'wield'|'completed'|'insert21'|'done'
interface NpcPickupEffectRecord {
 readonly queue:WeakRef<AuthorityOriginalNpcRunQueue>;readonly equipment:WeakRef<AuthorityOriginalNpcEquipment>
 readonly actor:WeakRef<AuthorityEntity>;readonly item:WeakRef<AuthorityEntity>;readonly actorId:string;readonly itemId:string
 readonly registry:WeakRef<ReadonlyMap<string,Entity>>;stage:NpcPickupStage;nativeReturn:0|1|null;location:number|null;code:number|null
 planNonce:object|null
}
interface NpcPickupEffectExecution {
 readonly record:NpcPickupEffectRecord;readonly queue:AuthorityOriginalNpcRunQueue;readonly equipment:AuthorityOriginalNpcEquipment
 readonly permit:AuthorityOriginalNpcPickupEffect;readonly draft:ScriptTransactionDraft;readonly raw:AuthorityRawPlanningData
}
const npcPickupTransfer=AuthorityWholeItemTransfer.prototype.transfer,
 npcPickupItemView=InventoryOwnership.prototype.itemView,npcPickupPlan=InventoryOwnership.prototype.itemSpatialPlan,
 npcPickupHandle=AuthorityRuntimeReferences.prototype.handleFor,npcPickupRegistration=Manager.prototype.assertStagedRegistration,
 npcPickupIsNative=InventoryOwnership.prototype.isNativeItem,npcPickupInventoryOwner=InventoryOwnership.prototype.inventoryOwnerRecord,
 npcPickupStagePickup=InventoryOwnership.prototype.stageItemPickup,npcPickupStageInsertion=InventoryOwnership.prototype.stageItemInsertion,
 npcPickupWield=OriginalConversationState.prototype.stageNpcCheckWield,npcPickupDecayCancel=AuthorityOriginalItemDecay.prototype.cancel
const npcPickupTransferMethods=['source','objectId','decision','insertNative','transfer'] as const
const npcPickupTransferImplementation=new Map(npcPickupTransferMethods.map(key=>[key,(AuthorityWholeItemTransfer.prototype as unknown as Record<string,unknown>)[key]]))
type PreparedNpcMovementWorld=NonNullable<ReturnType<AuthorityOriginalSpellWorld['prepareNpcMovementFinalizedWorld']>>
type NpcCapturedReview=<T>(body:()=>T)=>T
const NpcCapturedWeakRef=WeakRef,npcCapturedDeref=WeakRef.prototype.deref,npcCapturedApply=Reflect.apply
/** This factory cannot capture Server preparation, candidate or roster graphs. */
function npcCapturedReviewScope(world:WeakRef<AuthorityOriginalSpellWorld>,draft:WeakRef<ScriptTransactionDraft>,references:WeakRef<PreparedRuntimeReferences>,hasJoin:boolean):NpcCapturedReview {
  return body=>{if(!hasJoin)return body();const currentWorld=npcCapturedApply(npcCapturedDeref,world,[]) as AuthorityOriginalSpellWorld|undefined,currentDraft=npcCapturedApply(npcCapturedDeref,draft,[]) as ScriptTransactionDraft|undefined,currentReferences=npcCapturedApply(npcCapturedDeref,references,[]) as PreparedRuntimeReferences|undefined
    if(!currentWorld||!currentDraft||!currentReferences)throw new Error('NPC captured mixed world expired')
    return withAuthorityOriginalNpcRunCapturedUniverse(currentWorld,currentDraft,currentReferences,body)
  }
}
/** A derived participant uses a fresh genuine World scope for each operation.
 * Terminal releases retain no child graph and never revive a retired join. */
function npcCapturedDerivedParticipant(review:NpcCapturedReview,input:PreparedAuthoritySpatialMoves):PreparedAuthoritySpatialMoves {
  let child:PreparedAuthoritySpatialMoves|undefined=input,reviewer:NpcCapturedReview|undefined=review,published=false
  const call=(operation:'preflightApply'|'apply'|'preflightRollback'|'rollback'|'publish'|'discard')=>{
    if(!child){if(operation==='discard')return;throw new Error('NPC captured derived participant is terminal')}
    const current=child
    if(operation==='discard'){try{if(published)current.discard();else {if(!reviewer)throw new Error('NPC captured derived review is terminal');reviewer(()=>current.discard())}}finally{child=undefined;reviewer=undefined};return}
    if(!reviewer)throw new Error('NPC captured derived review is terminal');reviewer(()=>current[operation]())
    if(operation==='publish')published=true
  }
  return Object.freeze({rollbackBarrier:true,preflightApply:()=>call('preflightApply'),apply:()=>call('apply'),preflightRollback:()=>call('preflightRollback'),rollback:()=>call('rollback'),publish:()=>call('publish'),discard:()=>call('discard')})
}
/** Per-operation review does not retain an invocation's supplier callback.
 * Independent native terminal disposal runs after the operation frame closes. */
function npcRegisteredDerivedParticipant(review:NpcCapturedReview,input:PreparedAuthoritySpatialMoves):PreparedAuthoritySpatialMoves {
  let child:PreparedAuthoritySpatialMoves|undefined=input
  const call=(operation:'preflightApply'|'apply'|'preflightRollback'|'rollback'|'publish'|'discard')=>{
    const current=child;if(!current){if(operation==='discard')return;throw new Error('Registered NPC participant is terminal')}
    if(operation==='discard'){review(()=>current.discard());child=undefined;return}
    review(()=>current[operation]())
  }
  return Object.freeze({rollbackBarrier:true,preflightApply:()=>call('preflightApply'),apply:()=>call('apply'),preflightRollback:()=>call('preflightRollback'),rollback:()=>call('rollback'),publish:()=>call('publish'),discard:()=>call('discard')})
}
function npcRegisteredReferenceParticipant(prepared:PreparedRuntimeReferences,review:NpcCapturedReview):PreparedAuthoritySpatialMoves {
  return Object.freeze({rollbackBarrier:true,
    preflightApply:()=>review(()=>prepared.preflightApply()),apply:()=>review(()=>prepared.apply()),
    preflightRollback:()=>review(()=>prepared.preflightRollback()),rollback:()=>review(()=>prepared.rollback()),
    publish:()=>review(()=>prepared.publish()),discard:()=>{}})
}
function npcRegisteredReviewScope(world:WeakRef<AuthorityOriginalSpellWorld>,owner:WeakRef<AuthorityRuntimeReferences>,prepared:WeakRef<PreparedRuntimeReferences>,prefix:AuthorityOriginalSourceRegistrationPrefix):NpcCapturedReview {
  return body=>{
    const source=npcCapturedApply(npcCapturedDeref,world,[]) as AuthorityOriginalSpellWorld|undefined,
      references=npcCapturedApply(npcCapturedDeref,owner,[]) as AuthorityRuntimeReferences|undefined,
      candidate=npcCapturedApply(npcCapturedDeref,prepared,[]) as PreparedRuntimeReferences|undefined
    if(!source||!references||!candidate)throw new Error('Registered NPC review owners expired')
    return withAuthorityOriginalSourceRegistrationSuppliers(source,prefix,(_operation,review)=>withAuthorityRuntimeReferenceRegistrationUniverse(references,candidate,review,body))
  }
}
function npcRegisteredFinalizedWorld(world:WeakRef<AuthorityOriginalSpellWorld>,prefix:AuthorityOriginalSourceRegistrationPrefix,prepared:PreparedRuntimeReferences,input:PreparedAuthoritySpatialMoves):PreparedAuthoritySpatialMoves {
  let child:PreparedAuthoritySpatialMoves|undefined=input,reference:PreparedRuntimeReferences|undefined=prepared
  const call=(operation:'preflightApply'|'apply'|'preflightRollback'|'rollback'|'publish'|'discard')=>{
    if(!child){if(operation==='discard')return;throw new Error('Registered NPC world is terminal')}
    child[operation]()
    if(operation==='publish'||operation==='discard'){
      const source=npcCapturedApply(npcCapturedDeref,world,[]) as AuthorityOriginalSpellWorld|undefined
      if(!source||!reference)throw new Error('Registered NPC terminal owners expired')
      reference.discard();disposeAuthorityOriginalSourceRegistrationPrefix(source,prefix)
      child=undefined;reference=undefined
    }
  }
  return Object.freeze({rollbackBarrier:true,preflightApply:()=>call('preflightApply'),apply:()=>call('apply'),preflightRollback:()=>call('preflightRollback'),rollback:()=>call('rollback'),publish:()=>call('publish'),discard:()=>call('discard')})
}
/** Generator source metadata is native DATA; actual Map/projection providers
 * receive separate fresh closes from the current source operation. */
function npcGeneratorSourceData(value:unknown,key:PropertyKey):any {
  const slot=npcGeneratorSourceOwn(value,key)
  if(!slot){
    if(key==='entities'&&value!==null&&typeof value==='object'&&!sourceRegistryIsProxy(value)){
      const registry=sourceOwnedRegistryProperty(value,key)
      if(registry)return registry
    }
    throw Object.assign(new Error('Original generator source requires native own DATA: '+String(key)),{code:'UNSUPPORTED_ORIGINAL_NPC_COPY'})
  }
  return slot.value
}
const npcGeneratorClone=structuredClone,
  npcGeneratorOwnerProjection=InventoryOwnership.prototype.nativeOwnerSourceProjection,
  npcGeneratorItemProjection=InventoryOwnership.prototype.nativeItemSourceProjection
/** Mutable Source fields come from the actual metadata and ownership owners.
 * Complete component matching still runs at each existing source boundary. */
function currentGeneratorSourceDocument(server:AuthorityServer,entity:AuthorityEntity,
  original:Parameters<typeof matchesOriginalGeneratorDocument>[1]):Parameters<typeof matchesOriginalGeneratorDocument>[1] {
  const ammo=npcGeneratorSourceData(server,'ammunition') as AuthorityAmmo|null
  if(!ammo)return original
  const ownership=npcGeneratorSourceData(server,'ownership') as InventoryOwnership
  readAuthorityAmmoOwnerIdentity(ammo,ownership)
  const caches=readAuthorityAmmoActorProjection(ammo,entity),quantity=entity.ammo?readAuthorityAmmoItemProjection(ammo,entity as ItemEntity):null
  if(!caches&&!quantity)return original
  const raw=npcGeneratorClone(original)
  if(caches){
    const inventory=npcGeneratorOwnerProjection.call(ownership,entity)
    if(!inventory||!raw.Critter)throw new Error('Generator Source lost its actual inventory projection')
    const critter=raw.Critter as Record<string,unknown>
    critter.inventory=inventory.inventory.map(row=>({...row}));critter.inventoryIndex=inventory.inventoryIndex
    for(const cache of caches){if(cache.available)critter[cache.slot]=cache.value;else delete critter[cache.slot]}
  }
  if(quantity){
    if(!raw.Ammo||!raw.Item||!raw.Base||(raw.Ammo as {type:number}).type!==quantity.type)throw new Error('Generator Ammo immutable subtype changed')
    const lifecycle=npcGeneratorItemProjection.call(ownership,entity as ItemEntity)
    if(!lifecycle)throw new Error('Generator Ammo lacks its defining lifecycle projection')
    ;(raw.Ammo as {quantity:number}).quantity=quantity.quantity
    const item=raw.Item as Record<string,unknown>,base=raw.Base as Record<string,unknown>
    item.parent=lifecycle.parent;item.invLocation=lifecycle.inventoryLocation
    base.location=[...lifecycle.location];base.offset=[...lifecycle.offset];base.flags=[...lifecycle.flags]
  }
  return raw
}
function npcReviewGeneratorSource(server:AuthorityServer,members:readonly AuthorityEntity[],content:unknown,review:import('./OriginalNpcCopyEcs').OriginalNpcCopySupplierReview):boolean {
  const count=npcGeneratorSourceData(members,'length')
  if(count!==8)throw Object.assign(new Error('Original generator source requires its exact eight members'),{code:'UNSUPPORTED_ORIGINAL_NPC_COPY'})
  for(let index=0;index<count;index++){
    const entity=npcGeneratorSourceData(members,''+index) as AuthorityEntity,
      world=npcGeneratorSourceData(server,'world'),manager=npcGeneratorSourceData(world,'entityManager'),
      registry=npcGeneratorSourceData(manager,'entities'),id=npcGeneratorSourceData(entity,'id')
    if(callAuthorityReferenceSupplier<unknown>(review,registry,'get',[id])!==entity)return false
    const source=npcGeneratorSourceData(content,'copySource'),member=index?
      npcGeneratorSourceData(npcGeneratorSourceData(source,'children'),''+(index-1)):npcGeneratorSourceData(source,'npc'),
      original=npcGeneratorSourceData(member,'raw') as Parameters<typeof matchesOriginalGeneratorDocument>[1],
      raw=currentGeneratorSourceDocument(server,entity,original)
    if(!matchesOriginalGeneratorDocument(entity,raw,review))return false
  }
  return true
}
/** Distinct actual Source Attack role. Copied headers are not capsules. */
export interface AuthorityServerAttackPlanningServices {readonly profile:'authority-server-native-attack-planning-v1';readonly version:1}
export interface AuthorityServerAttackPlanningOwners {
 /** Modern authoritative server has no playback device. Native41B930 takes its disabled branch; clients own future presentation. */
 readonly soundPresentation:'server-muted-v1'
 readonly ammunition:WeakRef<AuthorityAmmo>
 readonly projectiles?:WeakRef<AuthorityProjectileBirths>
 /** Original normal-game43A330 initializes loaded-query exclusions to Destroyed|Off. */
 readonly queryExclusionMask:3
 readonly pcMotion:WeakRef<AuthorityOriginalPcMotion>;readonly pcInputs:WeakRef<AuthorityOriginalPcMotionInputs>
 readonly currentAid:WeakRef<AuthorityOriginalCurrentAid>;readonly editor:WeakRef<AuthorityEditorSpellAdmissionWorld>
 readonly social:WeakRef<OriginalConversationState>
 readonly portalActions:WeakRef<OriginalPortalActions>|null
 readonly sources:OriginalGroundSources;readonly terrain:ReturnType<typeof captureOriginalRouteTerrainCatalog>
 readonly ais:readonly Readonly<{mapId:string;owner:WeakRef<AuthorityAi>|null}>[]
}
interface AttackPlanningFactory {
 readonly dialogueQueries:AuthorityStaticReferenceQueries|null
 readonly portalActions:OriginalPortalActions|null
 readonly ammunition:AuthorityAmmo
 readonly projectiles:AuthorityProjectileBirths|null
 readonly soundPresentation:'server-muted-v1'
 readonly queryExclusionMask:3
 readonly attack:AuthorityOriginalSourceAttackFactoryOwners;readonly ownership:InventoryOwnership;readonly social:OriginalConversationState
 readonly sources:OriginalGroundSources;readonly terrain:ReturnType<typeof captureOriginalRouteTerrainCatalog>
 readonly terrains:OriginalItemBirthTerrains;readonly tileScripts:AuthorityTileScripts|null;readonly options:ResolvedOptions;readonly contentIdentity:string
 readonly jumpPoints:OriginalJumpPointContent|null
 readonly scenerySuppliers:readonly unknown[];readonly catalog:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']
}
interface AttackPlanningServices {
 readonly factory:WeakRef<AttackPlanningFactory>;readonly native:WeakRef<AuthorityOriginalAttackNative>;readonly capture:WeakRef<AuthorityOriginalAttackPlanningCapture>
 readonly draft:WeakRef<ScriptTransactionDraft>;readonly state:WeakRef<AuthorityOriginalAttackNativeActorState>;readonly raw:AuthorityRawPlanningData
 readonly value:AuthorityServerAttackPlanningOwners;sceneryRequired:boolean
 readonly crossings:{readonly actor:AuthorityEntity;readonly mapId:string;readonly location:Position;readonly flags:number;readonly terrainIdentity:string|null;readonly claim:object;readonly tile:import('./AuthorityTileScripts').AuthorityNativeTileUse}[]
}
export interface AuthorityServerPcPlanningServices {readonly profile:'authority-server-pc-planning-services-v1';readonly version:1}
export interface AuthorityServerPcPlanningOwners {
 readonly portalActions:WeakRef<OriginalPortalActions>|null
 readonly soundPresentation:'server-muted-v1'
 readonly queryExclusionMask:3
 readonly ground:AuthoritySourceGroundOrder;readonly doors:DoorInteractions
 readonly sources:OriginalGroundSources;readonly terrain:ReturnType<typeof captureOriginalRouteTerrainCatalog>
 readonly pcMotion:WeakRef<AuthorityOriginalPcMotion>;readonly currentAid:WeakRef<AuthorityOriginalCurrentAid>
 readonly editor:WeakRef<AuthorityEditorSpellAdmissionWorld>
 readonly ais:readonly Readonly<{mapId:string;owner:WeakRef<AuthorityAi>|null}>[]
 readonly restrictionMode:0
}
interface PcPlanningServices {
 readonly world:WeakRef<AuthorityOriginalSpellWorld>;readonly player:WeakRef<AuthorityEntity>;readonly draft:WeakRef<ScriptTransactionDraft>
 readonly engine:WeakRef<ScriptEngine>;readonly proof:ScriptNativePlanningState;readonly raw:AuthorityRawPlanningData;readonly factory:WeakRef<AttackPlanningFactory>;readonly value:AuthorityServerPcPlanningOwners;sceneryRequired:boolean
 readonly crossings:{readonly actor:AuthorityEntity;readonly mapId:string;readonly location:Position;readonly flags:number;readonly terrainIdentity:string|null;readonly claim:import('./AuthorityOriginalPcMotion').AuthorityOriginalPcActionCrossingClaim;readonly tile:import('./AuthorityTileScripts').AuthorityPcNativeTileUse}[]
 readonly off:readonly (readonly[string,boolean])[]
 readonly centers:{readonly mapId:string;readonly location:Position;readonly rows:ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>;readonly handles:readonly Readonly<{low:number;high:number}>[];slippery:0|8|null}[]
}
interface NpcPlanningServices {
  readonly movementRoot:WeakRef<readonly NpcMovementFactory[]>|null
  readonly factory:WeakRef<NpcPlanningFactoryBinding>;readonly route:WeakRef<AuthorityOriginalNpcRouteWorld>;readonly raw:AuthorityRawPlanningData
  readonly policy:WeakRef<object>;readonly options:WeakRef<AuthorityOriginalNpcRunQueueOptions>;readonly value:AuthorityServerNpcPlanningServiceOwners
}
// Startup identities of every supported fresh Source Scenery-goal writer.
// This transient policy neither supplies initial goals nor admits new births.
const attackSceneryItemBindings=AuthorityItemBirths.prototype.assertBindings,attackSceneryContainerBindings=AuthorityContainerBirths.prototype.assertBindings
const attackScenerySupplierKeys=['sourceSpellWorld','world','maps','map','player','scripts','resources','liveReferences','sourceGroundOrder','groundSources','ownership','originalSocial',
 'eyeCandyPool','originalSpellCasting','originalSpellRuns','originalSpellAdmission','itemBirths','containerBirths','projectileBirths','bloodBirths','npcBirths','gold','itemTransactions','inventoryRecipeContent','containerBirthContent',
 'objectLights','travelRules','travel','scriptEyeCandy','ownedItemSpellBackend','npcMotionActor','npcMotionOwner','npcMotionInputs','npcRunQueue','npcRunPlanner','npcRunRoute','npcAnimationPump','actorAnimationAssets'] as const
function attackScenerySuppliers(server:AuthorityServer,raw?:AuthorityRawPlanningData):readonly unknown[] {
 const data=(owner:unknown,key:PropertyKey):unknown=>{
  if(raw)return planningOwn(raw,owner,key)
  npcPlanningCheck(owner&&typeof owner==='object'&&!npcPlanningIsProxy(owner),'Native Scenery supplier requires DATA')
  const d=npcPlanningDescriptor(owner,key);npcPlanningCheck(!d||npcPlanningHasOwn(d,'value'),'Native Scenery supplier accessor refused');return d?.value
 },options=data(server,'options'),world=data(server,'world'),values:unknown[]=attackScenerySupplierKeys.map(key=>data(server,key))
 values.push(options,data(world,'entityManager'))
 for(const key of ['pcMotion','npcMotion','npcRun','npcAgenda'] as const)values.push(data(options,key))
 const pc=data(options,'pcMotion');if(pc)values.push(data(pc,'profile'))
 return values
}
const npcPlanningKeys=['manager','maps','map','player','actor','scripts','resources','references','ground','sources','world','inputs','planner','motion','terrain','portals','doors','ownership','social','catalog'] as const,
  npcPlanningDescriptor=Object.getOwnPropertyDescriptor,npcPlanningPrototype=Object.getPrototypeOf,npcPlanningKeysOf=Reflect.ownKeys,npcPlanningHasOwn=Object.hasOwn,npcPlanningFreeze=Object.freeze,npcPlanningIsProxy=types.isProxy,
   npcPlanningSetAdd=Set.prototype.add,npcPlanningSetDelete=Set.prototype.delete,
  npcPlanningWeakGet=WeakMap.prototype.get,npcPlanningWeakSet=WeakMap.prototype.set,npcPlanningWeakDelete=WeakMap.prototype.delete,npcPlanningDeref=WeakRef.prototype.deref,
  npcPlanningAiOffset=AuthorityAi.prototype.originalScreenOffset,npcPlanningAiAid=AuthorityAi.prototype.originalCurrentAid,npcPlanningMapGet=Map.prototype.get,
  npcPlanningMapEntries=Map.prototype.entries,npcPlanningMapSize=Object.getOwnPropertyDescriptor(Map.prototype,'size')!.get!,
  npcPlanningMapNext=Object.getPrototypeOf(new Map().entries()).next as (this:MapIterator<[string,AuthorityAi]>)=>IteratorResult<[string,AuthorityAi]>,
  npcPlanningMapMethods=Object.freeze(['getTile','getSectorFromLocation','getSector','isSectorInLoadedRegion'].map(name=>Object.freeze([name,Object.getOwnPropertyDescriptor(GameMap.prototype,name)!.value] as const)))
function npcPlanningFail(detail:string):never {throw Object.assign(new Error('Source planning Server services: '+detail),{code:'UNSUPPORTED_SOURCE_PLANNING_SERVICES'})}
function npcPlanningCheck(value:unknown,detail:string):asserts value {if(!value)npcPlanningFail(detail)}
function npcPlanningExpected(value:AuthorityOriginalNpcRouteWorldOptions):Record<typeof npcPlanningKeys[number],unknown> {
  npcPlanningCheck(value&&typeof value==='object'&&!npcPlanningIsProxy(value)&&npcPlanningKeysOf(value).length===npcPlanningKeys.length,'exact Route DATA tuple required')
  const result={} as Record<typeof npcPlanningKeys[number],unknown>
  for(let index=0;index<npcPlanningKeys.length;index++){const key=npcPlanningKeys[index]!,d=npcPlanningDescriptor(value,key);npcPlanningCheck(d&&npcPlanningHasOwn(d,'value'),'Route tuple accessor refused');result[key]=d.value}
  return result
}
declare const ammoNativeContextBrand:unique symbol
export interface AuthorityAmmoNativeServerContext {readonly [ammoNativeContextBrand]:true}
export interface AuthorityAmmoNativeServerOwners {
  readonly manager:Manager;readonly ownership:InventoryOwnership;readonly engine:ScriptEngine;readonly references:AuthorityRuntimeReferences
  readonly scripts:AuthorityScripts;readonly player:AuthorityEntity;readonly entityWorld:AuthorityServer['world'];readonly maps:AuthorityServer['maps']
  readonly sourceWorld:AuthorityOriginalSpellWorld;readonly casting:AuthorityOriginalSpellCasting;readonly backend:AuthorityOriginalItemSpellBackend;readonly host:OriginalMerchantInventoryHost;readonly social:OriginalConversationState
  readonly ammo:AuthorityAmmo;readonly source:OriginalAmmoSource;readonly content:OriginalAmmoBirthContent;readonly merchantContent:OriginalMerchantInventoryContent
  readonly itemBirths:AuthorityItemBirths;readonly npcBirths:AuthorityNpcBirths;readonly gold:AuthorityGold
  readonly effects:AuthorityOriginalInventoryEffects
}
interface AmmoNativeStartupContext {readonly token:AuthorityAmmoNativeServerContext;readonly owners:AuthorityAmmoNativeServerOwners
  readonly pcMotion:AuthorityOriginalPcMotion|null;readonly npcActor:AuthorityEntity|null
  readonly npcAssets:readonly NpcMovementAsset[];readonly npcRuntime:readonly NpcMovementRuntime[]
  phase:'preparing'|'bound'|'retired';service:AuthorityOriginalAmmunitionNative|null}

export class AuthorityServer {
  private soundSchemes?:AuthoritySoundSchemes
  private soundOwners=new WeakSet<object>()
  readonly #authenticatedDialogueOwners = new WeakSet<Socket>()
  readonly #dialogueConnections = new Map<Socket, {readonly id:string;sequence:number}>()
  readonly #pendingScriptedDialogues: {socket:Socket;connection:{readonly id:string;sequence:number};owner:OriginalConversations;map:AuthorityMap;world:HeadlessWorld;scripts:AuthorityScripts;actor:AuthorityEntity;scriptEpoch:number;mapEpoch:number;page:OriginalConversationPage}[] = []
  private lastSoundScheme?:{epoch:number;mapId:string;effect:Extract<ScriptPresentation,{type:'sound-scheme'}>}
  private soundSchemeProjection(audience?:object){
    if(!this.soundSchemes||audience&&!this.soundOwners.has(audience))return undefined
    const row=this.lastSoundScheme,current=row&&row.epoch===this.scriptEpoch&&row.mapId===this.mapId?row.effect:null
    return {catalogId:this.soundSchemes.identity,music:current?.music??0,ambient:current?.ambient??0,hour:this.calendar?originalDateTimeHour(this.calendar.dateTimeAt(this.scripts.clockMs)):0}
  }

  declare options: ResolvedOptions
  declare mapId: string
  declare ownerToken: string
  declare observerToken: string
  declare mutationRevision: number
  declare revision: number
  declare lastCommandId: number
  declare lastCommand: LastCommand | null
  declare movement: Movement | null
  /** Command bookkeeping only; physical state and completion belong to World. */
  private sourcePcMoveCommand:Readonly<{id:number;target:Readonly<Position>;key:ReturnType<AuthorityOriginalSpellWorld['pcMoveStatus']>[number]['cell']['key']}>|null=null
  declare timer: NodeJS.Timeout | null
  declare stopped: boolean
  declare started: boolean
  declare _stopPromise: Promise<void> | null
  #cooperativeFrame=new CooperativeFrame()
  declare checkpointBusy: boolean
  declare checkpointState: CheckpointStatus
  declare paused: boolean
  declare pausedAt: number | null
  declare previousAGate: AuthorityCore | undefined
  declare previousLog: Logger | undefined
  declare previousErrorLog: Logger | undefined
  declare core: AuthorityCore
  declare assetLoader: AuthorityAssetLoader
  declare checkpointStore: CheckpointStore
  declare engine: HeadlessEngine
  declare world: HeadlessWorld
  declare map: AuthorityMap
  readonly maps = new Map<string, AuthorityMap>()
  readonly ais = new Map<string, AuthorityAi>()
  readonly aiDoorServices = new Map<string, AiDoorActions>()
  private readonly partyDrafts = new WeakMap<ScriptTransactionDraft, PartyAiDraft>()
  declare travelRules: TravelRules | null
  declare travel: AuthorityTravel | null
  declare scriptedUse: ScriptUseInteractions
  mapEpoch = 1
  declare doors: DoorInteractions
  originalPortals: OriginalPortalActions | null = null
  declare containers: ContainerInteractions
  declare ownership: InventoryOwnership
  gold: AuthorityGold | null = null
  ammunition: AuthorityAmmo | null = null
  bloodBirths:AuthorityBloodBirths|null=null
  projectileBirths:AuthorityProjectileBirths|null=null
  private ammunitionSource: OriginalAmmoSource | null = null
  #ammoNativeContext:AmmoNativeStartupContext|null=null
  #ammoNativeService:AuthorityOriginalAmmunitionNative|null=null
  #ammoNativeCache:AuthorityOriginalMtAiCache|null=null
  #ammoNativeJournal:AuthorityOriginalInventoryPresentation|null=null
  #ammoNativeEffects:AuthorityOriginalInventoryEffects|null=null
  itemBirths: AuthorityItemBirths | null = null
  containerBirths: AuthorityContainerBirths | null = null
  groundOrder: OwnedGroundOrder | null = null
  nativeItemTransfers: AuthorityWholeItemTransfer | null = null
  private namedItemTransfers: AuthorityNamedItemTransfers | null = null
  private dialogueItemGifts: AuthorityDialogueItemGifts | null = null
  stockGeneration: AuthorityOriginalStockGeneration | null = null
  stockRefresh: AuthorityOriginalStockRefresh | null = null
  private merchants: AuthorityOriginalMerchants | null = null
  private prepareNpcConversations: ((world: PreparedNpcBirthWorld, bindings?: PreparedAuthorityRestore['transaction']['candidate']['attachments']) => PreparedScriptParticipant | undefined) | null = null
  private itemTransactions: AuthorityItemTransactions | null = null
  npcBirths: AuthorityNpcBirths | null = null
  calendar: OriginalCalendar | null = null
  private generatorContext: ((clockGameMs: number) => OriginalGeneratorContext) | null = null
  startingInventory: OriginalStartingInventory | null = null
  private startingInventoryPending: PreparedOriginalStartingInventory | null = null
  private loadingWorld: Promise<void> | null = null
  private readonly startupAbort = new AbortController()
  declare items: AuthorityItemLifecycle
  declare ground: GroundInteractions
  declare progression: CharacterProgression
  declare conversations: ConversationInteractions
  originalConversations: OriginalConversations | null = null
  originalSocial: OriginalConversationState | null = null
  #followerAi:AuthorityOriginalFollowerAi|null=null
  readonly #followerStandingArt=new Map<string,Readonly<{metadata:OriginalNpcEquipmentContent;content:import('./OriginalNpcRotationArtContent').OriginalNpcRotationArtContent}>>()
  private originalActorMetadata: AuthorityOriginalActorMetadata | null = null
  private originalNearbyActors: AuthorityOriginalNearbyActors | null = null
  originalCampaign: OriginalCampaignState | null = null
  private originalNewspapers: AuthorityOriginalNewspapers | null = null
  #writtenStarts:AuthorityOriginalWrittenStarts|null=null
  #expertiseEffects:AuthorityOriginalExpertiseEffects|null=null
  #schematics:AuthorityOriginalSchematics|null=null
  private expertiseContent:OriginalExpertiseContent|null=null
  private writtenContent:OriginalWrittenContent|null=null
  private writtenAssets:OriginalWrittenAssets|null=null
  private originalCampaignContent: OriginalCampaignDefinition | null = null
  private merchantInventoryContent: OriginalMerchantInventoryContent | null = null
  private merchantInventoryHost: OriginalMerchantInventoryHost | null = null
  // The explicit module selects Source facts only. Public H remains disabled
  // until the separate active goal/ART queue owner is actually joined.
  #npcHealingSource:Readonly<Omit<OriginalNpcHealingBindings,'scripts'|'ownership'>&{module:OriginalNpcHealingModule;inventoryArt:OriginalNpcHealingInventoryArt;animation:OriginalNpcHealingAnimationContent}>|null=null
  #npcHealingGrid:OriginalNpcHealingGoldGrid|null=null
  #npcHealingBackend:AuthorityOriginalNpcHealSkill|null=null
  static readonly #healingSourceOffset=AuthorityServer.prototype.sourceScreenOffset
  static readonly #healingServiceRequest=AuthorityServer.prototype.stageNpcHealingSkill
  static readonly #healingLoadedObjects=AuthorityServer.prototype.originalLoadedObjectsAt
  #npcHealingQueue:AuthorityOriginalNpcHealingAnimation|null=null
  #npcHealingRender:AuthorityRenderState|null=null
  #npcHealingValidate:((draft?:ScriptTransactionDraft)=>void)|null=null
  #npcHealingEpochs:{mapEpoch:number;scriptEpoch:number}|null=null
  #npcHealingBodyRevision=0
  #npcHealingBodyWork:{draft:ScriptTransactionDraft;beforeRevision:number;afterRevision:number;beforeRender:number;afterRender:number;guardApplied:boolean;phase:'preparing'|'sealed'|'applied'|'undone'|'published'}|null=null
  private potionContent: OriginalPotionContent | null = null
  private potionInventory: OriginalPotionInventoryProfile | null = null
  private ownedInventoryGeometry: OwnedInventoryGeometry | null = null
  private magicTech: AuthorityMagicTech | null = null
  private eyeCandyContent: OriginalScriptEyeCandyContent | null = null
  private itemSpellContent: OriginalItemSpellContent | null = null
  private spellGoalContent: OriginalSpellGoalContent | null = null
  private originalSpellRuns: AuthorityOriginalSpellRuns | null = null
  private originalSpellCasting: AuthorityOriginalSpellCasting | null = null
  private originalSpellAdmission: AuthoritySpellAdmissionWorld | AuthorityOriginalSelfSpellAdmissionWorld | null = null
  private editorSpellSourceBaseline: AuthorityEditorSpellSourceBaseline | null = null
  private ownedItemSpellBackend: AuthorityOwnedItemSpellBackend | null = null
  #speechFacingOwners:AuthorityOriginalSpeechFacingOwners|null=null
  #sourceAttackFactory:AuthorityOriginalSourceAttackFactoryOwners|null=null
  #sourceAttackSpellContent:OriginalItemSpellContent|null=null
  #nativeCombatPolicy:NonNullable<AuthorityOptions['nativeCombat']>|null=null
  #nativeCombatAiPolicy:NonNullable<AuthorityOptions['nativeCombatAi']>|null=null
  #pcCorpse:AuthorityOriginalPcCorpse|null=null
  #pcCorpseConstructing:object|null=null
  #itemSlotRestoreUniverse: import('./InventoryOwnership').GoldOwnershipUniverse | null = null
  #pcCorpseRestoring:Readonly<{owner:AuthorityOriginalPcCorpse;raw:unknown;death:OriginalPcDeathCheckpoint|null;resources:PreparedAuthorityResources}>|null=null
  #npcCorpse:AuthorityOriginalNpcCorpse|null=null
  #npcDestruction:AuthorityOriginalNpcDestruction|null=null
  #npcDestructionRoles:AuthorityNpcDestructionServices|null=null
  #npcDestructionConstructing:object|null=null
  #npcDestructionRestoring:Readonly<{owner:AuthorityOriginalNpcDestruction;raw:unknown;clockMs:number;off:Readonly<Record<string,boolean>>}>|null=null
  #npcCorpseConstructing:object|null=null
  #npcCorpseRestoring:Readonly<{owner:AuthorityOriginalNpcCorpse;raw:unknown;death:OriginalNpcDeathCheckpoint|null;resources:PreparedAuthorityResources}>|null=null
  #gameTimePassage:number|null=null
  #nativeCombatRuntime:NativeCombatRuntime|null=null
  #bloodQueueRestore:Readonly<{image:OriginalNativeCombatCheckpoint;pcCorpse:OriginalPcCorpseCheckpoint|null;npcCorpse:OriginalNpcCorpseCheckpoint|null;body?:PreparedBloodBirthRestore;registration?:ReturnType<Manager['prepareStagedEntities']>}>|null=null
  #pcDeathResourceRestore:Readonly<{runtime:NativeCombatRuntime;raw:unknown;clockMs:number;character:unknown;death:OriginalPcDeathCheckpoint}>|null=null
  #pcUnconsciousResourceRestore:Readonly<{runtime:NativeCombatRuntime;raw:unknown;clockMs:number;character:unknown;image:OriginalNativeCombatCheckpoint}>|null=null
  #npcDeathResourceRestore:Readonly<{runtime:NativeCombatRuntime;raw:unknown;clockMs:number;character:unknown;npcDeath:OriginalNpcDeathCheckpoint;pcDeath:OriginalPcDeathCheckpoint|null}>|null=null
  #sourceAttackFactoryWorld:HeadlessWorld|null=null
  #attackPlanningFactory:AttackPlanningFactory|null=null
  #pcItemSkillFactory:Readonly<{world:AuthorityOriginalSpellWorld;player:AuthorityEntity;locks:AuthoritySourceObjectLocks;content:OriginalObjectLockContent;calendar:OriginalCalendar;queries:AuthorityStaticReferenceQueries|null}>|null=null
  readonly #attackPlanningServices=new WeakMap<AuthorityServerAttackPlanningServices,AttackPlanningServices>()
  readonly #attackPlanningOpen=new Set<AuthorityServerAttackPlanningServices>()
  readonly #pcPlanningServices=new WeakMap<AuthorityServerPcPlanningServices,PcPlanningServices>()
  readonly #pcPlanningOpen=new Set<AuthorityServerPcPlanningServices>()
  #floatingSpeechConfig:OriginalFloatingSpeechConfig|null=null
  #floatingSpeech:AuthorityOriginalFloatingSpeech|null=null
  #floatingSpeechFacing:AuthorityOriginalSpeechFacing|null=null
  #floatingSpeechContext:Readonly<{sessionId:string;scriptEpoch:number;mapEpoch:number;map:AuthorityMap}>|null=null
  #npcPlanningAiMap=this.ais
  #npcPlanningAiRows:(readonly[string,AuthorityAi])[]=[]
  #npcPlanningFactory:NpcPlanningFactoryBinding|null=null
  #npcPlanningServices = new WeakMap<AuthorityServerNpcPlanningServices,NpcPlanningServices>()
  #npcPlanningOpen = new Set<AuthorityServerNpcPlanningServices>()
  #npcPlanningSourceOffset:((actor:AuthorityEntity)=>readonly[number,number]|null)|null=null
  #actorAnimationSourceAid:((actor:AuthorityEntity)=>number|null)|null=null
  #npcRouteSourcePolicy:Readonly<{identity:string;contentIdentity:string;catalog:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog'];suppliers:readonly unknown[]}>|null=null
  private sourceSpellWorld: AuthorityOriginalSpellWorld | null = null
  private npcRunPlanner: AuthorityOriginalNpcPlannerInputs | null = null
  private npcRunRoute: AuthorityOriginalNpcRouteWorld | null = null
  private npcRunOptions: AuthorityOriginalNpcRunQueueOptions | null = null
  /** World owns Queue; these are the actual Server's readonly lifetime aliases. */
  private npcRunQueue: AuthorityOriginalNpcRunQueue | null = null
  private npcAnimationPump: AuthorityOriginalNpcAnimationPump | null = null
  #npcScriptMovement:AuthorityOriginalNpcScriptMovement|null=null
  #npcScriptMovementOwners:AuthorityOriginalNpcScriptMovementOwners|null=null
  private npcMotionInputs: AuthorityOriginalNpcMotionInputs | null = null
  private npcMotionSourceBaseline: OriginalNpcMotionInputSourceBaseline | null = null
  private npcMotionActor: AuthorityEntity | null = null
  private npcMotionContent: OriginalNpcMotionContent | null = null
  private npcMotionReader: OriginalNpcMotionContentReader | null = null
  /** ART/content lifetimes for enrolled actors; the World owns their goal and word state. */
  #npcMovementDeclared:readonly string[]=Object.freeze([])
  #npcMovementAssets:readonly NpcMovementAsset[]=Object.freeze([])
  #npcMovementFactories:readonly NpcMovementFactory[]=Object.freeze([])
  #npcMovementRuntime:readonly NpcMovementRuntime[]=Object.freeze([])
  #npcMovementScriptRoot:AuthorityOriginalNpcScriptMovementRoot|null=null
  #npcEquipmentMetadata=new Map<AuthorityEntity,OriginalNpcEquipmentContent>()
  #sourceAttackInitialMetadata=new Map<AuthorityEntity,OriginalNpcEquipmentContent>()
  #sourceAttackTargetInitialMetadata=new Map<AuthorityEntity,OriginalNpcEquipmentContent>()
  #sourceAttackTargetIdentity:string|null=null
  #weaponEyeCandyContent:OriginalWeaponEyeCandyContent|null=null
  #damageEyeCandyContent:OriginalAnimEyeCandyContent|null=null
  #portalArtContent:OriginalPortalArtContent|null=null
  #sourceAttackMotionContents=new Map<AuthorityEntity,OriginalSourceAttackMotionContent>()
  #npcEquipment:AuthorityOriginalNpcEquipment|null=null
  /** Actual Source constructor products, not a caller-installed transfer host. */
  #npcPickupTransfer:Readonly<{owner:AuthorityWholeItemTransfer;options:AuthorityWholeItemTransferOptions;callbacks:readonly (readonly [string,unknown])[]}>|null=null
  #npcPickupExecuting:NpcPickupEffectExecution|null=null
  #npcPickupEffects=new WeakMap<ScriptTransactionDraft,NpcPickupEffectRecord>()
  #npcAgenda:AuthorityOriginalNpcAgenda|null=null
  #npcAgendaCombat:AuthorityCombat|null=null
  #npcAgendaBootstrap:object|null=null
  #npcAgendaBootstrapUsed=false
  #npcAgendaRestoreSnapshot:unknown=undefined
  #npcAgendaRestoreClock:number|null=null
  #npcAgendaRestoreToken:object|null=null
  #npcAgendaRestoreTransaction:PreparedAuthorityOriginalNpcAgendaRestore|null=null
  #fatigueQueueRestorePending=false
  #npcEquipmentRestoreSnapshot:unknown=undefined
  #npcEquipmentRestoreTransaction:Transaction|null=null
  #npcEquipmentRestoreMovement:ReturnType<typeof readOriginalNpcMovementSnapshot>|null=null
  #npcEquipmentRestoreToken:AuthorityOriginalNpcEquipmentOwnershipRestore|null=null
  private actorAnimationInputs: AuthorityOriginalNpcMotionInputs | null = null
  private actorAnimationAssets: {readonly actor: AuthorityEntity; readonly content: import('./OriginalActorArtContent').OriginalActorRotationContent; readonly reader?: OriginalNpcMotionContentReader|import('./OriginalNpcRotationArtContent').OriginalNpcRotationArtReader;readonly kind?:'native-impact'|'follower'}[] = []
  private originalMapLighting: OriginalMapLightingContent | null = null
  private scriptEyeCandy: AuthorityScriptEyeCandy | null = null
  private spellEyeCandyContent: OriginalSpellEyeCandyContent | null = null
  private spellEyeCandy: AuthoritySpellEyeCandy | null = null
  private eyeCandyPool: AuthorityEyeCandyPool | null = null
  private itemDecay: AuthorityOriginalItemDecay | null = null
  private originalLockContent: OriginalObjectLockContent | null = null
  private sourceObjectLocks: AuthoritySourceObjectLocks | null = null
  private nativeContainerInventory: AuthorityNativeContainerInventory | null = null
  private draftGroundQueries: AuthorityDraftGroundQueries | null = null
  private goldGroundTransfers: AuthorityGoldGroundTransfers | null = null
  private junkPiles: AuthorityJunkPileMaintenance | null = null
  private nativeItemDrops: AuthorityWholeItemDrop | null = null
  private inventoryRecipeContent: OriginalInventoryRecipeContent | null = null
  private ammoBirthContent:OriginalAmmoBirthContent|null=null
  private bloodBirthContent:OriginalBloodBirthContent|null=null
  #bloodAnimationServices:AuthorityOriginalBloodAnimationServices|null=null
  private projectileBirthContent:OriginalProjectileBirthContent|null=null
  private projectileArtContent:OriginalProjectileArtContent|null=null
  private containerBirthContent: OriginalContainerBirthContent | null = null
  private merchantBuyContent: OriginalMerchantBuyContent | null = null
  private itemBirthTerrains: OriginalItemBirthTerrains | null = null
  private groundSources: OriginalGroundSources | null = null
  private objectDescriptions: OriginalObjectDescriptionContent | null = null
  private selectedDetailText: OriginalSelectedDetailContent | null = null
  private selectedIcons: OriginalSelectedIconContent | null = null
  private groundReferences: OriginalGroundReferences | null = null
  private runtimeReferences: OriginalRuntimeReferences | null = null
  private referenceInitial: ReturnType<typeof captureAuthorityReferenceInitialWorld> | null = null
  private referenceSourceRows: OriginalRuntimeInitialRows | null = null
  private sourceHistory: OriginalSourceHistory | null = null
  private editorSpatialAcquisition: InitialSpatialAcquisition | null = null
  private editorSpatialOrder: AuthorityEditorSpatialOrder | null = null
  private liveReferences: AuthorityRuntimeReferences | null = null
  private initialSpatialOrder: AuthorityInitialSpatialOrder | null = null
  private sourceGroundOrder: AuthoritySourceGroundOrder | null = null
  private staticReferenceQueries: AuthorityStaticReferenceQueries | null = null
  private spatialJournal: AuthoritySpatialJournal | null = null
  private worldFault: Error | null = null
  /** Bounded local diagnostics; never included in a network snapshot/reply. */
  private checkpointFailure: readonly string[] = []
  private readonly referenceMoves = new WeakSet<ScriptTransactionDraft>()
  private readonly spatialMoves = new WeakMap<ScriptTransactionDraft, readonly AuthoritySpatialMove[]>()
  private tileScripts: AuthorityTileScripts | null = null
  private sectorScripts: AuthoritySectorScripts | null = null
  private followerNewSector: AuthorityFollowerNewSector | null = null
  private positionTerrain: AuthorityPositionTerrain | null = null
  private objectLights: AuthorityObjectLights | null = null
  private ownedSpellLights: AuthorityObjectLights | null = null
  private objectLightSeeds: AuthorityObjectLightSeeds | null = null
  private readonly objectLightFlags = new WeakMap<ScriptTransactionDraft, readonly {targetId: string; off: boolean; afterItems: number; afterBodies?:number}[]>()
  private townmaps: AuthorityTownmaps | null = null
  private critterTerrainState: AuthorityCritterTerrainState | null = null
  private nativeItemDefinitions: NativeItemTemplateDefinition[] = []
  private nativeItemTemplateHashes = new Map<number, string>()
  private nativeFixedTemplateHashes = new Map<string, string>()
  private nativeGoldTemplateHash: string | null = null
  private nativeItemAudiences = new WeakMap<object, AuthorityNativeItemPublication>()
  private nativeItemDiagnosticAudience: AuthorityNativeItemPublication | null = null
  private nativeContainerDefinitions: NativeContainerTemplateDefinition[] = []
  private nativeContainerTemplateHash: string | null = null
  private nativeContainerAudiences = new WeakMap<object, AuthorityNativeContainerPublication>()
  private nativeContainerDiagnosticAudience: AuthorityNativeContainerPublication | null = null
  private nativeBloodDefinitions: NativeBloodTemplateDefinition[] = []
  private nativeBloodTemplateHash: string | null = null
  private nativeBloodAudiences = new WeakMap<object, AuthorityNativeBloodPublication>()
  private nativeBloodDiagnosticAudience: AuthorityNativeBloodPublication | null = null
  private inventoryRecipePrototypes: OriginalBirthPrototypeInitialization | null = null
  get originalMerchantInventoryContent(): OriginalMerchantInventoryContent | null { return this.merchantInventoryContent }
  get originalInventoryRecipeContent(): OriginalInventoryRecipeContent | null { return this.inventoryRecipeContent }
  get originalMerchantBuyContent(): OriginalMerchantBuyContent | null { return this.merchantBuyContent }
  declare player: ActorEntity
  declare companions: AuthorityCompanions
  declare ai: AuthorityAi
  declare aiDoors: AiDoorActions
  private aiActionsChanged = false
  private publishedItemLifecycleRevision = 0
  private publishedControlledGold: number | null = null
  private publishedItemSpellInventoryContext: string | null = null
  private publishedItemSpellActionContext: string | null = null
  declare scripts: AuthorityScripts
  declare scriptEpoch: number
  declare scriptSequence: number
  declare scriptTickAt: number
  declare scriptEffects: ScriptPresentation[]
  declare contentIdentity: string
  declare itemDisplay: Awaited<ReturnType<typeof loadItemDisplayCatalog>> | null
  declare equipment: AuthorityEquipment
  declare combat: AuthorityCombat
  declare resources: AuthorityResources
  #sourcePcScriptDamage: AuthoritySourcePcScriptDamage | null = null
  readonly #sourceNpcScriptDamage=new Map<string,AuthoritySourceNpcScriptDamage>()
  #nativeRunningFatigue:AuthorityNativeRunningFatigue|null=null
  #nativeRunningFatigueOwners:AuthorityNativeRunningFatigueOwners|null=null
  #nativeNpcDamage:AuthorityNativeNpcDamage|null=null
  #nativeNpcDamageOwners:AuthorityNativeNpcDamageOwners|null=null
  #nativeTargetGoldGrid:OriginalNativeNpcGoldGrid|null=null
  #nativeTargetGoldBootstrap=false
  #corpseInteractions:CorpseInteractions|null=null
  #corpseInteractionConstructing:object|null=null
  private vitalsChanged = false
  #itemSpellRetirementPending = false
  declare httpServer: http.Server
  declare io: Server
  constructor(options: Partial<AuthorityOptions> = {}) {
    if (typeof options.dataPath !== 'string' || !options.dataPath) {
      throw new Error('A converted dataPath is required')
    }
    const motionOption = Object.getOwnPropertyDescriptor(options, 'pcMotion'), motionValue = motionOption?.value
    if (motionOption && !Object.hasOwn(motionOption,'value')) throw new Error('Unsupported controlled source PC motion profile')
    if (motionValue !== undefined) {
      if (!record(motionValue) || types.isProxy(motionValue) || ![Object.prototype,null].includes(Object.getPrototypeOf(motionValue)))
        throw new Error('Unsupported controlled source PC motion profile')
      const motionProfile = Object.getOwnPropertyDescriptor(motionValue,'profile')
      if (Reflect.ownKeys(motionValue).length !== 1 || !motionProfile || !Object.hasOwn(motionProfile,'value') ||
          motionProfile.value !== 'selected-source-pc16086-private-walk-v1') throw new Error('Unsupported controlled source PC motion profile')
    }
    const npcOption = Object.getOwnPropertyDescriptor(options, 'npcMotion'), npcValue = npcOption?.value
    let npcProfile:NonNullable<AuthorityOptions['npcMotion']>['profile']|undefined
    if (npcOption && !Object.hasOwn(npcOption,'value')) throw new Error('Unsupported selected source NPC motion profile')
    if (npcValue !== undefined) {
      if (!record(npcValue) || types.isProxy(npcValue) || ![Object.prototype,null].includes(Object.getPrototypeOf(npcValue)))
        throw new Error('Unsupported selected source NPC motion profile')
      const profile = Object.getOwnPropertyDescriptor(npcValue,'profile')
      if (Reflect.ownKeys(npcValue).length !== 1 || !profile || !Object.hasOwn(profile,'value') ||
          profile.value !== 'selected-source-npc17106-private-walk-run-v1'&&profile.value!=='source-critter-motion-v1' || motionValue === undefined)
        throw new Error('Selected source NPC motion requires the reviewed source PC motion profile')
      npcProfile=profile.value as NonNullable<AuthorityOptions['npcMotion']>['profile']
    }
    const runOption=Object.getOwnPropertyDescriptor(options,'npcRun'),runValue=runOption?.value
    let runProfile:NonNullable<AuthorityOptions['npcRun']>['profile']|undefined
    if(runOption&&!Object.hasOwn(runOption,'value'))throw new Error('Unsupported selected Source NPC run clock profile')
    if(runValue!==undefined){
      if(!record(runValue)||types.isProxy(runValue)||![Object.prototype,null].includes(Object.getPrototypeOf(runValue)))throw new Error('Unsupported selected Source NPC run clock profile')
      const profile=Object.getOwnPropertyDescriptor(runValue,'profile')
      if(Reflect.ownKeys(runValue).length!==1||!profile||!Object.hasOwn(profile,'value')||
        profile.value!=='selected-source-lukan-native-run-clock2-v1'&&profile.value!=='selected-source-lukan-scripted-run-v1'&&profile.value!=='source-critter-scripted-movement-v1'||npcValue===undefined||motionValue===undefined)
        throw new Error('Selected Source NPC run clock requires the reviewed PC and NPC motion profiles')
      runProfile=profile.value as NonNullable<AuthorityOptions['npcRun']>['profile']
    }
    if((npcProfile==='source-critter-motion-v1')!==(runProfile==='source-critter-scripted-movement-v1'))throw new Error('Generic NPC movement requires its paired complete motion and scripted Queue profiles')
    const agendaOption=Object.getOwnPropertyDescriptor(options,'npcAgenda')
    if(agendaOption&&!Object.hasOwn(agendaOption,'value'))throw new Error('Unsupported Source NPC agenda profile')
    const agendaValue=agendaOption?.value
    if(agendaValue!==undefined){
      if(!record(agendaValue)||types.isProxy(agendaValue)||![Object.prototype,null].includes(Object.getPrototypeOf(agendaValue)))throw new Error('Unsupported Source NPC agenda profile')
      const profile=Object.getOwnPropertyDescriptor(agendaValue,'profile')
      if(Reflect.ownKeys(agendaValue).length!==1||!profile||!Object.hasOwn(profile,'value')||profile.value!=='source-critter-recurring-agenda-v1'||runProfile!=='source-critter-scripted-movement-v1')throw new Error('Source NPC agenda requires the complete Source movement roster')
    }
    const nativeOption=Object.getOwnPropertyDescriptor(options,'nativeCombat')
    if(nativeOption&&!Object.hasOwn(nativeOption,'value'))throw new Error('Native combat requires explicit declaration DATA')
    const nativeValue=nativeOption?.value
    if(nativeValue!==undefined){
      if(!nativeValue||typeof nativeValue!=='object'||types.isProxy(nativeValue)||![Object.prototype,null].includes(Object.getPrototypeOf(nativeValue))||Reflect.ownKeys(nativeValue).length!==2)throw new Error('Native combat requires explicit declaration DATA')
      const profile=Object.getOwnPropertyDescriptor(nativeValue,'profile'),actor=Object.getOwnPropertyDescriptor(nativeValue,'actorId')
      if(!profile||!actor||!Object.hasOwn(profile,'value')||!Object.hasOwn(actor,'value')||profile.value!=='declared-source-native-combat-v1'||typeof actor.value!=='string'||actor.value.length>1024||!actor.value.startsWith('Arcanum1-024-fixed/Sector/')||!(/\/Npc\/[^/]+\.json$/).test(actor.value)||actor.value.includes('\\')||/[\x00-\x1f\x7f]/.test(actor.value)||actor.value.split('/').some((p:string)=>p==='.'||p==='..'||p==='')||motionValue===undefined||npcValue!==undefined||runValue!==undefined||agendaValue!==undefined)throw new Error('Native combat requires the explicit Source PC profile and one declared Source actor')
      this.#nativeCombatPolicy=Object.freeze({profile:'declared-source-native-combat-v1',actorId:actor.value})
    }
    const nativeAiOption=Object.getOwnPropertyDescriptor(options,'nativeCombatAi')
    if(nativeAiOption&&!Object.hasOwn(nativeAiOption,'value'))throw new Error('Native AI requires explicit module policy DATA')
    const nativeAiValue=nativeAiOption?.value
    if(nativeAiValue!==undefined){
      if(!nativeAiValue||typeof nativeAiValue!=='object'||types.isProxy(nativeAiValue)||![Object.prototype,null].includes(Object.getPrototypeOf(nativeAiValue))||Reflect.ownKeys(nativeAiValue).length!==3)throw new Error('Native AI requires explicit module policy DATA')
      const profile=Object.getOwnPropertyDescriptor(nativeAiValue,'profile'),sight=Object.getOwnPropertyDescriptor(nativeAiValue,'sightRangeTiles'),think=Object.getOwnPropertyDescriptor(nativeAiValue,'thinkGameMs')
      if(!this.#nativeCombatPolicy||!profile||!sight||!think||![profile,sight,think].every(row=>Object.hasOwn(row,'value'))||profile.value!=='module-hostile-player-v1'||!Number.isSafeInteger(sight.value)||sight.value<1||sight.value>30||!Number.isSafeInteger(think.value)||think.value<100||think.value>5000)throw new Error('Native AI requires a declared Native owner, sight1..30 and think100..5000 game milliseconds')
      this.#nativeCombatAiPolicy=Object.freeze({profile:'module-hostile-player-v1',sightRangeTiles:sight.value,thinkGameMs:think.value})
    }
    this.options = { port: 0, tickMs: 50, allowPause: true, ...options, dataPath: options.dataPath,
      ...(this.#nativeCombatPolicy?{nativeCombat:this.#nativeCombatPolicy}:{}),
      ...(this.#nativeCombatAiPolicy?{nativeCombatAi:this.#nativeCombatAiPolicy}:{}),
      ...(motionValue !== undefined ? {pcMotion: Object.freeze({profile: 'selected-source-pc16086-private-walk-v1' as const})} : {}),
      ...(npcProfile !== undefined ? {npcMotion: Object.freeze({profile:npcProfile})} : {}),
      ...(runProfile !== undefined ? {npcRun:Object.freeze({profile:runProfile})} : {}),
      ...(agendaValue!==undefined?{npcAgenda:Object.freeze({profile:'source-critter-recurring-agenda-v1' as const})}:{}) }
    this.mapId = validateMapId(options.mapId || DEFAULT_MAP)
    if (!Number.isInteger(this.options.port) || this.options.port < 0 || this.options.port > 65535) {
      throw new Error('port must be an integer between 0 and 65535')
    }
    if (!Number.isInteger(this.options.tickMs) || this.options.tickMs < 10 || this.options.tickMs > 1000) {
      throw new Error('tickMs must be an integer between 10 and 1000')
    }
    if (typeof this.options.allowPause !== 'boolean') throw new Error('allowPause must be a boolean')
    this.ownerToken = options.ownerToken || randomBytes(32).toString('hex')
    this.observerToken = options.observerToken || randomBytes(32).toString('hex')
    if (![this.ownerToken, this.observerToken].every(value => typeof value === 'string' && value.length >= 32) ||
        this.ownerToken === this.observerToken) {
      throw new Error('Distinct owner and observer tokens of at least 32 characters are required')
    }
    this.scriptEpoch = 1
    this.scriptSequence = 0
    this.scriptTickAt = performance.now()
    this.scriptEffects = []
    this.mutationRevision = 0
    this.revision = 0
    this.lastCommandId = 0
    this.lastCommand = null
    this.movement = null
    this.timer = null
    this.stopped = false
    this.started = false
    this._stopPromise = null
    this.checkpointBusy = false
    this.checkpointState = { supported: true, busy: false }
    // Pause is a transient host policy and never part of a checkpoint. The
    // monotonic timestamp excludes suspended time from an accepted movement.
    this.paused = false
    this.pausedAt = null
  }

  loadWorld(): Promise<void> {
    if (this.loadingWorld || this.stopped) return Promise.reject(new Error('Authority world cannot be loaded twice or after stopping'))
    this.loadingWorld = this.loadWorldContent()
    return this.loadingWorld
  }
  private assertWorldLoading(): void { if (this.stopped) throw new Error('Authority world startup was cancelled') }
  private async loadWorldContent() {
    const dataPath = await fs.realpath(this.options.dataPath)
    this.assertWorldLoading()
    if (!(await fs.stat(dataPath)).isDirectory()) throw new Error('dataPath must be a directory')
    const soundDirectory=this.options.soundDirectory??path.join(dataPath,'Sound')
    try{await fs.access(path.join(soundDirectory,'catalog.json'));this.soundSchemes=new AuthoritySoundSchemes(soundDirectory)}catch(error){if(this.options.soundDirectory||(error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    // Existing converted-data classes resolve through AGate. Keep the adapter
    // deliberately small: it neither creates a client nor opens a graphics API.
    this.previousAGate = globals.AGate
    this.previousLog = globals.lll
    this.previousErrorLog = globals.lle
    this.core = {
      config: { dataPath },
      Utils,
      getDataPath: value => value || '',
      getAppPath: value => path.isAbsolute(value || '') ? value! : path.join(dataPath, value || ''),
    }
    globals.AGate = this.core
    globals.lll = () => {}
    globals.lle = (...args) => console.error(...args)
    this.assetLoader = new HeadlessAssetLoader()
    const capture = captureContentIdentity(this.assetLoader, { dataPath })
    this.checkpointStore = new CheckpointStore(this.options.checkpointPath || path.join(dataPath, 'saves', 'local-checkpoint.json'))
    // Graphics archives can contain millions of entries. The headless host
    // needs prototypes and its own map only; loose recovered geometry still
    // takes precedence through AssetLoader.loadFile.
    this.assetLoader.archiveEntries = new Map()
    for (const name of ['Prototypes.zip']) {
      const filename = path.join(dataPath, 'archives', name)
      try { await fs.access(filename) } catch { continue }
      await openGeometryArchive(this.assetLoader, filename)
    }
    this.#floatingSpeechConfig=readOriginalFloatingSpeechConfig(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalFloatingSpeech.json',65536))
    if(this.#floatingSpeechConfig){
      const font=this.#floatingSpeechConfig.font,bytes=await readSelectedSupplier(dataPath,font.path,font.byteLength)
      if(bytes.length!==font.byteLength||createHash('sha256').update(bytes).digest('hex')!==font.sha256)throw new Error('Original floating speech font bytes differ from the declared reviewed font')
    }
    this.travelRules = parseTravelRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Travel.json', 1024 * 1024))
    if (this.travelRules && this.mapId !== this.travelRules.entryMapId) throw new Error('Travel world must start at its declared entry map')
    const groundSourcesDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalGroundSources.json', 16 * 1024 * 1024)
    const npcHealingModule=readOriginalNpcHealingModule(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalNpcHealing.json',16384))
    const descriptionsDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalObjectDescriptions.json', 1024 * 1024)
    if (descriptionsDocument !== null) this.objectDescriptions = await loadOriginalObjectDescriptionContent(descriptionsDocument, {
      readBytes: async filename => {
        // This opt-in imports explicit loose MES suppliers. Bound before read,
        // reject links outside the module, then hash the exact bytes in the
        // catalog loader. No VFS winner or archive precedence is inferred.
        const resolved = await fs.realpath(path.join(dataPath, filename)), relative = path.relative(dataPath, resolved)
        if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error('Description source escaped the module')
        const handle = await fs.open(resolved, 'r')
        try {
          const before = await handle.stat()
          if (!before.isFile() || before.size > ORIGINAL_OBJECT_DESCRIPTION_LIMITS.fileBytes) throw new Error('Description source exceeds its file bound')
          const bytes = Buffer.alloc(before.size)
          let offset = 0
          while (offset < bytes.length) {
            const read = await handle.read(bytes, offset, bytes.length - offset, offset)
            if (read.bytesRead === 0) throw new Error('Description source changed while reading')
            offset += read.bytesRead
          }
          const after = await handle.stat()
          if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs) throw new Error('Description source changed while reading')
          return bytes
        } finally {await handle.close()}
      },
    })
    const selectedText = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalSelectedDetails.json', 65536)
    const selectedIcons = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalSelectedIcons.json', 1024 * 1024)
    if ((selectedText === null) !== (selectedIcons === null) || selectedText !== null && !this.objectDescriptions)
      throw new Error('Selected details require both text and icon catalogs plus object descriptions')
    if (selectedText !== null && selectedIcons !== null) {
      const reader = {readBytes: (filename: string) => readSelectedSupplier(dataPath, filename)}
      this.selectedDetailText = await loadOriginalSelectedDetailContent(selectedText, reader)
      this.selectedIcons = await loadOriginalSelectedIconContent(selectedIcons, reader)
    }
    const groundSourceMaps = new Set(originalGroundSourceMapIds(groundSourcesDocument))
    const mapIds = this.travelRules?.maps.map(row => row.id) || [this.mapId]
    for (const id of mapIds) {
      const filename = path.join(dataPath, 'archives', `${id}.zip`)
      try { await fs.access(filename) } catch { continue }
      await openGeometryArchive(this.assetLoader, filename)
    }
    const events = new EventEmitter()
    this.engine = { options: { headless: true, standaloneMode: true },
      assetLoader: this.assetLoader, events }
    this.world = new HeadlessGameWorld(this.engine, { id: 'local-authority' })
    await this.world.init({})
    this.assertWorldLoading()
    // Finalize byte-backed canonical birth templates before loading any map
    // instances or capturing allocation/source identities. Later merchant and
    // terrain checks still independently gate their runtime services.
    this.inventoryRecipeContent = await loadOriginalInventoryRecipes(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalInventoryRecipes.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
    })
    this.ammoBirthContent=await loadOriginalAmmoBirthContent(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalAmmoBirths.json',1024*1024),{
      readBytes:filename=>this.assetLoader.loadFile(filename),readJson:filename=>this.assetLoader.loadJsonFile(filename),
    })
    this.bloodBirthContent=await loadOriginalBloodBirthContent(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalBloodBirths.json',1024*1024),{
      readBytes:filename=>this.assetLoader.loadFile(filename),readJson:filename=>this.assetLoader.loadJsonFile(filename),
    })
    this.projectileBirthContent=await loadOriginalProjectileBirthContent(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalProjectileBirths.json',1024*1024),{
      readBytes:filename=>this.assetLoader.loadFile(filename),readJson:filename=>this.assetLoader.loadJsonFile(filename),
    })
    this.projectileArtContent=await loadOriginalProjectileArtContent(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalProjectileArt.json',1024*1024),{
      readBytes:filename=>this.assetLoader.loadFile(filename),
    })
    if(this.projectileArtContent&&!this.projectileBirthContent)throw Error('Projectile ART content requires its byte-backed birth catalog')
    this.containerBirthContent = await loadOriginalContainerBirthContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalContainerBirths.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
    })
    this.assertWorldLoading()
    if (this.inventoryRecipeContent || this.containerBirthContent || this.ammoBirthContent || this.projectileBirthContent || this.bloodBirthContent) {
      this.inventoryRecipePrototypes = initializeOriginalBirthPrototypes(this.world.entityManager as unknown as Manager, {
        ...(this.inventoryRecipeContent ? { recipes: this.inventoryRecipeContent } : {}),
        ...(this.containerBirthContent ? { containers: this.containerBirthContent } : {}),
        ...(this.ammoBirthContent ? {ammo:this.ammoBirthContent} : {}),
        ...(this.projectileBirthContent?{projectiles:this.projectileBirthContent}:{}),
        ...(this.bloodBirthContent?{blood:this.bloodBirthContent}:{}),
      })
    }
    // This opt-in records the actual modern editor-map placement interval.
    // It grants neither native source chronology nor TEMP_ID/cache provenance.
    if (((this.containerBirthContent && this.options.pcMotion) || npcHealingModule) && record(groundSourcesDocument) && groundSourcesDocument.version === 1)
      this.editorSpatialAcquisition = beginEditorAcquisition.call(this.world.entityManager as unknown as Manager)
    let sectorCount = 0
    for (const id of mapIds) {
      const map = await this.world.loadMap(id)
      this.maps.set(id, map)
      if (this.travelRules || groundSourceMaps.has(id)) {
        const coordinates = map.getLoadableSectorCoordinates()
        sectorCount += coordinates.length
        if (sectorCount > MAX_LOADED_SECTORS) throw new Error(this.travelRules ? 'Travel world exceeds the loaded sector limit' : 'Original source world exceeds the loaded sector limit')
        for (const [x, y] of coordinates) await map.loadSector(x, y)
      }
    }
    this.map = this.maps.get(this.mapId)!
    if (this.travelRules) bindAuthorityWorld(this.maps, this.map)
    this.doors = new DoorInteractions(this.map, {
      ...(this.options.nativeCombat?{sourceWindows:true as const}:{}),
      canUseKey: (actor, keyId) => this.ownership?.hasKey(actor, keyId) === true,
      canEverUseKey: keyId => this.ownership?.canEverUseKey(keyId) === true,
    })
    this.containers = new ContainerInteractions(this.map, {
      canUseKey: (actor, keyId) => this.ownership?.hasKey(actor, keyId) === true,
    })
    const spawn = this.map.getStartLocation()
    // Never let an actor's converted file move the authoritative spawn or let
    // a client select it. Fail closed if this checkpoint does not fit the map.
    if (this.map.isTileBlocked(spawn)) throw new Error(`Authoritative spawn is blocked or absent on ${this.mapId}`)
    this.player = await this.world.addPlayer(spawn, this.map)
    this.assertWorldLoading()
    if (this.player.id !== ACTOR_ID || !this.player.base) throw new Error('Authoritative actor failed to load')
    this.world.entityManager.enableAuthorityRegistry()
    const sourceWorld = authorityEntities(this.map).map(entity => ({ sourcePath: entity.sourcePath, mapId: entity.map.id!, type: entity.base.type,
      prototype: entity.base.prototype, role: entity === this.player ? 'controlled-prototype' as const : 'source' as const }))
    this.groundSources = await loadOriginalGroundSources(groundSourcesDocument, {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
      listFiles: async (directory, extension) => {
        const found = await this.assetLoader.findFiles(directory, extension)
        const files = found instanceof Map ? [...found.values()].filter(value => !(value instanceof Map)).map(value => (value as import('../../shared/assets/AssetLoader').ArchiveEntry).name) : found
        return files.map(filename => (path.isAbsolute(filename) ? path.relative(dataPath, filename) : filename).replaceAll('\\', '/'))
      },
      world: () => authorityEntities(this.map).map(entity => ({ entity, role: entity === this.player ? 'controlled-prototype' as const : 'source' as const })),
      region: id => { const map = this.maps.get(id); return map ? map.loadedSectorRegion ?? { x: 0, y: 0, width: map.width, height: map.height } : null },
    })
    this.assertWorldLoading()
    this.groundReferences = this.groundSources ? captureOriginalGroundReferences(this.groundSources, this.world.entityManager as unknown as Manager, authorityEntities(this.map)) : null
    this.runtimeReferences = this.groundSources && this.groundReferences ? captureOriginalRuntimeReferences(this.groundSources, this.groundReferences, this.world.entityManager as unknown as Manager, authorityEntities(this.map)) : null
    this.referenceSourceRows = this.runtimeReferences ? captureOriginalRuntimeInitialRows(this.runtimeReferences) : null
    this.sourceHistory = this.groundSources && this.referenceSourceRows && supportsOriginalSourceHistory(this.groundSources) ?
      captureOriginalSourceHistory(this.groundSources, this.referenceSourceRows, this.world.entityManager as unknown as Manager) : null
    this.referenceInitial = captureAuthorityReferenceInitialWorld({manager: this.world.entityManager as unknown as Manager,
      maps: this.maps, player: this.player as unknown as Entity,
      ...(this.options.pcMotion ? {fixedInitialStructure: true,
        fixedStructureExcludedPrototypes: [...new Set([
          ...(this.inventoryRecipeContent?.templates.map(template => template.prototypeId) ?? []),
          ...(this.containerBirthContent ? [this.containerBirthContent.template.prototypeId] : []),
          ...(this.ammoBirthContent?.templates.map(template=>template.prototypeId)??[]),
          ...(this.projectileBirthContent?[this.projectileBirthContent.template.prototypeId]:[]),
          ...(this.bloodBirthContent?[this.bloodBirthContent.template.prototypeId]:[]),
        ])]} : {}),
      modernInitial: [...(this.world.entityManager as unknown as Manager).entities.values()].filter(entity => entity !== this.player as unknown),
      contentIdentity: capture.snapshotIdentity(this.mapId), ...(this.referenceSourceRows ? {sourceRows: this.referenceSourceRows} : {})})
    if (this.options.pcMotion) {
      // Source receipts pin descriptor flags. Re-capture after protection,
      // preserving the original pre-spawn door initialization and open state.
      this.doors.clear()
      this.doors = new DoorInteractions(this.map, {
        ...(this.options.nativeCombat?{sourceWindows:true as const}:{}),
        canUseKey: (actor, keyId) => this.ownership?.hasKey(actor, keyId) === true,
        canEverUseKey: keyId => this.ownership?.canEverUseKey(keyId) === true,
      })
    }
    // Fixed allocation protection seals id/component descriptors. Capture
    // lock field leases after that defining transition and before startup.
    this.originalLockContent = this.groundSources ? captureOriginalObjectLockContent({sources: this.groundSources, manager: this.world.entityManager as unknown as Manager}) : null
    if (this.sourceHistory) this.initialSpatialOrder = captureAuthorityInitialSpatialOrder({
      manager: this.world.entityManager as unknown as Manager, maps: this.maps, player: this.player as unknown as Entity,
      initial: this.referenceInitial, history: this.sourceHistory, initialRows: this.referenceSourceRows!})
    else if (this.editorSpatialAcquisition) {
      if (!this.groundSources || !this.referenceSourceRows) throw new Error('Editor placement requires the genuine complete source census')
      this.editorSpatialOrder = captureAuthorityEditorSpatialOrder({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, player: this.player as unknown as Entity, sources: this.groundSources,
        initialRows: this.referenceSourceRows, acquisition: this.editorSpatialAcquisition})
      this.initialSpatialOrder = captureAuthorityInitialSpatialOrder({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, player: this.player as unknown as Entity, initial: this.referenceInitial,
        editor: this.editorSpatialOrder, initialRows: this.referenceSourceRows})
    }
    const groundOwnership = captureOriginalGroundOwnership(this.groundSources, this.world.entityManager as unknown as Manager, authorityEntities(this.map), this.groundReferences ?? undefined, this.runtimeReferences ?? undefined)
    // The exact original registry describes source instances before startup
    // births. Validate both independent opt-ins against that same source world.
    const originalContent = await loadOriginalConversationContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalConversations.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    })
    // Recruitable speakers are known while the original loader allocations
    // are still intact. Capture optional standing ART here; this does not
    // enroll them as Native combat targets or Actor-animation writers.
    const followerDefinitions = originalContent ? originalContent.definitions.filter(row =>
      originalContent.programs.get(row.scriptId)!.records.some(line =>
        line.effects.some(effect => effect.kind === 'join' || effect.kind === 'unwait'))) : []
    if(followerDefinitions.length){
      const declaration=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalNpcRotation.json',2*1024*1024)
      if(declaration!==null){
        if(!record(declaration)||!Array.isArray(declaration.actors))throw new Error('Original follower standing ART requires an explicit actor roster')
        for(const follower of followerDefinitions){
          if(!declaration.actors.some(row=>record(row)&&row.actorId===follower.id))continue
          if(!this.groundSources)throw new Error('Original follower standing ART requires original ground suppliers')
          const found=authorityEntities(this.map).filter(actor=>actor.sourcePath===follower.id)
          if(found.length!==1||found[0]!.base.prototype!==17256)throw new Error('Original follower standing ART requires its actual reviewed Sogg')
          const actor=found[0]!,metadata=captureOriginalNpcEquipmentContent({sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor}),
            rotation=require('./OriginalNpcRotationArtContent') as typeof import('./OriginalNpcRotationArtContent'),reader=rotation.captureOriginalNpcRotationArtReader(capture,this.assetLoader as unknown as AssetLoader)
          try{
            const content=await rotation.loadOriginalNpcRotationArtContent({reader,sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor,metadata})
            if(content.sourceAid!==0x2b100800){content.dispose();throw new Error('Original follower standing ART differs from reviewed Sogg body')}
            this.#followerStandingArt.set(follower.id,Object.freeze({metadata,content}))
          }catch(error){metadata.dispose();throw error}finally{reader.dispose()}
        }
      }
    }
    const itemSpellDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalItemSpells.json', 65536),
      spellGoalDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalSpellGoals.json', 65536)
    if ((itemSpellDocument === null) !== (spellGoalDocument === null)) throw new Error('Original item spells require both spell definitions and captured animation goal tables')
    if (itemSpellDocument !== null) {
      if (!originalContent) throw new Error('Original item spells require the reviewed critter source catalog')
      this.itemSpellContent = await loadOriginalItemSpellContent(itemSpellDocument, {readBytes: filename => readSelectedSupplier(dataPath, filename, 4 * 1024 * 1024)})
      this.spellGoalContent = await loadOriginalSpellGoalContent(spellGoalDocument, {readBytes: filename => readSelectedSupplier(dataPath, filename, 512)})
    }
    const itemSpellExecution = loadItemSpellExecution(await loadOptionalRules(this.assetLoader, dataPath, 'rules/ItemSpellExecution.json', 16384))
    if (itemSpellExecution && (!this.itemSpellContent || itemSpellExecution.actorId !== this.player.sourcePath)) throw new Error('Item-spell execution requires its matching controlled actor and source catalogs')
    if (itemSpellExecution?.kind === 'source' && itemSpellExecution.admission === 'editor-occupancy') {
      if (!this.groundSources) throw new Error('Editor source spell execution requires original ground suppliers')
      this.editorSpellSourceBaseline = captureAuthorityEditorSpellSourceBaseline(this.groundSources, this.world.entityManager as unknown as Manager)
    }
    // Capture only explicitly declared Source attack inputs in the genuine
    // initial loader window. Startup later changes allocations/poses, so a
    // late caller cannot reconstruct this admission from matching JSON.
    const sourceAttackInputDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalSourceAttacks.json',65536)
    const sourceAttackMotionDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalSourceAttackMotion17208Assets.json',2*1024*1024)
    const sourceHumanAttackMotionDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalSourceAttackMotion17092Assets.json',2*1024*1024)
    if(sourceAttackMotionDocument!==null&&sourceHumanAttackMotionDocument!==null)throw new Error('Only one initial Source attack motion asset family may be declared')
    const hasSourceAttackMotionDocument=sourceAttackMotionDocument!==null||sourceHumanAttackMotionDocument!==null
    const portalArtDocument=this.#nativeCombatPolicy?await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalPortalArt.json',2*1024*1024):null
    if(portalArtDocument!==null){
      const portals=authorityEntities(this.map).filter(actor=>actor.base.type==='Portal'),aids=portals.map(actor=>actor.visual?.getCurrent()?.rawId).filter((aid):aid is number=>typeof aid==='number'&&aid>>>28===3)
      this.#portalArtContent=await loadOriginalPortalArtContent(capture,this.assetLoader as unknown as AssetLoader,portalArtDocument,aids)
      for(const portal of portals){const visual=portal.visual?.getCurrent();if(visual&&visual.rawId!==undefined&&visual.rawId>>>28===3&&visual.resourcePath!==readOriginalPortalArtInfo(this.#portalArtContent,visual.rawId).resourcePath)
        throw Object.assign(new Error('Converted Portal resource path differs from original MES'),{code:'UNSUPPORTED_ORIGINAL_PORTAL_ART'})}
    }
    const sourceAttackCombatArtDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalNpcCombatArt.json',2*1024*1024)
    if(hasSourceAttackMotionDocument&&sourceAttackInputDocument===null)throw new Error('Source attack motion assets require their actual initial actor declaration')
    if(sourceAttackCombatArtDocument!==null&&(!this.#nativeCombatPolicy||sourceAttackInputDocument===null))throw new Error('NPC combat ART requires its actual Native attack/target declaration')
    if(sourceAttackInputDocument!==null){
      if(!this.groundSources||!originalContent||!this.itemSpellContent)throw new Error('Source attack inputs require the actual Source/catalog/spell world')
      const d=sourceAttackInputDocument as {format?:unknown;version?:unknown;actorIds?:unknown;targetIds?:unknown;weaponEffects?:unknown;damageEffects?:unknown}
      const targetDeclarations=d?.version===4,damageEffects=d?.version===3||targetDeclarations,weaponEffects=d?.version===2||damageEffects
      if(sourceAttackCombatArtDocument!==null&&!targetDeclarations)throw new Error('NPC combat ART requires the declared Native target')
      if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).length!==(targetDeclarations?6:damageEffects?5:weaponEffects?4:3)||d.format!=='openarcanum-original-source-attacks'||(d.version!==1&&d.version!==2&&d.version!==3&&d.version!==4)||
        !Array.isArray(d.actorIds)||d.actorIds.length<1||d.actorIds.length>32)throw new Error('Invalid Source attack input declaration')
      if(weaponEffects){if(d.weaponEffects!=='rules/OriginalWeaponEyeCandy.json')throw new Error('Invalid Source weapon-effect declaration');const loader=this.assetLoader;assertConstructedAssetLoader(loader);this.#weaponEyeCandyContent=await loadOriginalWeaponEyeCandyContent(capture,loader)}
      if(damageEffects){if(d.damageEffects!=='rules/OriginalAnimEyeCandy.json')throw new Error('Invalid Source native damage-effect declaration');const loader=this.assetLoader;assertConstructedAssetLoader(loader);this.#damageEyeCandyContent=await loadCapturedOriginalAnimEyeCandyContent(capture,loader)}
      if(hasSourceAttackMotionDocument&&d.actorIds.length!==1)throw new Error('Source motion assets require one matching initial actor')
      const seen=new Set<string>(),actors=authorityEntities(this.map)
      for(const id of d.actorIds){
        if(typeof id!=='string'||!id||id.length>1024||seen.has(id))throw new Error('Source attack actors require unique complete Source IDs')
        seen.add(id);const found=actors.filter(actor=>actor.sourcePath===id)
        if(found.length!==1||found[0]!.base.type!=='Npc')throw new Error('Source attack actor is missing, ambiguous or not a Source NPC')
        const actor=found[0]!,metadata=captureOriginalNpcEquipmentContent({sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor})
        this.#sourceAttackInitialMetadata.set(actor,metadata)
        if(hasSourceAttackMotionDocument){
          if(sourceHumanAttackMotionDocument!==null?actor.base.prototype!==17092:actor.base.prototype!==17208)throw new Error('Source motion asset declaration requires its matching original actor family')
          const motionLoader=this.assetLoader;assertConstructedAssetLoader(motionLoader)
          const reader=captureOriginalSourceAttackMotionContentReader(capture,motionLoader)
          try{const content=await loadOriginalSourceAttackMotionContent({reader,manager:this.world.entityManager as unknown as Manager,map:this.map,actor,sources:this.groundSources,metadata});this.#sourceAttackMotionContents.set(actor,content)}
          finally{reader.dispose()}
        }
      }
      if(targetDeclarations){
        const targetIds=d.targetIds
        if(!Array.isArray(targetIds)||targetIds.length!==1||targetIds[0]!==ORIGINAL_SALVE_17190_TARGET)throw new Error('Native NPC target declarations require the actual shared Source17190 target')
        const found=actors.filter(actor=>actor.sourcePath===targetIds[0]);if(found.length!==1||found[0]!.base.type!=='Npc'||seen.has(found[0]!.sourcePath))throw new Error('Native NPC target is missing, ambiguous or aliases an attacker')
        const target=found[0]!,metadata=captureOriginalNpcEquipmentContent({sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor:target})
        this.#sourceAttackTargetInitialMetadata.set(target,metadata)
        this.#sourceAttackTargetIdentity=createHash('sha256').update('source-native-shared-npc-target-v1').update(metadata.identity).digest('hex')
        const targetRotation=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalNpcRotation.json',1024*1024)
        if(sourceAttackCombatArtDocument!==null&&targetRotation===null)throw new Error('NPC combat ART requires its captured standing rotation content')
        if(this.#nativeCombatPolicy&&targetRotation!==null){
          const rotation=require('./OriginalNpcRotationArtContent') as typeof import('./OriginalNpcRotationArtContent'),reader=rotation.captureOriginalNpcRotationArtReader(capture,this.assetLoader as unknown as AssetLoader)
          try{
            const load=sourceAttackCombatArtDocument===null?rotation.loadOriginalNpcRotationArtContent:(require('./OriginalNpcCombatArtContent') as typeof import('./OriginalNpcCombatArtContent')).loadOriginalNpcCombatArtContent
            const content=await load({reader,sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor:target,metadata});this.actorAnimationAssets.push(Object.freeze({kind:'native-impact',actor:target,content,reader}))
          }
          catch(error){reader.dispose();throw error}
        }
      }
    }
    if (this.options.npcMotion || this.#floatingSpeechConfig) {
      if (!this.groundSources) throw new Error('Source actor animation requires original ground suppliers')
      if(this.options.npcMotion?.profile==='source-critter-motion-v1')this.#npcMovementDeclared=readDeclaredNpcMovementActors(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalNpcMotion.json',4*1024*1024),this.mapId)
      this.npcMotionSourceBaseline = captureOriginalNpcMotionInputSourceBaseline(this.groundSources,
        this.world.entityManager as unknown as Manager, this.#npcMovementDeclared.length?this.#npcMovementDeclared:Object.freeze([NPC_MOTION_SOURCE]))
    }
    if(this.options.npcRun?.profile==='source-critter-scripted-movement-v1') {
      if(!this.groundSources||!this.#npcMovementDeclared.length)throw new Error('NPC equipment requires its complete initial Source roster')
      const actual=authorityEntities(this.map)
      for(const id of this.#npcMovementDeclared){const found=actual.filter(actor=>actor.sourcePath===id)
        if(found.length!==1)throw new Error('NPC equipment initial actor is missing or ambiguous')
        const actor=found[0]!,metadata=captureOriginalNpcEquipmentContent({sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor})
        this.#npcEquipmentMetadata.set(actor,metadata)
      }
    }
    const originalKeys = await loadOriginalKeyContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalKeys.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    })
    const keyLifecycleDescriptor = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalKeyLifecycle.json', 1024 * 1024)
    if (keyLifecycleDescriptor != null && !originalKeys) throw new Error('Original Key lifecycle requires the complete original key-value proof')
    const originalKeyLifecycle = originalKeys ? await loadOriginalKeyLifecycleContent(keyLifecycleDescriptor, {
      keys: originalKeys, readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    }) : null
    const startup = await loadOriginalStartup(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalStartup.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
    })
    const generatorContent = await loadOriginalGenerators(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalGenerators.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
      entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
    })
    const inventorySources = await loadOriginalInventorySources(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalInventorySources.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
      entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
    })
    const merchantInventoryDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalMerchantInventory.json', 1024 * 1024)
    if (merchantInventoryDocument !== null && merchantInventoryDocument !== undefined) {
      if (!generatorContent) throw new Error('Original merchant inventory requires its reviewed generator source')
      // Capture before startup births or mutable inventory services. Loading
      // these facts grants no access to stock and admits no dialogue target.
      const content = await loadOriginalMerchantInventory(merchantInventoryDocument, {
        readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld,
        entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])), generator: generatorContent, inventorySources,
      })
      if (!content) throw new Error('Declared original merchant inventory did not load')
      this.assertWorldLoading()
      this.merchantInventoryContent = content
    }
    if (this.inventoryRecipeContent && (!this.merchantInventoryContent || this.inventoryRecipeContent.recipes.length !== 1 ||
      this.inventoryRecipeContent.recipes[0]!.id !== this.merchantInventoryContent.stockRecipe)) throw new Error('Original item births require the reviewed merchant recipe closure')
    const merchantBuyDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalMerchantBuy.json', 1024 * 1024)
    if (merchantBuyDocument !== null && merchantBuyDocument !== undefined) {
      if (!this.inventoryRecipeContent || !this.merchantInventoryContent) throw new Error('Original selling requires its reviewed item and merchant source closure')
      this.merchantBuyContent = await loadOriginalMerchantBuyContent(merchantBuyDocument, {
        readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
      }, this.inventoryRecipeContent)
      if (!this.merchantBuyContent) throw new Error('Declared original merchant buy content did not load')
    }
    const positionTerrainContent = await loadOriginalPositionTerrainContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalPositionTerrain.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    const declaredObjectLightContent = await loadOriginalObjectLightContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalObjectLights.json', 8 * 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if (itemSpellExecution?.kind === 'source' && (!this.groundSources || !declaredObjectLightContent)) throw new Error('Source spell execution requires native source and declared light suppliers')
    const objectLightContent = itemSpellExecution?.kind === 'source' ?
      captureOriginalObjectLightContent(this.groundSources!, declaredObjectLightContent) : declaredObjectLightContent
    const ownedObjectLightSeeds = loadOwnedObjectLightSeeds(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OwnedObjectLightSeeds.json', 1024 * 1024))
    if (ownedObjectLightSeeds && !objectLightContent) throw new Error('Owned object-light declarations require a complete light content profile')
    const jumpPointContent = await loadOriginalJumpPointContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalJumpPoints.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if (jumpPointContent && !this.travelRules) throw new Error('Original jump points require a declared travel world')
    const townmapContent = await loadOriginalTownmapContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalTownmaps.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    }, this.groundSources ?? undefined)
    const townmapNoteDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalTownmapNoteIcons.json', 1024 * 1024)
    if (townmapNoteDocument !== null && (!townmapContent || !this.objectDescriptions))
      throw new Error('Townmap notes require source-backed townmaps and object descriptions')
    const townmapNoteIcons = townmapNoteDocument === null ? null : await loadOriginalTownmapNoteIconContent(townmapNoteDocument, {
      readBytes: filename => readSelectedSupplier(dataPath, filename),
    })
    this.itemBirthTerrains = await loadOriginalItemBirthTerrains(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalItemBirthTerrain.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if ((this.inventoryRecipeContent || this.containerBirthContent || this.ammoBirthContent) && !this.itemBirthTerrains) throw new Error('Original births require their byte-backed terrain catalog')
    if(this.ammoBirthContent){
      const factory=this.world.entityManager
      if(!startup||!originalContent||!this.inventoryRecipeContent||!this.merchantInventoryContent||
        typeof factory.stageEntity!=='function'||typeof factory.prepareStagedEntities!=='function'||
        this.inventoryRecipePrototypes?.ammoContentIdentity!==this.ammoBirthContent.identity)
        throw new Error('Declared original Ammo births require the reviewed startup, merchant/recipe and initialized native factory closure')
      if(this.itemBirthTerrains!.identity!==this.ammoBirthContent.terrain.identity)
        throw new Error('Declared original Ammo birth terrain differs from the actual item birth terrain catalog')
    }
    // Container-only owned modules need no currency or retail startup grant.
    // Item/merchant terrain keeps its existing reviewed startup requirement.
    if (this.itemBirthTerrains && !startup && (!this.containerBirthContent || this.inventoryRecipeContent)) throw new Error('Original item birth terrain requires the reviewed original startup currency profile')
    if (this.inventoryRecipeContent && this.itemBirthTerrains) {
      const stock = authorityEntities(this.map).find(entity => entity.sourcePath === this.merchantInventoryContent!.stockId)
      const terrain = stock?.map.id ? this.itemBirthTerrains.terrainAt(stock.map.id, position(stock)) : null
      if (!stock || !terrain || terrain.wading) {
        throw new Error('Original stock births currently require the exact byte-proved dry stock tile; wet drop terrain policy is unavailable')
      }
    }
    const calendarContent = await loadOriginalCalendar(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalCalendar.json', 16384), {
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if (generatorContent && !calendarContent) throw new Error('Original generator AI requires its reviewed module calendar')
    if (calendarContent) this.calendar = new OriginalCalendar(calendarContent)
    const creationRules = parseCreationRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Creation.json', 1024 * 1024))
    const progressionRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Progression.json', 16384)
    const skillRules = parseCharacterSkillsRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/CharacterSkills.json', 65536))
    if (originalContent && skillRules) assertOriginalCharacterSkillBaseline(originalContent.catalog, skillRules)
    const disciplineRules=parseCharacterDisciplinesRules(await loadOptionalRules(this.assetLoader,dataPath,'rules/TechnicalDisciplines.json',16384))
    if(disciplineRules){if(!originalContent)throw new Error('Technical disciplines require the actual Original Source catalog');assertOriginalCharacterDisciplineBaseline(originalContent.catalog,disciplineRules)}
    this.progression = new CharacterProgression(this.player, progressionRules, creationRules, skillRules,disciplineRules)
    const magicTechRules = parseMagicTechRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/MagicTech.json', 1024 * 1024))
    this.potionContent = await loadOriginalPotionContent(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalPotions.json', 1024 * 1024), {
      readBytes: filename => this.assetLoader.loadFile(filename), readJson: filename => this.assetLoader.loadJsonFile(filename),
    })
    if (this.potionContent && !magicTechRules) throw new Error('Original scripted potions require an explicit magick/technology world profile')
    // Canonical creation and purchased skills already supply racial/technology
    // inputs to AuthorityMagicTech, and carrying uses the current progression.
    // Retail merchant births still need a shared source inventory/grid profile;
    // merely recognizing a potion prototype must not enroll it as stock.
    if (this.potionContent && this.merchantInventoryContent) throw new Error('Original potions and merchant stock require a shared source inventory closure')
    const eyeCandyDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalScriptEyeCandy.json', 1024 * 1024)
    if (eyeCandyDocument !== null) this.eyeCandyContent = await loadOriginalScriptEyeCandyContent(eyeCandyDocument, {readBytes: filename => this.assetLoader.loadFile(filename)})
    if (this.potionContent && !this.eyeCandyContent) throw new Error('Original potions require the source-backed script EyeCandy catalog')
    const spellEyeCandyDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalSpellEyeCandy.json', 1024 * 1024)
    if (spellEyeCandyDocument !== null) {
      if (!this.itemSpellContent) throw new Error('Spell EyeCandy requires the explicit original item-spell profile')
      this.spellEyeCandyContent = await loadOriginalSpellEyeCandyContent(spellEyeCandyDocument, {readBytes: filename => this.assetLoader.loadFile(filename)})
      this.spellEyeCandyContent.castingProfile(150)
    }
    const itemDecayClock = loadOwnedItemDecayClock(await loadOptionalRules(this.assetLoader, dataPath, 'rules/ItemDecay.json', 16384))
    if (!!this.potionContent !== !!itemDecayClock || itemDecayClock && calendarContent) throw new Error('This fixed potion world requires its separate explicit owned item-decay clock')
    if(npcHealingModule){
      if(!this.groundSources||!originalContent||!startup||!this.calendar||!this.itemBirthTerrains)
        throw new Error('Original NPC healing requires Source, conversations, Startup, Calendar and native Gold terrain owners')
      if(this.merchantInventoryContent||this.inventoryRecipeContent||this.containerBirthContent||this.potionContent)
        throw new Error('Original NPC healing requires its reviewed fixed-recipient native inventory profile; mixed item profiles are not enrolled')
      const actors=authorityEntities(this.map).filter(actor=>actor.sourcePath===npcHealingModule.actorId)
      if(actors.length!==1||!originalContent.definitions.some(row=>row.id===npcHealingModule.actorId))throw new Error('Original NPC healing target is absent, ambiguous or outside the conversation declaration')
      const actor=actors[0]!,sources=this.groundSources,manager=this.world.entityManager as unknown as Manager,
        metadata=captureOriginalNpcEquipmentContent({sources,manager,map:this.map,actor})
      let animation:OriginalNpcHealingAnimationContent|undefined
      try{
        if(actor.base.type!=='Npc'||actor.base.prototype!==17102)throw new Error('Original NPC healing requires the actual Source17102 actor')
        const selectedDescriptor=async(reference:OriginalNpcHealingModule['inventoryArt'])=>{
          const decoded=readOriginalNpcHealingDescriptor(reference,await readSelectedSupplier(dataPath,reference.path,65536))
          const captured=await readCapturedContentJson(capture,this.assetLoader,reference.path)
          if(JSON.stringify(decoded)!==JSON.stringify(captured))throw new Error('Original NPC healing descriptor changed between bounded hash and active content capture')
          this.assertWorldLoading();return captured
        }
        const inventoryArt=await loadOriginalNpcHealingInventoryArt(await selectedDescriptor(npcHealingModule.inventoryArt),{sources,manager,map:this.map,actor,metadata},
          {readBytes:filename=>readSelectedSupplier(dataPath,filename,64*1024*1024)})
        if(!inventoryArt)throw new Error('Original NPC healing inventory ART descriptor is missing')
        await selectedDescriptor(npcHealingModule.animation)
        const reader=captureOriginalNpcHealingAnimationContentReader(capture,this.assetLoader as unknown as AssetLoader)
        try{animation=await loadOriginalNpcHealingAnimationContent({sources,manager,map:this.map,actor,metadata,reader})}finally{reader.dispose()}
        this.assertWorldLoading()
        this.#npcHealingSource=Object.freeze({module:npcHealingModule,sources,manager,map:this.map,actor,player:this.player,catalog:originalContent.catalog,metadata,inventoryArt,animation})
      }catch(error){animation?.dispose();metadata.dispose();throw error}
    }
    const campaignDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalCampaign.json', 1024 * 1024)
    if (campaignDocument !== null && campaignDocument !== undefined) {
      if (!originalContent || !calendarContent || creationRules || !this.progression.supported) throw new Error('Original campaign requires its reviewed neutral PC, social source and calendar')
      // Explicit modern host policy for this source profile. Difficulty is
      // fixed for a world and included in campaign/content identities.
      const campaign = await loadOriginalCampaignContent(campaignDocument, { readBytes: filename => this.assetLoader.loadFile(filename),
        readJson: filename => this.assetLoader.loadJsonFile(filename), world: sourceWorld, calendar: calendarContent, difficulty: 1 })
      if (!campaign) throw new Error('Declared original campaign did not load')
      this.originalCampaignContent = campaign
      this.originalCampaign = new OriginalCampaignState(campaign)
      if (skillRules) this.originalCampaign.bindSkillPoints(this.player.id, draft => this.progression.stateForDraft(draft)!.skills!.points.slice(0, 12))
      this.progression.bindOriginalQuests(Object.fromEntries(campaign.quests.map(quest => [quest.id, quest.experience])), () => this.originalCampaign!.rewardedQuestIds(this.player.id))
    }
    const newspaperDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalNewspapers.json', 16384)
    if (newspaperDocument != null && (!calendarContent || !this.originalCampaign)) throw new Error('Original newspapers require their actual campaign and calendar')
    const newspaperContent = newspaperDocument == null ? null : await loadOriginalNewspaperContent(newspaperDocument, {readBytes: filename => this.assetLoader.loadFile(filename)}, calendarContent!)
    const writtenDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalWrittenContent.json',16384),writtenArt=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalWrittenAssets.json',32768)
    if((writtenDocument==null)!==(writtenArt==null))throw new Error('Written reading requires both its text and bitmap source declarations')
    this.writtenContent=await loadOriginalWrittenContent(writtenDocument,{readBytes:filename=>this.assetLoader.loadFile(filename)})
    this.writtenAssets=await loadOriginalWrittenAssets(writtenArt,{readBytes:filename=>this.assetLoader.loadFile(filename)})
    const expertiseDocument=await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalExpertiseEffects.json',16384)
    this.expertiseContent=await loadOriginalExpertiseContent(expertiseDocument,{readBytes:filename=>this.assetLoader.loadFile(filename)})
    const schematicContent=await loadOriginalSchematicContent(await loadOptionalRules(this.assetLoader,dataPath,'rules/OriginalSchematics.json',262144),{readBytes:filename=>this.assetLoader.loadFile(filename)})
    if(schematicContent&&!disciplineRules)throw new Error('Original schematics require the actual Source technical ledger')
    if(disciplineRules&&!this.expertiseContent)throw new Error('Technical discipline learning requires the native expertise/equipment owner')
    const dialogueServiceContent = await loadOriginalDialogueServiceContent(capture, this.assetLoader)
    if (dialogueServiceContent && (!originalContent || !this.originalCampaign&&!npcHealingModule)) throw new Error('Original services require the reviewed conversation and campaign or explicit healing module')
    if (startup && creationRules) throw new Error('Original startup requires the reviewed default character; creation profiles need their own complete initialization sequence')
    if (startup) {
      if (!this.progression.supported || !this.progression.baseline || deriveNeutralStats(this.progression.baseline.attributes, this.progression.baseline.level).carryWeight !== startup.carryCapacity ||
        this.progression.baseline.level !== 1 || this.progression.baseline.experiencePoints !== 0 || this.progression.baseline.unspentPoints !== 5 ||
        ATTRIBUTE_IDS.some(id => this.progression.baseline!.attributes[id] !== 8)) throw new Error('Original startup requires the matching reviewed live default progression and carrying profile')
      for (const name of ['gold', 'clothing', 'fallbackClothing'] as const) {
        const id = String(startup.templates[name].prototypeId)
        if (!this.world.entityManager.prototypes.has(id)) await this.world.entityManager.loadPrototype(id, startup.runtimePaths[name])
        this.assertWorldLoading()
      }
      this.assertWorldLoading()
      this.startingInventory = new OriginalStartingInventory(startup.content)
      this.startingInventoryPending = this.startingInventory.prepare(createOriginalStartingInventoryEcsHost({ actor: this.player,
        manager: this.world.entityManager as unknown as OriginalStartingInventoryEcsOptions['manager'], content: startup.content, templates: startup.templates, carryCapacity: startup.carryCapacity }))
      this.startingInventoryPending.apply()
    }
    const starterMarker = this.startingInventory?.snapshot()
    const containerPolicy = (entity: AuthorityEntity) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.inventoryPolicy(state) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    }
    const equipmentRules = parseEquipmentRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Equipment.json', 1024 * 1024))
    this.ownership = new InventoryOwnership(this.map, this.player, { containerPolicy,
      prepareGroundReferences: plan => {
        if (!this.liveReferences) throw new Error('Ground transfer requires the initialized object-reference registry')
        const universe = this.captureReferenceUniverse()
        try {
          const registry = this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
            references = this.liveReferences.prepareUniverse(registry, universe)
          try {return this.prepareReferenceWorldCommit(references, registry, {operations: plan.operations, unavailable: plan.unavailable,
            ...(this.spatialJournal ? {links: this.spatialJournal.prepareItems(plan, {allocations: references.allocations, registry})} : {})})}
          catch (error) {references.discard(); throw error}
        }
        catch (error) {universe.dispose(); throw error}
      },
      inventorySources: mergeOriginalGroundInventorySources(inventorySources, groundOwnership),
      reviewedUnlistedItems: mergeOriginalGroundUnlistedInventory(generatorContent ? generatorContent.reviewedUnlistedItems.map(member => {
        const entity = authorityEntities(this.map).find(entity => entity.sourcePath === member.sourceId)!
        const owner = authorityEntities(this.map).find(entity => entity.sourcePath === member.ownerId)!
        return { entity: entity as import('./AuthorityTypes').ItemEntity, owner,
          review: () => matchesOriginalGeneratorDocument(entity, member.raw) && this.world.entityManager.entities.get(entity.id) === entity }
      }) : [], groundOwnership),
      equipmentItems: equipmentRules?.itemIds, isEquipped: id => this.equipment?.containsEquipped(id) === true,
      ...(startup && starterMarker ? { reviewedCarriedArmor: [{ id: starterMarker.clothingId,
        source: starterMarker.clothingPrototypeId === 8069 ? startup.content.clothing : startup.content.fallbackClothing,
        review: entity => entity.sourcePath === starterMarker.clothingId && this.world.entityManager.entities.get(entity.id) === entity &&
          originalStartingInventoryEcsItemMatches(entity, starterMarker.clothingPrototypeId === 8069 ? startup.templates.clothing : startup.templates.fallbackClothing) }] } : {}),
      ...(this.player.critter?.progressionSupported === true ? { getCarryCapacity: () => this.progression?.carryCapacity() ?? null } : {}),
      canAccessContainer: (entity, actor) => {
      const state = this.containers.states.get(entity.sourcePath)
      return state && this.containers.present(state) ? this.containers.access(state, actor) :
        { code: 'UNSUPPORTED_CONTAINER', message: 'Container was not verified for item transfers' }
    } })
    this.ground = new GroundInteractions(this.map, this.ownership)
    // Authored declarative rules affect simulation and belong in the content
    // fingerprint. A missing optional file is safe only with no opted-in NPCs.
    if (creationRules) for (const portrait of creationRules.portraits) {
      const bytes = await this.assetLoader.loadFile(portrait.path)
      if (!bytes || bytes.length < 26 || bytes.length > 1024 * 1024 || !(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || bytes.subarray(0, 2).toString() === 'BM')) {
        throw new Error('Declared character portrait is missing or invalid')
      }
    }
    const conversationRules = await loadOptionalRules(this.assetLoader, dataPath, 'rules/Conversations.json', 1024 * 1024)
    this.conversations = new ConversationInteractions(this.map, this.ownership, conversationRules, { progression: this.progression })
    // The owned quest ledger must be installed before the source reward bank
    // validates/replays the complete progression state.
    if (this.originalCampaignContent) this.progression.bindOriginalDialogueRewards(this.originalCampaignContent)
    if (startup && this.progression.carryCapacity() !== startup.carryCapacity) throw new Error('Original startup live carrying profile differs from its source baseline')
    if (this.world.entityManager.systems.size !== 0) throw new Error('Headless host activated legacy systems')
    if (originalContent) this.originalSocial = new OriginalConversationState({ map: this.map, player: this.player, catalog: originalContent.catalog,
      ...(originalContent.raceReactions?{raceReactions:originalContent.raceReactions}:{}),
      progression: this.progression, targetIds: originalContent.definitions.map(row => row.id), clockMs: () => this.scripts.clockMs,
      areaId: entity => { const originalMapId = this.travelRules?.maps.find(row => row.id === entity.map.id)?.mapListId
        if (!originalMapId) throw new Error('Original dialogue requires its declared MapList binding')
        return originalContent.areas.areaOfObject(originalMapId, [entity.base.location.y, entity.base.location.x]).areaId },
      npcName: id => originalContent.names.npcName(id),
      inventoryNames: (id, draft) => this.ownership.inventoryNames(id, draft),
      applyDialogueReward: (effect, draft) => {
        if (!this.originalCampaign || !this.originalSocial || this.stopped) throw new Error('Original dialogue reward character is unavailable')
        this.originalSocial.campaignPrimaryStats(draft)
        if (effect.kind === 'award-experience') {
          if (!this.combat.alive(this.player.id) || this.player.combatLife === 'dead') throw new Error('Unreviewed original dialogue XP death policy')
          this.progression.stageOriginalExperience(draft, effect.experienceId)
        } else this.progression.stageOriginalFatePoint(draft)
      },
      transferDialogueItem: (npcId, effect, draft, party) => {
        if (!this.dialogueItemGifts) throw new Error('Original DLG item gifts require the reviewed inventory services')
        const binding = draft.attachmentBinding(`${npcId}#9`)
        if (!binding) throw new Error('Original DLG gift has no current Dialog attachment')
        this.dialogueItemGifts.transfer(npcId, effect, draft, party, {scriptId: binding.scriptId,
          attachmentId: `${npcId}#9`, attachmentPoint: 9, attacheeId: npcId, triggererId: this.player.id, playerId: this.player.id})
      },
      adjustDialogueMoney: (npcId, amount, draft, directFollowers) => {
        if (!this.gold) throw new Error('Original DLG money requires the reviewed Gold service')
        const binding = draft.attachmentBinding(`${npcId}#9`)
        if (!binding) throw new Error('Original DLG money has no current Dialog attachment')
        const invocation = {scriptId: binding.scriptId, attachmentId: `${npcId}#9`, attachmentPoint: 9,
          attacheeId: npcId, triggererId: this.player.id, playerId: this.player.id}
        applyOriginalDialogueMoney({guard: action => draft.guard(action), money: id => this.gold!.amount(id === this.player.id ? this.player.sourcePath : id, draft),
          directFollowers, transfer: (from, to, value) => this.gold!.scriptTransfer(from, to, value, draft, invocation),
        }, this.player.id, npcId, amount)
      },
      ...(this.inventoryRecipeContent && this.merchantInventoryContent ? { findItemByName: (ownerId: string, nameId: number, draft: ScriptTransactionDraft) => {
        if (!this.namedItemTransfers) throw new Error('Original IN/NI requires the reviewed native inventory search service')
        return this.namedItemTransfers.findNamed(nameId, ownerId, draft)
      } } : {}),
      ...(this.itemBirthTerrains ? { originalMagicTechAptitude: (entity: AuthorityEntity, draft?: ScriptTransactionDraft) => {
        const catalog = this.itemBirthTerrains!, point = position(entity), mapId = entity.map.id
        const covered = catalog.tiles.some(row => row.mapId === mapId && same(row.location, point)) ||
          catalog.sectors.some(row => row.mapId === mapId && row.sector.x === Math.floor(point[1] / 64) && row.sector.y === Math.floor(point[0] / 64))
        return covered ? this.originalSocial!.readReviewedNeutralMagicTechAptitude(catalog.terrainAt(mapId!, point), draft) : undefined
      } } : {}),
      ...(this.originalCampaign ? {
        // This local authority controls one reviewed PC; observers cannot
        // trade. Use its identity-bound campaign difficulty for the original
        // local-PC price branch, with no difficulty fallback for other worlds.
        merchantDifficulty: this.originalCampaign.definition.difficulty, originalLocalPc: true,
        campaign: this.originalCampaign, campaignServices: this.campaignServices(), partyGold: (ids: readonly string[], draft: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => {
        // This Gold profile currently proves only the controlled PC's cache.
        // A party with other holders needs its reviewed native money sweep.
        return ids.length === 1 && ids[0] === this.player.id && this.gold ? this.gold.amount(this.player.sourcePath, draft) : undefined
      } } : {}),
      ...(dialogueServiceContent && this.originalCampaign ? {apprenticeTraining: {
        basicSkillName: (skillId: number) => readOriginalDialogueServiceBasicSkillName(dialogueServiceContent, skillId),
        pcGold: (draft: ScriptTransactionDraft) => {
          if (!this.gold || this.stopped) throw new Error('Original apprentice training requires the live controlled Gold service')
          this.scripts.engine.assertDraft(draft)
          return this.gold.amount(this.player.sourcePath, draft)
        },
        transferFee: (npcId: string, amount: number, draft: ScriptTransactionDraft) => {
          if (!this.gold || this.stopped) throw new Error('Original apprentice training requires its live Gold owner')
          this.scripts.engine.assertDraft(draft)
          const attachmentId = `${npcId}#9`, binding = draft.attachmentBinding(attachmentId)
          if (!binding || !originalContent.programs.has(binding.scriptId)) throw new Error('Original apprentice fee requires the current source Dialog9 attachment')
          const invocation = {scriptId: binding.scriptId, attachmentId, attachmentPoint: 9,
            attacheeId: npcId, triggererId: this.player.id, playerId: this.player.id}
          this.gold.stageRecipient(npcId, draft)
          // Native418B30 ignores464830's ordinary transfer decision. Every
          // exceptional hook/allocation fault still poisons this same draft.
          this.gold.scriptTransfer(this.player.id, npcId, amount, draft, invocation)
        },
      }} : {}),
      ...(dialogueServiceContent&&npcHealingModule?{originalHealing:this.#npcHealingServiceAdapter(dialogueServiceContent,originalContent)}:{}),
      prepareFollowers: (party, script, orders) => this.preparePartyDraft(party, script, orders),
    })
    const reviewWine = originalContent ? await loadReviewedWineDestruction(this.ownership, dataPath, this.assetLoader) : undefined
    this.itemTransactions = new AuthorityItemTransactions(this.ownership, this.world.entityManager)
    this.ownedInventoryGeometry = await loadOwnedInventoryGeometry(await loadOptionalRules(this.assetLoader, dataPath, 'rules/OwnedInventoryGeometry.json', 256 * 1024), {
      manager: this.world.entityManager as unknown as Manager, ownership: this.ownership,
      readBytes: filename => this.assetLoader.loadFile(filename),
    })
    if (this.potionContent) this.potionInventory = new OriginalPotionInventoryProfile(this.potionContent, {
      manager: this.world.entityManager as unknown as Manager, entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
      ownership: this.ownership, transactions: this.itemTransactions, actorId: this.player.sourcePath,
      carryCapacity: recipient => recipient === this.player ? this.progression.carryCapacity() : null,
      backgroundId: recipient => {if (recipient !== this.player) throw new Error('Potion insertion needs an explicit recipient background'); return 0},
      fallbackWeight: entity => this.ownership.reviewedItemWeight(entity),
      ...(this.ownedInventoryGeometry ? {fallbackFootprint: (entity: import('./AuthorityTypes').ItemEntity) => this.ownedInventoryGeometry!.footprint(entity)} : {}),
    })
    const ownedGroundOrder = await loadOptionalRules(this.assetLoader, dataPath, 'rules/GroundOrder.json', 256 * 1024)
    if (ownedGroundOrder) {
      if (this.groundSources) throw new Error('Owned ground ordering cannot admit native source-world membership')
      this.groundOrder = new OwnedGroundOrder(ownedGroundOrder, this.ownership, this.world.entityManager as unknown as Manager, this.itemTransactions)
      this.ownership.bindOwnedGroundOrder(this.groundOrder)
    }
    if (this.containerBirthContent) this.containerBirths = new AuthorityContainerBirths({ ownership: this.ownership, factory: this.world.entityManager,
      catalog: this.containerBirthContent, transactions: this.itemTransactions, terrainAt: (mapId, location) => this.itemBirthTerrains!.terrainAt(mapId, location) })
    if (this.inventoryRecipeContent) {
      this.itemBirths = new AuthorityItemBirths({ ownership: this.ownership, factory: this.world.entityManager,
        catalog: this.inventoryRecipeContent, ...(this.ammoBirthContent?{ammoCatalog:this.ammoBirthContent}:{}), transactions: this.itemTransactions, terrainAt: (mapId, location) => this.itemBirthTerrains!.terrainAt(mapId, location) })
    }
    this.items = new AuthorityItemLifecycle({ ownership: this.ownership, transactions:this.itemTransactions, maintainRemovedContainer: (id, draft, invocation) =>
      this.maintainRemovedJunkPile(id, draft, invocation), reviewItem: entity => reviewWine?.(entity) === true || this.gold?.reviewGold(entity) === true || this.ammunition?.reviewAmmo(entity) === true || this.#npcHealingBackend?.reviewKnownKit(entity) === true || this.#npcHealingGrid?.reviewedNativeKit(entity) === true || this.potionInventory?.reviewNativeItem(entity) === true ||
      // Fixed Key metadata grants insertion, not Destroy2/ground lifecycle.
      !!this.itemBirths && (this.itemBirths.reviewItem(entity) ||
        ['Food', 'Generic', 'Written'].includes(entity.base.type) && this.merchantInventoryHost?.reviewNativeItem(entity) === true),
      invokeHook: (point, itemId, triggererId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, playerId: invocation.playerId ?? null }) : true
      }, stageNpcCheckWield: (id, draft) => {
        if (!this.originalSocial) throw new Error('NPC inventory maintenance requires a reviewed source social profile')
        this.originalSocial.stageNpcCheckWield(id, draft)
      } })
    const goldRules = parseGoldRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Gold.json', 1024 * 1024))
    if (startup && goldRules) throw new Error('Original startup and owned Gold module declarations cannot overlap')
    if (originalKeyLifecycle && (!this.merchantInventoryContent || !this.itemBirths || !this.originalSocial)) {
      throw new Error('Original Key lifecycle requires the reviewed shared native item, PC inventory/grid and social services')
    }
    const capturedFixedKeys = originalKeyLifecycle ? captureOriginalKeyLifecycle(originalKeyLifecycle, {
      keys: originalKeys!, ownership: this.ownership, entities: new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity])),
    }) : undefined
    if (this.merchantInventoryContent) {
      if (!startup || !starterMarker || !generatorContent || !originalContent || !this.originalSocial) throw new Error('Original merchant runtime requires startup, generator and social source services')
      const profile = reviewOriginalGaylin(originalContent.catalog, this.merchantInventoryContent.sourceNpcId)
      const sourceStats = (generatorContent.copySource.npc.raw.Critter as { stats: Record<string, unknown> }).stats
      this.merchantInventoryHost = new OriginalMerchantInventoryHost({ content: this.merchantInventoryContent, generator: generatorContent, startup,
        ...(this.ammoBirthContent?{initialSeedSource:true as const}:{}),
        ...(capturedFixedKeys ? { capturedFixedKeys } : {}),
        ownership: this.ownership, gold: () => this.gold ?? null, ammoOwner: () => this.ammunition,
        sourceMember: (entity, universe) => this.npcBirths?.sourceMember(entity, universe) ?? null,
        itemSourceMember: (entity, universe) => this.itemBirths?.sourceMember(entity, universe) ?? null,
        itemSourceHistory: (id, universe) => this.itemBirths?.sourceHistory(id, universe) ?? null,
        pcCarryCapacity: () => this.progression.carryCapacity(), npcCarryCapacity: entity => {
          const stats = Reflect.get(entity.critter!, 'stats') as Record<string, unknown>
          if (!stats || !Object.entries(sourceStats).every(([key, value]) => Reflect.get(stats, key) === value) || entity.spell && [...entity.spell.flags].length ||
            ['effectIds', 'effectCauses'].some(key => Reflect.has(entity.critter!, key)) || profile.stats[0] !== 8) {
            throw new Error('Original merchant carrying requires unchanged reviewed stats and source effects 79/330/66')
          }
          // Native carry-weight clamp for verified effective ST 8, including
          // the source racial/gender/effect modifiers (raw converted ST is 10).
          return 4000
        }, stageNpcCheckWield: (id, draft) => this.originalSocial!.stageNpcCheckWield(id, draft),
      })
      this.ownership.bindIdentificationProfile(entity => this.merchantInventoryHost!.identificationSource(entity))
      this.ownership.bindOriginalItemGrid(entity => this.merchantInventoryHost!.itemGridSource(entity),
        (snapshot, records) => this.merchantInventoryHost!.validateOwnership(snapshot, records))
    }
    if (this.containerBirths && this.merchantInventoryHost) this.nativeContainerInventory = new AuthorityNativeContainerInventory({
      ownership: this.ownership, containers: this.containerBirths, merchant: this.merchantInventoryHost})
    if (this.containerBirths) this.containers.bindNativeContainers(this.containerBirths, this.ownership)
    const healingSource=this.#npcHealingSource
    if(healingSource){
      if(!startup||!this.originalSocial)throw new Error('Original NPC healing Gold requires actual Startup and Social owners')
      this.#npcHealingGrid=originalNpcHealingGoldGrid({bindings:{sources:healingSource.sources,manager:healingSource.manager,map:healingSource.map,
        actor:healingSource.actor,player:this.player,catalog:healingSource.catalog,metadata:healingSource.metadata,ownership:this.ownership},
        inventoryArt:healingSource.inventoryArt,startup,base:originalStartupGoldGrid(startup,this.ownership,()=>this.progression.carryCapacity(),()=>this.gold),
        social:this.originalSocial,gold:()=>this.gold})
      this.assertWorldLoading()
    }
    const baseGoldGrid=this.#npcHealingGrid ?? (this.nativeContainerInventory ? this.nativeContainerInventory.originalGrid(this.merchantInventoryHost!.originalGrid) :
      this.merchantInventoryHost?.originalGrid ?? (startup?originalStartupGoldGrid(startup,this.ownership,()=>this.progression.carryCapacity(),()=>this.gold):undefined))
    if(this.#nativeCombatPolicy&&this.#sourceAttackTargetInitialMetadata.size){
      const entries=[...this.#sourceAttackTargetInitialMetadata],entry=entries[0]
      if(entries.length!==1||!entry||!this.#nativeCombatPolicy||!startup||!baseGoldGrid||!this.originalSocial||!this.groundSources)throw Error('Native target Gold requires the exact captured Source declaration and grid services')
      const [actor,metadata]=entry,sources=this.groundSources,manager=this.world.entityManager as unknown as Manager,map=this.map,ownership=this.ownership,social=this.originalSocial,merchant=this.merchantInventoryHost
      if(!merchant)throw Error('Native target inventory requires its actual ordinary item Source host')
      this.#nativeTargetGoldBootstrap=true
      this.#nativeTargetGoldGrid=originalNativeNpcGoldGrid({bindings:{sources,manager,map,actor,player:this.player,ownership},metadata,startup,base:baseGoldGrid,social,gold:()=>this.gold,
        merchant,inventoryChanged:(draft:ScriptTransactionDraft)=>{
          const effects=this.#ammoNativeEffects,runtime=this.#nativeCombatRuntime
          if(!effects||!runtime||this.sourceSpellWorld!==runtime.world)throw Error('Native NPC inventory completion requires its actual common effects owner')
          Reflect.apply(nativeNpcInventoryChanged,effects,[actor.sourcePath,draft])
        },
        assertNative:(draft?:ScriptTransactionDraft)=>{
          // Authenticate the private factory tuple before Source or currency
          // providers. Bootstrap permits validation only, never a game draft.
          const host=Object.getOwnPropertyDescriptor(this,'merchantInventoryHost')
          if(!host||!Object.hasOwn(host,'value')||host.value!==merchant||this.stopped||this.worldFault||this.#sourceAttackTargetInitialMetadata.get(actor)!==metadata||this.groundSources!==sources||this.world.entityManager as unknown!==manager||this.map!==map||this.ownership!==ownership||this.originalSocial!==social)throw Error('Native target Gold Source factory changed')
          if(this.#nativeTargetGoldBootstrap&&draft===undefined)return
          const runtime=this.#nativeCombatRuntime
          if(!runtime||this.sourceSpellWorld!==runtime.world||!this.#nativeNpcDamage||this.#nativeNpcDamageOwners?.actor!==actor||this.#nativeNpcDamageOwners.native!==runtime.native||this.#nativeNpcDamageOwners.metadata!==metadata)throw Error('Native target Gold requires its actual World/Input/Native/Resource tuple')
          const actual=this.readNativeNpcDamageOwners(runtime.world,actor,this.#nativeNpcDamage)
          if(actual.manager!==manager||actual.map!==map||actual.resources!==this.resources||actual.scripts!==this.scripts||actual.social!==social)throw Error('Native target Gold runtime services changed')
          if(draft)this.scripts.engine.assertDraft(draft)
        },carryCapacity:draft=>readAuthorityResourceSourceNpcCarryCapacity(this.resources,actor,draft)})
    }
    const nativeGoldActorIds=this.#nativeTargetGoldGrid?[this.#nativeTargetGoldGrid.actorId]:[]
    if (startup && starterMarker) this.gold = new AuthorityGold({ ownership: this.ownership, factory: this.world.entityManager, transactions: this.itemTransactions,
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: startup.templates.gold.raw }, existingIds: [starterMarker.goldId,
        ...(this.merchantInventoryContent ? [this.merchantInventoryContent.initialStockGold.sourceId] : [])],
      insertionProfile: 'original-grid-v1', recipientIds: [this.player.sourcePath, ...(this.merchantInventoryContent ? [this.merchantInventoryContent.stockId] : []), ...(healingSource?[healingSource.actor.sourcePath]:[]),...nativeGoldActorIds], cacheOwnerIds: [this.player.sourcePath,...(healingSource?[healingSource.actor.sourcePath]:[]),...nativeGoldActorIds],
      originalGrid: this.#nativeTargetGoldGrid ?? baseGoldGrid!,
      terrainAt: (mapId, location) => {
        if (!this.itemBirthTerrains) throw new Error('Original Gold birth requires captured SEC tile metadata')
        return this.itemBirthTerrains.terrainAt(mapId, location)
      },
      ...(this.merchantInventoryHost ? { reviewAdditionalRecipient: (entity: AuthorityEntity, universe?: import('./InventoryOwnership').GoldOwnershipUniverse) => this.merchantInventoryHost!.reviewAdditionalRecipient(entity, universe) } : {}),
      lifecycle: () => this.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
      } })
    if (goldRules) this.gold = new AuthorityGold({ ownership: this.ownership, factory: this.world.entityManager, transactions: this.itemTransactions,
      template: { basicPrototypeId: goldRules.basicPrototypeId, prototypeId: goldRules.prototypeId, raw: goldRules.template }, existingIds: goldRules.existingIds,
      insertionProfile: goldRules.insertionProfile, recipientIds: goldRules.recipientIds,
      lifecycle: () => this.items,
      invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
        const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
          triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
      } })
    if (this.itemBirths) this.ownership.bindNativeItemProfile((entity,review) => review===undefined?this.itemBirths!.reviewItem(entity) || this.merchantInventoryHost!.reviewNativeItem(entity):
      reviewOriginalInventoryMetadataSupplier(review,()=>this.itemBirths!.reviewItem(entity)) || reviewOriginalNpcInventoryItem(this.merchantInventoryHost!,entity,this.ownership,review),
      (entity, universe,review) => review===undefined?this.merchantInventoryHost!.weight(entity, universe):readOriginalNpcInventoryItemWeight(this.merchantInventoryHost!,entity,this.ownership,review))
    else if (this.potionInventory) {
      this.ownership.bindNativeItemProfile(entity => this.potionInventory!.reviewNativeItem(entity), entity => this.potionInventory!.weight(entity))
      this.ownership.bindIdentificationProfile(entity => this.potionInventory!.source(entity)?.sourceFlags ?? null)
      this.ownership.bindOriginalItemGrid(entity => this.potionInventory!.inventoryLocation(entity) ?? this.ownedInventoryGeometry?.inventoryLocation(entity) ?? null,
        (snapshot, records, owners) => this.potionInventory!.validateOwnership(snapshot, records, owners))
    }
    else if(this.#npcHealingGrid){
      // This actual Source/Generic profile requires no ScriptEngine and must
      // bind before script startup. The later backend reuses these same owners.
      const grid=this.#npcHealingGrid
      this.ownership.bindNativeItemProfile(entity=>grid.reviewedNativeKit(entity),entity=>grid.nativeKitWeight(entity))
    }
    // Equipment validates the complete held inventory, including weight and
    // native Gold. Bind those owners before asking it to inspect startup items.
    this.equipment = new AuthorityEquipment(this.map, this.ownership, this.progression, equipmentRules)
    if (this.itemBirths && this.merchantInventoryHost) {
      if (!this.calendar || !calendarContent || !this.gold) throw new Error('Native source item transfers require their same-world Calendar and Gold services')
      this.itemDecay = new AuthorityOriginalItemDecay({ownership: this.ownership, lifecycle: this.items,
        merchant: this.merchantInventoryHost, gold: this.gold, initialProcessCount: 1, editor: false,
        clockIdentity: calendarContent.identity, dateTime: draft => this.calendar!.dateTimeAt(draft.gameClockMs()),
        assertDraft: draft => this.scripts.engine.assertDraft(draft)})
      const sourceTransferOptions:AuthorityWholeItemTransferOptions={ ownership: this.ownership, lifecycle: this.items,
        insertionHost: (id, recipient, draft) => this.nativeContainerInventory?.nativeItemInsertionHost(id, recipient, draft) ??
          this.merchantInventoryHost!.nativeItemInsertionHost(id, recipient, draft),
        checkNpcInsertion:(id,recipient,draft)=>{
          if(recipient===this.#nativeTargetGoldGrid?.actorId)return this.#nativeTargetGoldGrid.checkOrdinaryInsertion(id,draft)
          if(!this.#npcEquipment)throw new Error('NPC insertion requires its actual declared Source equipment owner')
          const effect=this.#npcPickupCallback(draft,id,recipient,'get4')
          const result=effect?this.#observeNpcPickup(effect,()=>checkAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment!,id,recipient,draft)):
            checkAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment,id,recipient,draft)
          if(effect){effect.record.code=result.code;effect.record.location=result.code===0?result.inventoryLocation:null;effect.record.stage=result.code===0?'checked':'refused'}
          return result
        },
        reviewNpcInsertion:(phase,id,recipient,location,draft)=>{
          if(recipient===this.#nativeTargetGoldGrid?.actorId){this.#nativeTargetGoldGrid.reviewOrdinaryInsertion(phase,id,location,draft);return}
          if(!this.#npcEquipment)throw new Error('NPC insertion completion requires its actual Source equipment owner')
          const effect=this.#npcPickupCallback(draft,id,recipient,phase==='before'?'checked':'before-link')
          if(effect){npcPlanningCheck(effect.record.location===location,'pickup native insertion location changed');this.#observeNpcPickup(effect,()=>reviewAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment!,phase,id,recipient,location,draft));effect.record.stage=phase==='before'?'before-link':'linked'}
          else reviewAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment,phase,id,recipient,location,draft)
        },
        completeNpcInsertion:(id,recipient,location,draft)=>{
          if(recipient===this.#nativeTargetGoldGrid?.actorId){this.#nativeTargetGoldGrid.completeOrdinaryInsertion(id,location,draft);return}
          if(!this.#npcEquipment)throw new Error('NPC insertion notification requires its actual Source equipment owner')
          const effect=this.#npcPickupCallback(draft,id,recipient,'wield')
          if(effect){npcPlanningCheck(effect.record.location===location,'pickup completion location changed');this.#observeNpcPickup(effect,()=>completeAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment!,id,recipient,location,draft));effect.record.stage='completed'}
          else completeAuthorityOriginalNpcEquipmentInsertion(this.#npcEquipment,id,recipient,location,draft)
        },
        invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
          const effect=this.#npcPickupCallback(draft,itemId,triggererId,point===4?'entered':'completed')
          if(effect)npcPlanningCheck((point===4||point===21)&&extraId===null,'pickup reached an unsupported native hook dispatch')
          const attachmentId = `${itemId}#${point}`, binding = effect?this.#observeNpcPickup(effect,()=>draft.attachmentBinding(attachmentId)):draft.attachmentBinding(attachmentId)
          // Re-check each REACHED live hook. A preflight-only no-hooks test
          // would miss bindings introduced during an earlier native callback.
          if(effect){npcPlanningCheck(binding===null||binding===undefined,'pickup reached a bound original script hook');effect.record.stage=point===4?'get4':'insert21';return true}
          return binding ? draft.invoke({ scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
            triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null }) : true
        }, stageNpcCheckWield: (id, draft) => {
          const current=this.#npcPickupExecuting,effect=current?this.#npcPickupCallback(draft,current.record.itemId,id,'linked'):null
          if(effect){this.#observeNpcPickup(effect,()=>this.originalSocial!.stageNpcCheckWield(id,draft));effect.record.stage='wield'}
          else {this.originalSocial!.stageNpcCheckWield(id,draft);if(id===this.#nativeTargetGoldGrid?.actorId)this.#nativeTargetGoldGrid.markOrdinaryCheckWield(draft)}
        },
        cancelDecay: (id, draft) => {
          const current=this.#npcPickupExecuting,effect=current?this.#npcPickupCallback(draft,id,current.record.actorId,'insert21'):null
          if(effect){this.#observeNpcPickup(effect,()=>this.itemDecay!.cancel(id,draft));effect.record.stage='done'}
          else this.itemDecay!.cancel(id,draft)
        },
        scheduleDecay: (id, delay, draft) => {this.itemDecay!.schedule(id, delay, draft)},
        ...(capturedFixedKeys ? { finalizeKeyInsertion: (id: string, recipient: string, draft: ScriptTransactionDraft) =>
          this.merchantInventoryHost!.assertKeyInsertionFinalizerNoop(id, recipient, draft) } : {}),
      }
      this.nativeItemTransfers=new AuthorityWholeItemTransfer(sourceTransferOptions)
      this.#npcPickupTransfer=Object.freeze({owner:this.nativeItemTransfers,options:sourceTransferOptions,
        callbacks:Object.freeze(Object.entries(sourceTransferOptions).map(([key,value])=>Object.freeze([key,value] as const)))})
      this.namedItemTransfers = new AuthorityNamedItemTransfers(this.ownership, this.nativeItemTransfers, this.itemTransactions)
      this.stockGeneration = new AuthorityOriginalStockGeneration({ content: this.merchantInventoryContent!, catalog: this.inventoryRecipeContent!,
        host: this.merchantInventoryHost, ownership: this.ownership, gold: this.gold!, itemBirths: this.itemBirths,
        lifecycle: this.items, nativeTransfers: this.nativeItemTransfers,
        terrainAt: (mapId, location) => this.itemBirthTerrains!.terrainAt(mapId, location) })
    }
    if (this.itemBirths) {
      const templates=this.ammoBirthContent?[...this.inventoryRecipeContent!.templates,...this.ammoBirthContent.templates]:this.inventoryRecipeContent!.templates
      for(const template of templates){
        const declaration = nativeItemTemplateDeclaration(template.sourceRaw)
        this.nativeItemDefinitions.push(declaration); this.nativeItemTemplateHashes.set(template.prototypeId, declaration.templateHash)
      }
    }
    if (this.merchantInventoryHost) for (const source of this.merchantInventoryContent!.fixedItems) {
      if (source.type !== 'Gold' && !this.merchantInventoryHost.reviewNativeItem(this.ownership.items.get(source.sourceId)!.entity)) continue
      const declaration = nativeItemTemplateDeclaration(source.raw)
      this.nativeItemDefinitions.push(declaration); this.nativeFixedTemplateHashes.set(source.sourceId, declaration.templateHash)
    }
    if (this.potionInventory) for (const source of this.potionContent!.items) {
      this.potionInventory.assertCurrent(source.id)
      const declaration = nativeItemTemplateDeclaration(source.template.sourceRaw)
      if (!this.nativeItemDefinitions.some(value => value.templateHash === declaration.templateHash)) this.nativeItemDefinitions.push(declaration)
      this.nativeFixedTemplateHashes.set(source.id, declaration.templateHash)
    }
    if (startup && this.gold) {
      const declaration = nativeItemTemplateDeclaration(startup.templates.gold.raw)
      this.nativeItemDefinitions.push(declaration); this.nativeGoldTemplateHash = declaration.templateHash
      if (starterMarker) this.nativeFixedTemplateHashes.set(starterMarker.goldId, declaration.templateHash)
    }
    this.nativeItemDiagnosticAudience = null
    if (this.containerBirthContent) {
      const declaration = nativeContainerTemplateDeclaration(this.containerBirthContent.template.sourceRaw)
      this.nativeContainerDefinitions.push(declaration); this.nativeContainerTemplateHash = declaration.templateHash
    }
    if (this.bloodBirthContent) {
      const declaration = nativeBloodTemplateDeclaration(this.bloodBirthContent.template.sourceRaw,readOriginalBloodArtFrame(this.bloodBirthContent,(this.bloodBirthContent.template.sourceRaw.Visual as {classes:{current:{rawId:number}}}).classes.current.rawId).framesPerRotation)
      this.nativeBloodDefinitions.push(declaration); this.nativeBloodTemplateHash = declaration.templateHash
    }
    const scriptBindings = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptBindings.json', 4 * 1024 * 1024)
    const scriptModule = await loadOptionalRules(this.assetLoader, dataPath, 'rules/ScriptModule.json', 16384)
    const actorMetadataDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalActorMetadata.json', 65536)
    let actorMetadataNpcIds: readonly string[] | undefined
    if (actorMetadataDocument !== null) {
      if (!originalContent || !exactKeys(actorMetadataDocument, ['format', 'version', 'npcIds']) ||
        actorMetadataDocument.format !== 'openarcanum-original-actor-metadata' || actorMetadataDocument.version !== 1 ||
        !Array.isArray(actorMetadataDocument.npcIds) || actorMetadataDocument.npcIds.length > 4096 ||
        actorMetadataDocument.npcIds.some(id => typeof id !== 'string' || id.length === 0 || id.length > 1024) ||
        new Set(actorMetadataDocument.npcIds).size !== actorMetadataDocument.npcIds.length)
        throw new Error('Original actor metadata requires a reviewed source catalog and explicit unique NPC roster')
      actorMetadataNpcIds = Object.freeze([...actorMetadataDocument.npcIds]) as readonly string[]
    }
    if(this.options.npcAgenda){
      if(!this.originalActorMetadata&&(actorMetadataNpcIds?.length??0)===0)throw new Error('Source NPC agendas require original actor metadata')
      this.#npcAgendaBootstrap=Object.freeze(Object.create(null)) as object
      Reflect.apply(npcAgendaBootstrapSet,npcAgendaBootstraps,[this.#npcAgendaBootstrap,new npcAgendaWeakRef(this)])
    }
    const standaloneResourceDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalSourceResources.json', 16384)
    const meetingSocial=this.originalSocial
    let dialogueSessionOwner:OriginalConversations|null=null
    let scrollDistanceScope:Readonly<{world:HeadlessWorld;actor:ActorEntity;scripts:AuthorityScripts;engine:ScriptEngine;resources:AuthorityResources;progression:CharacterProgression}>|null=null
    this.scripts = await AuthorityScripts.load({ map: this.map, player: this.player, dataPath,
      scrollDistance:{read:draft=>{
        const scope=scrollDistanceScope,map=this.map,mapEpoch=this.mapEpoch,scriptEpoch=this.scriptEpoch
        const review=()=>{
          if(!scope||scrollDistanceScope!==scope||this.stopped||this.worldFault||this.world!==scope.world||this.player!==scope.actor||this.scripts!==scope.scripts||this.scripts.engine!==scope.engine||this.resources!==scope.resources||this.progression!==scope.progression||this.map!==map||scope.actor.map!==map||this.mapEpoch!==mapEpoch||this.scriptEpoch!==scriptEpoch)
            throw Error('Original scroll distance requires its current controlled World/Script/Resource tuple')
        }
        review();if(!scope)throw Error('Original scroll-distance control is not initialized')
        ScriptEngine.prototype.assertDraft.call(scope.engine,draft)
        // Explicit modern authority control policy: this running world owns
        // its one canonical PC and enables the native control-distance rule.
        // Invocation player/triggerer and client viewport are not suppliers.
        const result=readOriginalScrollDistance({guard:body=>draft.guard(body),enabled:()=>{review();return 1},controlledObject:()=>{review();return scope.actor},
          perception:actor=>{review();if(actor!==scope.actor)throw Error('Original scroll-distance actor changed');const value=readAuthorityResourceSourcePcPerception(scope.resources,actor,draft);review();return value}})
        review();ScriptEngine.prototype.assertDraft.call(scope.engine,draft)
        draft.enlist({preflightApply:review,apply:review,rollback(){}})
        return result
      }},
      ...(this.#npcAgendaBootstrap?{npcAgendaBootstrap:this.#npcAgendaBootstrap}:{}),
      manifestPath: this.options.scriptManifestPath, bindings: scriptBindings, descriptor: scriptModule,
      initialFlags: this.options.initialScriptFlags,
      ...(this.options.nativeCombat?{portalFrames:{togglePortal:(id:string,draft:ScriptTransactionDraft)=>{
        const world=this.sourceSpellWorld,scripts=this.scripts
        if(this.stopped||this.worldFault||!world||!scripts)throw new Error('Script Portal frames require the live Source world')
        const module=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
        module.toggleAuthorityOriginalScriptPortalFrames(world,scripts,id,draft)
        if(this.sourceSpellWorld!==world||this.scripts!==scripts||this.stopped||this.worldFault)throw new Error('Script Portal world changed during toggle')
      }}}:{}),
      ...(this.#floatingSpeechConfig?{floatingSpeech:{floatLine:(request:ScriptFloatingSpeechRequest)=>this.prepareOriginalFloatingSpeech(request)}}:{}),
      ...((this.options.npcRun?.profile==='selected-source-lukan-scripted-run-v1'||this.options.npcRun?.profile==='source-critter-scripted-movement-v1')?{queuedMovement:{runTo:(id:string|null,first:number,second:number,draft:ScriptTransactionDraft)=>{
        const host=this.#npcScriptMovement
        if(!host)throw new Error('Original queued RunTo Source host is not initialized')
        runAuthorityOriginalNpcScriptMovement(host,id,first,second,draft)
      }}}:{}),
      ...(meetingSocial?{metBefore:(leftId:string|null,rightId:string|null,draft:ScriptTransactionDraft)=>{
        if(this.stopped||this.worldFault||this.originalSocial!==meetingSocial)throw new Error('Original meeting memory requires its live Social owner')
        const result=nativeMeetingRead.call(meetingSocial,leftId,rightId,draft)
        if(this.stopped||this.worldFault||this.originalSocial!==meetingSocial)throw new Error('Original meeting Social owner changed during read')
        return result
      }}:{}),
      ...(meetingSocial&&originalContent?{dialogueState:{
        npcInterlocutor:(id:string,draft:ScriptTransactionDraft)=>{
          const review=()=>{if(this.stopped||this.worldFault||this.originalSocial!==meetingSocial)throw new Error('Original NPC dialogue state requires its live Social owner')}
          review()
          const result=nativeInterlocutorRead.call(meetingSocial,id,draft)
          review();draft.enlist({preflightApply:review,apply(){},rollback(){}})
          return result
        },
        applicationState:(_id:string,draft:ScriptTransactionDraft)=>{
          const owner=dialogueSessionOwner
          const review=()=>{if(this.stopped||this.worldFault||!owner||this.originalConversations!==owner||this.originalSocial!==meetingSocial)throw new Error('Original application dialogue state requires its live session owner')}
          review();if(!owner)throw new Error('Original application dialogue session is unavailable')
          const result=nativeApplicationDialogueRead.call(owner,draft)
          review();draft.enlist({preflightApply:review,apply(){},rollback(){}})
          return result
        },
      }}:{}),
      // Vicinity selection reads the genuine Source registry/ground order. It
      // does not require a reputation/standpoint mutation roster. The provider
      // is bound after ground-order startup and refuses unsupported worlds.
      select: (selector, invocation, draft) => {
        if (!this.originalNearbyActors) throw new Error('Original nearby actor queries are not initialized')
        return AuthorityOriginalNearbyActors.prototype.select.call(this.originalNearbyActors, selector, invocation, draft)
      },
      ...(actorMetadataNpcIds ? {actorMetadata: {
        hasReputation: (id: string, reputationId: number, draft: ScriptTransactionDraft) => {
          if (!this.originalActorMetadata) throw new Error('Original actor metadata is not initialized')
          return AuthorityOriginalActorMetadata.prototype.hasReputation.call(this.originalActorMetadata, id, reputationId, draft)
        },
        setStandpoint: (id: string, kind: 'day' | 'night', first: number, second: number, draft: ScriptTransactionDraft) => {
          if (!this.originalActorMetadata) throw new Error('Original actor metadata is not initialized')
          AuthorityOriginalActorMetadata.prototype.setStandpoint.call(this.originalActorMetadata, id, kind, first, second, draft)
        },
      }} : {}),
      ...(this.merchantInventoryHost || this.potionContent || standaloneResourceDocument != null || npcHealingModule ? { randomProfile: 'original-lcg15-v1' as const } : {}),
      ...(this.merchantInventoryHost ? { critterConditions: {
        isDead: (id: string, draft: ScriptTransactionDraft) => {
          if (!this.stockRefresh) throw new Error('Original critter conditions require reviewed source services')
          return this.stockRefresh.readTalkConditions(id, draft).dead
        },
        hasSurrendered: (id: string, draft: ScriptTransactionDraft) => {
          if (!this.stockRefresh) throw new Error('Original critter conditions require reviewed source services')
          return this.stockRefresh.readTalkConditions(id, draft).surrendered
        },
      } } : {}),
      items: this.items,
      resources: {
        read: (id, draft) => {
          if (!this.combat) throw new Error('Authoritative resources are not initialized')
          return this.combat.readResources(id, draft)
        },
        healHp: (id, amount, draft) => {
          const npc=id===null?undefined:this.#sourceNpcScriptDamage.get(id)
          if(npc){sourceAttackFactoryApply(sourceNpcHealHp,npc,[id,amount,draft]);return}
          if(this.#nativeNpcDamage&&id===this.#nativeNpcDamageOwners?.actor.sourcePath){healAuthorityNativeNpcHp(this.#nativeNpcDamage,id,amount,draft);return}
          if (!this.combat) throw new Error('Authoritative resources are not initialized')
          this.combat.healHp(id, amount, draft)
        },
        healFatigue: (id, amount, draft) => {
          if (!this.combat) throw new Error('Authoritative resources are not initialized')
          this.combat.healFatigue(id, amount, draft)
        },
        damage: (id, amount, type, draft, invocation) => {
          const npc=id===null?undefined:this.#sourceNpcScriptDamage.get(id)
          if(npc){sourceAttackFactoryApply(sourceNpcDamage,npc,[id,amount,type,draft,invocation]);return}
          if (!this.#sourcePcScriptDamage) throw new Error('Original Source PC damage requires its initialized source coordinator')
          this.#sourcePcScriptDamage.damage(id, amount, type, draft, invocation)
        },
      },
      ...(this.soundSchemes?{soundSchemes:{select:(music:number,ambient:number,draft:ScriptTransactionDraft)=>{const id=this.soundSchemes!.select(music,ambient,draft);if(!this.calendar&&this.soundSchemes!.catalog.schemes.some(s=>[music,ambient].includes(s.id)&&s.tracks.some(t=>t.timeStart!==0||t.timeEnd!==23)))throw new Error('Timed sound schemes require the original campaign calendar');return id}}}:{}),
      ...(this.expertiseContent?{critterEffects:{
        add:(id:string|null,effect:number,cause:number,draft:ScriptTransactionDraft)=>{if(!this.#expertiseEffects)throw new Error('Expertise owner unavailable');this.#expertiseEffects.add(id,effect,cause,draft)},
        remove:(id:string|null,effect:number,draft:ScriptTransactionDraft)=>{if(!this.#expertiseEffects)throw new Error('Expertise owner unavailable');this.#expertiseEffects.remove(id,effect,draft)},
        expertise:(id:string|null,discipline:number,draft:ScriptTransactionDraft)=>{if(!this.#expertiseEffects)throw new Error('Expertise owner unavailable');return this.#expertiseEffects.expertise(id,discipline,draft)},
      }}:{}),
      ...(magicTechRules || this.originalCampaign || this.expertiseContent ? {
        stats: {read: (id: string | null, statId: number, draft: ScriptTransactionDraft) => {
          if((statId===0||statId===4)&&this.#expertiseEffects)return this.#expertiseEffects.stat(id,statId,draft)
          if (statId === 19 && this.originalCampaign && this.originalSocial && id === this.player.id) return this.originalSocial.readReviewedAlignment(draft)
          if (statId === 20 && this.originalCampaign && this.originalSocial && id === this.player.id) return this.originalSocial.readReviewedFatePoints(draft)
          if (!this.magicTech) throw new Error('Authoritative magick/technology is not initialized')
          return this.magicTech.readStat(id, statId, draft)
        }},
      } : {}),
      ...(magicTechRules ? {
        itemPower: {effectiveness: (itemId: string | null, targetId: string | null, draft: ScriptTransactionDraft) => {
          if (!this.magicTech) throw new Error('Authoritative magick/technology is not initialized')
          return this.magicTech.effectiveness(itemId, targetId, draft)
        }},
      } : {}),
      ...(this.eyeCandyContent ? {eyeCandy: {play: (id: string | null, definitionId: number, draft: ScriptTransactionDraft) => {
        if (!this.scriptEyeCandy) throw new Error('Authoritative script EyeCandy is not initialized')
        this.scriptEyeCandy.play(id, definitionId, draft)
      }}} : {}),
      ...(this.containerBirths ? { containers: { create: (basicPrototypeId: number, mapId: string, location: readonly [number, number], draft: ScriptTransactionDraft) => {
        this.inventoryRecipePrototypes!.assertCurrent()
        return this.containerBirths!.create(basicPrototypeId, mapId, [...location], draft)
      } } } : {}),
      ...(this.itemBirths?{newspapers:{create:(articleId:number,mapId:string,location:readonly[number,number],draft:ScriptTransactionDraft)=>{
        this.inventoryRecipePrototypes!.assertCurrent()
        return this.itemBirths!.createNewspaper(articleId,mapId,[...location],draft)
      }}}:{}),
      written:{prepare:(kind,row,id,draft)=>this.prepareWrittenPresentation(kind,row,id,draft),
        setStart:(id,row,draft)=>{if(!this.#writtenStarts)throw new Error('Original Written field owner unavailable');this.#writtenStarts.set(id,row,draft)},
        readStart:(id,draft)=>{if(!this.#writtenStarts)throw new Error('Original Written field owner unavailable');return this.#writtenStarts.read(id,draft)}},
      ...(this.namedItemTransfers ? { itemTransfers: this.namedItemTransfers } : {}),
      ...(this.gold ? { currency: this.gold } : {}),
      ammunition: {
        amount: (id, type, draft) => {
          if(!this.ammunition)throw Object.assign(new Error('Authoritative ammunition is unavailable'),{code:'UNSUPPORTED_OPERATION'})
          return this.ammunition.amount(id,type,draft)
        },
        consume: (weaponId, actorId, count, discardAll, draft, invocation) => {
          if(!this.ammunition)throw Object.assign(new Error('Authoritative ammunition is unavailable'),{code:'UNSUPPORTED_OPERATION'})
          return this.ammunition.consume(weaponId,actorId,count,discardAll,draft,invocation)
        },
        transfer: (fromId, toId, amount, type, draft, invocation) => {
          if(!this.ammunition)throw Object.assign(new Error('Authoritative ammunition is unavailable'),{code:'UNSUPPORTED_OPERATION'})
          return this.ammunition.transfer(fromId,toId,amount,type,draft,invocation)
        },
      }, itemAttachmentSlot: (object, point, draft) => this.itemBirths?.attachmentSlot(object, point, draft, this.#itemSlotRestoreUniverse ?? undefined) ?? null, itemObject: (id, draft) => {
        const activeContainer = this.containerBirths?.isActive(id, draft)
        if (activeContainer === false) return null
        if (activeContainer === true) {
          const owner = this.ownership.inventoryOwnerRecord(id, draft)
          if (!owner || owner.entity.base.type !== 'Container') throw new Error('Active script Container has no authoritative owner')
          const entity = owner.entity
          return { id, type: 'Container', prototype: entity.base.prototype, mapId: authorityMapId(entity.map)!, location: position(entity) }
        }
        if (this.itemBirths?.isActive(id, draft) === false) return null
        const view = this.ownership.itemView(id, draft)
        return view ? { id, type: view.entity.base.type, prototype: view.entity.base.prototype,
          ...(view.map.id ? { mapId: view.map.id } : {}), location: view.location } : null
      },
      ...(this.originalCampaign ? { campaign: this.campaignService() } : {}),
      ...(originalContent ? { party: { leaderId: (id: string) => this.originalConversations ? this.originalConversations.leaderId(id) : this.originalSocial!.leaderId(id),
        isJilted: (id: string) => this.originalConversations ? this.originalConversations.isJilted(id) : this.originalSocial!.isJilted(id) },
        prepareDialogues: (requests, draft) => { if (!this.originalConversations || !draft) throw new Error('Original dialogue service is unavailable'); return this.originalConversations.prepareDialogues(requests, draft) } } : {}),
      prepareTeleports: (writes, objects, draft) => {
        // Refuse before physical placement, including scheduled hooks and
        // position callbacks after an accepted logical crossing.
        if (this.options.pcMotion && writes.some(write => write.targetId === ACTOR_ID))
          throw new Error('Controlled source PC Walk does not support travel or teleport')
        if (!this.travel) throw new Error('Teleport requires a declared travel world')
        const prepared = this.travel.prepareTeleports(writes, objects, draft)
        if (draft) this.referenceMoves.add(draft)
        return prepared
      }, stageObjectOff: (write, draft) => {
        if (!this.objectLights) return
        // Pickup captures the light fields at this exact point. A final Off
        // value cannot replace the order of transitions around that capture.
        this.objectLightFlags.set(draft, [...(this.objectLightFlags.get(draft) ?? []),
          {targetId: write.targetId, off: write.off, afterItems: this.ownership.itemSpatialPlan(draft).operations.length,afterBodies:this.#npcDestruction?.operationCount(draft)??0}])
      }, dispatchHostEvent: (event, draft) => {
        if(event.kind==='original-spell'){
          if(event.mode!==1&&event.mode!==2||!this.originalSpellCasting)throw Error('Original spell expiry requires its actual component runtime owner')
          dispatchAuthorityOriginalTimedInterrupt(this.originalSpellCasting,event,draft);return
        }
        if (event.kind === 'original-newspaper') {
          if (!this.originalNewspapers) throw new Error('Original newspaper publication requires its world-owned source service')
          this.originalNewspapers.dispatch(event, draft); return
        }
        if (event.kind === 'original-object-lock') {
          if (!this.sourceObjectLocks) throw new Error('Original Lock21 requires its initialized world lock and current-ART owners')
          this.sourceObjectLocks.dispatch(event, draft); return
        }
        if(event.kind==='original-fatigue'){
          if(this.#nativeRunningFatigue&&event.holderId===this.#nativeRunningFatigueOwners?.actor.sourcePath){sourceAttackFactoryApply(nativeRunningFatigueRecover,this.#nativeRunningFatigue,[event,draft]);return}
          if(this.#nativeNpcDamage&&event.holderId===this.#nativeNpcDamageOwners?.actor.sourcePath){sourceAttackFactoryApply(nativeNpcFatigueRecover,this.#nativeNpcDamage,[event,draft]);return}
          const npc=this.#sourceNpcScriptDamage.get(event.holderId)
          if(npc){sourceAttackFactoryApply(sourceNpcFatigueRecover,npc,[event,draft]);return}
          if(!this.#sourcePcScriptDamage)throw new Error('Original Fatigue requires its initialized Source PC coordinator')
          sourceAttackFactoryApply(sourcePcFatigueRecover,this.#sourcePcScriptDamage,[event,draft]);return
        }
        if (event.kind === 'original-resting') {
          this.scripts.engine.assertDraft(draft)
          if(this.#nativeRunningFatigue&&event.holderId===this.#nativeRunningFatigueOwners?.actor.sourcePath){sourceAttackFactoryApply(nativeRunningRestingRecover,this.#nativeRunningFatigue,[event,draft]);return}
          if(this.#nativeNpcDamage&&event.holderId===this.#nativeNpcDamageOwners?.actor.sourcePath){sourceAttackFactoryApply(nativeNpcRestingRecover,this.#nativeNpcDamage,[event,draft]);return}
          const npc=this.#sourceNpcScriptDamage.get(event.holderId)
          if(npc){sourceAttackFactoryApply(sourceNpcRestingRecover,npc,[event,draft]);return}
          if (!this.calendar || event.holderId !== this.player.id || this.player.id !== '0' || this.player.base.type !== 'Pc' ||
              readAuthorityResourceActor(this.resources,this.player).profile !== 'original-pc64') throw new Error('Original Resting requires the actual Source PC64')
          // Native 0045EA00 consumes a PC event without regeneration, RNG or
          // another enqueue. NPC regeneration remains outside this slice.
          return
        }
        if(event.kind==='original-corpse-decay'){if(this.#pcCorpse&&event.holderId===this.player.id){this.#pcCorpse.dispatch(event,draft);return}if(this.#npcCorpse&&event.holderId===this.#nativeNpcDamageOwners?.actor.sourcePath){this.#npcCorpse.dispatch(event,draft);return}if(!this.sourceSpellWorld)throw Error('Type24 requires its actual Source lifecycle owner');dispatchAuthorityOriginalBloodDecay(this.sourceSpellWorld,event,draft);return}
        if(event.kind==='original-combat-focus'){if(!this.sourceSpellWorld)throw Error('Type26 requires its actual NPC death lifecycle owner');dispatchAuthorityOriginalNpcCombatFocus(this.sourceSpellWorld,event,draft);return}
        if (event.kind === 'original-item-decay') {
          if (!this.itemDecay) throw new Error('Original item decay requires its initialized source service')
          this.itemDecay.dispatch(event, draft); return
        }
        if (!this.stockRefresh) throw new Error('Original stock refresh requires its reviewed source services')
        this.stockRefresh.dispatch(event, draft, { scriptId: 'engine:original-stock-refresh', attacheeId: event.holderId, triggererId: this.player.id, playerId: this.player.id })
      }, discardHostEvent:(event,draft)=>{
        if(event.kind==='original-combat-focus'){
          if(!this.sourceSpellWorld)throw Error('Discarded type26 requires its actual NPC corpse owner')
          discardAuthorityOriginalNpcCombatFocus(this.sourceSpellWorld,event,draft);return
        }
        if(event.kind==='original-corpse-decay'){
          if(!this.sourceSpellWorld)throw Error('Discarded type24 requires its actual Source lifecycle owner')
          discardAuthorityOriginalBloodDecay(this.sourceSpellWorld,event,draft)
        }
      }, finalizeDraft: draft => {
        if(!this.#fatigueQueueRestorePending){
          if(this.originalSpellRuns)validateAuthorityOriginalSpellTimerQueue(this.originalSpellRuns,draft)
          else if(readScriptFinalizingSpellEvents(this.scripts.engine,draft).length)throw Error('Original spell timer requires its actual run lifetime owner')
        }
        if(this.#bloodQueueRestore){
          const scope=this.#bloodQueueRestore
          if(!this.#fatigueQueueRestorePending||!this.#nativeCombatRuntime||this.#nativeCombatRuntime.world!==this.sourceSpellWorld)throw new Error('Blood queue restore requires its actual attachment-registration scope')
          assertScriptFinalizingDraft(this.scripts.engine,draft)
          if(Boolean(scope.body)!==(scope.image.bloodBodies!==null))throw new Error('Blood queue restore body presence differs')
          if(scope.body){
            if(!this.bloodBirths||!scope.registration||!scope.image.bloodBodies)throw new Error('Blood queue restore requires its actual factory and registration')
            const actual=readAuthorityBloodRestoreImage(this.bloodBirths,scope.body.lineage,this.world.entityManager as unknown as Manager,scope.registration.entityRegistry)
            if(JSON.stringify(actual)!==JSON.stringify(readOriginalBloodBodiesCheckpoint(scope.image.bloodBodies)))throw new Error('Blood queue restore body image differs')
          }
          this.#validateNativeBloodEvents(scope.image,readScriptFinalizingCorpseDecayEvents(this.scripts.engine,draft),scope.pcCorpse!==null)
          this.#validateNativeNpcDeathEvents(scope.image,readScriptFinalizingCorpseDecayEvents(this.scripts.engine,draft),readScriptFinalizingCombatFocusEvents(this.scripts.engine,draft),scope.npcCorpse!==null)
          if(this.#bloodQueueRestore!==scope)throw new Error('Blood queue restore scope changed')
        }else if(this.sourceSpellWorld)validateAuthorityOriginalBloodDecayQueue(this.sourceSpellWorld,draft)
        else if(readScriptFinalizingCorpseDecayEvents(this.scripts.engine,draft).length)throw Error('Type24 requires its actual Source lifecycle owner')
        // Every type26 must join the actual NPC death owner and its exact request.
        if(this.#bloodQueueRestore){ /* Saved queue joins its prepared Resource/Source owners in the same restore. */ }
        else if(this.sourceSpellWorld)validateAuthorityOriginalNpcDeathQueues(this.sourceSpellWorld,draft)
        else if(readScriptFinalizingCombatFocusEvents(this.scripts.engine,draft).length)throw Error('Type26 requires its actual NPC death lifecycle owner')
        if (!this.sourceObjectLocks && readScriptFinalizingObjectLockEvents(this.scripts.engine, draft).length)
          throw new Error('Lock21 requires its initialized world lock and current-ART owners')
        const fatigueEvents=readScriptFinalizingFatigueEvents(this.scripts.engine,draft)
        // A whole-checkpoint restore pairs this Script candidate with its
        // prepared SAVED Resource candidate below. Comparing its timers with
        // current live injuries would reject a valid cold load or rewind.
        // Only the private synchronous outer restore window defers this check.
        if(!this.#fatigueQueueRestorePending){
          this.#validateFatigueEvents(fatigueEvents,actor=>readAuthorityResourceFinalizingActor(this.resources,actor,draft))
          this.#validateRestingEvents(readScriptFinalizingRestingEvents(this.scripts.engine,draft),actor=>readAuthorityResourceFinalizingActor(this.resources,actor,draft))
        }
        this.inventoryRecipePrototypes?.assertCurrent()
        this.itemTransactions?.finalizeDraft(draft); this.ownership.finalizeDraft(draft); this.originalSocial?.finalizeDraft(draft); this.originalCampaign?.finalizeDraft(draft); this.originalNewspapers?.validateFinalizingQueue(draft); this.progression.finalizeDraft(draft); this.combat?.finalizeDraft(draft); this.magicTech?.finalizeDraft(draft); this.finalizePartyDraft(draft)
        this.ownedSpellLights?.finalizeDraft(draft)
        this.originalActorMetadata?.finalizeDraft(draft)
      }, prepareFinalizedWorld: (draft, context) => {
        // Checkpoint restoration owns one outer candidate spanning every birth
        // host; an inner script restore must not install a partial roster.
        const moved = this.referenceMoves.delete(draft)
        const moves = this.spatialMoves.get(draft) ?? []
        this.spatialMoves.delete(draft)
        const lightFlags = this.objectLightFlags.get(draft) ?? []
        this.objectLightFlags.delete(draft)
        if (!this.liveReferences || context.restoring) return
        const pcWork = this.options.pcMotion && this.sourceSpellWorld ? pcWorldFinalizer.call(this.sourceSpellWorld, draft) as ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']> : undefined
        let npcWork: PreparedNpcMovementWorld | undefined
        let actorWork: PreparedAuthorityOriginalActorAnimation | undefined
        const finish = (common?: PreparedAuthoritySpatialMoves, actorIncluded = false, healingRegistration?: ReturnType<Manager['prepareStagedEntities']>, projectileActor?:PreparedAuthorityOriginalActorAnimation): PreparedAuthoritySpatialMoves | undefined => {
          let core: PreparedAuthoritySpatialMoves | undefined,healingWork:PreparedAuthoritySpatialMoves|undefined,healingBody:PreparedAuthoritySpatialMoves|undefined
          try {
            // Physical/registration preparation may still read the genuine
            // candidate clock. Seal the common plan only after it has finished.
            core = this.sourceSpellWorld ? prepareAuthorityOriginalAnimationFinalizedWorld(this.sourceSpellWorld, draft,projectileActor) : undefined
            healingWork=this.#npcHealingQueue?.prepareFinalizedWorld(draft)
            healingBody=this.#prepareNpcHealingBody(draft,healingRegistration)
            if(core&&healingWork||healingBody&&!healingWork)throw new Error('Standalone healing lost its exclusive common/body finalization')
            if (!core && !healingWork && !healingBody && (!actorWork || actorIncluded)) return common
            // H installs after the genuine common Reference world and undoes
            // before it. Its full preflight still runs on the before-world.
            // Other Core ordering is unchanged; its word helper contains Actor.
            // An inner composer discards its children immediately after undo.
            // Source's common tail must instead wait for this HOST receipt's
            // discard, after Engine has rewound earlier physical participants.
            let tail = common, published = false
            const releaseTail = () => {if (tail) {tail.discard(); tail = undefined}},
              currentTail = () => {if (!tail) throw new Error('Finalized Source tail expired'); return tail},
              deferred = common ? Object.freeze({rollbackBarrier: true,
                preflightApply: () => currentTail().preflightApply(), apply: () => currentTail().apply(),
                preflightRollback: () => currentTail().preflightRollback(), rollback: () => currentTail().rollback(),
                publish: () => {try {currentTail().publish()} finally {published = true}},
                discard: () => {if (published) releaseTail()}}) : undefined,
              joined = prepareAuthorityWorldCommit([
                ...(healingWork&&deferred?[deferred]:[]),...(core ? [core] : []),...(healingWork?[healingWork]:[]),...(healingBody?[healingBody]:[]),
                ...(!actorIncluded && actorWork ? [actorWork] : []), ...(!healingWork&&deferred ? [deferred] : [])
              ], failure => {this.worldFault = failure})
            return this.guardPcWalkPublication(Object.freeze({rollbackBarrier: true,
              preflightApply: () => joined.preflightApply(), apply: () => joined.apply(),
              preflightRollback: () => joined.preflightRollback(), rollback: () => joined.rollback(),
              publish: () => joined.publish(), discard: () => {joined.discard(); releaseTail()}}))
          } catch (error) {
            const failures: unknown[] = [error]
            for (const work of [common,healingBody,healingWork,core]) try {work?.discard()} catch (cleanup) {failures.push(cleanup)}
            if (failures.length > 1) throw new AggregateError(failures, 'Shared animation world preparation cleanup failed')
            throw error
          }
        }
        try {
          const destructionFrame=this.#npcDestruction?.frame(draft)
          actorWork = this.actorAnimationAssets.length && this.sourceSpellWorld ? actorAnimationFinalizer.call(this.sourceSpellWorld,draft) : undefined
          npcWork = this.options.npcMotion && this.sourceSpellWorld ? npcWorldFinalizer.call(this.sourceSpellWorld, draft) : undefined
          const value = this.itemTransactions?.finalCandidate(draft)
          const pcCorpseFrame=this.#pcCorpse?.frame(draft),npcCorpseFrame=this.#npcCorpse?.frame(draft),corpseFrame=pcCorpseFrame??npcCorpseFrame
          if(pcCorpseFrame&&npcCorpseFrame)throw Error('Concurrent corpse retirement requires its complete combined Source frame')
          const spellOperations = this.originalSpellRuns?.hasDraftOperations(draft) ?? false,
            spellCaptures = this.originalSpellRuns?.captures(draft)
          const overlayLightOperations = this.objectLights?.hasOverlayLightOperations(draft) ?? false
          const overlayWordOperations = this.eyeCandyPool?.hasCurrentWordOperations(draft) ?? false
          // Off/Destroyed and ordinary pose reads remain live properties. A
          // clock-only tick cannot change allocation/activation or map membership.
          const plan = this.ownership.itemSpatialPlan(draft)
          const projectileRegistration=this.sourceSpellWorld&&this.itemTransactions?prepareAuthorityOriginalProjectileRegistration(this.sourceSpellWorld,draft,this.itemTransactions,value??null):undefined
          const projectilePlan=this.projectileBirths?readAuthorityProjectileWorldPlan(this.projectileBirths,draft,projectileRegistration?{world:this.sourceSpellWorld!,grant:projectileRegistration}:undefined):undefined
          if(projectileRegistration){
            if(!projectilePlan||!value||pcWork||npcWork||actorWork||moved||moves.length||plan.operations.length||plan.unavailable.length||lightFlags.length||spellOperations||spellCaptures||overlayWordOperations||hasAuthorityOriginalAttackPresentation(this.sourceSpellWorld!,draft))throw new Error('Native projectile registration requires its actual no-extra-presentation firing frame')
            return this.prepareNativeProjectileWorldCommit(draft,value,projectileRegistration,projectilePlan)
          }
          const bloodPlan=this.bloodBirths?readAuthorityBloodWorldPlan(this.bloodBirths,draft):undefined,constructorPlan=projectilePlan??bloodPlan
          if(constructorPlan&&(pcWork||npcWork||actorWork||moved||moves.length||plan.operations.length||plan.unavailable.length||lightFlags.length||spellOperations||spellCaptures||overlayLightOperations||overlayWordOperations))
            throw new Error('Object construction requires its separate quiescent world registration draft')
          const worldPlan=constructorPlan??plan
          if(destructionFrame){
            if(pcCorpseFrame||npcCorpseFrame||pcWork||npcWork||moved||moves.length||spellOperations||spellCaptures||plan.unavailable.length||this.sourceSpellWorld&&hasAuthorityOriginalAttackPresentation(this.sourceSpellWorld,draft))throw Error('Direct NPC destruction requires its complete native/item/body world frame')
            const candidate=value?readAuthorityItemFinalCandidate(value,this.itemTransactions!):undefined,
              universe=this.captureReferenceUniverse(value?{itemCandidate:{transactions:this.itemTransactions!,value}}:{}),registry=candidate?.entityRegistry??this.world.entityManager.entities as unknown as ReadonlyMap<string,Entity>
            let references:PreparedRuntimeReferences|undefined
            try{
              references=this.liveReferences.prepareUniverse(registry,universe,candidate?.registration)
              const operations:AuthorityItemSpatialOperation[]=[],body=destructionFrame.operations,indices=destructionFrame.operationIndices
              let at=0
              for(let i=0;i<=plan.operations.length;i++){
                while(at<body.length&&indices[at]===i){operations.push(body[at]!);at++}
                if(i<plan.operations.length)operations.push(plan.operations[i]!)
              }
              if(at!==body.length)throw Error('NPC destroy tape lost its actual inventory position')
              const lightFlagsAt=lightFlags.map(write=>{
                const actor=write.targetId===this.player.id?this.player:[...registry.values()].find(entity=>entity.sourcePath===write.targetId)
                if(!actor||!Number.isSafeInteger(write.afterBodies??0)||(write.afterBodies??0)<0||(write.afterBodies??0)>body.length)throw Error('NPC Off tape lost its actual object/body position')
                return {index:write.afterItems+(write.afterBodies??0),operation:{kind:'flags' as const,actor:actor as unknown as AuthorityEntity,flags:1,set:write.off}}
              })
              if(actorWork){const tape=actorAnimationPoseOperations.call(this.sourceSpellWorld!,draft,actorWork);if(tape.moves.length||tape.lights.length)throw Error('NPC destruction reached another Actor pose cleanup owner')}
              return finish(this.prepareReferenceWorldCommit(references,registry,{registration:candidate?.registration,npcDestruction:this.#npcDestruction!,sourceBeforeReferences:actorWork?[actorWork]:[],sourceBeforeDerived:[destructionFrame.physical],operations:Object.freeze(operations),lightFlagsAt,
                ...(value?{itemCandidate:{transactions:this.itemTransactions!,value,draft},ownershipFlags:readAuthorityItemFinalCandidateOwnershipFlags(value,this.itemTransactions!,{draft,engine:this.scripts.engine,ownership:this.ownership})}:{}),
                seedContext:value?{draft}:{},spellDraft:draft,links:this.spatialJournal!.prepare(Object.freeze(operations),{allocations:references.allocations,registry})}),true,candidate?.registration)
            }catch(error){references?.discard();universe.dispose();throw error}
          }
          if (actorWork?.wordOperations) {
            if (pcWork&&!pcWork.stationaryTurn&&!pcWork.stationaryCleanup || npcWork || value || moved || moves.length || plan.operations.length || plan.unavailable.length || lightFlags.length || spellOperations || spellCaptures)
              throw new Error('Actor rotation requires its separate native current-word frame')
            // An impact may interrupt the defender's turn in the projectile's
            // own pose frame. World joins the real actor receipt before the
            // single shared light/overlay candidate.
            if(this.sourceSpellWorld&&hasAuthorityOriginalAttackPresentation(this.sourceSpellWorld,draft)){
              if(pcWork)throw Error('Combined actor/PC turns cannot share an attack presentation')
              return finish(undefined,true,undefined,actorWork)
            }
            return finish(this.prepareActorAnimationWorldCommit(draft, actorWork, overlayLightOperations, overlayWordOperations,pcWork), true)
          }
          if(corpseFrame){
            if(value){if(pcCorpseFrame)this.scripts.joinPcCorpseSlots(this.#pcCorpse!,this.sourceSpellWorld!,draft,this.itemTransactions!,value);else this.scripts.joinNpcCorpseSlots(this.#npcCorpse!,this.sourceSpellWorld!,draft,this.itemTransactions!,value)}
            if(pcWork||npcWork||actorWork?.wordOperations||moved||moves.length||lightFlags.length||spellOperations||spellCaptures||plan.unavailable.length||this.sourceSpellWorld&&hasAuthorityOriginalAttackPresentation(this.sourceSpellWorld,draft))throw Error('Corpse cleanup requires its complete combined Source frame')
            const candidate=value?readAuthorityItemFinalCandidate(value,this.itemTransactions!):undefined,
              universe=this.captureReferenceUniverse(value?{itemCandidate:{transactions:this.itemTransactions!,value}}:{}),registry=candidate?.entityRegistry??this.world.entityManager.entities as unknown as ReadonlyMap<string,Entity>
            let references:PreparedRuntimeReferences|undefined
            try{
              references=this.liveReferences.prepareUniverse(registry,universe,candidate?.registration)
              const operations=Object.freeze([...plan.operations,...corpseFrame.operations])
              return finish(this.prepareReferenceWorldCommit(references,registry,{registration:candidate?.registration,sourceBeforeDerived:corpseFrame.physical?[corpseFrame.physical]:[],...(pcCorpseFrame?{pcCorpse:this.#pcCorpse!}:{npcCorpse:this.#npcCorpse!}),operations,
                ...(value?{itemCandidate:{transactions:this.itemTransactions!,value,draft},ownershipFlags:readAuthorityItemFinalCandidateOwnershipFlags(value,this.itemTransactions!,{draft,engine:this.scripts.engine,ownership:this.ownership})}:{}),
                seedContext:value?{draft}:{},spellDraft:draft,
                links:this.spatialJournal!.prepare(operations,{allocations:references.allocations,registry})}),false,candidate?.registration)
            }catch(error){references?.discard();universe.dispose();throw error}
          }
          if(this.sourceSpellWorld&&hasAuthorityOriginalAttackPresentation(this.sourceSpellWorld,draft)){
            if(pcWork||npcWork||actorWork?.wordOperations||value||moved||moves.length||plan.operations.length||plan.unavailable.length||lightFlags.length||spellOperations||spellCaptures)
              throw new Error('Native Attack word frame requires its exact unchanged-reference Source presentation composition')
            // An already-facing defender leaves a genuine Actor receipt with
            // no word invalidations. Join that control work normally; actual
            // word changes still use the exact combined tape branch above.
            return finish()
          }
          const pickupRequest=this.#prepareNpcPickupRequestRows(draft,npcWork,value,plan)
          if(pickupRequest){
            if(pcWork||moved||moves.length||lightFlags.length||spellOperations||spellCaptures)throw new Error('Original NPC pickup request requires its exact maintenance/common frame')
            return finish(this.prepareNpcPickupRequestWorldCommit(draft,pickupRequest,value!,plan))
          }
          const equipmentFlags=npcWork&&value&&this.#npcEquipment&&isAuthorityOriginalNpcEquipmentDraft(this.#npcEquipment,draft)&&
            npcWork.rows.every(row=>((row.equipmentFlagsOnly&&!row.route)||(row.controlRequestOnly&&this.#npcAgenda&&isAuthorityOriginalNpcAgendaDraft(this.#npcAgenda,draft)))&&row.queue&&!row.motion)&&!pcWork&&!moved&&!moves.length&&!lightFlags.length&&!spellOperations&&!spellCaptures&&!overlayLightOperations&&!overlayWordOperations
              ?npcWork.rows.flatMap(row=>[row.queue!,...(row.route?[row.route]:[])]):undefined
          const inventoryFlags=npcWork&&npcWork.rows.every(row=>row.inventoryFlagsOnly&&row.queue&&!row.route&&!row.motion)&&
            !pcWork&&!moved&&!moves.length&&!lightFlags.length&&!spellOperations&&!spellCaptures&&!overlayLightOperations&&!overlayWordOperations
              ?npcWork.rows.map(row=>row.queue!):undefined,
            nativeFlags=equipmentFlags??inventoryFlags
          const pickupEffect=this.#prepareNpcPickupEffectRows(draft,npcWork,value,plan)
          if(pickupEffect&&(pcWork||moved||moves.length||lightFlags.length||spellOperations||spellCaptures||overlayLightOperations||overlayWordOperations))
            throw new Error('Original NPC pickup effect requires its exact no-hooks inventory/common Queue frame')
          if (npcWork&&!nativeFlags&&!pickupEffect) {
            if (pcWork || value || moved || moves.length || plan.operations.length || plan.unavailable.length || lightFlags.length || spellOperations || spellCaptures)
              throw new Error('Source NPC motion requires its separate plain physical/word draft')
            for (const move of npcWork.rows.flatMap(row=>row.motion?.movementOperations??[])) if (!same([...move.from.location] as Position, [...move.to.location] as Position) && this.ai?.isReserved([...move.to.location] as Position))
              throw new Error('Source NPC crossing conflicts with a current AI reservation')
            return finish(this.prepareNpcMotionWorldCommit(draft, npcWork, overlayLightOperations, overlayWordOperations))
          }
          if (pcWork && (!pcWork.motion || value || moved || moves.length || plan.operations.length || plan.unavailable.length ||
              lightFlags.length || spellOperations || spellCaptures)) throw new Error('Source PC motion requires its separate plain physical/word draft')
          const nativeMoves = pcWork?.motion?.movementOperations ?? [], nativeLights = pcWork?.motion?.lightOperations ?? []
          for (const move of nativeMoves) if (!same([...move.from.location] as Position, [...move.to.location] as Position) && this.ai?.isReserved([...move.to.location] as Position))
            throw new Error('Source PC crossing conflicts with a current AI reservation')
          // Each source PC frame keeps its genuine published reference
          // generation. Its one light candidate consumes native pose operations
          // followed by this draft's exact private render/overlay prefix.
          if (pcWork?.currentAid && overlayLightOperations) return finish(this.preparePcMotionWorldCommit(draft, pcWork))
          const physicalUnchanged = !nativeFlags && !pcWork && !value && !moved && !moves.length && !plan.operations.length && !plan.unavailable.length && !lightFlags.length && !spellOperations && !spellCaptures
          if(physicalUnchanged&&overlayLightOperations&&this.objectLights&&this.liveReferences&&pcItemColorOnly.call(this.objectLights,draft)){
            const color=pcWalkLightFrame.call(this.objectLights,{references:this.liveReferences,registry:this.world.entityManager.entities as unknown as ReadonlyMap<string,Entity>,draft,operations:[]})
            try{
              const words=this.eyeCandyPool?.prepareFinalizedWorld(draft)
              return finish(this.guardPcWalkPublication(prepareAuthorityWorldCommit([color,...(words?[words]:[])],failure=>{this.worldFault=failure})))
            }catch(error){color.discard();throw error}
          }
          const membershipUnchanged = physicalUnchanged && !overlayLightOperations
          if (membershipUnchanged) {
            if (!overlayWordOperations) return finish()
            // A clock-only word candidate has no physical/reference/light work.
            // Every native word setter stages an overlay-light render invalidation,
            // including an empty clear; those retain the full common prefix below.
            const words = this.eyeCandyPool!.prepareFinalizedWorld(draft)
            return finish(words ? this.guardPcWalkPublication(prepareAuthorityWorldCommit([words], failure => {this.worldFault = failure})) : undefined)
          }
          const candidate = value ? readAuthorityItemFinalCandidate(value, this.itemTransactions!) : undefined
          const universe = this.captureReferenceUniverse(value ? {itemCandidate: {transactions: this.itemTransactions!, value}} : {})
          try {
            const registry = candidate?.entityRegistry ?? this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
              references = this.liveReferences.prepareUniverse(registry, universe, candidate?.registration, spellCaptures)
            try {
              const lightFlagsAt = lightFlags.map(write => {
                const actor = write.targetId === this.player.id ? this.player : [...registry.values()].find(entity => entity.sourcePath === write.targetId)
                if (!actor) throw new Error('Object light Off target has no final authority allocation')
                return {index: write.afterItems, operation: {kind: 'flags' as const, actor: actor as unknown as AuthorityEntity, flags: 1, set: write.off}}
              })
              return finish(this.prepareReferenceWorldCommit(references, registry, {registration: candidate?.registration,
                ...(nativeFlags?{npcEquipmentFlags:nativeFlags}:{}),
                ...(pickupEffect?{npcPickupEffect:pickupEffect}:{}),
                ...(value && this.sourceSpellWorld ? {itemCandidate: {transactions: this.itemTransactions!, value, draft},
                  ownershipFlags: readAuthorityItemFinalCandidateOwnershipFlags(value, this.itemTransactions!,
                    {draft, engine: this.scripts!.engine, ownership: this.ownership})} : {}),
                ...(pcWork ? {pcMotion: pcWork, lightOperations: nativeLights, placements: new Map(nativeMoves.map(move => [move.actor, move.to]))} : {}),
                seedContext: value ? {draft} : {}, operations: [...worldPlan.operations, ...moves.map(movement => ({kind: 'move' as const, movement}))], lightFlagsAt:[...lightFlagsAt,...(constructorPlan?.lightFlagsAt??[])], unavailable: worldPlan.unavailable,
                ...(this.originalSpellRuns || overlayLightOperations || overlayWordOperations ? {spellDraft: draft} : {}),
                ...(this.spatialJournal ? {links: this.spatialJournal.prepareItems(worldPlan, {allocations: references.allocations, registry}, [...moves, ...nativeMoves])} : {})}),false,candidate?.registration)
            }
            catch (error) {references.discard(); throw error}
          }
          catch (error) {universe.dispose(); throw error}
        } catch (error) {
          const failures:unknown[]=[error]
          for(const work of [actorWork,...(npcWork?[...npcWork.rows].reverse().flatMap(row=>[row.motion,row.route,row.queue]):[]),pcWork?.currentAid,pcWork?.motion])
            try{work?.discard()}catch(cleanup){failures.push(cleanup)}
          if(failures.length>1)throw new AggregateError(failures,'Source motion world preparation cleanup failed')
          throw error
        }
      }, effects: effect => {
        if(effect.type==='sound-scheme'){
          if(effect.targetId!==this.player.id||effect.catalogId!==this.soundSchemes?.identity)throw Error('Sound request lost its world/player owner')
          this.lastSoundScheme={epoch:this.scriptEpoch,mapId:effect.mapId,effect}
        }
        this.scriptEffects.push(effect)
      } })
    this.soundSchemes?.bind(this.scripts.engine)
    // Authenticate active drafts before startup scripts can contribute items.
    // Finalized drafts are revoked, so the item coordinator retains this exact
    // engine association instead of trying to authorize them again afterward.
    this.itemTransactions.bindScriptEngine(this.scripts.engine)
    if(this.projectileBirthContent){
      if(!this.itemBirthTerrains)throw Error('Original projectile births require their byte-backed terrain catalog')
      this.projectileBirths=new AuthorityProjectileBirths({manager:this.world.entityManager as unknown as Manager,engine:this.scripts.engine,transactions:this.itemTransactions,ownership:this.ownership,
        map:this.map,player:this.player,maps:this.maps,catalog:this.projectileBirthContent,terrains:this.itemBirthTerrains,...(this.projectileArtContent?{artCatalog:this.projectileArtContent}:{})})
    }
    if(this.bloodBirthContent){
      if(!this.itemBirthTerrains)throw Error('Original blood births require their byte-backed terrain catalog')
      this.bloodBirths=new AuthorityBloodBirths({manager:this.world.entityManager as unknown as Manager,engine:this.scripts.engine,transactions:this.itemTransactions,ownership:this.ownership,
        map:this.map,player:this.player,maps:this.maps,catalog:this.bloodBirthContent,terrains:this.itemBirthTerrains})
    }
    if (this.potionContent) {
      const source = this.potionContent.script
      this.scripts.assertOriginalScriptSource(source.id, source.source.sourceEntry, source.source.sha256)
      for (const item of this.potionContent.items) {
        const binding = this.scripts.engine.peekBinding(`${item.id}#1`)
        if (!binding || binding.scriptId !== source.id || binding.flags !== item.template.use.flags ||
            binding.counters.some((value, index) => value !== item.template.use.counters[index])) throw new Error('Potion Use binding differs from the captured prototype attachment')
      }
    }
    if(this.merchantInventoryHost)this.#writtenStarts=new AuthorityOriginalWrittenStarts(this.scripts,this.ownership,this.merchantInventoryHost)
    if (this.potionInventory) {
      this.itemDecay = new AuthorityOriginalItemDecay({ownership: this.ownership, lifecycle: this.items, profile: this.potionInventory,
        initialProcessCount: 1, editor: false, clockIdentity: itemDecayClock!.identity,
        dateTime: draft => itemDecayClock!.dateTime(draft.gameClockMs()), assertDraft: draft => this.scripts.engine.assertDraft(draft)})
      this.nativeItemTransfers = new AuthorityWholeItemTransfer({ownership: this.ownership, lifecycle: this.items,
        insertionHost: (id, recipient, draft) => this.potionInventory!.nativeItemInsertionHost(id, recipient, draft),
        invokeHook: (point, itemId, triggererId, extraId, draft, invocation) => {
          const attachmentId = `${itemId}#${point}`, binding = draft.attachmentBinding(attachmentId)
          return binding ? draft.invoke({scriptId: binding.scriptId, attachmentId, attachmentPoint: point,
            triggererId, attacheeId: itemId, extraId, playerId: invocation.playerId ?? null}) : true
        }, stageNpcCheckWield: () => {throw new Error('This potion world has no reviewed NPC inventory maintenance')},
        cancelDecay: (id, draft) => {this.itemDecay!.cancel(id, draft)}, scheduleDecay: (id, delay, draft) => {this.itemDecay!.schedule(id, delay, draft)},
      })
      // These are explicit modern initial placements of retail templates.
      // Their two-day game-time expiry starts at this world's creation; no
      // original save's pending native events are inferred or imported.
      const initialize = this.scripts.engine.prepareDraft(draft => {
        for (const source of this.potionContent!.items) this.itemDecay!.schedule(source.id, ORIGINAL_ITEM_TRANSFER_DECAY_MS, draft)
      })
      initialize.commit(); initialize.flushEffects()
    }
    const groundScriptContent = this.groundSources ? captureOriginalTileScriptContent(this.groundSources) : null
    this.tileScripts = groundScriptContent ? new AuthorityTileScripts({content: groundScriptContent,
      sources: this.groundSources!, references: this.groundReferences!, maps: this.maps,
      manager: this.world.entityManager as unknown as Manager, scripts: this.scripts, player: this.player}) : null
    this.sectorScripts = groundScriptContent ? new AuthoritySectorScripts({content: groundScriptContent,
      sources: this.groundSources!, references: this.groundReferences!, maps: this.maps,
      manager: this.world.entityManager as unknown as Manager, scripts: this.scripts, player: this.player}) : null
    this.originalSocial?.bindScriptEngine(this.scripts.engine)
    if (actorMetadataNpcIds) this.originalActorMetadata = new AuthorityOriginalActorMetadata({scripts: this.scripts,
      map: this.map, player: this.player, catalog: originalContent!.catalog, npcIds: actorMetadataNpcIds})
    this.followerNewSector = this.originalSocial ? new AuthorityFollowerNewSector({party: this.originalSocial.party,
      maps: this.maps, manager: this.world.entityManager as unknown as Manager,
      scripts: this.scripts, player: this.player}) : null
    this.positionTerrain = positionTerrainContent ? new AuthorityPositionTerrain({content: positionTerrainContent,
      maps: this.maps, manager: this.world.entityManager as unknown as Manager, player: this.player,
      ...(this.groundSources ? {sources: this.groundSources} : {})}) : null
    this.critterTerrainState = new AuthorityCritterTerrainState({maps: this.maps,
      manager: this.world.entityManager as unknown as Manager, player: this.player})
    this.townmaps = townmapContent ? new AuthorityTownmaps({content: townmapContent,
      maps: this.maps, manager: this.world.entityManager as unknown as Manager, player: this.player,
      ...(townmapNoteIcons ? {noteIcons: townmapNoteIcons} : {})}) : null
    // Modern host startup completes one initial PC position refresh. Checkpoint
    // restoration uses saved discovery bits and never repeats this hook.
    this.townmaps?.prepareRefresh(this.player, position(this.player)).apply()
    let originalNpcAi: AuthorityOriginalNpcAi | null = null
    if (generatorContent) {
      const members = generatorContent.sourceIds.map(id => authorityEntities(this.map).find(entity => entity.sourcePath === id)!)
      const map = this.maps.get(generatorContent.mapId)!
      const [x, y] = generatorContent.definition.location
      if (!originalContent || !this.originalSocial || !this.calendar) throw new Error('Native generator AI requires its reviewed social world and calendar')
      originalNpcAi = new AuthorityOriginalNpcAi({ content: generatorContent, map, player: this.player, scripts: this.scripts,
        calendar: this.calendar, ownership: this.ownership, sourceCatalog: originalContent.catalog,
        lifecycle: entity => ({ dead: entity.combatLife === 'dead' || !this.combat.alive(entity.sourcePath),
          unconscious: entity.combatLife === 'unconscious', dialogue: this.activeConversation?.targetId === entity.sourcePath,
          busy: this.combat.isBusy(entity.sourcePath), turnBased: false }), // This server implements real-time combat only.
        hasNavigation: entity => {
          if (entity === this.player) return !!this.movement
          const mapId = entity.map.id
          if (typeof mapId !== 'string') throw new Error('Native AI navigation requires the actual map identity')
          const ai = this.ais.get(mapId)
          if (!ai) return false
          const activity = readAuthorityAiActivity(captureAuthorityAiActivity(ai, entity), ai)
          return activity.managed && (!!activity.movement || activity.pendingDoor || activity.originalFollowActive)
        },
        // This bounded peaceful profile requires no party relationship in
        // either direction, including a newly assigned leader on a target.
        hasFollowers: entity => {
          const id = entity === this.player ? entity.id : entity.sourcePath
          return this.originalSocial!.party.snapshot().members.some(row => row.leaderId === id || row.id === id && row.leaderId !== null)
        },
        critterFlags2: entity => this.originalSocial!.readFlags(entity === this.player ? entity.id : entity.sourcePath).critterFlags2,
        readNpcFlags: (graph, draft) => this.originalSocial!.readFlags(graph.npc.sourcePath, draft).npcFlags,
        stageNpcFlags: (graph, before, after, draft) => this.originalSocial!.stageNativeAiFlags(graph.npc.sourcePath, before, after, draft),
        pcReaction: graph => this.originalSocial!.generatedNpcReaction(graph.npc.sourcePath),
        ...(this.merchantInventoryHost ? { copiedInventory: (graph: import('./OriginalNpcCopyEcs').StagedOriginalNpcCopy, draft?: ScriptTransactionDraft) =>
          this.merchantInventoryHost!.assertCopiedInventory(graph, draft) } : {}),
      })
      this.npcBirths = new AuthorityNpcBirths({ content: generatorContent, map,
        manager: this.world.entityManager as unknown as Manager,
        npc: members[0]!, children: members.slice(1), ownership: this.ownership, scripts: this.scripts, originalAi: originalNpcAi, social: this.originalSocial,
        prepareConversations: world => this.prepareNpcConversations?.(world),
        prepareFinalizedWorld: (world, registration, ownershipFlags) => {
          if (!this.liveReferences) return
          if(this.sourceSpellWorld&&hasAuthorityOriginalSourceRetainedNpcPickupTarget(this.sourceSpellWorld))return this.prepareRegisteredNpcWorld(world,registration,ownershipFlags)
          const universe = this.captureReferenceUniverse({registration, ownershipUniverse: world.universe})
          try {
            const references = this.liveReferences.prepareUniverse(registration.entityRegistry, universe, registration)
            try {
              if (!this.spatialJournal && !this.objectLights && !this.ammunition) return references
              const plan = readAuthorityNpcSpatialPlan(world.spatialPlan, {references: this.liveReferences,
                allocations: references.allocations, manager: this.world.entityManager as unknown as Manager, registry: registration.entityRegistry})
              return this.prepareReferenceWorldCommit(references, registration.entityRegistry, {registration, ...(ownershipFlags ? {ownershipFlags} : {}),
                operations: plan.operations, seedContext: {ownershipUniverse: world.universe, npcOwnershipUniverse: world.universe},
                ...(this.spatialJournal ? {links: this.spatialJournal.prepare(plan.operations,
                  {allocations: references.allocations, registry: registration.entityRegistry})} : {})})
            } catch (error) {references.discard(); throw error}
          }
          catch (error) {universe.dispose(); throw error}
        },
        clockGameMs: this.scripts.clockMs, nearestDistance: this.player.map === map ? Math.max(Math.abs(this.player.base.location.x - x), Math.abs(this.player.base.location.y - y)) : null,
        reviewSource: (supplierReview?:import('./OriginalNpcCopyEcs').OriginalNpcCopySupplierReview) => {
          if(supplierReview)return npcReviewGeneratorSource(this,members,generatorContent,supplierReview)
          return members.every((entity, index) => this.world.entityManager.entities.get(entity.id) === entity &&
          matchesOriginalGeneratorDocument(entity,currentGeneratorSourceDocument(this,entity,index ? generatorContent.copySource.children[index - 1]!.raw : generatorContent.copySource.npc.raw)))
        },
      })
      const sourceScreen = new Location(x, y).worldToScreen(), frame = generatorContent.artFrame
      const sourceRect = { x: sourceScreen.x - frame.hotspot[0], y: sourceScreen.y - frame.hotspot[1], width: frame.width, height: frame.height }
      // This server approves one fixed 1280x900 interest region following the
      // controlled actor. Observers share it; client camera coordinates grant
      // no ability to force native off-screen births. Both day/night bits are
      // enabled in this reviewed source profile, so the gate is time-neutral.
      this.generatorContext = clockGameMs => {
        const nearby = this.player.map === map
        return { clockGameMs, nearestDistance: nearby ? Math.max(Math.abs(this.player.base.location.x - x), Math.abs(this.player.base.location.y - y)) : null,
          day: this.calendar!.isDay(), generatorDisabled: false, sourceRect,
          viewports: authorityInterestRegions(generatorContent.mapId, nearby ? [{ actorId: this.player.id, mapId: generatorContent.mapId, location: position(this.player) }] : []),
          visibility: AUTHORITY_INTEREST_PROFILE }
      }
    }
    const combatRules = parseCombatRules(await loadOptionalRules(this.assetLoader, dataPath, 'rules/Combat.json', 1024 * 1024))
    const ownedResourceRules = this.player.critter?.combatSupported === true ? combatRules : null
    // Speaking does not enroll an NPC in follower locomotion. Only source
    // programs with the supported recruitment/wait-return effects need this
    // policy; other speakers retain their own AI and script attachments.
    const resourceActorDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalResourceActors.json', 65536)
    const resourceMapId = this.map.id
    if (resourceActorDocument != null && (!originalContent || !this.itemSpellContent || typeof resourceMapId !== 'string')) throw new Error('Original resource actors require the source catalog, map and native Resource host')
    const declaredResourceActors = originalContent && typeof resourceMapId === 'string' ? readOriginalResourceActorIds(resourceActorDocument, originalContent.catalog, resourceMapId) : []
    if (standaloneResourceDocument != null && (this.itemSpellContent || resourceActorDocument != null ||
        ownedResourceRules?.actors.some(actor => actor.id === ACTOR_ID)))
      throw new Error('Standalone Source PC resources cannot overlap another resource enrollment')
    const standaloneResources = await loadOriginalSourceResourceContent(standaloneResourceDocument, {
      readBytes: filename => readSelectedSupplier(dataPath, filename, 32 * 1024 * 1024), world: sourceWorld,
    })
    this.resources = new AuthorityResources({map: this.map, player: this.player, progression: this.progression,
      ownedRules: ownedResourceRules,
      // The selected source catalog names these inputs. The resource owner
      // separately verifies each actual allocation, component, prototype and
      // source seed; a matching prototype number alone grants no resources.
      ...(standaloneResources ? {retail: {catalog: standaloneResources.catalog, actorIds: [ACTOR_ID], realtime: true as const}} :
        this.itemSpellContent ? {retail: {catalog: originalContent!.catalog, realtime: true as const,
        actorIds: [...new Set([ACTOR_ID, ...originalContent!.catalog.actors.filter(row => row.role === 'source' && row.type === 'Npc' && row.prototype === 17190).map(row => row.sourcePath), ...declaredResourceActors,
          // Only the reviewed Sogg82/71 follower profile gains life resources.
          // Recruitment scripts select it; capture authenticates every seed.
          ...followerDefinitions.filter(row => originalContent!.catalog.actors.some(actor => actor.sourcePath === row.id && actor.prototype === 17256)).map(row => row.id)])]
          .filter(id => !ownedResourceRules?.actors.some(actor => actor.id === id))}} : {}),
      assertDraft: draft => this.scripts.engine.assertDraft(draft),
      assertFinalizingDraft:draft=>assertScriptFinalizingDraft(this.scripts.engine,draft),
      ...(this.calendar ? {requestOriginalResting: (actor: AuthorityEntity, draft: ScriptTransactionDraft): void => {
        this.scripts.engine.assertDraft(draft)
        let holderId='0'
        if(actor===this.player){if(actor.id!=='0'||actor.base.type!=='Pc'||readAuthorityResourceActor(this.resources,actor,draft).profile!=='original-pc64')throw new Error('Original Resting requires actual Source PC64')}
        else{if(isAuthorityResourceEffectRecoveryRequest(this.resources,actor,draft,'hp')||isAuthorityResourceHealingRecoveryRequest(this.resources,actor,draft,'hp')){ /* genuine resource setter already owns its native queue join */ }
          else if(this.#nativeRunningFatigue&&actor===this.#nativeRunningFatigueOwners?.actor)assertAuthorityNativeActorHealthCoordinator(this.#nativeRunningFatigue,this.resources,actor,draft)
          else if(this.#nativeNpcDamage&&actor===this.#nativeNpcDamageOwners?.actor)assertAuthorityNativeNpcDamageCoordinator(this.#nativeNpcDamage,this.resources,actor,draft)
          else{const owner=this.#sourceNpcScriptDamage.get(actor.sourcePath);if(!owner)throw new Error('Original NPC Resting requires its actual damage coordinator');assertAuthoritySourceNpcScriptDamageCoordinator(owner,this.resources,actor,draft)}holderId=actor.sourcePath}
        const scheduledAtSeconds = originalItemDecayGameSeconds(this.calendar!.dateTimeAt(draft.gameClockMs()))
        draft.enqueueHostEvent({kind: 'original-resting', nativeType: 7, holderId, scheduledAtSeconds},ORIGINAL_RESTING_DELAY_MS)
      },requestOriginalFatigueRecovery:(actor:AuthorityEntity,draft:ScriptTransactionDraft):void=>{
        this.scripts.engine.assertDraft(draft)
        let holderId='0'
        if(actor===this.player){if(actor.id!=='0'||actor.base.type!=='Pc'||readAuthorityResourceActor(this.resources,actor,draft).profile!=='original-pc64')throw new Error('Original Fatigue requires actual Source PC64')}
        else{if(isAuthorityResourceEffectRecoveryRequest(this.resources,actor,draft,'fatigue')||isAuthorityResourceHealingRecoveryRequest(this.resources,actor,draft,'fatigue')){ /* genuine resource setter already owns its native queue join */ }
          else if(this.#nativeRunningFatigue&&actor===this.#nativeRunningFatigueOwners?.actor)assertAuthorityNativeRunningFatigueCoordinator(this.#nativeRunningFatigue,this.resources,actor,draft)
          else if(this.#nativeNpcDamage&&actor===this.#nativeNpcDamageOwners?.actor)assertAuthorityNativeNpcDamageCoordinator(this.#nativeNpcDamage,this.resources,actor,draft)
          else{const owner=this.#sourceNpcScriptDamage.get(actor.sourcePath);if(!owner)throw new Error('Original NPC Fatigue requires its actual coordinator');assertAuthoritySourceNpcScriptDamageCoordinator(owner,this.resources,actor,draft)}holderId=actor.sourcePath}
        const scheduledAtSeconds=originalItemDecayGameSeconds(this.calendar!.dateTimeAt(draft.gameClockMs()))
        draft.enqueueHostEvent({kind:'original-fatigue',nativeType:8,holderId,subtype:0,scheduledAtSeconds},ORIGINAL_FATIGUE_RECOVERY_DELAY_MS)
      }} : {}),
      publishVitals: changes => {if (changes.length) this.vitalsChanged = true},
    })
    if (this.calendar && this.resources.has(ACTOR_ID) && readAuthorityResourceActor(this.resources,this.player).profile === 'original-pc64')
      this.#sourcePcScriptDamage = new AuthoritySourcePcScriptDamage({manager:this.world.entityManager as unknown as Manager,
        map:this.map,actor:this.player,scripts:this.scripts,resources:this.resources,ownership:this.ownership,
        deathRuntime:()=>this.#nativeCombatRuntime?Object.freeze({world:this.#nativeCombatRuntime.world,native:this.#nativeCombatRuntime.native}):null,
        gameSeconds:draft=>{this.scripts.engine.assertDraft(draft);if(!this.calendar)throw new Error('Source Fatigue Calendar ended');return originalItemDecayGameSeconds(this.calendar.dateTimeAt(draft.gameClockMs()))}})
    if(healingSource){
      if(!this.gold||!this.calendar||readAuthorityResourceActor(this.resources,this.player).profile!=='original-pc64')throw new Error('Original NPC healing requires actual Source PC64 Resources, Gold and Calendar')
      this.#npcHealingBackend=new AuthorityOriginalNpcHealSkill({sources:healingSource.sources,manager:healingSource.manager,map:healingSource.map,
        actor:healingSource.actor,player:this.player,scripts:this.scripts.engine,ownership:this.ownership,catalog:healingSource.catalog,metadata:healingSource.metadata,
        resources:this.resources,lifecycle:this.items,gold:this.gold})
    }
    this.combat = new AuthorityCombat(this.map, this.player, this.progression, this.equipment, combatRules, {
        assertDraft: draft => this.scripts.engine.assertDraft(draft),
        canAttackActor: id => id === ACTOR_ID ? !this.movement && !this.activeConversation :
          this.scripts.canRunAi(id) && this.activeConversation?.targetId !== id,
        rewardWrites: ids => this.progression.encounterWritesBatch(ids),
      }, this.resources)
    originalNpcAi?.bindOwnedActivity({ ais: this.ais, combat: this.combat })
    this.progression.bindEncounters(this.combat.encounterRewards, () => this.combat.completedEncounterIds)
    if (magicTechRules) this.magicTech = new AuthorityMagicTech({map: this.map, player: this.player, progression: this.progression, rules: magicTechRules,
      assertDraft: draft => this.scripts.engine.assertDraft(draft), itemComplexity: (id, draft) => {
        const item = this.ownership.itemView(id, draft), source = item && this.potionInventory?.source(item.entity)
        return source ? Object.freeze({value: source.complexity, validate: () => this.potionInventory!.assertCurrent(id)}) : null
      }})
    const packets = new Map(loadAiDoorPermissions(await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiPackets.json', 1024 * 1024)))
    for (const packet of originalContent?.catalog.aiPackets.rows || []) {
      const canOpen = packet.values[16] !== 0
      if (packet.values.length !== 17 || packets.has(packet.id) && packets.get(packet.id) !== canOpen) throw new Error('Original AI packet door permission disagrees with the module projection')
      packets.set(packet.id, canOpen)
    }
    if (originalContent && this.originalSocial) this.originalPortals = new OriginalPortalActions({ map: this.map, doors: this.doors, lockContent: this.originalLockContent ?? undefined,
      scripts: this.scripts, ownership: this.ownership, social: this.originalSocial, calendar: this.calendar, packets,
      noncombat: () => this.combat.actionPointMode === 'realtime',
      ...(originalKeys ? { keys: captureOriginalKeyItems(originalKeys, new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity]))) } : {}) })
    const authoredAi = await loadOptionalRules(this.assetLoader, dataPath, 'rules/AiProfiles.json', 1024 * 1024)
    const originalAi = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalWaypointProfiles.json', 1024 * 1024)
    // Every map receives the immutable follower catalogue. A migrated follower
    // keeps its original home, including when initially owned elsewhere.
    const dynamicFollowers = await Promise.all(followerDefinitions.map(async row => {
      const entity = authorityEntities(this.map).find(entity => entity.sourcePath === row.id)!
      return { objectId: row.id, policy: 'original-follow-v1' as const, home: [entity.base.location.x, entity.base.location.y] as Position, label: row.label,
        locomotion: await loadOriginalFollowerLocomotion(originalContent!.catalog, entity, this.assetLoader),
        commandRange: 16, stepGameMs: 1000, thinkGameMs: 250, switchMargin: 0.1, minCommitGameMs: 250 }
    }))
    if (dynamicFollowers.length) this.options.tickMs = Math.min(this.options.tickMs, 25)
    for (const [id, map] of this.maps) {
      const aiDoors = new AiDoorActions(map, this.doors, this.scripts, packets, () => {
        this.aiActionsChanged = true; this.invalidateConversations()
      }, this.originalPortals ?? undefined)
      this.aiDoorServices.set(id, aiDoors)
      let originalCatalog = originalAi
      if (this.travelRules && record(originalAi) && Array.isArray(originalAi.bindings)) {
        originalCatalog = { ...originalAi, bindings: originalAi.bindings.filter(row => record(row) &&
          [...map.entityManager.entities.values()].some(entity => entity.sourcePath === row.objectId && entity.map === map)) }
      }
      const waypointProfiles = prepareOriginalWaypointProfiles(map, authoredAi, originalCatalog)
      const ai = new AuthorityAi(map, waypointProfiles.rules, new Map([[this.player.id, this.player]]),
        (x, y) => isAuthorityTileOpaque(map, this.doors, x, y), aiDoors, waypointProfiles.bindings, {
          available: actorId => this.combat.isConscious(actorId),
          busy: actorId => this.combat.isBusy(actorId),
          strike: (actorId, targetId) => {
            try { const action = this.combat.attack(actorId, targetId); action.apply(); action.publish(); action.discard(); this.aiActionsChanged = true; return true }
            catch (_) { return false }
          },
        }, dynamicFollowers, originalContent ? createOriginalFollowerWorld(map, {
          canOpen: actor => integer(actor.npc?.aiData) && packets.get(actor.npc.aiData) === true,
          sourceOffset: entity => this.ais.get(map.id!)?.originalScreenOffset(entity.sourcePath) ?? null,
          portalPermission: (actor, portal, rotation) => this.originalNearPortalPermission(actor, portal, rotation),
          ...(this.sourceHistory || this.editorSpatialOrder ? {loadedObjectsAt: (location: Position) => this.originalLoadedObjectsAt(id, location)} : {}),
        }) : undefined, (entity, point) => { this.executePositionTerrain(entity, point); return this.executePositionScripts(entity, point, 1) > 0 },
        this.sourceHistory || this.editorSpatialOrder || objectLightContent ? operations => {
          if ((this.sourceHistory || this.editorSpatialOrder) && !this.spatialJournal) throw new Error('Source movement requires the initialized spatial journal')
          return this.prepareMovementCommit(operations)
        } : undefined)
      npcPlanningCheck(this.ais===this.#npcPlanningAiMap,'bootstrap AI Map was replaced')
      this.#npcPlanningAiRows[this.#npcPlanningAiRows.length]=Object.freeze([id,ai])
      this.ais.set(id, ai)
    }
    const dialogueScope={world:this.world,map:this.map,actor:this.player,scripts:this.scripts,engine:this.scripts.engine,combat:this.combat,resources:this.resources,progression:this.progression}
    scrollDistanceScope=Object.freeze(dialogueScope)
    if (originalContent) this.originalConversations = dialogueSessionOwner = new OriginalConversations({ map: this.map, scripts: this.scripts, world: this.originalSocial!, currentRevision:revision=>this.currentRevision(revision),
      definitions: originalContent.definitions, programs: originalContent.programs, text: originalContent.text,
      mapEpoch: () => this.mapEpoch, mutationRevision: () => this.mutationRevision,
      scriptedOwner: (playerId,draft,request,requestedSocket) => {
        const owner=dialogueSessionOwner
        if(!owner||this.originalConversations!==owner||this.world!==dialogueScope.world||this.map!==dialogueScope.map||this.player!==dialogueScope.actor||this.scripts!==dialogueScope.scripts||this.scripts.engine!==dialogueScope.engine||this.combat!==dialogueScope.combat||this.resources!==dialogueScope.resources||this.progression!==dialogueScope.progression||this.stopped||this.worldFault)
          throw new Error('Automatic dialogue requires its live World and conversation owner')
        if(playerId!==dialogueScope.actor.id)throw new Error('Automatic dialogue player is not controlled by this host')
        const entry=[...this.#dialogueConnections].find(([socket,connection])=>(requestedSocket===undefined||socket===requestedSocket)&&this.#currentDialogueConnection(socket,connection))
        if(!entry)return null
        const [socket,connection]=entry,scriptEpoch=this.scriptEpoch,mapEpoch=this.mapEpoch
        const validate=()=>{
          if(this.stopped||this.worldFault||this.originalConversations!==owner||this.world!==dialogueScope.world||this.map!==dialogueScope.map||this.player!==dialogueScope.actor||this.scripts!==dialogueScope.scripts||this.scripts.engine!==dialogueScope.engine||this.combat!==dialogueScope.combat||this.resources!==dialogueScope.resources||this.progression!==dialogueScope.progression||this.scriptEpoch!==scriptEpoch||this.mapEpoch!==mapEpoch||!this.#currentDialogueConnection(socket,connection))
            throw new Error('Automatic dialogue owner expired')
          if(this.checkpointBusy||this.progression.creationRequired||this.merchants?.active||!this.options.pcMotion&&(this.movement||!this.combat.canAct(ACTOR_ID)||this.combat.isBusy(ACTOR_ID)))throw new Error('Automatic dialogue requires an available controlled actor')
        }
        validate();ScriptEngine.prototype.assertDraft.call(dialogueScope.engine,draft)
        // Native567460 also owns interruption, facing and combat-mode changes.
        // Do not substitute tile movement cancellation or direct pose writes.
        let lifecycle:import('./OriginalConversations').OriginalScriptedDialogueLifecycle|undefined
        if(this.options.pcMotion){
          const runtime=this.#nativeCombatRuntime,world=this.sourceSpellWorld
          if(!runtime||!world||runtime.world!==world)throw new Error('Automatic native dialogue requires its actual Native input pair')
          const speakers=[...this.world.entityManager.entities.values()].filter(actor=>actor.sourcePath===request.npcId)
          if(speakers.length!==1)throw new Error('Automatic native dialogue speaker is not uniquely registered')
          // Use the existing bounded native quota for world preparation. A
          // nested WillKos SCR/public API still consumes its original quota.
          const native=<T>(current:ScriptTransactionDraft,body:()=>T):T=>sourceDialogueNativeEffect.call(dialogueScope.engine,current,body) as T
          const speaker=speakers[0]!,admitPlayer=(current:ScriptTransactionDraft)=>native(current,()=>{
            validate()
            const resources=readAuthorityResourceActor(this.resources,dialogueScope.actor,current)
            if(resources.profile!=='original-pc64')throw new Error('Automatic native dialogue requires the canonical Source PC')
            if(originalCritterIsDead(resources.hitPoints))return false
            const state=readOriginalSpellActorState(this.resources,dialogueScope.actor,current)
            if(originalCritterIsUnconscious(dialogueScope.actor,{guard:body=>current.guard(body),objectType:()=>state.type,critterFlags:()=>state.critterFlags,currentFatigue:()=>resources.fatiguePoints}))return false
            if(sourceDialogueAdmission.call(world,this,runtime.native,speaker,dialogueScope.actor,current)!==0)return false
            const combat=readAuthorityOriginalPcCombatMode(world,dialogueScope.actor,current)
            if(!combat)throw new Error('Automatic native dialogue requires the actual PC combat-mode owner')
            if(combat.enabled){
              if(sourceDialogueCombatExit.call(world,this,runtime.native,dialogueScope.actor,current)===0)return false
              leaveAuthorityOriginalPcCombatMode(world,runtime.native,current)
            }
            return true
          })
          if(!admitPlayer(draft))return null
          lifecycle={
            canContinue:current=>native(current,()=>{
              validate();assertAuthorityOriginalSourceAttackNativeMetadata(world,runtime.native)
              // Modern server continuation policy, independent of the old
              // page's text: both real actors must remain alive/conscious and
              // the genuine temporary reaction slot must still name this PC.
              for(const actor of [dialogueScope.actor,speaker]){
                const resources=readAuthorityResourceActor(this.resources,actor,current),state=readOriginalSpellActorState(this.resources,actor,current)
                if(originalCritterIsDead(resources.hitPoints)||originalCritterIsUnconscious(actor,{guard:body=>current.guard(body),objectType:()=>state.type,critterFlags:()=>state.critterFlags,currentFatigue:()=>resources.fatiguePoints}))return false
              }
              return nativeInterlocutorRead.call(this.originalSocial!,speaker.sourcePath,current)===dialogueScope.actor.id
            }),
            beforeBegin:(current,reopening)=>native(current,()=>{validate();if(reopening&&!admitPlayer(current))return false;return sourceDialogueAdmission.call(world,this,runtime.native,speaker,dialogueScope.actor,current)===0}),
            afterBegin:current=>native(current,()=>{
              validate()
              const reason=readAuthorityOriginalNativeDialogueHostility(world,this,runtime.native,speaker,dialogueScope.actor,current)
              if(reason!==0)throw new Error(`Automatic native dialogue refusal ${reason} requires original refusal speech and cleanup`)
            }),
            prepareActors:current=>native(current,()=>{validate();prepareAuthorityOriginalSourceDialogueActors(world,this,runtime.native,dialogueScope.actor,speaker,current)}),
            prepareSpeech:(current,speechId)=>native(current,()=>{
              validate()
              //5688D0 has no audio work for -1. Until a speech asset owner is
              //bound, reached voiced lines must not silently lose their audio.
              if(speechId!==-1)throw new Error(`Automatic native dialogue speech ${speechId} requires its audio owner`)
              prepareAuthorityOriginalNativeDialogueSpeechFacing(world,this,runtime.native,speaker,dialogueScope.actor,current)
              //Explicit modern presentation policy: the committed page goes
              //only to its authenticated owner, replacing the legacy bubble.
            }),
          }
        }
        if(this.resources.has(ACTOR_ID)&&readAuthorityResourceActor(this.resources,dialogueScope.actor,draft).life!=='conscious')throw new Error('Automatic dialogue actor is incapacitated in this transaction')
        return {actor:dialogueScope.actor,socket,validate,...(lifecycle?{lifecycle}:{}),publish:(page:OriginalConversationPage)=>{
          validate()
          if(this.#pendingScriptedDialogues.length>=4)throw new Error('Too many committed private dialogue pages')
          this.#pendingScriptedDialogues.push({socket,connection,owner,...dialogueScope,scriptEpoch,mapEpoch,page:structuredClone(page)})
        }}
      },
      approachProbe: (actor, target) => createOriginalFollowerWorld(actor.map, {
        canOpen: value => value.base.type === 'Pc' || integer(value.npc?.aiData) && packets.get(value.npc.aiData) === true,
        sourceOffset: entity => {const offset = this.sourceScreenOffset(entity); return offset ? [offset[0],offset[1]] : null},
        portalPermission: (value, portal, rotation) => this.originalNearPortalPermission(value, portal, rotation),
        ...(this.sourceHistory || this.editorSpatialOrder ? {loadedObjectsAt: (location: Position) => this.originalLoadedObjectsAt(actor.map.id!, location)} : {}),
      }).nearProbe(actor, target, originalFollowerDirection(position(actor),position(target))),
      openMerchant: (socket, actor, merchant, speaker, draft, close) => {
        if (!this.merchants) throw new Error('Original merchant services are unavailable')
        return this.merchants.open(socket, actor, merchant, speaker, draft, close)
      } })
    if (originalContent && this.originalConversations) this.prepareNpcConversations = (world, restoredBindings) => {
      // A checkpoint may remove or replace Dialog9 while retaining its native
      // attachment identity. Capture the actual validated script candidate;
      // source slot metadata supplies only a new birth's initial bindings.
      const bindings: ReadonlyMap<string, string | null> = restoredBindings ? new Map(Object.entries(restoredBindings).map(([id, row]) => [id, row.scriptId])) :
        new Map(world.scripts.attachments.flatMap(row => Object.entries(row.slots).map(([point, state]) => [`${row.objectId}#${point}`, state.scriptId] as const)))
      const binding = (id: string) => { const scriptId = bindings.get(id); return scriptId ? { scriptId } : null }
      const declarations = world.socialUniverse.actors.filter(actor => actor.active).flatMap(actor => {
        const current = binding(`${actor.id}#9`)
        return current && originalContent.programs.has(current.scriptId) ? [{ id: actor.id, sourcePath: actor.sourcePath,
          scriptId: current.scriptId, label: originalContent.names.npcName(actor.sourcePath) }] : []
      })
      return this.originalConversations!.prepareGeneratedTargets({ definitions: declarations, entityRegistry: world.socialUniverse.entityRegistry,
        binding,
        assertLineage: (definition, entity) => {
          const actor = world.socialUniverse.actors.find(row => row.id === definition.id && row.sourcePath === definition.sourcePath && row.active)
          if (!actor) throw new Error('Generated dialogue has no active source actor')
          world.socialUniverse.assertLineage(actor, entity)
        } })
    }
    if (this.stockGeneration && this.npcBirths && this.originalSocial && originalContent && generatorContent) {
      this.stockRefresh = new AuthorityOriginalStockRefresh({ content: this.merchantInventoryContent!, socialCatalog: originalContent.catalog,
        generatorContent, map: this.map, player: this.player, ownership: this.ownership, npcBirths: this.npcBirths, social: this.originalSocial,
        generation: this.stockGeneration, host: this.merchantInventoryHost!,
        leaderId: (id, draft) => this.originalConversations!.leaderId(id, draft), pcLeaderId: (id, draft) => this.originalConversations!.pcLeaderId(id, draft),
        pose: (entity, draft) => {
          this.scripts.engine.assertDraft(draft)
          const pose = draft.stationaryObjectPose(entity === this.player ? entity.id : entity.sourcePath)
          if (pose.mapId !== entity.map.id || !same([...pose.location], position(entity))) throw new Error('Original restock does not support pending placement')
          return pose
        } })
      this.merchants = new AuthorityOriginalMerchants({ player: this.player, stockId: this.merchantInventoryContent!.stockId,
        ownership: this.ownership, gold: this.gold!, inventory: this.merchantInventoryHost!, refresh: this.stockRefresh,
        social: this.originalSocial, scripts: this.scripts, nativeTransfers: this.nativeItemTransfers!, mapEpoch: () => this.mapEpoch,
        ...(this.merchantBuyContent ? { buyContent: this.merchantBuyContent, buyRecipes: this.inventoryRecipeContent! } : {}),
        leaderId: (id, draft) => this.originalSocial!.leaderId(id, draft), pcLeaderId: (id, draft) => this.originalSocial!.pcLeaderId(id, draft),
        itemLabel: id => { const entity = this.ownership.itemView(id)?.entity; return this.itemDisplay?.labelFor(entity, entity?.base.type ?? 'Item') ?? entity?.base.type ?? 'Item' } })
    }
    this.ai = this.ais.get(this.mapId)!
    this.aiDoors = this.aiDoorServices.get(this.mapId)!
    this.companions = this.companionsFor(this.ai)
    this.scriptedUse = new ScriptUseInteractions(this.scripts)
    this.travel = this.travelRules ? new AuthorityTravel(this.travelRules, this.maps, this.player, {
      jumpPoints: jumpPointContent,
      activeMap: () => this.map,
      canTravel: () => this.combat.canAct(ACTOR_ID) && !this.combat.isBusy(ACTOR_ID),
      blocked: (map, point, off) => this.checkpointLocationBlocked(point[0], point[1],
        new Map([...this.doors.states].map(([id, state]) => [id, state.open])),
        { ...Object.fromEntries([...this.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity.scriptOff ?? entity.base.flags.has('Off')])), ...off },
        new Map(), undefined, {}, map) || this.ais.get(map.id!)!.isReserved(point),
      activate: map => this.prepareActivation(map),
      preparePartyTravel: (map, point, off, draft) => this.preparePartyTravel(map, point, off, draft),
    }) : null
    if(this.#floatingSpeechConfig&&!this.travel)throw new Error('Original floating speech requires the current Source travel registry')
    const referenceUniverse = this.captureReferenceUniverse()
    try {
      this.liveReferences = new AuthorityRuntimeReferences({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, universe: referenceUniverse, contentIdentity: this.referenceInitial!.identity,
        ...(this.referenceSourceRows ? {initialRows: this.referenceSourceRows} : {}), currentMap: () => {
          const mapListId = this.travelRules?.maps.find(row => row.id === this.mapId)?.mapListId
          if (mapListId === undefined) throw Object.assign(new Error('Native object references require a declared numeric MapList binding'), {code: 'UNSUPPORTED_RUNTIME_REFERENCE'})
          return {mapId: this.mapId, nativeMapId: mapListId - 4999}
        }, ...(this.sourceHistory ? {sourceHistory: this.sourceHistory} : this.referenceSourceRows&&this.editorSpatialOrder ?
          {staticTemporaryIds:captureOriginalStaticTemporaryIds(this.referenceSourceRows,this.world.entityManager as unknown as Manager)} : {})})
    } catch (error) {referenceUniverse.dispose(); throw error}
    if (this.ammoBirthContent) {
      if (!this.merchantInventoryContent || !this.merchantInventoryHost || !generatorContent || !this.npcBirths || !originalNpcAi || !this.itemBirths || !this.itemTransactions)
        throw new Error('Original Ammo ownership requires its genuine Merchant, Generator, normal birth and item coordinator owners')
      const source = new OriginalAmmoSource({ownership:this.ownership,manager:this.world.entityManager as unknown as Manager,
        host:this.merchantInventoryHost,content:this.merchantInventoryContent,npcBirths:this.npcBirths,generator:generatorContent,
        sourceInventories:[...this.#sourceAttackInitialMetadata.values()],ammoOwner:()=>this.ammunition})
      this.ammunitionSource = source
      // The private quantity/cache owner is independent of native operation
      // capabilities. No placeholder hook, inventory effect, or transfer grant
      // is installed while the actual native callback owner is unavailable.
      this.ammunition = new AuthorityAmmo({ownership:this.ownership,manager:this.world.entityManager as unknown as Manager,
        engine:this.scripts.engine,transactions:this.itemTransactions,references:this.liveReferences,source,lifecycle:this.items,
        itemBirths:this.itemBirths,existingIds:[...new Set([...this.merchantInventoryContent.fixedItems,...this.merchantInventoryContent.copiedItems]
          .filter(row=>row.type==='Ammo').map(row=>row.sourceId).concat([...this.#sourceAttackInitialMetadata.values()].flatMap(content=>content.items.filter(item=>item.type==='Ammo').map(item=>item.sourcePath))))],
        cacheActorIds:[...new Set([this.player.sourcePath,generatorContent.copySource.npc.sourceId,...[...this.#sourceAttackInitialMetadata.keys()].map(actor=>actor.sourcePath)])]})
      this.itemBirths.bindAmmoOwner(this.ammunition)
      this.npcBirths.bindAmmunition(this.ammunition,source)
      originalNpcAi.bindAmmunition(this.ammunition)
    }
    if (this.sourceHistory || this.editorSpatialOrder) {
      if (!this.initialSpatialOrder) throw new Error('Source world has no captured acquisition chronology')
      const modernInsertions = this.initialSpatialOrder.finish(this.liveReferences, this.startingInventory)
      this.initialSpatialOrder = null
      this.#npcPlanningSourceOffset = actor => this.sourceScreenOffset(actor)
      const sourceBloodBirths=this.bloodBirths
      this.#actorAnimationSourceAid = this.#floatingSpeechConfig||this.#sourceAttackInitialMetadata.size>0||sourceBloodBirths||dynamicFollowers.some(row=>row.locomotion.standingAid!==undefined) ? actor => {
        const ai=this.ais.get(actor.map.id!),aiWord=ai?npcPlanningAiAid.call(ai,actor.sourcePath):null,
          nativeWord=this.sourceSpellWorld ? peekAuthorityOriginalSourceAttackPose(this.sourceSpellWorld,actor)?.currentAid??pcGroundPeekAid.call(this.sourceSpellWorld,actor)??actorAnimationPeekAid.call(this.sourceSpellWorld,actor)??(sourceBloodBirths?peekAuthorityCommittedBloodAid(sourceBloodBirths,actor):null) : null
        if(aiWord!==null&&nativeWord!==null)throw new Error('AI pose projection overlaps a Native current-word owner')
        return nativeWord??aiWord
      } : null
      this.sourceGroundOrder = new AuthoritySourceGroundOrder({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, references: this.liveReferences,
        ...(this.sourceHistory ? {history: this.sourceHistory} : {editor: this.editorSpatialOrder!}),
        initialRows: this.referenceSourceRows!, modernInsertions,
        sourceOffset: this.#npcPlanningSourceOffset,
        ...(this.#actorAnimationSourceAid ? {sourceCurrentAid:this.#actorAnimationSourceAid} : {})})
      this.draftGroundQueries = new AuthorityDraftGroundQueries({ownership: this.ownership, references: this.liveReferences,
        ground: this.sourceGroundOrder, maps: this.maps, assertDraft: draft => this.scripts.engine.assertDraft(draft)})
      this.spatialJournal = new AuthoritySpatialJournal({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, references: this.liveReferences, order: this.sourceGroundOrder})
      this.staticReferenceQueries = new AuthorityStaticReferenceQueries({references: this.liveReferences,
        order: this.sourceGroundOrder, currentMap: () => this.mapId})
    }
    if (actorMetadataNpcIds && !this.sourceGroundOrder) throw new Error('Original nearby actors require native source ground order')
    if (this.sourceGroundOrder) {
      this.originalNearbyActors = new AuthorityOriginalNearbyActors({manager: this.world.entityManager as unknown as Manager,
        maps: this.maps, player: this.player, references: this.liveReferences, ground: this.sourceGroundOrder, scripts: this.scripts})
    }
    if (this.draftGroundQueries && this.nativeContainerInventory && this.containerBirths && this.gold && this.nativeItemTransfers && this.itemDecay && this.itemBirthTerrains) {
      this.goldGroundTransfers = new AuthorityGoldGroundTransfers({ownership: this.ownership, gold: this.gold,
        containers: this.containerBirths, inventory: this.nativeContainerInventory, transfers: this.nativeItemTransfers,
        decay: this.itemDecay, queries: this.draftGroundQueries, maps: this.maps,
        terrainAt: (mapId, location) => this.itemBirthTerrains!.terrainAt(mapId, location),
        assertDraft: draft => this.scripts.engine.assertDraft(draft),
        // Explicit local-authority execution policy; this is not an imported
        // native process-global multiplayer flag or a client mutation grant.
        executionFlags: () => 0})
    }
    if (this.goldGroundTransfers && this.merchantInventoryHost) this.nativeItemDrops = new AuthorityWholeItemDrop({ownership: this.ownership,
      lifecycle: this.items, merchant: this.merchantInventoryHost, groundTransfers: this.goldGroundTransfers,
      ...(this.gold ? {gold: this.gold} : {}),
      executionFlags: () => 0, assertDraft: draft => this.scripts.engine.assertDraft(draft), invokeDrop: (id, holderId, draft, invocation) => {
        const attachmentId = `${id}#5`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({scriptId: binding.scriptId, attachmentId, attachmentPoint: 5, attacheeId: id,
          triggererId: holderId === this.player.sourcePath ? this.player.id : holderId, playerId: invocation.playerId ?? null}) : true
      }})
    if (originalContent && this.namedItemTransfers && this.nativeItemTransfers) this.dialogueItemGifts = new AuthorityDialogueItemGifts({
      ownership: this.ownership, namedTransfers: this.namedItemTransfers, nativeTransfers: this.nativeItemTransfers,
      lifecycle: this.items, scripts: this.scripts, ...(this.goldGroundTransfers ? {ground: this.goldGroundTransfers} : {})})
    if (this.containerBirths && this.itemDecay) this.junkPiles = new AuthorityJunkPileMaintenance({ownership: this.ownership,
      containers: this.containerBirths, lifecycle: this.items, decay: this.itemDecay,
      ...(this.goldGroundTransfers ? {groundTransfers: this.goldGroundTransfers} : {}), executionFlags: () => 0,
      assertDraft: draft => this.scripts.engine.assertDraft(draft), invokeDestroyHook: (id, draft, invocation) => {
        const attachmentId = `${id}#2`, binding = draft.attachmentBinding(attachmentId)
        return binding ? draft.invoke({scriptId: binding.scriptId, attachmentId, attachmentPoint: 2,
          attacheeId: id, triggererId: id, playerId: invocation.playerId ?? null}) : true
      }})
    if (this.junkPiles && this.nativeItemTransfers) this.nativeItemTransfers.bindJunkPiles(this.junkPiles)
    if (itemSpellExecution?.kind === 'source') {
      if (!this.groundSources || !this.calendar) throw new Error('Source map lighting requires original ground and calendar owners')
      this.originalMapLighting = await loadOriginalMapLightingContent(
        await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalMapLighting.json', 65536),
        {readBytes: path => this.assetLoader.loadFile(path)}, {maps: this.maps, sources: this.groundSources})
      if (!this.originalMapLighting) throw new Error('Source spell execution requires recovered map lighting')
    }
    if (objectLightContent) {
      const manager = this.world.entityManager as unknown as Manager,
        admission = assertOriginalObjectLightGeometry(objectLightContent, manager, this.maps, this.player,
          this.originalMapLighting ? {content: this.originalMapLighting, sources: this.groundSources!, hour: this.calendar!.hour()} : undefined)
      this.objectLightSeeds = new AuthorityObjectLightSeeds({content: objectLightContent, manager, maps: this.maps,
        references: this.liveReferences, ...(this.referenceSourceRows ? {sourceRows: this.referenceSourceRows} : {}),
        ...(startup ? {startupTemplates: startup.templates} : {}), ...(generatorContent ? {generatorContent} : {}),
        ...(this.npcBirths ? {npcBirths: this.npcBirths} : {}), ...(this.itemBirths ? {itemBirths: this.itemBirths} : {}),
        ...(this.containerBirths ? {containerBirths: this.containerBirths} : {}), ...(this.gold ? {gold: this.gold} : {}),
        ...(this.projectileBirths?{projectileBirths:this.projectileBirths}:{}),
        ...(this.bloodBirths?{bloodBirths:this.bloodBirths}:{}),
        ...(ownedObjectLightSeeds ? {owned: ownedObjectLightSeeds} : {})})
      this.objectLights = new AuthorityObjectLights({content: objectLightContent, manager, maps: this.maps, player: this.player,
        scripts: this.scripts, initializeOwners: false, ambient: admission.ambient,
        ...(this.options.pcMotion ? {completePopulationReviews: true} : {}),
        sourceOffset: actor => this.sourceScreenOffset(actor)})
      const universe = this.captureReferenceUniverse(), registry = manager.entities,
        references = this.liveReferences.prepareUniverse(registry, universe)
      let initial: PreparedAuthoritySpatialMoves | undefined, started = false, publishing = false
      try {
        // Explicit modern bootstrap policy: admit the complete authenticated
        // initial population, then synchronize its unheld objects in registry
        // order. This is not a claim about the native game's bootstrap order.
        const lightOperations: ObjectLightPopulationOperation[] = []
        for (const {row, actor} of readAuthorityRuntimeReferenceCandidate(references.allocations, this.liveReferences, manager, registry)) {
          if (!row.active || !actor) continue
          lightOperations.push({kind: 'admit', actor})
          if (!actor.base.flags.has('Inventory') && actor.item?.parent == null) lightOperations.push({kind: 'synchronize', actor,
            mapId: actor.map.id!, location: position(actor), offset: this.ais.get(actor.map.id!)?.originalScreenOffset(actor.sourcePath) ??
              [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0]})
        }
        // Even this metadata-only population bootstrap replaces the reference
        // generation. Rebind the ground journal through the same candidate;
        // its existing links and insertion order remain unchanged.
        initial = this.prepareReferenceWorldCommit(references, registry, {lightOperations,
          ...(this.spatialJournal ? {links: this.spatialJournal.prepare([], {allocations: references.allocations, registry})} : {})})
        initial.preflightApply(); started = true; initial.apply(); publishing = true; initial.publish()
      } catch (error) {
        if (started && !publishing) {initial!.preflightRollback(); initial!.rollback()}
        else if (initial) initial.discard()
        else references.discard()
        throw error
      } finally {initial?.discard()}
    }
    if (itemSpellExecution?.kind !== 'source' && (this.eyeCandyContent || this.spellEyeCandyContent)) {
      this.eyeCandyPool = new AuthorityEyeCandyPool({map: this.map, epoch: () => this.scriptEpoch,
        ...(this.eyeCandyContent ? {script: this.eyeCandyContent} : {}), ...(this.spellEyeCandyContent ? {spell: this.spellEyeCandyContent} : {}),
        assertDraft: draft => this.scripts.engine.assertDraft(draft), actors: this.resources.publicView().actors.map(actor => {
          const entity = actor.id === this.player.id ? this.player : authorityEntities(this.map).find(row => row.sourcePath === actor.id)
          if (!entity) throw new Error('EyeCandy actor allocation is absent')
          return {id: actor.id, entity}
        })})
      if (this.eyeCandyContent) this.scriptEyeCandy = new AuthorityScriptEyeCandy({pool: this.eyeCandyPool, content: this.eyeCandyContent})
      if (this.spellEyeCandyContent) this.spellEyeCandy = new AuthoritySpellEyeCandy({pool: this.eyeCandyPool, content: this.spellEyeCandyContent})
    }
    if (this.itemSpellContent) {
      if (!this.merchantInventoryHost || !this.spellGoalContent)
        throw new Error('Original item spells require their genuine inventory and goal services')
      this.originalSpellRuns = new AuthorityOriginalSpellRuns({manager: this.world.entityManager as unknown as Manager,
        map: this.map, player: this.player, references: this.liveReferences, ownership: this.ownership,
        merchant: this.merchantInventoryHost, scripts: this.scripts, resources: this.resources, content: this.itemSpellContent,
        ...(this.itemSpellContent.definition(189)&&this.calendar&&this.itemBirthTerrains?{timed:{calendar:this.calendar,terrain:captureOriginalRouteTerrainCatalog(this.itemBirthTerrains)}}:{})})
      if (itemSpellExecution) {
        if (!this.spellEyeCandyContent) throw new Error('Item-spell execution requires its verified spell artwork')
        const manager = this.world.entityManager as unknown as Manager
        if (itemSpellExecution.kind === 'owned' && !this.objectLights) this.ownedSpellLights = new AuthorityObjectLights({manager, maps: this.maps, player: this.player, scripts: this.scripts,
          ownedEmpty: {profile: 'owned-five-empty-light-slots-v1', resources: this.resources, bindings: [{actor: this.player, initialRenderWord: 0}]}})
        const admission = {manager, map: this.map, player: this.player, scripts: this.scripts, references: this.liveReferences, resources: this.resources}
        const geometry = Object.freeze({mode: 'isometric' as const, origin: Object.freeze({x: 0n, y: 0n}),
          limits: Object.freeze({x: BigInt(this.map.height * Sector.Height), y: BigInt(this.map.width * Sector.Width)}), zoom: 0})
        if (itemSpellExecution.kind === 'source' && itemSpellExecution.admission === 'editor-occupancy') {
          if (!this.groundSources || !this.editorSpellSourceBaseline) throw new Error('Editor source spell execution lost its captured initial suppliers')
          this.originalSpellAdmission = new AuthorityEditorSpellAdmissionWorld({...admission, doors: this.doors,
            geometry, sources: this.groundSources, baseline: this.editorSpellSourceBaseline})
          this.editorSpellSourceBaseline.dispose(); this.editorSpellSourceBaseline = null
        } else {
          if (itemSpellExecution.kind === 'source' && !(this.sourceGroundOrder && this.sourceHistory && this.referenceSourceRows))
            throw Object.assign(new Error('Native source spell execution requires certified runtime aggregate ground history; editor worlds require an explicit editor execution profile'),
              {code: 'UNSUPPORTED_SOURCE_SPELL_ADMISSION_WORLD'})
          this.originalSpellAdmission = this.sourceGroundOrder && this.sourceHistory && this.referenceSourceRows ?
            new AuthorityOriginalSpellAdmissionWorld({...admission, order: this.sourceGroundOrder, history: this.sourceHistory,
              initialRows: this.referenceSourceRows, doors: this.doors, geometry}) : new AuthorityOriginalSelfSpellAdmissionWorld(admission)
        }
        if (itemSpellExecution.kind === 'source') {
          const target = authorityEntities(this.map).find(actor => actor.sourcePath === itemSpellExecution.targetId)
          if (this.itemSpellContent.definition(150)?.range !== 2) throw new Error('Selected source Salve execution requires the verified native range2')
          if (!target || !objectLightContent || !this.objectLights || !this.originalSocial || !this.originalCampaign || !this.originalCampaignContent ||
              !(this.originalSpellAdmission instanceof AuthorityOriginalSpellAdmissionWorld || this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld)) throw new Error('Source item-spell execution requires its genuine world, actor, campaign, light and admission services')
          this.sourceSpellWorld = new AuthorityOriginalSpellWorld({manager, map: this.map, maps: this.maps, player: this.player, target,
            scripts: this.scripts, resources: this.resources, references: this.liveReferences, ownership: this.ownership, catalog: originalContent!.catalog, social: this.originalSocial,
            progression: this.progression, campaign: this.originalCampaign, content: this.originalCampaignContent,
            admission: this.originalSpellAdmission, lightContent: objectLightContent, overlayLights: this.objectLights,
            eyeCandyContent: this.spellEyeCandyContent, ...(this.options.pcMotion ? {pcMotion: this.options.pcMotion} : {}), realtime: true, epoch: () => this.scriptEpoch, retired: this.itemSpellRetirementNotification()})
          // A synchronous startup supplier may have stopped the server before
          // this newly constructed World was assigned to its real owner.
          if(this.stopped)retireAuthorityOriginalPickupCounter(this.sourceSpellWorld)
          this.eyeCandyPool = this.sourceSpellWorld.pool
          this.spellEyeCandy = new AuthoritySpellEyeCandy({pool: this.eyeCandyPool, content: this.spellEyeCandyContent})
        } else {
          if (!this.spellEyeCandy || !this.combat.supported || this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld)
            throw new Error('Owned item-spell execution requires authored combat and its owned/native admission service')
          this.ownedItemSpellBackend = new AuthorityOwnedItemSpellBackend({manager, map: this.map, player: this.player, scripts: this.scripts,
            resources: this.resources, combat: this.combat, progression: this.progression, ownership: this.ownership,
            admission: this.originalSpellAdmission, eyeCandy: this.spellEyeCandy, overlayPool: this.eyeCandyPool!,
            overlayLights: this.objectLights ?? this.ownedSpellLights!, spellStorage: itemSpellExecution.spellStorage, retired: this.itemSpellRetirementNotification()})
        }
        this.originalSpellCasting = new AuthorityOriginalSpellCasting({manager, map: this.map, player: this.player, scripts: this.scripts,
          runs: this.originalSpellRuns, references: this.liveReferences, content: this.itemSpellContent, goals: this.spellGoalContent,
          eyeCandy: this.spellEyeCandyContent, backend: this.itemSpellBackend!})
        if(this.sourceSpellWorld)sourceWorldBindCasting.call(this.sourceSpellWorld,this.originalSpellCasting)
        this.publishedItemSpellInventoryContext = this.itemSpellInventoryContext({resources: this.resources.publicView(), combat: this.combat.publicView()})
        this.publishedItemSpellActionContext = this.itemSpellActionContext()
      }
    }
    // This explicit optional content remains inside the real startup capture.
    // Source6 has no declaration, so neither its captured records nor its final
    // identity changes. Loading clips does not enable a mutable PC AID owner.
    // v4 also names four death clips, each with four palettes and eight
    // rotations. Bound this asset manifest separately from small gameplay rules.
    const pcMotionDocument = await loadOptionalRules(this.assetLoader, dataPath, 'rules/OriginalPcMotion.json', 1024 * 1024)
    this.assertWorldLoading()
    let pcMotionIdentity: string | null = null
    if (pcMotionDocument !== null) {
      if (!this.sourceSpellWorld) throw new Error('Original PC motion content requires the selected source spell world')
      pcMotionIdentity = await this.sourceSpellWorld.loadPcMotionContent(capture)
      this.assertWorldLoading()
    }
    if (this.options.pcMotion && (!pcMotionIdentity || !this.pcMotionOwner))
      throw new Error('Controlled source PC Walk requires genuine editor source motion content and owner')
    let npcMotionIdentity: string | null = null
    if(this.options.npcMotion?.profile==='source-critter-motion-v1'){
      if(!originalContent||!objectLightContent)throw new Error('Generic NPC motion requires genuine Source content and lights')
      npcMotionIdentity=await this.loadNpcMovementRoster(capture,originalContent.catalog,objectLightContent)
    } else if (this.options.npcMotion) {
      if (!this.options.pcMotion || !this.pcMotionOwner || !this.sourceSpellWorld || !this.groundSources || !this.liveReferences ||
          !objectLightContent || !this.objectLights || !originalContent || !(this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld))
        throw new Error('Selected source NPC motion requires the genuine source editor, PC motion, inventory and light world')
      const manager = this.world.entityManager as unknown as Manager, actor = authorityEntities(this.map).find(row => row.sourcePath === NPC_MOTION_SOURCE)
      if (!actor) throw new Error('Selected source NPC motion requires the exact loaded Lukan allocation')
      if ([...this.ais.values()].some(ai => AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === NPC_MOTION_SOURCE)))
        throw new Error('Selected source NPC motion cannot share its actor with an existing AI movement owner')
      const reader = captureOriginalNpcMotionContentReader(capture, this.assetLoader as unknown as AssetLoader)
      this.npcMotionReader = reader
      let content: OriginalNpcMotionContent | undefined, inputs: AuthorityOriginalNpcMotionInputs | undefined, motion: AuthorityOriginalNpcMotion | undefined
      try {
        content = await loadOriginalNpcMotionContent({manager, map: this.map, player: this.player, actor,
          scripts: this.scripts, catalog: originalContent.catalog, reader, lightContent: objectLightContent})
        this.assertWorldLoading()
        if (!this.npcMotionSourceBaseline) throw new Error('Selected source NPC motion lost its pre-startup allocation proof')
        inputs = new AuthorityOriginalNpcMotionInputs({manager, map: this.map, player: this.player, scripts: this.scripts,
          resources: this.resources, ownership: this.ownership, catalog: originalContent.catalog, groundSources: this.groundSources,
          actorIds: Object.freeze([NPC_MOTION_SOURCE]), sourceBaseline: this.npcMotionSourceBaseline})
        this.npcMotionSourceBaseline.dispose(); this.npcMotionSourceBaseline = null
        motion = new AuthorityOriginalNpcMotion({manager, maps: this.maps, map: this.map, player: this.player, actor,
          scripts: this.scripts, resources: this.resources, references: this.liveReferences, lights: this.objectLights,
          catalog: originalContent.catalog, inputs, content})
        npcWorldBind.call(this.sourceSpellWorld, motion, inputs, actor)
        // SourceWorld owns these SAME semantic owners; the Server keeps only
        // their trusted alias and immutable content lifetime for bootstrap/stop.
        this.npcMotionInputs = inputs; this.npcMotionActor = actor; this.npcMotionContent = content
        npcMotionIdentity = content.identity
        inputs = undefined; motion = undefined; content = undefined
      } catch (error) {
        motion?.dispose(); inputs?.dispose(); content?.dispose(); reader.dispose(); this.npcMotionReader = null
        throw error
      }
    }
    if (this.#floatingSpeechConfig) {
      if (this.options.npcMotion || this.options.npcRun || !this.options.pcMotion || !this.pcMotionOwner || !this.sourceSpellWorld ||
          !this.groundSources || !this.liveReferences || !objectLightContent || !this.objectLights || !originalContent ||
          !(this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld))
        throw new Error('Original speech turning requires the genuine Source actor-animation world')
      const manager = this.world.entityManager as unknown as Manager,
        actor = authorityEntities(this.map).find(row => row.sourcePath === NPC_MOTION_SOURCE)
      if (!actor || !this.npcMotionSourceBaseline) throw new Error('Original speech turning lost its pre-startup actor allocation')
      if ([...this.ais.values()].some(ai => AuthorityAi.prototype.snapshots.call(ai).some(row => row.id === actor.sourcePath)))
        throw new Error('Original actor turning cannot share its current-word writer with hybrid movement')
      const reader = captureOriginalNpcMotionContentReader(capture, this.assetLoader as unknown as AssetLoader)
      let content: OriginalNpcMotionContent | undefined, inputs: AuthorityOriginalNpcMotionInputs | undefined
      try {
        content = await loadOriginalNpcMotionContent({manager, map: this.map, player: this.player, actor,
          scripts: this.scripts, catalog: originalContent.catalog, reader, lightContent: objectLightContent})
        this.assertWorldLoading()
        inputs = new AuthorityOriginalNpcMotionInputs({manager, map: this.map, player: this.player, scripts: this.scripts,
          resources: this.resources, ownership: this.ownership, catalog: originalContent.catalog, groundSources: this.groundSources,
          actorIds: Object.freeze([actor.sourcePath]), sourceBaseline: this.npcMotionSourceBaseline})
        this.npcMotionSourceBaseline.dispose(); this.npcMotionSourceBaseline = null
        actorAnimationEnroll.call(this.sourceSpellWorld,actor,inputs,content)
        this.actorAnimationInputs = inputs
        this.actorAnimationAssets.push(Object.freeze({actor, content, reader}))
        inputs = undefined; content = undefined
      } catch (error) {inputs?.dispose(); content?.dispose(); reader.dispose(); throw error}
    }
    this.contentIdentity = createHash('sha256').update(capture.finish(this.mapId)).update(this.scripts.contentIdentity).update(generatorContent?.identity ?? '').update(calendarContent?.identity ?? '').update(this.originalCampaign?.definition.contentIdentity ?? '').update(newspaperContent?.identity ?? '').update(this.writtenContent?.identity ?? '').update(this.writtenAssets?.identity ?? '').update(this.expertiseContent?.identity ?? '').update(this.inventoryRecipeContent?.identity ?? '').update(this.containerBirthContent?.identity ?? '').update(this.merchantBuyContent?.identity ?? '').update(this.itemBirthTerrains?.identity ?? '').update(this.groundSources?.identity ?? '').update(this.groundReferences?.identity ?? '').update(this.runtimeReferences?.identity ?? '').update(this.tileScripts?.identity ?? '').update(this.sectorScripts?.identity ?? '').update(this.positionTerrain?.identity ?? '').update(this.objectLights?.identity ?? '').update(this.townmaps?.identity ?? '').update(jumpPointContent?.identity ?? '').update(originalKeys?.identity ?? '').update(originalKeyLifecycle?.identity ?? '').digest('hex')
    this.contentIdentity = createHash('sha256').update(this.contentIdentity).update(this.liveReferences.identity).update(this.sourceGroundOrder?.identity ?? '').update(this.objectDescriptions?.identity ?? '').update(this.selectedDetailText?.identity ?? '').update(this.selectedIcons?.identity ?? '').update(ownedObjectLightSeeds?.identity ?? '').update(this.potionContent?.identity ?? '').update(this.ownedInventoryGeometry?.identity ?? '').update(this.eyeCandyContent?.identity ?? '').update(this.itemDecay?.contentIdentity ?? '').update(this.itemSpellContent?.identity ?? '').update(this.spellGoalContent?.identity ?? '').update(this.spellEyeCandyContent?.identity ?? '').update(itemSpellExecution?.identity ?? '').update(this.itemSpellBackend?.policyIdentity ?? '').update(this.ownedSpellLights?.identity ?? '').update(this.originalMapLighting?.identity ?? '').digest('hex')
    for(const content of this.#sourceAttackMotionContents.values())this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(content.profile==='source17092-attack-motion-art-v1'?'source17092-attack-motion-content-v1':'source17208-attack-motion-content-v1').update(content.identity).digest('hex')
    if(this.#nativeCombatPolicy)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.#nativeCombatPolicy.profile).update(this.#nativeCombatPolicy.actorId).digest('hex')
    if(this.#nativeCombatPolicy)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update('source-native-provoked-fighting-v2:game-clock250:original-focus:equipment:4AC6E0:4AC7B0:4AC910:idle2-yields').digest('hex')
    if(this.#sourceAttackTargetIdentity)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.#sourceAttackTargetIdentity).digest('hex')
    if(this.#nativeCombatAiPolicy)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(JSON.stringify(this.#nativeCombatAiPolicy)).digest('hex')
    if(this.#weaponEyeCandyContent)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update('source-weapon-eye-candy-content-v1').update(this.#weaponEyeCandyContent.identity).digest('hex')
    if(this.ammoBirthContent)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.ammoBirthContent.identity).digest('hex')
    if(this.projectileBirthContent)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.projectileBirthContent.identity).digest('hex')
    if(this.bloodBirthContent)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.bloodBirthContent.identity).update('source-blood-goal0-v2:explicit-scenery:common-clock:frame:decay24:destruction:rollback').digest('hex')
    if(this.projectileArtContent)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.projectileArtContent.identity).digest('hex')
    if(this.#nativeAmmoProfileAvailable())this.contentIdentity=createHash('sha256').update(this.contentIdentity).update('source-existing-pile-ammunition-native-v2:common216-not-found-or-run-bit80:fresh40:post-snapshot-owner-refresh:independent-motion-refused:no-append').digest('hex')
    if(this.#floatingSpeechConfig)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.#floatingSpeechConfig.identity).digest('hex')
    if(this.#nativeCombatPolicy&&this.originalLockContent&&this.calendar)
      this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(sourceObjectLocksIdentity(this.originalLockContent,this.calendar)).digest('hex')
    if (pcMotionIdentity !== null) this.contentIdentity = createHash('sha256').update(this.contentIdentity).update(pcMotionIdentity).digest('hex')
    for (const {content} of this.actorAnimationAssets)
      this.contentIdentity = createHash('sha256').update(this.contentIdentity).update('original-actor-animation-v1').update(content.identity).digest('hex')
    if (this.originalActorMetadata) this.contentIdentity = createHash('sha256').update(this.contentIdentity).update(this.originalActorMetadata.contentIdentity).digest('hex')
    if (this.options.pcMotion) this.contentIdentity = createHash('sha256').update(this.contentIdentity).update(PC_WALK_POLICY).digest('hex')
    if (npcMotionIdentity !== null) this.contentIdentity = createHash('sha256').update(this.contentIdentity).update(npcMotionIdentity).update(this.options.npcMotion?.profile==='source-critter-motion-v1'?NPC_MOVEMENT_ROSTER_POLICY:NPC_MOTION_POLICY).digest('hex')
    if(this.options.npcRun){
      if(!originalContent)throw new Error('Source NPC run clock requires the captured source social catalog')
      this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(this.options.npcMotion?.profile==='source-critter-motion-v1'?this.prepareNpcMovementRoutes(originalContent.catalog):this.prepareNpcRunRoute(originalContent.catalog)).digest('hex')
    }
    if(this.options.npcAgenda)this.contentIdentity=createHash('sha256').update(this.contentIdentity).update('source-critter-recurring-agenda-v1:cold-event10:game-clock:source-targets:unimported-realtime-default-ai').digest('hex')
    if(this.options.npcMotion&&this.sourceSpellWorld){
      if(itemSpellExecution?.kind!=='source'||!originalContent||this.scriptEyeCandy||this.ownedItemSpellBackend||!this.options.pcMotion)
        throw new Error('NPC Source goal policy requires the finite fresh Source writer branch')
      const identity='fresh-source-finite-scenery-goals-muted-v1'
      this.contentIdentity=createHash('sha256').update(this.contentIdentity).update(identity).digest('hex')
      this.#npcRouteSourcePolicy=Object.freeze({identity,contentIdentity:this.contentIdentity,catalog:originalContent.catalog,
        suppliers:Object.freeze(this.npcRouteSourceSuppliers(originalContent.catalog))})
      bindNpcRouteSourceServer(this.sourceSpellWorld,this)
      if(this.npcRunRoute)bindAuthorityOriginalNpcRoutePlanningServer(this.npcRunRoute,this)
      for(const row of this.#npcMovementFactories)bindAuthorityOriginalNpcRoutePlanningServer(row.route,this)
    }
    // Names are private presentation only. Text edits must not invalidate an
    // otherwise compatible ownership checkpoint, and never hot-reload rules.
    this.itemDisplay = await loadItemDisplayCatalog(dataPath)
    this.assertWorldLoading()
    // Notification is irreversible even if a local observer throws.
    const startupPublication = this.startingInventoryPending
    this.startingInventoryPending = null
    startupPublication?.publish()
    // The finite Source policy is already sealed; wait for actual startup
    // publication before capturing the quiescent Casting clock/cold Queue.
    // Attest the actual Source factory roles after startup publication. A
    // caller cannot substitute an independently constructed AI or spell world.
    if(itemSpellExecution?.kind==='source'&&this.options.pcMotion&&!this.options.npcMotion&&!this.options.npcRun&&this.sourceSpellWorld&&
      this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld&&this.originalSpellCasting&&this.eyeCandyPool&&this.originalSocial&&this.liveReferences&&
      originalContent&&actorMetadataNpcIds&&this.originalNearbyActors&&this.sourceGroundOrder&&!this.scriptEyeCandy&&!this.ownedItemSpellBackend) {
      this.#speechFacingOwners=Object.freeze({world:this.sourceSpellWorld,manager:this.world.entityManager as unknown as Manager,maps:this.maps,map:this.map,player:this.player,
        scripts:this.scripts,resources:this.resources,references:this.liveReferences,social:this.originalSocial,admission:this.originalSpellAdmission,
        casting:this.originalSpellCasting,pool:this.eyeCandyPool,content:originalContent,nearby:this.originalNearbyActors,ground:this.sourceGroundOrder})
    }
    // The declaration was captured in the initial loader window. Attest only
    // the genuine post-startup runtime identities here; this does not create a
    // Native owner, request an Attack, or borrow speech presentation policy.
    if((sourceAttackFactoryApply(npcPlanningMapSize,this.#sourceAttackInitialMetadata,[]) as number)>0){
      npcPlanningCheck(!this.#sourceAttackFactory&&!this.stopped&&!this.worldFault&&this.sourceSpellWorld&&this.originalSpellCasting&&this.eyeCandyPool&&this.liveReferences&&this.sourceGroundOrder&&this.originalSpellAdmission&&this.doors&&this.spatialJournal&&
        sourceAttackFactoryApply(ammoNativeWorldShared,this.sourceSpellWorld,[])===true,'declared Source Attack inputs require the actual shared Source factory')
      this.#sourceAttackFactoryWorld=this.world
      npcPlanningCheck(this.itemSpellContent&&!this.#sourceAttackSpellContent,'initial Source spell content required')
      assertOriginalItemSpellContent(this.itemSpellContent)
      this.#sourceAttackSpellContent=this.itemSpellContent
      this.#sourceAttackFactory=npcPlanningFreeze({world:this.sourceSpellWorld,manager:this.world.entityManager as unknown as Manager,maps:this.maps,map:this.map,player:this.player,
        scripts:this.scripts,resources:this.resources,references:this.liveReferences,casting:this.originalSpellCasting,pool:this.eyeCandyPool,ground:this.sourceGroundOrder,spatial:this.spatialJournal!,admission:this.originalSpellAdmission!,doors:this.doors})
    }
    if(this.options.npcRun?.profile==='source-critter-scripted-movement-v1')this.bindNpcMovementClocks()
    else if(this.options.npcRun)this.bindNpcRunClock()
    if(this.actorAnimationAssets.some(row=>row.kind!=='native-impact'))actorAnimationBindServer.call(this.sourceSpellWorld!,this)
    if(this.#floatingSpeechConfig)this.resetOriginalFloatingSpeech()
    if(this.#npcHealingSource){
      this.contentIdentity=createHash('sha256').update(this.contentIdentity).update('source-npc17102-standalone-heal33-34-v2:sole-common216:near1:realtime:raw-zero-offset:modern-render-seed0:idle-checkpoint62:public-H-dialog9-fee-queue-v1').digest('hex')
      this.#bindNpcHealingQueue()
    }
    this.#bindNativeAmmoRuntime()
    if(this.expertiseContent){
      if(!this.sourceSpellWorld||!this.liveReferences)throw new Error('Expertise effects require the actual Source world and References')
      this.#expertiseEffects=new AuthorityOriginalExpertiseEffects({world:this.sourceSpellWorld,scripts:this.scripts,resources:this.resources,ownership:this.ownership,references:this.liveReferences,content:this.expertiseContent})
    }
    if(this.#sourceAttackFactory){
      npcPlanningCheck(originalContent&&this.ammunition&&this.groundSources&&this.originalSocial&&this.itemBirthTerrains&&this.#npcPlanningSourceOffset,'Source Attack planning requires actual initial world content')
      this.#attackPlanningFactory=npcPlanningFreeze({dialogueQueries:this.staticReferenceQueries,portalActions:this.originalPortals,ammunition:this.ammunition,projectiles:this.projectileBirths,soundPresentation:'server-muted-v1',queryExclusionMask:3,attack:this.#sourceAttackFactory,ownership:this.ownership,social:this.originalSocial,sources:this.groundSources,
        terrains:this.itemBirthTerrains,tileScripts:this.tileScripts,jumpPoints:jumpPointContent,terrain:captureOriginalRouteTerrainCatalog(this.itemBirthTerrains),options:this.options,contentIdentity:this.contentIdentity,scenerySuppliers:npcPlanningFreeze(attackScenerySuppliers(this)),catalog:originalContent.catalog})
    }
    this.#bindNativeCombatRuntime()
    if(this.itemSpellContent?.definition(189)&&this.#expertiseEffects&&this.#sourceAttackFactory&&this.sourceSpellWorld){
      const backend=ammoNativeApply(ammoNativeBackend,this.sourceSpellWorld,[]) as AuthorityOriginalItemSpellBackend
      bindAuthorityOriginalTimedSpellComponentServer(backend,this)
    }
    this.#bindNpcDestruction()
    if(schematicContent){
      if(!this.sourceSpellWorld||!this.#expertiseEffects||!this.itemBirths||!this.nativeItemTransfers||!this.merchantInventoryHost||!this.inventoryRecipeContent)throw new Error('Original schematics require the actual Source item services')
      this.#schematics=new AuthorityOriginalSchematics({world:this.sourceSpellWorld,scripts:this.scripts,ownership:this.ownership,births:this.itemBirths,lifecycle:this.items,transfers:this.nativeItemTransfers,ammunition:this.ammunition,expertise:this.#expertiseEffects,merchant:this.merchantInventoryHost,writtenStarts:this.#writtenStarts,inventory:this.inventoryRecipeContent,content:schematicContent,display:this.itemDisplay})
    }
    if(this.bloodBirths&&this.sourceSpellWorld&&this.sourceGroundOrder&&this.spatialJournal&&this.objectLights&&this.liveReferences){
      this.#bloodAnimationServices=Object.freeze({owner:this.bloodBirths,world:this.sourceSpellWorld,manager:this.world.entityManager as unknown as Manager,map:this.map,maps:this.maps,
        player:this.player,scripts:this.scripts,references:this.liveReferences,lights:this.objectLights,ground:this.sourceGroundOrder,spatial:this.spatialJournal,calendar:this.calendar,terrain:captureOriginalRouteTerrainCatalog(this.itemBirthTerrains!)})
      bindAuthorityOriginalBloodAnimationServer(this.sourceSpellWorld,this)
    }
    if (this.#nativeCombatRuntime && this.originalLockContent && this.groundSources && this.liveReferences && this.calendar) {
      const world=this.#nativeCombatRuntime.world,content=this.originalLockContent
      // Source Visual/prototype fields remain initial input. Actual Door
      // words belong to the existing shared World; other inanimate words are
      // immutable Source seeds until their defining artwork writer exists.
      const frame=(entity:AuthorityEntity,draft:ScriptTransactionDraft):number=>{
        const source=readOriginalObjectLockSource(content,entity)
        if(!source)throw new Error('Actual Source lock artwork seed required')
        if(source.type==='Portal'&&this.doors.sourcePortal(source.id,entity.map))
          return originalObjectArtFrame(readAuthorityOriginalScriptPortalAid(world,this.scripts,source.id,draft))
        return originalObjectArtFrame(source.fields.currentAid.value)
      }
      this.sourceObjectLocks=new AuthoritySourceObjectLocks({sources:this.groundSources,content,manager:this.world.entityManager as unknown as Manager,
        map:this.map,player:this.player,scripts:this.scripts,references:this.liveReferences,calendar:this.calendar,
        portalIsOpen:(entity,draft)=>frame(entity,draft)!==0,
        togglePortal:(entity,draft)=>toggleAuthorityOriginalScriptPortalFrames(world,this.scripts,entity.sourcePath,draft),
        currentArtFrame:frame,
        decrementCurrentAid:()=>{throw new Error('Source Container closing requires its defining current-AID, offset and redraw writers')},
      })
      this.doors.bindSourceLocks(this.sourceObjectLocks);this.containers.bindSourceLocks(this.sourceObjectLocks);this.originalPortals?.bindSourceLocks(this.sourceObjectLocks)
      this.#pcItemSkillFactory=Object.freeze({world,player:this.player,locks:this.sourceObjectLocks,content,calendar:this.calendar,queries:this.staticReferenceQueries})
    }
    if (newspaperContent) {
      this.originalNewspapers = new AuthorityOriginalNewspapers(newspaperContent, this.scripts.engine, this.originalCampaign!, this.calendar!)
      const initialize = this.scripts.engine.prepareHostDraft(draft => this.originalNewspapers!.initialize(draft))
      initialize.commit(); initialize.flushEffects()
    }
    if(originalContent&&this.originalSocial&&this.itemSpellContent&&dynamicFollowers.length){
      this.#followerAi=new AuthorityOriginalFollowerAi({manager:this.world.entityManager as unknown as Manager,map:this.map,maps:this.maps,ais:this.ais,
        player:this.player,scripts:this.scripts,resources:this.resources,social:this.originalSocial,catalog:originalContent.catalog,
        followerIds:dynamicFollowers.map(row=>row.objectId),
        standingArt:this.#followerStandingArt,
        canRun:id=>!this.stopped&&!this.worldFault&&!this.paused&&!this.checkpointBusy&&!this.progression.creationRequired&&this.scripts.canRunAi(id)&&this.activeConversation?.targetId!==id&&this.combat.canAct(id)&&!this.sourceSpellWorld?.followerTurnActive(id)})
      if(this.options.pcMotion&&!this.#nativeCombatPolicy&&!this.options.npcMotion&&this.actorAnimationAssets.length===0&&this.#followerStandingArt.size&&this.sourceSpellWorld){
        this.#followerAi.bindTurnWorld(this.sourceSpellWorld,this)
        for(const id of this.#followerStandingArt.keys()){
          const row=this.readFollowerTurnFactory(this.sourceSpellWorld,this.#followerAi,id)
          this.sourceSpellWorld.enrollFollowerRotation(this,this.#followerAi,id)
          this.actorAnimationAssets.push(Object.freeze({kind:'follower',actor:row.actor,content:row.content}))
        }
      }
    }
  }

  readOriginalFollowerAiOwner():AuthorityOriginalFollowerAi|null {
    const owner=this.#followerAi
    if(owner){
      if(!this.originalSocial||this.stopped||this.worldFault)throw Error('Follower runtime is unavailable')
      assertAuthorityOriginalFollowerAiWorld(owner,this.world.entityManager as unknown as Manager,this.maps,this.ais,this.scripts,this.resources,this.originalSocial,this.player)
    }
    return owner
  }
  readFollowerTurnFactory(world:AuthorityOriginalSpellWorld,owner:AuthorityOriginalFollowerAi,id:string,draft?:ScriptTransactionDraft,phase:'live'|'finalizing'='live'){
    if(owner!==this.#followerAi||this.stopped||this.worldFault||world!==this.sourceSpellWorld||!this.options.pcMotion||this.options.npcMotion||this.#nativeCombatRuntime||this.#nativeCombatPolicy||this.combat.actionPointMode!=='realtime')throw Error('Follower turn requires its genuine noncombat Source world')
    if(draft){if(phase==='finalizing')assertScriptFinalizingDraft(this.scripts.engine,draft);else this.scripts.engine.assertDraft(draft);if(this.partyDrafts.has(draft))throw Error('Follower turning and party changes require a combined AI candidate')}
    const asset=this.#followerStandingArt.get(id),found=authorityEntities(this.map).filter(actor=>actor.sourcePath===id)
    if(!asset||found.length!==1||found[0]!.base.prototype!==17256)throw Error('Follower turn lost its actual Source actor/art')
    assertAuthorityOriginalFollowerAiWorld(owner,this.world.entityManager as unknown as Manager,this.maps,this.ais,this.scripts,this.resources,this.originalSocial!,this.player)
    return Object.freeze({...asset,actor:found[0]!,ai:this.ais.get(this.map.id!)!})
  }
  /** Defining bridge for the actual captured Source blood owner and services.
   * A copied object or replaced instance field cannot supply this tuple. */
  readBloodAnimationServices(world:AuthorityOriginalSpellWorld):AuthorityOriginalBloodAnimationServices {
    if(this.stopped||this.worldFault)throw Error('Source blood server stopped or faulted')
    const b=this.#bloodAnimationServices
    if(!b||b.world!==world||this.sourceSpellWorld!==world||this.bloodBirths!==b.owner||this.world.entityManager!==b.manager as unknown||this.map!==b.map||this.maps!==b.maps||
      this.player!==b.player||this.scripts!==b.scripts||this.liveReferences!==b.references||this.objectLights!==b.lights||this.sourceGroundOrder!==b.ground||this.spatialJournal!==b.spatial||this.calendar!==b.calendar||!this.itemBirthTerrains||captureOriginalRouteTerrainCatalog(this.itemBirthTerrains)!==b.terrain)
      throw Error('Actual captured Source blood services required')
    Reflect.apply(bloodAnimationOwnerBindings,b.owner,[b.manager,b.scripts.engine,this.ownership]);return b
  }

  #pcCorpseServiceValues():AuthorityPcCorpseServices {
    const runtime=this.#nativeCombatRuntime
    if(!runtime||this.stopped||this.worldFault)throw Error('Actual active PC corpse runtime required')
    const field=(key:string):unknown=>{const d=Object.getOwnPropertyDescriptor(this,key);if(!d||!Object.hasOwn(d,'value'))throw Error('PC corpse services require own DATA');return d.value}
    if(field('sourceSpellWorld')!==runtime.world||!this.nativeItemDrops||!this.sourceGroundOrder||!this.objectLights||!this.liveReferences)throw Error('Actual complete PC corpse services required')
    assertAuthorityOriginalSourceAttackNativeMetadata(runtime.world,runtime.native)
    return Object.freeze({world:runtime.world,native:runtime.native,player:this.player,map:this.map,manager:this.world.entityManager as unknown as Manager,scripts:this.scripts,resources:this.resources,lights:this.objectLights,pool:this.eyeCandyPool!,references:this.liveReferences,ground:this.sourceGroundOrder,drops:this.nativeItemDrops,ownership:this.ownership})
  }
  pcCorpseFactory(token:object):AuthorityPcCorpseServices {
    if(this.#pcCorpseConstructing!==token||this.#pcCorpse)throw Error('Actual PC corpse constructor token required')
    return this.#pcCorpseServiceValues()
  }
  pcCorpseServices(owner:AuthorityOriginalPcCorpse):AuthorityPcCorpseServices {
    if(this.#pcCorpse!==owner)throw Error('Actual PC corpse owner required');return this.#pcCorpseServiceValues()
  }
  pcCorpseRestoreRequest(owner:AuthorityOriginalPcCorpse,raw:unknown,death:OriginalPcDeathCheckpoint|null,resources:PreparedAuthorityResources):void {
    const scope=this.#pcCorpseRestoring;if(!scope||scope.owner!==owner||owner!==this.#pcCorpse||scope.raw!==raw||scope.death!==death||scope.resources!==resources)throw Error('Actual checkpoint corpse restore request required')
    this.#pcCorpseServiceValues()
  }
  private pcCorpseSourcePose() {
    const pose=pcWalkPose.call(this.pcMotionOwner!)
    if(!this.#pcCorpse?.destroyed())return pose
    if(!pose.death?.corpse)throw Error('Destroyed PC requires its completed corpse pose')
    return Object.freeze({...pose,death:Object.freeze({...pose.death,destroyed:true as const})})
  }
  pcCorpseOwner(world:AuthorityOriginalSpellWorld):AuthorityOriginalPcCorpse|null {
    const runtime=this.#nativeCombatRuntime;if(!runtime||runtime.world!==world||this.sourceSpellWorld!==world)throw Error('Actual PC corpse World required');return this.#pcCorpse
  }
  #npcDestructionRoleValues():AuthorityNpcDestructionServices {
    const s=this.#npcDestructionRoles
    if(!s||this.stopped||this.worldFault||this.sourceSpellWorld!==s.world||(this.world.entityManager as unknown)!==s.manager||this.map!==s.map||this.player!==s.player||this.scripts!==s.scripts||this.resources!==s.resources||this.items!==s.items||this.ownership!==s.ownership||this.liveReferences!==s.references||this.sourceGroundOrder!==s.ground||this.objectLights!==s.lights||this.eyeCandyPool!==s.pool||this.nativeItemDrops!==s.drops||this.#npcCorpse!==s.corpse)throw Error('Actual Source NPC lifetime services are unavailable or replaced')
    for(const row of s.actors)if(row.kind==='native-impact'){
      const runtime=this.#nativeCombatRuntime,damage=this.#nativeNpcDamageOwners
      if(!runtime||runtime.world!==s.world||runtime.native!==row.native||runtime.inputs!==row.inputs||!damage||damage.actor!==row.actor||damage.world!==s.world||this.#sourceAttackTargetInitialMetadata.get(row.actor)!==row.metadata)throw Error('Actual World/Input/Native NPC lifetime tuple required')
    }else this.readSpeechFacingOwners()
    ;(require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).assertAuthorityNpcDestructionRoster(s.world,this,s.actors)
    return s
  }
  npcDestructionFactory(token:object):AuthorityNpcDestructionServices {
    if(this.#npcDestructionConstructing!==token||this.#npcDestruction)throw Error('Actual NPC lifetime construction token required')
    return this.#npcDestructionRoleValues()
  }
  npcDestructionServices(owner:AuthorityOriginalNpcDestruction):AuthorityNpcDestructionServices {
    if(owner!==this.#npcDestruction)throw Error('Actual NPC lifetime owner required');return this.#npcDestructionRoleValues()
  }
  assertNpcDestructionRestore(owner:AuthorityOriginalNpcDestruction,raw:unknown,clockMs:number,off:Readonly<Record<string,boolean>>):void {
    const r=this.#npcDestructionRestoring
    if(!r||r.owner!==owner||r.raw!==raw||r.clockMs!==clockMs||r.off!==off||owner!==this.#npcDestruction)throw Error('Actual checkpoint lifetime restore request required')
    this.#npcDestructionRoleValues()
  }
  assertNpcDestructionAiEventsAbsent(world:AuthorityOriginalSpellWorld,owner:AuthorityOriginalNpcDestruction,draft:ScriptTransactionDraft):void {
    const s=readAuthorityNpcDestructionOperation(owner,world,draft,'ai'),actor=s.actor
    if(this.#npcDestruction!==owner||this.#npcDestructionRoleValues().world!==world)throw Error('Actual executing direct NPC AI removal required')
    if(this.#npcAgenda&&this.readNpcAgendaServerContext(this.#npcAgenda).rows.some(row=>row.actor===actor))throw Error('Direct NPC destruction requires its actual Source agenda event10 cancellation')
    if(this.#npcMovementRuntime.some(row=>row.actor===actor)||[...this.ais.values()].some(ai=>AuthorityAi.prototype.snapshots.call(ai).some(row=>row.id===actor.sourcePath)))throw Error('Direct NPC destruction reached another AI or movement owner')
  }
  npcDirectPhysicalExpected(corpse:AuthorityOriginalNpcCorpse,actor:AuthorityEntity):boolean {if(corpse!==this.#npcCorpse)throw Error('Actual NPC corpse physical join required');return this.#npcDestruction?readNpcDirectPhysicalExpected(this.#npcDestruction,actor):false}
  #bindNpcDestruction():void {
    if(!this.#speechFacingOwners&&!this.#nativeCombatRuntime||!this.sourceSpellWorld||!this.objectLights||!this.eyeCandyPool||!this.liveReferences||!this.sourceGroundOrder||!this.nativeItemDrops||!this.actorAnimationAssets.length)return
    if(this.#npcDestruction||this.#npcDestructionRoles)throw Error('NPC lifetime is already bound')
    const api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),actors=api.readAuthorityNpcDestructionRoster(this.sourceSpellWorld,this)
    if(actors.length===0)return
    this.#npcDestructionRoles=Object.freeze({world:this.sourceSpellWorld,manager:this.world.entityManager as unknown as Manager,map:this.map,player:this.player,scripts:this.scripts,resources:this.resources,items:this.items,lights:this.objectLights,pool:this.eyeCandyPool,references:this.liveReferences,ground:this.sourceGroundOrder,drops:this.nativeItemDrops,ownership:this.ownership,corpse:this.#npcCorpse,actors})
    const token=Object.freeze({});this.#npcDestructionConstructing=token
    try{this.#npcDestruction=new AuthorityOriginalNpcDestruction(this,token);api.bindAuthorityNpcDestructionWorld(this.sourceSpellWorld,this,this.#npcDestruction,actors);this.items.bindNpcDestruction(this.#npcDestruction);this.scripts.bindNpcDestruction(this.#npcDestruction)}
    catch(error){this.#npcDestruction?.dispose();this.#npcDestruction=null;this.#npcDestructionRoles=null;throw error}finally{this.#npcDestructionConstructing=null}
  }
  #npcCorpseServiceValues():AuthorityNpcCorpseServices {
    const common=this.#pcCorpseServiceValues(),damage=this.#nativeNpcDamageOwners
    if(!damage||!this.#nativeNpcDamage||damage.world!==common.world||damage.native!==common.native||damage.resources!==common.resources||damage.actor===this.player||damage.actor===this.#nativeCombatRuntime!.actor||damage.actor.base.type!=='Npc'||this.#sourceAttackTargetInitialMetadata.get(damage.actor)!==damage.metadata)throw Error('Actual declared NPC corpse factory tuple required')
    const items=Object.getOwnPropertyDescriptor(this,'items')
    if(!items||!Object.hasOwn(items,'value')||items.value!==this.items||this.items.ownership!==common.ownership)throw Error('Actual NPC corpse item lifecycle required')
    return Object.freeze({...common,actor:damage.actor,items:this.items})
  }
  #corpseInteractionValues():CorpseInteractionServices {
    const common=this.#npcCorpseServiceValues()
    if(!this.#npcCorpse||!this.gold||this.gold.ownership!==common.ownership||!this.#nativeTargetGoldGrid||this.#nativeTargetGoldGrid.actorId!==common.actor.sourcePath)throw Error('Actual declared NPC Gold corpse services required')
    return Object.freeze({...common,corpse:this.#npcCorpse,gold:this.gold,nativeInventory:this.#nativeTargetGoldGrid})
  }
  corpseInteractionFactory(token:object):CorpseInteractionServices {
    if(this.#corpseInteractionConstructing!==token||this.#corpseInteractions)throw Error('Actual corpse interaction constructor required')
    return this.#corpseInteractionValues()
  }
  corpseInteractionServices(owner:CorpseInteractions):CorpseInteractionServices {
    if(this.#corpseInteractions!==owner)throw Error('Actual corpse interaction owner required')
    return this.#corpseInteractionValues()
  }
  npcCorpseFactory(token:object):AuthorityNpcCorpseServices {
    if(this.#npcCorpseConstructing!==token||this.#npcCorpse)throw Error('Actual NPC corpse constructor token required')
    return this.#npcCorpseServiceValues()
  }
  npcCorpseServices(owner:AuthorityOriginalNpcCorpse):AuthorityNpcCorpseServices {
    if(this.#npcCorpse!==owner)throw Error('Actual NPC corpse owner required');return this.#npcCorpseServiceValues()
  }
  npcCorpseOwner(world:AuthorityOriginalSpellWorld):AuthorityOriginalNpcCorpse|null {
    const runtime=this.#nativeCombatRuntime;if(!runtime||runtime.world!==world||this.sourceSpellWorld!==world)throw Error('Actual NPC corpse World required');return this.#npcCorpse
  }
  npcCorpseRestoreRequest(owner:AuthorityOriginalNpcCorpse,raw:unknown,death:OriginalNpcDeathCheckpoint|null,resources:PreparedAuthorityResources):void {
    const scope=this.#npcCorpseRestoring
    if(!scope||scope.owner!==owner||owner!==this.#npcCorpse||scope.raw!==raw||scope.death!==death||scope.resources!==resources)throw Error('Actual checkpoint NPC corpse restore request required')
    this.#npcCorpseServiceValues()
  }
  assertNpcCorpseAiEventsAbsent(world:AuthorityOriginalSpellWorld,owner:AuthorityOriginalNpcCorpse,draft:ScriptTransactionDraft):void {
    const s=readAuthorityNpcCorpseOperation(owner,world,draft,'ai'),actor=s.actor
    if(s.world!==world||this.#npcCorpse!==owner||this.#npcCorpseServiceValues().actor!==actor)throw Error('Actual executing NPC corpse AI removal required')
    // The declared defender is an initial Source allocation, not a generated
    // copy. Its only possible initial event10 owner is the actual Source
    // agenda. A matched row needs that owner's complete cancellation path.
    if(this.#npcAgenda&&this.readNpcAgendaServerContext(this.#npcAgenda).rows.some(row=>row.actor===actor))throw Error('NPC corpse requires its actual Source agenda event10 cancellation')
    if(this.#npcMovementRuntime.some(row=>row.actor===actor)||[...this.ais.values()].some(ai=>AuthorityAi.prototype.snapshots.call(ai).some(row=>row.id===actor.sourcePath)))throw Error('NPC corpse cannot absorb another actor AI or movement owner')
  }
  #bindNativeCombatRuntime():void {
    const policy=this.#nativeCombatPolicy;if(!policy)return
    const world=this.sourceSpellWorld,actor=[...this.#sourceAttackInitialMetadata.keys()].find(row=>row.sourcePath===policy.actorId)
    if(this.#nativeCombatRuntime||!world||!actor||this.#sourceAttackInitialMetadata.size!==1||!this.#attackPlanningFactory||!this.merchantInventoryHost||!this.groundSources||!this.projectileBirths)throw new Error('Native combat requires its complete actual startup declaration and factory')
    const metadata=sourceAttackFactoryApply(sourceAttackInitialMetadataRead,this,[world,actor]) as OriginalNpcEquipmentContent,
      motion=sourceAttackFactoryApply(sourceAttackInitialMotionContentRead,this,[world,actor]) as OriginalSourceAttackMotionContent|null
    if(!motion)throw new Error('Native combat requires sealed startup motion content')
    const inputs=new AuthorityOriginalSourceAttackInputs({world,host:this.merchantInventoryHost,sources:this.groundSources,metadata,actor})
    let native:AuthorityOriginalAttackNative|undefined
    try{
      native=new AuthorityOriginalAttackNative(world,inputs);bindAuthorityOriginalSourceAttack(world,native,this);bindOriginalSourceAttackMotionContent(motion,world,inputs)
      for(const asset of this.actorAnimationAssets)if(asset.kind==='native-impact')Reflect.apply(nativeTargetRotationEnroll,world,[native,asset.content as import('./OriginalActorArtContent').OriginalNativeNpcArtContent])
      this.#nativeCombatRuntime=Object.freeze({world,actor,inputs,native,motion})
      const corpseToken=Object.freeze({});this.#pcCorpseConstructing=corpseToken
      try{this.#pcCorpse=new AuthorityOriginalPcCorpse(this,corpseToken)}finally{this.#pcCorpseConstructing=null}
      if(!this.calendar)throw new Error('Native running fatigue requires its actual Calendar')
      this.#nativeRunningFatigueOwners=Object.freeze({world,native,actor,metadata,manager:this.world.entityManager as unknown as Manager,
        map:this.map,scripts:this.scripts,resources:this.resources,calendar:this.calendar,sources:this.groundSources,social:this.originalSocial!})
      this.#nativeRunningFatigue=new AuthorityNativeRunningFatigue(this,world,actor)
      sourceAttackFactoryApply(nativeRunningFatigueInitialize,this.#nativeRunningFatigue,[])
      for(const [target,metadata] of this.#sourceAttackTargetInitialMetadata){
        if(this.#nativeNpcDamage||!this.calendar||!this.originalSocial)throw new Error('One declared Native defender requires actual Calendar and Social owners')
        this.#nativeNpcDamageOwners=Object.freeze({world,native,attacker:actor,actor:target,metadata,manager:this.world.entityManager as unknown as Manager,
          map:this.map,scripts:this.scripts,resources:this.resources,calendar:this.calendar,social:this.originalSocial,sources:this.groundSources})
        this.#nativeNpcDamage=new AuthorityNativeNpcDamage(this,world,target)
        sourceAttackFactoryApply(nativeNpcDamageInitialize,this.#nativeNpcDamage,[])
      }
      if(this.#nativeNpcDamage){const token=Object.freeze({});this.#npcCorpseConstructing=token
        try{this.#npcCorpse=new AuthorityOriginalNpcCorpse(this,token);this.items.bindNpcCorpse(this.#npcCorpse)}finally{this.#npcCorpseConstructing=null}}
      this.#nativeTargetGoldBootstrap=false
      if(this.#npcCorpse){const token=Object.freeze({});this.#corpseInteractionConstructing=token
        try{this.#corpseInteractions=new CorpseInteractions(this,token)}finally{this.#corpseInteractionConstructing=null}}
    }catch(error){this.#corpseInteractions?.clear();this.#corpseInteractions=null;this.#nativeTargetGoldBootstrap=false;this.#npcCorpse?.dispose();this.#npcCorpse=null;this.#pcCorpse?.dispose();this.#pcCorpse=null;this.#nativeRunningFatigue?.dispose();this.#nativeRunningFatigue=null;this.#nativeRunningFatigueOwners=null;this.#nativeNpcDamage?.dispose();this.#nativeNpcDamage=null;this.#nativeNpcDamageOwners=null;this.#nativeCombatRuntime=null;if(native)disposeAuthorityOriginalAttackNative(native);inputs.dispose();throw error}
  }
  readNativeRunningFatigueOwners(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,coordinator?:unknown):AuthorityNativeRunningFatigueOwners {
    const runtime=this.#nativeCombatRuntime,o=this.#nativeRunningFatigueOwners
    if(!runtime||!o||world!==runtime.world||world!==o.world||actor!==runtime.actor||actor!==o.actor||runtime.native!==o.native||coordinator!==undefined&&coordinator!==this.#nativeRunningFatigue)throw new Error('Actual Native actor running-fatigue factory required')
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,runtime.actor])
    if(sourceAttackFactoryApply(sourceAttackInitialMetadataRead,this,[world,actor])!==o.metadata)throw new Error('Native actor fatigue metadata changed')
    for(const [key,value] of [['calendar',o.calendar],['groundSources',o.sources],['originalSocial',o.social]] as const){const d=npcPlanningDescriptor(this,key);if(!d||!npcPlanningHasOwn(d,'value')||d.value!==value)throw new Error('Native fatigue supplier changed: '+key)}
    return o
  }
  readNativeRunningFatigueCoordinator(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityNativeRunningFatigue {
    const o=sourceAttackFactoryApply(nativeRunningFatigueOwnersRead,this,[world,actor]) as AuthorityNativeRunningFatigueOwners,owner=this.#nativeRunningFatigue
    if(!owner)throw new Error('Actual Native running-fatigue coordinator unavailable')
    assertAuthorityNativeRunningFatigueCoordinator(owner,o.resources,o.actor);return owner
  }
  readNativeNpcDamageOwners(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,coordinator?:unknown):AuthorityNativeNpcDamageOwners {
    const runtime=this.#nativeCombatRuntime,o=this.#nativeNpcDamageOwners
    if(!runtime||!o||world!==runtime.world||world!==o.world||actor!==o.actor||runtime.native!==o.native||runtime.actor!==o.attacker||
      coordinator!==undefined&&coordinator!==this.#nativeNpcDamage)throw new Error('Actual declared Native defender damage factory required')
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,runtime.actor])
    for(const [key,value] of [['calendar',o.calendar],['originalSocial',o.social],['groundSources',o.sources]] as const){
      const d=npcPlanningDescriptor(this,key);if(!d||!npcPlanningHasOwn(d,'value')||d.value!==value)throw new Error('Native defender damage supplier changed: '+key)
    }
    if(sourceAttackFactoryApply(sourceAttackTargetMetadataRead,this,[world,runtime.actor,actor])!==o.metadata)throw new Error('Native defender metadata changed')
    return o
  }
  /** Native component composition only. Neither a copied backend nor a live
   * backend from another Server grants this private World/Input tuple. */
  assertTimedSpellComponentOwner(backend:AuthorityOriginalItemSpellBackend):void {
    const f=this.#sourceAttackFactory
    npcPlanningCheck(f&&!this.stopped&&!this.worldFault&&this.#sourceAttackFactoryWorld===this.world&&
      f.world===this.sourceSpellWorld&&f.casting===this.originalSpellCasting&&f.manager===this.world.entityManager as unknown&&
      f.map===this.map&&f.maps===this.maps&&f.player===this.player&&f.scripts===this.scripts&&f.resources===this.resources&&
      f.references===this.liveReferences&&this.originalSpellRuns&&this.itemSpellContent===this.#sourceAttackSpellContent&&this.#sourceAttackSpellContent?.definition(189)&&this.#expertiseEffects,
      'actual Source timed component factory required')
    npcPlanningCheck(ammoNativeApply(ammoNativeBackend,f.world,[])===backend,'timed component backend belongs to another World')
    assertAuthorityOriginalTimedComponentRunOwner(f.casting,backend,f.world,this.originalSpellRuns)
    assertAuthorityOriginalCastingSourceBindingMetadata(f.casting,backend,f.world)
    timedSpellAssertEffects(this.#expertiseEffects,this.resources,this.player)
  }
  assertTimedSpellComponentRun(backend:AuthorityOriginalItemSpellBackend,token:AuthorityOriginalSpellRun,target:AuthorityEntity,operation:'add'|'remove'|'hp'|'fatigue'|'fx-forward'|'fx-reverse',draft:ScriptTransactionDraft):void {
    timedSpellAssertOwner.call(this,backend)
    this.scripts.engine.assertDraft(draft)
    draft.guard(()=>{
      const row=timedSpellReadRun.call(this.originalSpellRuns!,token,draft),f=row.fields
      npcPlanningCheck(f.definitionId===189&&f.sourceType===-1&&row.source===null&&row.parent===this.player&&row.target===target&&
        f.attacker.currentHandle.low===0&&f.attacker.currentHandle.high===0&&
        (operation==='remove'||operation==='fx-reverse'?f.action===2&&f.flags===0x15:f.action===0&&f.flags===5),
        'actual consumed189 component phase and retained actors required')
    })
  }
  stageTimedSpellComponent(backend:AuthorityOriginalItemSpellBackend,token:AuthorityOriginalSpellRun,target:AuthorityEntity,operation:'add'|'remove'|'hp'|'fatigue',draft:ScriptTransactionDraft):void {
    timedSpellAssertRun.call(this,backend,token,target,operation,draft)
    draft.guard(()=>{
      if(operation==='add')timedSpellAddEffect.call(this.#expertiseEffects!,target.sourcePath,318,6,draft)
      else if(operation==='remove')timedSpellRemoveEffect.call(this.#expertiseEffects!,target.sourcePath,318,draft)
      else if(operation==='hp'){
        if(target===this.player){timedSpellHealHp.call(this.resources,'0',25,draft);return}
        // Match the existing script-healing route: the genuine NPC owner owns
        // health notifications, native recovery enrollment and agenda state.
        const npc=this.#sourceNpcScriptDamage.get(target.sourcePath)
        if(npc)sourceAttackFactoryApply(sourceNpcHealHp,npc,[target.sourcePath,25,draft])
        else{
          npcPlanningCheck(this.#nativeNpcDamage&&this.#nativeNpcDamageOwners?.actor===target,'actual timed Heal NPC coordinator required')
          healAuthorityNativeNpcHp(this.#nativeNpcDamage,target.sourcePath,25,draft)
        }
      }else{
        npcPlanningCheck(operation==='fatigue','unknown timed component operation')
        timedSpellHealFatigue.call(this.resources,target===this.player?'0':target.sourcePath,25,draft)
      }
    })
  }
  readNativeNpcDamageCoordinator(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityNativeNpcDamage {
    const o=sourceAttackFactoryApply(nativeNpcDamageOwnersRead,this,[world,actor]) as AuthorityNativeNpcDamageOwners,owner=this.#nativeNpcDamage
    if(!owner)throw new Error('Native defender damage coordinator is unavailable')
    assertAuthorityNativeNpcDamageCoordinator(owner,o.resources,o.actor);return owner
  }
  nativeCombatOwners(world:AuthorityOriginalSpellWorld):NativeCombatRuntime {
    const runtime=this.#nativeCombatRuntime
    if(!runtime||runtime.world!==world||this.sourceSpellWorld!==world||this.stopped||this.worldFault)throw new Error('Actual startup Native combat owner required')
    assertAuthorityOriginalSourceAttackNativeMetadata(world,runtime.native);return runtime
  }
  nativeDialogueVicinityServices(world:AuthorityOriginalSpellWorld,native:AuthorityOriginalAttackNative,player:AuthorityEntity,draft:ScriptTransactionDraft) {
    const runtime=this.#nativeCombatRuntime,f=this.#attackPlanningFactory,queries=f?.dialogueQueries
    npcPlanningCheck(runtime&&runtime.world===world&&runtime.native===native&&f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===player&&queries,'actual installed Native dialogue vicinity tuple required')
    ;(require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).assertAuthorityNativeDialogueVicinityServices(world,this,native,player,draft)
    const raw=createAuthorityRawPlanningData(),review=()=>{
      npcPlanningCheck(this.#nativeCombatRuntime===runtime&&this.#attackPlanningFactory===f&&f.attack===this.#sourceAttackFactory&&!this.stopped&&!this.worldFault,'Native dialogue vicinity factory changed')
      for(const [key,value]of [['sourceSpellWorld',world],['player',player],['scripts',f.attack.scripts],['resources',f.attack.resources],['liveReferences',f.attack.references],['sourceGroundOrder',f.attack.ground],['staticReferenceQueries',queries]] as const)
        npcPlanningCheck(planningOwn(raw,this,key)===value,'Native dialogue vicinity installed owner changed: '+key)
      assertAuthorityRawPlanningData(raw)
    }
    let retained=false,released=false
    const close=()=>{if(!released){released=true;disposeAuthorityRawPlanningData(raw)}}
    try{
      review();Reflect.apply(healingAssertDraft,f.attack.scripts.engine,[draft])
      draft.enlist({preflightApply:review,apply(){},rollback:close,publish:close,discard:close});retained=true
      return npcPlanningFreeze({queries,ground:f.attack.ground,review})
    }finally{if(!retained)close()}
  }
  nativePcDeathResourceRestore(world:AuthorityOriginalSpellWorld,native:AuthorityOriginalAttackNative,resources:AuthorityResources,player:AuthorityEntity,raw:unknown,clockMs:number,character:unknown):OriginalPcDeathCheckpoint {
    const scope=this.#pcDeathResourceRestore,runtime=this.#nativeCombatRuntime
    if(!scope||scope.runtime!==runtime||!runtime||runtime.world!==world||runtime.native!==native||this.sourceSpellWorld!==world||resources!==this.resources||player!==this.player||raw!==scope.raw||clockMs!==scope.clockMs||character!==scope.character||this.stopped||this.worldFault)throw new Error('Actual native PC death Resource restore request required')
    assertAuthorityOriginalSourceAttackNativeMetadata(world,native);return scope.death
  }
  nativePcUnconsciousResourceRestore(world:AuthorityOriginalSpellWorld,native:AuthorityOriginalAttackNative,resources:AuthorityResources,player:AuthorityEntity,raw:unknown,clockMs:number,character:unknown):OriginalNativeCombatCheckpoint {
    const scope=this.#pcUnconsciousResourceRestore,runtime=this.#nativeCombatRuntime
    if(!scope||scope.runtime!==runtime||!runtime||runtime.world!==world||runtime.native!==native||this.sourceSpellWorld!==world||resources!==this.resources||player!==this.player||raw!==scope.raw||clockMs!==scope.clockMs||character!==scope.character||this.stopped||this.worldFault)throw new Error('Actual native unconsciousness Resource restore request required')
    assertAuthorityOriginalSourceAttackNativeMetadata(world,native);return scope.image
  }
  nativeNpcDeathResourceRestore(world:AuthorityOriginalSpellWorld,native:AuthorityOriginalAttackNative,resources:AuthorityResources,raw:unknown,clockMs:number,character:unknown) {
    const scope=this.#npcDeathResourceRestore,runtime=this.#nativeCombatRuntime
    if(!scope||scope.runtime!==runtime||!runtime||runtime.world!==world||runtime.native!==native||this.sourceSpellWorld!==world||resources!==this.resources||raw!==scope.raw||clockMs!==scope.clockMs||character!==scope.character||this.stopped||this.worldFault)throw new Error('Actual native NPC death Resource restore request required')
    assertAuthorityOriginalSourceAttackNativeMetadata(world,native);return Object.freeze({npcDeath:scope.npcDeath,pcDeath:scope.pcDeath})
  }
  #nativeCombatCheckpoint():NativeCombatCheckpoint|null {
    const runtime=this.#nativeCombatRuntime;if(!runtime)return null
    if(!this.paused||this.movement||runtime.world!==this.sourceSpellWorld||!this.projectileBirths)throw new Error('Native combat checkpoints require pause and stationary controlled PC motion')
    return Object.freeze({image:snapshotAuthorityOriginalNativeCombat(runtime.world,runtime.native,this.projectileBirths),budget:readAuthorityOriginalAttackSearchBudget(runtime.world,runtime.native)})
  }
  #validateNativeBloodTimers(image:OriginalNativeCombatCheckpoint,engine:Pick<ReturnType<ScriptEngine['snapshot']>,'scheduled'>,consumed=this.#pcCorpse?.consumed()??false,npcConsumed=this.#npcCorpse?.consumed()??false):void {
    const events=engine.scheduled.flatMap(call=>call.event?.kind==='original-corpse-decay'?[{dueMs:call.dueMs,event:call.event}]:[])
    this.#validateNativeBloodEvents(image,events,consumed)
    this.#validateNativeNpcDeathEvents(image,events,engine.scheduled.flatMap(call=>call.event?.kind==='original-combat-focus'?[{dueMs:call.dueMs,event:call.event}]:[]),npcConsumed)
  }
  #validateNativeNpcDeathEvents(image:OriginalNativeCombatCheckpoint,events:ReturnType<typeof readScriptFinalizingCorpseDecayEvents>,focus:ReturnType<typeof readScriptFinalizingCombatFocusEvents>,consumed=this.#npcCorpse?.consumed()??false):void {
    validateOriginalNpcDeathQueues(image.npcDeath,events.filter(row=>row.event.holderId===image.npcDeath?.actorId),focus,clock=>{if(!this.calendar)throw new Error('NPC death checkpoint requires its actual Calendar');const at=readOriginalCalendarDateTimeAtElapsed(this.calendar,clock);return{seconds:originalItemDecayGameSeconds(at),second:Math.floor((at.milliseconds>>>0)/1000)%60}},consumed)
  }
  #validateNativeBloodEvents(image:OriginalNativeCombatCheckpoint,events:ReturnType<typeof readScriptFinalizingCorpseDecayEvents>,consumed=false):void {
    const pc=events.filter(row=>row.event.holderId===this.player.id)
    validateOriginalPcDeathDecayQueue(image.pcDeath?.result??null,this.player.id,pc,clock=>{if(!this.calendar)throw new Error('PC corpse checkpoint requires its actual calendar');const at=readOriginalCalendarDateTimeAtElapsed(this.calendar,clock);return{seconds:originalItemDecayGameSeconds(at),second:Math.floor((at.milliseconds>>>0)/1000)%60}},consumed)
    validateOriginalBloodDecayQueue(image.blood.map(row=>({id:row.state.actorId,decays:row.decays})),events.filter(row=>row.event.holderId!==this.player.id&&row.event.holderId!==image.npcDeath?.actorId),clock=>{
      if(!this.calendar)throw new Error('Blood decay checkpoint requires its actual calendar')
      return originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(this.calendar,clock))
    })
  }

  #nativeCombatAiFacts(draft?:ScriptTransactionDraft):NativeCombatDecisionFacts&NativeRetaliationFacts {
    const runtime=this.#nativeCombatRuntime,policy=this.#nativeCombatAiPolicy
    if(!runtime||runtime.world!==this.sourceSpellWorld||this.stopped||this.worldFault)throw new Error('Native AI requires its actual startup owner')
    // Authenticate the Native/World tuple before observing actors or services.
    assertAuthorityOriginalSourceAttackNativeMetadata(runtime.world,runtime.native)
    const status=readAuthorityOriginalSourceAttackStatus(runtime.world,runtime.native),actor=runtime.actor,player=this.player,
      sameMap=actor.map===player.map&&actor.map===this.map,
      actorLife=readAuthorityResourceActor(this.resources,actor,draft),playerLife=readAuthorityResourceActor(this.resources,player,draft),
      enabled=(entity:AuthorityEntity)=>!entity.base.flags.hasAny(['Destroyed','Inventory','DontDraw'])&&
        !(draft?draft.objectIsOff(entity===player?player.id:entity.sourcePath):entity.scriptOff??entity.base.flags.has('Off')),
      heartbeatId=`${actor.sourcePath}#19`,liveHeartbeat=this.scripts.engine.peekBinding(heartbeatId),pendingHeartbeat=draft?.attachmentBinding(heartbeatId),
      heartbeatAllowed=draft?(!pendingHeartbeat||pendingHeartbeat.scriptId===liveHeartbeat?.scriptId&&this.scripts.canRunAi(actor.sourcePath)):this.scripts.canRunAi(actor.sourcePath),
      actorAvailable=sameMap&&actorLife.life==='conscious'&&enabled(actor)&&heartbeatAllowed&&this.activeConversation?.targetId!==actor.sourcePath,
      targetAvailable=sameMap&&playerLife.life==='conscious'&&enabled(player),
      origin=draft?draft.stationaryObjectPose(actor.sourcePath).location:position(actor),target=draft?draft.stationaryObjectPose(player.id).location:position(player),
      withinSight=!!policy&&Math.max(Math.abs(origin[0]-target[0]),Math.abs(origin[1]-target[1]))<=policy.sightRangeTiles,
      targetVisible=actorAvailable&&targetAvailable&&withinSight&&hasTileLineOfSight(origin,target,(x,y)=>isAuthorityTileOpaque(actor.map,this.doors,x,y))
    return Object.freeze({clockMs:draft?draft.gameClockMs():this.scripts.clockMs,actorAvailable,targetAvailable,targetVisible,sourceFightFocus:readAuthorityOriginalNativeFightFocus(runtime.world,this,runtime.native,draft),nativeActive:status.active,nativePending:status.pending,
      nativeCanYieldToAttack:nativeCombatGoalCanYield(status.active,status.pending,status.rootGoal),
      nativeCanYieldToRetaliation:nativeCombatGoalCanYield(status.active,status.pending,status.rootGoal)})
  }
  #advanceNativeCombatAi(previousClockMs:number):boolean {
    const policy=this.#nativeCombatAiPolicy
    if(!this.#nativeCombatRuntime)return false
    const sourceDue=nativeCombatDecisionDue(previousClockMs,this.scripts.clockMs,250),
      moduleDue=!!policy&&nativeCombatDecisionDue(previousClockMs,this.scripts.clockMs,policy.thinkGameMs)
    if(!sourceDue&&!moduleDue)return false
    const intent=chooseNativeCombatAction(this.#nativeCombatAiFacts(),sourceDue,moduleDue)
    if(intent!=='retaliate'&&intent!=='attack')return false
    const runtime=this.#nativeCombatRuntime!
    // An authored hostile intent still honors the original WillKos22 hook.
    // Scripts and the native request share one authoritative transaction/RNG.
    const transaction=this.scripts.engine.prepareHostDraft(draft=>{
      if(intent==='retaliate'){
        executeNativeRetaliation(this.#nativeCombatAiFacts(draft),{
          stillEligible:()=>chooseNativeRetaliationIntent(this.#nativeCombatAiFacts(draft))==='retaliate',
          requestFightingAction:()=>requestAuthorityOriginalNativeRetaliation(runtime.world,this,runtime.native,draft),
        });return
      }
      executeNativeCombatDecision(this.#nativeCombatAiFacts(draft),{
        checkPermission:()=>{
          const id=`${runtime.actor.sourcePath}#22`,binding=draft.attachmentBinding(id)
          return !binding||draft.invoke({scriptId:binding.scriptId,attachmentId:id,attachmentPoint:22,
            triggererId:this.player.id,attacheeId:runtime.actor.sourcePath,playerId:this.player.id})
        },
        stillEligible:()=>chooseNativeCombatIntent(this.#nativeCombatAiFacts(draft))==='attack',
        requestAttack:()=>requestAuthorityOriginalSourceAttack(runtime.world,runtime.native,this.player,0,draft)===1,
      })
    },{scriptId:'engine:native-combat-ai',line:0})
    transaction.commit();transaction.flushEffects()
    if(transaction.publicationErrors.length)throw new AggregateError(transaction.publicationErrors,'Native AI publication failed')
    this.aiActionsChanged=true
    return true // A veto may still have committed script effects.
  }

  /** Explicit Source common-pool profile only. A standalone native healing
   * owner has its own common216 domain and can never be inferred absent here. */
  #nativeAmmoProfileAvailable():boolean {
    return !this.stopped&&!this.worldFault&&!!this.ammunition&&!!this.ammunitionSource&&!!this.ammoBirthContent&&
      !!this.sourceSpellWorld&&ammoNativeApply(ammoNativeWorldShared,this.sourceSpellWorld,[])&&!!this.originalSpellCasting&&
      !!this.liveReferences&&!!this.merchantInventoryHost&&!!this.merchantInventoryContent&&!!this.originalSocial&&
      !!this.itemBirths&&!!this.npcBirths&&!!this.gold&&!this.ownedItemSpellBackend&&
      !this.#npcHealingSource&&!this.#npcHealingBackend&&!this.#npcHealingQueue&&!this.#npcHealingRender
  }
  /** Actual startup factory. Deliberately UNCALLED in the core candidate;
   * activation and post-snapshot delivery are a separately reviewable patch. */
  #bindNativeAmmoRuntime():void {
    if(!this.#nativeAmmoProfileAvailable())return
    if(this.#ammoNativeContext||this.#ammoNativeService||this.#ammoNativeJournal||this.#ammoNativeCache||this.#ammoNativeEffects)
      throw new Error('Native ammunition runtime may activate only once')
    const manager=this.world.entityManager as unknown as Manager,ownership=this.ownership,engine=this.scripts.engine,references=this.liveReferences!,
      ammo=this.ammunition!,source=this.ammunitionSource!,sourceWorld=this.sourceSpellWorld!,host=this.merchantInventoryHost!,social=this.originalSocial!,
      casting=this.originalSpellCasting!,backend=ammoNativeApply(ammoNativeBackend,sourceWorld,[]) as AuthorityOriginalItemSpellBackend,
      content=this.ammoBirthContent!,merchantContent=this.merchantInventoryContent!,itemBirths=this.itemBirths!,npcBirths=this.npcBirths!,gold=this.gold!
    let cache:AuthorityOriginalMtAiCache|undefined,journal:AuthorityOriginalInventoryPresentation|undefined,effects:AuthorityOriginalInventoryEffects|undefined,service:AuthorityOriginalAmmunitionNative|undefined
    try{
      cache=new AuthorityOriginalMtAiCache({manager,ownership,engine,references,initial:'fresh-empty-mt-ai-40-v1'})
      journal=new AuthorityOriginalInventoryPresentation({manager,ownership,engine,references,ammo,cache})
      effects=new AuthorityOriginalInventoryEffects({manager,ownership,engine,references,ammo,world:sourceWorld,presentation:journal})
      const owners:AuthorityAmmoNativeServerOwners=npcPlanningFreeze({manager,ownership,engine,references,scripts:this.scripts,player:this.player,entityWorld:this.world,maps:this.maps,
        sourceWorld,casting,backend,host,social,ammo,source,content,merchantContent,itemBirths,npcBirths,gold,effects}),
        token=npcPlanningFreeze({profile:'source-existing-pile-ammunition-native-v1'}) as unknown as AuthorityAmmoNativeServerContext,
        context:AmmoNativeStartupContext={token,owners,phase:'preparing',service:null,pcMotion:ammoNativeApply(pcWorldOwner,sourceWorld,[]) as AuthorityOriginalPcMotion|null,
          npcActor:npcGeneratorSourceData(this,'npcMotionActor'),npcAssets:this.#npcMovementAssets,npcRuntime:this.#npcMovementRuntime}
      this.#ammoNativeContext=context
      service=new AuthorityOriginalAmmunitionNative(this,token)
      if(context.phase!=='preparing'||this.stopped)throw new Error('Native ammunition startup retired during construction')
      context.service=service;context.phase='bound'
      bindAuthorityAmmoNativeOperations(ammo,service)
      this.#ammoNativeCache=cache;this.#ammoNativeJournal=journal;this.#ammoNativeEffects=effects;this.#ammoNativeService=service
    }catch(error){
      if(this.#ammoNativeContext)this.#ammoNativeContext.phase='retired'
      const failures:unknown[]=[error]
      for(const dispose of [()=>service?.dispose(),()=>effects?.dispose(),()=>journal?.dispose(),()=>cache?.dispose()])try{dispose()}catch(cleanup){failures.push(cleanup)}
      this.#ammoNativeContext=null
      if(failures.length>1)throw new AggregateError(failures,'Native ammunition startup and independent cleanup failed')
      throw error
    }
  }
  /** The opaque token is minted only by the real private startup factory.
   * Return identity metadata, never a cached semantic Source verdict. */
  #ammoNativeServerHeader(token:AuthorityAmmoNativeServerContext,service?:AuthorityOriginalAmmunitionNative):AuthorityAmmoNativeServerOwners {
    const context=this.#ammoNativeContext
    if(!context||context.token!==token||context.phase==='retired'||
      (service===undefined?context.phase!=='preparing'||context.service!==null:context.phase!=='bound'||context.service!==service))
      throw Object.assign(new Error('Native ammunition startup context is foreign or expired'),{code:'UNSUPPORTED_OPERATION'})
    const o=context.owners,field=npcGeneratorSourceData
    const close=()=>{if(field(this,'stopped')||field(this,'worldFault')||field(this,'world')!==o.entityWorld||field(o.entityWorld,'entityManager')!==o.manager||
      field(this,'maps')!==o.maps||field(this,'player')!==o.player||field(this,'ownership')!==o.ownership||field(o.ownership,'actor')!==o.player||
      field(this,'scripts')!==o.scripts||field(o.scripts,'engine')!==o.engine||field(this,'liveReferences')!==o.references||
      field(this,'sourceSpellWorld')!==o.sourceWorld||field(this,'originalSpellCasting')!==o.casting||ammoNativeApply(ammoNativeBackend,o.sourceWorld,[])!==o.backend||field(this,'merchantInventoryHost')!==o.host||field(this,'merchantInventoryContent')!==o.merchantContent||
      field(this,'originalSocial')!==o.social||field(this,'ammunition')!==o.ammo||field(this,'ammunitionSource')!==o.source||field(this,'ammoBirthContent')!==o.content||
      field(this,'itemBirths')!==o.itemBirths||field(this,'npcBirths')!==o.npcBirths||field(this,'gold')!==o.gold||
      field(this,'ownedItemSpellBackend')||!ammoNativeApply(ammoNativeWorldShared,o.sourceWorld,[])||
      ammoNativeApply(pcWorldOwner,o.sourceWorld,[])!==context.pcMotion||field(this,'npcMotionActor')!==context.npcActor||
      this.#npcMovementAssets!==context.npcAssets||this.#npcMovementRuntime!==context.npcRuntime||
      this.#npcHealingSource||this.#npcHealingBackend||this.#npcHealingQueue||this.#npcHealingRender)
      throw Object.assign(new Error('Native ammunition actual Server services or outside-common goal policy changed'),{code:'UNSUPPORTED_OPERATION'})}
    close();assertAuthorityOriginalCastingSourceBindingMetadata(o.casting,o.backend,o.sourceWorld)
    assertOriginalAmmoSourceNativeMetadata(o.source,o.ownership,o.host);assertAuthorityAmmoNativeMetadata(o.ammo,o.ownership,o.source)
    close()
    return o
  }
  readAmmoNativeServerOwners(token:AuthorityAmmoNativeServerContext,service?:AuthorityOriginalAmmunitionNative):AuthorityAmmoNativeServerOwners {
    const o=this.#ammoNativeServerHeader(token,service)
    assertAuthorityOriginalCastingSourceGoalPolicy(o.casting,o.backend)
    if(this.#ammoNativeServerHeader(token,service)!==o)throw new Error('Native ammunition startup header changed during Source validation')
    return o
  }
  assertAmmoNativeServerMetadata(token:AuthorityAmmoNativeServerContext,service:AuthorityOriginalAmmunitionNative,expected:AuthorityAmmoNativeServerOwners):void {
    if(this.#ammoNativeServerHeader(token,service)!==expected)throw new Error('Native ammunition startup metadata is foreign')
  }
  /** The native PC/NPC segment owners are outside the common216 query.
   * Their presence is an explicit unsupported recipient profile until the
   * actual436FA0/bit80 recalculation join exists; idle public flags prove none. */
  assertAmmoNativeRecipient(token:AuthorityAmmoNativeServerContext,service:AuthorityOriginalAmmunitionNative,actor:AuthorityEntity):void {
    const o=ammoNativeApply(ammoNativeServerOwners,this,[token,service]) as AuthorityAmmoNativeServerOwners,context=this.#ammoNativeContext!
    const commonRun=ammoNativeApply(npcWorldInventoryRunRecipient,o.sourceWorld,[actor]) as boolean
    if(actor===o.player&&context.pcMotion!==null||!commonRun&&(actor===context.npcActor||ammoNativeApply(npcWorldMotionFor,o.sourceWorld,[actor])!==null))
      throw Object.assign(new Error('Native inventory speed reset for this independent motion recipient is not implemented'),{code:'UNSUPPORTED_OPERATION'})
    for(let i=0;i<context.npcAssets.length;i++)if(context.npcAssets[i]!.actor===actor&&!commonRun)
      throw Object.assign(new Error('Native inventory speed reset for a declared NPC motion owner is not implemented'),{code:'UNSUPPORTED_OPERATION'})
    for(let i=0;i<context.npcRuntime.length;i++)if(context.npcRuntime[i]!.actor===actor&&!commonRun)
      throw Object.assign(new Error('Native inventory speed reset for a queued NPC motion owner is not implemented'),{code:'UNSUPPORTED_OPERATION'})
    ammoNativeApply(ammoNativeServerOwners,this,[token,service])
  }
  #drainNativeAmmoInventoryPresentation():boolean {
    const journal=this.#ammoNativeJournal;if(!journal)return false
    let refresh=false
    try{ammoNativeApply(ammoNativeJournalDrain,journal,[(event:OriginalInventoryPresentationEvent)=>{
      // Both native UI refresh callbacks project onto the actual current owner
      // and stale inspected-container invalidation. Network revision is stamped below,
      // after this publish's snapshots; journal.revision is lifecycle only.
      if(event.stage.kind==='pc-inventory-refresh'||event.stage.kind==='inventory-refresh')refresh=true
      else throw Object.assign(new Error('Native Ammo append/button/hotkey presentation is not activated'),{code:'UNSUPPORTED_OPERATION'})
    }])}catch(error){this.worldFault=error instanceof Error?error:new Error('Native ammunition presentation delivery failed');throw error}
    return refresh
  }
  /** Stop revokes capability immediately, but rollback/discard participants
   * keep their real resources until the outer synchronous Owner operation ends. */
  #beginNativeAmmoRetirement():AuthorityOriginalAmmunitionRetirement|null {
    const context=this.#ammoNativeContext
    if(context)context.phase='retired'
    const service=this.#ammoNativeService??context?.service
    return service?beginAuthorityOriginalAmmunitionRetirement(service):null
  }
  #retireNativeAmmoRuntime():void {
    if(this.#ammoNativeContext)this.#ammoNativeContext.phase='retired'
    this.#ammoNativeService?.dispose();this.#ammoNativeService=null
    this.#ammoNativeEffects?.dispose();this.#ammoNativeEffects=null
    this.#ammoNativeJournal?.dispose();this.#ammoNativeJournal=null
    this.#ammoNativeCache?.dispose();this.#ammoNativeCache=null
    this.#ammoNativeContext=null
  }

  /** The explicit Source module installs these callbacks before its later
   * Gold/backend/queue construction. Every use resolves and authenticates the
   * fully installed genuine owners; constructing this adapter grants none. */
  #npcHealingServiceAdapter(labels:OriginalDialogueServiceContent,content:OriginalConversationContent):Readonly<OriginalHealingServices> {
    const source=this.#npcHealingSource
    if(!source||source.catalog!==content.catalog)throw new Error('Original H service requires its captured Source module/catalog')
    const actorId=source.actor.sourcePath
    const current=(id:string,draft?:ScriptTransactionDraft)=>{
      const backend=this.#npcHealingBackend,queue=this.#npcHealingQueue,gold=this.gold,validate=this.#npcHealingValidate
      if(id!==actorId||this.#npcHealingSource!==source||this.stopped||this.worldFault||!backend||!queue||!gold||!validate)
        throw new Error('Original H service requires its live fixed Source healer, Gold and queue owners')
      validate(draft)
      if(this.#npcHealingSource!==source||this.#npcHealingBackend!==backend||this.#npcHealingQueue!==queue||this.gold!==gold||this.#npcHealingValidate!==validate)
        throw new Error('Original H service owners changed during Source review')
      return {backend,queue,gold,validate}
    }
    const observe=<T>(id:string,draft:ScriptTransactionDraft,body:(owners:ReturnType<typeof current>)=>T):T=>{
      // Source validate authenticates the actual captured Engine/draft before
      // entering its guard; never obtain that role through a public getter.
      const owners=current(id,draft)
      return draft.guard(()=>{
        let value:T|undefined,fault:unknown,failed=false
        try{value=body(owners)}catch(error){failed=true;fault=error}
        try{const after=current(id,draft);if(after.backend!==owners.backend||after.queue!==owners.queue||after.gold!==owners.gold||after.validate!==owners.validate)
          throw new Error('Original H service owner changed across its native operation')
        }catch(error){if(failed)throw new AggregateError([fault,error],'Original H operation and Source close failed');throw error}
        if(failed)throw fault;return value as T
      })
    }
    const invocation=(id:string,draft:ScriptTransactionDraft):Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>=>{
      const attachmentId=`${id}#9`,binding=draft.attachmentBinding(attachmentId)
      if(!binding||!content.programs.has(binding.scriptId))throw new Error('Original H requires the current Source Dialog9 attachment')
      return Object.freeze({scriptId:binding.scriptId,attachmentId,attachmentPoint:9,attacheeId:id,triggererId:this.player.id,extraId:null,playerId:this.player.id})
    }
    return Object.freeze<OriginalHealingServices>({
      basicSkillName:skillId=>{current(actorId);return readOriginalDialogueServiceBasicSkillName(labels,skillId)},
      pcGold:draft=>observe(actorId,draft,({gold})=>healingServiceGoldAmount.call(gold,this.player.sourcePath,draft)),
      transferFee:(id,amount,draft)=>{observe(id,draft,({gold})=>{
        const call=invocation(id,draft)
        healingServiceGoldRecipient.call(gold,id,draft)
        // Native418B30 ignores the ordinary464830 transfer result. Hook and
        // allocation failures still poison this exact fee/queue ScriptDraft.
        healingServiceGoldTransfer.call(gold,this.player.id,id,amount,draft,call)
      })},
      npcHealingCollege:(id,draft)=>observe(id,draft,({backend})=>healingServiceCollege.call(backend,draft)),
      healingSupplementary:(id,draft)=>observe(id,draft,({backend})=>healingServiceSupplementary.call(backend,draft)),
      healingPermission:(id,item,draft)=>observe(id,draft,({backend})=>healingServicePermission.call(backend,item,draft)),
      npcHealingLevel:(id,draft)=>observe(id,draft,({backend})=>healingSkillRead.call(backend,draft).effectiveLevel),
      npcHealingTraining:(id,draft)=>observe(id,draft,({backend})=>healingSkillRead.call(backend,draft).training),
      queueHealingSkill:(id,itemId,flags,draft)=>{observe(id,draft,()=>{
        AuthorityServer.#healingServiceRequest.call(this,id,itemId,flags,draft,invocation(id,draft))
      })},
    })
  }

  /** Standalone H owns one actual216 scheduler. It deliberately has no source
   * SpellWorld/Run/ActorAnimation or ObjectLights co-owner. The sole render147
   * storage uses the existing explicit modern creation-seed0 policy; its dirty
   * revision is a headless body-publication boundary, not native camera IO. */
  #bindNpcHealingQueue():void {
    const source=this.#npcHealingSource,backend=this.#npcHealingBackend,grid=this.#npcHealingGrid,references=this.liveReferences,
      ground=this.sourceGroundOrder,scripts=this.scripts,engine=this.scripts.engine,resources=this.resources,combat=this.combat,ownership=this.ownership,
      manager=this.world.entityManager as unknown as Manager,map=this.map,maps=this.maps,world=this.world,
      calendar=this.calendar,social=this.originalSocial,gold=this.gold,contentIdentity=this.contentIdentity,ais=this.ais,configured=this.options,gameEngine=manager.gameEngine,
      cohort={mapEpoch:this.mapEpoch,scriptEpoch:this.scriptEpoch},actor=source?.actor,player=this.player
    if(!source||!backend||!grid||!references||!ground||!calendar||!social||!gold||!actor||this.#npcHealingQueue||this.#npcHealingRender)
      throw new Error('Standalone healing requires its complete genuine Source owners')
    const check:(value:unknown,detail:string)=>asserts value=(value,detail)=>{if(!value)throw new Error('Standalone NPC healing: '+detail)},
      render=new AuthorityRenderState({manager,maps,identity:contentIdentity}),
      blitNames=projectOriginalFlags('BLIT_FLAGS',0x3fffff),baseNames=projectOriginalFlags('FLAGS',0x7fffffff),
      critterNames=projectOriginalFlags('CRITTER_FLAGS',-1),spellNames=projectOriginalFlags('SPELL_FLAGS',-1)
    const carrying=Object.getOwnPropertyDescriptor(grid,'readEncumbrance')?.value as OriginalNpcHealingGoldGrid['readEncumbrance']
    check(Object.isFrozen(grid)&&typeof carrying==='function','actual frozen current-carrying reader required')
    let installing=true,owner:AuthorityOriginalNpcHealingAnimation|undefined
    const sourceBlit=createAuthorityRawPlanningData()
    let initialPoint:Position,initialRender:unknown,initialBlit:number,initialAlpha:unknown,initialColor:unknown,initialScale:unknown
    try{const base=planningField(sourceBlit,actor,'base'),at=planningField(sourceBlit,base,'location'),x=planningField(sourceBlit,at,'x'),y=planningField(sourceBlit,at,'y')
      check(typeof x==='number'&&typeof y==='number'&&Number.isSafeInteger(x)&&Number.isSafeInteger(y),'actual Source NPC location required');initialPoint=[x,y]
      initialRender=planningField(sourceBlit,planningField(sourceBlit,actor,'visual'),'render');check(initialRender,'Source BLIT projection missing');initialBlit=readAuthorityRawPlanningFlags(sourceBlit,planningField(sourceBlit,initialRender,'flags'),blitNames)
      initialAlpha=planningField(sourceBlit,initialRender,'alpha');initialColor=planningField(sourceBlit,initialRender,'color');initialScale=planningField(sourceBlit,initialRender,'scale');assertAuthorityRawPlanningData(sourceBlit)}finally{disposeAuthorityRawPlanningData(sourceBlit)}
    // This is a declared modern runtime initializer, not a serialized Source
    // RENDER_FLAGS assertion (native147 is not a persisted Source field).
    healingRenderBind.call(render,actor,'standalone-healing:'+actor.sourcePath,0);this.#npcHealingRender=render;this.#npcHealingEpochs=cohort
    const validate=(draft?:ScriptTransactionDraft):void=>{
      const raw=createAuthorityRawPlanningData(),field=(value:unknown,key:PropertyKey)=>planningField(raw,value,key),
        observed=<T>(body:()=>T):T=>{assertAuthorityRawPlanningData(raw);let value:T|undefined,fault:unknown,failed=false
          try{value=body()}catch(error){fault=error;failed=true}try{assertAuthorityRawPlanningData(raw)}catch(error){if(failed)throw new AggregateError([fault,error],'Healing host provider and DATA close failed');throw error}if(failed)throw fault;return value as T}
      try{
        check(!field(this,'stopped')&&!field(this,'worldFault')&&this.#npcHealingSource===source&&this.#npcHealingBackend===backend&&this.#npcHealingGrid===grid&&
          this.#npcHealingRender===render&&this.#npcHealingEpochs===cohort&&(installing?this.#npcHealingQueue===null:this.#npcHealingQueue===owner),'private Source owner/lifetime changed')
        for(const[key,value]of [['world',world],['map',map],['maps',maps],['player',player],['scripts',scripts],['resources',resources],['combat',combat],
          ['ownership',ownership],['liveReferences',references],['sourceGroundOrder',ground],['calendar',calendar],['originalSocial',social],['gold',gold],
          ['contentIdentity',contentIdentity],['mapEpoch',field(cohort,'mapEpoch')],['scriptEpoch',field(cohort,'scriptEpoch')],['ais',ais],['options',configured]] as const)
          check(field(this,key)===value,'actual bound Server '+key+' changed')
        for(const key of ['sourceSpellWorld','originalSpellCasting','npcRunQueue','npcAnimationPump','objectLights','eyeCandyPool','scriptEyeCandy','ownedSpellLights','npcBirths'] as const)
          check(!field(this,key),'standalone profile overlaps '+key)
        check(field(field(this,'actorAnimationAssets'),'length')===0&&!configured.pcMotion&&!configured.npcMotion&&!configured.npcRun&&!configured.npcAgenda&&!this.#npcEquipment,
          'standalone profile overlaps an actor/native animation writer')
        check(field(world,'entityManager')===manager&&field(manager,'gameEngine')===gameEngine&&field(world,'gameEngine')===gameEngine&&
          field(field(gameEngine,'options'),'headless')===true,'actual headless world changed')
        check(planningMap(raw,field(manager,'systems')).length===0&&planningMap(raw,maps).some(([id,value])=>id===field(map,'id')&&value===map),
          'actual headless Manager or canonical map changed')
        const aiRows=planningMap(raw,ais)
        check(field(scripts,'engine')===engine,'actual Script engine role changed')
        if(draft){observed(()=>healingAssertDraft.call(engine,draft));check(!observed(()=>draft.objectIsOff(actor.sourcePath)),'candidate Source healer is Off')}
        const base=field(actor,'base'),visual=field(actor,'visual'),currentRender=field(visual,'render'),offset=field(base,'offset'),
          at=field(base,'location'),critter=field(actor,'critter'),spell=field(actor,'spell')
        check(field(actor,'manager')===manager&&field(actor,'map')===map&&field(actor,'sourcePath')===source.module.actorId&&
          field(base,'type')==='Npc'&&field(base,'prototype')===17102&&field(at,'x')===initialPoint[0]&&field(at,'y')===initialPoint[1]&&
          field(offset,'x')===0&&field(offset,'y')===0&&currentRender===initialRender,'Source NPC allocation, pose or BLIT owner changed')
        check((readAuthorityRawPlanningFlags(raw,field(base,'flags'),baseNames)&3)===0&&field(actor,'scriptOff')!==true&&
          readAuthorityRawPlanningFlags(raw,field(critter,'flags'),critterNames)===0&&
          field(critter,'flags2')===undefined&&originalSocialInt(originalSocialActor(source.catalog,actor.sourcePath),'CRITTER_FLAGS2')===0&&
          readAuthorityRawPlanningFlags(raw,field(spell,'flags'),spellNames)===0,'Source NPC flags require an expanded host')
        check(readAuthorityRawPlanningFlags(raw,field(currentRender,'flags'),blitNames)===initialBlit&&
          field(currentRender,'alpha')===initialAlpha&&field(currentRender,'color')===initialColor&&field(currentRender,'scale')===initialScale,
          'immutable Source BLIT projection changed')
        observed(()=>assertOriginalNpcHealingAnimationContentBindings(source.animation,{sources:source.sources,manager,map,actor,metadata:source.metadata}))
        if(draft)observed(()=>healingSkillRead.call(backend,draft))
        else observed(()=>healingSkillRead.call(backend))
        const pc=observed(()=>readAuthorityResourceActor(resources,player,draft));check(pc.profile==='original-pc64'&&pc.life!=='dead','actual living Source PC64 required')
        check(observed(()=>healingActionPointMode.call(combat))==='realtime','native turn AP accounting is not enrolled')
        for(const target of [actor,player]){const handle=observed(()=>healingHandleFor.call(references,target)),row=handle&&observed(()=>healingResolve.call(references,handle))
          check(row&&row.entity===target&&field(target,'manager')===manager&&field(target,'map')===map,'current Source Reference allocation changed')}
        for(const[,ai]of aiRows)check(!observed(()=>healingAiSnapshots.call(ai as AuthorityAi)).some(row=>row.id===actor.sourcePath),'Source healer has a competing modern AI body writer')
        observed(()=>healingRenderBindings.call(render,manager,maps));observed(()=>healingRenderRead.call(render,actor))
        check(this.#npcHealingSource===source&&this.#npcHealingBackend===backend&&this.#npcHealingRender===render&&
          (installing?this.#npcHealingQueue===null:this.#npcHealingQueue===owner),'owner changed during Source review')
        assertAuthorityRawPlanningData(raw)
      }finally{disposeAuthorityRawPlanningData(raw)}
    }
    const pose=(target:AuthorityEntity,draft:ScriptTransactionDraft):Position=>{
      validate(draft);const raw=createAuthorityRawPlanningData()
      try{const base=planningField(raw,target,'base'),at=planningField(raw,base,'location'),x=planningField(raw,at,'x'),y=planningField(raw,at,'y')
        check(typeof x==='number'&&typeof y==='number'&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&planningField(raw,target,'map')===map,'current Source pose required')
        assertAuthorityRawPlanningData(raw);const value=draft.stationaryObjectPose(target===player?player.id:target.sourcePath);assertAuthorityRawPlanningData(raw)
        check(value.mapId===map.id&&value.location[0]===x&&value.location[1]===y,'pending Source placement is not supported')
        validate(draft);assertAuthorityRawPlanningData(raw);return [x,y]
      }finally{disposeAuthorityRawPlanningData(raw)}
    }
    const facts=(draft:ScriptTransactionDraft)=>{
      validate(draft);const raw=createAuthorityRawPlanningData(),field=(value:unknown,key:PropertyKey)=>planningField(raw,value,key)
      try{const actorCritter=field(actor,'critter'),actorSpell=field(actor,'spell'),pcBase=field(player,'base'),
        actorSpellFlags=readAuthorityRawPlanningFlags(raw,field(actorSpell,'flags'),spellNames),
        actorCritterFlags=readAuthorityRawPlanningFlags(raw,field(actorCritter,'flags'),critterNames),
        actorCritterFlags2=0
        // The genuine converter merges both native flag families into flags.
        // validate authenticates immutableSourceCF2=0, mergedflags0 and absence
        // of a second runtime projection; no CF2 writer is enrolled here.
        let targetBaseFlags=readAuthorityRawPlanningFlags(raw,field(pcBase,'flags'),baseNames)
        targetBaseFlags=draft.objectIsOff(player.id)?targetBaseFlags|2:targetBaseFlags&~2
        validate(draft);assertAuthorityRawPlanningData(raw);return Object.freeze({actorSpellFlags,actorCritterFlags,actorCritterFlags2,targetBaseFlags:targetBaseFlags>>>0})
      }finally{disposeAuthorityRawPlanningData(raw)}
    }
    const near=(draft:ScriptTransactionDraft):number=>{
      const from=pose(actor,draft),to=pose(player,draft),probe=createOriginalFollowerWorld(map,{
        canOpen:value=>{validate(draft);check(value===actor,'foreign Near mover');const raw=createAuthorityRawPlanningData()
          try{const packetId=planningField(raw,planningField(raw,actor,'npc'),'aiData'),row=source.catalog.aiPackets.rows.find(row=>row.id===packetId)
            check(Number.isInteger(packetId)&&row&&row.values.length===17,'current Source AI packet permission is unavailable');const result=row.values[16]!==0
            validate(draft);assertAuthorityRawPlanningData(raw);return result}finally{disposeAuthorityRawPlanningData(raw)}},
        sourceOffset:entity=>{validate(draft);const value=AuthorityServer.#healingSourceOffset.call(this,entity);return value?[value[0],value[1]]:null},
        // OriginalNearPortalPermission's normal Server port opens a separate
        // transaction. Never nest it or skip the native PC collision quirk.
        portalPermission:()=>{throw new OriginalNearUnsupportedError(actor.sourcePath,'standalone healing reached portal permission without a same-draft native port')},
        loadedObjectsAt:point=>{validate(draft);return AuthorityServer.#healingLoadedObjects.call(this,map.id!,point)},
      })
      const result=originalTalkApproachInRange(from,to,()=>probe.nearProbe(actor,player,originalFollowerDirection(from,to)))?1:0
      validate(draft);return result
    }
    const assertContext=(c:OriginalHealingGoalContext,draft:ScriptTransactionDraft)=>{
      validate(draft);check(c.state.actorId===actor.sourcePath&&c.state.frames[c.depth]===c.frame&&(c.frame.goal===33||c.frame.goal===34),'current native H frame required')
      const a=healingHandleFor.call(references,actor),p=healingHandleFor.call(references,player);check(a&&p&&a.low===c.frame.self.low&&a.high===c.frame.self.high&&p.low===c.frame.target.low&&p.high===c.frame.target.high,'native H actor/target handles changed')
      validate(draft)
    }
    this.#npcHealingValidate=validate
    try{
      const host:OriginalNpcHealingAnimationSourceHost=Object.freeze<OriginalNpcHealingAnimationSourceHost>({validate,
        admitRequest:draft=>{validate(draft);check(near(draft)===1,'actual native Near1 is required before publishing a fee/queue request')},
        requestTail:(c,draft)=>{assertContext(c,draft);const fatigue=healingFatigueRead.call(backend,draft);validate(draft)
          if(fatigue<=8)return 0x4000
          const burden=carrying.call(grid,draft);validate(draft);return burden.encumbrance<4?0x4040:0x4000},
        recover:(c,row,draft)=>{assertContext(c,draft);check(row.params.length===2&&row.params.every(value=>value===-1||value>=0&&value<=20),'unsupported native selector recovery')
          // All actual object operands were retained as initial Source handles.
          // A destroyed retained kit may remain an inert allocation; this read
          // grants no execution and never reselects a later kit.
          if(c.frame.kit){const item=healingAllocationRow.call(references,c.frame.kit);check(item&&item.actor&&item.row.typeId===14&&item.row.prototypeId===15199&&source.metadata.items.some(value=>value.sourcePath===item.actor!.sourcePath),'retained Source kit allocation is unavailable')}
          validate(draft);return 1},
        nearTarget:(c,draft)=>{assertContext(c,draft);check(c.frame.rangeData===1,'native parent Near range differs');return near(draft)},
        facts,
        faceTarget:(c,currentAid,draft)=>{assertContext(c,draft);const f=facts(draft);if((f.actorSpellFlags&0x10000)!==0||(f.actorCritterFlags&0x60)!==0)return Object.freeze({result:0,word:null,fps:null})
          const from=pose(actor,draft),to=pose(player,draft),rotation=originalSpellRotationBetween({low:from[1],high:from[0]},{low:to[1],high:to[0]}),
            word=withOriginalNpcHealingAnimationRotation(source.animation,currentAid,rotation)
          validate(draft);return Object.freeze({result:1,word:validateOriginalNpcHealingAnimationWord(source.animation,word)===0?word:null,fps:null})},
        writeAid:(before,after,operation,draft)=>{validate(draft);readOriginalNpcHealingAnimationWord(source.animation,before);readOriginalNpcHealingAnimationWord(source.animation,after)
          check(operation==='43EB30'||operation==='43F7F0','actual native setter operation required')
          if(operation==='43F7F0')check(before!==after,'equal frame advance has no native write')
          let work=this.#npcHealingBodyWork
          if(work)check(work.draft===draft&&work.phase==='preparing','another healing body draft is outstanding')
          else {check(this.#npcHealingBodyRevision<Number.MAX_SAFE_INTEGER,'body revision exhausted');const word=healingRenderRead.call(render,actor)
            work={draft,beforeRevision:this.#npcHealingBodyRevision,afterRevision:this.#npcHealingBodyRevision+1,beforeRender:word,afterRender:word,phase:'preparing',guardApplied:false};this.#npcHealingBodyWork=work
            const opened=work,reserved=(phase:'sealed'|'applied')=>{check(this.#npcHealingBodyWork===opened&&opened.phase===phase&&
              this.#npcHealingSource===source&&this.#npcHealingRender===render&&this.#npcHealingValidate===validate&&
              this.#npcHealingBodyRevision===(phase==='applied'?opened.afterRevision:opened.beforeRevision),'healing body sealed reservation changed')},
              guard=()=>{validate();reserved('sealed')}
            // The final body receipt owns full post-Reference checks/writes.
            // This early guard stays private during physical registration.
            try{draft.enlist({rollbackBarrier:true,preflightApply:guard,apply:()=>{reserved('sealed');opened.guardApplied=true},
              preflightRollback:()=>{check(opened.phase==='sealed'||opened.phase==='applied','healing body reservation undo phase changed');reserved(opened.phase)},rollback(){},publish(){},
              discard:()=>{if(this.#npcHealingBodyWork!==opened)return;check(opened.phase!=='applied','undo installed healing body first');this.#npcHealingBodyWork=null}})}
            catch(error){if(this.#npcHealingBodyWork===opened)this.#npcHealingBodyWork=null;throw error}}
          work.afterRender=(work.afterRender&0xf7ffffff)>>>0
          validate(draft)
        },
        actionPoints4:draft=>{validate(draft);check(healingActionPointMode.call(combat)==='realtime','native AP4 realtime branch required');validate(draft);return 1},
        controlledActor:draft=>{validate(draft);check(actor!==player&&actor.base.type==='Npc','controlled-slot query requires the selected non-PC');return 0},
        rawInterruptMode:draft=>{validate(draft);check(healingActionPointMode.call(combat)==='realtime','standalone native mode0 required');return 0},
        cleanupRoot:(c,scratch,currentAid,draft)=>{assertContext(c,draft);if((c.state.flags&0x8000)!==0)return Object.freeze({result:0,scratch,word:null})
          const f=facts(draft);check(f.actorCritterFlags===0,'native concealed cleanup requires action5 support')
          //43EAF0/4423E0 reached offset reset is exactly0->0 in this admitted
          // immutable Source offset profile; no raw field is patched.
          const word=withOriginalNpcHealingAnimationFrame(source.animation,withOriginalNpcHealingAnimationAction(source.animation,currentAid,0),0)
          validate(draft);return Object.freeze({result:1,scratch,word})},
        resetPathOnPop:(c,control,scratch,draft)=>{assertContext(c,draft);const path={...scratch.path}
          if((control&0x01000000)===0)path.maximumSteps=0;if((control&0x02000000)!==0)path.flags=1
          return Object.freeze({...scratch,path})},
        resetPathOnTerminate:(c,scratch,draft)=>{assertContext(c,draft);return Object.freeze({...scratch,path:{...scratch.path,ownerDepth:-1,flags:(scratch.path.flags|1)>>>0}})},
        // Same common Source lane contract as existing Run: these boundaries
        // authenticate the real added/removed frame; the216 owner writes slots.
        goalChanged:(_kind,c,draft)=>{assertContext(c,draft)},
        afterInterrupt:draft=>{validate(draft);const f=facts(draft);check((f.actorCritterFlags&0x40000)===0&&(f.actorCritterFlags2&2)===0,'4B4320 reached an unsupported fidget branch')},
      })
      owner=new AuthorityOriginalNpcHealingAnimation({sources:source.sources,manager,map,actor,metadata:source.metadata,player,scripts,references,backend,content:source.animation,sourceHost:host})
      this.#npcHealingQueue=owner;installing=false;validate()
    }catch(error){installing=false;this.#npcHealingValidate=null;this.#npcHealingQueue=null;this.#npcHealingEpochs=null;owner?.dispose();render.dispose();this.#npcHealingRender=null;throw error}
  }

  #prepareNpcHealingBody(draft:ScriptTransactionDraft,registration?:ReturnType<Manager['prepareStagedEntities']>):PreparedAuthoritySpatialMoves|undefined {
    const work=this.#npcHealingBodyWork;if(!work)return
    const validate=this.#npcHealingValidate,render=this.#npcHealingRender,source=this.#npcHealingSource
    if(!validate||!render||!source||work.draft!==draft||work.phase!=='preparing')throw new Error('Healing body finalizer lost its actual draft/owners')
    assertScriptFinalizingDraft(this.scripts.engine,draft);validate()
    const receipt=healingRenderPrepare.call(render,{writes:[{actor:source.actor,word:work.afterRender}]},registration);work.phase='sealed'
    const check=(after:boolean)=>{validate();if(this.#npcHealingBodyWork!==work||this.#npcHealingRender!==render||this.#npcHealingBodyRevision!==(after?work.afterRevision:work.beforeRevision))throw new Error('Healing body phase prefix changed')}
    let renderStarted=false
    return Object.freeze({rollbackBarrier:true,
      preflightApply:()=>{check(false);if(work.phase!=='sealed')throw new Error('Healing body apply replay');receipt.preflightApply()},
      apply:()=>{check(false);if(work.phase!=='sealed'||!work.guardApplied)throw new Error('Healing body apply replay or missing actualdraftguard');renderStarted=true;receipt.apply();this.#npcHealingBodyRevision=work.afterRevision;work.phase='applied';check(true)},
      preflightRollback:()=>{check(work.phase==='applied');if(renderStarted)receipt.preflightRollback()},
      rollback:()=>{check(work.phase==='applied');if(renderStarted)receipt.rollback();this.#npcHealingBodyRevision=work.beforeRevision;work.phase='undone'},
      publish:()=>{check(true);if(work.phase!=='applied')throw new Error('Healing body publication before apply');receipt.publish();work.phase='published'},
      discard:()=>{if(work.phase==='applied')throw new Error('Undo installed healing body before discard');receipt.discard();if(this.#npcHealingBodyWork===work)this.#npcHealingBodyWork=null},
    })
  }

  /** Shared same-engine native queue request for Source H and diagnostics.
   * Source owners authenticate the request; any dialogue fee remains in the
   * caller's same transaction. This method grants no independent fee or API permission. */
  stageNpcHealingSkill(npcId:string,itemId:string|null,flags:0|0x2000,draft:ScriptTransactionDraft,invocation:Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>):void {
    const source=this.#npcHealingSource,queue=this.#npcHealingQueue
    if(!source||!queue||npcId!==source.actor.sourcePath)throw new Error('Actual standalone Source healer is unavailable')
    // This initial stationary profile explicitly defers native chase paths.
    if(this.movement)throw new Error('Stop moving before requesting healing')
    queue.request(itemId,flags,draft,invocation)
  }

  /** Ephemeral presentation is never checkpoint state. Recreate only after the
   * actual startup/restore has released every Source owner reservation. */
  private retireOriginalFloatingSpeech():void {
    this.#floatingSpeechContext=null
    this.#floatingSpeech?.dispose();this.#floatingSpeech=null
    this.#floatingSpeechFacing?.dispose();this.#floatingSpeechFacing=null
  }
  private resetOriginalFloatingSpeech():void {
    this.retireOriginalFloatingSpeech()
    if(!this.#floatingSpeechConfig)return
    const owners=readAuthorityOriginalSpeechFacingOwners(this)
    // Deferred literal imports avoid adding an eager Server/Facing module cycle.
    const {default:Facing}=require('./AuthorityOriginalSpeechFacing') as typeof import('./AuthorityOriginalSpeechFacing'),
      {default:FloatingSpeech}=require('./AuthorityOriginalFloatingSpeech') as typeof import('./AuthorityOriginalFloatingSpeech')
    const facing=new Facing(this)
    let host:AuthorityOriginalFloatingSpeech|null=null
    try {
      host=new FloatingSpeech({manager:owners.manager,maps:owners.maps,map:owners.map,player:owners.player,scripts:owners.scripts,
        references:owners.references,ground:owners.ground,nearby:owners.nearby,social:owners.social,resources:owners.resources,content:owners.content,facing})
      const context=Object.freeze({sessionId:randomBytes(16).toString('hex'),scriptEpoch:this.scriptEpoch,mapEpoch:this.mapEpoch,map:this.map})
      this.#floatingSpeech=host;this.#floatingSpeechFacing=facing;this.#floatingSpeechContext=context
    }catch(error){try{host?.dispose()}finally{facing.dispose()};throw error}
  }
  private currentOriginalFloatingSpeech():AuthorityOriginalFloatingSpeech {
    const host=this.#floatingSpeech,context=this.#floatingSpeechContext
    if(!this.#floatingSpeechConfig||!host||!context||this.stopped||context.scriptEpoch!==this.scriptEpoch||context.mapEpoch!==this.mapEpoch||context.map!==this.map)
      throw new Error('Original floating speech Source session is unavailable or superseded')
    return host
  }
  private prepareOriginalFloatingSpeech(request:ScriptFloatingSpeechRequest):void {
    this.currentOriginalFloatingSpeech().floatLine(request)
  }
  private originalFloatingSpeechState():OriginalFloatingSpeechState|null {
    if(!this.#floatingSpeechConfig)return null
    const host=this.currentOriginalFloatingSpeech(),context=this.#floatingSpeechContext!
    return Object.freeze({version:1,sessionId:context.sessionId,font:this.#floatingSpeechConfig.font,actors:host.currentActors()})
  }

  private async loadNpcMovementRoster(capture:ReturnType<typeof captureContentIdentity>,catalog:Parameters<typeof loadOriginalNpcMotionContent>[0]['catalog'],lightContent:Parameters<typeof loadOriginalNpcMotionContent>[0]['lightContent']):Promise<string> {
    const world=this.sourceSpellWorld,manager=this.world.entityManager as unknown as Manager,ids=this.#npcMovementDeclared
    if(!world||!this.pcMotionOwner||!this.groundSources||!this.liveReferences||!this.objectLights||!this.npcMotionSourceBaseline||ids.length<1||this.#npcMovementAssets.length||!(this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld))throw new Error('Generic NPC movement requires its complete genuine initial Source roster')
    const actual=authorityEntities(this.map),actors=ids.map(id=>{const found=actual.filter(actor=>actor.sourcePath===id);if(found.length!==1||found[0]===this.player||found[0]!.map!==this.map||found[0]!.base.type!=='Npc')throw new Error('Declared NPC movement actor is missing or foreign');return found[0]!})
    for(const actor of actors)if([...this.ais.values()].some(ai=>AuthorityAi.prototype.snapshots.call(ai).some(row=>row.id===actor.sourcePath)))throw new Error('Declared NPC movement actor already has an AI movement writer')
    let inputs:AuthorityOriginalNpcMotionInputs|undefined=new AuthorityOriginalNpcMotionInputs({manager,map:this.map,player:this.player,scripts:this.scripts,resources:this.resources,ownership:this.ownership,catalog,groundSources:this.groundSources,actorIds:ids,sourceBaseline:this.npcMotionSourceBaseline}),owned=false
    this.npcMotionSourceBaseline.dispose();this.npcMotionSourceBaseline=null
    const assets:NpcMovementAsset[]=[]
    try{for(const actor of actors){const reader=captureOriginalNpcMotionContentReader(capture,this.assetLoader as unknown as AssetLoader);let content:OriginalNpcMotionContent|undefined,motion:AuthorityOriginalNpcMotion|undefined
      try{content=await loadOriginalNpcMotionContent({manager,map:this.map,player:this.player,actor,scripts:this.scripts,catalog,reader,lightContent});this.assertWorldLoading()
        motion=new AuthorityOriginalNpcMotion({manager,maps:this.maps,map:this.map,player:this.player,actor,scripts:this.scripts,resources:this.resources,references:this.liveReferences,lights:this.objectLights,catalog,inputs,content})
        npcWorldBind.call(world,motion,inputs,actor,Object.freeze({profile:'source-critter-motion-v1' as const}));owned=true
        assets.push(npcPlanningFreeze({actor,motion,inputs,content,reader}));this.#npcMovementAssets=npcPlanningFreeze(assets.slice());content=undefined;motion=undefined
      }catch(error){motion?.dispose();content?.dispose();reader.dispose();throw error}
    }
    const identity=createHash('sha256').update(NPC_MOVEMENT_ROSTER_POLICY)
    for(const row of assets){const equipment=this.#npcEquipmentMetadata.get(row.actor);if(!equipment)throw new Error('NPC equipment Source metadata missing');identity.update(row.actor.sourcePath).update(row.content.identity).update(equipment.identity)}
    identity.update('source-npc-equipment-maintenance-v3:ordinary-66510-66640-insertion-same-tier:66d60-436fa0:601f0-null-fresh-headless-v1')
    return identity.digest('hex')
    }catch(error){if(!owned)inputs.dispose();throw error}
  }
  #npcMovementFactoryFor(route:AuthorityOriginalNpcRouteWorld):NpcMovementFactory|undefined {return this.#npcMovementFactories.find(row=>row.route===route)}
  #npcMovementAssetFor(actor:AuthorityEntity):NpcMovementAsset|undefined {return this.#npcMovementAssets.find(row=>row.actor===actor)}
  private prepareNpcMovementRoutes(catalog:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']):string {
    const world=this.sourceSpellWorld,ground=this.sourceGroundOrder,sources=this.groundSources,references=this.liveReferences,portals=this.originalPortals,social=this.originalSocial
    if(this.options.npcRun?.profile!=='source-critter-scripted-movement-v1'||!world||!ground||!sources||!references||!portals||!social||!this.itemBirthTerrains||!this.originalSpellCasting||this.#npcMovementAssets.length!==this.#npcMovementDeclared.length||this.#npcMovementFactories.length)throw new Error('Generic NPC movement lost its complete unbound Source services')
    npcPlanningCheck(this.ais===this.#npcPlanningAiMap,'actual constructor AI Map required')
    const aiRows:(readonly[string,AuthorityAi])[]=[],aiIterator=npcPlanningMapEntries.call(this.#npcPlanningAiMap),aiCount=npcPlanningMapSize.call(this.#npcPlanningAiMap) as number
    npcPlanningCheck(aiCount===this.#npcPlanningAiRows.length,'actual bootstrap AI population changed')
    for(let i=0;i<=aiCount;i++){const next=npcPlanningMapNext.call(aiIterator);if(next.done){npcPlanningCheck(i===aiCount,'AI factory Map changed');break}const old=this.#npcPlanningAiRows[i];npcPlanningCheck(i<aiCount&&old&&next.value[0]===old[0]&&next.value[1]===old[1],'AI bootstrap owner/order changed');aiRows[i]=old}
    const manager=this.world.entityManager as unknown as Manager,terrain=captureOriginalRouteTerrainCatalog(this.itemBirthTerrains),rows:NpcMovementFactory[]=[],identity=createHash('sha256').update(NPC_MOVEMENT_ROSTER_POLICY).update(ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY).update(terrain.identity)
    for(const asset of this.#npcMovementAssets){const {actor,motion,inputs,content}=asset,word=readAuthorityOriginalNpcCurrentAid(motion,actor);if(word===null)throw new Error('Declared NPC has no genuine current word');assertOriginalNpcMotionStandingWord(content,word)
      const planner=new AuthorityOriginalNpcPlannerInputs({manager,map:this.map,player:this.player,actor,scripts:this.scripts,resources:this.resources,ownership:this.ownership,inputs,catalog,groundSources:sources})
      try{const options={manager,maps:this.maps,map:this.map,player:this.player,actor,scripts:this.scripts,resources:this.resources,references,ground,sources,world,inputs,planner,motion,terrain,portals,doors:this.doors,ownership:this.ownership,social,catalog},route=new AuthorityOriginalNpcRouteWorld(options),queueOptions=npcPlanningFreeze({...options,route}),factory=npcPlanningFreeze({route,options:queueOptions,ais:this.#npcPlanningAiMap,aiRows:npcPlanningFreeze(aiRows)})
        rows.push(npcPlanningFreeze({...asset,planner,route,options:queueOptions,factory}));this.#npcMovementFactories=npcPlanningFreeze(rows.slice());identity.update(actor.sourcePath).update(planner.profile).update(route.profile)
      }catch(error){planner.dispose();throw error}
    }
    return identity.digest('hex')
  }
  private bindNpcMovementClocks():void {
    const world=this.sourceSpellWorld
    if(!world||!this.#npcRouteSourcePolicy||this.#npcMovementRuntime.length||this.#npcMovementFactories.length!==this.#npcMovementDeclared.length)throw new Error('Generic NPC movement requires all genuine factories before Queue binding')
    const rows:NpcMovementRuntime[]=[]
    for(const factory of this.#npcMovementFactories){const queue=npcWorldBindQueue.call(world,factory.options),pump=new AuthorityOriginalNpcAnimationPump({world,queue,queueOptions:factory.options}),owners=npcPlanningFreeze({options:factory.options,queue,pump})
      rows.push(npcPlanningFreeze({...factory,queue,pump,owners}));this.#npcMovementRuntime=npcPlanningFreeze(rows.slice())
    }
    if(!this.liveReferences||!this.groundSources)throw new Error('Generic movement Script root lost its actual Source suppliers')
    this.#npcMovementScriptRoot=npcPlanningFreeze({manager:this.world.entityManager as unknown as Manager,map:this.map,player:this.player,scripts:this.scripts,resources:this.resources,references:this.liveReferences,world,ownership:this.ownership,catalog:this.#npcRouteSourcePolicy.catalog,sources:this.groundSources})
    this.#npcScriptMovement=new AuthorityOriginalNpcScriptMovement(this)
    // This Source role has no retained MT-AI action-plan owner. Its equipment
    // and planner queries read the current authoritative inventory; a future
    // action-plan cache must join the equipment invalidation transaction before
    // this role may use it. Magic/tech aptitude and spell lanes are separate.
    this.#npcEquipment=new AuthorityOriginalNpcEquipment(this)
    for(const row of this.#npcMovementRuntime){const metadata=this.#npcEquipmentMetadata.get(row.actor);if(!metadata)throw new Error('NPC equipment metadata was lost')
      const expected={root:this.#npcMovementScriptRoot,actor:row.actor,metadata}
      enrollInventoryOriginalNpcEquipment(this.ownership,this.#npcEquipment,expected)
      enrollOriginalSocialNpcEquipment(this.originalSocial!,this.#npcEquipment,expected)
      enrollAuthorityOriginalNpcMotionEquipmentInputs(row.inputs,this.#npcEquipment,expected)
      bindAuthorityOriginalNpcPickupEquipment(row.queue,this.#npcEquipment,expected)
    }
    if(this.options.npcAgenda){
      if(Reflect.apply(npcAgendaCombatSnapshot,this.combat,[])!==null)throw new Error("Source NPC agendas require the fresh unimported no-combat policy")
      this.#npcAgendaCombat=this.combat
      this.#npcAgenda=new AuthorityOriginalNpcAgenda(this)
      for(const row of this.#npcMovementRuntime){const metadata=this.#npcEquipmentMetadata.get(row.actor)!
        const expected={root:this.#npcMovementScriptRoot,actor:row.actor,metadata}
        enrollOriginalSocialNpcAgenda(this.originalSocial!,this.#npcAgenda,expected)
        enrollAuthorityOriginalNpcMotionAgendaInputs(row.inputs,this.#npcAgenda,expected)
      }
      bindAuthorityScriptsNpcAgenda(this.scripts,this.#npcAgenda,this.#npcMovementScriptRoot)
      if(this.#npcAgendaBootstrap)Reflect.apply(npcAgendaBootstrapDelete,npcAgendaBootstraps,[this.#npcAgendaBootstrap])
      this.#npcAgendaBootstrap=null
      for(const row of this.#npcMovementRuntime){
        const owner=new AuthoritySourceNpcScriptDamage(this,row.actor);this.#sourceNpcScriptDamage.set(row.actor.sourcePath,owner)
        try{sourceAttackFactoryApply(sourceNpcInitialize,owner,[])}catch(error){this.#sourceNpcScriptDamage.delete(row.actor.sourcePath);owner.dispose();throw error}
      }
    }
  }
  readNpcAgendaScriptsBootstrap(token:object,map:AuthorityMap,player:AuthorityEntity):AuthorityOriginalNpcAgendaScriptsBootstrapView {
    if(!this.options.npcAgenda||this.#npcAgendaBootstrap!==token||this.#npcAgendaBootstrapUsed||this.scripts||map!==this.map||player!==this.player||this.#npcEquipmentMetadata.size!==this.#npcMovementDeclared.length||this.#npcMovementDeclared.length===0)throw new Error('Actual one-use Source agenda startup window required')
    const manager=this.world.entityManager as unknown as Manager,rows=this.#npcMovementDeclared.map(id=>{
      const found=authorityEntities(map).filter(actor=>actor.sourcePath===id),actor=found[0]
      if(found.length!==1||!actor||actor.map!==map||(map.entityManager as unknown)!==manager||manager.entities.get(actor.id)!==(actor as unknown as Entity))throw new Error('Source agenda startup actor changed')
      const metadata=this.#npcEquipmentMetadata.get(actor);if(!metadata)throw new Error('Source agenda startup metadata missing')
      return Object.freeze({actor,metadata})
    })
    this.#npcAgendaBootstrapUsed=true
    return Object.freeze({map,player,rows:Object.freeze(rows)})
  }
  readNpcAgendaServerContext(owner:AuthorityOriginalNpcAgenda|null):AuthorityOriginalNpcAgendaServerContext {
    const root=this.#readNpcScriptMovementRoot()
    if(this.combat!==this.#npcAgendaCombat)throw new Error("Source NPC agenda combat policy owner was replaced")
    for(const [key,expected] of [['supported',false],['state',null],['rules',null],['disposed',false],['resources',root.resources]] as const){const field=npcAgendaDescriptor(this.combat,key);if(!field||!Object.hasOwn(field,'value')||field.value!==expected)throw new Error("Source NPC agenda fresh-session policy changed")}
    if(this.options.npcAgenda?.profile!=='source-critter-recurring-agenda-v1'||(owner===null?this.#npcAgenda!==null:this.#npcAgenda!==owner)||!this.#npcEquipment||!this.originalActorMetadata||!this.calendar||!this.originalSocial)throw new Error('Agenda requires actual ready Source Server factories')
    const rows=this.#npcMovementRuntime.map(row=>{const metadata=this.#npcEquipmentMetadata.get(row.actor),owners=Reflect.apply(npcMovementScriptResolve,this,[root,row.actor.sourcePath]) as AuthorityOriginalNpcScriptMovementOwners|null
      if(!metadata||owners!==row.owners)throw new Error('Agenda Source factory was replaced')
      return Object.freeze({actor:row.actor,metadata,owners,content:row.content})
    })
    return Object.freeze({root,rows:Object.freeze(rows),social:this.originalSocial,equipment:this.#npcEquipment,actorMetadata:this.originalActorMetadata,calendar:this.calendar,
      dialogueTargetId:this.originalConversations?.active?.targetId??this.conversations.active?.targetId??null,
      runtimePolicy:SOURCE_NPC_AGENDA_RUNTIME_POLICY,restoreSnapshot:this.#npcAgendaRestoreSnapshot,restoreClockGameMs:this.#npcAgendaRestoreClock,restoreToken:this.#npcAgendaRestoreToken,restoreTransaction:this.#npcAgendaRestoreTransaction})
  }
  readSourceNpcScriptDamageOwners(actor:AuthorityEntity,coordinator?:unknown):AuthoritySourceNpcDamageOwners {
    const root=this.#readNpcScriptMovementRoot(),row=this.#npcMovementRuntime.find(row=>row.actor===actor)
    if(!row||!this.#npcAgenda||!this.calendar||this.options.npcAgenda?.profile!=='source-critter-recurring-agenda-v1')throw new Error('NPC damage requires its actual complete Source movement/agenda world')
    const metadata=this.#npcEquipmentMetadata.get(row.actor)
    if(!metadata||coordinator!==undefined&&this.#sourceNpcScriptDamage.get(row.actor.sourcePath)!==coordinator||sourceAttackFactoryApply(npcMovementScriptResolve,this,[root,row.actor.sourcePath])!==row.owners)throw new Error('NPC damage owner or per-actor tuple was replaced')
    return Object.freeze({root,actor:row.actor,owners:row.owners,metadata,agenda:this.#npcAgenda,calendar:this.calendar})
  }
  #validateFatigueEvents(rows:Parameters<typeof validateOriginalFatigueQueue>[0],reading:(actor:AuthorityEntity)=>ReturnType<typeof readAuthorityResourceActor>):void {
    const known=new Set<string>(),calendar=this.calendar
    if(!calendar){if(rows.length)throw new Error('Native Fatigue events require their actual Calendar');return}
    const checkActor=(actor:AuthorityEntity,id:string,npc=false)=>{known.add(id);const state=reading(actor),events=rows.filter(row=>row.event.holderId===id)
      // Source NPCs can enter with saved raw fatigue but no imported queue.
      // Only an actual45D5A0 setter (including an equal value) activates type8.
      if(npc&&state.fatigueSequence===0&&events.length)throw new Error('Unwritten initial NPC Fatigue cannot invent a native recovery timer')
      //45D5A0 may have queued type8 before lethal HP reaches Dying. A dead
      // holder keeps that existing event until45E610 consumes it and returns
      // without writing FT or scheduling another recovery.
      validateOriginalFatigueQueue(events,(!npc||state.fatigueSequence>0)&&state.fatiguePoints<state.maxFatigue&&(state.life!=='dead'||events.length!==0),
        clock=>originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(calendar,clock)),id)}
    if(this.#sourcePcScriptDamage)checkActor(this.player,'0')
    for(const row of this.#npcMovementRuntime){const owner=this.#sourceNpcScriptDamage.get(row.actor.sourcePath);if(!owner)continue;assertAuthoritySourceNpcScriptDamageCoordinator(owner,this.resources,row.actor);checkActor(row.actor,row.actor.sourcePath,true)}
    if(this.#nativeNpcDamage){const actor=this.#nativeNpcDamageOwners!.actor;assertAuthorityNativeNpcDamageCoordinator(this.#nativeNpcDamage,this.resources,actor);checkActor(actor,actor.sourcePath,true)}
    if(this.#nativeRunningFatigue){const actor=this.#nativeRunningFatigueOwners!.actor;assertAuthorityNativeRunningFatigueCoordinator(this.#nativeRunningFatigue,this.resources,actor);checkActor(actor,actor.sourcePath,true)}
    if(rows.some(row=>!known.has(row.event.holderId)))throw new Error('Native Fatigue event has no genuine Source actor coordinator')
  }
  #validateRestingEvents(rows:Parameters<typeof validateOriginalRestingQueue>[0],reading:(actor:AuthorityEntity)=>ReturnType<typeof readAuthorityResourceActor>):void {
    const known=new Set<string>(),calendar=this.calendar
    if(!calendar){if(rows.length)throw new Error('Native Resting events require their actual Calendar');return}
    if(this.#sourcePcScriptDamage)known.add('0') // PC Resting remains a no-op; existing PC heal paths need not own a new wound.
    const checkActor=(actor:AuthorityEntity)=>{known.add(actor.sourcePath)
      const state=reading(actor),events=rows.filter(r=>r.event.holderId===actor.sourcePath)
      if(state.healthSequence===0&&events.length)throw new Error('Unwritten initial NPC HP cannot invent a Resting timer')
      //45EA00 consumes a dead actor's existing type7 and returns without a
      // new HP setter or timer. As with type8, retain and validate an existing
      // dead-holder request, but do not demand its resurrection after dispatch.
      validateOriginalRestingQueue(events,state.healthSequence>0&&state.hitPoints<state.maxHitPoints&&(state.life!=='dead'||events.length!==0),clock=>originalItemDecayGameSeconds(readOriginalCalendarDateTimeAtElapsed(calendar,clock)),actor.sourcePath)
    }
    for(const row of this.#npcMovementRuntime){const actor=row.actor,owner=this.#sourceNpcScriptDamage.get(actor.sourcePath);if(!owner)continue;assertAuthoritySourceNpcScriptDamageCoordinator(owner,this.resources,actor);checkActor(actor)}
    if(this.#nativeNpcDamage){const actor=this.#nativeNpcDamageOwners!.actor;assertAuthorityNativeNpcDamageCoordinator(this.#nativeNpcDamage,this.resources,actor);checkActor(actor)}
    if(this.#nativeRunningFatigue){const actor=this.#nativeRunningFatigueOwners!.actor;assertAuthorityNativeRunningFatigueCoordinator(this.#nativeRunningFatigue,this.resources,actor);checkActor(actor)}
    if(rows.some(row=>!known.has(row.event.holderId)))throw new Error('Native Resting event has no actual Source actor coordinator')
  }
  /** Read-only scalar observation of the actual private agenda owner. */
  readNpcAgendaDiagnostics():AuthorityOriginalNpcAgendaHostDiagnostics|null {return this.#npcAgenda?readAuthorityOriginalNpcAgendaOwnerDiagnostics(this.#npcAgenda):null}
  snapshotNpcAgenda():AuthorityOriginalNpcAgendaSnapshot|null {this.assertHealthyWorld();return this.#npcAgenda?snapshotAuthorityOriginalNpcAgendaOwner(this.#npcAgenda):null}
  prepareNpcAgendaDueCallback(id:string):PreparedScriptTransaction|null {this.assertHealthyWorld();if(this.paused||this.checkpointBusy||this.progression?.creationRequired)return null;return this.#npcAgenda?prepareAuthorityOriginalNpcAgendaOwnerDueCallback(this.#npcAgenda,id):null}
  /** Exact startup producer only. No attack, Source status or world writer
   * permission follows from retrieving this retained metadata. */
  readSourceAttackInitialMetadata(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalNpcEquipmentContent {
    const metadata=npcPlanningMapGet.call(this.#sourceAttackInitialMetadata,actor) as OriginalNpcEquipmentContent|undefined
    if(!metadata||this.stopped||this.worldFault||this.sourceSpellWorld!==world||!this.groundSources||actor.map!==this.map||
      (this.world.entityManager as unknown as Manager).entities.get(actor.id)!==(actor as unknown as Entity))throw new Error('Actual initial Source attack metadata is unavailable or superseded')
    assertOriginalNpcEquipmentContent(metadata,{sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor})
    return metadata
  }
  /** Captured in the initial loader window. This is a read-only target role;
   * it grants no native slot, combat flags, damage or animation write. */
  readSourceAttackTargetMetadata(world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity):OriginalNpcEquipmentContent {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,attacker])
    const metadata=sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackTargetInitialMetadata,[target]) as OriginalNpcEquipmentContent|undefined
    npcPlanningCheck(metadata&&this.groundSources,'actual declared Source NPC target metadata required')
    assertOriginalNpcEquipmentContent(metadata,{sources:this.groundSources,manager:this.world.entityManager as unknown as Manager,map:this.map,actor:target})
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,attacker])
    npcPlanningCheck(sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackTargetInitialMetadata,[target])===metadata,'Source target declaration changed')
    return metadata
  }
  /** Absence in the genuine startup declaration is optional. A present but
   * invalid/replaced Source record must still fail the strict reader. */
  findSourceAttackTargetMetadata(world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity):OriginalNpcEquipmentContent|null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,attacker])
    if(!sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackTargetInitialMetadata,[target]))return null
    return sourceAttackFactoryApply(sourceAttackTargetMetadataRead,this,[world,attacker,target])
  }
  /** Read-only recovery queries for the separately declared Native defender.
   * The movement/agenda factory is not an authority for this actor. */
  readNativeTargetRecoveryBindings(world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity,draft:ScriptTransactionDraft):import('./OriginalNpcRecoveryQueries').OriginalNpcRecoveryQueryBindings {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,attacker])
    const metadata=sourceAttackFactoryApply(sourceAttackTargetMetadataRead,this,[world,attacker,target]) as OriginalNpcEquipmentContent,
      sources=this.groundSources,manager=this.world.entityManager as unknown as Manager
    npcPlanningCheck(sources&&this.ownership&&target!==attacker&&this.resources&&this.scripts,'actual Native target recovery owners required')
    sourceAttackFactoryApply(healingAssertDraft,this.scripts.engine,[draft])
    const result=Object.freeze({sources,manager,map:this.map,actor:target,player:this.player,scripts:this.scripts.engine,ownership:this.ownership,resources:this.resources,metadata})
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,attacker])
    npcPlanningCheck(this.groundSources===sources&&(this.world.entityManager as unknown)===manager&&sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackTargetInitialMetadata,[target])===metadata,'Native recovery Source owners changed')
    return result
  }
  readNativeTargetHeldGold(world:AuthorityOriginalSpellWorld,inputs:AuthorityOriginalSourceAttackInputs,target:AuthorityEntity,item:ItemEntity,draft:ScriptTransactionDraft):void {
    const runtime=this.#nativeCombatRuntime,profile=this.#nativeTargetGoldGrid
    if(!runtime||runtime.world!==world||runtime.inputs!==inputs||this.sourceSpellWorld!==world||!profile||this.#nativeNpcDamageOwners?.actor!==target||profile.actorId!==target.sourcePath||!this.gold)throw Error('Held NPC Gold requires its actual World/Input/Native recipient factory')
    profile.reviewHeld(item,draft)
  }
  readNativeTargetOrdinaryHeldWeight(world:AuthorityOriginalSpellWorld,inputs:AuthorityOriginalSourceAttackInputs,target:AuthorityEntity,item:ItemEntity,draft:ScriptTransactionDraft):number {
    const runtime=this.#nativeCombatRuntime,profile=this.#nativeTargetGoldGrid
    if(!runtime||runtime.world!==world||runtime.inputs!==inputs||this.sourceSpellWorld!==world||!profile||this.#nativeNpcDamageOwners?.actor!==target||profile.actorId!==target.sourcePath)throw Error('Held NPC goods require their actual World/Input/Native recipient factory')
    return profile.ordinaryHeldWeight(item,draft)
  }
  /** The actual Native actor's declaration, never the separately declared
   * Source defender or movement/agenda cohort. Read-only equipment services. */
  readNativeActorEquipmentBindings(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,draft:ScriptTransactionDraft):import('./OriginalNpcDefenderEquipment').OriginalNpcNativeEquipmentBindings {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    const metadata=sourceAttackFactoryApply(sourceAttackInitialMetadataRead,this,[world,actor]) as OriginalNpcEquipmentContent,
      motionContent=sourceAttackFactoryApply(sourceAttackInitialMotionContentRead,this,[world,actor]) as OriginalSourceAttackMotionContent|null,
      sources=this.groundSources,manager=this.world.entityManager as unknown as Manager,ammunition=this.ammunition,itemSpellContent=this.#sourceAttackSpellContent,
      spellSlot=npcPlanningDescriptor(this,'itemSpellContent')
    npcPlanningCheck(sources&&this.ownership&&this.resources&&this.scripts&&ammunition&&motionContent&&itemSpellContent&&spellSlot&&npcPlanningHasOwn(spellSlot,'value')&&spellSlot.value===itemSpellContent,'actual Native actor equipment owners required')
    assertOriginalItemSpellContent(itemSpellContent)
    sourceAttackFactoryApply(healingAssertDraft,this.scripts.engine,[draft])
    const result=Object.freeze({sources,manager,map:this.map,actor,player:this.player,scripts:this.scripts.engine,ownership:this.ownership,resources:this.resources,metadata,ammunition,motionContent,itemSpellContent})
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    const closingSpellSlot=npcPlanningDescriptor(this,'itemSpellContent')
    npcPlanningCheck(this.groundSources===sources&&(this.world.entityManager as unknown)===manager&&this.ammunition===ammunition&&this.#sourceAttackSpellContent===itemSpellContent&&closingSpellSlot&&npcPlanningHasOwn(closingSpellSlot,'value')&&closingSpellSlot.value===itemSpellContent&&sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackInitialMetadata,[actor])===metadata,'Native equipment owners changed')
    return result
  }
  readNpcEquipmentServerContext(owner:AuthorityOriginalNpcEquipment|null):AuthorityOriginalNpcEquipmentServerContext {
    const root=this.#readNpcScriptMovementRoot()
    if(this.options.npcRun?.profile!=='source-critter-scripted-movement-v1'||(owner===null?this.#npcEquipment!==null:this.#npcEquipment!==owner)||!this.originalSocial||!this.itemTransactions||!this.items||!this.originalSpellRuns||this.#npcEquipmentMetadata.size!==this.#npcMovementRuntime.length)throw new Error('Equipment requires actual ready Server factories')
    const rows=this.#npcMovementRuntime.map(row=>{const metadata=this.#npcEquipmentMetadata.get(row.actor),owners=Reflect.apply(npcMovementScriptResolve,this,[root,row.actor.sourcePath]) as AuthorityOriginalNpcScriptMovementOwners|null
      if(!metadata||owners!==row.owners)throw new Error('Equipment Source factory was replaced')
      return Object.freeze({actor:row.actor,metadata,owners,content:row.content})
    })
    return Object.freeze({root,rows:Object.freeze(rows),social:this.originalSocial,transactions:this.itemTransactions,lifecycle:this.items,spellRuns:this.originalSpellRuns,merchant:this.merchantInventoryHost,restoreSnapshot:this.#npcEquipmentRestoreSnapshot,restoreTransaction:this.#npcEquipmentRestoreTransaction,restoreMovement:this.#npcEquipmentRestoreMovement})
  }
  /** Stable private root; no arbitrary actor is selected as a cohort anchor. */
  #readNpcScriptMovementRoot():AuthorityOriginalNpcScriptMovementRoot {
    if(this.options.npcRun?.profile!=='source-critter-scripted-movement-v1'){
      const old=npcMovementScriptApply(npcMovementScriptLegacyOwnersRead,this,[]) as AuthorityOriginalNpcScriptMovementOwners,o=old.options
      if(!this.#npcMovementScriptRoot)this.#npcMovementScriptRoot=npcPlanningFreeze({manager:o.manager,map:o.map,player:o.player,scripts:o.scripts,resources:o.resources,references:o.references,world:o.world,ownership:o.ownership,catalog:o.catalog,sources:o.sources})
    }
    const root=this.#npcMovementScriptRoot,policy=this.#npcRouteSourcePolicy
    if(!root||!policy||this.stopped||this.worldFault||(this.world.entityManager as unknown)!==root.manager||root.map!==this.map||root.player!==this.player||root.scripts!==this.scripts||root.resources!==this.resources||root.references!==this.liveReferences||root.world!==this.sourceSpellWorld||root.ownership!==this.ownership||root.catalog!==policy.catalog||root.sources!==this.groundSources||this.contentIdentity!==policy.contentIdentity)throw new Error('Original queued RunTo root was stopped or replaced')
    if(this.options.npcRun?.profile==='source-critter-scripted-movement-v1'&&(this.#npcMovementRuntime.length!==this.#npcMovementDeclared.length||this.#npcMovementFactories.length!==this.#npcMovementDeclared.length))throw new Error('Original queued RunTo lost its complete declared movement roster')
    return root
  }
  /** Actual movement Route counters, never the Server's unrelated global query owner. */
  readNpcRouteRevisionDiagnostics():AuthorityNpcRouteRevisionDiagnostics {
    const policy=this.#npcRouteSourcePolicy,factories=this.#npcMovementFactories,runtime=this.#npcMovementRuntime,declared=this.#npcMovementDeclared
    if(!policy||npcRouteDiagData(this,'stopped')!==false||npcRouteDiagData(this,'worldFault')!==null)throw new Error('NPC Route diagnostics require a live Source Server')
    const world=npcRouteDiagData(this,'world'),manager=npcRouteDiagData(world,'entityManager'),map=npcRouteDiagData(this,'map'),maps=npcRouteDiagData(this,'maps'),
      scripts=npcRouteDiagData(this,'scripts'),resources=npcRouteDiagData(this,'resources'),references=npcRouteDiagData(this,'liveReferences'),ground=npcRouteDiagData(this,'sourceGroundOrder'),
      sources=npcRouteDiagData(this,'groundSources'),animation=npcRouteDiagData(this,'sourceSpellWorld'),player=npcRouteDiagData(this,'player'),ownership=npcRouteDiagData(this,'ownership'),
      mapId=npcRouteDiagData(this,'mapId'),mapEpoch=npcRouteDiagData(this,'mapEpoch'),registry=sourceOwnedRegistryProperty(manager,'entities')??npcRouteDiagData(manager,'entities'),
      actors:Readonly<{id:string}&OriginalNpcRouteRevisionCounters>[]=[],aggregate={shared:0,fallback:0,faults:0}
    if(typeof mapId!=='string'||npcRouteDiagData(map,'id')!==mapId||!npcRouteDiagSafe(mapEpoch)||mapEpoch<1||npcRouteDiagData(scripts,'disposed')!==false)throw new Error('NPC Route diagnostics lost the actual world cohort')
    const append=(route:AuthorityOriginalNpcRouteWorld,options:AuthorityOriginalNpcRunQueueOptions,expectedId?:string)=>{
      const actor=npcRouteDiagData(options,'actor'),id=npcRouteDiagData(actor,'sourcePath'),runtimeId=npcRouteDiagData(actor,'id')
      if(typeof id!=='string'||!id||typeof runtimeId!=='string'||!runtimeId||expectedId!==undefined&&id!==expectedId||npcRouteDiagData(actor,'manager')!==manager||npcRouteDiagData(actor,'map')!==map||checkpointOwnedRegistryGet(registry,runtimeId)!==actor)throw new Error('NPC Route diagnostics actor allocation changed')
      for(const [key,value] of [['manager',manager],['map',map],['maps',maps],['player',player],['scripts',scripts],['resources',resources],['references',references],['ground',ground],['sources',sources],['world',animation],['ownership',ownership],['catalog',policy.catalog],['route',route]] as const)if(npcRouteDiagData(options,key)!==value)throw new Error('NPC Route diagnostics factory belongs to another world')
      const counters=readAuthorityOriginalNpcRouteRevisionDiagnostics(route,options)
      for(const key of ['shared','fallback','faults'] as const){const count=npcRouteDiagData(counters,key);if(!npcRouteDiagSafe(count)||count<0||!npcRouteDiagSafe(aggregate[key]+count))throw new Error('NPC Route diagnostic counter overflow');aggregate[key]+=count}
      npcRouteDiagApply(npcRouteDiagPush,actors,[npcRouteDiagFreeze({id,shared:counters.shared,fallback:counters.fallback,faults:counters.faults})])
    }
    const count=npcRouteDiagData(factories,'length')
    if(!npcRouteDiagSafe(count)||count<0||count>4096)throw new Error('NPC Route diagnostics roster bound')
    if(count){
      if(npcRouteDiagData(runtime,'length')!==count||npcRouteDiagData(declared,'length')!==count)throw new Error('NPC Route diagnostics incomplete actual roster')
      for(let i=0;i<count;i++){
        const factory=npcRouteDiagData(factories,''+i),live=npcRouteDiagData(runtime,''+i),route=npcRouteDiagData(factory,'route'),options=npcRouteDiagData(factory,'options')
        if(npcRouteDiagData(live,'route')!==route||npcRouteDiagData(live,'actor')!==npcRouteDiagData(factory,'actor')||npcRouteDiagData(live,'options')!==options||npcRouteDiagData(live,'factory')!==npcRouteDiagData(factory,'factory')||npcRouteDiagData(options,'actor')!==npcRouteDiagData(factory,'actor'))throw new Error('NPC Route diagnostics private factory/runtime changed')
        append(route,options,npcRouteDiagData(declared,''+i))
      }
    }else{
      const route=npcRouteDiagData(this,'npcRunRoute'),options=npcRouteDiagData(this,'npcRunOptions'),factory=this.#npcPlanningFactory
      if(!route||!options||!factory||npcRouteDiagData(factory,'route')!==route||npcRouteDiagData(factory,'options')!==options)throw new Error('NPC Route diagnostics have no actual movement Route')
      append(route,options)
    }
    if(this.#npcRouteSourcePolicy!==policy||this.#npcMovementFactories!==factories||this.#npcMovementRuntime!==runtime||this.#npcMovementDeclared!==declared||npcRouteDiagData(this,'stopped')!==false||npcRouteDiagData(this,'world')!==world||npcRouteDiagData(world,'entityManager')!==manager||(sourceOwnedRegistryProperty(manager,'entities')??npcRouteDiagData(manager,'entities'))!==registry)throw new Error('NPC Route diagnostics cohort ended')
    return npcRouteDiagFreeze({mapId,mapEpoch,actors:npcRouteDiagFreeze(actors),aggregate:npcRouteDiagFreeze(aggregate)})
  }
  readNpcScriptMovementRoot():AuthorityOriginalNpcScriptMovementRoot {return this.#readNpcScriptMovementRoot()}
  resolveNpcScriptMovementOwners(root:AuthorityOriginalNpcScriptMovementRoot,targetId:string):AuthorityOriginalNpcScriptMovementOwners|null {
    if(root!==this.#readNpcScriptMovementRoot()||typeof targetId!=='string'||!targetId)throw new Error('Original queued RunTo received a foreign root or target')
    if(this.options.npcRun?.profile!=='source-critter-scripted-movement-v1'){const row=npcMovementScriptApply(npcMovementScriptLegacyOwnersRead,this,[]) as AuthorityOriginalNpcScriptMovementOwners,a=row.options.actor;return targetId===a.sourcePath||targetId===a.id?row:null}
    let found:NpcMovementRuntime|undefined
    for(const row of this.#npcMovementRuntime)if(row.actor.sourcePath===targetId||row.actor.id===targetId){if(found)throw new Error('Original queued RunTo target identity is ambiguous');found=row}
    if(!found)return null
    const o=found.options,factory=this.#npcMovementFactoryFor(found.route)
    if(factory?.factory!==found.factory||!factory||factory.options!==o||factory.actor!==found.actor||factory.motion!==found.motion||factory.inputs!==found.inputs||found.owners.options!==o||found.owners.queue!==found.queue||found.owners.pump!==found.pump||o.world!==root.world||o.manager!==root.manager||o.maps!==this.maps||o.map!==root.map||o.player!==root.player||o.scripts!==root.scripts||o.resources!==root.resources||o.references!==root.references||o.ownership!==root.ownership||o.catalog!==root.catalog||o.sources!==root.sources||o.actor!==found.actor||o.motion!==found.motion||o.inputs!==found.inputs||o.planner!==found.planner||o.route!==found.route||o.ground!==this.sourceGroundOrder||o.social!==this.originalSocial||o.portals!==this.originalPortals||o.doors!==this.doors)throw new Error('Original queued RunTo per-actor factory was replaced')
    return found.owners
  }
  /** Captured content and real owner tuple only; no gameplay or SDK grant. */
  private prepareNpcRunRoute(catalog:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']):string {
    const world=this.sourceSpellWorld,actor=this.npcMotionActor,motion=this.npcMotionOwner,inputs=this.npcMotionInputs,
      ground=this.sourceGroundOrder,sources=this.groundSources,references=this.liveReferences,portals=this.originalPortals,social=this.originalSocial
    if(!this.options.npcRun||!this.options.pcMotion||!this.options.npcMotion||!world||!actor||!motion||!inputs||!ground||!sources||!references||!portals||!social||!this.itemBirthTerrains||!this.originalSpellCasting||!this.npcMotionContent||this.npcRunOptions)
      throw new Error('Source NPC run clock requires its complete unbound genuine Source world')
    const initialWord=readAuthorityOriginalNpcCurrentAid(motion,actor)
    if(initialWord===null)throw new Error('Source NPC run clock requires its actual initial current word')
    assertOriginalNpcMotionStandingWord(this.npcMotionContent,initialWord)
    const manager=this.world.entityManager as unknown as Manager,terrain=captureOriginalRouteTerrainCatalog(this.itemBirthTerrains),
      planner=new AuthorityOriginalNpcPlannerInputs({manager,map:this.map,player:this.player,actor,scripts:this.scripts,resources:this.resources,ownership:this.ownership,inputs,catalog,groundSources:sources})
    try{
      const options={manager,maps:this.maps,map:this.map,player:this.player,actor,scripts:this.scripts,resources:this.resources,references,ground,sources,world,inputs,planner,motion,terrain,portals,doors:this.doors,ownership:this.ownership,social,catalog},
        route=new AuthorityOriginalNpcRouteWorld(options)
      this.npcRunPlanner=planner;this.npcRunRoute=route;this.npcRunOptions=Object.freeze({...options,route})
      npcPlanningCheck(this.ais===this.#npcPlanningAiMap,'actual constructor AI Map required')
      const aiRows:(readonly[string,AuthorityAi])[]=[],aiIterator=npcPlanningMapEntries.call(this.#npcPlanningAiMap),aiCount=npcPlanningMapSize.call(this.#npcPlanningAiMap) as number
      npcPlanningCheck(aiCount===this.#npcPlanningAiRows.length,'actual bootstrap AI population changed')
      for(let index=0;index<=aiCount;index++){const next=npcPlanningMapNext.call(aiIterator);if(next.done){npcPlanningCheck(index===aiCount,'AI factory Map changed');break}const original=this.#npcPlanningAiRows[index];npcPlanningCheck(index<aiCount&&original&&next.value[0]===original[0]&&next.value[1]===original[1],'AI bootstrap owner/order changed');aiRows[index]=original}
      this.#npcPlanningFactory=Object.freeze({route,options:this.npcRunOptions,ais:this.#npcPlanningAiMap,aiRows:Object.freeze(aiRows)})
      const policy=this.options.npcRun.profile==='selected-source-lukan-scripted-run-v1'?NPC_SCRIPTED_RUN_SERVER_POLICY:NPC_RUN_SERVER_POLICY
      return createHash('sha256').update(policy).update(ORIGINAL_NPC_ANIMATION_SHARED_PUMP_POLICY).update(terrain.identity).update(planner.profile).update(route.profile).digest('hex')
    }catch(error){planner.dispose();throw error}
  }
  private bindNpcRunClock():void {
    const world=this.sourceSpellWorld,options=this.npcRunOptions
    if(!this.options.npcRun||!world||!options||!this.#npcRouteSourcePolicy||this.npcAnimationPump||this.npcRunQueue)throw new Error('Source NPC run clock requires the captured finite Source policy')
    const queue=npcWorldBindQueue.call(world,options)
    this.npcRunQueue=queue
    this.npcAnimationPump=new AuthorityOriginalNpcAnimationPump({world,queue,queueOptions:options})
    if(this.options.npcRun.profile==='selected-source-lukan-scripted-run-v1'){
      this.#npcScriptMovementOwners=Object.freeze({options,queue,pump:this.npcAnimationPump})
      this.#npcScriptMovement=new AuthorityOriginalNpcScriptMovement(this)
    }
  }
  /** Actual startup factory identities. A live Script draft and the selected
   * allocation are separately authenticated by the Source movement adapter. */
  readNpcScriptMovementOwners():AuthorityOriginalNpcScriptMovementOwners {
    const owned=this.#npcScriptMovementOwners,options=owned?.options,factory=this.#npcPlanningFactory
    if(!owned||!options||this.stopped||this.worldFault||this.options.npcRun?.profile!=='selected-source-lukan-scripted-run-v1'||
      !this.#npcRouteSourcePolicy||!factory||factory.options!==options||this.npcRunOptions!==options||factory.route!==options.route||
      this.npcRunQueue!==owned.queue||this.npcAnimationPump!==owned.pump||this.sourceSpellWorld!==options.world||
      (this.world.entityManager as unknown)!==options.manager||this.maps!==options.maps||this.map!==options.map||this.player!==options.player||
      this.npcMotionActor!==options.actor||this.npcMotionOwner!==options.motion||this.npcMotionInputs!==options.inputs||
      this.scripts!==options.scripts||this.resources!==options.resources||this.liveReferences!==options.references||
      this.sourceGroundOrder!==options.ground||this.groundSources!==options.sources||this.ownership!==options.ownership||
      this.originalSocial!==options.social||this.originalPortals!==options.portals||this.doors!==options.doors||
      this.npcRunPlanner!==options.planner||this.npcRunRoute!==options.route||this.#npcRouteSourcePolicy.catalog!==options.catalog)
      throw new Error('Original queued RunTo requires its current factory-owned Source world')
    if(readAuthorityOriginalNpcRunCasting(options.world,owned.queue,options)!==this.originalSpellCasting)
      throw new Error('Original queued RunTo Casting owner was replaced')
    return owned
  }
  /** Final private factory lifetime/direct-role close only. This deliberately
   * runs no Source, Reference, registry, AI or actor-field supplier. Full actor
   * and absence-of-writer proofs remain the earlier semantic reader's work. */
  /** The content was sealed in the real initial capture window. This reader
   * exposes that exact owner; later Input binding and operations stay separate. */
  readSourceAttackWeaponEyeCandyContent(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalWeaponEyeCandyContent|null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    const content=this.#weaponEyeCandyContent
    if(content){const loader=this.assetLoader;assertConstructedAssetLoader(loader);assertOriginalWeaponEyeCandyContent(content,loader)}
    npcPlanningCheck(this.#weaponEyeCandyContent===content,'Source weapon-effect content retired during read')
    return content
  }
  readSourceAttackDamageEyeCandyContent(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalAnimEyeCandyContent|null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    const content=this.#damageEyeCandyContent
    if(content){const loader=this.assetLoader;assertConstructedAssetLoader(loader);assertOriginalAnimEyeCandyContent(content,loader)}
    npcPlanningCheck(this.#damageEyeCandyContent===content,'Source damage-effect content retired during read')
    return content
  }
  readSourceAttackInitialMotionContent(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalSourceAttackMotionContent|null {
    const roster=this.#sourceAttackMotionContents,content=sourceAttackFactoryApply(npcPlanningMapGet,roster,[actor]) as OriginalSourceAttackMotionContent|undefined,
      metadata=sourceAttackFactoryApply(sourceAttackInitialMetadataRead,this,[world,actor]) as OriginalNpcEquipmentContent
    if(!content)return null
    const source=Object.getOwnPropertyDescriptor(this,'groundSources')
    npcPlanningCheck(source&&Object.hasOwn(source,'value')&&source.value,'actual initial Source content root required')
    const o=this.#sourceAttackFactory;npcPlanningCheck(o,'Source motion factory retired')
    assertOriginalSourceAttackMotionContentInitialBindings(content,o.manager,o.map,actor,source.value,metadata)
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    npcPlanningCheck(this.#sourceAttackMotionContents===roster&&sourceAttackFactoryApply(npcPlanningMapGet,roster,[actor])===content,'Source motion content retired or replaced')
    return content
  }
  readSourcePortalArtContent(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalPortalArtContent|null {
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    return this.#portalArtContent
  }
  assertSourceAttackFactoryMetadata(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):void {
    const o=this.#sourceAttackFactory
    npcPlanningCheck(o&&world===o.world,'actual Source Attack factory metadata expired or belongs to another World')
    const metadata=sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackInitialMetadata,[actor]) as OriginalNpcEquipmentContent|undefined
    npcPlanningCheck(metadata,'actual initial Source Attack actor declaration required')
    const data=(value:unknown,key:PropertyKey):any=>{
      npcPlanningCheck(value&&typeof value==='object'&&!npcPlanningIsProxy(value),'Source Attack factory metadata requires actual DATA owners')
      const d=npcPlanningDescriptor(value,key);npcPlanningCheck(d&&npcPlanningHasOwn(d,'value'),'Source Attack factory metadata accessor refused');return d.value
    }
    npcPlanningCheck(data(this,'stopped')===false&&!data(this,'worldFault')&&data(this,'ais')===this.#npcPlanningAiMap&&data(this,'sourceSpellWorld')===o.world&&data(this,'world')===this.#sourceAttackFactoryWorld&&
      data(data(this,'world'),'entityManager')===o.manager&&data(this,'maps')===o.maps&&data(this,'map')===o.map&&data(this,'player')===o.player&&
      data(this,'scripts')===o.scripts&&data(this,'resources')===o.resources&&data(this,'liveReferences')===o.references&&
      data(this,'originalSpellCasting')===o.casting&&data(this,'eyeCandyPool')===o.pool&&data(this,'sourceGroundOrder')===o.ground&&
      data(this,'originalSpellAdmission')===o.admission&&data(this,'doors')===o.doors&&data(this,'spatialJournal')===o.spatial,'Source Attack factory metadata roles ended or were replaced')
    npcPlanningCheck(this.#sourceAttackFactory===o&&sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackInitialMetadata,[actor])===metadata,'Source Attack factory metadata or declaration expired')
  }
  readSourcePcCombatDamageCoordinator(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthoritySourcePcScriptDamage {
    const o=sourceAttackFactoryApply(sourceAttackFactoryRead,this,[world,actor]) as AuthorityOriginalSourceAttackFactoryOwners,
      coordinator=this.#sourcePcScriptDamage
    npcPlanningCheck(coordinator,'actual Source PC damage coordinator is unavailable')
    sourceAttackFactoryApply(sourcePcDamageBinding,coordinator,[o.resources,o.player])
    return coordinator
  }
  readSourceAttackSoundPolicy(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):'server-muted-v1' {
    sourceAttackFactoryApply(sourceAttackFactoryRead,this,[world,actor])
    const factory=this.#attackPlanningFactory
    npcPlanningCheck(factory&&factory.attack===this.#sourceAttackFactory&&factory.soundPresentation==='server-muted-v1','actual muted Source Attack sound factory required')
    return factory.soundPresentation
  }
  /** Actual private factory identity, including before its first birth. */
  readSourceProjectileBirthOwner(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityProjectileBirths|null {
    sourceAttackFactoryApply(sourceAttackFactoryRead,this,[world,actor])
    const factory=this.#attackPlanningFactory,current=npcPlanningDescriptor(this,'projectileBirths')
    npcPlanningCheck(factory&&factory.attack===this.#sourceAttackFactory&&current&&npcPlanningHasOwn(current,'value')&&current.value===factory.projectiles,'actual Source projectile factory owner required')
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[world,actor])
    return factory.projectiles
  }
  /** Dedicated private Source Attack factory identities. Source actor, wield,
   * current words and action admission remain their genuine owners' checks. */
  /** Immutable module terrain only; this supplies no active Native body,
   * planning scene, mutable actor or callback permission. */
  readSourceAttackInitialTerrain(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):ReturnType<typeof captureOriginalRouteTerrainCatalog> {
    const owners=sourceAttackFactoryApply(sourceAttackFactoryRead,this,[world,actor]),factory=this.#attackPlanningFactory
    npcPlanningCheck(factory&&factory.attack===this.#sourceAttackFactory&&owners.world===world,'actual Source terrain factory required')
    assertOriginalRouteTerrainCatalog(factory.terrain);return factory.terrain
  }
  readSourceAttackFactoryOwners(world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityOriginalSourceAttackFactoryOwners&{readonly ai:AuthorityAi} {
    // Private brand/captured-role admission precedes every supplied operand.
    const o=this.#sourceAttackFactory
    npcPlanningCheck(o&&world===o.world,'actual Source Attack factory is unavailable or belongs to another World')
    const metadata=sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackInitialMetadata,[actor]) as OriginalNpcEquipmentContent|undefined
    npcPlanningCheck(metadata,'actor has no genuine initial Source Attack declaration')
    const data=(value:unknown,key:PropertyKey):any=>{
      npcPlanningCheck(value&&typeof value==='object'&&!npcPlanningIsProxy(value),'Source Attack factory requires actual DATA owners')
      const d=npcPlanningDescriptor(value,key);npcPlanningCheck(d&&npcPlanningHasOwn(d,'value'),'Source Attack factory accessor refused');return d.value
    }
    npcPlanningCheck(data(this,'stopped')===false&&!data(this,'worldFault')&&data(this,'ais')===this.#npcPlanningAiMap&&data(this,'sourceSpellWorld')===o.world&&data(this,'world')===this.#sourceAttackFactoryWorld&&
      data(data(this,'world'),'entityManager')===o.manager&&data(this,'maps')===o.maps&&data(this,'map')===o.map&&data(this,'player')===o.player&&
      data(this,'scripts')===o.scripts&&data(this,'resources')===o.resources&&data(this,'liveReferences')===o.references&&
      data(this,'originalSpellCasting')===o.casting&&data(this,'eyeCandyPool')===o.pool&&data(this,'sourceGroundOrder')===o.ground&&
      data(this,'originalSpellAdmission')===o.admission&&data(this,'doors')===o.doors&&data(this,'spatialJournal')===o.spatial,'Source Attack factory roles ended or were replaced')
    const id=data(actor,'id'),path=data(actor,'sourcePath'),record=data(metadata,'actorSource'),registry=sourceOwnedRegistryProperty(o.manager,'entities')??data(o.manager,'entities')
    npcPlanningCheck(typeof id==='string'&&path===data(record,'sourcePath')&&data(actor,'manager')===o.manager&&data(actor,'map')===o.map&&
      checkpointOwnedRegistryGet(registry,id)===(actor as unknown as Entity),'declared Source Attack allocation is no longer current')
    const count=sourceAttackFactoryApply(npcPlanningMapSize,this.#npcPlanningAiMap,[]) as number,
      iterator=sourceAttackFactoryApply(npcPlanningMapEntries,this.#npcPlanningAiMap,[]),mapId=data(o.map,'id')
    npcPlanningCheck(count===this.#npcPlanningAiRows.length,'Source Attack AI factory population changed')
    let ai:AuthorityAi|undefined
    for(let index=0;index<=count;index++){
      const next=sourceAttackFactoryApply(npcPlanningMapNext,iterator,[]),row=this.#npcPlanningAiRows[index]
      if(next.done){npcPlanningCheck(index===count,'Source Attack AI Map ended early');break}
      npcPlanningCheck(index<count&&row&&next.value[0]===row[0]&&next.value[1]===row[1],'Source Attack AI factory owner/order changed')
      if(row[0]===mapId){npcPlanningCheck(data(row[1],'map')===o.map,'Source Attack AI map changed');ai=row[1]}
    }
    npcPlanningCheck(ai&&this.#sourceAttackFactory===o&&sourceAttackFactoryApply(npcPlanningMapGet,this.#sourceAttackInitialMetadata,[actor])===metadata,'Source Attack factory or declaration expired')
    return npcPlanningFreeze({...o,ai})
  }
  /** Identity-only actual factory roles. Reached Source, actor, AI and draft
   * reviews remain the speech adapter's responsibility. No NPC writer enabled. */
  readSpeechFacingOwners():AuthorityOriginalSpeechFacingOwners&{readonly ai:AuthorityAi} {
    const o=this.#speechFacingOwners
    npcPlanningCheck(o&&!this.stopped&&!this.worldFault&&this.ais===this.#npcPlanningAiMap&&this.sourceSpellWorld===o.world&&(this.world.entityManager as unknown)===o.manager&&
      this.maps===o.maps&&this.map===o.map&&this.player===o.player&&this.scripts===o.scripts&&this.resources===o.resources&&this.liveReferences===o.references&&
      this.originalSocial===o.social&&this.originalSpellAdmission===o.admission&&this.originalSpellCasting===o.casting&&this.eyeCandyPool===o.pool&&
      this.originalNearbyActors===o.nearby&&this.sourceGroundOrder===o.ground&&
      this.options.pcMotion?.profile==='selected-source-pc16086-private-walk-v1'&&!this.options.npcMotion&&!this.options.npcRun&&!this.scriptEyeCandy&&!this.ownedItemSpellBackend,
      'actual finite Source speech owners are unavailable or replaced')
    const count=npcPlanningMapSize.call(this.#npcPlanningAiMap) as number,iterator=npcPlanningMapEntries.call(this.#npcPlanningAiMap)
    npcPlanningCheck(count===this.#npcPlanningAiRows.length,'actual speech AI population changed')
    let ai:AuthorityAi|undefined
    for(let index=0;index<=count;index++){
      const next=npcPlanningMapNext.call(iterator),row=this.#npcPlanningAiRows[index]
      if(next.done){npcPlanningCheck(index===count,'speech AI Map ended early');break}
      npcPlanningCheck(index<count&&row&&next.value[0]===row[0]&&next.value[1]===row[1],'speech AI factory owner/order changed')
      if(row[0]===o.map.id){
        const mapBinding=npcPlanningDescriptor(row[1],'map')
        npcPlanningCheck(mapBinding&&npcPlanningHasOwn(mapBinding,'value')&&mapBinding.value===o.map,'speech AI map changed');ai=row[1]
      }
    }
    npcPlanningCheck(ai,'actual selected-map AI owner required')
    return Object.freeze({...o,ai})
  }
  #npcPickupCallback(draft:ScriptTransactionDraft,itemId:string,actorId:string,stage:NpcPickupStage):NpcPickupEffectExecution|null {
    const effect=this.#npcPickupExecuting
    if(!effect)return null
    npcPlanningCheck(effect.draft===draft&&effect.record.itemId===itemId&&effect.record.actorId===actorId&&effect.record.stage===stage,'pickup native callback order or operands changed')
    assertAuthorityRawPlanningData(effect.raw)
    readAuthorityOriginalNpcPickupEffectOperand(effect.queue,effect.equipment,effect.permit,draft)
    return effect
  }
  #observeNpcPickup<T>(effect:NpcPickupEffectExecution,body:()=>T):T {
    return reviewAuthorityOriginalNpcPickupEffectSupplier(effect.queue,effect.equipment,effect.permit,effect.draft,()=>{
      assertAuthorityRawPlanningData(effect.raw)
      let value:T|undefined,fault:unknown,failed=false
      try{value=body()}catch(error){failed=true;fault=error}
      try{assertAuthorityRawPlanningData(effect.raw)}catch(error){if(failed)throw new AggregateError([fault,error],'Native pickup provider and Server DATA close failed');throw error}
      if(failed)throw fault;return value as T
    })
  }
  /**42A9B0/42AA70. Original16:0 is the only caller. All physical writes
   * still belong to the existing native WholeItemTransfer/Ownership owners. */
  performNpcPickupEffect(equipment:AuthorityOriginalNpcEquipment,queue:AuthorityOriginalNpcRunQueue,permit:AuthorityOriginalNpcPickupEffect,draft:ScriptTransactionDraft):0|1 {
    const raw=createAuthorityRawPlanningData();let ownedExecution:NpcPickupEffectExecution|null=null
    try {
      npcPlanningCheck(!this.#npcPickupExecuting&&!this.#npcPickupEffects.has(draft)&&this.#npcEquipment===equipment,'actual single Source pickup Equipment invocation required')
      const operand=readAuthorityOriginalNpcPickupEffectOperand(queue,equipment,permit,draft),
        root=Reflect.apply(npcMovementScriptRootRead,this,[]) as AuthorityOriginalNpcScriptMovementRoot,
        row=this.#npcMovementRuntime.find(row=>row.queue===queue),service=this.#npcPickupTransfer
      npcPlanningCheck(row&&row.actor===operand.actor&&row.options.world===root.world&&root===this.#npcMovementScriptRoot&&
        service&&service.owner===this.nativeItemTransfers&&service.options.ownership===root.ownership&&service.options.lifecycle===this.items&&
        this.itemTransactions?.factory===root.manager&&operand.registry===root.manager.entities,'actual native pickup Server factory tuple required')
      for(const key of ['nativeItemTransfers','ownership','items','itemTransactions','originalSocial','itemDecay','liveReferences','sourceSpellWorld','world','map','player','scripts','resources','stopped','worldFault'] as const)planningOwn(raw,this,key)
      npcPlanningCheck(planningOwn(raw,this.world,'entityManager')===root.manager&&planningOwn(raw,service.owner,'options')===service.options&&planningOwn(raw,service.owner,'ownership')===root.ownership,'pickup actual service DATA changed')
      for(const [key,value]of service.callbacks)npcPlanningCheck(planningOwn(raw,service.options,key)===value,'pickup original callback was replaced: '+key)
      for(const [key,value]of npcPickupTransferImplementation)npcPlanningCheck(planningField(raw,service.owner,key)===value,'pickup native transfer implementation changed: '+key)
      const methods:readonly (readonly [object,string,unknown])[]=[
        [root.ownership,'itemView',npcPickupItemView],[root.ownership,'itemSpatialPlan',npcPickupPlan],
        [root.ownership,'isNativeItem',npcPickupIsNative],
        [root.ownership,'inventoryOwnerRecord',npcPickupInventoryOwner],
        [root.ownership,'stageItemPickup',npcPickupStagePickup],
        [root.ownership,'stageItemInsertion',npcPickupStageInsertion],
        [root.references,'handleFor',npcPickupHandle],
        [this.originalSocial!,'stageNpcCheckWield',npcPickupWield],[this.itemDecay!,'cancel',npcPickupDecayCancel],
        [root.manager,'assertStagedRegistration',npcPickupRegistration],
      ]
      for(const [owner,key,value]of methods)npcPlanningCheck(planningField(raw,owner,key)===value,'pickup genuine service implementation changed: '+key)
      const record:NpcPickupEffectRecord={queue:new WeakRef(queue),equipment:new WeakRef(equipment),actor:new WeakRef(operand.actor),item:new WeakRef(operand.item),
        actorId:operand.actorId,itemId:operand.itemId,registry:new WeakRef(operand.registry),stage:'entered',nativeReturn:null,location:null,code:null,planNonce:null},
        effect:NpcPickupEffectExecution={record,queue,equipment,permit,draft,raw},
        observe=<T>(body:()=>T)=>this.#observeNpcPickup(effect,body)
      this.#npcPickupExecuting=effect;ownedExecution=effect;this.#npcPickupEffects.set(draft,record)
      const initial=observe(()=>npcPickupPlan.call(root.ownership,draft))
      npcPlanningCheck(initial.operations.length===0&&initial.unavailable.length===0,'pickup cannot absorb unrelated prior inventory operations')
      // Native681A0 before parent resolution or accounting.
      if(observe(()=>readAuthorityOriginalNpcPickupCounter(root.world,queue,row.options,draft))===0){record.stage='counter-zero';record.nativeReturn=0;record.planNonce=initial.nonce;return 0}
      const item=observe(()=>npcPickupItemView.call(root.ownership,operand.itemId,draft))
      npcPlanningCheck(item&&item.entity===operand.item&&item.parent===null,'original pickup held-parent continuation is not implemented')
      observe(()=>accountAuthorityOriginalNpcRun(root.world,queue,row.options,draft,'debit',1))
      const actorHandle=observe(()=>npcPickupHandle.call(root.references,operand.actor)),playerHandle=observe(()=>npcPickupHandle.call(root.references,root.player))
      npcPlanningCheck(actorHandle&&playerHandle&&(actorHandle.low!==playerHandle.low||actorHandle.high!==playerHandle.high),'original controlled pickup presentation is not implemented')
      npcPlanningCheck(observe(()=>readAuthorityOriginalNpcRunCombatMode(root.world,queue,row.options,draft))===0,'original pickup requires current mode0')
      const result=observe(()=>npcPickupTransfer.call(service.owner,operand.itemId,operand.actorId,draft,
        Object.freeze({scriptId:'engine:original-npc-pickup',attacheeId:operand.itemId,triggererId:operand.actorId,playerId:null})))
      if(result.ok){npcPlanningCheck(result.source==='ground'&&record.stage==='done'&&record.code===0&&record.location===result.inventoryLocation,'pickup success lacks its genuine native insertion/notification tail');record.nativeReturn=1}
      else {npcPlanningCheck(result.reason==='cannot-insert'&&record.stage==='refused'&&(record.code===1||record.code===2||record.code===15)&&result.code===record.code,'pickup refusal lacks its actual native checker decision');record.nativeReturn=0}
      const finalPlan=observe(()=>npcPickupPlan.call(root.ownership,draft));record.planNonce=finalPlan.nonce
      this.#assertNpcPickupPlan(record,finalPlan)
      return record.nativeReturn
    } finally {if(ownedExecution&&this.#npcPickupExecuting===ownedExecution)this.#npcPickupExecuting=null;disposeAuthorityRawPlanningData(raw)}
  }
  #assertNpcPickupPlan(record:NpcPickupEffectRecord,plan:AuthorityItemSpatialPlan):void {
    npcPlanningCheck(!plan.unavailable.length,'pickup reached an unsupported inventory spatial operation')
    if(record.nativeReturn===0){npcPlanningCheck(plan.operations.length===0,'native pickup refusal changed inventory');return}
    const [pickup,insert]=plan.operations,item=record.item.deref(),actor=record.actor.deref()
    npcPlanningCheck(record.nativeReturn===1&&item&&actor&&plan.operations.length===2&&pickup?.kind==='pickup'&&insert?.kind==='held-insert'&&pickup.actor===item&&insert.actor===item&&
      pickup.from&&insert.from&&pickup.from.parent===null&&pickup.to.parent===record.actorId&&insert.from.parent===record.actorId&&insert.to.parent===record.actorId,'pickup must own exactly its ground and native list-link operations')
    for(const state of [pickup.from,pickup.to,insert.from,insert.to])npcPlanningCheck(state.map===actor.map&&state.location[0]===pickup.from.location[0]&&state.location[1]===pickup.from.location[1]&&
      state.offset[0]===pickup.from.offset[0]&&state.offset[1]===pickup.from.offset[1],'pickup unexpectedly changed original item pose')
  }
  #prepareNpcPickupEffectRows(draft:ScriptTransactionDraft,work:PreparedNpcMovementWorld|undefined,value:AuthorityItemFinalCandidate|null|undefined,plan:AuthorityItemSpatialPlan):readonly import('./AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue[]|undefined {
    const record=this.#npcPickupEffects.get(draft),rows=work?.rows.filter(row=>row.pickupEffectOnly)
    if(!record&&!rows?.length)return undefined
    npcPlanningCheck(record&&rows?.length===1&&work?.rows.length===1&&!this.#npcPickupExecuting,'pickup finalized world lost its single genuine callback receipt')
    const row=rows[0]!,runtime=this.#npcMovementRuntime.find(value=>value.queue===record.queue.deref()),equipment=this.#npcEquipment
    npcPlanningCheck(runtime&&row.queue&&!row.route&&!row.motion&&equipment===record.equipment.deref(),'pickup finalized world includes unrelated movement')
    const effect=readAuthorityOriginalNpcRunPickupEffect(runtime.queue,row.queue,draft)
    npcPlanningCheck(effect.actor===record.actor.deref()&&effect.item===record.item.deref()&&effect.actorId===record.actorId&&effect.itemId===record.itemId&&effect.registry===record.registry.deref()&&
      effect.nativeReturn===record.nativeReturn&&effect.notified===(record.nativeReturn===1)&&effect.location===record.location&&record.planNonce===plan.nonce,'pickup finalized world associations differ')
    this.#assertNpcPickupPlan(record,plan)
    if(record.nativeReturn===0){npcPlanningCheck(!value,'native pickup refusal unexpectedly created an item candidate');return undefined}
    npcPlanningCheck(value&&this.itemTransactions&&this.itemTransactions.factory===this.world.entityManager,'pickup requires its actual lifecycle ItemTransactions')
    const candidate=readAuthorityItemFinalCandidate(value,this.itemTransactions)
    npcPlanningCheck(candidate.draft===draft&&candidate.entityRegistry===effect.registry&&candidate.entityRegistry===(this.world.entityManager.entities as unknown)&&candidate.registration.entities.length===0&&
      candidate.contributorCount===0&&candidate.metadataCount===0,'pickup must retain its genuine allocation-free lifecycle-only registration')
    npcPickupRegistration.call(this.world.entityManager,candidate.registration)
    readAuthorityItemFinalCandidateOwnershipFlags(value,this.itemTransactions,{draft,engine:this.scripts.engine,ownership:this.ownership})
    return Object.freeze([row.queue])
  }

  /** Native maintenance plus actual4356C0 constructor only. Every spatial
   * operation must be one exact private native equipment insertion; unrelated
   * zero-allocation contributors cannot acquire this mixed Source role. */
  #prepareNpcPickupRequestRows(draft:ScriptTransactionDraft,work:PreparedNpcMovementWorld|undefined,value:AuthorityItemFinalCandidate|null|undefined,plan:AuthorityItemSpatialPlan):PreparedNpcMovementWorld|undefined {
    if(!value||!work?.rows.some(row=>row.pickupRequestOnly))return undefined
    npcPlanningCheck(work.rows.length===1&&this.#npcAgenda&&isAuthorityOriginalNpcAgendaDraft(this.#npcAgenda,draft)&&this.#npcEquipment&&isAuthorityOriginalNpcEquipmentDraft(this.#npcEquipment,draft)&&this.itemTransactions&&this.itemTransactions.factory===this.world.entityManager,'pickup mixed frame requires its actual Agenda and Equipment producers')
    const row=work.rows[0]!,runtime=this.#npcMovementRuntime.find(value=>value.actor===row.actor),asset=this.#npcMovementAssetFor(row.actor)
    npcPlanningCheck(this.options.npcMotion?.profile==='source-critter-motion-v1'&&runtime&&asset&&row.queue&&row.pickupRequestOnly&&row.queueOwner===runtime.queue&&row.routeOwner===runtime.route&&row.motionOwner===asset.motion,'pickup mixed frame lost its actual Source factories')
    const candidate=readAuthorityItemFinalCandidate(value,this.itemTransactions)
    npcPlanningCheck(candidate.draft===draft&&candidate.entityRegistry===(this.world.entityManager.entities as unknown)&&candidate.registration.entities.length===0&&candidate.contributorCount===0&&candidate.metadataCount===0,'pickup maintenance requires its genuine allocation-free lifecycle-only registration')
    npcPickupRegistration.call(this.world.entityManager,candidate.registration)
    readAuthorityItemFinalCandidateOwnershipFlags(value,this.itemTransactions,{draft,engine:this.scripts.engine,ownership:this.ownership})
    assertAuthorityOriginalNpcEquipmentMaintenancePlan(this.#npcEquipment,row.actor,draft,plan)
    return work
  }

  /** PC identity admission precedes every map/Source/AI supplier. This uses
   * the captured physical Server services; the observed NPC grants no action. */
  capturePcPlanningServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft):AuthorityServerPcPlanningServices {
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===parent,'actual live Server PC planning pair required')
    const w=readAuthorityOriginalSourcePcPlanningOwners(world,parent),raw=createAuthorityRawPlanningData()
    let proof:ScriptNativePlanningState|undefined,engine:ScriptEngine|undefined,off:PcPlanningServices['off']=[]
    try{
      npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&npcPlanningDeref.call(w.server)===this&&npcPlanningPrototype(this)===AuthorityServer.prototype,'actual captured PC physical Server required')
      const roles=[['sourceSpellWorld',world],['maps',w.maps],['map',w.map],['player',parent],['scripts',w.scripts],['resources',w.resources],['liveReferences',w.references],['sourceGroundOrder',f.attack.ground],['groundSources',f.sources],['ownership',w.ownership],['originalSocial',w.social],['originalSpellAdmission',w.editor],['doors',f.attack.doors],['options',f.options],['contentIdentity',f.contentIdentity]] as const
      for(const [key,value]of roles)npcPlanningCheck(planningOwn(raw,this,key)===value,'PC Server planning role changed: '+key)
      for(const key of ['mapEpoch','scriptEpoch','mapId','stopped','worldFault','world','ais'] as const)planningOwn(raw,this,key)
      npcPlanningCheck(planningOwn(raw,this,'originalPortals')===f.portalActions,'actual PC Portal service changed')
      engine=planningOwn(raw,w.scripts,'engine') as ScriptEngine
      sourceAttackFactoryApply(healingAssertDraft,engine,[draft])
      const script=sourceAttackFactoryApply(pcServicesEngineCapture,engine,[draft]) as ReturnType<ScriptEngine['captureNativePlanningState']>
      proof=script.proof;off=script.values.off
      npcPlanningCheck(!this.stopped&&!this.worldFault&&planningOwn(raw,this.world,'entityManager')===w.manager&&this.ais===this.#npcPlanningAiMap&&this.#npcPlanningSourceOffset,'PC planning Server lifetime changed')
      npcPlanningCheck(planningField(raw,this,'sourceScreenOffset')===npcPlanningScreenOffset,'actual PC Source offset implementation required')
      const maps=planningMap(raw,this.maps),ais=planningMap(raw,this.ais),rows:AuthorityServerPcPlanningOwners['ais'][number][]=[]
      npcPlanningCheck(ais.length===this.#npcPlanningAiRows.length,'PC planning AI roster changed')
      for(let i=0;i<ais.length;i++){
        const [id,ai]=ais[i]!,initial=this.#npcPlanningAiRows[i]!
        npcPlanningCheck(id===initial[0]&&ai===initial[1]&&ai&&npcPlanningPrototype(ai)===AuthorityAi.prototype,'PC planning AI owner/order differs')
        const map=planningOwn(raw,ai,'map');npcPlanningCheck(maps.some(row=>row[0]===id&&row[1]===map),'PC planning AI belongs to another map')
        npcPlanningCheck(planningField(raw,ai,'originalScreenOffset')===npcPlanningAiOffset&&planningField(raw,ai,'originalCurrentAid')===npcPlanningAiAid,'PC planning AI offset implementation replaced')
      }
      for(const [id,map]of maps){
        npcPlanningCheck(typeof id==='string'&&map&&npcPlanningPrototype(map)===GameMap.prototype&&planningOwn(raw,map,'id')===id,'canonical PC planning map required')
        for(const [name,method]of npcPlanningMapMethods){npcPlanningCheck(npcPlanningDescriptor(map,name)===undefined,'PC map method shadow refused');planningOwn(raw,map,name);npcPlanningCheck(planningField(raw,map,name)===method,'PC map implementation replaced')}
        const ai=ais.find(row=>row[0]===id)?.[1] as AuthorityAi|undefined;rows.push(npcPlanningFreeze({mapId:id,owner:ai?new WeakRef(ai):null}))
      }
      assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground,this.#npcPlanningSourceOffset)
      assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground,this.#actorAnimationSourceAid)
      npcPlanningCheck(w.restrictionMode===0,'PC planning legacy network restrictions require their own owner')
      npcPlanningCheck(w.editor instanceof AuthorityEditorSpellAdmissionWorld,'actual PC Editor planning owner required')
      const value:AuthorityServerPcPlanningOwners=npcPlanningFreeze({portalActions:f.portalActions?new WeakRef(f.portalActions):null,soundPresentation:f.soundPresentation,queryExclusionMask:f.queryExclusionMask,ground:f.attack.ground,doors:f.attack.doors,sources:f.sources,terrain:f.terrain,pcMotion:new WeakRef(w.pcMotion),currentAid:new WeakRef(w.currentAid),editor:new WeakRef(w.editor),ais:npcPlanningFreeze(rows),restrictionMode:w.restrictionMode}),
        cap:AuthorityServerPcPlanningServices=npcPlanningFreeze({profile:'authority-server-pc-planning-services-v1',version:1})
      npcPlanningWeakSet.call(this.#pcPlanningServices,cap,{world:new WeakRef(world),player:new WeakRef(parent),draft:new WeakRef(draft),engine:new WeakRef(engine),proof,factory:new WeakRef(f),raw,value,sceneryRequired:false,crossings:[],off,centers:[]});npcPlanningSetAdd.call(this.#pcPlanningOpen,cap)
      try{pcPlanningServicesAssert.call(this,cap,world,parent,draft)}catch(error){npcPlanningWeakDelete.call(this.#pcPlanningServices,cap);npcPlanningSetDelete.call(this.#pcPlanningOpen,cap);throw error}
      return cap
    }catch(error){if(proof&&engine)sourceAttackFactoryApply(pcServicesEngineRelease,engine,[proof]);disposeAuthorityRawPlanningData(raw);throw error}
  }
  /** Defining installed owners only. Returning services grants no callback
   * execution: the World separately owns its selected PC40 invocation. */
  pcItemSkillServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    const factory=this.#pcItemSkillFactory,f=this.#attackPlanningFactory
    npcPlanningCheck(factory&&factory.world===world&&factory.player===parent&&f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===parent,'actual installed Server PC item-skill tuple required')
    const expected=readAuthorityOriginalSourcePcPlanningOwners(world,parent),raw=createAuthorityRawPlanningData()
    const review=()=>{
      npcPlanningCheck(this.#pcItemSkillFactory===factory&&this.#attackPlanningFactory===f&&npcPlanningDeref.call(expected.server)===this,'PC item-skill Server lifetime changed')
      for(const [key,value]of [['sourceSpellWorld',world],['player',parent],['scripts',expected.scripts],['resources',expected.resources],['liveReferences',expected.references],['ownership',expected.ownership],['originalSpellAdmission',expected.editor],['sourceGroundOrder',f.attack.ground],['sourceObjectLocks',factory.locks],['originalLockContent',factory.content],['calendar',factory.calendar],['staticReferenceQueries',factory.queries]] as const)
        npcPlanningCheck(planningOwn(raw,this,key)===value,'PC item-skill installed owner changed: '+key)
      assertAuthorityRawPlanningData(raw)
    }
    let retained=false,released=false
    const release=()=>{if(!released){released=true;disposeAuthorityRawPlanningData(raw)}}
    try{review();Reflect.apply(healingAssertDraft,expected.scripts.engine,[draft])
      // The callback lease closes before commit. Keep the consumed installed
      // owner identities alive through that transaction's apply/undo boundary.
      draft.enlist({rollbackBarrier:true,preflightApply:review,apply:review,preflightRollback:review,rollback:release,publish:release,discard:release});retained=true
      let closed=false
      return npcPlanningFreeze({ground:f.attack.ground,terrain:f.terrain,locks:factory.locks,content:factory.content,calendar:factory.calendar,queries:factory.queries,
        review:()=>{npcPlanningCheck(!closed&&!released,'PC item-skill services expired');review()},dispose:()=>{closed=true}})
    }finally{if(!retained)release()}
  }
  /** Canonical physical services for the PC's own combat command. The NPC
   * planning peer contributes no execution token, item answers or writer. */
  pcCombatModeServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===parent,'actual installed Server PC combat tuple required')
    ;(require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).assertAuthorityOriginalPcCombatCommandServices(world,parent,draft)
    const expected=readAuthorityOriginalSourcePcPlanningOwners(world,parent),raw=createAuthorityRawPlanningData()
    const review=()=>{
      npcPlanningCheck(this.#attackPlanningFactory===f&&npcPlanningDeref.call(expected.server)===this&&!this.stopped&&!this.worldFault,'PC combat Server lifetime changed')
      for(const [key,value]of [['sourceSpellWorld',world],['player',parent],['scripts',expected.scripts],['resources',expected.resources],['liveReferences',expected.references],['ownership',expected.ownership],['sourceGroundOrder',f.attack.ground]] as const)
        npcPlanningCheck(planningOwn(raw,this,key)===value,'PC combat installed owner changed: '+key)
      assertAuthorityRawPlanningData(raw)
    }
    let retained=false,released=false
    const release=()=>{if(!released){released=true;disposeAuthorityRawPlanningData(raw)}}
    try{review();Reflect.apply(healingAssertDraft,expected.scripts.engine,[draft])
      draft.enlist({rollbackBarrier:true,preflightApply:review,apply:review,preflightRollback:review,rollback:release,publish:release,discard:release});retained=true
      return npcPlanningFreeze({ground:f.attack.ground,spatial:f.attack.spatial,review})
    }finally{if(!retained)release()}
  }
  pcAttackRequestServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    return this.#pcAttackGroundServices(world,parent,draft,false)
  }
  pcCombatIntentionServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    return this.#pcAttackGroundServices(world,parent,draft,true)
  }
  #pcAttackGroundServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft,intention:boolean) {
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===parent,'actual installed Server PC attack request tuple required')
    const api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    if(intention)api.assertAuthorityOriginalPcCombatIntentionServices(world,parent,draft)
    else api.assertAuthorityOriginalPcAttackRequestServices(world,parent,draft)
    const expected=readAuthorityOriginalSourcePcPlanningOwners(world,parent),raw=createAuthorityRawPlanningData()
    const review=()=>{
      npcPlanningCheck(this.#attackPlanningFactory===f&&npcPlanningDeref.call(expected.server)===this&&!this.stopped&&!this.worldFault,'PC attack request Server lifetime changed')
      for(const [key,value]of [['sourceSpellWorld',world],['player',parent],['scripts',expected.scripts],['resources',expected.resources],['liveReferences',expected.references],['ownership',expected.ownership],['sourceGroundOrder',f.attack.ground]] as const)
        npcPlanningCheck(planningOwn(raw,this,key)===value,'PC attack request installed owner changed: '+key)
      assertAuthorityRawPlanningData(raw)
    }
    let retained=false,released=false
    const release=()=>{if(!released){released=true;disposeAuthorityRawPlanningData(raw)}}
    try{review();Reflect.apply(healingAssertDraft,expected.scripts.engine,[draft])
      draft.enlist({rollbackBarrier:true,preflightApply:review,apply:review,preflightRollback:review,rollback:release,publish:release,discard:release});retained=true
      return npcPlanningFreeze({ground:f.attack.ground,review})
    }finally{if(!retained)release()}
  }
  pcStrikeServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    return this.#pcStrikePhysicalServices(world,parent,draft,false)
  }
  pcStrikeCleanupServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft) {
    return this.#pcStrikePhysicalServices(world,parent,draft,true)
  }
  #pcStrikePhysicalServices(world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft,cleanup:boolean) {
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory&&f.attack.world===world&&f.attack.player===parent,'actual installed Server PC strike tuple required')
    const api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    if(cleanup)api.assertAuthorityOriginalPcStrikeCleanupServices(world,parent,draft)
    else api.assertAuthorityOriginalPcStrikeServices(world,parent,draft)
    const expected=readAuthorityOriginalSourcePcPlanningOwners(world,parent),raw=createAuthorityRawPlanningData(),queries=this.staticReferenceQueries
    const review=()=>{
      npcPlanningCheck(this.#attackPlanningFactory===f&&npcPlanningDeref.call(expected.server)===this&&!this.stopped&&!this.worldFault,'PC strike Server lifetime changed')
      for(const [key,value]of [['sourceSpellWorld',world],['player',parent],['scripts',expected.scripts],['resources',expected.resources],['liveReferences',expected.references],['ownership',expected.ownership],['sourceGroundOrder',f.attack.ground],['staticReferenceQueries',queries]] as const)
        npcPlanningCheck(planningOwn(raw,this,key)===value,'PC strike installed owner changed: '+key)
      assertAuthorityRawPlanningData(raw)
    }
    let retained=false,released=false
    const release=()=>{if(!released){released=true;disposeAuthorityRawPlanningData(raw)}}
    try{review();Reflect.apply(healingAssertDraft,expected.scripts.engine,[draft])
      draft.enlist({rollbackBarrier:true,preflightApply:review,apply:review,preflightRollback:review,rollback:release,publish:release,discard:release});retained=true
      return npcPlanningFreeze({ground:f.attack.ground,spatial:f.attack.spatial,terrain:f.terrain,queries,review})
    }finally{if(!retained)release()}
  }
  assertPcPlanningServices(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft):void {
    const row=cap&&typeof cap==='object'&&!types.isProxy(cap)?npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices|undefined:undefined
    npcPlanningCheck(row&&npcPlanningDeref.call(row.world)===world&&npcPlanningDeref.call(row.player)===parent&&npcPlanningDeref.call(row.draft)===draft&&npcPlanningDeref.call(row.factory)===this.#attackPlanningFactory&&this.#attackPlanningFactory?.attack===this.#sourceAttackFactory,'foreign, disposed or retired PC Server planning capsule')
    assertAuthorityRawPlanningData(row.raw)
    const engine=npcPlanningDeref.call(row.engine) as ScriptEngine|undefined
    npcPlanningCheck(engine,'PC planning Engine lifetime expired')
    // The defining Engine proof authenticates its exact prepared execution
    // during commit too; a revoked public draft or a phase DTO is insufficient.
    sourceAttackFactoryApply(row.crossings.length||row.centers.length ? pcServicesEngineTransactionAssert : pcServicesEngineAssert,engine,[row.proof,draft])
    const w=readAuthorityOriginalSourcePcPlanningOwners(world,parent)
    npcPlanningCheck(this.#attackPlanningFactory.queryExclusionMask===3&&row.value.queryExclusionMask===this.#attackPlanningFactory.queryExclusionMask,'PC normal-game query policy changed')
    npcPlanningCheck(npcPlanningDeref.call(w.server)===this&&this.sourceSpellWorld===world&&this.player===parent&&npcPlanningDeref.call(row.value.pcMotion)===w.pcMotion&&npcPlanningDeref.call(row.value.currentAid)===w.currentAid&&npcPlanningDeref.call(row.value.editor)===w.editor&&row.value.restrictionMode===w.restrictionMode,'PC planning World roles changed')
    npcPlanningCheck(this.#npcPlanningSourceOffset,'PC Source offset provider retired')
    assertAuthoritySourceGroundPlanningOffsetProvider(row.value.ground,this.#npcPlanningSourceOffset)
    assertAuthoritySourceGroundPlanningCurrentAidProvider(row.value.ground,this.#actorAnimationSourceAid)
    if(row.sceneryRequired)this.#assertAttackPlanningSceneryPolicy(this.#attackPlanningFactory!,w.peerNative)
    for(const crossing of row.crossings)this.#assertPcCrossing(this.#attackPlanningFactory,crossing)
    if(row.centers.length)npcPlanningCheck(row.value.terrain===this.#attackPlanningFactory.terrain&&this.itemBirthTerrains===this.#attackPlanningFactory.terrains,'PC center terrain supplier changed')
    assertAuthorityRawPlanningData(row.raw)
  }
  assertPcPlanningSceneryGoalPolicy(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft):void {
    pcPlanningServicesAssert.call(this,cap,world,parent,draft)
    const row=npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices
    row.sceneryRequired=true;pcPlanningServicesAssert.call(this,cap,world,parent,draft)
  }
  readPcPlanningServices(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft):AuthorityServerPcPlanningOwners {
    pcPlanningServicesAssert.call(this,cap,world,parent,draft);return (npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices).value
  }
  disposePcPlanningServices(cap:AuthorityServerPcPlanningServices):void {
    const row=cap&&typeof cap==='object'?npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices|undefined:undefined
    if(!row)return;for(const crossing of row.crossings)crossing.tile.dispose();const engine=npcPlanningDeref.call(row.engine) as ScriptEngine|undefined;if(engine)sourceAttackFactoryApply(pcServicesEngineRelease,engine,[row.proof]);disposeAuthorityRawPlanningData(row.raw);npcPlanningWeakDelete.call(this.#pcPlanningServices,cap);npcPlanningSetDelete.call(this.#pcPlanningOpen,cap)
  }
  capturePcCrossing(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,motion:AuthorityOriginalPcMotion,token:import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,draft:ScriptTransactionDraft,phase:'check'|'refresh'):void {
    const routes=require('./AuthorityOriginalPcMotion') as typeof import('./AuthorityOriginalPcMotion'),claim=routes.readAuthorityOriginalPcActionCrossingClaim(motion,world,token,draft,phase),b=claim.bindings
    pcPlanningServicesAssert.call(this,cap,world,b.player,draft)
    const row=npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices,f=this.#attackPlanningFactory!
    npcPlanningCheck(npcPlanningDeref.call(row.value.pcMotion)===motion&&b.map===this.map&&b.scripts===this.scripts&&b.manager===this.world.entityManager as unknown,'actual PC crossing Server tuple required')
    if(phase==='refresh'){
      const prior=row.crossings[row.crossings.length-1];npcPlanningCheck(prior&&prior.claim===claim,'actual captured PC crossing required');prior.tile.invoke(motion,world,token);pcPlanningServicesAssert.call(this,cap,world,b.player,draft);return
    }
    npcPlanningCheck(phase==='check'&&f.jumpPoints&&f.tileScripts&&this.tileScripts===f.tileScripts&&this.itemBirthTerrains===f.terrains,'PC crossing requires its real jump/tile/terrain content')
    const override=planningOwn(row.raw,b.player,'terrainWading');npcPlanningCheck(override===undefined||typeof override==='boolean','canonical PC Wading override required');npcPlanningCheck(override===undefined||override===((claim.actorFlags&0x20000)!==0),'PC Wading projection requires its canonical writer')
    const location=npcPlanningFreeze([claim.location.high,claim.location.low]) as Position,
      terrain=(claim.actorFlags&0x4000000)!==0?null:f.terrains.terrainAt(b.map.id!,location),
      tile=sourceAttackFactoryApply(pcTileUseCapture,f.tileScripts,[motion,world,token,draft]) as import('./AuthorityTileScripts').AuthorityPcNativeTileUse,
      crossing=npcPlanningFreeze({actor:b.player,mapId:b.map.id!,location,flags:claim.actorFlags,terrainIdentity:terrain?.identity??null,claim,tile})
    try{this.#assertPcCrossing(f,crossing);npcPlanningCheck(row.crossings.length<64,'bounded PC crossing tape required');row.crossings.push(crossing);pcPlanningServicesAssert.call(this,cap,world,b.player,draft)}catch(error){if(!row.crossings.includes(crossing))tile.dispose();throw error}
  }
  #assertPcCrossing(f:AttackPlanningFactory,crossing:PcPlanningServices['crossings'][number]):void {
    npcPlanningCheck(this.#attackPlanningFactory===f&&this.tileScripts===f.tileScripts&&f.tileScripts&&this.itemBirthTerrains===f.terrains&&f.jumpPoints,'actual PC position suppliers retired')
    if((crossing.flags&0x4000000)===0){const terrain=f.terrains.terrainAt(crossing.mapId,crossing.location);npcPlanningCheck(terrain.identity===crossing.terrainIdentity&&terrain.wading===((crossing.flags&0x20000)!==0),'PC crossing Wading change requires its canonical transition writer')}
    const jump=f.jumpPoints.lookup(crossing.mapId,crossing.location);npcPlanningCheck(jump.covered,'PC crossing lacks original jump-map coverage');npcPlanningCheck(jump.point===null,'PC jump tile requires its native pending-request owner')
    crossing.tile.assert()
  }
  /** Reads only at the genuine center callback; the host read set is reviewed
   * at whole-world boundaries, never halfway through Ground/pose rewind. */
  performPcCenter(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,motion:AuthorityOriginalPcMotion,token:import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,draft:ScriptTransactionDraft,operation:import('./AuthorityOriginalPcMotion').AuthorityOriginalPcCenterOperation):readonly Readonly<{low:number;high:number}>[]|0|8|undefined {
    const routes=require('./AuthorityOriginalPcMotion') as typeof import('./AuthorityOriginalPcMotion'),claim=routes.readAuthorityOriginalPcActionCenterClaim(motion,world,token,draft,operation),b=claim.bindings
    pcPlanningServicesAssert.call(this,cap,world,b.player,draft)
    const row=npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices,f=this.#attackPlanningFactory!
    npcPlanningCheck(npcPlanningDeref.call(row.value.pcMotion)===motion&&b.map===this.map&&b.manager===(this.world.entityManager as unknown)&&b.scripts===this.scripts,'actual PC center Server tuple required')
    const location=npcPlanningFreeze([claim.location.high,claim.location.low]) as Position,mapId=b.map.id!
    let center=row.centers.find(value=>value.mapId===mapId&&value.location[0]===location[0]&&value.location[1]===location[1])
    if(!center){
      npcPlanningCheck(operation==='query'&&row.centers.length===0&&this.itemBirthTerrains===f.terrains,'actual first PC center query required')
      const rows=sourceAttackFactoryApply(pcCenterGroundRows,row.value.ground,[{mapId,location},0x20000,0]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
      for(const item of rows){const entity=(sourceAttackFactoryApply(pcCenterResolve,b.references,[item.handle]) as ReturnType<AuthorityRuntimeReferences['resolve']>)?.entity
        if(entity){const candidate=row.off.find(pair=>pair[0]===entity.sourcePath)?.[1];npcPlanningCheck(candidate===undefined||candidate===((item.facts.baseFlags&2)!==0),'PC Trap candidate Off requires installed Ground state')}
      }
      center={mapId,location,rows,handles:npcPlanningFreeze(rows.filter(item=>(item.facts.baseFlags&3)===0).map(item=>item.handle)),slippery:null}
      row.centers.push(center)
    }
    pcCenterQueriesAssert.call(this,cap,world,b.player,draft);claim.review()
    if(operation==='query')return center.handles
    if(operation==='slippery'){
      // Preserve the kernel's short circuits: air and Critter2 bit1000 must
      // not read tile metadata or consume RNG merely because Trap was queried.
      if(center.slippery===null)center.slippery=readOriginalRouteTerrainSlippery(row.value.terrain,mapId,location)
      pcCenterQueriesAssert.call(this,cap,world,b.player,draft);return center.slippery
    }
    npcPlanningCheck(operation==='use'&&claim.trap&&center.handles[0]===claim.trap,'actual first PC center Trap required')
    throw Object.assign(new Error('Original PC center Trap Use1 requires its native441980 restriction/header owner'),{code:'UNSUPPORTED_SOURCE_PC_ITEM_USE',operation:'Trap Use1 wrapper',callback:0x4305d0,goal:61,row:2})
  }
  assertPcCenterQueries(cap:AuthorityServerPcPlanningServices,world:AuthorityOriginalSpellWorld,parent:AuthorityEntity,draft:ScriptTransactionDraft):void {
    pcPlanningServicesAssert.call(this,cap,world,parent,draft)
    const row=npcPlanningWeakGet.call(this.#pcPlanningServices,cap) as PcPlanningServices
    for(const center of row.centers){
      const rows=sourceAttackFactoryApply(pcCenterGroundRows,row.value.ground,[{mapId:center.mapId,location:center.location},0x20000,0]) as ReturnType<AuthoritySourceGroundOrder['queryLoadedRows']>
      npcPlanningCheck(rows.length===center.rows.length,'PC center Trap membership changed')
      for(let i=0;i<rows.length;i++){const before=center.rows[i]!,after=rows[i]!;npcPlanningCheck(before.key===after.key&&before.incarnation===after.incarnation&&before.handle.low===after.handle.low&&before.handle.high===after.handle.high&&before.facts.baseFlags===after.facts.baseFlags,'PC center Trap ordered facts changed')}
      if(center.slippery!==null)npcPlanningCheck(readOriginalRouteTerrainSlippery(row.value.terrain,center.mapId,center.location)===center.slippery,'PC center slippery terrain changed')
    }
  }
  pcPlanningServiceCount():number {return sourceAttackFactoryApply(Object.getOwnPropertyDescriptor(Set.prototype,'size')!.get!,this.#pcPlanningOpen,[]) as number}

  /** Real Native role, separate from Run/Speech. Brand/factory/native cursor
   * admission precedes every Source or map/AI supplier. */
  captureAttackPlanningServices(native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft):AuthorityServerAttackPlanningServices {
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f.attack===this.#sourceAttackFactory,'actual initial Attack planning factory required')
    const n=attackPlanningNativeRoutes(),o=n.readAuthorityOriginalAttackNativeBindings(native)
    npcPlanningCheck(o.world===f.attack.world&&n.readAuthorityOriginalAttackNativeActivePlanning(native,draft)===capture,'actual paired active Native capture required')
    const state=n.readAuthorityOriginalAttackNativePlanningActorState(native,capture,draft),raw=createAuthorityRawPlanningData()
    try{
      npcPlanningCheck(npcPlanningPrototype(this)===AuthorityServer.prototype,'canonical actual Server prototype required')
      sourceAttackFactoryApply(sourceAttackFactoryRead,this,[o.world,o.actor])
      const world=readAuthorityOriginalAttackPlanningOwners(o.world,native)
      npcPlanningCheck(o.ownership===f.ownership&&world.ownership===f.ownership&&world.catalog===o.catalog&&world.inputs===o.inputs&&world.actor===o.actor&&world.pcMotion&&world.pcInputs&&world.editor instanceof AuthorityEditorSpellAdmissionWorld&&world.social===f.social,'actual World native planning roles required')
      const roles=[['maps',f.attack.maps],['map',o.map],['player',o.player],['scripts',o.scripts],['resources',o.resources],['liveReferences',o.references],['sourceGroundOrder',f.attack.ground],['groundSources',f.sources],['ownership',f.ownership],['originalSocial',f.social],['originalSpellAdmission',world.editor],['doors',f.attack.doors],['itemBirthTerrains',f.terrains],['tileScripts',f.tileScripts],['options',f.options],['contentIdentity',f.contentIdentity]] as const
      for(const [key,value]of roles)npcPlanningCheck(planningOwn(raw,this,key)===value,'Native Server planning role changed: '+key)
      npcPlanningCheck(planningOwn(raw,this,'originalPortals')===f.portalActions,'actual Native Portal action service changed')
      for(const key of ['mapEpoch','scriptEpoch','mapId','stopped','worldFault','world','sourceSpellWorld','ais','originalSpellCasting','originalSpellRuns','eyeCandyPool','objectLights','scriptEyeCandy','ownedItemSpellBackend'] as const)planningOwn(raw,this,key)
      npcPlanningCheck(planningOwn(raw,this.world,'entityManager')===o.manager&&this.sourceSpellWorld===o.world&&!this.stopped&&!this.worldFault&&this.ais===this.#npcPlanningAiMap,'Native planning Server lifetime changed')
      npcPlanningCheck(planningField(raw,this,'sourceScreenOffset')===npcPlanningScreenOffset&&this.#npcPlanningSourceOffset,'actual Native Source offset implementation required')
      const maps=planningMap(raw,this.maps),ais=planningMap(raw,this.ais),rows:Readonly<{mapId:string;owner:WeakRef<AuthorityAi>|null}>[]=[]
      npcPlanningCheck(ais.length===this.#npcPlanningAiRows.length,'Native AI roster changed')
      for(let i=0;i<ais.length;i++){
        const [id,ai]=ais[i]!,initial=this.#npcPlanningAiRows[i]!
        npcPlanningCheck(id===initial[0]&&ai===initial[1]&&ai&&npcPlanningPrototype(ai)===AuthorityAi.prototype,'Native AI owner/order differs')
        const map=planningOwn(raw,ai,'map');npcPlanningCheck(maps.some(row=>row[0]===id&&row[1]===map),'Native AI belongs to another registered map')
        npcPlanningCheck(planningField(raw,ai,'originalScreenOffset')===npcPlanningAiOffset&&planningField(raw,ai,'originalCurrentAid')===npcPlanningAiAid,'Native AI offset implementation replaced')
      }
      for(const [id,map]of maps){
        npcPlanningCheck(typeof id==='string'&&map&&npcPlanningPrototype(map)===GameMap.prototype&&planningOwn(raw,map,'id')===id,'canonical Native planning map required')
        for(const [name,method]of npcPlanningMapMethods){npcPlanningCheck(npcPlanningDescriptor(map,name)===undefined,'Native map method shadow refused');planningOwn(raw,map,name);npcPlanningCheck(planningField(raw,map,name)===method,'Native map implementation replaced')}
        const ai=ais.find(row=>row[0]===id)?.[1] as AuthorityAi|undefined;rows.push(npcPlanningFreeze({mapId:id,owner:ai?new WeakRef(ai):null}))
      }
      const scenery=attackScenerySuppliers(this,raw)
      npcPlanningCheck(scenery.length===f.scenerySuppliers.length&&scenery.every((value,index)=>value===f.scenerySuppliers[index]),'Native Scenery startup suppliers changed')
      if(this.inventoryRecipeContent){const templates=planningArray(raw,planningOwn(raw,this.inventoryRecipeContent,'templates'));for(const template of templates)planningOwn(raw,template,'type')}
      planningArray(raw,planningOwn(raw,this,'actorAnimationAssets'))
      assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground,this.#npcPlanningSourceOffset)
      assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground,this.#actorAnimationSourceAid)
      npcPlanningCheck(planningOwn(raw,this,'ammunition')===f.ammunition,'actual captured ammunition owner required')
      npcPlanningCheck(planningOwn(raw,this,'projectileBirths')===f.projectiles,'actual captured projectile owner required')
      const token:AuthorityServerAttackPlanningServices=npcPlanningFreeze({profile:'authority-server-native-attack-planning-v1',version:1}),
        value:AuthorityServerAttackPlanningOwners=npcPlanningFreeze({portalActions:f.portalActions?new WeakRef(f.portalActions):null,ammunition:new WeakRef(f.ammunition),...(f.projectiles?{projectiles:new WeakRef(f.projectiles)}:{}),soundPresentation:f.soundPresentation,queryExclusionMask:f.queryExclusionMask,pcMotion:new WeakRef(world.pcMotion),pcInputs:new WeakRef(world.pcInputs),currentAid:new WeakRef(world.currentAid),editor:new WeakRef(world.editor),social:new WeakRef(f.social),sources:f.sources,terrain:f.terrain,ais:npcPlanningFreeze(rows)}),
        row:AttackPlanningServices={factory:new WeakRef(f),native:new WeakRef(native),capture:new WeakRef(capture),draft:new WeakRef(draft),state:new WeakRef(state),raw,value,sceneryRequired:false,crossings:[]}
      npcPlanningWeakSet.call(this.#attackPlanningServices,token,row);npcPlanningSetAdd.call(this.#attackPlanningOpen,token)
      try{attackPlanningAssert.call(this,token,native,capture,draft,'pre-motion')}catch(error){npcPlanningWeakDelete.call(this.#attackPlanningServices,token);npcPlanningSetDelete.call(this.#attackPlanningOpen,token);throw error}
      return token
    }catch(error){disposeAuthorityRawPlanningData(raw);throw error}
  }
  /** Passive complete identity fence; no live draft method or Source provider. */
  assertAttackPlanningServices(token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'pre-motion'|'outer-undo'):void {
    const row=token&&typeof token==='object'?npcPlanningWeakGet.call(this.#attackPlanningServices,token) as AttackPlanningServices|undefined:undefined
    npcPlanningCheck(row,'foreign or disposed Native Server planning capsule')
    const f=this.#attackPlanningFactory
    npcPlanningCheck(f&&f===npcPlanningDeref.call(row.factory)&&f.attack===this.#sourceAttackFactory&&native===npcPlanningDeref.call(row.native)&&capture===npcPlanningDeref.call(row.capture)&&draft===npcPlanningDeref.call(row.draft),'Native capsule owner/factory/Work changed')
    assertAuthorityRawPlanningData(row.raw)
    npcPlanningCheck(this.originalPortals===f.portalActions&&(row.value.portalActions?npcPlanningDeref.call(row.value.portalActions):null)===f.portalActions,'Native Portal action service replaced')
    npcPlanningCheck(this.ammunition===f.ammunition&&npcPlanningDeref.call(row.value.ammunition)===f.ammunition,'Native ammunition owner replaced')
    readAuthorityAmmoOwnerIdentity(f.ammunition,f.ownership)
    npcPlanningCheck(phase==='pre-motion'||phase==='outer-undo','Native planning comparison phase required')
    const n=attackPlanningNativeRoutes(),o=n.readAuthorityOriginalAttackNativeBindings(native),state=npcPlanningDeref.call(row.state) as AuthorityOriginalAttackNativeActorState|undefined
    npcPlanningCheck(state&&o.world===f.attack.world,'Native planning candidate expired');n.assertAuthorityOriginalAttackNativePlanningActorState(native,capture,state,draft,phase)
    sourceAttackFactoryApply(sourceAttackFactoryMetadata,this,[o.world,o.actor])
    const world=readAuthorityOriginalAttackPlanningOwners(o.world,native)
    npcPlanningCheck(o.ownership===f.ownership&&world.ownership===f.ownership&&world.catalog===o.catalog&&world.actor===o.actor&&world.inputs===o.inputs&&world.pcMotion===npcPlanningDeref.call(row.value.pcMotion)&&world.pcInputs===npcPlanningDeref.call(row.value.pcInputs)&&world.currentAid===npcPlanningDeref.call(row.value.currentAid)&&world.editor===npcPlanningDeref.call(row.value.editor)&&world.social===npcPlanningDeref.call(row.value.social),'actual World Native planning role changed')
    npcPlanningCheck(this.#npcPlanningSourceOffset,'Native Source offset provider retired');assertAuthoritySourceGroundPlanningOffsetProvider(f.attack.ground,this.#npcPlanningSourceOffset)
    assertAuthoritySourceGroundPlanningCurrentAidProvider(f.attack.ground,this.#actorAnimationSourceAid)
    npcPlanningCheck(f.soundPresentation==='server-muted-v1'&&row.value.soundPresentation===f.soundPresentation,'Native server sound policy changed')
    npcPlanningCheck(f.queryExclusionMask===3&&row.value.queryExclusionMask===f.queryExclusionMask,'Native normal-game query policy changed')
    if(row.sceneryRequired)this.#assertAttackPlanningSceneryPolicy(f,native)
    for(const crossing of row.crossings)this.#assertAttackCrossingRefresh(f,crossing)
    assertAuthorityRawPlanningData(row.raw)
  }
  /**43E770/444270: capture the tile hook before the write, then invoke
   * its copied SCR header after the genuine LOCATION/OFFSET stage. The
   * defining World owns the additional reached mode2 light branch. */
  captureAttackCrossingRefresh(token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'check'|'refresh',callback:import('./AuthorityOriginalAttackPayload').AuthorityOriginalAttackCallback):void {
    attackPlanningAssert.call(this,token,native,capture,draft,'pre-motion')
    const row=npcPlanningWeakGet.call(this.#attackPlanningServices,token) as AttackPlanningServices,f=this.#attackPlanningFactory!
    const n=attackPlanningNativeRoutes(),o=n.readAuthorityOriginalAttackNativeBindings(native),claim=n.readAuthorityOriginalAttackNativeCrossingPlanningClaim(native,capture,draft,phase)
    npcPlanningCheck(claim.capture===capture&&npcPlanningDeref.call(claim.services.server)===this&&claim.services.token===token,'crossing must retain this actual Server service capsule')
    if(phase==='refresh'){
      const crossing=row.crossings[row.crossings.length-1]
      npcPlanningCheck(crossing&&crossing.claim===claim&&crossing.actor===o.actor,'actual captured Native tile crossing required')
      crossing.tile.invoke(native,o.world,callback)
      attackPlanningAssert.call(this,token,native,capture,draft,'pre-motion');return
    }
    npcPlanningCheck(phase==='check','actual Native crossing phase required')
    const to=claim.location
    // Capture the real mutable instance override through the same raw planning
    // read set. A changed Wading branch cannot masquerade as immutable Source.
    const override=planningOwn(row.raw,o.actor,'terrainWading')
    npcPlanningCheck(override===undefined||typeof override==='boolean','canonical native Wading override required')
    const wading=(claim.actorFlags&0x20000)!==0
    npcPlanningCheck(override===undefined||override===wading,'Native Wading projection requires its canonical terrain producer')
    npcPlanningCheck(this.tileScripts===f.tileScripts&&f.tileScripts&&this.itemBirthTerrains===f.terrains,'actual Native tile/terrain suppliers required')
    const location=npcPlanningFreeze([to.high,to.low]) as Position,
      terrain=(claim.actorFlags&0x4000000)!==0?null:f.terrains.terrainAt(o.map.id!,location),
      tile=sourceAttackFactoryApply(attackTileUseCapture,f.tileScripts,[o.actor,o.map.id!,location,draft]) as import('./AuthorityTileScripts').AuthorityNativeTileUse,
      crossing=npcPlanningFreeze({actor:o.actor,mapId:o.map.id!,location,flags:claim.actorFlags,terrainIdentity:terrain?.identity??null,claim,tile})
    this.#assertAttackCrossingRefresh(f,crossing)
    npcPlanningCheck(row.crossings.length<64,'bounded Native crossing refresh tape required');row.crossings.push(crossing)
    attackPlanningAssert.call(this,token,native,capture,draft,'pre-motion')
  }
  #assertAttackCrossingRefresh(f:AttackPlanningFactory,crossing:AttackPlanningServices['crossings'][number]):void {
    npcPlanningCheck(this.#attackPlanningFactory===f&&this.tileScripts===f.tileScripts&&f.tileScripts&&this.itemBirthTerrains===f.terrains,'actual Native position refresh suppliers retired')
    if((crossing.flags&0x4000000)===0){const terrain=f.terrains.terrainAt(crossing.mapId,crossing.location)
      npcPlanningCheck(terrain.identity===crossing.terrainIdentity&&terrain.wading===((crossing.flags&0x20000)!==0),'Native crossing requires its canonical Wading transition producer')}
    crossing.tile.assert()
  }
  /** Reached Scenery goal reads enroll this genuine retained Native capsule.
   * Every later pre-Motion/outer-undo close rechecks the finite writer policy. */
  assertAttackPlanningSceneryGoalPolicy(token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'pre-motion'|'outer-undo'):void {
    attackPlanningAssert.call(this,token,native,capture,draft,phase)
    const row=npcPlanningWeakGet.call(this.#attackPlanningServices,token) as AttackPlanningServices
    row.sceneryRequired=true;attackPlanningAssert.call(this,token,native,capture,draft,phase)
  }
  #assertAttackPlanningSceneryPolicy(f:AttackPlanningFactory,native:AuthorityOriginalAttackNative):void {
    npcPlanningCheck(this.#attackPlanningFactory===f&&f.attack===this.#sourceAttackFactory&&this.options.pcMotion?.profile==='selected-source-pc16086-private-walk-v1'&&
      !this.options.npcMotion&&!this.options.npcRun&&!this.options.npcAgenda&&!this.#npcAgenda&&this.#npcMovementAssets.length===0&&this.#npcMovementFactories.length===0&&this.actorAnimationAssets.length<=1&&
      this.actorAnimationAssets.every(row=>row.kind==='native-impact'&&this.#sourceAttackTargetInitialMetadata.has(row.actor))&&
      this.scriptEyeCandy===null&&this.ownedItemSpellBackend===null&&this.originalSpellCasting===f.attack.casting&&this.originalSpellRuns&&this.eyeCandyPool===f.attack.pool,
      'Native Scenery requires the captured finite fresh Source writer branch')
    // Social's retained planning proof already authenticates catalog/map/PC.
    // Stock refresh creates through the finite item/Container factories below;
    // validating every unrelated social entity is not a Scenery writer proof.
    const world=readAuthorityOriginalAttackPlanningOwners(f.attack.world,native)
    npcPlanningCheck(world.catalog===f.catalog&&world.social===f.social,'Native Source social catalog changed')
    if(this.itemBirths){npcPlanningCheck(this.inventoryRecipeContent&&this.itemTransactions,'Native Source item catalog retired')
      sourceAttackFactoryApply(attackSceneryItemBindings,this.itemBirths,[this.ownership,this.itemTransactions,this.inventoryRecipeContent])
      npcPlanningCheck(this.inventoryRecipeContent.templates.every(row=>['Weapon','Ammo','Armor','Gold','Food','Scroll','Key','KeyRing','Written','Generic'].includes(row.type)),'Native Source item factory admits another family')}
    if(this.containerBirths){npcPlanningCheck(this.containerBirthContent&&this.itemTransactions,'Native Source Container catalog retired')
      sourceAttackFactoryApply(attackSceneryContainerBindings,this.containerBirths,[this.ownership,this.itemTransactions,this.containerBirthContent])}
    npcPlanningCheck(!this.npcBirths||npcPlanningPrototype(this.npcBirths)===AuthorityNpcBirths.prototype,'Native Source NPC factory replaced')
    npcPlanningCheck(!this.gold||npcPlanningPrototype(this.gold)===AuthorityGold.prototype,'Native Source Gold factory replaced')
    assertAuthorityOriginalSourceAttackSceneryGoalPolicy(f.attack.world,native)
  }
  readAttackPlanningServices(token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft):AuthorityServerAttackPlanningOwners {
    attackPlanningAssert.call(this,token,native,capture,draft,'pre-motion');return (npcPlanningWeakGet.call(this.#attackPlanningServices,token) as AttackPlanningServices).value
  }
  disposeAttackPlanningServices(token:AuthorityServerAttackPlanningServices):void {
    const row=token&&typeof token==='object'?npcPlanningWeakGet.call(this.#attackPlanningServices,token) as AttackPlanningServices|undefined:undefined
    if(!row)return;for(const crossing of row.crossings)crossing.tile.dispose();disposeAuthorityRawPlanningData(row.raw);npcPlanningWeakDelete.call(this.#attackPlanningServices,token);npcPlanningSetDelete.call(this.#attackPlanningOpen,token)
  }
  attackPlanningServiceCount():number {return sourceAttackFactoryApply(Object.getOwnPropertyDescriptor(Set.prototype,'size')!.get!,this.#attackPlanningOpen,[]) as number}

  /** Genuine Source Server role capsule. Full Source/gameplay reviews remain
   * outside this raw service-identity closure and outside the numeric solver. */
  captureNpcPlanningServices(route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):AuthorityServerNpcPlanningServices {
    const cohort=this.options.npcMotion?.profile==='source-critter-motion-v1',movement=cohort?this.#npcMovementFactoryFor(route):undefined,tuple=npcPlanningExpected(expected),factory=cohort?movement?.factory:this.#npcPlanningFactory,options=factory?.options,world=options?.world,policy=this.#npcRouteSourcePolicy,
      raw=createAuthorityRawPlanningData()
    try {
      npcPlanningCheck(npcPlanningPrototype(this)===AuthorityServer.prototype,'canonical actual Server prototype required')
      const ownFields=['npcRunOptions','npcRunRoute','sourceSpellWorld','world','map','maps','ais','player','scripts','resources','liveReferences','sourceGroundOrder','groundSources','ownership','originalSocial','originalPortals','doors','npcMotionActor','npcMotionInputs','npcRunPlanner','options','contentIdentity','mapEpoch','scriptEpoch','mapId','stopped','worldFault'] as const
      for(let index=0;index<ownFields.length;index++)planningOwn(raw,this,ownFields[index]!)
      npcPlanningCheck(policy&&options&&world&&factory&&factory.route===route&&(cohort?movement?.options===options:factory.options===this.npcRunOptions&&this.npcRunRoute===route)&&world===this.sourceSpellWorld&&factory.ais===this.ais&&options.route===route&&this.#npcPlanningSourceOffset&&!this.stopped&&!this.worldFault,'actual privately bound Source Route required')
      for(let index=0;index<npcPlanningKeys.length;index++){const key=npcPlanningKeys[index]!;npcPlanningCheck(options[key]===tuple[key],'Route belongs to another Server supplier: '+key)}
      const roles=[['maps','maps'],['map','map'],['player','player'],['actor','npcMotionActor'],['scripts','scripts'],['resources','resources'],['references','liveReferences'],['ground','sourceGroundOrder'],['sources','groundSources'],['inputs','npcMotionInputs'],['planner','npcRunPlanner'],['portals','originalPortals'],['doors','doors'],['ownership','ownership'],['social','originalSocial']] as const
      for(let index=0;index<roles.length;index++){const role=roles[index]!,key=role[0],field=role[1],actual=cohort&&key==='actor'?movement?.actor:cohort&&key==='inputs'?movement?.inputs:cohort&&key==='planner'?movement?.planner:planningOwn(raw,this,field);npcPlanningCheck(actual===options[key],'Server service role changed: '+key)}
      npcPlanningCheck(options.catalog===policy.catalog&&this.contentIdentity===policy.contentIdentity,'captured Source catalog/content policy changed')
      const owned=readAuthorityOriginalNpcPlanningOwners(world,expected)
      npcPlanningCheck(owned.pcMotion&&owned.npcMotion&&owned.npcMotion===options.motion,'actual Source PC/NPC Motion owners required')
      npcPlanningCheck(planningOwn(raw,this.world,'entityManager')===options.manager,'actual Server Manager changed')
      npcPlanningCheck(this.options.npcRun?.profile==='selected-source-lukan-native-run-clock2-v1'||this.options.npcRun?.profile==='selected-source-lukan-scripted-run-v1'||cohort&&this.options.npcRun?.profile==='source-critter-scripted-movement-v1','reviewed Source Run profile required')
      const profiles=[['pcMotion','selected-source-pc16086-private-walk-v1'],['npcMotion',cohort?'source-critter-motion-v1':'selected-source-npc17106-private-walk-run-v1'],['npcRun',this.options.npcRun!.profile]] as const
      for(let index=0;index<profiles.length;index++){const profile=profiles[index]!,option=planningOwn(raw,this.options,profile[0]);npcPlanningCheck(option&&typeof option==='object'&&planningOwn(raw,option,'profile')===profile[1],'exact Source motion option required')}
      npcPlanningCheck(planningField(raw,this,'sourceScreenOffset')===npcPlanningScreenOffset,'Source offset implementation was replaced')
      const getters=[['pcMotionOwner',npcPlanningPcOwnerGetter],['npcMotionOwner',npcPlanningNpcOwnerGetter]] as const
      for(let index=0;index<getters.length;index++){const getter=getters[index]!;npcPlanningCheck(npcPlanningDescriptor(this,getter[0])===undefined,'Source Motion getter shadow refused');if(!cohort||getter[0]!=='npcMotionOwner')planningOwn(raw,this,getter[0]);planningAccessor(raw,AuthorityServer.prototype,getter[0],getter[1])}
      npcPlanningCheck(planningField(raw,this.ais,'get')===npcPlanningMapGet,'AI native Map lookup was replaced')
      const maps=planningMap(raw,this.maps),ais=planningMap(raw,this.ais),rows:Readonly<{mapId:string;owner:WeakRef<AuthorityAi>|null}>[]=[]
      npcPlanningCheck(ais.length===factory.aiRows.length,'actual AI factory population changed')
      for(let index=0;index<ais.length;index++){const pair=ais[index]!,id=pair[0],ai=pair[1],initial=factory.aiRows[index]!;npcPlanningCheck(id===initial[0]&&ai===initial[1],'AI factory owner/order changed');npcPlanningCheck(typeof id==='string'&&ai&&typeof ai==='object'&&npcPlanningPrototype(ai)===AuthorityAi.prototype,'actual per-map AI owner required');const aiMap=planningOwn(raw,ai,'map');let found=false;for(let mapIndex=0;mapIndex<maps.length;mapIndex++){const row=maps[mapIndex]!;if(row[0]===id&&row[1]===aiMap)found=true}npcPlanningCheck(found,'AI belongs to another registered map');npcPlanningCheck(planningField(raw,ai,'originalScreenOffset')===npcPlanningAiOffset&&planningField(raw,ai,'originalCurrentAid')===npcPlanningAiAid,'AI Source offset implementation was replaced')}
      for(let index=0;index<maps.length;index++){const pair=maps[index]!,id=pair[0],map=pair[1];npcPlanningCheck(typeof id==='string'&&map&&typeof map==='object'&&planningOwn(raw,map,'id')===id,'canonical Server map required');npcPlanningCheck(npcPlanningPrototype(map)===GameMap.prototype,'planning requires actual GameMap prototype')
        for(let methodIndex=0;methodIndex<npcPlanningMapMethods.length;methodIndex++){const entry=npcPlanningMapMethods[methodIndex]!,name=entry[0],method=entry[1];npcPlanningCheck(npcPlanningDescriptor(map,name)===undefined,'map method shadow refused: '+name);planningOwn(raw,map,name);npcPlanningCheck(planningField(raw,map,name)===method,'native map method replaced: '+name)}
        let ai:AuthorityAi|undefined;for(let aiIndex=0;aiIndex<ais.length;aiIndex++){const entry=ais[aiIndex]!;if(entry[0]===id)ai=entry[1] as AuthorityAi}rows[index]=npcPlanningFreeze({mapId:id,owner:ai?new WeakRef(ai):null})}
      assertAuthoritySourceGroundPlanningOffsetProvider(options.ground,this.#npcPlanningSourceOffset)
      const cap:AuthorityServerNpcPlanningServices=npcPlanningFreeze({profile:'authority-server-npc-planning-services-v1',version:1}),
        binding:NpcPlanningServices={movementRoot:cohort?new WeakRef(this.#npcMovementFactories):null,factory:new WeakRef(factory),route:new WeakRef(route),raw,policy:new WeakRef(policy),options:new WeakRef(options),value:npcPlanningFreeze({pcMotion:new WeakRef(owned.pcMotion),npcMotion:new WeakRef(owned.npcMotion),currentAid:new WeakRef(owned.currentAid),ais:npcPlanningFreeze(rows)})}
      npcPlanningWeakSet.call(this.#npcPlanningServices,cap,binding);npcPlanningSetAdd.call(this.#npcPlanningOpen,cap)
      try {npcPlanningAssert.call(this,cap,route,expected)}catch(error){npcPlanningWeakDelete.call(this.#npcPlanningServices,cap);npcPlanningSetDelete.call(this.#npcPlanningOpen,cap);throw error}
      return cap
    } catch(error){disposeAuthorityRawPlanningData(raw);throw error}
  }
  /** Passive: no draft assert, SourceOffset, AI, pose or other provider runs. */
  assertNpcPlanningServices(cap:AuthorityServerNpcPlanningServices,route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):void {
    const binding=cap&&typeof cap==='object'?npcPlanningWeakGet.call(this.#npcPlanningServices,cap) as NpcPlanningServices|undefined:undefined
    npcPlanningCheck(binding,'foreign or disposed Server role capsule')
    assertAuthorityRawPlanningData(binding.raw)
    const tuple=npcPlanningExpected(expected),movement=binding.movementRoot?this.#npcMovementFactoryFor(route):undefined,options=binding.movementRoot?movement?.options:this.npcRunOptions,world=this.sourceSpellWorld,factory=binding.movementRoot?movement?.factory:this.#npcPlanningFactory
    npcPlanningCheck(options&&world&&factory===npcPlanningDeref.call(binding.factory)&&this.#npcRouteSourcePolicy===npcPlanningDeref.call(binding.policy)&&options===npcPlanningDeref.call(binding.options)&&
      route===npcPlanningDeref.call(binding.route)&&(binding.movementRoot?npcPlanningDeref.call(binding.movementRoot)===this.#npcMovementFactories&&movement?.route===route:this.npcRunRoute===route)&&options.route===route&&!this.stopped&&!this.worldFault&&this.#npcPlanningSourceOffset,'foreign, expired or replaced Server role capsule')
    for(let index=0;index<npcPlanningKeys.length;index++){const key=npcPlanningKeys[index]!;npcPlanningCheck(options[key]===tuple[key],'Route supplier tuple changed: '+key)}
    assertAuthoritySourceGroundPlanningOffsetProvider(options.ground,this.#npcPlanningSourceOffset)
    const owned=readAuthorityOriginalNpcPlanningOwners(world,expected)
    npcPlanningCheck(owned.pcMotion===npcPlanningDeref.call(binding.value.pcMotion)&&owned.npcMotion===npcPlanningDeref.call(binding.value.npcMotion)&&owned.currentAid===npcPlanningDeref.call(binding.value.currentAid),'private World planning service owner changed')
  }
  readNpcPlanningServices(cap:AuthorityServerNpcPlanningServices,route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):AuthorityServerNpcPlanningServiceOwners {
    npcPlanningAssert.call(this,cap,route,expected);return (npcPlanningWeakGet.call(this.#npcPlanningServices,cap) as NpcPlanningServices).value
  }
  disposeNpcPlanningServices(cap:AuthorityServerNpcPlanningServices):void {const binding=cap&&typeof cap==='object'?npcPlanningWeakGet.call(this.#npcPlanningServices,cap) as NpcPlanningServices|undefined:undefined;if(!binding)return;disposeAuthorityRawPlanningData(binding.raw);npcPlanningWeakDelete.call(this.#npcPlanningServices,cap);npcPlanningSetDelete.call(this.#npcPlanningOpen,cap)}
  private npcRouteSourceSuppliers(catalog:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings['catalog']):unknown[] {
    return [this.sourceSpellWorld,this.world.entityManager,this.maps,this.map,this.player,...(this.options.npcMotion?.profile==='source-critter-motion-v1'?[this.#npcMovementAssets,this.#npcMovementFactories]:[this.npcMotionActor,this.npcMotionOwner,this.npcMotionInputs]),
      this.scripts,this.resources,this.liveReferences,this.sourceGroundOrder,this.groundSources,this.ownership,this.originalSocial,catalog,
      this.eyeCandyPool,this.originalSpellCasting,this.originalSpellRuns,this.originalSpellAdmission,this.itemBirths,this.containerBirths,this.npcBirths,this.gold,
      this.itemTransactions,this.inventoryRecipeContent,this.containerBirthContent,this.objectLights,
      this.travelRules,this.travel,this.options.pcMotion,this.options.npcMotion,this.options.npcRun]
  }
  /** Finite fresh-model writer policy, minted only during actual Source load.
   * No ScriptDraft or ordinary pose read: valid during common apply/undo too. */
  assertNpcRouteSourceServerPolicy(world:AuthorityOriginalSpellWorld,expected:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings):Readonly<{profile:'fresh-source-finite-scenery-goals-muted-v1';identity:string;soundPresentation:'server-muted-v1'}> {
    const policy=this.#npcRouteSourcePolicy
    if(!policy)throw new Error('NPC Source writer/presentation policy is not enrolled')
    const current=this.npcRouteSourceSuppliers(policy.catalog)
    if(!policy||this.stopped||this.worldFault||this.sourceSpellWorld!==world||this.contentIdentity!==policy.contentIdentity||
      this.scriptEyeCandy!==null||this.ownedItemSpellBackend!==null||
      this.options.pcMotion?.profile!=='selected-source-pc16086-private-walk-v1'||this.options.npcMotion?.profile!=='selected-source-npc17106-private-walk-run-v1'&&this.options.npcMotion?.profile!=='source-critter-motion-v1'||
      !this.originalSocial||!this.originalSpellCasting||!this.originalSpellRuns||this.eyeCandyPool!==world.pool||current.length!==policy.suppliers.length||current.some((row,index)=>row!==policy.suppliers[index]))
      throw new Error('NPC Source writer/presentation policy was superseded')
    const movement=this.options.npcMotion?.profile==='source-critter-motion-v1'?this.#npcMovementAssets.find(row=>row.actor===expected.actor):undefined
    if(this.options.npcMotion?.profile==='source-critter-motion-v1'&&!movement)throw new Error('NPC Source policy has no actual declared actor')
    const actual={manager:this.world.entityManager,maps:this.maps,map:this.map,player:this.player,actor:movement?.actor??this.npcMotionActor,motion:movement?.motion??this.npcMotionOwner,inputs:movement?.inputs??this.npcMotionInputs,
      scripts:this.scripts,resources:this.resources,references:this.liveReferences,ownership:this.ownership,social:this.originalSocial,catalog:policy.catalog}
    for(const key of Object.keys(actual) as (keyof typeof actual)[])if(actual[key]!==expected[key])throw new Error('NPC Source policy belongs to another world supplier')
    OriginalConversationState.prototype.assertStockRefreshBindings.call(this.originalSocial,policy.catalog,this.map,this.player)
    // Travel rules are loaded source content. The retained PC profile refuses
    // map activation in prepareActivation and controlled-PC teleports in the
    // Script host before placement; data presence is not a travel writer.
    // These are the exact current Source allocation factories, not an inference
    // from the presently registered population. Their identities are retained.
    if(this.itemBirths){if(!this.inventoryRecipeContent||!this.itemTransactions)throw new Error('Source item factory lost its catalog')
      AuthorityItemBirths.prototype.assertBindings.call(this.itemBirths,this.ownership,this.itemTransactions,this.inventoryRecipeContent)
      if(this.inventoryRecipeContent.templates.some(row=>!['Weapon','Ammo','Armor','Gold','Food','Scroll','Key','KeyRing','Written','Generic'].includes(row.type)))throw new Error('Source item factory admits a non-item family')}
    if(this.containerBirths){if(!this.containerBirthContent||!this.itemTransactions)throw new Error('Source Container factory lost its catalog')
      AuthorityContainerBirths.prototype.assertBindings.call(this.containerBirths,this.ownership,this.itemTransactions,this.containerBirthContent)}
    if(this.npcBirths&&Object.getPrototypeOf(this.npcBirths)!==AuthorityNpcBirths.prototype)throw new Error('Source NPC copy factory was replaced')
    if(this.gold&&Object.getPrototypeOf(this.gold)!==AuthorityGold.prototype)throw new Error('Source Gold factory was replaced')
    return Object.freeze({profile:'fresh-source-finite-scenery-goals-muted-v1',identity:policy.identity,soundPresentation:'server-muted-v1'})
  }
  private get activeConversation() { return this.originalConversations?.active ?? this.conversations?.active ?? this.merchants?.active ?? null }
  /** Modern host policy: sample the active native scheme at the canonical game
   * hour after successful world effects. Native event13 remaining-phase and
   * load-reschedule chronology are not serialized by this profile. */
  private refreshOriginalMapLighting(): boolean {
    if (!this.originalMapLighting) return false
    if (!this.objectLights || !this.calendar || !this.groundSources) throw new Error('Original map lighting lost its world services')
    this.originalMapLighting.assertWorld(this.maps, this.groundSources)
    const point = position(this.player), colors = this.originalMapLighting.colors(this.mapId,
      [Math.floor(point[0] / Sector.Width), Math.floor(point[1] / Sector.Height)], this.calendar.hour()),
      previous = this.objectLights.readAmbient()
    if (colors.indoor === previous.indoor && colors.outdoor === previous.outdoor) return false
    const prepared = this.objectLights.prepareAmbient(colors)
    let applied = false, published = false
    try {prepared.preflight(); prepared.apply(); applied = true; prepared.publish(); published = true}
    catch (error) {if (applied && !published) {prepared.preflightRollback(); prepared.rollback()}; throw error}
    finally {prepared.discard()}
    return true
  }

  private get pcMotionOwner(): AuthorityOriginalPcMotion | null {
    return this.sourceSpellWorld ? pcWorldOwner.call(this.sourceSpellWorld) as AuthorityOriginalPcMotion | null : null
  }
  private get npcMotionOwner(): AuthorityOriginalNpcMotion | null {
    return this.options.npcMotion?.profile!=='source-critter-motion-v1' && this.options.npcMotion && this.sourceSpellWorld ? npcWorldOwner.call(this.sourceSpellWorld) as AuthorityOriginalNpcMotion | null : null
  }
  private sourceScreenOffset(actor: AuthorityEntity): readonly [number, number] | null {
    const attack=this.sourceSpellWorld?peekAuthorityOriginalSourceAttackPose(this.sourceSpellWorld,actor):null;if(attack)return attack.screenOffset
    const animation=this.sourceSpellWorld?actorAnimationPose.call(this.sourceSpellWorld,actor):null;if(animation)return animation.screenOffset
    if(this.options.npcMotion?.profile==='source-critter-motion-v1'){const row=this.#npcMovementAssetFor(actor);if(row){const actual=npcWorldMotionFor.call(this.sourceSpellWorld!,actor);if(actual!==row.motion)throw new Error('Declared NPC offset owner was replaced');return npcMotionOffset.call(row.motion,actor)}}
    if (this.options.npcMotion && actor === this.npcMotionActor) {
      const npc = this.npcMotionOwner
      if (!npc) throw new Error('Selected source NPC offset lost its genuine owner')
      return npcMotionOffset.call(npc, actor)
    }
    const motion = this.options.pcMotion ? this.pcMotionOwner : null, pc = motion ? pcWalkOffset.call(motion, actor) : null
    return pc ?? this.ais.get(actor.map.id!)?.originalScreenOffset(actor.sourcePath) ?? null
  }

  private get itemSpellBackend() { return this.sourceSpellWorld?.backend ?? this.ownedItemSpellBackend }

  private assertHealthyWorld(): void {
    const failure = this.worldFault ?? this.scripts?.engine.failure
    if (failure) throw Object.assign(new Error(`Authoritative world stopped after a failed rollback: ${failure.message}`), {code: 'WORLD_FAILED'})
  }
  /** A genuine source PC frame changes pose/current word only. Keep its
   * published allocation lineage, and share one native light/render candidate
   * with the Aid/Pool prefix. General/mixed operations retain the full universe
   * and population path below; no actor admission is inferred here. */
  private preparePcMotionWorldCommit(draft: ScriptTransactionDraft,
    pc: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>): PreparedAuthoritySpatialMoves {
    if (!this.options.pcMotion || !this.pcMotionOwner || !pc.motion || !pc.currentAid || !this.objectLights || !this.liveReferences)
      throw new Error('Source PC frame requires its genuine motion/Aid/light/reference composition')
    const participants: PreparedAuthoritySpatialMoves[] = [pc.motion]
    try {
      const operations = pc.motion.movementOperations, registry = this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
        lightOperations = pc.motion.lightOperations.map(operation => {
          const prefix=operation.prefix
          if (operation.kind === 'offset') return Object.freeze({kind: 'offset' as const, actor: operation.actor, offset: operation.offset,...(prefix?{prefix}:{})})
          if (operation.kind === 'move') return Object.freeze({kind: 'move' as const, actor: operation.actor,
            mapId: operation.mapId, location: operation.location, offset: operation.offset,...(prefix?{prefix}:{})})
          throw new Error('Source PC frame cannot supply a non-motion light operation')
        })
      // The existing movement journal authenticates its live identity-stable
      // reference handles; it needs no prospective allocation universe.
      if (this.spatialJournal) participants.push(this.spatialJournal.prepareMoves(operations))
      participants.push(pcWalkLightFrame.call(this.objectLights, {references: this.liveReferences, registry,
        draft, operations: lightOperations}))
      participants.push(pc.currentAid)
      const words = this.eyeCandyPool?.prepareFinalizedWorld(draft)
      if (words) participants.push(words)
      return this.guardPcWalkPublication(prepareAuthorityWorldCommit(participants, failure => {this.worldFault = failure}))
    } catch (error) {
      for (const participant of participants.reverse()) participant.discard()
      throw error
    }
  }

  /** Rotate canonical current words before deriving the same Source light frame.
   * Queue-only changes are composed by prepareFinalizedWorld even without pixels. */
  private prepareActorAnimationWorldCommit(draft:ScriptTransactionDraft, actor:PreparedAuthorityOriginalActorAnimation,
    overlayLightOperations:boolean, overlayWordOperations:boolean,pc?:NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>):PreparedAuthoritySpatialMoves {
    const participants:PreparedAuthoritySpatialMoves[]=[...(pc?.motion?[pc.motion]:[]),actor]
    try {
      if(!this.sourceSpellWorld||!this.actorAnimationAssets.length||!this.objectLights||!this.liveReferences||
          !actor.wordOperations||!overlayLightOperations||actor.movementOperations.length||actor.lightOperations.length)
        throw new Error('Actor rotation lost its canonical word/light composition')
      const tape=actorAnimationPoseOperations.call(this.sourceSpellWorld,draft,actor)
      if(pc&&(!pc.stationaryTurn&&!pc.stationaryCleanup||!pc.motion||!pc.currentAid||tape.moves.length||tape.lights.length||
        !pc.stationaryCleanup&&(pc.motion.movementOperations.length||pc.motion.lightOperations.length)))
        throw Error('Combined actor/PC turns require actual stationary turn or native cleanup owners')
      const pcMoves=pc?.motion?.movementOperations??[],pcLights=pc?.motion?.lightOperations??[]
      for(const move of pcMoves)if(move.actor!==this.player||move.from.location[0]!==move.to.location[0]||move.from.location[1]!==move.to.location[1]||move.to.offset[0]!==0||move.to.offset[1]!==0)
        throw Error('Dialogue cleanup must retain the actual PC tile and center its own offset')
      for(const light of pcLights)if(light.actor!==this.player||light.kind!=='offset'||light.offset[0]!==0||light.offset[1]!==0)
        throw Error('Dialogue cleanup must retain its exact PC light pose')
      const moves=[...pcMoves,...tape.moves]
      if(moves.length){if(!this.spatialJournal)throw new Error('Actor pose lost its genuine Ground journal');participants.push(this.spatialJournal.prepareMoves(moves))}
      participants.push(pcWalkLightFrame.call(this.objectLights,{references:this.liveReferences,
        registry:this.world.entityManager.entities as unknown as ReadonlyMap<string,Entity>,draft,operations:[...pcLights,...tape.lights]}))
      if(pc?.currentAid)participants.push(pc.currentAid)
      const words=this.eyeCandyPool?.prepareFinalizedWorld(draft)
      if(words)participants.push(words)
      else if(overlayWordOperations)throw new Error('Actor rotation lost a pending overlay-word receipt')
      return this.guardPcWalkPublication(prepareAuthorityWorldCommit(participants,failure=>{this.worldFault=failure}))
    } catch(error) {
      const failures:unknown[]=[error]
      for(const participant of participants.reverse())try{participant.discard()}catch(cleanup){failures.push(cleanup)}
      if(failures.length>1)throw new AggregateError(failures,'Actor animation world preparation cleanup failed')
      throw error
    }
  }

  /** The World capture prefix owns native target notifications. Install it
   * before Queue -> Route -> Motion and the derived Ground/Light/Pool frame;
   * publication runs in reverse so the captured bindings outlive the Queue. */
  private prepareNpcMotionWorldCommit(draft: ScriptTransactionDraft, bundle: PreparedNpcMovementWorld,
    overlayLightOperations: boolean, overlayWordOperations: boolean): PreparedAuthoritySpatialMoves {
    if(!this.options.npcMotion||!this.objectLights||!this.liveReferences||bundle.rows.length<1||bundle.rows.length>128)throw new Error('Source NPC frame requires its complete genuine motion/light/reference composition')
    const participants:PreparedAuthoritySpatialMoves[]=[],operations:AuthoritySpatialMove[]=[],lightOperations:ObjectLightSourceFrameOperation[]=[],seen=new Set<AuthorityEntity>()
    try{
      const captures=this.sourceSpellWorld?prepareAuthorityOriginalNpcRunCaptureFinalizedWorld(this.sourceSpellWorld,draft):undefined
      if(captures)participants.push(captures)
      for(const row of bundle.rows){if(seen.has(row.actor))throw new Error('Source NPC frame repeated an actor owner');seen.add(row.actor)
        if(this.options.npcMotion.profile==='source-critter-motion-v1'){
          const asset=this.#npcMovementAssetFor(row.actor),runtime=this.#npcMovementRuntime.find(actual=>actual.actor===row.actor)
          if(!asset||asset.motion!==row.motionOwner||row.queueOwner!==(runtime?.queue??null)||row.routeOwner!==(runtime?.route??null))throw new Error('Source NPC frame lost its declared actor factory')
        }else if(row.actor!==this.npcMotionActor||row.motionOwner!==this.npcMotionOwner||row.queueOwner!==(this.npcRunQueue??null)||row.routeOwner!==(this.npcRunRoute??null))throw new Error('Selected Source NPC frame owner was replaced')
        for(const work of [row.queue,row.route,row.motion])if(work)participants.push(work)
        for(const move of row.motion?.movementOperations??[]){if(move.actor!==row.actor)throw new Error('Source NPC frame supplied another actor movement');operations.push(move)}
        for(const operation of row.motion?.lightOperations??[]){if(operation.actor!==row.actor)throw new Error('Source NPC frame supplied another actor light pose')
          if(operation.kind==='offset')lightOperations.push(Object.freeze({kind:'offset' as const,actor:operation.actor,offset:operation.offset}))
          else if(operation.kind==='move')lightOperations.push(Object.freeze({kind:'move' as const,actor:operation.actor,mapId:operation.mapId,location:operation.location,offset:operation.offset}))
          else throw new Error('Source NPC frame cannot supply a non-motion light operation')
        }
      }
      if(!overlayLightOperations){
        // Every genuine native word setter invalidates the overlay-light prefix.
        // With none, compose only queue/control and the one Pool clock receipt.
        if(operations.length||lightOperations.length)throw new Error('Source NPC no-overlay frame cannot contain pose or current-word writes')
        if(overlayWordOperations){const words=this.eyeCandyPool?.prepareFinalizedWorld(draft);if(!words)throw new Error('Source NPC clock-only Pool receipt is unavailable');participants.push(words)}
      }else{
        if(this.spatialJournal&&operations.length){const ground=this.spatialJournal.prepareMoves(operations);participants.push(ground)
          for(const row of bundle.rows)if(row.routeOwner)bindAuthorityOriginalNpcRoutePlanningGroundRewind(row.routeOwner,draft,ground)
        }
        participants.push(pcWalkLightFrame.call(this.objectLights,{references:this.liveReferences,registry:this.world.entityManager.entities as unknown as ReadonlyMap<string,Entity>,draft,operations:lightOperations}))
        const words=this.eyeCandyPool?.prepareFinalizedWorld(draft);if(words)participants.push(words)
      }
      const common=prepareAuthorityWorldCommit(participants,failure=>{this.worldFault=failure})
      return Object.freeze({rollbackBarrier:true,preflightApply:()=>common.preflightApply(),apply:()=>common.apply(),preflightRollback:()=>common.preflightRollback(),rollback:()=>common.rollback(),discard:()=>common.discard(),publish:()=>{try{common.publish()}catch(failure){let detail='unavailable publication failure';try{detail=errorMessage(failure).slice(0,1024)}catch{}this.worldFault??=Object.assign(new Error('Source NPC motion publication failed: '+detail),{code:'NPC_MOTION_PUBLICATION_FAILED'});throw this.worldFault}}})
    }catch(error){const failures:unknown[]=[error];for(const work of participants.reverse())try{work.discard()}catch(cleanup){failures.push(cleanup)}if(failures.length>1)throw new AggregateError(failures,'Source NPC common frame preparation cleanup failed');throw error}
  }

  /** One actual Reference universe owns both maintenance's unchanged registry
   * and NPC constructor captures. Keep every real cleanup Motion/word effect. */
  private prepareNpcPickupRequestWorldCommit(draft:ScriptTransactionDraft,bundle:PreparedNpcMovementWorld,value:AuthorityItemFinalCandidate,plan:AuthorityItemSpatialPlan):PreparedAuthoritySpatialMoves {
    if(!this.sourceSpellWorld||!this.liveReferences||!this.itemTransactions||!this.objectLights)throw new Error('NPC pickup mixed world services are unavailable')
    const candidate=readAuthorityItemFinalCandidate(value,this.itemTransactions),registry=candidate.entityRegistry,world=this.sourceSpellWorld,
      operations:AuthoritySpatialMove[]=[],lights:ObjectLightPopulationOperation[]=[],children:PreparedAuthoritySpatialMoves[]=[],placements=new Map<AuthorityEntity,AuthoritySpatialPose>()
    let joined:ReturnType<typeof prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld>,references:PreparedRuntimeReferences|undefined,universe:ReturnType<typeof captureAuthorityReferenceUniverse>|undefined,links:ReturnType<AuthoritySpatialJournal['prepareItems']>|undefined,linksDelegated=false
    try{
      withAuthorityOriginalNpcRunCaptureSuppliers(world,draft,supplierReview=>{universe=this.captureReferenceUniverse({itemCandidate:{transactions:this.itemTransactions!,value}},supplierReview)})
      if(!universe)throw new Error('Actual captured NPC reference universe was not prepared')
      joined=prepareAuthorityOriginalNpcRunCapturedUniverseFinalizedWorld(world,draft,registry,universe,candidate.registration)
      references=joined?.references??this.liveReferences.prepareUniverse(registry,universe,candidate.registration)
      const actualReferences=references,review=npcCapturedReviewScope(new NpcCapturedWeakRef(world),new NpcCapturedWeakRef(draft),new NpcCapturedWeakRef(actualReferences),!!joined)
      return review(()=>{
        for(const row of bundle.rows){
          for(const child of [row.queue,row.route,row.motion])if(child)children.push(child)
          for(const operation of row.motion?.movementOperations??[]){if(operation.actor!==row.actor)throw new Error('NPC pickup cleanup supplied another actor movement');if(!same([...operation.from.location] as Position,[...operation.to.location] as Position)&&this.ai?.isReserved([...operation.to.location] as Position))throw new Error('NPC pickup cleanup crossing conflicts with AI reservation');operations.push(operation);placements.set(operation.actor,operation.to)}
          for(const operation of row.motion?.lightOperations??[]){if(operation.actor!==row.actor)throw new Error('NPC pickup cleanup supplied another light actor')
            if(operation.kind==='offset')lights.push(Object.freeze({kind:'offset',actor:operation.actor,offset:operation.offset}))
            else if(operation.kind==='move')lights.push(Object.freeze({kind:'move',actor:operation.actor,mapId:operation.mapId,location:operation.location,offset:operation.offset}))
            else throw new Error('NPC pickup cleanup supplied a non-motion light operation')
          }
        }
        links=this.spatialJournal?.prepareItems(plan,{allocations:actualReferences.allocations,registry},operations)
        if(links)for(const row of bundle.rows)if(row.routeOwner)bindAuthorityOriginalNpcRoutePlanningGroundRewind(row.routeOwner,draft,links)
        const options:NonNullable<Parameters<AuthorityServer['prepareReferenceWorldCommit']>[2]>={registration:candidate.registration,
          npcPickupRequest:{referenceParticipant:joined?.participant??actualReferences,children,review},
          itemCandidate:{transactions:this.itemTransactions!,value,draft},ownershipFlags:readAuthorityItemFinalCandidateOwnershipFlags(value,this.itemTransactions!,{draft,engine:this.scripts.engine,ownership:this.ownership}),
          seedContext:{draft},spellDraft:draft,placements,lightOperations:lights,operations:[...plan.operations,...operations.map(movement=>({kind:'move' as const,movement}))],unavailable:plan.unavailable,...(links?{links}:{})}
        linksDelegated=true
        return this.prepareReferenceWorldCommit(actualReferences,registry,options)
      })
    }catch(error){const failures:unknown[]=[error]
      if(links&&!linksDelegated)try{links.discard()}catch(cleanup){failures.push(cleanup)}
      try{if(joined)joined.participant.discard();else if(references)references.discard();else universe?.dispose()}catch(cleanup){failures.push(cleanup)}
      if(failures.length>1)throw new AggregateError(failures,'NPC pickup mixed world preparation cleanup failed');throw error
    }
  }

  /** The producers supply operation-time poses. The final registry supplies
   * allocation authority; neither a path nor a final roster invents lifecycle
   * operations. References, ground lists, render words and lights cross one
   * undo barrier after their common physical placement has installed. */
  private prepareNativeProjectileWorldCommit(draft:ScriptTransactionDraft,value:AuthorityItemFinalCandidate,grant:AuthorityOriginalProjectileRegistration,plan:ReturnType<typeof readAuthorityProjectileWorldPlan>&{}) {
    if(!this.sourceSpellWorld||!this.itemTransactions||!this.liveReferences)throw Error('Actual Native projectile World services required')
    const world=this.sourceSpellWorld,transactions=this.itemTransactions,candidate=readAuthorityItemFinalCandidate(value,transactions),
      delivery=prepareAuthorityProjectileWorldDelivery(transactions,world,grant,draft,value)
    let references:PreparedRuntimeReferences|undefined,links:PreparedSourceGroundOrder|undefined,bindings:ReturnType<typeof prepareAuthorityOriginalProjectileBindings>|undefined,derived:PreparedAuthoritySpatialMoves|undefined,core:PreparedAuthoritySpatialMoves|undefined
    const universe=this.captureReferenceUniverse({itemCandidate:{transactions,value}})
    try{
      references=this.liveReferences.prepareUniverse(candidate.entityRegistry,universe,candidate.registration)
      if(!this.spatialJournal)throw Error('Actual projectile Ground journal required')
      links=this.spatialJournal.prepareItems(plan,{allocations:references.allocations,registry:candidate.entityRegistry},[])
      bindings=prepareAuthorityOriginalProjectileBindings(world,grant,draft,references,links)
      derived=this.prepareReferenceWorldCommit(references,candidate.entityRegistry,{registration:candidate.registration,
        itemCandidate:{transactions,value,draft},ownershipFlags:readAuthorityItemFinalCandidateOwnershipFlags(value,transactions,{draft,engine:this.scripts!.engine,ownership:this.ownership}),
        seedContext:{draft},operations:plan.operations,lightFlagsAt:plan.lightFlagsAt,unavailable:plan.unavailable,spellDraft:draft,
        links})
      core=prepareAuthorityOriginalAnimationFinalizedWorld(world,draft)
      if(!core)throw Error('Actual Native/common projectile receipt required')
      return this.guardPcWalkPublication(prepareAuthorityWorldCommit([core,delivery,derived,bindings],failure=>{this.worldFault=failure}))
    }catch(error){
      const failures:unknown[]=[error]
      for(const work of [bindings,derived,links,core,delivery])try{work?.discard()}catch(cause){failures.push(cause)}
      try{references?.discard()}catch(cause){failures.push(cause)}
      try{universe.dispose()}catch(cause){failures.push(cause)}
      if(failures.length>1)throw new AggregateError(failures,'Native projectile World preparation cleanup failed')
      throw error
    }
  }
  private prepareReferenceWorldCommit(references: PreparedRuntimeReferences, registry: ReadonlyMap<string, Entity>, options: {
    registration?: ReturnType<Manager['prepareStagedEntities']>
    links?: PreparedAuthoritySpatialMoves
    operations?: readonly (AuthorityItemSpatialOperation | {readonly kind: 'move'; readonly movement: AuthoritySpatialMove})[]
    unavailable?: readonly unknown[]
    lightOperations?: readonly ObjectLightPopulationOperation[]
    lightFlagsAt?: readonly Readonly<{index: number; operation: ObjectLightPopulationOperation}>[]
    seedContext?: NonNullable<Parameters<AuthorityObjectLightSeeds['capture']>[1]>
    spellDraft?: ScriptTransactionDraft
    spellRestore?: readonly PreparedScriptParticipant[]
    placements?: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>
    restore?: unknown
    /** Saved Ammo metadata has its own outer physical participant. */
    ammoRestore?:true
    /** Full checkpoint source binding already belongs to spellRestore. */
    sourceRestore?: true
    /** Actor cleanup validates the still-current light/reference population. */
    sourceBeforeReferences?: readonly PreparedAuthoritySpatialMoves[]
    /** Genuine restore owners install after References, before derived readers. */
    sourceBeforeDerived?: readonly PreparedAuthoritySpatialMoves[]
    /** Exact Ownership participant paired with this runtime registration. */
    ownershipFlags?: OwnershipTerrainFlags
    /** Sealed exact draft, including allocation-free inventory writes. */
    itemCandidate?: {readonly transactions: AuthorityItemTransactions; readonly value: AuthorityItemFinalCandidate; readonly draft: ScriptTransactionDraft}
    sourceRegistrationPrefix?:AuthorityOriginalSourceRegistrationPrefix
    pcCorpse?:AuthorityOriginalPcCorpse
    npcCorpse?:AuthorityOriginalNpcCorpse
    npcDestruction?:AuthorityOriginalNpcDestruction
    registrationReview?:NpcCapturedReview
    registrationReference?:PreparedAuthoritySpatialMoves
    npcPickupRequest?:{readonly referenceParticipant:PreparedAuthoritySpatialMoves;readonly children:readonly PreparedAuthoritySpatialMoves[];readonly review:NpcCapturedReview}
    npcEquipmentFlags?:readonly (import('./AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue|import('./AuthorityOriginalNpcRouteWorld').PreparedAuthorityOriginalNpcRouteRead)[]
    npcPickupEffect?:readonly import('./AuthorityOriginalNpcRunQueue').PreparedAuthorityOriginalNpcRunQueue[]
    pcMotion?: NonNullable<ReturnType<AuthorityOriginalSpellWorld['preparePcMotionFinalizedWorld']>>
  } = {}): PreparedAuthoritySpatialMoves {
    const referenceParticipant=options.registrationReference??options.npcPickupRequest?.referenceParticipant??references,
      participants: PreparedAuthoritySpatialMoves[] = options.npcPickupRequest?[referenceParticipant,...options.npcPickupRequest.children,...(options.sourceBeforeDerived??[])]:[...(options.npcEquipmentFlags??[]),...(options.npcPickupEffect??[]),...(options.pcMotion?.motion ? [options.pcMotion.motion] : []), ...(options.sourceBeforeReferences??[]), referenceParticipant,
      ...(options.sourceBeforeDerived ?? [])]
    let ammoWorld:PreparedAuthorityAmmoRestore|undefined,ammoInstalled=false,ammoPublished=false
    let sourceRegistration: ReturnType<AuthorityOriginalSpellWorld['prepareRegistration']> | undefined
    let sourceItemFlags: ReturnType<AuthorityOriginalSpellWorld['prepareItemFlagsFinalizedWorld']>
    let corpseWords:PreparedAuthoritySpatialMoves|undefined
    if (options.links) participants.push(options.links)
    try {
      if(this.ammunition&&!options.ammoRestore&&options.seedContext?.ownershipUniverse){
        if(!options.registration||!options.ownershipFlags)throw new Error('Ammo copied world requires the actual common registration and physical Ownership receipt')
        ammoWorld=this.ammunition.prepareCurrentWorld({registration:options.registration,registry,ownership:options.ownershipFlags,
          references:references.allocations,universe:options.seedContext.ownershipUniverse,
          ...(options.seedContext.npcOwnershipUniverse?{npcOwnershipUniverse:options.seedContext.npcOwnershipUniverse}:{})})
        const selected=ammoWorld
        participants.unshift(Object.freeze({preflightApply:()=>selected.preflight?.(false),apply:()=>{selected.apply();ammoInstalled=true},
          preflightRollback:()=>selected.preflight?.(ammoInstalled),rollback:()=>{selected.rollback();ammoInstalled=false},
          publish:()=>{try{selected.publish()}finally{ammoPublished=true}},discard:()=>{if(!ammoPublished)selected.discard()}}))
      }
      if (options.pcMotion && (!this.objectLights || !options.spellDraft)) throw new Error('Source PC motion requires one common light/Aid draft')
      if (this.objectLights) {
        if (!this.objectLightSeeds || !this.liveReferences) throw new Error('Object-light population services are unavailable')
        if (options.unavailable?.length) throw new Error('Object-light population requires the actual supported item operation sequence')
        const poses = new Map<AuthorityEntity, AuthoritySpatialPose>()
        for (const operation of options.operations ?? []) {
          const actor = operation.kind === 'move' ? operation.movement.actor : operation.actor,
            to = operation.kind === 'move' ? operation.movement.to : operation.to
          poses.set(actor, to)
        }
        for (const [actor, pose] of options.placements ?? []) poses.set(actor, pose)
        const bindings = readAuthorityRuntimeReferenceCandidate(references.allocations, this.liveReferences,
          this.world.entityManager as unknown as Manager, registry).flatMap(({row, actor}) => {
            if (!row.active || !actor) return []
            const pose = poses.get(actor) ?? {map: actor.map, location: position(actor),
              offset: this.sourceScreenOffset(actor) ?? [actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0] as const}
            return [{actor, seed: this.objectLightSeeds!.capture(actor, {...options.seedContext,
              allocations: references.allocations, registry, ...(options.registration ? {registration: options.registration} : {})}),
              initialRenderWord: 0, mapId: pose.map.id!, location: pose.location, offset: pose.offset}]
          })
        const byActor = new Map(bindings.map(binding => [binding.actor, binding]))
        let modernBirthAdmission = false
        for (const operation of options.operations ?? []) if (operation.kind === 'birth') {
          const binding = byActor.get(operation.actor)
          if (!binding || readAuthorityObjectLightSeed(binding.seed, {actor: operation.actor,
            manager: this.world.entityManager as unknown as Manager, references: this.liveReferences, registry,
            allocations: references.allocations, registration: options.registration, phase: 'before'}).seed.provenance !== 'owned-five-slots') {
            throw new Error('Compatibility object birth requires its explicitly authored owned five-slot policy')
          }
          // The owned producer's modern birth admits fields only. It does not
          // infer the native world-entry call or synchronize a held Gold item.
          modernBirthAdmission = true
        }
        const orderedLights: ObjectLightPopulationOperation[] = [], operations = options.operations ?? [], flagsAt = new Map<number, ObjectLightPopulationOperation[]>()
        for (const row of options.lightFlagsAt ?? []) {
          if (!Number.isSafeInteger(row.index) || row.index < 0 || row.index > operations.length) throw new Error('Object Off operation index is outside its producer sequence')
          const flags = flagsAt.get(row.index) ?? []; flags.push(row.operation); flagsAt.set(row.index, flags)
        }
        for (let index = 0; index <= operations.length; index++) {
          orderedLights.push(...(flagsAt.get(index) ?? []))
          if (index < operations.length) orderedLights.push(...objectLightOperations([operations[index]!], {modernBirthAdmission}))
        }
        participants.push(this.objectLights.preparePopulation({references: this.liveReferences, allocations: references.allocations,
          registry, ...(options.registration ? {registration: options.registration} : {}), bindings,
          ...(options.spellDraft ? {draft: options.spellDraft} : {}),
          operations: [...orderedLights, ...(options.lightOperations ?? [])],
          ...(options.restore === undefined ? {} : {restore: options.restore})}))
      }
      if (options.pcMotion?.currentAid) participants.push(options.pcMotion.currentAid)
      // Prepare the source binding after the light candidate has captured the
      // current pose. Its early bindings install after genuine references,
      // before links/lights; semantic owners follow the derived light prefix.
      // Consume-only ItemTransactions uses genuine unchanged registration and
      // MUST bypass this quiescent path when its source draft receipts exist.
      if(options.npcDestruction){if(!options.spellDraft||!this.eyeCandyPool||!this.sourceSpellWorld||options.pcCorpse||options.npcCorpse)throw Error('Direct NPC world requires one actual lifetime/Pool draft');this.eyeCandyPool.adoptNpcDestructionLifecycles(options.npcDestruction,this.sourceSpellWorld,options.spellDraft);corpseWords=this.eyeCandyPool.prepareFinalizedWorld(options.spellDraft)}
      if(options.pcCorpse||options.npcCorpse){if(!options.spellDraft||!this.eyeCandyPool||!this.sourceSpellWorld||options.pcCorpse&&options.npcCorpse)throw Error('Corpse world requires one actual Pool draft');if(options.pcCorpse)this.eyeCandyPool.adoptPcCorpseLifecycle(options.pcCorpse,this.sourceSpellWorld,options.spellDraft);else this.eyeCandyPool.adoptNpcCorpseLifecycle(options.npcCorpse!,this.sourceSpellWorld,options.spellDraft);corpseWords=this.eyeCandyPool.prepareFinalizedWorld(options.spellDraft)}
      if (this.sourceSpellWorld && !options.sourceRestore && registry !== (this.world.entityManager as unknown as Manager).entities) {
        if (!options.registration) throw new Error('Source registry change requires genuine registration')
        const sourceDraft = options.spellDraft ?? options.itemCandidate?.draft
        const sourceContext={references,registry,registration:options.registration,
          ...(options.pcCorpse?{pcCorpse:options.pcCorpse}:{}),
          ...(options.npcCorpse?{npcCorpse:options.npcCorpse}:{}),
          ...(options.npcDestruction?{npcDestruction:options.npcDestruction}:{}),
          ...(sourceDraft?{draft:sourceDraft}:{}),...(options.ownershipFlags?{ownershipFlags:options.ownershipFlags}:{})}
        sourceRegistration=options.sourceRegistrationPrefix?this.sourceSpellWorld.prepareRegistration(sourceContext,options.sourceRegistrationPrefix):this.sourceSpellWorld.prepareRegistration(sourceContext)
        participants.splice(participants.indexOf(referenceParticipant) + 1, 0, ...(sourceRegistration.beforeDerived ?? []))
        participants.push(...sourceRegistration.participants)
      } else if (this.sourceSpellWorld && !options.sourceRestore && options.itemCandidate) {
        sourceItemFlags = this.sourceSpellWorld.prepareItemFlagsFinalizedWorld({...options.itemCandidate,
          allocations: references.allocations, registry})
        if (sourceItemFlags) participants.splice(participants.indexOf(referenceParticipant) + 1, 0, sourceItemFlags)
      }
      // Pool installation follows physical item changes and the common
      // reference/light prefix. Its undo must run before that prefix rewinds.
      const spellRuns = options.spellDraft && this.originalSpellRuns?.prepareFinalizedWorld(options.spellDraft, references, registry)
      if (spellRuns) participants.push(spellRuns)
      const overlayWords = corpseWords ?? (options.spellDraft && this.eyeCandyPool?.prepareFinalizedWorld(options.spellDraft))
      if (overlayWords) participants.push(overlayWords)
      for (const participant of options.spellRestore ?? []) participants.push({
        preflightApply: () => participant.preflightApply?.(), apply: () => participant.apply(),
        preflightRollback: () => participant.preflightRollback?.(), rollback: () => participant.rollback(),
        publish: () => participant.publish?.(), discard: () => participant.discard?.(),
      })
      if(this.ammunition){const owner=this.ammunition
        participants.push(Object.freeze({preflightApply:()=>readAuthorityAmmoOwnerIdentity(owner,this.ownership),
          apply:()=>{activateAuthorityAmmoReferences(owner);owner.validateCurrent()},preflightRollback:()=>{},rollback:()=>{},publish:()=>{},discard:()=>{}}))}
      const review=options.registrationReview??options.npcPickupRequest?.review,
        reviewed=review?participants.map(work=>work===referenceParticipant?work:options.registrationReview?npcRegisteredDerivedParticipant(review,work):npcCapturedDerivedParticipant(review,work)):participants,
        common = this.guardPcWalkPublication(prepareAuthorityWorldCommit(reviewed, failure => {this.worldFault = failure}))
      const binding = sourceRegistration ?? sourceItemFlags
      if (!binding) return common
      // common.rollback discards derived participants BEFORE outer item/NPC
      // registration rewind. Retain the source quarantine until the host's
      // later outer discard callback, after that rewind has really completed.
      let undone = false
      return Object.freeze({rollbackBarrier: true,
        preflightApply: () => common.preflightApply(), apply: () => common.apply(),
        preflightRollback: () => common.preflightRollback(),
        rollback: () => {common.rollback(); undone = true},
        publish: () => {common.publish();if(options.registrationReview)options.registrationReview(()=>binding.discard());else binding.discard()},
        discard: () => {
          common.discard()
          if (undone) try {if(review)review(()=>binding.rollbackComplete());else binding.rollbackComplete(); undone = false}
          catch (failure) {
            // This tail is outside the inner WorldCommit undo barrier. A
            // refused outer rewind is an authoritative host fault as well.
            let detail = 'unavailable rollback failure'
            try {detail = errorMessage(failure).slice(0,2048)} catch { /* non-coercible failure */ }
            this.worldFault ??= Object.assign(new Error(`Source binding rollback completion failed: ${detail}`),
              {code: 'WORLD_DERIVED_ROLLBACK_FAILED'})
            throw this.worldFault
          }
          if(options.registrationReview)options.registrationReview(()=>binding.discard());else binding.discard()
        },
      })
    } catch (error) {
      // The caller retains the reference participant until this composition
      // succeeds. Release only derived participants acquired here.
      if(options.registrationReview){
        const failures:unknown[]=[error]
        for(const participant of participants.filter(value=>value!==referenceParticipant).reverse())try{participant.discard()}catch(cleanup){failures.push(cleanup)}
        if(sourceRegistration)try{sourceRegistration.discard()}catch(cleanup){failures.push(cleanup)}
        if(failures.length>1)throw new AggregateError(failures,'Registered NPC preparation and independent derived cleanup failed')
        throw error
      }
      for (const participant of participants.filter(value => value !== referenceParticipant).reverse()) participant.discard()
      corpseWords?.discard()
      throw error
    }
  }

  /** An individual movement frame has no allocation-table rebuild. Its native
   * DD020 position write still shares the ground-list undo barrier. */
  private prepareMovementCommit(operations: readonly AuthoritySpatialMove[]): PreparedAuthoritySpatialMoves {
    const participants: PreparedAuthoritySpatialMoves[] = []
    try {
      if (this.spatialJournal) participants.push(this.spatialJournal.prepareMoves(operations))
      if (this.objectLights) {
        // One AI tick can cross several centers and emit several offset frames.
        // The journal retains that complete ordered path. Light membership is
        // installed once per actor, at its final committed pose.
        const moves=new Map<AuthorityEntity,Parameters<AuthorityObjectLights['prepareMoves']>[0][number]>()
        for(const operation of operations){
          const previous=moves.get(operation.actor),offsetOnly=operation.from.map===operation.to.map&&same([...operation.from.location],[...operation.to.location])
          moves.set(operation.actor,{actor:operation.actor,mapId:operation.to.map.id!,location:operation.to.location,offset:operation.to.offset,
            offsetOnly:offsetOnly&&(previous?.offsetOnly??true)})
        }
        participants.push(this.objectLights.prepareMoves([...moves.values()]))
      }
      return prepareAuthorityWorldCommit(participants, failure => {this.worldFault = failure})
    } catch (error) {
      for (const participant of participants.reverse()) participant.discard()
      throw error
    }
  }
  private originalLoadedObjectsAt(mapId: string, location: Position): readonly AuthorityEntity[] {
    const queries = this.staticReferenceQueries, references = this.liveReferences
    if (!queries || !references) throw new OriginalNearUnsupportedError(null, 'Original loaded order is not initialized')
    if (mapId !== this.mapId || this.maps.get(mapId) !== this.map || this.map.id !== mapId)
      throw new OriginalNearUnsupportedError(null, 'Original loaded query requires the active canonical map')
    // Native LOCATION stores original x/y; runtime coordinates transpose once.
    // The ordinary mask excludes Off/Destroyed before any execution resolution.
    const query = queries.queryLocation({low: location[1], high: location[0]}, 0x3ffff)
    try {
      return queries.handles(query).map(handle => {
        const actor = references.resolve(handle)?.entity
        if (!actor) throw new OriginalNearUnsupportedError(null, 'Loaded source object has no execution allocation')
        return actor
      })
    } finally {queries.cleanupQuery(query)}
  }

  private prepareRegisteredNpcWorld(world:PreparedNpcBirthWorld,registration:ReturnType<Manager['prepareStagedEntities']>,ownershipFlags?:OwnershipTerrainFlags):PreparedAuthoritySpatialMoves {
    const source=this.sourceSpellWorld,owner=this.liveReferences,manager=this.world.entityManager as unknown as Manager
    if(!source||!owner||!this.referenceInitial)throw new Error('Registered NPC world requires the actual Source/reference owners')
    const registry=registration.entityRegistry,prefix=prepareAuthorityOriginalSourceRegistrationPrefix(source,registration,registry)
    let universe:ReturnType<typeof captureAuthorityRegisteredReferenceUniverse>|undefined,references:PreparedRuntimeReferences|undefined,
      common:PreparedAuthoritySpatialMoves|undefined,links:PreparedAuthoritySpatialMoves|undefined,linksDelegated=false
    try{
      withAuthorityOriginalSourceRegistrationSuppliers(source,prefix,(_operation,supplierReview)=>{
        completeAuthorityOriginalSourceRegistrationPrefix(source,prefix)
        universe=captureAuthorityRegisteredReferenceUniverseNative({initial:this.referenceInitial!,registration,ownershipUniverse:world.universe,
          ...(this.npcBirths?{npcBirths:this.npcBirths}:{}),...(this.itemBirths?{itemBirths:this.itemBirths}:{}),
          ...(this.projectileBirths?{projectileBirths:this.projectileBirths}:{}),
        ...(this.bloodBirths?{bloodBirths:this.bloodBirths}:{}),
          ...(this.containerBirths?{containerBirths:this.containerBirths}:{}),...(this.gold?{gold:this.gold}:{})},supplierReview)
        references=prepareAuthorityRuntimeReferenceRegistrationUniverse(owner,registry,universe,registration,supplierReview)
      })
      const prepared=references!
      withAuthorityOriginalSourceRegistrationSuppliers(source,prefix,()=>bindAuthorityOriginalSourceRegistrationReferences(source,prefix,prepared))
      const review=npcRegisteredReviewScope(new NpcCapturedWeakRef(source),new NpcCapturedWeakRef(owner),new NpcCapturedWeakRef(prepared),prefix)
      // Keep Reference native phase metadata through the outer Manager,
      // Ownership, Sector and Script rewind. Inner common discard is earlier.
      const referenceParticipant=npcRegisteredReferenceParticipant(prepared,review)
      const plan=review(()=>readAuthorityNpcSpatialPlan(world.spatialPlan,{references:owner,allocations:prepared.allocations,manager,registry},body=>reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier(owner,prepared,body)))
      if(this.spatialJournal)review(()=>{links=this.spatialJournal!.prepare(plan.operations,{allocations:prepared.allocations,registry,selectedRegistration:registration})})
      review(()=>{common=this.prepareReferenceWorldCommit(prepared,registry,{registration,...(ownershipFlags?{ownershipFlags}:{}),
        sourceRegistrationPrefix:prefix,registrationReview:review,registrationReference:referenceParticipant,
        operations:plan.operations,seedContext:{ownershipUniverse:world.universe,npcOwnershipUniverse:world.universe},...(links?{links}:{})});linksDelegated=true})
      return npcRegisteredFinalizedWorld(new NpcCapturedWeakRef(source),prefix,prepared,common!)
    }catch(error){
      const failures:unknown[]=[error]
      if(common)try{common.discard()}catch(cleanup){failures.push(cleanup)}
      else if(links&&!linksDelegated)try{links.discard()}catch(cleanup){failures.push(cleanup)}
      if(references)try{references.discard()}catch(cleanup){failures.push(cleanup)}
      else if(universe)try{universe.dispose()}catch(cleanup){failures.push(cleanup)}
      try{disposeAuthorityOriginalSourceRegistrationPrefix(source,prefix)}catch(cleanup){failures.push(cleanup)}
      if(failures.length===1)throw error
      throw new AggregateError(failures,'Registered NPC world preparation and cleanup failed')
    }
  }

  private captureReferenceUniverse(options: Omit<Parameters<typeof captureAuthorityReferenceUniverse>[0],
    'initial' | 'npcBirths' | 'itemBirths' | 'containerBirths' | 'projectileBirths' | 'bloodBirths' | 'gold'> = {},supplierReview?:Parameters<typeof captureAuthorityReferenceUniverse>[1]) {
    if (!this.referenceInitial) throw new Error('Initial object-reference allocations are unavailable')
    return captureAuthorityReferenceUniverse({initial: this.referenceInitial, ...options,
      ...(this.npcBirths ? {npcBirths: this.npcBirths} : {}), ...(this.itemBirths ? {itemBirths: this.itemBirths} : {}),
      ...(this.projectileBirths ? {projectileBirths: this.projectileBirths} : {}),
      ...(this.bloodBirths ? {bloodBirths: this.bloodBirths} : {}),
      ...(this.containerBirths ? {containerBirths: this.containerBirths} : {}), ...(this.gold ? {gold: this.gold} : {})},supplierReview)
  }

  private campaignServices(): Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'> {
    const character = (id: string, draft: import('../../shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      if (!this.originalCampaign || !this.originalSocial || id !== this.player.id || this.stopped) throw new Error('Original campaign character is unavailable')
      return this.originalSocial.campaignPrimaryStats(draft)
    }
    return {
      dateTime: draft => { if (!this.calendar) throw new Error('Original campaign calendar is unavailable'); return this.calendar.dateTimeAt(draft.gameClockMs()) },
      awardQuestExperience: (id, questId, amount, completed, draft) => {
        character(id, draft)
        if (!this.combat.alive(id) || this.player.combatLife === 'dead' || this.originalCampaign!.definition.quests.find(quest => quest.id === questId)?.experience !== amount) throw new Error('Unreviewed original quest XP death or reward policy')
        // The captured neutral PC has no XP modifier op in its reviewed
        // source effect. Reward difficulty was fixed when content loaded.
        this.progression.stageOriginalQuestAwards(draft, [questId], completed)
      },
      adjustAlignment: (id, before, delta, draft) => {
        character(id, draft)
        return this.originalSocial!.adjustCampaignAlignment(id, before, delta, draft)
      },
      effectiveBasicSkill: (id, skill, packed, draft) => {
        if (!this.originalCampaignContent || this.originalCampaignContent.contentIdentity !== this.originalCampaign?.definition.contentIdentity) throw new Error('Original campaign source binding changed')
        return originalCampaignBasicSkill(this.originalCampaignContent, id, skill, packed, character(id, draft))
      },
      trainingChanged: (id, _skill, draft) => {
        // Both the content loader and the live social profile require source
        // background0. Native Educator propagation runs only for background51.
        character(id, draft)
      },
      notify: (notification, draft) => {
        character(notification.playerId, draft)
        draft.enlist({ apply() {}, rollback() {}, publish: () => {
          this.scriptEffects.push({ type: 'message', text: notification.kind === 'quest' ? 'Quest journal updated.' : 'World map updated.', targetId: notification.playerId })
        } })
      },
    }
  }

  private campaignService(): ScriptCampaign {
    const campaign = this.originalCampaign
    if (!campaign) throw new Error('Original campaign is unavailable')
    const host: OriginalCampaignHost = { ...this.campaignServices(),
      reaction: () => { throw new Error('Quest-giver reaction requires its social draft') },
      adjustReaction: () => { throw new Error('Quest-giver reaction requires its social draft') },
    }
    return {
      queueNewspaper: (article, priority, draft) => campaign.queueNewspaper(article, priority, draft),
      markMapLocation:(id,area,draft)=>{
        //4CAFD0/4CAF50: null and noncontrolled targets do nothing in the native
        // singleplayer branch. This authoritative world owns one controlled PC;
        // future multi-client worlds must bind their actual player-area owner.
        if(id!==this.player.id)return
        if(this.stopped||this.originalCampaign!==campaign||this.world.entityManager.entities.get(this.player.id)!==this.player)throw new Error('Original map discovery lost its actual controlled PC')
        readAuthorityResourceActor(this.resources,this.player,draft)
        campaign.revealArea(id,area,draft,host)
      },
      storyState: draft => campaign.storyState(draft), advanceStory: (value, draft) => campaign.advanceStory(value, draft),
      questState: (id, quest, draft) => campaign.questState(id, quest, draft),
      advanceQuest: (id, quest, state, draft) => { campaign.advanceQuest(id, quest, state, null, draft, host) },
      setQuestState: (id, quest, state, draft, invocation) => {
        if (!this.originalSocial || id !== this.player.id) throw new Error('Original script global/non-PC quest writes are unavailable')
        const giverId=invocation.attacheeId??null,giver=giverId===null?null:this.scripts.engine.host.getObject(giverId,draft)
        if(giverId!==null&&(!giver||typeof giver.type!=='string'))throw new Error('Original script quest attachee is unavailable')
        //4C4E60 may receive an item attachee.4C0D00's non-NPC reaction and
        //4C0DE0's NPC-only write leave no giver effect for it. Keep the real
        //NPC path's social/reaction proof; non-NPC attachees grant none.
        this.originalSocial.advanceScriptQuest(id, quest, state, giver?.type==='Npc'?giver.id:null, draft)
      },
      grantFatePoint: (id, draft) => {
        if (!this.originalSocial || id !== this.player.id || this.stopped) throw new Error('Original script Fate character is unavailable')
        this.originalSocial.readReviewedFatePoints(draft)
        this.progression.stageOriginalFatePoint(draft)
      },
      knowsRumor: (id, rumor, draft) => campaign.knowsRumor(id, rumor, draft), learnRumor: (id, rumor, draft) => campaign.learnRumor(id, rumor, draft, host),
      areaKnown: (id, area, draft) => campaign.areaKnown(id, area, draft), revealArea: (id, area, draft) => campaign.revealArea(id, area, draft, host),
      skillTraining: (id, skill, draft) => campaign.skillTraining(id, skill, draft), train: (id, skill, tier, draft) => { campaign.train(id, skill, tier, draft, host) },
    }
  }
  /** Original Near runs one candidate-aware permission query. Its ordinary
   * veto effects commit; opening remains the later movement action. */
  private originalNearPortalPermission(actor: AuthorityEntity, portal: AuthorityEntity, rotation: number): OriginalNearPortalPermission {
    if (!this.originalPortals?.supports(portal.sourcePath)) return 'unsupported'
    const hadUnlock = !!this.scripts.engine.peekBinding(`${portal.sourcePath}#3`)?.scriptId
    let prepared: ReturnType<OriginalPortalActions['preparePermission']> | undefined
    try {
      prepared = this.originalPortals.preparePermission(actor, portal, rotation)
      prepared.transaction.commit()
    } catch (error) {
      prepared?.transaction.rollback()
      throw new OriginalNearUnsupportedError(portal.sourcePath, `Unlock permission failed: ${errorMessage(error)}`)
    }
    // Delivery failures occur after commit and cannot undo or replay Unlock.
    try {
      prepared.transaction.flushEffects(); this.assertSourceUsePublication(prepared.transaction)
      if (hadUnlock || prepared.transaction.objectWrites.length) {
        this.aiActionsChanged = true; this.invalidateConversations()
      }
      this.assertSourceUsePublication(prepared.transaction)
    } catch (error) {
      if (this.options.pcMotion) throw this.sourceUsePublicationFault(error)
      throw error
    }
    return prepared.result === 0 ? 'allow' : 'deny'
  }
  private preparePartyDraft(party: PartySnapshot, draft: ScriptTransactionDraft, orders: readonly OriginalFollowerOrder[] = []): readonly PreparedScriptParticipant[] {
    if (this.partyDrafts.has(draft)) throw new Error('Party effects already prepared in this draft')
    const state: PartyAiDraft = { party: structuredClone(party), orders: structuredClone(orders), relocations: [] }
    this.partyDrafts.set(draft, state)
    return [{ apply() { if (!state.prepared) throw new Error('Party AI draft was not sealed'); state.prepared.apply() },
      rollback() { state.prepared?.rollback() } }]
  }
  private finalizePartyDraft(draft: ScriptTransactionDraft): void {
    const state = this.partyDrafts.get(draft)
    if (state && this.gold?.hasPendingRegistrations(draft)) throw Object.assign(new Error('Gold creation and party AI changes in one draft require a coordinated registration policy'), { code: 'UNSUPPORTED_OPERATION' })
    if (state) {
      state.prepared = AuthorityAi.prepareWorldFollowers(this.ais, state.party, this.scripts.clockMs, state.relocations, state.orders)
      this.appendSpatialMoves(draft, state.prepared.movementOperations)
    }
  }
  private appendSpatialMoves(draft: ScriptTransactionDraft, operations: readonly AuthoritySpatialMove[]): void {
    if (operations.length) this.spatialMoves.set(draft, Object.freeze([...(this.spatialMoves.get(draft) ?? []), ...operations]))
  }
  private preparePartyTravel(map: AuthorityMap, point: Position, off: Readonly<Record<string, boolean>>, draft?: ScriptTransactionDraft): PreparedScriptParticipant {
    // A suppressed request under a reserved native JMP never reaches placement;
    // its unrelated item effects retain their ordinary script transaction.
    if (draft && this.ownership.hasPendingItemLifecycle(draft)) throw new Error('Teleport and item destruction in one script transaction require a reviewed placement policy')
    const pending = draft ? this.partyDrafts.get(draft) : undefined
    const party = pending?.party ?? this.originalSocial?.party.snapshot()
    const ids = party ? travellingFollowers(party, ACTOR_ID) : []
    const entities = new Map(authorityEntities(this.map).map(entity => [entity.sourcePath, entity]))
    const excluded = new Set(ids)
    const candidateMaps = new Map<string, AuthorityMap | null>(ids.map(id => [id, null]))
    for (const id of ids) {
      const entity = entities.get(id)
      if (!entity || entity.map !== this.map || entity.base.type !== 'Npc' || (this.combat.has(id) && !this.combat.isConscious(id))) throw new Error('Party member cannot use this travel transition')
    }
    const doors = new Map([...this.doors.states].map(([id, state]) => [id, state.open]))
    const pendingOff = { ...Object.fromEntries(authorityEntities(this.map).map(entity => [entity.sourcePath, entity.scriptOff ?? entity.base.flags.has('Off')])), ...off }
    const arrivals = partyArrivalPositions(point, ids, target =>
      this.checkpointLocationBlocked(...target, doors, pendingOff, new Map(), undefined, {}, map, candidateMaps) ||
      this.ais.get(map.id!)!.isReserved(target, undefined, excluded))
    const relocations = [...arrivals].map(([id, location]) => ({ id, mapId: map.id!, location }))
    const placements: PartyPlacementRow[] = [{ entity: this.player, destination: map, position: point },
      ...relocations.map(row => ({ entity: entities.get(row.id)!, destination: map, position: row.location }))].map(row => {
        const sourceOffset = this.ais.get(row.entity.map.id!)?.originalScreenOffset(row.entity.sourcePath)
        return sourceOffset ? {...row, sourceOffset} : row
      })
    const placement = preparePartyPlacement(placements)
    if (draft) this.appendSpatialMoves(draft, placement.movementOperations)
    const activation = this.prepareActivation(map)
    // The current host commits relocation and its destination-derived state
    // together. Native cross-map type32 timing and destination script/display
    // delegates remain separate; checkpoint placement must not discover cells.
    const positionState = prepareAuthorityRelocationState(placements, {player: this.player,
      terrain: this.positionTerrain, townmaps: this.townmaps})
    // Social effects enlist one AI participant. Seal it after the teleport
    // contributes its relocations, rather than preparing conflicting registries.
    if (pending) pending.relocations = relocations
    const ai = !pending && party ? AuthorityAi.prepareWorldFollowers(this.ais, party, this.scripts.clockMs, relocations) : undefined
    if (draft && ai) this.appendSpatialMoves(draft, ai.movementOperations)
    let references: PreparedAuthoritySpatialMoves | undefined
    if (!draft && this.liveReferences) {
      const universe = this.captureReferenceUniverse()
      try {
        const registry = this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
          pendingReferences = this.liveReferences.prepareUniverse(registry, universe)
        try {
          const operations = [...placement.movementOperations, ...(ai?.movementOperations ?? [])].map(movement => ({kind: 'move' as const, movement}))
          references = this.prepareReferenceWorldCommit(pendingReferences, registry, {operations,
            ...(this.spatialJournal ? {links: this.spatialJournal.prepare(operations, {allocations: pendingReferences.allocations, registry})} : {})})
        }
        catch (error) {pendingReferences.discard(); throw error}
      }
      catch (error) {universe.dispose(); throw error}
    }
    let applied = false, finished = false
    let referencesStarted = false
    return { rollbackBarrier: true, apply() {
      if (applied || finished) throw new Error('Stale or replayed party travel transaction')
      try { references?.preflightApply(); placement.apply(); activation.apply(); positionState.apply(); ai?.apply(); referencesStarted = !!references; references?.apply(); applied = true }
      catch (error) {
        finished = true
        if (referencesStarted) {references!.preflightRollback(); references!.rollback(); referencesStarted = false}
        references?.discard()
        // A retained destination-state cleanup fault must stop physical undo;
        // moving the actors back would invalidate those participants' guards.
        positionState.preflightRollback?.()
        ai?.rollback(); positionState.rollback(); activation.rollback(); placement.rollback(); throw error
      }
    }, preflightRollback() {
      if (referencesStarted) references!.preflightRollback()
      // A failed apply may retain a sticky child-cleanup fault even though the
      // wrapper never reached applied=true. Preserve that barrier on retries.
      positionState.preflightRollback?.()
    }, rollback() {
      if (referencesStarted) {references!.preflightRollback(); references!.rollback(); referencesStarted = false}
      positionState.preflightRollback?.()
      if (!applied) { finished = true; return }
      ai?.rollback(); positionState.rollback(); activation.rollback(); placement.rollback(); applied = false; finished = true
    }, publish() {
      if (!applied || finished) throw new Error('Party travel is not committed')
      references?.publish(); finished = true
    }, discard() {references?.discard(); positionState.discard?.()} }
  }
  private invalidateConversations(socket?: object) {
    this.conversations?.invalidate(socket)
    const dialogue = this.originalConversations?.invalidate(socket) ?? false
    return (this.merchants?.invalidate(socket) ?? false) || dialogue
  }

  #currentDialogueConnection(socket:Socket,connection:{readonly id:string;sequence:number}):boolean {
    return !this.stopped&&this.#authenticatedDialogueOwners.has(socket)&&this.#dialogueConnections.get(socket)===connection&&
      socket.connected&&socket.data.joined===true&&socket.data.role==='owner'&&this.io?.sockets.sockets.get(socket.id)===socket
  }
  #publishScriptedDialogues(delivered:readonly Socket[]):void {
    for(const pending of this.#pendingScriptedDialogues.splice(0)){
      const {socket,connection,owner,page}=pending
      if(!delivered.includes(socket)||!this.#currentDialogueConnection(socket,connection)||this.world!==pending.world||this.map!==pending.map||this.scripts!==pending.scripts||this.player!==pending.actor||this.originalConversations!==owner||this.scriptEpoch!==pending.scriptEpoch||this.mapEpoch!==pending.mapEpoch||
        !OriginalConversations.prototype.ownsScriptedPage.call(owner,socket,pending.actor,page))continue
      owner.recordRevision(this.mutationRevision)
      const event:ScriptedConversationEvent={version:PROTOCOL_VERSION,connectionId:connection.id,sequence:++connection.sequence,
        actorId:ACTOR_ID,mapId:this.mapId,...(this.travel?{mapEpoch:this.mapEpoch}:{}),scriptEpoch:this.scriptEpoch,revision:this.revision,
        result:{...page,journal:this.conversations.journal(),character:this.characterView()}}
      // The exact recipient's snapshot was enqueued above. No room/broadcast,
      // replay after reconnect, or public snapshot field carries this page.
      try{socket.emit('authority:scripted-conversation',event)}catch{this.retireNativeItemAudience(socket)}
    }
  }

  private itemSpellRetirementNotification(): () => void {
    // Closing original dialogue opens a Script transaction. Publication may
    // only queue that work; publish() drains it after flushEffects has returned.
    return () => { this.#itemSpellRetirementPending = true }
  }

  private companionsFor(ai: AuthorityAi) {
    return new AuthorityCompanions(ai, this.player, { paused: () => this.paused,
      blocked: id => this.activeConversation?.targetId === id ? 'Finish the conversation before giving orders' :
        !this.scripts.canRunAi(id) ? 'This companion is controlled by a game script' : null })
  }
  #npcHealingEpochWrites(mapEpoch:number,scriptEpoch:number):OwnWrite[] {
    const cohort=this.#npcHealingEpochs
    if(!this.#npcHealingQueue){if(cohort)throw new Error('Unbound healing epoch cohort');return []}
    if(!cohort||cohort.mapEpoch!==this.mapEpoch||cohort.scriptEpoch!==this.scriptEpoch)
      throw new Error('Healing epoch cohort changed before activation')
    return [[cohort,'mapEpoch',mapEpoch],[cohort,'scriptEpoch',scriptEpoch]]
  }

  private prepareActivation(map: AuthorityMap): Transaction {
    if(this.#npcHealingQueue&&map!==this.map)throw new Error('Standalone healing profile does not support map travel')
    if (this.options.pcMotion) throw new Error('Controlled source PC Walk does not support map activation or travel')
    const ai = this.ais.get(map.id!)!, aiDoors = this.aiDoorServices.get(map.id!)!
    if (!ai || !aiDoors || !this.map.authorityWorld) throw new Error('Destination world services are absent')
    return prepareOwnWrites([[this.map.authorityWorld, 'activeMap', map], [this, 'map', map], [this, 'mapId', map.id],
      [this, 'ai', ai], [this, 'aiDoors', aiDoors], [this, 'companions', this.companionsFor(ai)],
      [this, 'mapEpoch', this.mapEpoch + 1], [this, 'scriptEpoch', this.scriptEpoch + 1],
      ...this.#npcHealingEpochWrites(this.mapEpoch+1,this.scriptEpoch+1),
      [this, 'scriptSequence', 0], [this, 'scriptEffects', []],
      [this, 'lastCommand', this.movement ? { ...this.lastCommand, id: this.movement.commandId, status: 'interrupted',
        code: 'MAP_CHANGED', message: 'World travel interrupted the previous approach' } : this.lastCommand], [this, 'movement', null]])
  }

  async start() {
    if (this.started || this.stopped) throw new Error('Authority server cannot be started twice')
    try {
      await this.loadWorld()
      this.assertWorldLoading()
      this.httpServer = http.createServer((_request, response) => {
        try{if(this.soundSchemes?.serve(_request,response))return}catch{response.writeHead(500);response.end();return}
        response.writeHead(404, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
        response.end('Not found\n')
      })
      this.io = new Server(this.httpServer, { serveClient: false, maxHttpBufferSize: 4096, pingTimeout:AUTHORITY_HEARTBEAT_TIMEOUT_MS,
        transports: ['websocket', 'polling'] })
      this.io.use((socket, next) => {
        let code
        const auth = socket.handshake.auth
        if (auth?.version !== PROTOCOL_VERSION) code = 'VERSION_MISMATCH'
        else if (tokenMatches(auth.token, this.ownerToken)) {socket.data.role = 'owner';this.#authenticatedDialogueOwners.add(socket)}
        else if (tokenMatches(auth.token, this.observerToken)) socket.data.role = 'observer'
        else code = 'UNAUTHORIZED'
        if (code) {
          const error = Object.assign(new Error(code === 'UNAUTHORIZED' ? 'Invalid local session token' : 'Unsupported authority protocol version'), { data: { code } })
          return next(error)
        }
        next()
      })
      this.io.on('connection', socket => this.onConnection(socket))
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => { this.httpServer.off('error', failed); this.startupAbort.signal.removeEventListener('abort', cancelled) }
        const failed = (error: Error) => { cleanup(); reject(error) }
        const cancelled = () => failed(new Error('Authority listener startup was cancelled'))
        this.httpServer.once('error', failed)
        this.startupAbort.signal.addEventListener('abort', cancelled, { once: true })
        if (this.startupAbort.signal.aborted) return cancelled()
        this.httpServer.listen({ port: this.options.port, host: '127.0.0.1', signal: this.startupAbort.signal }, () => { cleanup(); resolve() })
      })
      this.assertWorldLoading()
      this.started = true
      this.revision++
      this.mutationRevision = this.revision
      this.scriptTickAt = performance.now()
      this.timer = setInterval(() => {void this.advanceSimulationAsync(performance.now()).catch(error=>{
        console.error('Authoritative frame halted:',authorityFaultReasons(error));void this.stop()
      })}, this.options.tickMs)
      if (this.options.pcMotion) console.info(this.#nativeCombatPolicy ?
        'Experimental native combat: declared Source actors, native PC actions and paused action checkpoints' :
        'Experimental source PC motion: Walk/Run; Walk interaction approaches; generator births enabled; retained AI active; paused centered-idle Save/Load')
      const port = (this.httpServer.address() as AddressInfo).port
      return { host: '127.0.0.1', port, url: `http://127.0.0.1:${port}`,
        version: PROTOCOL_VERSION, mapId: this.mapId,
        ownerToken: this.ownerToken, observerToken: this.observerToken }
    } catch (error) {
      await this.stop()
      throw error
    }
  }

  /** Retire only this connection. Clearing disclosure history is safe
   * after joined=false: these rows can never be sent on the old live timeline. */
  private retireNativeItemAudience(socket: Socket, rejectJoin?: () => void): void {
    this.#dialogueConnections.delete(socket)
    socket.data.joined = false
    this.merchants?.retire(socket)
    this.nativeItemAudiences.get(socket)?.clear()
    this.nativeItemAudiences.delete(socket)
    this.nativeContainerAudiences.get(socket)?.clear()
    this.nativeContainerAudiences.delete(socket)
    this.nativeBloodAudiences.get(socket)?.clear(); this.nativeBloodAudiences.delete(socket)
    // The rejection is queued before transport teardown; its own synchronous
    // enqueue failure cannot prevent retiring the failed connection.
    try { rejectJoin?.() } catch { /* connection-local acknowledgement failure */ }
    try { socket.disconnect(true) } catch { /* connection-local transport teardown failure */ }
  }

  onConnection(socket: Socket) {
    if(socket.data.role==='owner')this.soundOwners.add(socket)
    socket.data.joined = false
    socket.on('disconnect', () => {
      this.#dialogueConnections.delete(socket)
      this.#authenticatedDialogueOwners.delete(socket)
      this.soundOwners.delete(socket)
      this.merchants?.retire(socket)
      try { this.invalidateConversations(socket) }
      finally {
        this.nativeItemAudiences.get(socket)?.clear(); this.nativeItemAudiences.delete(socket)
        this.nativeContainerAudiences.get(socket)?.clear(); this.nativeContainerAudiences.delete(socket)
        this.nativeBloodAudiences.get(socket)?.clear(); this.nativeBloodAudiences.delete(socket)
      }
    })
    socket.on('authority:join', (request: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return
      if (this.stopped || !this.player) {
        acknowledge(this.reject(null, 'SERVER_STOPPED', 'Authoritative server is stopping'))
        return
      }
      if (!record(request) || request.version !== PROTOCOL_VERSION) {
        acknowledge(this.reject(null, 'VERSION_MISMATCH', 'Unsupported authority protocol version'))
        return
      }
      this.#dialogueConnections.delete(socket)
      this.merchants?.retire(socket)
      try { this.invalidateConversations(socket) }
      catch (error) { acknowledge(this.reject(null, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error))); return }
      let snapshot: ReturnType<AuthorityServer['getSnapshot']>
      try { snapshot = this.getSnapshot(socket) }
      catch (error) {
        if (!(error instanceof NativeItemAudienceLimitError) && !(error instanceof NativeContainerAudienceLimitError) && !(error instanceof NativeBloodAudienceLimitError)) throw error
        this.retireNativeItemAudience(socket, () => acknowledge(this.reject(null, error.code,
          'This connection exceeded its native object identity budget')))
        return
      }
      socket.data.joined = true
      try {
        const connection=this.#authenticatedDialogueOwners.has(socket)&&this.io.sockets.sockets.get(socket.id)===socket?{id:randomBytes(16).toString('hex'),sequence:0}:undefined
        if(connection)this.#dialogueConnections.set(socket,connection)
        socket.join('authority:joined')
        if (socket.data.role === 'owner') socket.join('authority:owner')
        acknowledge({ ok: true, version: PROTOCOL_VERSION, role: socket.data.role,
          mapId: this.mapId, actorId: ACTOR_ID, nextCommandId: this.lastCommandId + 1, snapshot,
          ...(connection?{conversationConnectionId:connection.id}:{}) })
      } catch { this.retireNativeItemAudience(socket) }
    })
    socket.on('authority:command', async (command: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return
      let result
      try { result = await this.command(socket, command) }
      catch (error) {
        console.error('Authority command failed:', errorMessage(error))
        result = this.reject(record(command) ? command.id : undefined, 'INTERNAL_ERROR', 'Host could not process command')
      }
      acknowledge(result)
    })
  }

  reject(id: unknown, code: string, message: string) {
    return { ok: false, version: PROTOCOL_VERSION,
      id: integer(id) && id > 0 ? id : null,
      code, message, reason: message, revision: this.revision }
  }

  command(socket: CommandSocket, input: unknown) {
    // Reauthenticate in dispatchCommand after the current frame completes.
    // No mutation command may split a Source clock from its remaining lanes.
    if(this.#cooperativeFrame.busy)return this.#deferredCommand(socket,input)
    return this.#commandNow(socket,input)
  }
  async #deferredCommand(socket:CommandSocket,input:unknown) {
    while(this.#cooperativeFrame.busy)await this.#cooperativeFrame.whenIdle()
    return this.#commandNow(socket,input)
  }
  #commandNow(socket:CommandSocket,input:unknown) {
    const result = this.dispatchCommand(socket, input)
    const stamp = <T extends object>(value: T) => {
      if (this.options.pcMotion) try {this.assertHealthyWorld()} catch (error) {
        // Private action services may retain a committed result while reporting
        // delivery faults. Never turn a sticky source-world failure into an ACK.
        void this.stop()
        return this.reject(record(input) ? input.id : undefined,
          errorCode(this.worldFault) === 'USE_COMMITTED' ? 'USE_COMMITTED' : 'WORLD_FAILED', errorMessage(error))
      }
      return this.travel ? { ...value, mapId: this.mapId, mapEpoch: this.mapEpoch } : value
    }
    return result instanceof Promise ? result.then(value => stamp(value)) : stamp(result)
  }

  private dispatchCommand(socket: CommandSocket, input: unknown) {
    const raw = record(input) ? input : {}
    if (this.stopped) return this.reject(raw.id, 'SERVER_STOPPED', 'The local server has stopped')
    if (!socket.data.joined) return this.reject(raw.id, 'NOT_JOINED', 'Join the local session before submitting a command')
    if (!record(input) || raw.version !== PROTOCOL_VERSION) return this.reject(raw.id, 'VERSION_MISMATCH', 'Unsupported authority protocol version')
    if (socket.data.role !== 'owner' || raw.actorId !== ACTOR_ID) {
      return this.reject(raw.id, 'FORBIDDEN', 'This session cannot control that actor')
    }
    const travel = raw.type === 'travel'
    const move = raw.type === 'move'
    const use = raw.type === 'use'
    const itemUse = raw.type === 'use-item'
    const inspect = raw.type === 'inspect'
    const examine = raw.type === 'examine'
    const take = raw.type === 'take'
    const put = raw.type === 'put'
    const takeAll = raw.type === 'take-all'
    const transfer = take || put || takeAll
    const drop = raw.type === 'drop', pickup = raw.type === 'pickup', groundTransfer = drop || pickup
    const companions = raw.type === 'companions', companionOrder = raw.type === 'companion-order'
    const inventory = raw.type === 'inventory'
    const talk = raw.type === 'talk', reply = raw.type === 'reply', closeConversation = raw.type === 'close-conversation', closeMerchant = raw.type === 'close-merchant', buyMerchant = raw.type === 'buy-merchant', sellMerchant = raw.type === 'sell-merchant', journal = raw.type === 'journal'
    const townmap = raw.type === 'townmap'
    const schematics=raw.type==='schematics',craft=raw.type==='craft'
    const character = raw.type === 'character'||schematics
    const creation = raw.type === 'creation', previewCharacter = raw.type === 'preview-character', createCharacter = raw.type === 'create-character'
    const creationIntention = creation || previewCharacter || createCharacter
    const purchase = raw.type === 'buy-attribute' || raw.type === 'buy-skill'||raw.type==='learn-discipline'||craft
    const equip = raw.type === 'equip', unequip = raw.type === 'unequip', combatMode = raw.type === 'combat-mode'
    const equipment = equip || unequip || combatMode
    const combat = raw.type === 'combat', attack = raw.type === 'attack', cancelAttack = raw.type === 'cancel-attack', combatAction = attack || cancelAttack
    const sourceCombatLifetime=!!(this.options.pcMotion&&this.sourceSpellWorld&&(combatMode||combatAction&&this.#nativeCombatRuntime))
    const checkpoint = raw.type === 'save' || raw.type === 'load'
    const pause = raw.type === 'pause' || raw.type === 'resume'
    const allowed = ['version', 'id', 'actorId', 'type', ...(this.travel ? ['mapEpoch'] : []), ...(itemUse ? ['itemId', 'targetId', 'expectedRevision', 'scriptEpoch'] : examine ? ['targetId', 'scriptEpoch'] : townmap ? (Object.hasOwn(raw, 'townmapId') ? ['townmapId'] : []) : travel ? ['targetId', 'expectedRevision'] : attack ? ['targetId', 'expectedRevision', ...(sourceCombatLifetime?['scriptEpoch']:[])] : cancelAttack ? ['expectedRevision', ...(sourceCombatLifetime?['scriptEpoch']:[])] : equip ? ['itemId', 'slot', 'expectedRevision'] : unequip ? ['slot', 'expectedRevision'] : combatMode ? ['enabled', 'expectedRevision', ...(sourceCombatLifetime?['scriptEpoch']:[])] : companionOrder ? ['targetId', 'order', 'expectedRevision'] : move ? ['target', ...(Object.hasOwn(raw,'runRequested')?['runRequested']:[])] : drop ? ['itemId', 'expectedRevision', ...(Object.hasOwn(raw, 'quantity') ? ['quantity'] : [])] : pickup ? ['targetId', 'expectedRevision'] : takeAll ? ['targetId', 'expectedRevision'] :
      transfer ? ['targetId', 'itemId', 'expectedRevision'] :
      buyMerchant || sellMerchant ? ['targetId', 'sessionId', 'offerId', 'expectedRevision'] : closeMerchant ? ['targetId', 'sessionId'] : closeConversation ? ['targetId', 'conversationId'] : reply ? ['targetId', 'conversationId', 'optionId', 'expectedRevision'] : craft ? ['schematicId','expectedRevision','scriptEpoch'] : purchase ? [raw.type === 'buy-skill' ? 'skillId' :raw.type==='learn-discipline'?'disciplineId': 'statId', 'expectedRevision'] : createCharacter ? ['build', 'expectedRevision'] : previewCharacter ? ['build'] : use || inspect || talk ? ['targetId'] : [])]
    if ((!creationIntention && !travel && !move && !use && !itemUse && !inspect && !examine && !transfer && !groundTransfer && !inventory && !checkpoint && !pause && !talk && !reply && !closeConversation && !closeMerchant && !buyMerchant && !sellMerchant && !journal && !townmap && !character && !purchase && !companions && !companionOrder && !equipment && !combat && !combatAction) || !integer(raw.id) || raw.id < 1 ||
        (itemUse && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024 || typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024 ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0 || !integer(raw.scriptEpoch) || raw.scriptEpoch < 1)) ||
        (examine && ((!integer(raw.scriptEpoch) || raw.scriptEpoch < 1) || raw.targetId !== null && (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024))) ||
        (townmap && Object.hasOwn(raw, 'townmapId') && (!integer(raw.townmapId) || raw.townmapId === 0 || raw.townmapId < -0x80000000 || raw.townmapId > 0x7fffffff)) ||
        (move && (!Array.isArray(raw.target) || raw.target.length !== 2 ||
          !raw.target.every(Number.isSafeInteger) || Object.hasOwn(raw,'runRequested')&&typeof raw.runRequested!=='boolean')) ||
        ((travel || use || inspect || transfer || pickup || talk || reply || closeConversation || closeMerchant || buyMerchant || sellMerchant || companionOrder || attack) && (typeof raw.targetId !== 'string' || !raw.targetId || raw.targetId.length > 1024)) ||
        ((closeMerchant || buyMerchant || sellMerchant) && (typeof raw.sessionId !== 'string' || !/^[a-f0-9]{32}:[1-9]\d*$/.test(raw.sessionId) || raw.sessionId.length > 128)) ||
        ((buyMerchant || sellMerchant) && (typeof raw.offerId !== 'string' || !/^[a-f0-9]{32}$/.test(raw.offerId) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (closeConversation && (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128)) ||
        (reply && (typeof raw.conversationId !== 'string' || !raw.conversationId || raw.conversationId.length > 128 ||
          typeof raw.optionId !== 'string' || !raw.optionId || raw.optionId.length > 128 ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (companionOrder && (!COMPANION_ORDERS.some(order => order === raw.order) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (craft&&(!integer(raw.schematicId)||raw.schematicId<2000||raw.schematicId>=6000||!integer(raw.expectedRevision)||raw.expectedRevision<0||!integer(raw.scriptEpoch)||raw.scriptEpoch<1)) ||
        (purchase && !craft && (!(raw.type === 'buy-skill' ? isCharacterSkillId(raw.skillId) :raw.type==='learn-discipline'?isTechnicalDisciplineId(raw.disciplineId): ATTRIBUTE_IDS.some(id => id === raw.statId)) || !integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (createCharacter && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        ((travel || equipment || combatAction) && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (sourceCombatLifetime&&(!integer(raw.scriptEpoch)||raw.scriptEpoch<1)) ||
        ((equip || unequip) && !isEquipmentSlot(raw.slot)) ||
        (equip && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (combatMode && typeof raw.enabled !== 'boolean') ||
        (drop && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
        (drop && Object.hasOwn(raw, 'quantity') && (!integer(raw.quantity) || raw.quantity < 1 || raw.quantity > 0x7fffffff)) ||
        (groundTransfer && (!integer(raw.expectedRevision) || raw.expectedRevision < 0)) ||
        (transfer && ((!takeAll && (typeof raw.itemId !== 'string' || !raw.itemId || raw.itemId.length > 1024)) ||
          !integer(raw.expectedRevision) || raw.expectedRevision < 0)) || (this.travel && (!integer(raw.mapEpoch) || raw.mapEpoch < 1)) || !exactKeys(raw, allowed)) {
      return this.reject(raw.id, 'INVALID_COMMAND', 'Expected a supported intention with a positive integer id and its exact fields')
    }
    // The exact intention-specific fields above have now been validated.
    const command = raw as unknown as Command
    if (command.id <= this.lastCommandId) return this.reject(command.id, 'REPLAYED_COMMAND', 'Command id has already been consumed')
    this.lastCommandId = command.id
    if (this.travel && command.mapEpoch !== this.mapEpoch) return this.reject(command.id, 'STALE_MAP', 'The active map changed; use the current map snapshot')
    if (examine && (command as ExamineCommand).scriptEpoch !== this.scriptEpoch) return this.reject(command.id, 'STALE_SCRIPT_EPOCH', 'The world was restored; select the object again')
    if (itemUse && (command as ItemUseCommand).scriptEpoch !== this.scriptEpoch) return this.reject(command.id, 'STALE_SCRIPT_EPOCH', 'The world was restored; refresh inventory before using an item')
    if(sourceCombatLifetime&&(command as CombatCommand).scriptEpoch!==this.scriptEpoch)return this.reject(command.id,'STALE_SCRIPT_EPOCH','The world was restored; refresh combat before issuing another intention')
    if(craft&&(command as CraftCommand).scriptEpoch!==this.scriptEpoch)return this.reject(command.id,'STALE_SCRIPT_EPOCH','The world was restored; refresh schematics before crafting')
    if(craft&&!this.currentRevision((command as CraftCommand).expectedRevision))return this.reject(command.id,'STALE_REVISION','Refresh schematics before combining items')
    if (this.checkpointBusy) return this.reject(command.id, 'BUSY', 'A checkpoint operation is already in progress')
    try {this.assertHealthyWorld()} catch (error) {return this.reject(command.id, 'WORLD_FAILED', errorMessage(error))}
    if (examine && (command as ExamineCommand).targetId === null) return this.examineObject(command as ExamineCommand)
    if (this.options.pcMotion && !((itemUse || combatMode || combatAction&&this.#nativeCombatRuntime) && this.sourceSpellWorld) && !move && !use && !inspect && !examine && !talk && !reply && !closeConversation && !closeMerchant &&
        !buyMerchant && !sellMerchant && !transfer && !groundTransfer && !inventory && !journal && !townmap && !character && !purchase && !companions && !combat && !pause && !checkpoint) {
      if (this.movement) return this.reject(command.id, 'BUSY', 'The actor is already moving')
      return this.reject(command.id, 'UNSUPPORTED_PC_MOTION_ACTION', 'This experimental source movement world supports Walk/Run, Walk interaction approaches, idle object/inventory/dialogue actions and skill advancement, paused idle Save/Load, idle in-range native Salve Use, read-only panes and pause; item approaches and other actions are unavailable')
    }
    if (closeMerchant) return this.closeMerchant(socket, command as CloseMerchantCommand)
    if (this.progression.creationRequired && !creationIntention && !character && command.type !== 'load') return this.reject(command.id, 'CREATION_REQUIRED', 'Create a character before entering the world')
    if (createCharacter && this.originalSpellCasting?.hasPending()) return this.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before changing character state')
    if (creationIntention) return this.characterCreation(command as CreationCommand | PlainCommand)
    if (pause) return this.setPausedAsync(command as PlainCommand)
    // This owned real-time cast retains one actor context until its queued
    // goal finishes. Keep equipment, skills, travel and other owner mutations
    // from invalidating that context between admission and Begin. Read-only
    // panes, pause and atomic checkpoints remain available. Object Examine
    // runs scripts and is an action; null-target pane clearing returned above.
    if (this.originalSpellCasting?.hasPending() && !checkpoint && !inventory && !journal && !townmap && !character && !companions && !combat) {
      return this.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before another action')
    }
    if (this.paused && !closeConversation && !checkpoint && !inventory && !journal && !townmap && !character && !companions && !combat) return this.reject(command.id, 'PAUSED', 'The local game is paused')
    if (this.movement && !townmap && !(this.movement.pendingAttack && (combat || cancelAttack))) return this.reject(command.id, 'BUSY', 'The actor is already moving')
    if(this.#nativeCombatRuntime&&this.sourceSpellWorld&&!move&&!checkpoint&&!inventory&&!journal&&!townmap&&!character&&!companions&&!combat&&readAuthorityOriginalSourcePcMoveStatus(this.sourceSpellWorld,this.player).length)
      return this.reject(command.id,'BUSY','The actor is already moving')
    if (!closeConversation && !checkpoint && !inventory && !journal && !townmap && !character && !companions && !combat && !combatAction && this.combat &&
      (!this.combat.canAct(ACTOR_ID) || this.combat.isBusy(ACTOR_ID))) return this.reject(command.id, 'COMBAT_BUSY', 'The actor cannot do that during this combat action')
    if (examine) return this.examineObject(command as ExamineCommand)
    // A successful mutation must also be projectable. Validate immutable gear
    // bindings before committing ownership, script, pose or companion changes;
    // equipment annotations in the private ACK must not fault after a transfer.
    if (!checkpoint && !inventory && !journal && !townmap && !character && !companions && !purchase) {
      try { this.equipment?.validateCurrent() }
      catch (failure) {
        // Existing inventory, lock and conversation validators retain their
        // own failure semantics when unrelated ownership/build data is bad.
        // A bound gear fault itself must fail before any mutation commits.
        const code = errorCode(failure)
        if (code !== undefined && code !== 'PROGRESSION_UNAVAILABLE') {
          return this.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Equipment content could not be safely verified')
        }
      }
    }
    // Original dialogue close can stage source effects and must succeed before
    // character/ownership/placement changes. Owned conversations retain their
    // turn on rejected intentions and are invalidated by successful mutations.
    if (!talk && !reply && !closeConversation && !buyMerchant && !sellMerchant && !character && !inventory && !journal && !townmap && !companions && !combat) {
      try { this.originalConversations?.invalidate(); this.merchants?.invalidate() }
      catch (error) { return this.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error)) }
    }
    if (checkpoint) return this.checkpoint(command as PlainCommand)
    if (buyMerchant) return this.buyMerchant(socket, command as BuyMerchantCommand)
    if (sellMerchant) return this.sellMerchant(socket, command as SellMerchantCommand)
    if (combat) return this.inspectCombat(command)
    if (combatAction) return this.changeCombat(command as CombatCommand)
    if (companions) return this.inspectCompanions(command)
    if (companionOrder) return this.orderCompanion(command as CompanionOrderCommand)
    if (inventory) return this.inspectInventory(command)
    if (journal) return this.inspectJournal(command)
    if (townmap) return this.inspectTownmap(command as TownmapCommand)
    if (character) return schematics?this.inspectSchematics(command):this.inspectCharacter(command)
    if (purchase) return command.type==='craft'?this.craftSchematic(command):command.type==='learn-discipline'?this.buyTechnical(command):command.type === 'buy-skill' ? this.buySkill(command) : this.buyAttribute(command as AttributeCommand)
    if (equipment) return this.changeEquipment(command as EquipmentCommand)
    if (itemUse) return this.useHeldItem(command as ItemUseCommand)
    if (talk || reply || closeConversation) return this.converse(socket, command as TargetCommand | ReplyCommand | CloseConversationCommand)
    if (groundTransfer) return this.transferGroundItem(command as GroundCommand)
    if (transfer) return this.transferItem(command as TransferCommand)
    if (inspect) return this.inspectContainer(command as TargetCommand)
    if (travel) return this.travelToExit(command as TravelCommand)
    if (use) return this.useTarget(command as TargetCommand)
    return this.beginMove(command, (command as MoveCommand).target)
  }

  private travelToExit(command: TravelCommand) {
    if (!this.travel || !this.currentRevision(command.expectedRevision)) return this.reject(command.id,
      this.travel ? 'STALE_REVISION' : 'TRAVEL_UNAVAILABLE', 'Refresh the active map before travelling')
    const exit = this.travel.target(command.targetId)
    if (!exit) return this.reject(command.id, 'UNKNOWN_TARGET', 'This exit is not on the active map')
    return this.beginMove(command, [...exit.location], exit.id)
  }
  private activateExit(id: string) {
    const exit = this.travel?.target(id)
    if (!exit) throw new Error('Exit is no longer on this map')
    const transaction = this.travel!.prepareExit(exit)
    try {transaction.apply()} catch (error) {transaction.discard?.(); throw error}
    try {transaction.publish?.()} finally {transaction.discard?.()}
    this.finishExit(id)
  }
  private finishExit(id: string) {
    this.invalidateConversations()
    this.lastCommand = { id: this.lastCommand?.id, type: this.lastCommand?.type, status: 'completed', result: { kind: 'travel', targetId: id } }
  }
  private beginMove(command: CommandBase, target: Position, pendingTravelId?: string) {
    if(this.#npcHealingQueue?.hasGoal())return this.reject(command.id,'BUSY','Wait until healing finishes before moving')
    const explicitRun=Object.hasOwn(command,'runRequested'),runRequested=explicitRun&&(command as MoveCommand).runRequested===true
    if(explicitRun&&!this.options.pcMotion)return this.reject(command.id,'UNSUPPORTED_PC_MOTION_ACTION','Run requests are unavailable in this world')
    if (this.options.pcMotion && pendingTravelId) return this.reject(command.id, 'UNSUPPORTED_PC_MOTION_ACTION', 'Source PC Walk does not support travel approaches')
    const [x, y] = target
    if (x < 0 || y < 0 || x >= this.map.width * Sector.Width || y >= this.map.height * Sector.Height) {
      return this.reject(command.id, 'OUT_OF_BOUNDS', 'Destination is outside the map')
    }
    const origin = this.player.base.location
    if(this.#nativeCombatRuntime&&this.sourceSpellWorld){
      // The original planner owns collision, including ignoring the moving
      // actor's own occupancy. The legacy grid can mark its current tile blocked.
      return this.beginSourcePcLocationMove(command,target,runRequested)
    }
    if (x === origin.x && y === origin.y) {
      if (pendingTravelId) {
        if (this.travel?.isOriginalExit(pendingTravelId)) return this.reject(command.id, 'TRAVEL_UNAVAILABLE',
          'Leave and re-enter this original jump tile; an unchanged position does not trigger it')
        try { this.activateExit(pendingTravelId) } catch (error) { return this.reject(command.id, 'TRAVEL_UNAVAILABLE', errorMessage(error)) }
      }
      const result = { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', path: [[x, y]] }
      this.lastCommand = { id: command.id, status: 'completed', ...(pendingTravelId ? { type: 'travel', targetId: pendingTravelId, result: { kind: 'travel', targetId: pendingTravelId } } : {}) }
      this.invalidateConversations()
      this.publish()
      return { ...result, revision: this.revision }
    }
    if (this.map.isTileBlocked(x, y)) return this.reject(command.id, 'BLOCKED', 'Destination is blocked, empty or unloaded')
    const path = this.map.pathFind.findPath(origin, new Location(x, y))
      .map((point): Position => [point.x, point.y])
    if (path.length < 2) return this.reject(command.id, 'NO_PATH', 'No walkable path reaches the destination')
    if (this.options.pcMotion) return this.beginNativeMovement(command, path, target, runRequested)
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now(), ...(pendingTravelId ? { pendingTravelId } : {}) }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, status: 'accepted', ...(pendingTravelId ? { type: 'travel', targetId: pendingTravelId } : {}) }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', path: path.map(point => [...point]), revision: this.revision }
  }

  /** Native4341C0/433C80 own the destination and original path bank. The ACK
   * contains only the accepted origin; later snapshots project actual poses. */
  private beginSourcePcLocationMove(command:CommandBase,target:Position,runRequested:boolean) {
    const world=this.sourceSpellWorld,origin=position(this.player)
    if(!world||!this.#nativeCombatRuntime||this.movement)return this.reject(command.id,'MOVEMENT_UNAVAILABLE','Native PC movement owners are unavailable')
    try {
      this.invalidateConversations()
      this.commitPcWalk((_owner,draft)=>{
        if(this.sourceSpellWorld!==world||!this.#nativeCombatRuntime)throw Error('Native PC movement world changed')
        if(requestAuthorityOriginalSourcePcMove(world,this.player,{low:target[1],high:target[0]},-1,runRequested,draft)!==1)
          throw Error('The native PC movement request was refused')
        const rows=readAuthorityOriginalSourcePcMoveStatus(world,this.player,draft)
        if(rows.length!==1)throw Error('Native PC movement requires its single actual common allocation')
        this.stagePcWalkRoute(draft,[[this,'sourcePcMoveCommand',Object.freeze({id:command.id,target:Object.freeze([...target]),key:rows[0]!.cell.key})],
          [this,'lastCommand',{id:command.id,status:'accepted'}]])
      },[])
    }catch(error){return this.reject(command.id,'MOVEMENT_UNAVAILABLE',errorMessage(error))}
    this.publish()
    return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'accepted',path:[origin],revision:this.revision}
  }
  private completeSourcePcLocationMove():void {
    const accepted=this.sourcePcMoveCommand,world=this.sourceSpellWorld
    if(!accepted||!world||readAuthorityOriginalSourcePcMoveStatus(world,this.player).some(row=>row.cell.key===accepted.key))return
    this.sourcePcMoveCommand=null
    if(this.lastCommand?.id!==accepted.id)return
    this.lastCommand=same(position(this.player),[...accepted.target])?{id:accepted.id,status:'completed'}:
      {id:accepted.id,status:'interrupted',code:'MOVEMENT_INTERRUPTED',message:'The native movement goal ended before reaching its destination'}
  }

  /** Trusted host route metadata is enlisted beside the semantic Motion/Aid
   * receipts. It grants no physical pose and rewinds if the common world fails. */
  private stagePcWalkRoute(draft: ScriptTransactionDraft, values: OwnWrite[]): void {
    const map = this.map, mapEpoch = this.mapEpoch, scriptEpoch = this.scriptEpoch, owner = this.pcMotionOwner,
      before = this.movement, replacement = values.find(([object,key]) => object === this && key === 'movement'),
      after = replacement ? replacement[2] as Movement | null : before
    const routes = [...new Set([before,after].filter((route): route is Movement => route !== null))].map(route => {
      if (!route.native || !Object.isFrozen(route.path) || route.path.length < 2 || route.path.length > PC_WALK_MAX_POINTS ||
          route.path.some(point => !Object.isFrozen(point) || !validPosition(point))) throw new Error('Source route metadata requires its immutable bounded native path')
      const descriptors = new Map(Reflect.ownKeys(route).map(key => [key,Object.getOwnPropertyDescriptor(route,key)!])),
        next = values.find(([object,key]) => object === route && key === 'index')
      return {route, descriptors, index: route.index, next: next ? next[2] : route.index}
    })
    const review = (installed: boolean) => {
      if (!owner || this.stopped || this.map !== map || this.mapEpoch !== mapEpoch || this.scriptEpoch !== scriptEpoch || this.pcMotionOwner !== owner ||
          this.movement !== (installed ? after : before)) throw new Error('Source PC route context changed before its metadata commit')
      for (const {route,descriptors,index,next} of routes) {
        if (Reflect.ownKeys(route).length !== descriptors.size) throw new Error('Source route metadata keys changed')
        for (const [key,old] of descriptors) {
          const current = Object.getOwnPropertyDescriptor(route,key), expected = key === 'index' ? installed ? next : index : old.value
          if (!current || !Object.hasOwn(current,'value') || current.value !== expected || current.writable !== old.writable ||
              current.configurable !== old.configurable || current.enumerable !== old.enumerable) throw new Error('Source route metadata changed')
        }
      }
    }
    const transaction = prepareExactWrites(values, () => review(false), () => review(true))
    draft.enlist({rollbackBarrier: true, preflightApply: () => transaction.preflight(false), apply: () => transaction.apply(),
      preflightRollback: () => transaction.preflight(true), rollback: () => transaction.rollback(),
      publish: () => {try {transaction.preflight(true)} catch (error) {throw this.pcWalkPublicationFault(error)}}})
  }
  private pcWalkPublicationFault(failure: unknown): Error {
    let detail = 'unavailable publication detail'
    try {detail = errorMessage(failure).slice(0,1024)} catch { /* retain bounded constant */ }
    this.worldFault ??= Object.assign(new Error(`Source PC motion publication failed: ${detail}`, {cause: failure}), {code: 'PC_MOTION_PUBLICATION_FAILED'})
    return this.worldFault
  }
  private guardPcWalkPublication(common: PreparedAuthoritySpatialMoves): PreparedAuthoritySpatialMoves {
    if (!this.options.pcMotion) return common
    return Object.freeze({rollbackBarrier: true, preflightApply: () => common.preflightApply(), apply: () => common.apply(),
      preflightRollback: () => common.preflightRollback(), rollback: () => common.rollback(), discard: () => common.discard(),
      publish: () => {try {common.publish()} catch (error) {throw this.pcWalkPublicationFault(error)}}})
  }
  private assertPcWalkDraft(draft: ScriptTransactionDraft): void {
    if (!this.pcMotionOwner || pcHasTravel.call(this.scripts.engine, draft, ACTOR_ID))
      throw new Error('Source PC Walk cannot share a queued travel draft')
    const actor = readAuthorityResourceActor(this.resources, this.player, draft)
    if (actor.profile !== 'original-pc64' || actor.life !== 'conscious' || draft.objectIsOff(ACTOR_ID))
      throw new Error('Source PC Walk requires its conscious active controlled actor')
  }
  private assertSourceAnimationDraft(draft:ScriptTransactionDraft):void {
    const actor=readAuthorityResourceActor(this.resources,this.player,draft),runtime=this.#nativeCombatRuntime
    if(actor.profile==='original-pc64'&&actor.life==='unconscious'&&runtime&&runtime.world===this.sourceSpellWorld&&this.pcMotionOwner&&!this.movement&&!pcHasTravel.call(this.scripts.engine,draft,ACTOR_ID)&&!draft.objectIsOff(ACTOR_ID)){
      (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).assertAuthorityOriginalPcUnconsciousClock(runtime.world,this.pcMotionOwner,runtime.native,draft);return
    }
    if(actor.profile==='original-pc64'&&actor.life==='dead'&&runtime&&runtime.world===this.sourceSpellWorld&&this.pcMotionOwner&&!this.movement&&!pcHasTravel.call(this.scripts.engine,draft,ACTOR_ID)&&!draft.objectIsOff(ACTOR_ID)){
      assertAuthorityOriginalPcStationaryDeathClock(this.pcMotionOwner,runtime.world,runtime.native,draft);return
    }
    this.assertPcWalkDraft(draft)
  }
  private commitPcWalk(prepare: (owner: AuthorityOriginalPcMotion, draft: ScriptTransactionDraft) => void, values: OwnWrite[]): void {
    const owner = this.pcMotionOwner
    if (!owner) throw new Error('Source PC Walk owner is unavailable')
    const transaction = pcPrepareDraft.call(this.scripts.engine, draft => draft.guard(() => {
      this.assertPcWalkDraft(draft); prepare(owner, draft); this.stagePcWalkRoute(draft, values)
    }), {scriptId: 'engine:source-pc-walk', line: 0})
    try {transaction.commit()} catch (error) {transaction.rollback(); throw error}
    try {transaction.flushEffects()} catch (error) {this.pcWalkPublicationFault(error)}
    if (transaction.publicationErrors.length) this.pcWalkPublicationFault(transaction.publicationErrors[0]!.message)
    if (this.worldFault) {void this.stop(); throw this.worldFault}
    this.assertHealthyWorld()
  }
  private beginNativeMovement(command: CommandBase, path: Position[], target: Position, runRequested: boolean,
    pendingUse?: PendingUse, pendingUseKind?: PendingUseKind) {
    try {
      if (!this.pcMotionOwner || path.length > PC_WALK_MAX_POINTS || !same(path[0]!, position(this.player)) || !same(path[path.length-1]!, target))
        throw new Error('Source PC Walk requires a current bounded route')
      for (let index = 1; index < path.length; index++) {
        const from = path[index-1]!, to = path[index]!
        if (Math.max(Math.abs(to[0]-from[0]), Math.abs(to[1]-from[1])) !== 1)
          throw new Error('Source PC Walk route contains a nonadjacent segment')
        // Even source directions can cross each partial tile before the full
        // adjacent target. Admit all possible crossed cells against travel.
        const cells: Position[] = from[0] !== to[0] && from[1] !== to[1] ? [[from[0],to[1]], [to[0],from[1]], to] : [to]
        for (const cell of cells) if (this.travel?.at(cell)) throw new Error('Source PC Walk route reaches an unsupported exit')
      }
      if (!!pendingUse !== !!pendingUseKind || pendingUse && runRequested) throw new Error('Native Use approaches require an explicit Walk plan')
      const manager = this.world.entityManager as unknown as Manager,
        nativePendingUse = pendingUse ? Object.freeze({manager, map: this.map, mapEpoch: this.mapEpoch, scriptEpoch: this.scriptEpoch,
          targetLease: manager.captureEntityAllocation(pendingUse.entity as unknown as Entity)}) : undefined,
        pending = pendingUse ? Object.freeze({targetId: pendingUse.targetId, entity: pendingUse.entity,
          location: Object.freeze([...pendingUse.location]) as unknown as Position,
          ...(Object.hasOwn(pendingUse,'expectedOpen') ? {expectedOpen: pendingUse.expectedOpen} : {}),
          ...(Object.hasOwn(pendingUse,'signature') ? {signature: pendingUse.signature} : {}),
          ...(pendingUse.originalTalkApproach ? {originalTalkApproach: true as const} : {})}) : undefined
      this.invalidateConversations()
      const movement: Movement = {native: true, runRequested, commandId: command.id,
        path: Object.freeze(path.map(point => Object.freeze([...point]))) as unknown as Position[], index: 0,
        elapsedMs: 0, durationMs: STEP_DURATION_MS, startedAt: performance.now(),
        ...(pending ? {pendingUse: pending, pendingUseKind, nativePendingUse} : {})}
      for (const key of Reflect.ownKeys(movement)) if (key !== 'index') Object.defineProperty(movement,key,{writable: false,configurable: false})
      Object.preventExtensions(movement)
      this.commitPcWalk((owner, draft) => {pcWalkBegin.call(owner, movement.path[1]!, draft, movement.runRequested)},
        [[this, 'movement', movement], [this, 'lastCommand', {id: command.id, ...(pending ? {type: 'use', targetId: pending.targetId} : {}), status: 'accepted'}]])
    } catch (error) {return this.reject(command.id, 'MOVEMENT_UNAVAILABLE', errorMessage(error))}
    this.publish()
    return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', ...(pendingUse ? {targetId: pendingUse.targetId} : {}), path: path.map(point => [...point]), revision: this.revision}
  }
  /** Genuine conscious cancellation retains the last accepted native offset.
   * Travel/death require separate prepared joins and are refused by this mode. */
  private interruptNativeMovement(movement: Movement, code: string, message: string): boolean {
    if (this.movement !== movement) return false
    if (!movement.native) throw new Error('Source interruption requires its genuine native route')
    this.commitPcWalk((owner, draft) => {pcWalkInterrupt.call(owner, draft)},
      [[this, 'movement', null], [this, 'lastCommand', {id: movement.commandId, ...(movement.pendingUse ? {type: 'use', targetId: movement.pendingUse.targetId} : {}), status: 'interrupted', code, message: message.slice(0,2048)}]])
    return true
  }
  /** Run arrival effects once for the ACTUAL committed crossing. A diagonal
   * source segment may have two such points before its target-center callback. */
  private nativePcArrival(movement: Movement, from: Position, to: Position): void {
    const map = this.map, mapEpoch = this.mapEpoch, scriptEpoch = this.scriptEpoch,
      crossedSector = Math.floor(from[0]/64) !== Math.floor(to[0]/64) || Math.floor(from[1]/64) !== Math.floor(to[1]/64)
    try {
      this.executePositionTerrain(this.player, to); this.executeTownmapDiscovery(to)
      if (this.travel?.at(to)) {
        this.interruptNativeMovement(movement, 'TRAVEL_UNAVAILABLE', 'Source PC Walk cannot enter an exit'); return
      }
      // Travel is explicitly unavailable. No original jump reservation or
      // activation is created; the host teleport gate also covers source SCRs.
      this.executePositionScripts(this.player, to, crossedSector ? 2 : 1)
    } catch (error) {
      this.assertHealthyWorld()
      this.interruptNativeMovement(movement, 'SCRIPT_FAILED', errorMessage(error)); return
    }
    if (this.movement !== movement || this.map !== map || this.mapEpoch !== mapEpoch || this.scriptEpoch !== scriptEpoch || !same(position(this.player),to))
      throw new Error('Source PC arrival changed the accepted route/map context')
    if (!this.combat.canAct(ACTOR_ID) || (this.player.scriptOff ?? this.player.base.flags.has('Off')))
      throw new Error('Source PC arrival requires a prepared incapacitation/Off cancellation')
  }
  /** Replan only after a genuine native center drifted from the planned tile.
   * The new immutable cursor retains the original command, final goal and Use lease. */
  private replanNativePcRoute(movement:Movement,current:Position):Movement|null {
    const map=this.map,mapEpoch=this.mapEpoch,scriptEpoch=this.scriptEpoch,owner=this.pcMotionOwner,index=movement.index,
      goal=movement.path[movement.path.length-1]!,planner=map.pathFind,ai=this.ai,travel=this.travel,
      review=()=>{if(this.movement!==movement||movement.index!==index||this.map!==map||this.mapEpoch!==mapEpoch||this.scriptEpoch!==scriptEpoch||this.pcMotionOwner!==owner||map.pathFind!==planner||this.ai!==ai||this.travel!==travel||!same(position(this.player),current))throw new Error('Source PC replan context changed')}
    review();const path=planner.findPath(new Location(current),new Location(goal)).map((point):Position=>[point.x,point.y]);review()
    if(path.length<2||path.length>PC_WALK_MAX_POINTS)return null
    if(!same(path[0]!,current)||!same(path[path.length-1]!,goal))throw new Error('Source PC replan changed its original goal')
    for(let index=1;index<path.length;index++){
      const from=path[index-1]!,to=path[index]!
      if(!validPosition(to)||Math.max(Math.abs(to[0]-from[0]),Math.abs(to[1]-from[1]))!==1)throw new Error('Source PC replan contains a nonadjacent segment')
      const cells:Position[]=from[0]!==to[0]&&from[1]!==to[1]?[[from[0],to[1]],[to[0],from[1]],to]:[to]
      for(const cell of cells){const exit=travel?.at(cell);review();if(exit)return null}
    }
    const blocked=map.isTileBlocked(path[1]![0],path[1]![1])||ai?.isReserved(path[1]!);review();if(blocked)return null
    const replacement:Movement={...movement,path:Object.freeze(path.map(point=>Object.freeze([...point])))as unknown as Position[],index:0}
    for(const key of Reflect.ownKeys(replacement))if(key!=='index')Object.defineProperty(replacement,key,{writable:false,configurable:false})
    Object.preventExtensions(replacement);return replacement
  }
  private completeNativeSegment(movement: Movement): void {
    const next=movement.index+1,current=position(this.player),goal=movement.path[movement.path.length-1]!
    if(this.movement!==movement)throw new Error('Source PC center changed its accepted command')
    if(!same(current,movement.path[next]!)){
      if(!same(current,goal)){
        const replacement=this.replanNativePcRoute(movement,current)
        if(!replacement){this.interruptNativeMovement(movement,'BLOCKED','No walkable route reaches the original goal after native drift');return}
        this.commitPcWalk((owner,draft)=>{pcWalkContinue.call(owner,replacement.path[1]!,draft)},[[this,'movement',replacement]])
        return
      }
    }else if(next<movement.path.length-1){
      const target=movement.path[next+1]!
      if(this.map.isTileBlocked(target[0],target[1])||this.ai?.isReserved(target)){
        this.interruptNativeMovement(movement,'BLOCKED','The route became blocked at its accepted center');return
      }
      this.commitPcWalk((owner,draft)=>{pcWalkContinue.call(owner,target,draft)},[[movement,'index',next]])
      return
    }
    // Only the actual final goal at a genuine completed center can finish Use.
    this.commitPcWalk((owner,draft)=>{pcWalkFinish.call(owner,draft)},
      [[this,'movement',null],[this,'lastCommand',movement.pendingUse?
        {id:movement.commandId,type:'use',targetId:movement.pendingUse.targetId,status:'accepted'}:
        {id:movement.commandId,status:'completed'}]])
    if(movement.pendingUse)this.completePendingUse(movement)
  }
  private nativePcActualReservation(): (point:readonly[number,number])=>boolean {
    const map=this.map,mapEpoch=this.mapEpoch,scriptEpoch=this.scriptEpoch,owner=this.pcMotionOwner,ai=this.ai,travel=this.travel,
      review=()=>{if(this.stopped||this.map!==map||this.mapEpoch!==mapEpoch||this.scriptEpoch!==scriptEpoch||this.pcMotionOwner!==owner||this.ai!==ai||this.travel!==travel)throw new Error('Source PC reservation context changed')}
    return point=>{
      review();let value:unknown,failure:unknown,failed=false
      try{value=travel?.at([point[0],point[1]])?true:ai?ai.isReserved([point[0],point[1]]):false;if(typeof value!=='boolean')throw new Error('Source PC reservation must return a synchronous boolean')}catch(error){failed=true;failure=error}
      try{review()}catch(error){if(!failed){failed=true;failure=error}}
      if(failed)throw failure
      return value===true
    }
  }
  private nativePcSegmentReserved(movement: Movement): boolean {
    const from = movement.path[movement.index]!, to = movement.path[movement.index+1]!, current = position(this.player),
      cells: Position[] = from[0] !== to[0] && from[1] !== to[1] ? [[from[0],to[1]], [to[0],from[1]], to] : [to]
    // Explicit conservative host collision policy: reserve the remaining
    // adjacent rectangle, never treat an accepted offset-only frame as travel.
    return cells.some(point => !same(point,current) && this.ai?.isReserved(point))
  }
  /** Bounded due-debt policy: exactly one elapsed tick, then at most eight
   * zero-time ticks. Each frame commits before its crossing callbacks and any
   * center-only continue/finish. A later tick retains all outstanding deadline
   * debt; no wall interpolation, synthetic delta or second time scale is used. */
  private advanceNativeMovement(elapsed:number) {return runSynchronousFrame(this.#nativeMovementSteps(elapsed))}
  *#nativeMovementSteps(elapsed: number): Generator<void,{moved: boolean; changed: boolean; eyeCandyChanged: boolean; calendarAdvanced?:boolean},void> {
    if (this.sourceSpellWorld && this.originalSpellCasting) return yield* this.#sourceAnimationSteps(elapsed)
    if(this.options.npcRun)throw new Error('Selected Source NPC run clock was not bound')
    const owner = this.pcMotionOwner
    if (!owner) throw new Error('Source PC Walk owner is unavailable')
    let moved = false, changed = false, eyeCandyChanged = false
    for (let count = 0; count < PC_WALK_MAX_FRAMES; count++) {
      const stepElapsed = count === 0 ? Math.min(250,Math.max(0,elapsed)) : 0, movement = this.movement, from = position(this.player)
      let frame: OriginalPcMotionFrameResult | undefined
      const tickChanged = this.scripts.tick(stepElapsed, this.player, draft => {
        this.assertPcWalkDraft(draft)
        if (this.originalSpellCasting?.hasPending()) throw new Error('Source PC Walk cannot share an active spell goal')
        if (this.eyeCandyPool?.usesOriginalOverlayWords) eyeCandyChanged = this.eyeCandyPool.stageAdvance(stepElapsed,false,draft) || eyeCandyChanged
        // Keep the existing empty casting clock; public casts are not admitted.
        this.originalSpellCasting?.advance(Math.min(250,Math.round(stepElapsed)),false,draft)
        if (movement) {
          if (!movement.native || this.movement !== movement) throw new Error('Source PC route changed during its clock draft')
          frame = this.nativePcSegmentReserved(movement) ? {status: 'blocked', crossings: 0, segmentCompleted: false} : pcWalkFrame.call(owner, draft, this.nativePcActualReservation())
        }
      })
      if (this.scripts.fault) throw new Error(`Source PC clock stopped: ${this.scripts.fault.message}`)
      this.assertHealthyWorld(); changed = tickChanged || changed
      if (!movement || !frame || frame.status === 'idle' || frame.status === 'not-due') break
      if (this.movement !== movement) throw new Error('Source PC route changed during frame publication')
      if (frame.status === 'blocked') {moved = this.interruptNativeMovement(movement, 'BLOCKED', 'The route became blocked during native movement') || moved; break}
      moved = true
      const to = position(this.player), crossed = !same(from,to)
      if (frame.crossings !== (crossed ? 1 : 0)) throw new Error('Source PC physical crossing differs from its committed native frame')
      if (crossed) this.nativePcArrival(movement, from, to)
      if (this.movement !== movement) break
      if (frame.segmentCompleted) this.completeNativeSegment(movement)
      if (!this.movement) break
    }
    return {moved, changed, eyeCandyChanged}
  }

  /** One accepted Source clock opens the common pump before scheduled SCR.
   * Calendar/Pool follow those scripts in the same draft. The World then drains
   * genuine selected lane events before bounded plain PC frame debt. */
  private advanceSourceAnimation(elapsed:number) {return runSynchronousFrame(this.#sourceAnimationSteps(elapsed))}
  *#sourceAnimationSteps(elapsed: number): Generator<void,{moved: boolean; changed: boolean; eyeCandyChanged: boolean; calendarAdvanced: true},void> {
    const world = this.sourceSpellWorld, owner = this.pcMotionOwner,commonOrigin=position(this.player)
    if (!world || !this.originalSpellCasting || !this.eyeCandyPool?.usesOriginalOverlayWords ||
        (this.options.pcMotion && !owner) || (this.options.npcRun && (!this.calendar||(this.options.npcRun.profile==='source-critter-scripted-movement-v1'?this.#npcMovementRuntime.length!==this.#npcMovementDeclared.length:!this.npcAnimationPump))) ||
        this.paused || this.checkpointBusy || this.progression?.creationRequired)
      throw new Error('Source animation requires its genuine resumed common-clock owners')
    // The original scheduler accepts integer real milliseconds. Quantize once
    // before both clocks scale by8; rounding Script milliseconds after scaling
    // would let its clock drift away from accepted native frame deadlines.
    const clockElapsed = Math.min(250, Math.max(0, Math.round(elapsed)))
    let eyeCandyChanged = false, changed = false
    // A restored committed pump already accepted its Script/calendar tick.
    // Resume it exactly once before accepting another clock or scheduled SCR.
    if(readAuthorityOriginalAnimationView(world)?.phase==='pumping')
      changed=(yield* iterateAuthorityOriginalAnimationScheduler(world)).operations>0
    const advanceWorld=(draft:ScriptTransactionDraft)=>{
      if (this.options.pcMotion) this.assertSourceAnimationDraft(draft)
      if (this.calendar) draft.enlist(this.calendar.prepareAdvance(draft.gameClockMs()))
      eyeCandyChanged = this.eyeCandyPool!.stageAdvance(clockElapsed, false, draft) || eyeCandyChanged
    },beforeScheduled=(draft:ScriptTransactionDraft)=>{
      if (this.options.pcMotion) this.assertSourceAnimationDraft(draft)
      stageAuthorityOriginalAnimationClock(world, Math.min(250, Math.round(clockElapsed)), false, draft)
    }
    changed = (this.#gameTimePassage===null?this.scripts.tick(clockElapsed,this.player,advanceWorld,beforeScheduled):this.scripts.passGameTime(this.#gameTimePassage,this.player,advanceWorld,beforeScheduled))||changed
    if (this.scripts.fault) throw new Error('Source common animation clock stopped: ' + this.scripts.fault.message)
    this.assertHealthyWorld()
    const dispatched = yield* iterateAuthorityOriginalAnimationScheduler(world)
    changed = dispatched.operations > 0 || changed
    let moved = !same(commonOrigin,position(this.player))
    this.completeSourcePcLocationMove()
    // Ordinary non-PC-motion Source movement retains its existing host path.
    // Only the admitted native PC owner can consume plain native frame debt.
    if (this.options.pcMotion) for (let count = 0; count < PC_WALK_MAX_FRAMES; count++) {
      const movement = this.movement
      if (!movement) break
      const from = position(this.player)
      let frame: OriginalPcMotionFrameResult | undefined
      this.commitPcWalk((actual, draft) => {
        if (actual !== owner || !movement.native || this.movement !== movement)
          throw new Error('Source PC route changed after accepted common clock')
        frame = this.nativePcSegmentReserved(movement) ? {status: 'blocked', crossings: 0, segmentCompleted: false} : pcWalkFrame.call(actual, draft, this.nativePcActualReservation())
      }, [])
      if (!frame || frame.status === 'idle' || frame.status === 'not-due') break
      if (this.movement !== movement) throw new Error('Source PC route changed during common-frame publication')
      if (frame.status === 'blocked') {moved = this.interruptNativeMovement(movement, 'BLOCKED', 'The route became blocked during native movement') || moved; break}
      moved = true
      const to = position(this.player), crossed = !same(from, to)
      if (frame.crossings !== (crossed ? 1 : 0)) throw new Error('Source PC crossing differs from its committed common frame')
      if (crossed) this.nativePcArrival(movement, from, to)
      if (this.movement !== movement) break
      if (frame.segmentCompleted) this.completeNativeSegment(movement)
      if (!this.movement) break
    }
    return {moved, changed, eyeCandyChanged, calendarAdvanced: true}
  }

  private sourceUsePublicationFault(failure: unknown): Error {
    let detail = 'unavailable publication detail'
    try {detail = errorMessage(failure).slice(0,1024)} catch { /* retain bounded constant */ }
    this.worldFault ??= Object.assign(new Error(`Source Use committed, but publication failed: ${detail}`), {code: 'USE_COMMITTED'})
    void this.stop()
    return this.worldFault
  }
  private assertSourceUsePublication(transaction: ReturnType<AuthorityScripts['prepareUse']>): void {
    if (!this.options.pcMotion) return
    if (transaction?.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
    this.assertHealthyWorld()
  }
  /** The native route has already retired as centered Stand. Only this one
   * terminal dispatch may apply its retained target; partial crossings never do. */
  private completePendingUse(movement: Movement): void {
    const pending = movement.pendingUse!, record = movement.native ? {id: movement.commandId, type: 'use', targetId: pending.targetId} : undefined
    if (movement.native && (!this.lastCommand || this.lastCommand.id !== movement.commandId || this.lastCommand.type !== 'use' ||
        this.lastCommand.targetId !== pending.targetId || this.lastCommand.status !== 'accepted')) {
      const failure = this.pcWalkPublicationFault(new Error('Native Use completion was superseded before its action'))
      void this.stop(); throw failure
    }
    let applied: Outcome<UseResult>
    try {
      if (movement.native) {
        const context = movement.nativePendingUse
        if (!context || this.stopped || this.movement || (this.world.entityManager as unknown as Manager) !== context.manager || this.map !== context.map ||
            this.mapEpoch !== context.mapEpoch || this.scriptEpoch !== context.scriptEpoch || pending.entity.map !== context.map ||
            !context.targetLease.isCurrent()) {
          applied = {code: 'TARGET_CHANGED', message: 'The native approach target or world context changed'}
        } else {
          this.assertHealthyWorld()
          applied = this.applyPendingUse(movement)
          this.assertHealthyWorld()
        }
      } else applied = this.applyPendingUse(movement)
    } catch (error) {
      if (!movement.native) throw error
      this.lastCommand = {id: movement.commandId, type: 'use', targetId: pending.targetId, status: 'interrupted',
        code: errorCode(this.worldFault) === 'USE_COMMITTED' ? 'USE_COMMITTED' : this.worldFault ? 'WORLD_FAILED' : 'USE_UNAVAILABLE', message: errorMessage(error).slice(0,2048)}
      // A faulted source common publication must remain visible to the clock
      // owner; it cannot be converted into an ordinary retryable target refusal.
      this.assertHealthyWorld()
      return
    }
    this.lastCommand = applied.code !== undefined ? {...(record ?? this.lastCommand), status: 'interrupted', code: applied.code, message: applied.message} :
      {...(record ?? this.lastCommand), status: 'completed', result: applied.result}
  }
  private applyPendingUse(movement: Movement): Outcome<UseResult> {
    const interactions = movement.pendingUseKind === 'corpse' ? this.#corpseInteractions! : movement.pendingUseKind === 'container' ? this.containers : movement.pendingUseKind === 'ground' ? this.ground :
      movement.pendingUseKind === 'conversation' ? this.conversations : movement.pendingUseKind === 'original-conversation' ? this.originalConversations! :
      movement.pendingUseKind === 'script' ? this.scriptedUse : this.doors
    return this.applyUse(interactions, movement.pendingUse!)
  }
  private applyUse(interactions: CorpseInteractions | DoorInteractions | ContainerInteractions | GroundInteractions | ConversationInteractions | OriginalConversations | ScriptUseInteractions, pending: PendingUse): Outcome<UseResult> {
    if (interactions === this.scriptedUse) {
      if (!this.scriptedUse.validate(pending, this.player)) return { code: 'TARGET_CHANGED', message: 'Scripted object changed during the approach' }
      let script: ReturnType<AuthorityScripts['prepareUse']> = null, publishing = false
      try {
        script = this.scripts.prepareUse(pending.targetId, this.player.id)
        if (!script || script.runDefault) throw new Error('Default Scenery Use is not implemented; this hook must explicitly SkipDefault')
        script.commit(); publishing = true
        script.flushEffects(); this.assertSourceUsePublication(script); this.syncAi(); this.assertSourceUsePublication(script); this.aiActionsChanged = false
        return { result: { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } }
      } catch (error) {
        if (this.options.pcMotion && publishing) throw this.sourceUsePublicationFault(error)
        script?.rollback(); return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
      }
    }
    if (interactions instanceof ScriptUseInteractions) return { code: 'SCRIPT_FAULT', message: 'Invalid script interaction binding' }
    if (interactions !== this.doors) return interactions.apply(pending, this.player)
    if (this.originalPortals?.supports(pending.targetId)) {
      let prepared: ReturnType<OriginalPortalActions['prepare']> | undefined
      try {
        prepared = this.originalPortals.prepare(pending, this.player)
        prepared.transaction.commit()
      } catch (error) {
        prepared?.transaction.rollback()
        return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
      }
      try {prepared.transaction.flushEffects(); this.assertSourceUsePublication(prepared.transaction)}
      catch (error) {if (this.options.pcMotion) throw this.sourceUsePublicationFault(error); throw error}
      // Once committed, publication/reservation failures are reported without
      // reverting gameplay or presenting the action as safe to replay.
      try {this.syncAi(); this.assertSourceUsePublication(prepared.transaction)} catch (error) {
        if (this.options.pcMotion) throw this.sourceUsePublicationFault(error)
        console.error('Committed Portal AI publication failed:', errorMessage(error))
      }
      this.aiActionsChanged = false
      return { result: prepared.result.outcome === 'queued' ? { targetId: pending.targetId, open: this.doors.states.get(pending.targetId)!.open } :
        { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } }
    }
    const defaultAction = this.doors.prepareApply(pending, this.player)
    if (defaultAction.code !== undefined) return defaultAction
    let script: ReturnType<AuthorityScripts['prepareUse']> = null, publishing = false
    try {
      script = this.scripts.prepareUse(pending.targetId, this.player.id)
      script?.commit()
      if (!script || script.runDefault) defaultAction.transaction.apply()
      publishing = true
      script?.flushEffects(); this.assertSourceUsePublication(script)
      // A committed Off/veto change cancels reservations before the command's
      // snapshot/checkpoint can expose stale autonomous movement.
      this.syncAi(); this.assertSourceUsePublication(script)
      this.aiActionsChanged = false // This owner action already publishes a mutation.
      return { result: script && !script.runDefault ? { kind: 'script', targetId: pending.targetId, defaultAction: 'skip' } : defaultAction.result }
    } catch (error) {
      if (this.options.pcMotion && publishing) throw this.sourceUsePublicationFault(error)
      defaultAction.transaction.rollback()
      script?.rollback()
      return { code: 'SCRIPT_FAULT', message: errorMessage(error) }
    }
  }

  private heldPotion(id: string, draft?: ScriptTransactionDraft) {
    if (!this.potionInventory || !this.potionContent || !this.magicTech || !this.scriptEyeCandy) return null
    const view = this.ownership.itemView(id, draft)
    if (!view || view.destroyed || view.parent !== this.player.sourcePath || !view.projectedInventory ||
        !this.ownership.isNativeItem(id, draft)) return null
    const source = this.potionInventory.source(view.entity), binding = draft ? draft.attachmentBinding(`${id}#1`) : this.scripts.engine.peekBinding(`${id}#1`)
    return source && binding?.scriptId === this.potionContent.script.id ? {view, source, binding} : null
  }

  private heldItemSpell(id: string, draft?: ScriptTransactionDraft) {
    if (!this.originalSpellCasting || !this.originalSpellRuns || !this.merchantInventoryHost) return null
    const view = this.ownership.itemView(id,draft)
    if (!view || view.destroyed || view.parent !== this.player.sourcePath || !view.projectedInventory || view.entity.base.type !== 'Food' ||
      !this.ownership.isNativeItem(id,draft)) return null
    const binding = draft ? draft.attachmentBinding(`${id}#1`) : (this.scripts.engine.peekBinding(`${id}#1`) ?? null)
    if (binding !== null) return null
    const source = this.merchantInventoryHost.itemSpellSource(view.entity)
    if (!source) return null
    const fields = readOriginalItemSpellSource(source,view.entity), end = fields.slots.indexOf(10000), slots = fields.slots.slice(0,end < 0 ? 5 : end)
    const spellId=slots[0]
    if(slots.length!==1||(spellId!==150&&spellId!==189))return null
    if(spellId===189&&(!this.sourceSpellWorld||!this.itemSpellContent?.definition(189)||!this.spellEyeCandyContent?.definition(189,2)))return null
    return {view,source,spellId} as const
  }

  private heldNewspaper(id:string,draft?:ScriptTransactionDraft) {
    if(!this.originalNewspapers||!this.merchantInventoryHost)return null
    const view=this.ownership.itemView(id,draft)
    if(!view||view.destroyed||view.parent!==this.player.sourcePath||!view.projectedInventory||view.entity.base.type!=='Written'||!this.ownership.isNativeItem(id,draft))return null
    const source=this.merchantInventoryHost.writtenSource(view.entity)
    if(!source||source.subtype!==2||source.spellManaStore!==0||(source.itemFlags&0x184)!==0x80)return null
    return {view,source:{...source,textStartLine:this.#writtenStarts?.read(id,draft)??source.textStartLine}}
  }

  private prepareWrittenPresentation(kind:ScriptWrittenKind,startLine:number,recipientId:string|null,draft:ScriptTransactionDraft):ScriptWrittenPresentation|null {
    const scripts=this.scripts,engine=scripts.engine,player=this.player,world=this.world,manager=world.entityManager as unknown as Manager
    engine.assertDraft(draft);scripts.assertBindings(this.map,player)
    const lease=manager.captureEntityAllocation(player as unknown as Entity),base=player.base
    const currentWorld=()=>{
      if(this.stopped||this.scripts!==scripts||scripts.engine!==engine||this.player!==player||this.world!==world||world.entityManager!==manager||!lease.isCurrent()||manager.entities.get(player.id)!==player||player.base!==base||base.type!=='Pc')throw new Error('Written presentation lost its actual world/player')
      scripts.assertBindings(this.map,player)
    }
    currentWorld()
    //4EE290 routes to the controlled PC or a registered peer. This host owns
    // one player seat; NULL/NPC/noncontrolled recipients have no local window.
    if(recipientId!==player.id)return null
    const content=this.writtenContent,assets=this.writtenAssets
    if(!content||!assets)throw Object.assign(new Error('Original written presentation requires its local text and art catalogs'),{code:'UNSUPPORTED_OPERATION'})
    const current=()=>{
      currentWorld()
      if(this.writtenContent!==content||this.writtenAssets!==assets)throw new Error('Written presentation source catalogs changed')
      assets.validateDocument(document)
    }
    const document=readWrittenPresentationDocument(kind==='image'?{profile:'original-written-image-v1',kind:'image',imageId:startLine}:content.read(kind,startLine))
    current()
    // A read-only participant keeps admission inside the same preflight and
    // rollback boundary as flags, hooks and pending default actions.
    draft.enlist({preflightApply:current,preflightRollback:current,apply:()=>{},rollback:()=>{}})
    return Object.freeze({type:'written',targetId:player.id,document,assetsIdentity:assets.identity})
  }

  private heldWrittenText(id:string,draft?:ScriptTransactionDraft) {
    if(!this.writtenContent||!this.writtenAssets||!this.merchantInventoryHost)return null
    const view=this.ownership.itemView(id,draft)
    if(!view||view.destroyed||view.parent!==this.player.sourcePath||!view.projectedInventory||view.entity.base.type!=='Written'||!this.ownership.isNativeItem(id,draft))return null
    const source=this.merchantInventoryHost.writtenSource(view.entity)
    if(!source||source.spellManaStore!==0||(source.itemFlags&0x184)!==0x80)return null
    const kind:OriginalWrittenTextKind|'image'|null=source.subtype===0?'book':source.subtype===1?'note':source.subtype===3?'telegram':source.subtype===4?'image':source.subtype===6?'plaque':null
    return kind?{view,source:{...source,textStartLine:this.#writtenStarts?.read(id,draft)??source.textStartLine},kind}:null
  }

  private heldTechnicalManual(id:string,draft?:ScriptTransactionDraft) {
    if(!this.#expertiseEffects||!this.merchantInventoryHost||!this.writtenContent||!this.writtenAssets)return null
    const view=this.ownership.itemView(id,draft)
    if(!view||view.destroyed||view.parent!==this.player.sourcePath||!view.projectedInventory||view.entity.base.type!=='Generic'||!this.ownership.isNativeItem(id,draft))return null
    const source=this.merchantInventoryHost.genericUseSource(view.entity),binding=draft?draft.attachmentBinding(`${id}#1`):this.scripts.engine.peekBinding(`${id}#1`)
    return source&&source.prototypeId>=15208&&source.prototypeId<=15215&&source.genericFlags===0&&source.spellManaStore===0&&(source.itemFlags&0x184)===0x80&&binding?.scriptId?{view,source,binding}:null
  }
  private heldSchematic(id:string,draft?:ScriptTransactionDraft){
    if(!this.#schematics||!this.merchantInventoryHost)return null
    const view=this.ownership.itemView(id,draft)
    if(!view||view.destroyed||view.parent!==this.player.sourcePath||!view.projectedInventory||view.entity.base.type!=='Written'||!this.ownership.isNativeItem(id,draft))return null
    const source=this.merchantInventoryHost.writtenSource(view.entity)
    return source&&source.subtype===5&&source.spellManaStore===0&&(source.itemFlags&0x184)===0x80?{view,source}:null
  }
  /**462CC0 Use1/AP4, then Written subtype5's4B0120. Knowledge is
   * appended before Destroy2; its veto does not undo successful learning. */
  private useHeldSchematic(command:ItemUseCommand){
    let tx:PreparedScriptTransaction|undefined,published=false
    try{
      if(command.targetId!==this.player.id)return this.reject(command.id,'UNKNOWN_TARGET','Read a held schematic yourself')
      const selected=this.heldSchematic(command.itemId);if(!selected)return this.reject(command.id,'UNSUPPORTED_ITEM','The held schematic is no longer available')
      const lease=(this.world.entityManager as unknown as Manager).captureEntityAllocation(selected.view.entity as unknown as Entity)
      let defaultAction:'run'|'skip'='run',schematic:Readonly<{schematicId:number;learned:boolean}>|null=null
      tx=this.scripts.engine.prepareDraft(draft=>{
        if(!lease.isCurrent()||this.heldSchematic(command.itemId,draft)?.view.entity!==selected.view.entity)throw new Error('Schematic allocation or holder changed')
        const binding=draft.attachmentBinding(`${command.itemId}#1`)
        if(binding&&!draft.invoke({scriptId:binding.scriptId,attachmentId:`${command.itemId}#1`,attachmentPoint:1,attacheeId:command.itemId,triggererId:this.player.id,playerId:this.player.id}))defaultAction='skip'
        if(healingActionPointMode.call(this.combat)!=='realtime')throw new Error('Schematic Use requires its actual realtime AP owner')
        if(defaultAction==='skip')return
        if(!lease.isCurrent()||this.heldSchematic(command.itemId,draft)?.view.entity!==selected.view.entity)throw new Error('RunDefault schematic changed during its Use hook')
        if(readAuthorityResourceActor(this.resources,this.player,draft).life==='dead')return
        schematic=this.#schematics!.learnWritten(command.itemId,draft,{scriptId:'engine:learn-schematic',attacheeId:command.itemId,triggererId:this.player.id,playerId:this.player.id})
      })
      tx.commit()
      const owned=this.ownership.actorInventory();if(owned.code!==undefined)throw new Error(owned.message)
      const {kind:_kind,...inventory}=this.privateItemResult({kind:'inventory',...owned}),schematics=this.#schematics!.view()
      published=true;tx.flushEffects()
      if(tx.publicationErrors.length)throw new Error(tx.publicationErrors[0]!.message)
      this.assertHealthyWorld();this.syncAi();this.aiActionsChanged=false
      this.lastCommand={id:command.id,type:'use-item',status:'completed',result:{kind:'use-item'}};this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,
        result:{kind:'use-item',itemId:command.itemId,targetId:command.targetId,defaultAction,schematic,schematics,inventory}}
    }catch(error){
      if(!published)tx?.rollback()
      else{this.worldFault??=new Error('Schematic learning committed but publication failed: '+errorMessage(error));void this.stop()}
      return this.reject(command.id,published?'ITEM_USE_COMMITTED':'ITEM_USE_FAULT',errorMessage(error))
    }
  }
  /**462CC0: Use1, AP4 even on veto, then the Generic flag0 no-op default.
   * Original2913..2920 publish their private book through SCR64 after commit. */
  private useHeldTechnicalManual(command:ItemUseCommand) {
    let tx:ReturnType<AuthorityScripts['engine']['prepareDraft']>|undefined,published=false
    try{
      if(command.targetId!==this.player.id)return this.reject(command.id,'UNKNOWN_TARGET','Read a held manual yourself')
      const selected=this.heldTechnicalManual(command.itemId);if(!selected)return this.reject(command.id,'UNSUPPORTED_ITEM','The held manual is no longer available')
      const lease=(this.world.entityManager as unknown as Manager).captureEntityAllocation(selected.view.entity as unknown as Entity)
      let defaultAction:'run'|'skip'='run'
      tx=this.scripts.engine.prepareDraft(draft=>{
        const held=this.heldTechnicalManual(command.itemId,draft);if(!lease.isCurrent()||held?.view.entity!==selected.view.entity)throw new Error('Manual allocation or holder changed')
        const binding=held!.binding
        if(!draft.invoke({scriptId:binding.scriptId,attachmentId:`${command.itemId}#1`,attachmentPoint:1,attacheeId:command.itemId,triggererId:this.player.id,playerId:this.player.id}))defaultAction='skip'
        if(healingActionPointMode.call(this.combat)!=='realtime')throw new Error('Manual Use requires its actual realtime AP owner')
        if(defaultAction==='run'&&(!lease.isCurrent()||this.heldTechnicalManual(command.itemId,draft)?.view.entity!==selected.view.entity))throw new Error('RunDefault manual changed during its Use hook')
      })
      tx.commit();const inventory=this.ownership.actorInventory();if(inventory.code!==undefined)throw new Error(inventory.message)
      const {kind:_kind,...view}=this.privateItemResult({kind:'inventory',...inventory})
      published=true;tx.flushEffects();this.syncAi();this.aiActionsChanged=false
      this.lastCommand={id:command.id,type:'use-item',status:'completed',result:{kind:'use-item'}};this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,result:{kind:'use-item',itemId:command.itemId,targetId:command.targetId,defaultAction,inventory:view}}
    }catch(error){if(!published)tx?.rollback();return this.reject(command.id,published?'ITEM_USE_COMMITTED':'ITEM_USE_FAULT',errorMessage(error))}
  }

  /** Same native Use1/AP4/default order as newspapers. Text and local art
   * availability validate before commit; the requesting owner alone gets it. */
  private useHeldWrittenText(command:ItemUseCommand) {
    let tx:ReturnType<AuthorityScripts['engine']['prepareDraft']>|undefined,published=false
    try {
      if(command.targetId!==this.player.id)return this.reject(command.id,'UNKNOWN_TARGET','Read a held item yourself')
      const selected=this.heldWrittenText(command.itemId)
      if(!selected)return this.reject(command.id,'UNSUPPORTED_ITEM','The held text is no longer available')
      const manager=this.world.entityManager as unknown as Manager,lease=manager.captureEntityAllocation(selected.view.entity as unknown as Entity)
      let document:WrittenPresentationDocument|null=null,defaultAction:'skip'|'run'='run'
      tx=this.scripts.engine.prepareDraft(draft=>{
        const held=this.heldWrittenText(command.itemId,draft)
        if(!lease.isCurrent()||held?.view.entity!==selected.view.entity)throw new Error('Written allocation or holder changed')
        const binding=draft.attachmentBinding(`${command.itemId}#1`)
        if(binding&&!draft.invoke({scriptId:binding.scriptId,attachmentId:`${command.itemId}#1`,attachmentPoint:1,attacheeId:command.itemId,triggererId:this.player.id,playerId:this.player.id}))defaultAction='skip'
        if(healingActionPointMode.call(this.combat)!=='realtime')throw new Error('Written Use requires its actual realtime AP owner')
        if(defaultAction==='skip')return
        const after=this.heldWrittenText(command.itemId,draft)
        if(!lease.isCurrent()||after?.view.entity!==selected.view.entity)throw new Error('RunDefault written item changed during its Use hook')
        if(readAuthorityResourceActor(this.resources,this.player,draft).life==='dead')return
        document=readWrittenPresentationDocument(after.kind==='image'?{profile:'original-written-image-v1',kind:'image',imageId:after.source.textStartLine}:this.writtenContent!.read(after.kind,after.source.textStartLine))
        this.writtenAssets!.validateDocument(document)
      })
      tx.commit()
      const inventory=this.ownership.actorInventory();if(inventory.code!==undefined)throw new Error(inventory.message)
      const {kind:_kind,...view}=this.privateItemResult({kind:'inventory',...inventory})
      published=true;tx.flushEffects();this.syncAi();this.aiActionsChanged=false
      this.lastCommand={id:command.id,type:'use-item',status:'completed',result:{kind:'use-item'}};this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,
        result:{kind:'use-item',itemId:command.itemId,targetId:command.targetId,defaultAction,document,assetsIdentity:this.writtenAssets!.identity,inventory:view}}
    }catch(error){if(!published)tx?.rollback();return this.reject(command.id,published?'ITEM_USE_COMMITTED':'ITEM_USE_FAULT',errorMessage(error))}
  }

  /**462CC0 Use1/SkipDefault, inactive realtime AP4, then56BB60. The document
   * is prepared before commit and travels only in the requesting owner's ACK. */
  private useHeldNewspaper(command:ItemUseCommand) {
    let tx:ReturnType<AuthorityScripts['engine']['prepareDraft']>|undefined,published=false
    try {
      if(command.targetId!==this.player.id)return this.reject(command.id,'UNKNOWN_TARGET','Read a held newspaper yourself')
      const selected=this.heldNewspaper(command.itemId)
      if(!selected)return this.reject(command.id,'UNSUPPORTED_ITEM','The held newspaper is no longer available')
      const manager=this.world.entityManager as unknown as Manager,lease=manager.captureEntityAllocation(selected.view.entity as unknown as Entity)
      let document:OriginalNewspaperDocument|null=null,defaultAction:'skip'|'run'='run'
      tx=this.scripts.engine.prepareDraft(draft=>{
        const held=this.heldNewspaper(command.itemId,draft)
        if(!lease.isCurrent()||held?.view.entity!==selected.view.entity)throw new Error('Newspaper allocation or holder changed')
        const binding=draft.attachmentBinding(`${command.itemId}#1`)
        if(binding&&!draft.invoke({scriptId:binding.scriptId,attachmentId:`${command.itemId}#1`,attachmentPoint:1,attacheeId:command.itemId,triggererId:this.player.id,playerId:this.player.id}))defaultAction='skip'
        //462CC0 charges4 even on SkipDefault. Its realtime branch is a no-op;
        // a future turn-based owner must implement that debit independently.
        if(healingActionPointMode.call(this.combat)!=='realtime')throw new Error('Written Use requires its actual realtime AP owner')
        if(defaultAction==='skip')return
        const after=this.heldNewspaper(command.itemId,draft)
        if(!lease.isCurrent()||after?.view.entity!==selected.view.entity)throw new Error('RunDefault newspaper changed during its Use hook')
        if(readAuthorityResourceActor(this.resources,this.player,draft).life==='dead')return
        document=readPrivateNewspaperDocument(this.originalNewspapers!.content.read(after.source.textStartLine,after.source.prototypeId===14092?'vendigroth':'tarantian'))
      })
      tx.commit()
      const inventory=this.ownership.actorInventory();if(inventory.code!==undefined)throw new Error(inventory.message)
      const {kind:_kind,...view}=this.privateItemResult({kind:'inventory',...inventory})
      published=true;tx.flushEffects();this.syncAi();this.aiActionsChanged=false
      this.lastCommand={id:command.id,type:'use-item',status:'completed',result:{kind:'use-item'}};this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,
        result:{kind:'use-item',itemId:command.itemId,targetId:command.targetId,defaultAction,document,inventory:view}}
    }catch(error){if(!published)tx?.rollback();return this.reject(command.id,published?'ITEM_USE_COMMITTED':'ITEM_USE_FAULT',errorMessage(error))}
  }

  /** Target capabilities come from the selected backend and live allocation.
   * Source NPCs need no authored Combat actor or public attack permission. */
  private itemSpellTarget(id: string,spellId:150|189=150): AuthorityEntity | null {
    if (!this.originalSpellCasting) return null
    if (this.sourceSpellWorld) {
      if (id !== ORIGINAL_SALVE_17190_TARGET && id!==this.player.id) return null
      const target = id===this.player.id?this.player:authorityEntities(this.map).find(actor => actor.sourcePath === id)
      if (!target || target.map !== this.map || this.map.entityManager.entities.get(target.id) !== target ||
          target.scriptOff === true || target.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory'])) return null
      return AuthorityOriginalSpellWorld.prototype.readPrivateInventoryItemUseEligibility.call(this.sourceSpellWorld,target,spellId).ready ? target : null
    }
    return id === this.player.id && this.potionTarget(id) && this.ownedItemSpellBackend?.readUseEligibility(this.player).ready ? this.player : null
  }

  private potionTarget(id: string): AuthorityEntity | null {
    if (!this.combat?.has(id)) return null
    const entity = id === this.player.id ? this.player : authorityEntities(this.map).find(row => row.sourcePath === id)
    if (!entity || entity.map !== this.map || this.map.entityManager.entities.get(entity.id) !== entity ||
        !['Pc', 'Npc'].includes(entity.base.type) || entity.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory']) || entity.scriptOff === true) return null
    // Unconsciousness is deliberately admitted: fatigue potions can wake the
    // target. The actual SCR decides whether any resource needs changing.
    return entity
  }

  /** Source425130 uses tile Chebyshev range1. This owned host's line-of-use
   * policy uses current wall/Portal opacity and forbids diagonal corner cuts;
   * it does not claim parity with native ShootThrough/ray traversal43FDC0. */
  private potionUseRange(origin: Position, target: AuthorityEntity): boolean {
    if (target.map !== this.map) return false
    const point = position(target), dx = point[0] - origin[0], dy = point[1] - origin[1]
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 1) return false
    if (!dx && !dy) return true
    if (isAuthorityTileOpaque(this.map, this.doors, origin[0], origin[1]) || isAuthorityTileOpaque(this.map, this.doors, point[0], point[1])) return false
    return !dx || !dy || !isAuthorityTileOpaque(this.map, this.doors, origin[0] + dx, origin[1]) &&
      !isAuthorityTileOpaque(this.map, this.doors, origin[0], origin[1] + dy)
  }

  /** A route endpoint is only a range candidate. Source ray admission uses the
   * actual parent position after arrival and is rechecked before consumption. */
  private itemUseRange(origin: Position, target: AuthorityEntity,spellId:150|189=150): boolean {
    if (!this.sourceSpellWorld) return this.potionUseRange(origin, target)
    if (!(this.originalSpellAdmission instanceof AuthorityOriginalSpellAdmissionWorld || this.originalSpellAdmission instanceof AuthorityEditorSpellAdmissionWorld) || target.map !== this.map) return false
    const point = position(target), range = this.itemSpellContent?.definition(spellId)?.range
    if (range === undefined) return false
    const targetLocation = {low: point[1], high: point[0]}
    return authoritySpellRangeAllows(this.originalSpellAdmission, {from: {low: origin[1], high: origin[0]}, target, targetLocation, range}) &&
      (!same(origin, position(this.player)) || authoritySpellRayAllows(this.originalSpellAdmission, {parent: this.player, target, targetLocation}))
  }

  private applyHeldPotion(pending: PendingItemUse): Outcome<{inventory: ActorInventory; defaultAction: 'skip' | 'run'}> {
    let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined
    let published = false
    try {
      const heldSpell=this.heldItemSpell(pending.itemId),spellId=heldSpell?.spellId??150
      if (pending.epoch !== this.scriptEpoch || pending.map !== this.map || !pending.itemLease.isCurrent() || !pending.targetLease.isCurrent() ||
          (this.potionTarget(pending.targetId) !== pending.target && this.itemSpellTarget(pending.targetId,spellId) !== pending.target) ||
          !this.itemUseRange(position(this.player), pending.target,spellId)) throw new Error('Item or target changed during the approach')
      let defaultAction: 'skip' | 'run' = 'skip'
      transaction = this.scripts.engine.prepareDraft(draft => {
        const held = this.heldPotion(pending.itemId, draft)
        if (held?.view.entity === pending.item) {
          const runDefault = draft.invoke({scriptId: held.binding.scriptId!, attachmentId: `${pending.itemId}#1`, attachmentPoint: 1,
            attacheeId: pending.itemId, triggererId: this.player.id, extraId: pending.targetId, playerId: this.player.id})
          if (runDefault) throw new Error('The admitted potion hook must SkipDefault')
        } else {
          const spell = this.heldItemSpell(pending.itemId,draft)
          if (spell?.view.entity !== pending.item || this.itemSpellTarget(pending.targetId,spell.spellId) !== pending.target) throw new Error('The held spell item or eligible target changed')
          if(this.sourceSpellWorld)this.sourceSpellWorld.backend.assertUseReady(pending.target,draft,spell.spellId)
          else this.itemSpellBackend!.assertUseReady(pending.target,draft)
          this.originalSpellCasting!.stageItemUsed(spell!.view.entity,pending.target,draft)
          this.originalSpellRuns!.stageConsumed(spell!.view.entity,draft)
          this.items.destroy(pending.itemId,draft,{scriptId: 'engine:consume-food', attacheeId: pending.itemId, triggererId: this.player.id, playerId: this.player.id})
          defaultAction = 'run'
        }
      })
      transaction.commit()
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw new Error(inventory.message)
      // Complete the private projection before publication, while a genuine
      // latest transaction can still roll back a failed display/read binding.
      const {kind: _kind, ...view} = this.privateItemResult({kind: 'inventory', ...inventory})
      published = true
      transaction.flushEffects()
      this.syncAi(); this.aiActionsChanged = false
      return {inventory: view, defaultAction}
    } catch (error) {
      if (!published) transaction?.rollback()
      return {code: published ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_FAULT', message: published ?
        'Item use committed, but its presentation could not be published. Refresh inventory before another action' : errorMessage(error)}
    }
  }

  private useHeldItem(command: ItemUseCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh inventory before using an item')
    if (this.originalSpellCasting?.hasPending()) return this.reject(command.id, 'CASTING_BUSY', 'Finish the queued cast before using another item')
    try {if(this.heldSchematic(command.itemId))return this.useHeldSchematic(command)
      if(this.heldNewspaper(command.itemId))return this.useHeldNewspaper(command)
      if(this.heldWrittenText(command.itemId))return this.useHeldWrittenText(command)
      if(this.heldTechnicalManual(command.itemId))return this.useHeldTechnicalManual(command)
    }catch(error){return this.reject(command.id,'ITEM_USE_FAULT',errorMessage(error))}
    let committed = false
    try {
      // The Source PC motor has no item-approach adapter. Only the existing
      // genuine native spell item may enter its already-in-range idle path.
      const potion = this.options.pcMotion ? null : this.heldPotion(command.itemId), held = potion ?? this.heldItemSpell(command.itemId),
        spellId=held&&'spellId'in held?held.spellId:150,
        target = potion ? this.potionTarget(command.targetId) : this.itemSpellTarget(command.targetId,spellId)
      if (!held) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'This held item has no admitted Use capability')
      if (!target) return this.reject(command.id, 'UNKNOWN_TARGET', 'Choose a current admitted character target')
      const manager = this.world.entityManager as unknown as Manager
      const pending: PendingItemUse = {itemId: command.itemId, targetId: command.targetId, item: held.view.entity, target,
        map: this.map, epoch: this.scriptEpoch, itemLease: manager.captureEntityAllocation(held.view.entity as unknown as Entity),
        targetLease: manager.captureEntityAllocation(target as unknown as Entity)}
      const origin = position(this.player), inRange = this.itemUseRange(origin, target,spellId)
      if (this.options.pcMotion && !inRange) return this.reject(command.id, 'UNSUPPORTED_PC_MOTION_ITEM_APPROACH', 'This source movement profile supports item Use only while already in range')
      let path: Position[] | null = inRange ? [origin] : null
      if (!path) {
        const point = position(target)
        const radius = this.sourceSpellWorld ? this.itemSpellContent!.definition(spellId)!.range : 1
        for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
          const destination: Position = [point[0] + dx, point[1] + dy]
          if (destination[0] < 0 || destination[1] < 0 || destination[0] >= this.map.width * Sector.Width || destination[1] >= this.map.height * Sector.Height ||
              this.map.isTileBlocked(...destination) || !this.itemUseRange(destination, target,spellId)) continue
          const route = this.map.pathFind.findPath(this.player.base.location, new Location(destination)).map((row): Position => [row.x, row.y])
          if (route.length >= 2 && same(route[0]!, origin) && same(route.at(-1)!, destination) && (!path || route.length < path.length)) path = route
        }
      }
      if (!path) return this.reject(command.id, 'NO_PATH', 'No walkable approach reaches this target')
      if (path.length === 1) {
        const applied = this.applyHeldPotion(pending)
        if (applied.code !== undefined) {
          if (applied.code === 'ITEM_USE_COMMITTED') {
            committed = true
            this.lastCommand = {id: command.id, type: 'use-item', status: 'completed', result: {kind: 'use-item'}}
            this.publish()
          }
          return this.reject(command.id, applied.code, applied.message)
        }
        committed = true
        this.lastCommand = {id: command.id, type: 'use-item', status: 'completed', result: {kind: 'use-item'}}
        this.publish()
        return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', revision: this.revision,
          result: {kind: 'use-item', itemId: command.itemId, targetId: command.targetId, defaultAction: applied.defaultAction, inventory: applied.inventory}}
      }
      if(this.#npcHealingQueue?.hasGoal())return this.reject(command.id,'BUSY','Wait until healing finishes before approaching another target')
      this.movement = {commandId: command.id, path, index: 0, elapsedMs: 0, durationMs: STEP_DURATION_MS, startedAt: performance.now(), pendingItemUse: pending}
      this.lastCommand = {id: command.id, type: 'use-item', status: 'accepted'}
      this.publish()
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'accepted', revision: this.revision,
        targetId: command.targetId, path: path.map(point => [...point])}
    } catch (error) {
      if (!committed && this.movement?.commandId === command.id && this.movement.pendingItemUse) {
        this.movement = null
        this.lastCommand = {id: command.id, type: 'use-item', status: 'interrupted', code: 'ITEM_USE_UNAVAILABLE'}
      }
      return this.reject(command.id, committed ? 'ITEM_USE_COMMITTED' : 'ITEM_USE_UNAVAILABLE', committed ?
        'Item use committed, but its result could not be delivered. Refresh inventory before another action' : errorMessage(error))
    }
  }

  useTarget(command: TargetCommand) {
    const interactions = this.#corpseInteractions?.has(command.targetId) ? this.#corpseInteractions : this.doors.states.has(command.targetId) ? this.doors : this.scriptedUse?.has(command.targetId) ? this.scriptedUse :
      this.ownership.items.get(command.targetId)?.groundCapable ? this.ground :
        this.conversations?.targets.has(command.targetId) ? this.conversations : this.originalConversations?.targets.has(command.targetId) ? this.originalConversations : this.containers
    const prepared = interactions === this.doors && this.originalPortals?.supports(command.targetId) ?
      this.doors.prepareApproach(command.targetId, this.player) : interactions.prepare(command.targetId, this.player)
    if (prepared.code !== undefined) return this.reject(command.id, prepared.code, prepared.message)
    const { path, pending } = prepared
    const record = { id: command.id, type: 'use', targetId: command.targetId }
    if (path.length === 1) {
      const applied = this.applyUse(interactions, pending)
      if (applied.code !== undefined) return this.reject(command.id, applied.code, applied.message)
      this.invalidateConversations()
      this.lastCommand = { ...record, status: 'completed', result: applied.result }
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', targetId: command.targetId, path, result: applied.result, revision: this.revision }
    }
    const kind: PendingUseKind = interactions === this.#corpseInteractions ? 'corpse' : interactions === this.containers ? 'container' : interactions === this.ground ? 'ground' :
      interactions === this.conversations ? 'conversation' : interactions === this.originalConversations ? 'original-conversation' : interactions === this.scriptedUse ? 'script' : 'door'
    if(this.#npcHealingQueue?.hasGoal())return this.reject(command.id,'BUSY','Wait until healing finishes before approaching another target')
    // Use has no Run-intent field. This explicit host policy approaches with
    // Walk and retains the service's own logical arrival/range plan unchanged.
    if (this.options.pcMotion) return this.beginNativeMovement(command, path, path[path.length-1]!, false, pending, kind)
    this.movement = { commandId: command.id, path, index: 0, elapsedMs: 0,
      durationMs: STEP_DURATION_MS, startedAt: performance.now(), pendingUse: pending, pendingUseKind: kind }
    this.invalidateConversations()
    this.lastCommand = { ...record, status: 'accepted' }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'accepted', targetId: command.targetId, path: path.map(point => [...point]), revision: this.revision }
  }

  inspectContainer(command: TargetCommand) {
    const inspected = command.targetId===this.#corpseInteractions?.targetId ? this.#corpseInteractions.inspect(command.targetId,this.player) : this.containers.inspect(command.targetId, this.player)
    if (inspected.code !== undefined) return this.reject(command.id, inspected.code, inspected.message)
    // Contents travel only in this owner's acknowledgement. Public snapshots,
    // including later joins and observers, retain a summary without item data.
    const summary = { kind: inspected.result.kind, targetId: command.targetId }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: 'inspect', targetId: command.targetId, status: 'completed', result: summary }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', targetId: command.targetId, result: this.privateItemResult(inspected.result), revision: this.revision }
  }

  /** Modern owner hover/base-description command. Native selected detail
   * windows/action checks remain separately gated; this is not native32. Text
   * is private, while successful SAP_EXAMINE effects use ordinary authority
   * transactions and publication. No implicit script replay on stale replies. */
  private examineObject(command: ExamineCommand) {
    const complete = (supported: boolean, text = '', defaultAction: 'run' | 'skip' = 'run', details?: SelectedObjectDetails | null) => ({
      ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
      mapId: this.mapId, ...(this.travel ? {mapEpoch: this.mapEpoch} : {}), scriptEpoch: this.scriptEpoch,
      result: {kind: 'examine', targetId: command.targetId, supported, text, defaultAction, ...(details === undefined ? {} : {details})}, revision: this.revision,
    })
    if (command.targetId === null) return complete(true)
    const entity = authorityEntities(this.map).find(row => row.map === this.map &&
      (row === this.player ? command.targetId === ACTOR_ID : row.sourcePath === command.targetId))
    if (!entity || entity.base.flags.hasAny(['Destroyed', 'DontDraw', 'Inventory']) || (entity.scriptOff ?? entity.base.flags.has('Off')) ||
        entity.item && entity.ground !== true || !this.liveReferences?.handleFor(entity)) {
      return this.reject(command.id, 'UNKNOWN_TARGET', 'This object is not available on the active map')
    }
    const handle = this.liveReferences.handleFor(entity)!, observer = this.player, observerHandle = this.liveReferences.handleFor(observer)!
    let script: ReturnType<AuthorityScripts['prepareExamine']> = null
    try {script = this.scripts.prepareExamine(entity === this.player ? ACTOR_ID : entity.sourcePath, ACTOR_ID); script?.commit()}
    catch (error) {script?.rollback(); return this.reject(command.id, 'SCRIPT_FAULT', errorMessage(error))}
    let text = '', supported = true, descriptionFailure: unknown, details: SelectedObjectDetails | null | undefined, townmapChanged = false
    const runDefault = !script || script.runDefault
    if (runDefault && !this.objectDescriptions) supported = false
    if (runDefault && this.objectDescriptions) {
      try {
        if (this.liveReferences.resolve(handle)?.entity !== entity) throw Object.assign(new Error('Examine allocation retired'), {code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION'})
        text = describeOriginalObject(this.objectDescriptions, entity, this.player, {
          editor: false, readInt: readConvertedDescriptionField, playerName: readConvertedPlayerName, sameObject: (a, b) => a === b,
          metBefore: (npc, pc) => {
            const reaction = this.originalSocial?.reaction
            if (!reaction?.snapshot().npcs.some(row => row.id === npc.id)) throw Object.assign(new Error('Examine meeting memory is unavailable'), {code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION'})
            return reaction.met(npc.id, pc.id)
          },
        })
        if (this.selectedDetailText && this.selectedIcons) details = describeAuthoritySelectedObject({entity, observer, text,
          content: this.selectedDetailText, icons: this.selectedIcons,
          assertCurrent: subject => {
            const expected = subject === entity ? handle : subject === observer ? observerHandle : null
            if (!expected || this.liveReferences?.resolve(expected)?.entity !== subject) throw new OriginalSelectedDetailsError('selected allocation expired')
          }, markTownmap: subject => {
            if (!this.townmaps) throw new OriginalSelectedDetailsError('source-backed townmap notes are unavailable')
            const pending = this.townmaps.prepareSceneryNote(subject, (target, nullObserver) => {
              if (!this.objectDescriptions) throw new OriginalSelectedDetailsError('townmap note descriptions are unavailable')
              return describeOriginalObject(this.objectDescriptions, target, nullObserver, {
                editor: false, readInt: readConvertedDescriptionField, playerName: readConvertedPlayerName,
                sameObject: (a, b) => a === b,
                metBefore: () => {throw new OriginalSelectedDetailsError('a Scenery note cannot request NPC meeting memory')},
              })
            })
            pending.apply(); townmapChanged ||= pending.changed
          }, hour: () => {
            if (!this.calendar) throw new OriginalSelectedDetailsError('the world calendar is unavailable')
            return originalDateTimeHour(this.calendar.dateTimeAt(this.scripts.clockMs))
          }})
      } catch (error) {
        if (errorCode(error) !== 'UNSUPPORTED_ORIGINAL_DESCRIPTION') descriptionFailure = error
        supported = false
      }
    }
    if (script) {
      // A successful veto retains effects too. Formatting availability cannot
      // undo a committed hook or invite the client to execute it a second time.
      try {script.flushEffects()} catch (error) {descriptionFailure ??= error}
      try {this.syncAi(); this.aiActionsChanged = false} catch (error) {descriptionFailure ??= error}
      // Publication is attempted even if a later display/AI stage faults.
      // Never roll back or silently replay an already committed hook.
      try {this.publish()} catch (error) {descriptionFailure ??= error}
    }
    // A scriptless native Scenery detail can append a note. Publish its new
    // revision before invalidation so an open owner pane accepts the refresh.
    if (townmapChanged) {
      try {
        if (!script) this.publish()
        this.io?.to('authority:owner').emit('authority:townmap', {version: PROTOCOL_VERSION, actorId: ACTOR_ID,
          epoch: this.scriptEpoch, revision: this.revision, mapId: this.mapId, mapEpoch: this.mapEpoch})
      } catch (error) {descriptionFailure ??= error}
    }
    if (descriptionFailure !== undefined) return this.reject(command.id, script ? 'COMMITTED_EXAMINE_FAULT' : 'EXAMINE_UNAVAILABLE',
      script ? 'The Examine hook committed, but its display or publication failed' : 'The current description could not be read')
    return complete(supported, text, runDefault ? 'run' : 'skip', details)
  }

  inspectInventory(command: CommandBase) {
    const inventory = this.ownership.actorInventory()
    if (inventory.code !== undefined) return this.reject(command.id, inventory.code, inventory.message)
    try { this.equipment?.validateCurrent() }
    catch (_) { return this.reject(command.id, 'EQUIPMENT_UNAVAILABLE', 'Equipment content changed or could not be safely verified') }
    // A private read consumes its command id without invalidating inspected
    // revisions or replacing another client's public completion record.
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.privateItemResult({ kind: 'inventory', ...inventory }), revision: this.revision }
  }

  inspectCompanions(command: CommandBase) {
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.companions.view(), revision: this.revision }
  }

  inspectCombat(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: { kind: 'combat', ...this.privateCombatView() }, revision: this.revision }
    } catch (_) { return this.reject(command.id, 'COMBAT_UNAVAILABLE', 'Combat state could not be safely verified') }
  }

  /** Private intentions include a bounded approach; public CombatAction remains
   * an actual strike. No movement plan grants original campaign combat support. */
  private privateCombatView() {
    if(this.#nativeCombatRuntime&&this.sourceSpellWorld){
      let result:ReturnType<AuthorityServer['nativePcCombatView']>|undefined
      const tx=this.scripts.engine.prepareDraft(draft=>{result=this.nativePcCombatView(draft)},{scriptId:'engine:pc-combat-view',line:0})
      try{return result!}finally{tx.rollback()}
    }
    const view = this.combat.privateView()
    if (!view.supported) return view
    if (this.movement?.pendingAttack) return {...view, busy: true, canCancel: view.actor.life === 'conscious'}
    if (this.movement || !this.combat.canAct(ACTOR_ID) || view.busy) return view
    return {...view, targets: view.targets.map(target => {
      if (target.attackable) return target
      try {this.combat.planApproach(ACTOR_ID, target.id); const {reason: _reason, ...row} = target; return {...row, attackable: true}}
      catch (error) {
        if (!['NO_PATH', 'ATTACK_UNAVAILABLE', 'UNSUPPORTED_COMBAT_WEAPON'].includes(String(errorCode(error)))) throw error
        return {...target, reason: errorMessage(error)}
      }
    })}
  }

  changeCombat(command: CombatCommand) {
    if(this.#nativeCombatRuntime&&this.sourceSpellWorld){const failure=this.nativeCombatLifetimeFailure(command);return failure??this.changeNativePcCombat(command)}
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh combat before issuing another intention')
    if (command.type === 'attack') {
      try {
        const {target, path} = this.combat.planApproach(ACTOR_ID, command.targetId)
        if (path.length > 1) {
          if (this.#npcHealingQueue?.hasGoal()) return this.reject(command.id, 'BUSY', 'Wait until healing finishes before approaching an opponent')
          const previous = this.lastCommand, manager = this.world.entityManager as unknown as Manager
          const pendingAttack: PendingAttack = {targetId: command.targetId, target, map: this.map,
            player: this.player, combat: this.combat, scripts: this.scripts, world: this.world,
            manager, playerLease: manager.captureEntityAllocation(this.player as unknown as Entity),
            mapEpoch: this.mapEpoch, scriptEpoch: this.scriptEpoch, combatEpoch: this.combat.publicView()!.epoch,
            targetLease: manager.captureEntityAllocation(target as unknown as Entity), targetPosition: position(target), steps: 0, replans: 0}
          this.movement = {commandId: command.id, path, index: 0, elapsedMs: 0, durationMs: STEP_DURATION_MS, startedAt: performance.now(), pendingAttack}
          this.lastCommand = {id: command.id, type: 'attack', targetId: command.targetId, status: 'accepted'}
          let result
          try {result = {kind: 'combat', ...this.privateCombatView()}}
          catch (error) {this.movement = null; this.lastCommand = previous; throw error}
          this.invalidateConversations(); this.publish()
          return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'accepted', result,
            path: path.map(point => [...point]), revision: this.revision}
        }
      } catch (error) {return this.reject(command.id, String(errorCode(error) ?? 'COMBAT_UNAVAILABLE'), errorMessage(error))}
    } else if (this.movement?.pendingAttack) {
      const movement = this.movement
      this.movement = null
      let result
      try {result = {kind: 'combat', ...this.privateCombatView()}}
      catch (error) {this.movement = movement; return this.reject(command.id, 'COMBAT_UNAVAILABLE', errorMessage(error))}
      this.lastCommand = {id: command.id, type: 'cancel-attack', status: 'completed', result: {kind: 'combat'}}
      this.publish()
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision}
    }
    let transaction: ReturnType<AuthorityCombat['attack']> | undefined
    let result
    try {
      transaction = command.type === 'attack' ? this.combat.attack(ACTOR_ID, command.targetId) : this.combat.cancel(ACTOR_ID)
      transaction.apply()
      result = { kind: 'combat', ...this.privateCombatView() }
    } catch (error) {
      transaction?.rollback()
      transaction?.discard()
      const code = errorCode(error)
      const allowed = ['COMBAT_UNAVAILABLE', 'ATTACK_UNAVAILABLE', 'CANNOT_CANCEL_ATTACK', 'UNKNOWN_COMBAT_ACTOR', 'UNSUPPORTED_COMBAT_WEAPON']
      return this.reject(command.id, typeof code === 'string' && allowed.includes(code) ? code : 'COMBAT_UNAVAILABLE', errorMessage(error))
    }
    transaction.publish(); transaction.discard()
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'combat' } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
  }

  private nativeCombatLifetimeFailure(command:{id:number;expectedRevision:number;scriptEpoch?:number}) {
    if(command.scriptEpoch!==this.scriptEpoch)return this.reject(command.id,'STALE_SCRIPT_EPOCH','The world was restored; refresh combat before issuing another intention')
    if(!integer(command.expectedRevision)||command.expectedRevision<0||command.expectedRevision>this.revision)return this.reject(command.id,'STALE_REVISION','Refresh combat before issuing another intention')
    // Queued original intentions run after the current complete frame. Their
    // operands and capabilities are re-read in the actual World transaction;
    // unrelated clock/script revisions do not expire an explicit choice.
    return null
  }
  private nativePcCombatView(draft:ScriptTransactionDraft,admitNextAttack=true) {
    const world=this.sourceSpellWorld!,api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      status=api.readAuthorityOriginalPcCombatIntention(world,this.player,draft,admitNextAttack),vitals=(row:typeof status.actor)=>({life:row.life,health:row.hitPoints,maxHealth:row.maxHitPoints,fatigue:row.fatiguePoints,maxFatigue:row.maxFatigue})
    return {supported:true as const,backend:'source-native' as const,actorId:ACTOR_ID,actor:{id:ACTOR_ID,...vitals(status.actor)},
      phase:this.movement?'busy' as const:status.phase,busy:!!this.movement||status.phase!=='idle',canCancel:!this.movement&&status.canCancel,
      outcome:status.actor.life==='conscious'?'ongoing' as const:'defeat' as const,
      targets:[{id:status.targetEntity.id,label:(this.itemDisplay?.labelFor(status.targetEntity,'Opponent')??'Opponent').trim().slice(0,128)||'Opponent',
        attackable:!this.movement&&status.canAttack,...(status.reason?{reason:status.reason}:this.movement?{reason:'Finish moving before attacking.'}:{}),vitals:vitals(status.target)}]}
  }
  private changeNativePcCombat(command:CombatCommand) {
    let tx:PreparedScriptTransaction|undefined,published=false,result:({kind:'combat'}&ReturnType<AuthorityServer['nativePcCombatView']>)|undefined
    let refusal:{code:'ATTACK_UNAVAILABLE'|'CANNOT_CANCEL_ATTACK';message:string}|undefined
    try{
      const world=this.sourceSpellWorld!,api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      tx=this.scripts.engine.prepareDraft(draft=>{
        const status=api.readAuthorityOriginalPcCombatIntention(world,this.player,draft)
        if(command.type==='attack'){
          if(this.movement||command.targetId!==status.targetEntity.id||!status.canAttack){refusal={code:'ATTACK_UNAVAILABLE',message:status.reason??'Choose an available opponent'};return}
          if(api.requestAuthorityOriginalSourcePcAttack(world,this.player,status.targetEntity,-1,draft)!==1){refusal={code:'ATTACK_UNAVAILABLE',message:'Your attack could not be started'};return}
        }else{
          if(this.movement||!status.canCancel){refusal={code:'CANNOT_CANCEL_ATTACK',message:'The current action cannot be cancelled'};return}
          if(api.cancelAuthorityOriginalSourcePcAttack(world,this.player,draft)!==1){refusal={code:'CANNOT_CANCEL_ATTACK',message:'The current action cannot be cancelled'};return}
        }
        // Cleanup can have an unapplied AID write. Its ACK projects candidate
        // phase/resources; next-attack admission waits for the committed pose.
        result={kind:'combat',...this.nativePcCombatView(draft,command.type!=='cancel-attack')}
      },{scriptId:'engine:pc-combat-command',line:0})
      if(refusal){tx.rollback();return this.reject(command.id,refusal.code,refusal.message)}
      tx.commit();published=true;tx.flushEffects()
      if(tx.publicationErrors.length)throw Error(tx.publicationErrors[0]!.message)
      this.assertHealthyWorld();this.invalidateConversations()
      this.lastCommand={id:command.id,type:command.type,status:'completed',result:{kind:'combat'}};this.publish()
      return{ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',result:result!,revision:this.revision}
    }catch(error){
      if(!published)tx?.rollback()
      else{this.worldFault??=new Error('PC combat command committed but publication failed: '+errorMessage(error));void this.stop()}
      console.error('Original player combat command failed:',authorityFaultReasons(error))
      const code=String(errorCode(error));return this.reject(command.id,published?'COMBAT_COMMITTED':['ATTACK_UNAVAILABLE','CANNOT_CANCEL_ATTACK'].includes(code)?code:'COMBAT_UNAVAILABLE',published?'Refresh the world after this combat action':['ATTACK_UNAVAILABLE','CANNOT_CANCEL_ATTACK'].includes(code)?errorMessage(error):'Combat is unavailable for this action')
    }
  }
  changeEquipment(command: EquipmentCommand) {
    if(command.type==='combat-mode'&&this.options.pcMotion&&this.sourceSpellWorld){const failure=this.nativeCombatLifetimeFailure(command);return failure??this.changeNativePcCombatMode(command)}
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh your inventory before changing equipment')
    let transaction: Transaction | undefined, result: ItemResult
    try {
      transaction = command.type === 'equip' ? this.equipment.equip(command.itemId, command.slot) :
        command.type === 'unequip' ? this.equipment.unequip(command.slot) : this.equipment.setCombatMode(command.enabled)
      transaction.apply()
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw Object.assign(new Error(inventory.message), { code: inventory.code })
      result = this.privateItemResult({ kind: command.type, inventory })
    } catch (failure) {
      transaction?.rollback()
      const allowed = ['EQUIPMENT_UNAVAILABLE', 'UNKNOWN_ITEM', 'INVALID_SLOT', 'INCOMPATIBLE_ITEM', 'HANDEDNESS_CONFLICT']
      const code = allowed.includes(String(errorCode(failure))) ? String(errorCode(failure)) : 'EQUIPMENT_UNAVAILABLE'
      return this.reject(command.id, code, code === 'EQUIPMENT_UNAVAILABLE' ? 'Equipment could not be changed safely' : errorMessage(failure))
    }
    this.invalidateConversations()
    this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
  }

  private changeNativePcCombatMode(command:Extract<EquipmentCommand,{type:'combat-mode'}>) {
    let transaction:PreparedScriptTransaction|undefined,published=false
    try {
      const world=this.sourceSpellWorld!
      const api=require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
      if(!api.readAuthorityOriginalPcCombatMode(world,this.player))return this.reject(command.id,'EQUIPMENT_UNAVAILABLE','Combat stance is unavailable for this character')
      transaction=this.scripts.engine.prepareDraft(draft=>{api.setAuthorityOriginalPcCombatMode(world,this.player,command.enabled,draft)},{scriptId:'engine:pc-combat-mode',line:0})
      transaction.commit()
      const inventory=this.ownership.actorInventory()
      if(inventory.code!==undefined)throw Object.assign(new Error(inventory.message),{code:inventory.code})
      const result=this.privateItemResult({kind:command.type,inventory})
      if(result.inventory.nativeCombatMode?.enabled!==command.enabled)throw Error('Committed PC combat stance cannot be projected')
      published=true;transaction.flushEffects()
      if(transaction.publicationErrors.length)throw Error(transaction.publicationErrors[0]!.message)
      this.assertHealthyWorld();this.invalidateConversations()
      this.lastCommand={id:command.id,type:command.type,status:'completed',result:{kind:command.type}}
      this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',result,revision:this.revision}
    }catch(failure){
      if(!published)transaction?.rollback()
      else {this.worldFault??=new Error('PC combat stance committed but publication failed: '+errorMessage(failure));void this.stop()}
      return this.reject(command.id,published?'COMBAT_MODE_COMMITTED':'EQUIPMENT_UNAVAILABLE',published?'Refresh the world after changing combat stance':errorMessage(failure))
    }
  }

  orderCompanion(command: CompanionOrderCommand) {
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh companions before giving another order')
    const ordered = this.companions.order(command.targetId, command.order)
    if (ordered.code !== undefined) return this.reject(command.id, ordered.code, ordered.message)
    if (ordered.changed) {
      this.invalidateConversations()
      // Companion identity, leader and selected order remain owner-private.
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'companion-order' } }
      this.publish()
    }
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: ordered.result, revision: this.revision }
  }

  inspectJournal(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: { kind: 'journal', ...this.conversations.journal(), character: this.characterView() }, revision: this.revision }
    } catch (_) { return this.reject(command.id, 'QUEST_UNAVAILABLE', 'The quest journal could not be safely read') }
  }

  inspectTownmap(command: TownmapCommand) {
    try {
      const projection = this.townmaps?.projection(command.townmapId) ?? {supported: false, identity: null, knownMaps: [], selected: null}
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
        mapId: this.mapId, mapEpoch: this.mapEpoch, scriptEpoch: this.scriptEpoch,
        result: {kind: 'townmap', ...projection}, revision: this.revision}
    } catch (_) {return this.reject(command.id, 'TOWNMAP_UNAVAILABLE', 'The town map could not be safely read')}
  }

  /** Campaign tiers stay in the controlled owner's private character responses. */
  private characterView(): ReturnType<CharacterProgression['view']> {
    const view = this.progression.view(), campaign = this.originalCampaign
    if (!campaign || !view.supported || !('skills' in view) || !view.skills) return view
    const playerId = this.player.id
    const basicTraining = readCharacterBasicTrainingView({ profile: 'original-basic-training-v1',
      tiers: Array.from({ length: 12 }, (_, skillId) => campaign.skillTraining(playerId, skillId)) })
    return { ...view, skills: Object.freeze({ ...view.skills, basicTraining }) }
  }

  inspectCharacter(command: CommandBase) {
    try {
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.characterView(), revision: this.revision }
    } catch (_) { return this.reject(command.id, 'PROGRESSION_UNAVAILABLE', 'Character progression could not be safely read') }
  }

  characterCreation(command: CreationCommand | PlainCommand) {
    let transaction: Transaction | undefined
    try {
      if (command.type === 'creation') return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.progression.creationView(), revision: this.revision }
      if (command.type === 'preview-character') return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: this.progression.previewCreation(command.build), revision: this.revision }
      if (command.type !== 'create-character') throw new Error('Invalid creation command')
      if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh character creation before accepting a build')
      if (this.movement || this.paused) return this.reject(command.id, 'BUSY', 'The world must be idle before character creation')
      transaction = prepareOwnWrites(this.progression.creationWrites(command.build))
      transaction.apply()
      this.equipment.validateCurrent(); this.combat.validateCurrent()
      const creation = this.progression.creationView(), character = this.characterView()
      const owned = this.ownership.actorInventory()
      if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
      const inventory = this.privateItemResult({ kind: 'inventory', ...owned })
      this.invalidateConversations()
      this.lastCommand = { id: command.id, type: 'create-character', status: 'completed', result: { kind: 'create-character' } }
      this.scriptTickAt = performance.now()
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
        result: { kind: 'create-character', creation, character, inventory }, revision: this.revision }
    } catch (failure) {
      transaction?.rollback()
      const code = errorCode(failure)
      return this.reject(command.id, code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE' ? code : 'CREATION_UNAVAILABLE',
        code === 'INVALID_CREATION' || code === 'CREATION_UNAVAILABLE' ? errorMessage(failure) : 'Character creation could not be safely verified')
    }
  }

  buyAttribute(command: AttributeCommand) {
    try { this.originalConversations?.invalidate() } catch (error) { return this.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error)) }
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before purchasing')
    }
    let transaction: Transaction | undefined, character: ReturnType<CharacterProgression['view']>
    let inventory: ActorInventory
    try {
      transaction = prepareOwnWrites(this.progression.purchaseWrites(command.statId))
      transaction.apply()
      character = this.characterView()
      const owned = this.ownership.actorInventory()
      if (owned.code !== undefined) throw Object.assign(new Error(owned.message), { code: owned.code })
      inventory = this.privateItemResult({ kind: 'buy-attribute', inventory: owned }).inventory!
    } catch (failure) {
      transaction?.rollback()
      const code = ['INSUFFICIENT_POINTS', 'ATTRIBUTE_AT_MAX', 'PROGRESSION_UNAVAILABLE', 'INVENTORY_UNAVAILABLE'].includes(String(errorCode(failure))) ?
        String(errorCode(failure)) : 'PROGRESSION_UNAVAILABLE'
      return this.reject(command.id, code, code === 'INSUFFICIENT_POINTS' ? 'Not enough Character Points.' :
        code === 'ATTRIBUTE_AT_MAX' ? 'Attribute is at its maximum.' : code === 'INVENTORY_UNAVAILABLE' ?
          'Carried item weights could not be safely verified.' : 'Character progression could not be safely updated')
    }
    this.invalidateConversations()
    // Attribute choices, balances and derived values stay in the owner's ACK.
    this.lastCommand = { id: command.id, type: 'buy-attribute', status: 'completed', result: { kind: 'buy-attribute' } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
      result: { kind: 'buy-attribute', statId: command.statId, character, inventory }, revision: this.revision }
  }

  buySkill(command: SkillCommand) {
    if(this.progression.disciplineRules)return this.buyTechnical(command)
    try {this.originalConversations?.invalidate()} catch (error) {return this.reject(command.id, 'ORIGINAL_DIALOGUE_FAULT', errorMessage(error))}
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'The character view changed; refresh it before purchasing')
    let transaction: Transaction | undefined, character: ReturnType<CharacterProgression['view']>
    try {
      transaction = prepareOwnWrites(this.progression.skillPurchaseWrites(command.skillId))
      transaction.apply()
      character = this.characterView()
    } catch (error) {
      transaction?.rollback()
      const code = errorCode(error)
      return this.reject(command.id, ['INSUFFICIENT_POINTS', 'SKILL_AT_MAX', 'SKILL_STAT_LIMIT', 'SKILLS_UNAVAILABLE', 'CREATION_REQUIRED', 'INVALID_COMMAND'].includes(String(code)) ? String(code) : 'PROGRESSION_UNAVAILABLE',
        errorMessage(error))
    }
    this.invalidateConversations()
    // Rank choices and the remaining CP bank belong only to the owner's ACK.
    this.lastCommand = {id: command.id, type: 'buy-skill', status: 'completed', result: {kind: 'buy-skill'}}
    this.publish()
    return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed',
      result: {kind: 'buy-skill', skillId: command.skillId, character}, revision: this.revision}
  }

  private inspectSchematics(command:CommandBase){
    try{return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,
      result:this.#schematics?.view()??{kind:'schematics',supported:false}}}
    catch(error){return this.reject(command.id,'SCHEMATICS_UNAVAILABLE',errorMessage(error))}
  }

  private craftSchematic(command:CraftCommand){
    if(!this.currentRevision(command.expectedRevision))return this.reject(command.id,'STALE_REVISION','Refresh schematics before combining items')
    if(!this.#schematics)return this.reject(command.id,'SCHEMATICS_UNAVAILABLE','Schematic crafting is unavailable for this character')
    let tx:PreparedScriptTransaction|undefined,published=false
    try{
      let outputs:readonly string[]=[]
      tx=this.scripts.engine.prepareDraft(draft=>{outputs=this.#schematics!.craft(command.schematicId,draft)})
      tx.commit()
      const owned=this.ownership.actorInventory();if(owned.code!==undefined)throw new Error(owned.message)
      const {kind:_kind,...inventory}=this.privateItemResult({kind:'inventory',...owned}),schematics=this.#schematics.view()
      // Keep every projection inside the undo window, including recipe
      // readiness after consumption. Publication is the irreversible boundary.
      published=true;tx.flushEffects()
      if(tx.publicationErrors.length)throw new Error(tx.publicationErrors[0]!.message)
      this.assertHealthyWorld();this.syncAi();this.aiActionsChanged=false
      this.lastCommand={id:command.id,type:'craft',status:'completed',result:{kind:'craft'}};this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',revision:this.revision,
        result:{kind:'craft',schematicId:command.schematicId,outputs:[...outputs],inventory,schematics}}
    }catch(error){
      if(!published)tx?.rollback()
      else{this.worldFault??=new Error('Crafting committed but publication failed: '+errorMessage(error));void this.stop()}
      return this.reject(command.id,published?'CRAFT_COMMITTED':'CRAFT_FAULT',errorMessage(error))
    }
  }

  private buyTechnical(command:DisciplineCommand|SkillCommand){
    if(!this.currentRevision(command.expectedRevision))return this.reject(command.id,'STALE_REVISION','The character view changed; refresh it before learning')
    if(!this.#expertiseEffects||!this.progression.disciplineRules)return this.reject(command.id,'DISCIPLINES_UNAVAILABLE','Technical learning is unavailable for this character')
    let tx:PreparedScriptTransaction|undefined,published=false
    try{
      tx=this.scripts.engine.prepareDraft(draft=>{
        if(command.type==='learn-discipline')this.#expertiseEffects!.learn(command.disciplineId,draft)
        else this.#expertiseEffects!.purchaseSkill(command.skillId,draft)
      })
      tx.commit()
      const character=this.characterView(),owned=this.ownership.actorInventory()
      if(owned.code!==undefined)throw new Error(owned.message)
      const {kind:_kind,...inventory}=this.privateItemResult({kind:'inventory',...owned})
      // Every private projection is prepared while rollback is still possible.
      published=true;tx.flushEffects()
      if(tx.publicationErrors.length)throw new Error(tx.publicationErrors[0]!.message)
      this.assertHealthyWorld();this.invalidateConversations()
      this.lastCommand={id:command.id,type:command.type,status:'completed',result:{kind:command.type}}
      this.publish()
      return {ok:true,version:PROTOCOL_VERSION,id:command.id,actorId:ACTOR_ID,status:'completed',result:{kind:command.type,...(command.type==='learn-discipline'?{disciplineId:command.disciplineId}:{skillId:command.skillId}),character,inventory},revision:this.revision}
    }catch(error){
      if(!published)tx?.rollback()
      else{this.worldFault??=new Error('Technical learning committed but publication failed: '+errorMessage(error));void this.stop()}
      // A guarded native draft adds source diagnostics around a domain error.
      // Preserve only these known purchase refusals through that bounded chain.
      const refusals=['INSUFFICIENT_POINTS','DISCIPLINE_AT_MAX','DISCIPLINE_INTELLIGENCE','SKILL_AT_MAX','SKILL_STAT_LIMIT']
      let code='DISCIPLINES_UNAVAILABLE',cause:unknown=error
      for(let depth=0;depth<8&&cause instanceof Error;depth++,cause=cause.cause){const value=String(errorCode(cause));if(refusals.includes(value)){code=value;break}}
      return this.reject(command.id,published?'LEARNING_COMMITTED':code,errorMessage(error))
    }
  }

  converse(socket: CommandSocket, command: TargetCommand | ReplyCommand | CloseConversationCommand) {
    if (command.type === 'reply' && !this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The world changed; speak to the NPC again')
    }
    const source = this.originalConversations?.targets.has(command.targetId) ? this.originalConversations : null
    let outcome
    try {
      if (command.type === 'talk') {
        this.merchants?.invalidate(socket)
        if (source && this.conversations.active && this.conversations.active.socket !== socket) return this.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
        if (!source) {
          if (this.originalConversations?.active && this.originalConversations.active.socket !== socket) return this.reject(command.id, 'CONVERSATION_BUSY', 'Another owner session is speaking to this NPC')
          this.originalConversations?.invalidate(socket)
        }
      }
      const service = source ?? this.conversations
      outcome = command.type === 'talk' ? service.talk(command.targetId, socket, this.player) :
        command.type === 'close-conversation' ? service.closeConversation(command, socket, this.player) : service.reply(command as ReplyCommand, socket, this.player)
    } catch (_) {
      return this.reject(command.id, 'QUEST_UNAVAILABLE', 'The conversation could not be safely read')
    }
    if (outcome.code !== undefined) return this.reject(command.id, outcome.code, outcome.message)
    if (source && command.type === 'talk') this.conversations.invalidate()
    const aiChanged = this.ai.cancel(this.activeConversation?.targetId, 'conversation')
    if (outcome.changed) {
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
      this.publish()
    } else if (aiChanged) this.publish(false)
    source?.recordRevision(this.mutationRevision)
    if (outcome.result.kind === 'merchant') this.merchants?.recordRevision(this.mutationRevision)
    const result = source && outcome.result.kind === 'conversation' ? { ...outcome.result, journal: this.conversations.journal(), character: this.characterView() } : outcome.result
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result, revision: this.revision }
  }

  private closeMerchant(socket: CommandSocket, command: CloseMerchantCommand) {
    if (!this.merchants) return this.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
    try {
      const result = this.merchants.close(socket, this.player, command.targetId, command.sessionId)
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: command.type } }
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision }
    } catch (error) { return this.reject(command.id, errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT', errorMessage(error)) }
  }

  private buyMerchant(socket: CommandSocket, command: BuyMerchantCommand) {
    if (!this.merchants) return this.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh the merchant before purchasing')
    const unchanged = () => this.merchants!.offerUnchanged(socket, this.player, command.targetId, command.sessionId, command.offerId)
    try {
      const purchased = this.merchants.buy(socket, this.player, command.targetId, command.sessionId, command.offerId)
      if (purchased.publicationFault) console.error('Committed merchant publication:', purchased.publicationFault)
      if (!purchased.outcome.ok) {
        if (purchased.outcome.hooksRan) {
          this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'merchant-purchase-rejected' } }
          this.publish()
        }
        return { ...this.reject(command.id, purchased.outcome.reason === 'insufficient-funds' ? 'INSUFFICIENT_GOLD' : 'MERCHANT_ITEM_REJECTED',
          purchased.outcome.reason === 'insufficient-funds' ? 'You do not have enough Gold for this offer' : 'The item transfer was refused; no payment was made'),
          ...(!purchased.outcome.hooksRan && unchanged() ? { merchantUnchanged: true } : {}) }
      }
      this.lastCommand = { id: command.id, type: command.type, status: 'completed', result: { kind: 'merchant' } }
      // Successful preparation installed a replacement lease with no revision
      // yet. It survives this purchase publication, then binds to that mutation.
      try { this.publish(); this.merchants.recordRevision(this.mutationRevision) }
      catch {
        // Goods/Gold already committed. Revoke the undisclosed replacement
        // capability; a later mutation must never inherit an unbound lease.
        this.merchants.retire(socket)
        return this.reject(command.id, 'PURCHASE_COMMITTED', 'The purchase committed, but its view could not be published. Refresh your inventory and speak to the merchant again')
      }
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result: purchased.page!, revision: this.revision }
    } catch (error) {
      return { ...this.reject(command.id, errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT', errorMessage(error)),
        ...(unchanged() ? { merchantUnchanged: true } : {}) }
    }
  }

  private sellMerchant(socket: CommandSocket, command: SellMerchantCommand) {
    if (!this.merchants) return this.reject(command.id, 'MERCHANT_EXPIRED', 'No merchant session is active')
    if (!this.currentRevision(command.expectedRevision)) return this.reject(command.id, 'STALE_REVISION', 'Refresh the merchant before selling')
    const unchanged = () => this.merchants!.offerUnchanged(socket, this.player, command.targetId, command.sessionId, command.offerId, 'sell')
    try {
      const sold = this.merchants.sell(socket, this.player, command.targetId, command.sessionId, command.offerId)
      if (sold.publicationFault) console.error('Committed merchant publication:', sold.publicationFault)
      this.lastCommand = { id: command.id, type: command.type, status: 'completed',
        result: { kind: sold.outcome.ok ? 'merchant' : 'merchant-sale-rejected' } }
      // Goods, payment and permitted hook effects have already committed.
      // Revoke a replacement capability if publishing fails; an ACK failure
      // must never imply that retrying the old sale is safe.
      try { this.publish(); this.merchants.recordRevision(this.mutationRevision) }
      catch {
        this.merchants.retire(socket)
        return this.reject(command.id, 'SALE_COMMITTED', 'The merchant transaction committed, but its view could not be published. Refresh your inventory and speak to the merchant again')
      }
      if (!sold.outcome.ok) return this.reject(command.id, 'MERCHANT_ITEM_REJECTED', 'The item transfer was refused; no payment was made')
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result: sold.page!, revision: this.revision }
    } catch (error) {
      return { ...this.reject(command.id, errorCode(error) === 'MERCHANT_EXPIRED' ? 'MERCHANT_EXPIRED' : 'ORIGINAL_MERCHANT_FAULT', errorMessage(error)),
        ...(unchanged() ? { merchantUnchanged: true } : {}) }
    }
  }

  /** Invalidation context only. Approved targets still come exclusively from
   * the genuine private item result. Neither resource clocks nor another
   * actor's sequence can cause an owner inventory request. */
  private itemSpellActionContext(): string | null {
    return this.itemSpellBackend ? JSON.stringify([this.combat.canAct(this.player.id), this.combat.isBusy(this.player.id),
      ...(this.sourceSpellWorld ? [this.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET,150) !== null,this.itemSpellTarget(this.player.id,150)!==null,
        this.itemSpellContent?.definition(189)&&this.spellEyeCandyContent?.definition(189,2)?[this.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET,189)!==null,this.itemSpellTarget(this.player.id,189)!==null]:false] : [])]) : null
  }
  private itemSpellInventoryContext(snapshot: {resources?: ReturnType<AuthorityResources['publicView']>; combat?: ReturnType<AuthorityCombat['publicView']>}): string | null {
    if (!this.itemSpellBackend) return null
    if (this.sourceSpellWorld) {
      const rows = snapshot.resources?.actors.filter(actor => actor.id === this.player.id || actor.id === ORIGINAL_SALVE_17190_TARGET)
      if (!rows || rows.length !== 2) throw new Error('Selected source item-spell inventory context is unavailable')
      return JSON.stringify([this.scriptEpoch, this.mapId, snapshot.resources!.epoch,
        rows.map(actor => [actor.id, actor.profile, actor.life, actor.hitPoints, actor.maxHitPoints, actor.fatiguePoints, actor.maxFatigue]),
        this.itemSpellActionContext()])
    }
    const resources = snapshot.resources, actor = resources?.actors.find(row => row.id === this.player.id),
      combat = snapshot.combat?.actors.find(row => row.id === this.player.id)
    if (!resources || !actor || !combat) throw new Error('Controlled item-spell inventory context is unavailable')
    return JSON.stringify([this.scriptEpoch, this.mapId, resources.epoch, actor.id, actor.profile, actor.life,
      actor.hitPoints, actor.maxHitPoints, actor.fatiguePoints, actor.maxFatigue, this.itemSpellActionContext()])
  }

  privateItemResult<T extends ItemResult>(result: T): T {
    // Ownership validation, approach signatures and the immutable ledger retain
    // their generic rows. Only the requesting owner's ACK receives these names.
    const rows = (items: InventoryItem[]) => (this.equipment?.annotate(this.ownership.privateItems(items)) || this.ownership.privateItems(items)).map(row => {
      const entity = this.ownership.items.get(row.id)?.entity, potion = entity && this.potionInventory?.source(entity)
      if(row.type==='Ammo'){
        if(!entity||entity.base.type!=='Ammo'||!this.ammunition)throw new Error('Private Ammo item requires its genuine quantity owner')
        const ammunition=readAuthorityAmmoItemProjection(this.ammunition,entity)
        if(!ammunition)throw new Error('Private Ammo item is outside the genuine quantity owner')
        return {id:row.id,slot:row.slot,label:this.itemDisplay?.labelFor(entity,row.label)||row.label,type:'Ammo',prototypeId:row.prototypeId,
          quantity:ammunition.quantity,ammunition:{profile:'original-ammunition-v1' as const,type:ammunition.type},
          ...(row.weight===undefined?{}:{weight:row.weight})}
      }
      const transfer = potion && this.admittedPotion(row.id), holder = transfer?.parent ? this.ownership.owners.get(transfer.parent) : undefined
      const canTransfer = transfer && (transfer.parent === this.player.sourcePath || holder?.entity.base.type === 'Container' && holder.usableContainer)
      const nativeGold = this.admittedGroundGold(row.id), canTransferGold = nativeGold && this.gold!.amount(row.id) > 0 &&
        (nativeGold.parent === this.player.sourcePath || nativeGold.parent !== null && (this.ownership.isNativeContainerOwner(nativeGold.parent)||nativeGold.parent===this.#corpseInteractions?.targetId&&this.#corpseInteractions.canTakeGold(row.id)))
      const ordinary = this.admittedOrdinaryItem(row.id), ordinaryHolder = ordinary?.parent ? this.ownership.inventoryOwnerRecord(ordinary.parent) : undefined,
        canTransferOrdinary = ordinary && (ordinary.parent === this.player.sourcePath || ordinaryHolder?.entity.base.type === 'Container' && ordinaryHolder.usableContainer || ordinary.parent===this.#corpseInteractions?.targetId&&this.#corpseInteractions.canTakeOrdinary(row.id))
      return {...row, label: potion?.label || this.itemDisplay?.labelFor(entity, row.label) || row.label,
        ...(canTransferGold ? {transfer: {profile: 'original-gold-transfer-v1' as const}} :
          canTransferOrdinary ? {transfer: {profile: 'original-item-transfer-v1' as const}} :
            canTransfer ? {transfer: {profile: 'original-potion-transfer-v1' as const}} : {}),
        ...(this.heldPotion(row.id) ? {use: {profile: 'original-potion-use-v1' as const}} :
          this.heldNewspaper(row.id) ? {use:{profile:'original-newspaper-use-v1' as const,targetIds:[this.player.id] as [string]}} :
          this.heldSchematic(row.id) ? {use:{profile:'original-schematic-use-v1' as const,targetIds:[this.player.id] as [string]}} :
          this.heldWrittenText(row.id) ? {use:{profile:'original-written-use-v1' as const,targetIds:[this.player.id] as [string]}} :
          this.heldTechnicalManual(row.id) ? {use:{profile:'original-manual-use-v1' as const,targetIds:[this.player.id] as [string]}} :
          this.heldItemSpell(row.id) ? {use: {profile: 'original-item-spell-use-v1' as const,
            targetIds: (this.sourceSpellWorld ? [this.player.id,ORIGINAL_SALVE_17190_TARGET] : [this.player.id]).filter(id => this.itemSpellTarget(id,this.heldItemSpell(row.id)!.spellId) !== null)}} : {}),
        ...(this.heldGroundGold(row.id) || ordinary?.parent === this.player.sourcePath || this.ownership.canDrop(row.id) || potion && this.nativeItemTransfers && this.itemDecay && this.ownership.itemView(row.id)?.parent === this.player.sourcePath ? {canDrop: true} : {})}
    })
    const sourceTarget = this.sourceSpellWorld ? this.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET,150)??
      (this.itemSpellContent?.definition(189)&&this.spellEyeCandyContent?.definition(189,2)?this.itemSpellTarget(ORIGINAL_SALVE_17190_TARGET,189):null) : null
    const useTargets = this.potionInventory || this.originalSpellCasting || this.originalNewspapers || this.writtenContent || this.#schematics ? {useTargets: [
      ...(this.originalNewspapers||this.writtenContent||this.#schematics?[{id:this.player.id,label:'You'}]:[]),
      ...(this.sourceSpellWorld&&(this.itemSpellTarget(this.player.id,150)||this.itemSpellContent?.definition(189)&&this.spellEyeCandyContent?.definition(189,2)&&this.itemSpellTarget(this.player.id,189))?[{id:this.player.id,label:'You'}]:[]),
      ...(this.combat?.publicView()?.actors ?? []).flatMap(actor => this.potionTarget(actor.id) ?
        [{id: actor.id, label: actor.id === this.player.id ? 'You' : this.combat.label(actor.id)!}] : []),
      ...(sourceTarget ? [{id: sourceTarget.sourcePath, label: (this.itemDisplay?.labelFor(sourceTarget, 'NPC') ?? 'NPC').trim().slice(0, 128) || 'NPC'}] : []),
    ].filter((row,index,rows)=>rows.findIndex(other=>other.id===row.id)===index)} : {}
    const equipment = this.equipment?.view()
    const nativeCombatMode=this.options.pcMotion&&this.sourceSpellWorld?
      (require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')).readAuthorityOriginalPcCombatMode(this.sourceSpellWorld,this.player):null
    const equipmentView = equipment?.supported ? { equipment } : nativeCombatMode?{nativeCombatMode}:{}
    const expertise=this.#expertiseEffects?{expertise:this.#expertiseEffects.projection()}:{}
    return { ...result, ...(result.kind === 'inventory' ? {...equipmentView, ...useTargets,...expertise} : {}),
      ...(Array.isArray(result.items) ? { items: rows(result.items) } : {}),
      ...(result.ground ? { ground: this.groundDescriptor(result.ground) } : {}),
      ...(result.inventory ? { inventory: { ...result.inventory, items: rows(result.inventory.items), ...equipmentView, ...useTargets,...expertise } } : {}) }
  }

  groundDescriptor(row: GroundItem) {
    const entity = this.ownership.items.get(row.id)?.entity
    return { ...row, label: entity && this.potionInventory?.source(entity)?.label || this.itemDisplay?.labelFor(entity, row.label) || row.label,
      ...(this.admittedOrdinaryItem(row.id) ? {profile: 'original-item-transfer-v1' as const} : {}) }
  }

  /** Fixed source admission is separate from the public rendering roster.
   * Neither a Food type label nor an arbitrary converted item grants pickup. */
  private admittedPotion(id: string, draft?: ScriptTransactionDraft) {
    if (!this.potionInventory || !this.nativeItemTransfers || !this.itemDecay) return null
    const view = this.ownership.itemView(id, draft)
    return view && !view.destroyed && this.potionInventory.source(view.entity) && this.ownership.isNativeItem(id, draft) ? view : null
  }

  /** UI admission uses the same private retail source/profile as ordinary
   * native transfers. Renderer templates and broad type labels grant nothing. */
  private admittedOrdinaryItem(id: string, draft?: ScriptTransactionDraft) {
    if (!this.merchantInventoryHost || !this.nativeItemTransfers || !this.itemDecay || !this.nativeItemDrops) return null
    const view = this.ownership.itemView(id, draft)
    // Starting clothing has an internal lifecycle owner for corpse spill and
    // destruction. That proof does not implement the ordinary public transfer,
    // pickup replica or equipment contract for Armor.
    return view && !view.destroyed && ['Food', 'Generic', 'Written'].includes(view.entity.base.type) &&
      this.ownership.isNativeItem(id, draft) && this.merchantInventoryHost.reviewNativeItem(view.entity) ? view : null
  }

  private dropNativeOrdinaryItem(id: string, draft: ScriptTransactionDraft, invocation: Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>) {
    if (!this.nativeItemDrops) throw new Error('Native item drop services are unavailable')
    return this.nativeItemDrops.drop(id, this.player.sourcePath, draft, invocation)
  }

  private transferOrdinaryItem(command: GroundCommand | TransferCommand, native = false) {
    let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined
    let published = false
    try {
      const itemId = command.type === 'pickup' ? command.targetId : 'itemId' in command ? command.itemId : null
      if (!itemId) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer these scripted items individually')
      const admitted = (id: string, draft?: ScriptTransactionDraft) => native ? this.admittedOrdinaryItem(id, draft) : this.admittedPotion(id, draft)
      const incoming = admitted(itemId)
      if (!incoming) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'This item has no admitted native transfer capability')
      const taking = command.type === 'take' || command.type === 'pickup'
      const expectedParent = command.type === 'pickup' ? null : command.type === 'take' ? command.targetId : this.player.sourcePath
      if (incoming.parent !== expectedParent) return this.reject(command.id, 'UNKNOWN_ITEM', 'The item is no longer in the expected inventory')
      if (command.type === 'pickup') {
        const target = this.ownership.groundTarget(itemId)
        if (target.code !== undefined) return this.reject(command.id, target.code, target.message)
        const origin = position(this.player), point = position(incoming.entity)
        if (incoming.map !== this.map || incoming.entity.scriptOff === true || incoming.entity.base.flags.hasAny(['Off', 'DontDraw']) ||
          Math.abs(origin[0] - point[0]) + Math.abs(origin[1] - point[1]) > 1) return this.reject(command.id, 'OUT_OF_RANGE', 'Reach a cardinal neighbor of this item')
      }
      let refused: string | undefined
      transaction = this.scripts.engine.prepareDraft(draft => {
        const current = admitted(itemId, draft)
        if (!current || current.entity !== incoming.entity || current.parent !== expectedParent) throw new Error('Native item changed before transfer')
        if(command.type==='take'&&command.targetId===this.#corpseInteractions?.targetId)this.#corpseInteractions.assertTakeOrdinary(itemId,draft)
        const invocation = {scriptId: 'engine:native-item-command', attacheeId: itemId, triggererId: this.player.id, playerId: this.player.id}
        if (command.type === 'drop') {
          if (native) {
            const result = this.dropNativeOrdinaryItem(itemId, draft, invocation)
            if (!result.ok) refused = result.reason === 'script-veto' ? 'The item script prevented dropping' : `Native item drop was refused (${result.code})`
            return
          }
          const binding = draft.attachmentBinding(`${itemId}#5`)
          if (binding && !draft.invoke({...invocation, scriptId: binding.scriptId, attachmentId: `${itemId}#5`, attachmentPoint: 5})) {refused = 'The item script prevented dropping'; return}
          const afterHook = admitted(itemId, draft)
          if (!afterHook || afterHook.parent !== this.player.sourcePath) throw new Error('Drop hook changed the item holder')
          if (originalWholeItemRemoveCheck(afterHook.entity.item.flags.has('NoDrop') ? 0x20 : 0, afterHook.invLocation) !== 0) {refused = 'This item cannot be removed'; return}
          // Explicit owned placement policy: drop at the CURRENT holder tile.
          // Native junk-pile/container merging466E50 is not inferred here.
          const pose = draft.stationaryObjectPose(this.player.id)
          const token = this.items.forceRemove(itemId, this.player.sourcePath, draft, invocation)
          this.ownership.finishDrop(itemId, token, {mapId: pose.mapId, location: [...pose.location]}, draft)
          this.itemDecay!.schedule(itemId, ORIGINAL_ITEM_TRANSFER_DECAY_MS, draft)
        } else {
          const recipient = taking ? this.player.sourcePath : command.targetId
          const result = this.nativeItemTransfers!.transfer(itemId, recipient, draft, invocation)
          if (!result.ok) refused = result.reason === 'script-veto' ? 'The item script prevented this transfer' : `Native inventory rejected this transfer (${result.code})`
        }
      })
      transaction.commit()
      if (native) {
        published = true
        try {
          transaction.flushEffects()
          if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
          this.assertHealthyWorld()
        } catch (failure) {
          this.worldFault ??= Object.assign(new Error(`Native item committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`), {code: 'TRANSFER_COMMITTED'})
          void this.stop(); throw this.worldFault
        }
      }
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw new Error(inventory.message)
      let result: ItemResult = {kind: command.type, ...(command.type === 'drop' ? {itemId} :
        command.type === 'take' || command.type === 'put' ? {targetId: command.targetId, itemId} : {targetId: command.targetId}), inventory}
      if (command.type === 'drop') result.ground = this.ownership.groundItems().find(row => row.id === itemId)
      if (command.type === 'take' || command.type === 'put') {
        if (this.ownership.nativeContainerState(command.targetId)?.destroyed) result.items = []
        else {
          const inspected = command.targetId===this.#corpseInteractions?.targetId ? this.#corpseInteractions.inspect(command.targetId,this.player) : this.containers.inspect(command.targetId, this.player)
          if (inspected.code !== undefined) throw new Error(inspected.message)
          result.items = inspected.result.items
        }
      }
      result = this.privateItemResult(result)
      if (!native) {published = true; transaction.flushEffects()}
      this.syncAi(); this.aiActionsChanged = false
      this.invalidateConversations()
      this.lastCommand = {id: command.id, type: command.type, status: 'completed', result: {kind: command.type,
        ...(command.type === 'drop' && result.ground ? {targetId: itemId} : command.type === 'take' || command.type === 'put' ? {targetId: command.targetId} : {})}}
      this.publish()
      if (refused) return this.reject(command.id, 'TRANSFER_REJECTED', refused)
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision}
    } catch (error) {
      if (!published) transaction?.rollback()
      return this.reject(command.id, published ? 'TRANSFER_COMMITTED' : 'TRANSFER_FAULT', published ? 'Transfer committed; refresh inventory before another action' : errorMessage(error))
    }
  }

  private transferNativeItemBatch(command: TransferCommand & {type: 'take-all'}, expectedIds: readonly string[]) {
    let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined, published = false
    try {
      if (!this.nativeItemTransfers || !expectedIds.length) throw new Error('Native Take All services are unavailable')
      let itemIds: readonly string[] = []
      transaction = this.scripts.engine.prepareDraft(draft => {
        for (const id of expectedIds) {
          const current = this.admittedOrdinaryItem(id, draft)
          if (!current || current.parent !== command.targetId || !['Food', 'Generic', 'Written'].includes(current.entity.base.type))
            throw new Error('Native Take All selection changed before transfer')
        }
        itemIds = this.nativeItemTransfers!.takeAll(command.targetId, draft,
          {scriptId: 'engine:native-item-batch', triggererId: this.player.id, playerId: this.player.id})
        if (JSON.stringify(itemIds) !== JSON.stringify(expectedIds)) throw new Error('Native Take All selection changed during preparation')
      })
      transaction.commit(); published = true
      try {
        transaction.flushEffects()
        if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
        this.assertHealthyWorld()
      } catch (failure) {
        this.worldFault ??= Object.assign(new Error(`Native Take All committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`), {code: 'TRANSFER_COMMITTED'})
        void this.stop(); throw this.worldFault
      }
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw new Error(inventory.message)
      const inspected = this.ownership.nativeContainerState(command.targetId)?.destroyed ? null : this.containers.inspect(command.targetId, this.player)
      if (inspected?.code !== undefined) throw new Error(inspected.message)
      const result = this.privateItemResult({kind: 'take-all', targetId: command.targetId, itemIds: [...itemIds],
        items: inspected?.result.items ?? [], inventory})
      this.syncAi(); this.aiActionsChanged = false; this.invalidateConversations()
      this.lastCommand = {id: command.id, type: 'take-all', targetId: command.targetId, status: 'completed',
        result: {kind: 'take-all', targetId: command.targetId}}
      this.publish()
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision}
    } catch (failure) {
      if (!published) transaction?.rollback()
      return this.reject(command.id, published ? 'TRANSFER_COMMITTED' : isAuthorityNativeItemBatchRefusal(failure) ? 'TRANSFER_REJECTED' : 'TRANSFER_FAULT',
        published ? 'Transfer committed; refresh inventory before another action' : errorMessage(failure))
    }
  }

  private maintainRemovedJunkPile(id: string, draft: ScriptTransactionDraft, invocation: Readonly<import('../../shared/scripting/ScriptApi').ScriptInvocation>): void {
    this.junkPiles?.maintain(id, draft, invocation)
  }

  /** Ground Gold is admitted by the currency ledger and the full source-world
   * drop services, independently of its public Base/Visual presentation. */
  private admittedGroundGold(id: string, draft?: ScriptTransactionDraft) {
    if (!this.goldGroundTransfers || !this.gold) return null
    const view = this.ownership.itemView(id, draft)
    return view && !view.destroyed && view.entity.base.type === 'Gold' && view.entity.base.prototype === 9076 &&
      this.gold.reviewGold(view.entity) && this.gold.isActive(id, draft) === true ? view : null
  }

  private heldGroundGold(id: string): boolean {
    const view = this.admittedGroundGold(id)
    return !!view && view.parent === this.player.sourcePath && this.gold!.amount(id) > 0 &&
      this.gold!.recipientPile(this.player.sourcePath)?.id === id
  }

  /** This is a receipt projection, never a repair of the native critter cache.
   * An Insert21 hook may leave a different positive pile held, or no pile. */
  private finalHeldGold(preferred?: string): string | undefined {
    const rows = this.ownership.ownedEntries(this.player.sourcePath).filter(row => {
      const view = this.admittedGroundGold(row.id)
      return !!view && view.parent === this.player.sourcePath && this.gold!.amount(row.id) > 0
    })
    const cached = this.gold!.recipientPile(this.player.sourcePath)?.id
    return rows.find(row => row.id === cached)?.id ?? rows.find(row => row.id === preferred)?.id ?? rows[0]?.id
  }

  private transferGroundGold(command: GroundCommand | Exclude<TransferCommand, {type: 'take-all'}>) {
    let transaction: ReturnType<AuthorityScripts['engine']['prepareDraft']> | undefined, published = false
    try {
      const itemId = command.type === 'pickup' ? command.targetId : command.itemId,
        incoming = this.admittedGroundGold(itemId), expectedParent = command.type === 'pickup' ? null :
          command.type === 'take' ? command.targetId : this.player.sourcePath
      if (!incoming || incoming.parent !== expectedParent) return this.reject(command.id, 'UNKNOWN_ITEM', 'The Gold pile is no longer in the expected place')
      const quantity = command.type === 'drop' ? command.quantity ?? this.gold!.amount(itemId) : this.gold!.amount(itemId)
      if (!integer(quantity) || quantity < 1 || quantity > this.gold!.amount(itemId)) return this.reject(command.id, 'INVALID_QUANTITY', 'Choose an amount held in this Gold pile')
      if (command.type === 'drop' && !this.heldGroundGold(itemId)) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'Select the current native Gold pile before dropping')
      if (command.type === 'pickup') {
        const target = this.ownership.groundTarget(itemId)
        if (target.code !== undefined) return this.reject(command.id, target.code, target.message)
        const origin = position(this.player), point = position(incoming.entity)
        if (incoming.map !== this.map || incoming.entity.scriptOff === true || incoming.entity.base.flags.hasAny(['Off', 'DontDraw']) ||
            Math.abs(origin[0] - point[0]) + Math.abs(origin[1] - point[1]) > 1)
          return this.reject(command.id, 'OUT_OF_RANGE', 'Reach a cardinal neighbor of this Gold pile')
      }
      let droppedId: string | undefined, preferredHeld: string | undefined, merged: boolean | undefined, refused: string | undefined
      transaction = this.scripts.engine.prepareDraft(draft => {
        const current = this.admittedGroundGold(itemId, draft)
        if (!current || current.entity !== incoming.entity || current.parent !== expectedParent) throw new Error('Gold allocation changed before transfer')
        if(command.type==='take'&&command.targetId===this.#corpseInteractions?.targetId)this.#corpseInteractions.assertTakeGold(itemId,draft)
        const invocation = {scriptId: 'engine:native-gold-ground', attacheeId: itemId, triggererId: this.player.id, playerId: this.player.id}
        if (command.type === 'drop') {
          const outcome = this.gold!.dropToGround(itemId, this.player.sourcePath, quantity, draft, invocation,
            this.goldGroundTransfers!.groundHost(this.mapId, draft, invocation))
          droppedId = outcome.droppedId; preferredHeld = outcome.heldId
        } else {
          const outcome = command.type === 'pickup' ?
            this.gold!.pickupFromGround(itemId, this.player.sourcePath, draft, invocation, this.goldGroundTransfers!.decayHost(draft)) :
            this.gold!.transferNativeGold(itemId, command.type === 'put' ? command.targetId : this.player.sourcePath, draft, invocation, this.goldGroundTransfers!.decayHost(draft))
          if (!outcome.ok) {refused = outcome.reason === 'script-veto' ? 'The Gold script prevented this transfer' : `Native Gold transfer was refused (${outcome.code})`; return}
          if (!outcome.gold) throw new Error('Native Gold insertion produced no outcome')
          preferredHeld = outcome.gold.heldId; merged = outcome.gold.merged
        }
      })
      transaction.commit()
      published = true
      try {
        transaction.flushEffects()
        if (transaction.publicationErrors.length) throw new Error(transaction.publicationErrors[0]!.message)
        this.assertHealthyWorld()
      } catch (failure) {
        this.worldFault ??= Object.assign(new Error(`Native Gold committed, but publication failed: ${errorMessage(failure).slice(0, 1024)}`), {code: 'TRANSFER_COMMITTED'})
        void this.stop(); throw this.worldFault
      }
      const inventory = this.ownership.actorInventory()
      if (inventory.code !== undefined) throw new Error(inventory.message)
      const heldId = this.finalHeldGold(preferredHeld)
      let result: ItemResult = {kind: command.type, inventory,
        ...(command.type === 'drop' ? {itemId} : command.type === 'pickup' ? {targetId: itemId} : {targetId: command.targetId, itemId})}
      if (!refused) {
        result.gold = {sourceId: itemId, quantity, ...(heldId ? {heldId} : {}),
          ...(command.type === 'drop' ? {droppedId: droppedId!} : {merged: merged!})}
        if (droppedId) result.ground = this.ownership.groundItems().find(row => row.id === droppedId)
      }
      if (command.type === 'take' || command.type === 'put') {
        if (this.ownership.nativeContainerState(command.targetId)?.destroyed) result.items = []
        else {
          const inspected = command.targetId===this.#corpseInteractions?.targetId ? this.#corpseInteractions.inspect(command.targetId,this.player) : this.containers.inspect(command.targetId, this.player)
          if (inspected.code !== undefined) throw new Error(inspected.message)
          result.items = inspected.result.items
        }
      }
      result = this.privateItemResult(result)
      this.syncAi(); this.aiActionsChanged = false; this.invalidateConversations()
      this.lastCommand = {id: command.id, type: command.type, status: 'completed', result: {kind: command.type,
        ...(result.ground ? {targetId: result.ground.id} : {})}}
      this.publish()
      if (refused) return this.reject(command.id, 'TRANSFER_REJECTED', refused)
      return {ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID, status: 'completed', result, revision: this.revision}
    } catch (error) {
      if (!published) transaction?.rollback()
      return this.reject(command.id, published ? 'TRANSFER_COMMITTED' : 'TRANSFER_FAULT', published ?
        'Transfer committed; refresh inventory before another action' : errorMessage(error))
    }
  }

  transferGroundItem(command: GroundCommand) {
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The world changed; inspect the current state again')
    }
    const itemId = command.type === 'drop' ? command.itemId : command.targetId
    const amountSource = this.ownership.items.get(itemId)?.entity
    if (command.type === 'drop' && command.quantity !== undefined && (!amountSource || !this.gold?.reviewGold(amountSource)))
      return this.reject(command.id, 'UNSUPPORTED_ITEM', 'An amount may only be supplied for native Gold')
    if (this.admittedGroundGold(itemId)) return this.transferGroundGold(command)
    if (this.admittedOrdinaryItem(itemId)) return this.transferOrdinaryItem(command, true)
    if (this.admittedPotion(itemId)) return this.transferOrdinaryItem(command)
    const transferred = command.type === 'drop' ? this.ownership.drop(command.itemId) : this.ownership.pickup(command.targetId)
    if (transferred.code !== undefined) return this.reject(command.id, transferred.code, transferred.message)
    this.invalidateConversations()
    // A picked-up identity stops being public in the same committed snapshot.
    // Drop reveals only the item that now visibly exists on the floor.
    this.lastCommand = { id: command.id, type: command.type, status: 'completed',
      result: { kind: command.type, ...(command.type === 'drop' ? { targetId: command.itemId } : {}) } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: this.privateItemResult(transferred.result), revision: this.revision }
  }

  transferItem(command: TransferCommand) {
    if (!this.currentRevision(command.expectedRevision)) {
      return this.reject(command.id, 'STALE_REVISION', 'The inspected world changed; inspect the container again')
    }
    const inspected = command.targetId===this.#corpseInteractions?.targetId ? this.#corpseInteractions.inspect(command.targetId,this.player) : this.containers.inspect(command.targetId, this.player)
    if (inspected.code !== undefined) return this.reject(command.id, inspected.code, inspected.message)
    if(command.targetId===this.#corpseInteractions?.targetId){
      if(command.type!=='take')return this.reject(command.id,'UNSUPPORTED_CORPSE_ACTION','Take supported corpse items individually')
      if(this.#corpseInteractions.canTakeOrdinary(command.itemId)&&this.admittedOrdinaryItem(command.itemId))return this.transferOrdinaryItem(command,true)
      if(!this.#corpseInteractions.canTakeGold(command.itemId))return this.reject(command.id,'UNKNOWN_ITEM','That item is no longer held by this corpse')
      return this.transferGroundGold(command)
    }
    const state = this.containers.states.get(command.targetId)!
    if (command.type === 'take-all' && inspected.result.items.length && inspected.result.items.every(row =>
      ['Food', 'Generic', 'Written'].includes(row.type) && this.admittedOrdinaryItem(row.id)))
      return this.transferNativeItemBatch(command, inspected.result.items.map(row => row.id))
    if (command.type === 'take-all' && inspected.result.items.some(row => this.admittedGroundGold(row.id))) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer native Gold individually')
    if (command.type !== 'take-all' && this.admittedGroundGold(command.itemId)) {
      const owner = this.ownership.inventoryOwnerRecord(command.targetId), member = owner && this.containerBirths?.sourceMember(owner.entity)
      if (!member || !this.ownership.isNativeContainerOwner(command.targetId)) return this.reject(command.id, 'UNSUPPORTED_CONTAINER', 'Native Gold requires a genuine junk-pile inventory')
      member.assertCurrent()
      return this.transferGroundGold(command)
    }
    if (command.type === 'take-all' && inspected.result.items.some(row => this.admittedOrdinaryItem(row.id))) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer native items individually')
    if (command.type !== 'take-all' && this.admittedOrdinaryItem(command.itemId)) return this.transferOrdinaryItem(command, true)
    if (command.type === 'take-all' && inspected.result.items.some(row => this.admittedPotion(row.id))) return this.reject(command.id, 'UNSUPPORTED_ITEM', 'Transfer these scripted items individually')
    if (command.type !== 'take-all' && this.admittedPotion(command.itemId)) return this.transferOrdinaryItem(command)
    const transferred = command.type === 'take-all' ? this.ownership.takeAll(state.entity) : this.ownership[command.type](state.entity, command.itemId)
    if (transferred.code !== undefined) return this.reject(command.id, transferred.code, transferred.message)
    this.invalidateConversations()
    // Item ids, counts and contents never enter public state or late joins.
    this.lastCommand = { id: command.id, type: command.type, targetId: command.targetId, status: 'completed',
      result: { kind: command.type, targetId: command.targetId } }
    this.publish()
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', targetId: command.targetId, result: this.privateItemResult(transferred.result), revision: this.revision }
  }

  setPaused(command: PlainCommand) {
    if(this.#cooperativeFrame.busy)return this.reject(command.id,'BUSY','Wait for the authoritative frame to complete')
    return runSynchronousFrame(this.#setPausedSteps(command))
  }
  async setPausedAsync(command: PlainCommand) {
    while(this.#cooperativeFrame.busy)await this.#cooperativeFrame.whenIdle()
    if(this.stopped)return this.reject(command.id,'SERVER_STOPPED','The local server has stopped')
    return await this.#cooperativeFrame.run(this.#setPausedSteps(command,true))??this.reject(command.id,'SERVER_STOPPED','The local server has stopped')
  }
  *#setPausedSteps(command: PlainCommand,cooperative=false) {
    this.assertHealthyWorld()
    if (!this.options.allowPause) return this.reject(command.id, 'PAUSE_UNAVAILABLE', 'This host does not allow pausing')
    this.invalidateConversations()
    const paused = command.type === 'pause'
    if (paused !== this.paused) {
      // Explicit simulation frames and the live timer share one accepted wall
      // timeline. A command must not rewind a later accepted frame timestamp.
      const now = Math.max(performance.now(), this.scriptTickAt)
      if (paused) {
        // Commit all progress through this instant, including an interaction
        // that genuinely completes before the pause. Later ticks are frozen.
        yield* this.#advanceSimulationSteps(now,cooperative)
        if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
        this.assertHealthyWorld()
        this.pausedAt = now
      } else {
        // Acknowledge the pause boundary before unpausing: absolute light
        // timers must observe this interval without advancing animation time.
        yield* this.#advanceSimulationSteps(now,cooperative)
        if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
        this.assertHealthyWorld()
        if (this.movement && !this.movement.native) this.movement.startedAt += Math.max(0, now - this.pausedAt!)
        this.scriptTickAt = now
        this.pausedAt = null
      }
      this.paused = paused
      this.publish()
    }
    // A pause command must not replace the active movement's completion record.
    // Owners observe this separate capability/state and the private ACK instead.
    return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
      status: 'completed', result: { kind: command.type, paused: this.paused }, revision: this.revision }
  }

  #npcHealingCheckpointImage() {
    const queue=this.#npcHealingQueue,backend=this.#npcHealingBackend,render=this.#npcHealingRender,source=this.#npcHealingSource
    if(!queue)return null
    if(!backend||!render||!source||!this.paused||this.movement||this.#npcHealingBodyWork)
      throw checkpointError('CHECKPOINT_INVALID',new Error('Standalone healing checkpoints require paused, complete quiescent owners'))
    const queueImage=queue.checkpoint(),uses=backend.uses.snapshot(),renderImage=render.snapshot()
    if(renderImage.words.length!==1||renderImage.words[0]!.key!==render.key(source.actor)||renderImage.words[0]!.word!==0)
      throw checkpointError('CHECKPOINT_INVALID',new Error('Standalone modern render seed/mask profile differs'))
    return Object.freeze({version:2 as const,profile:'source-npc17102-healing-checkpoint-v2' as const,queue:queueImage,uses,render:renderImage})
  }

  #prepareNpcHealingRestore(input:unknown,registration:ReturnType<Manager['prepareStagedEntities']>|undefined,context?:OriginalNpcHealingCheckpointRestoreContext):PreparedAuthoritySpatialMoves|undefined {
    const queue=this.#npcHealingQueue,backend=this.#npcHealingBackend,render=this.#npcHealingRender,source=this.#npcHealingSource,
      cohort=this.#npcHealingEpochs,validate=this.#npcHealingValidate,beforeRevision=this.#npcHealingBodyRevision
    if(!queue){if(input!==null)throw new Error('Unexpected standalone healing checkpoint');return}
    if(!backend||!render||!source||!cohort||!validate||!context||this.#npcHealingBodyWork||beforeRevision>=Number.MAX_SAFE_INTEGER)
      throw new Error('Standalone healing restore requires its complete quiescent Source owners')
    if(!record(input)||types.isProxy(input)||![Object.prototype,null].includes(Object.getPrototypeOf(input))||
      !exactKeys(input,['version','profile','queue','uses','render'])||
      !['version','profile','queue','uses','render'].every(key=>{const d=Object.getOwnPropertyDescriptor(input,key);return d&&Object.hasOwn(d,'value')})||
      input.version!==2||input.profile!=='source-npc17102-healing-checkpoint-v2')throw new Error('Invalid standalone healing checkpoint')
    const savedRender=input.render
    if(!record(savedRender)||types.isProxy(savedRender))throw new Error('Missing actual standalone render image')
    const words=Object.getOwnPropertyDescriptor(savedRender,'words')
    if(!words||!Object.hasOwn(words,'value')||!Array.isArray(words.value)||types.isProxy(words.value)||words.value.length!==1)
      throw new Error('Standalone render image requires its sole actual Doc binding')
    const word=Object.getOwnPropertyDescriptor(words.value,'0')
    if(!word||!Object.hasOwn(word,'value')||!record(word.value)||types.isProxy(word.value)||!exactKeys(word.value,['key','word'])||
      Object.getOwnPropertyDescriptor(word.value,'key')?.value!==render.key(source.actor)||Object.getOwnPropertyDescriptor(word.value,'word')?.value!==0)
      throw new Error('Standalone render image is outside its seed0/mask-only profile')
    validate()
    const leaves:PreparedScriptParticipant[]=[],started:boolean[]=[]
    try{
      // These are the genuine owner participants. No synthetic ScriptDraft or
      // copied DTO is a Source/registration permission.
      leaves.push(backend.uses.prepareRestore(input.uses))
      leaves.push(queue.prepareCheckpointRestore(input.queue,context))
      leaves.push(render.prepareRestore(savedRender,[{actor:source.actor,key:render.key(source.actor),initialWord:0}],registration))
    }catch(error){const failures:unknown[]=[error];for(let i=leaves.length-1;i>=0;i--)try{leaves[i]!.discard?.()}catch(cleanup){failures.push(cleanup)}
      if(failures.length>1)throw new AggregateError(failures,'Healing restore preparation and release failed');throw error}
    let phase:'prepared'|'applying'|'applied'|'undone'|'published'|'discarded'='prepared',bodyApplied=false
    const bound=()=>{
      if(this.#npcHealingQueue!==queue||this.#npcHealingBackend!==backend||this.#npcHealingRender!==render||this.#npcHealingSource!==source||
        this.#npcHealingEpochs!==cohort||this.#npcHealingValidate!==validate||this.#npcHealingBodyWork||
        this.#npcHealingBodyRevision!==(bodyApplied?beforeRevision+1:beforeRevision))throw new Error('Healing restore owner/phase changed')
      validate()
    }
    const closing=(body:()=>void)=>{let failed=false,fault:unknown
      try{body()}catch(error){failed=true;fault=error}
      try{bound()}catch(error){if(failed)throw new AggregateError([fault,error],'Healing restore phase and Source close failed');throw error}
      if(failed)throw fault
    }
    const preflightRollback=()=>{
      if(phase!=='prepared'&&phase!=='applying'&&phase!=='applied')throw new Error('Healing restore is no longer reversible')
      bound();closing(()=>{for(let i=leaves.length-1;i>=0;i--)if(started[i])leaves[i]!.preflightRollback?.()})
    }
    return Object.freeze({rollbackBarrier:true,
      preflightApply:()=>{if(phase!=='prepared')throw new Error('Healing restore preflight replay');bound();closing(()=>{for(const leaf of leaves)leaf.preflightApply?.()})},
      apply:()=>{if(phase!=='prepared')throw new Error('Healing restore apply replay');bound();phase='applying';closing(()=>{
        for(let i=0;i<leaves.length;i++){started[i]=true;leaves[i]!.apply()}
        this.#npcHealingBodyRevision=beforeRevision+1;bodyApplied=true;phase='applied'})},
      preflightRollback,
      rollback:()=>{preflightRollback();closing(()=>{for(let i=leaves.length-1;i>=0;i--)if(started[i]){leaves[i]!.rollback();started[i]=false}
        this.#npcHealingBodyRevision=beforeRevision;bodyApplied=false;phase='undone'})},
      publish:()=>{if(phase!=='applied')throw new Error('Healing restore publication before apply');bound();const failures:unknown[]=[]
        // Publication cannot leave another applied leaf reserved because one
        // notification failed. Actual registration still exists at this point.
        for(let i=leaves.length-1;i>=0;i--){try{leaves[i]!.publish?.()}catch(error){failures.push(error)}}
        try{bound()}catch(error){failures.push(error)}
        phase='published';if(failures.length)throw new AggregateError(failures,'Healing restore publication failed')},
      discard:()=>{if(phase==='discarded')return;if(phase==='applying'||phase==='applied')throw new Error('Undo or publish healing restore before discard')
        // Queue's UNDONE reservation survives the outer Manager/Source/epoch
        // rewind. Terminal owner discard is callback-free and idempotent.
        const failures:unknown[]=[];for(let i=leaves.length-1;i>=0;i--)try{leaves[i]!.discard?.()}catch(error){failures.push(error)}
        phase='discarded';if(failures.length)throw new AggregateError(failures,'Healing restore release failed')},
    })
  }

  private pcCheckpointImage() {
    if (!this.options.pcMotion) return null
    if (!this.paused || this.movement || !this.sourceSpellWorld)
      throw checkpointError('CHECKPOINT_INVALID', new Error('Source PC checkpoints require paused, centered idle motion'))
    return pcWorldCheckpoint.call(this.sourceSpellWorld)
  }

  private npcMovementCheckpointImage():OriginalNpcMovementSnapshot|null {
    if(this.options.npcMotion?.profile!=='source-critter-motion-v1')return null
    const world=this.sourceSpellWorld
    if(!world||this.#npcMovementRuntime.length!==this.#npcMovementDeclared.length)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const image=readOriginalNpcMovementSnapshot(npcWorldMovementCheckpoint.call(world))
    if(image.actors.length!==this.#npcMovementDeclared.length)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    for(let i=0;i<image.actors.length;i++){const saved=image.actors[i]!,actual=this.#npcMovementRuntime[i]
      if(!actual||saved.sourcePath!==this.#npcMovementDeclared[i]||saved.sourcePath!==actual.actor.sourcePath||saved.motion.contentIdentity!==actual.content.identity||saved.motion.mapId!==this.mapId||saved.run===null)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
    return image
  }
  private npcCheckpointImage():OriginalNpcMotionWorldCheckpoint|null {
    if(this.options.npcMotion?.profile==='source-critter-motion-v1')return null
    if (!this.options.npcMotion) return null
    const world=this.sourceSpellWorld,actor=this.npcMotionActor,owner=this.npcMotionOwner
    if (!this.paused || this.movement || !world || !actor || !owner || actor.map!==this.map)
      throw checkpointError('CHECKPOINT_INVALID',new Error('Source NPC checkpoints require pause and an idle controlled PC'))
    // The bound Queue profile persists committed route/process state and its
    // private offset. Every profile still refuses pending physical receipts.
    const motion=npcWorldCheckpoint.call(world)
    if (!motion) throw checkpointError('CHECKPOINT_INVALID')
    return readNpcMotionWorldCheckpoint({version:1,actor:{id:actor.sourcePath,mapId:actor.map.id,location:position(actor)},motion},
      motion.profile==='selected-source-npc17106-queued-motion-checkpoint-v1')
  }

  createCheckpoint() {
    const originalNativeCombat=this.#nativeCombatCheckpoint()
    if(!originalNativeCombat?.image.npcDeath)resourceNpcCheckpoint.call(this.resources)
    if(!originalNativeCombat?.image.pcDeath&&!originalNativeCombat?.image.npcDeath)this.resources.assertCheckpointable()
    if(!originalNativeCombat){this.projectileBirths?.assertCheckpointable();this.bloodBirths?.assertCheckpointable()}
    this.assertHealthyWorld()
    const originalNpcHealing=this.#npcHealingCheckpointImage(),originalPcMotion = originalNativeCombat?null:this.pcCheckpointImage(), originalNpcMotion=this.npcCheckpointImage(),originalNpcMovement=this.npcMovementCheckpointImage(),
      originalNpcRun=this.options.npcMotion?.profile==='source-critter-motion-v1'?null:this.sourceSpellWorld?npcWorldRunCheckpoint.call(this.sourceSpellWorld):null,
      originalActorAnimation=this.actorAnimationAssets.length?actorAnimationSnapshot.call(this.sourceSpellWorld!):null,
      originalAnimationScheduler=originalNativeCombat?null:this.sourceSpellWorld?snapshotAuthorityOriginalAnimationScheduler(this.sourceSpellWorld):null
    this.originalConversations?.invalidate()
    let ownership, quests, character, equipment, combat, resources, currency, ammunition, originalStartup, originalGenerators, originalItems, originalContainers, groundOrder, originalTileScripts, originalSectorScripts, critterTerrain
    try {
      this.inventoryRecipePrototypes?.assertCurrent()
      ownership = this.ownership.checkpointStates()
      currency = this.gold?.checkpoint() ?? null
      ammunition = this.ammunition?.snapshot() ?? null
      originalStartup = this.startingInventory?.snapshot() ?? null
      originalGenerators = this.npcBirths?.snapshot() ?? null
      originalItems = this.itemBirths?.checkpoint() ?? null
      originalContainers = this.containerBirths?.checkpoint() ?? null
      groundOrder = this.groundOrder?.snapshot() ?? null
      originalTileScripts = this.tileScripts?.snapshot() ?? null
      originalSectorScripts = this.sectorScripts?.snapshot() ?? null
      critterTerrain = this.critterTerrainState!.snapshot({
        ...(this.itemBirths ? {omittedFutureItems: this.itemBirths.omittedFutureTerrain()} : {}),
        ...(this.containerBirths ? {omittedFutureContainers: this.containerBirths.omittedFutureTerrain()} : {}),
        ...(this.gold ? {omittedFutureGold: this.gold.omittedFutureTerrain()} : {}),
        ...(this.bloodBirths?{omittedFutureBlood:{owner:this.bloodBirths}}:{}),
        ...(this.projectileBirths?{omittedFutureProjectiles:{owner:this.projectileBirths}}:{}),
      })
      if (this.startingInventory) this.startingInventory.validateCheckpoint(originalStartup)
      quests = this.conversations.checkpointStates()
      character = this.progression.checkpointState()
      equipment = this.equipment.checkpointState()
      combat = this.combat.snapshot()
      resources = this.resources.snapshot()
      this.ownership.validateCheckpointWeight(ownership, this.progression.carryCapacity())
    }
    catch (error) { throw checkpointError('CHECKPOINT_INVALID', error) }
    const scripts = this.scripts.snapshot(), originalItemDecay = this.itemDecay?.snapshot() ?? null, originalObjectLocks=this.sourceObjectLocks?.snapshot()??null
    this.itemBirths?.validateSourceAttachments(scripts.engine.attachments)
    if(originalNativeCombat)this.#validateNativeBloodTimers(originalNativeCombat.image,scripts.engine)
    this.sourceObjectLocks?.validateQueue(scripts.engine)
    this.itemDecay?.validateQueue(scripts.engine)
    return { format: CHECKPOINT_FORMAT, version: 89, originalSchematics:this.#schematics?.snapshot()??null, originalExpertiseEffects:this.#expertiseEffects?.snapshot()??null, originalWrittenStarts:this.#writtenStarts?.snapshot()??null, originalNpcDestruction:this.#npcDestruction?.snapshot()??null, originalPcCorpse:this.#pcCorpse?.snapshot()??null, originalNpcCorpse:this.#npcCorpse?.snapshot()??null, originalObjectLocks, originalNativeCombat, originalNpcHealing, originalNpcAgenda:this.#npcAgenda?snapshotAuthorityOriginalNpcAgendaOwner(this.#npcAgenda):null, rulesVersion: RULES_VERSION, resources, originalItemDecay, originalPcMotion, originalNpcMotion, originalNpcRun, originalNpcMovement, originalActorAnimation, originalAnimationScheduler,
      originalActorMetadata: this.originalActorMetadata?.snapshot() ?? null,
      originalOverlayWords: originalNativeCombat?snapshotAuthorityOriginalOverlayWords(this.#sourceAttackFactory!.pool):this.sourceSpellWorld?.snapshot() ?? null,
      originalSpellRuns: this.originalSpellRuns?.snapshot() ?? null, originalSpellCasting: originalNativeCombat?snapshotAuthorityOriginalNativeCasting(this.#sourceAttackFactory!.casting,this.#nativeCombatRuntime!.world,this.#nativeCombatRuntime!.native):this.originalSpellCasting?.snapshot() ?? null,
      ownedSpellLights: this.ownedSpellLights?.snapshot() ?? null,
      objectReferences: this.liveReferences!.snapshot(), sourceGroundOrder: this.sourceGroundOrder?.snapshot() ?? null,
      mapId: this.mapId, contentIdentity: this.contentIdentity, savedAt: new Date().toISOString(),
      actor: { id: ACTOR_ID, location: [this.player.base.location.x, this.player.base.location.y] },
      doors: this.doors.checkpointStates(), ownership, currency, ammunition, originalStartup, originalGenerators, originalItems, originalContainers, groundOrder, originalTileScripts, originalSectorScripts, objectTerrain: critterTerrain, objectLights: this.objectLights?.snapshot() ?? null, townmaps: this.townmaps?.snapshot() ?? null, originalCalendar: this.calendar?.snapshot() ?? null, originalCampaign: this.originalCampaign?.snapshot() ?? null, quests, character, equipment, combat, originalSocial: this.originalSocial?.snapshot() ?? null, scripts, ai: AuthorityAi.snapshotWorld(this.ais) }
  }

  #checkpointNpcLifetimeFlags:ReadonlyMap<AuthorityEntity,boolean>|null=null
  #validatingCheckpoint=false
  validateCheckpoint(document: unknown): CheckpointCandidate {
    if(this.#validatingCheckpoint)throw checkpointError('CHECKPOINT_INVALID')
    this.#validatingCheckpoint=true
    try{return this.#validateWorldCheckpoint(document)}finally{this.#checkpointNpcLifetimeFlags=null;this.#validatingCheckpoint=false}
  }
  #validateWorldCheckpoint(document: unknown): CheckpointCandidate {
    const nativeRuntime=this.#nativeCombatRuntime
    if(nativeRuntime)this.#nativeCombatCheckpoint();else{this.projectileBirths?.assertCheckpointable();this.bloodBirths?.assertCheckpointable()}
    this.assertHealthyWorld()
    if(!nativeRuntime)this.pcCheckpointImage(); this.npcCheckpointImage();this.npcMovementCheckpointImage();this.#npcHealingCheckpointImage()
    if (record(document) && document.format === CHECKPOINT_FORMAT && integer(document.version) && document.version >= 1 && document.version < 82) throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (!exactKeys(document, ['format', 'version', 'rulesVersion', 'mapId', 'contentIdentity', 'savedAt', 'actor', 'originalSchematics', 'originalExpertiseEffects', 'originalWrittenStarts', 'originalNpcDestruction', 'originalPcCorpse', 'originalNpcCorpse', 'doors', 'ownership', 'currency', 'ammunition', 'originalStartup', 'originalGenerators', 'originalItems', 'originalContainers', 'groundOrder', 'sourceGroundOrder', 'originalTileScripts', 'originalSectorScripts', 'objectTerrain', 'objectReferences', 'objectLights', 'ownedSpellLights', 'originalOverlayWords', 'originalPcMotion', 'originalNpcMotion', 'originalNpcRun', 'originalNpcMovement', 'originalNpcAgenda', 'originalNpcHealing', 'originalActorAnimation', 'originalAnimationScheduler', 'originalNativeCombat', 'originalActorMetadata', 'townmaps', 'originalCalendar', 'originalCampaign', 'originalItemDecay', 'originalObjectLocks', 'originalSpellRuns', 'originalSpellCasting', 'quests', 'character', 'equipment', 'combat', 'resources', 'scripts', 'ai', 'originalSocial']) ||
        typeof document.savedAt !== 'string' || !Number.isFinite(Date.parse(document.savedAt)) ||
        new Date(document.savedAt).toISOString() !== document.savedAt ||
        !exactKeys(document.actor, ['id', 'location']) || document.actor.id !== ACTOR_ID ||
        !validPosition(document.actor.location) ||
        typeof document.contentIdentity !== 'string' || !/^[a-f0-9]{64}$/.test(document.contentIdentity)) {
      throw checkpointError('CHECKPOINT_INVALID')
    }
    if (document.format !== CHECKPOINT_FORMAT || document.version !== 89 ||
        document.rulesVersion !== RULES_VERSION || document.contentIdentity !== this.contentIdentity || typeof document.mapId !== 'string' || !this.maps.has(document.mapId)) {
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
    const candidateMap = this.maps.get(document.mapId as string)!
    const corpseSaved=readOriginalPcCorpseCheckpoint(document.originalPcCorpse)
    if(corpseSaved&&!this.#pcCorpse)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const npcDestructionSaved=readOriginalNpcDestructionCheckpoint(document.originalNpcDestruction)
    if(!!npcDestructionSaved!==!!this.#npcDestruction)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const npcCorpseSaved=readOriginalNpcCorpseCheckpoint(document.originalNpcCorpse)
    if(npcDestructionSaved){
      const members=this.#npcDestructionRoleValues().actors,ids=new Set(npcDestructionSaved.actors.map(row=>row.actorId))
      if(npcDestructionSaved.actors.some(row=>!members.some(member=>member.actor.sourcePath===row.actorId)))throw checkpointError('CHECKPOINT_INVALID')
      // Placement reads the saved lifetime, including revival on rewind. This
      // scoped map is derived from authenticated Source allocations, never a
      // caller-supplied capability or a mutation of current collision flags.
      this.#checkpointNpcLifetimeFlags=new Map(members.map(({actor})=>[actor,ids.has(actor.sourcePath)||npcCorpseSaved?.actorId===actor.sourcePath&&npcCorpseSaved.destroyed===true]))
    }
    if(npcCorpseSaved&&!this.#npcCorpse)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const nativeField=Object.getOwnPropertyDescriptor(document,'originalNativeCombat')
    if(!nativeField||!Object.hasOwn(nativeField,'value'))throw checkpointError('CHECKPOINT_INVALID')
    if(Boolean(nativeRuntime)!==(nativeField.value!==null))throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    let nativeSaved:NativeCombatCheckpoint|null=null
    if(nativeRuntime){
      nativeSaved=readNativeCombatCheckpoint(nativeField.value)
      if(candidateMap!==this.map||nativeSaved.image.sourceActorId!==nativeRuntime.actor.sourcePath||nativeSaved.image.playerId!==this.player.sourcePath||nativeSaved.image.pcMotion.mapId!==candidateMap.id||nativeSaved.image.pcMotion.location[0]!==document.actor.location[0]||nativeSaved.image.pcMotion.location[1]!==document.actor.location[1]||document.originalPcMotion!==null||document.originalAnimationScheduler!==null)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    }
    if(this.#npcHealingQueue&&candidateMap!==this.map)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (this.options.pcMotion ? candidateMap !== this.map || !nativeSaved&&document.originalPcMotion === null : document.originalPcMotion !== null)
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const npcField=Object.getOwnPropertyDescriptor(document,'originalNpcMotion')
    if (!npcField||!Object.hasOwn(npcField,'value')) throw checkpointError('CHECKPOINT_INVALID')
    const runField=Object.getOwnPropertyDescriptor(document,'originalNpcRun')
    if(!runField||!Object.hasOwn(runField,'value'))throw checkpointError('CHECKPOINT_INVALID')
    const genericMovement=this.options.npcMotion?.profile==='source-critter-motion-v1'
    let movementImage:OriginalNpcMovementSnapshot|null=null,runImage:ReturnType<typeof readOriginalNpcRunSharedSnapshot>|null=null,npcImage:OriginalNpcMotionWorldCheckpoint|null=null
    try{
      if(genericMovement){if(npcField.value!==null||runField.value!==null)throw checkpointError('CHECKPOINT_INCOMPATIBLE');movementImage=readOriginalNpcMovementSnapshot(document.originalNpcMovement)}
      else {if(document.originalNpcMovement!==null)throw checkpointError('CHECKPOINT_INCOMPATIBLE');runImage=runField.value===null?null:readOriginalNpcRunSharedSnapshot(runField.value);npcImage=this.options.npcMotion?readNpcMotionWorldCheckpoint(npcField.value,runImage!==null):null}
    }catch(error){throw checkpointError('CHECKPOINT_INVALID',error)}
    if(movementImage){if(movementImage.actors.length!==this.#npcMovementDeclared.length)throw checkpointError('CHECKPOINT_INCOMPATIBLE');for(let i=0;i<movementImage.actors.length;i++){const row=movementImage.actors[i]!,owner=this.#npcMovementRuntime[i];if(!owner||row.sourcePath!==this.#npcMovementDeclared[i]||row.sourcePath!==owner.actor.sourcePath||row.motion.contentIdentity!==owner.content.identity||row.motion.mapId!==candidateMap.id||row.run===null)throw checkpointError('CHECKPOINT_INCOMPATIBLE')}}
    if(runImage&&!npcImage)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (!this.options.npcMotion&&npcField.value!==null || npcImage&&npcImage.actor.mapId!==candidateMap.id)
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    if (this.actorAnimationAssets.length ? document.originalActorAnimation === null : document.originalActorAnimation !== null)
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    for(const asset of this.actorAnimationAssets)if(asset.kind==='native-impact'){
      if(!this.#sourceAttackFactory||!nativeSaved||!nativeRuntime)throw checkpointError('CHECKPOINT_INCOMPATIBLE')
      // World authenticates saved damage FX after the actual Native payload
      // and restored Reference candidates join the same Source generation.
    }
    if (!nativeSaved&&(this.sourceSpellWorld ? document.originalAnimationScheduler === null : document.originalAnimationScheduler !== null))
      throw checkpointError('CHECKPOINT_INCOMPATIBLE')
    const doors = this.doors.validateCheckpoint(document.doors)
    if (doors.code !== undefined) throw checkpointError('CHECKPOINT_INVALID')
    let ownership, quests, progression, equipment, combat, scripts, worldAi, equipmentFlags:import('./OriginalConversationState').OriginalSocialNpcEquipmentRestore|undefined, gold: ReturnType<AuthorityGold['prepareRestore']> | undefined
    let ammunition:PreparedAuthorityAmmoRestore|undefined,ammoWeight:AuthorityAmmoRestoreWeightContext|undefined
    let ammoChange:AuthorityAmmoSavedChange|undefined,ammoChanged=false
    let groundOrder: ReturnType<OwnedGroundOrder['prepareRestore']> | undefined
    let resources: PreparedAuthorityResources | undefined
    let corpseRestore:PreparedAuthoritySpatialMoves|undefined,npcCorpseRestore:PreparedAuthoritySpatialMoves|undefined,npcDestructionRestore:PreparedAuthoritySpatialMoves|undefined
    let tileScripts: PreparedScriptParticipant | undefined
    let sectorScripts: PreparedScriptParticipant | undefined
    let townmaps: PreparedScriptParticipant | undefined
    let critterTerrain: PreparedScriptParticipant | undefined
    let objectReferences: PreparedAuthoritySpatialMoves | undefined
    let npcHealing: PreparedAuthoritySpatialMoves | undefined
    let pendingReferences: PreparedRuntimeReferences | undefined, pendingReferenceLinks: PreparedAuthoritySpatialMoves | undefined
    let calendar: PreparedOriginalCalendar | undefined
    let itemDecay: PreparedScriptParticipant | undefined, sourceObjectLocks: PreparedScriptParticipant | undefined
    let originalActorMetadata: PreparedOriginalActorMetadata | undefined
    let originalSchematics:PreparedScriptParticipant|undefined,writtenStarts:PreparedOriginalWrittenStarts|undefined,expertiseEffects:PreparedOriginalExpertiseEffects|undefined
    let spellRuns: PreparedAuthorityOriginalSpellRunRestore | undefined, spellCasting: PreparedScriptParticipant | undefined
    let sourceSpellRestore: ReturnType<AuthorityOriginalSpellWorld['prepareRestore']> | undefined
    let originalNpcAgenda:PreparedAuthorityOriginalNpcAgendaRestore|undefined
    let ownedSpellLights: PreparedScriptParticipant | undefined
    let campaign: PreparedScriptParticipant | undefined, originalQuestIds: readonly number[] = []
    let campaignSnapshot: ReturnType<OriginalCampaignState['validateCheckpoint']> | undefined
    let npcResources: PreparedNpcBirthResources | undefined, npcBirths: PreparedNpcBirthWorld | undefined, registration: ReturnType<Manager['prepareStagedEntities']> | undefined
    let goldResources: ReturnType<AuthorityGold['stageRestore']> | undefined
    let itemResources: PreparedItemBirthRestoreResources | undefined, itemBirths: PreparedItemBirthRestore | undefined
    let containerResources: PreparedContainerBirthRestoreResources | undefined, containerBirths: PreparedContainerBirthRestore | undefined
    let bloodResources:PreparedBloodBirthRestoreResources|undefined,blood:PreparedBloodBirthRestore|undefined
    let projectileResources:PreparedProjectileBirthRestoreResources|undefined,projectiles:PreparedProjectileBirthRestore|undefined,nativePlacement:PreparedPartyPlacement|undefined
    let social: readonly PreparedScriptParticipant[] = [], conversations: PreparedScriptParticipant | undefined
    let candidateParty: ReturnType<OriginalConversationState['snapshot']>['party'] | undefined
    let npcMotionPlacement:CheckpointCandidate['npcMotionPlacement']
    const npcMotionPlacements:Readonly<{actor:AuthorityEntity;map:AuthorityMap;location:Position;offset:Position}>[]=[]
    const candidateNpcMaps = new Map<string, AuthorityMap | null>()
    const candidateNpcs = new Map<string, Position>()
    const sectors = new AuthoritySectorPlacement()
    try {
      this.inventoryRecipePrototypes?.assertCurrent()
      if(this.ammunition){ammoChange=prepareAuthorityAmmoSavedChange(this.ammunition,document.ammunition);ammoChanged=readAuthorityAmmoSavedChange(this.ammunition,ammoChange)}
      else if(document.ammunition!==null)throw new Error('Unexpected ammunition checkpoint')
      if (this.originalActorMetadata) originalActorMetadata = this.originalActorMetadata.prepareRestore(document.originalActorMetadata)
      else if (document.originalActorMetadata !== null) throw new Error('Unexpected original actor metadata checkpoint')
      if (this.townmaps) townmaps = this.townmaps.prepareRestore(document.townmaps)
      else if (document.townmaps !== null) throw new Error('Unexpected townmap checkpoint')
      if (this.tileScripts) tileScripts = this.tileScripts.prepareRestore(document.originalTileScripts)
      else if (document.originalTileScripts !== null) throw new Error('Unexpected tile script checkpoint')
      if (this.sectorScripts) sectorScripts = this.sectorScripts.prepareRestore(document.originalSectorScripts)
      else if (document.originalSectorScripts !== null) throw new Error('Unexpected sector script checkpoint')
      if (this.startingInventory) this.startingInventory.validateCheckpoint(document.originalStartup)
      else if (document.originalStartup !== null) throw new Error('Unexpected original startup checkpoint')
      if (this.calendar) {
        if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs)) throw new Error('Missing calendar game clock')
        calendar = this.calendar.prepareRestore(document.originalCalendar, document.scripts.engine.clockMs)
      } else if (document.originalCalendar !== null) throw new Error('Unexpected original calendar checkpoint')
      if (this.originalCampaign) {
        if (!calendar) throw new Error('Missing original campaign calendar')
        // These detached counts are only a consistency witness. The complete
        // ordered progression candidate is validated before any restore applies.
        const skillPoints = this.progression.skillRules ? {skillPoints: [{playerId: this.player.id,
          points: readCharacterSkillsState(record(document.character) ? document.character.skills : undefined).points.slice(0, 12)}]} : undefined
        const snapshot = this.originalCampaign.validateCheckpoint(document.originalCampaign, calendar.candidate, skillPoints)
        for (const player of snapshot.players) {
          const baseline = this.originalCampaign.definition.players.find(initial => initial.id === player.id)!
          // Progression owns rank bits; only the controlled PC's apprentice
          // tier may differ. Controlled alignment is checked below against
          // the fully validated ordered quest-award history.
          if (player.id !== this.player.id && player.alignment !== baseline.alignment || player.skills.some((packed, index) =>
            (packed & ~0xff) !== (baseline.skills[index] & ~0xff) ||
            (packed & 0xc0) !== (baseline.skills[index] & 0xc0) &&
              (player.id !== this.player.id || (packed >>> 6 & 3) > 1))) throw new Error('Unreviewed saved original alignment or training')
        }
        originalQuestIds = Object.freeze(snapshot.players.find(player => player.id === this.player.id)!.quests.filter(quest => quest.rewarded).map(quest => quest.id))
        campaignSnapshot = snapshot
      } else if (document.originalCampaign !== null) throw new Error('Unexpected original campaign checkpoint')
      if (this.npcBirths) {
        if (!record(document.scripts) || !record(document.scripts.engine) || !integer(document.scripts.engine.clockMs)) throw new Error('Missing generator game clock')
        npcResources = this.npcBirths.stageRestore(document.originalGenerators, document.scripts.engine.clockMs)
      } else if (document.originalGenerators !== null) throw new Error('Unexpected original generator checkpoint')
      if (this.containerBirths) containerResources = this.containerBirths.stageRestore(document.originalContainers, document.ownership)
      else if (document.originalContainers !== null) throw new Error('Unexpected original Container birth checkpoint')
      if (this.itemBirths) itemResources = this.itemBirths.stageRestore(document.originalItems, document.ownership, record(document.scripts) && record(document.scripts.engine) ? document.scripts.engine.attachments : undefined)
      else if (document.originalItems !== null) throw new Error('Unexpected original item birth checkpoint')
      if (this.gold) goldResources = this.gold.stageRestore(document.currency, document.ownership)
      else if (document.currency !== null) throw new Error('Unexpected currency checkpoint')
      if(nativeSaved){if(!nativeRuntime||!this.projectileBirths)throw new Error('Native body restoration requires its actual startup owner');projectileResources=stageAuthorityProjectileBirthRestore(this.projectileBirths,nativeSaved.image.projectileBodies)}
      if(nativeSaved){if(Boolean(this.bloodBirths)!==(nativeSaved.image.bloodBodies!==null))throw new Error('Blood body catalog presence differs');if(this.bloodBirths)bloodResources=stageAuthorityBloodBirthRestore(this.bloodBirths,nativeSaved.image.bloodBodies)}
      if(this.#npcEquipment){
        if(this.#npcEquipmentRestoreToken||this.#npcEquipmentRestoreSnapshot!==undefined)throw new Error('NPC equipment checkpoint already reserved')
        this.#npcEquipmentRestoreMovement=movementImage??null
        this.#npcEquipmentRestoreSnapshot=document.ownership
        this.#npcEquipmentRestoreToken=prepareAuthorityOriginalNpcEquipmentOwnershipRestore(this.#npcEquipment,document.ownership)
      }
      if (npcResources || containerResources || itemResources || goldResources || projectileResources || bloodResources) {
        const allocations = [...(npcResources?.allocations ?? []), ...(containerResources?.allocations ?? []), ...(itemResources?.allocations ?? []), ...(goldResources?.allocations ?? []),...(projectileResources?.allocations??[]),...(bloodResources?.allocations??[])]
        registration = this.itemTransactions?.prepareRegistration(allocations) ?? this.world.entityManager.prepareStagedEntities(allocations)
        npcBirths = npcResources?.prepare(registration, sectors)
        containerBirths = containerResources?.prepare(registration, sectors, npcBirths?.universe)
        itemBirths = itemResources?.prepare(registration, sectors, containerBirths?.universe ?? npcBirths?.universe)
        gold = goldResources?.prepare(sectors, itemBirths?.universe ?? containerBirths?.universe ?? npcBirths?.universe, registration,
          this.#npcEquipment&&this.#npcEquipmentRestoreToken?{owner:this.#npcEquipment,token:this.#npcEquipmentRestoreToken}:undefined, npcBirths?.universe, ammoChanged)
        projectiles=projectileResources?.prepare(registration);blood=bloodResources?.prepare(registration)
      }
      const universe = gold?.universe ?? itemBirths?.universe ?? containerBirths?.universe ?? npcBirths?.universe
      if(this.#schematics)originalSchematics=this.#schematics.prepareRestore(document.originalSchematics)
      else if(document.originalSchematics!==null)throw new Error('Unexpected schematic knowledge')
      if(!this.#expertiseEffects&&document.originalExpertiseEffects!==null)throw new Error('Unexpected expertise state')
      if(this.#writtenStarts)writtenStarts=this.#writtenStarts.prepareRestore(document.originalWrittenStarts,registration,universe)
      else if(document.originalWrittenStarts!==null)throw new Error('Unexpected original Written state')
      const referenceUniverse = this.captureReferenceUniverse({...(registration ? {registration} : {}), ...(universe ? {ownershipUniverse: universe} : {}),
        ...(projectiles?{projectileRestore:projectiles.lineage}:{}),...(blood?{bloodRestore:blood.lineage}:{}),
        ...(gold ? {goldOwnershipUniverse: gold.universe} : {}),
        ...(npcBirths ? {npcOwnershipUniverse: npcBirths.universe} : {})})
      try {
        const registry = registration?.entityRegistry ?? this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>
        pendingReferences = this.liveReferences!.prepareRestore(document.objectReferences, registry, referenceUniverse, registration)
        objectReferences = pendingReferences
        try {
          if (this.sourceGroundOrder) pendingReferenceLinks = this.sourceGroundOrder.prepareRestore(document.sourceGroundOrder,
            {allocations: pendingReferences.allocations, registry})
          else {
            if (document.sourceGroundOrder !== null) throw new Error('Unexpected original source ground checkpoint')
          }
        } catch (error) {pendingReferences.discard(); throw error}
      }
      catch (error) {referenceUniverse.dispose(); throw error}
      ownership=gold?.ownership??(this.#npcEquipment&&this.#npcEquipmentRestoreToken?
        prepareInventoryOriginalNpcEquipmentRestore(this.ownership,this.#npcEquipment,this.#npcEquipmentRestoreToken,document.ownership,sectors,universe):
        this.ownership.validateCheckpoint(document.ownership,sectors,universe))
      if(this.ammunition){
        if(!registration||!universe||!ownership.terrainFlags||!pendingReferences||!ammoChange)
          throw new Error('Saved Ammo requires actual registration, final Ownership universe, terrain and References')
        ammunition=this.ammunition.prepareRestore(document.ammunition,{registration,registry:registration.entityRegistry,
          ownership:ownership.terrainFlags,references:pendingReferences.allocations,universe,
          ...(npcBirths?{npcOwnershipUniverse:npcBirths.universe}:{}),...(itemBirths?{itemBirths}:{}),savedChange:ammoChange})
        if(!ammunition.weightView)throw new Error('Saved Ammo did not retain its prepared weight capability')
        ammoWeight=Object.freeze({owner:this.ammunition,view:ammunition.weightView})
      }
      if(this.#npcEquipmentRestoreToken)this.#npcEquipmentRestoreTransaction=ownership
      critterTerrain = this.critterTerrainState!.prepareRestore(document.objectTerrain, registration, {
        ...(npcBirths ? {omittedFutureNpcs: npcBirths.omittedFutureTerrain} : {}),
        ...(itemBirths ? {omittedFutureItems: itemBirths.omittedFutureTerrain} : {}),
        ...(containerBirths ? {omittedFutureContainers: containerBirths.omittedFutureTerrain} : {}),
        ...(gold ? {omittedFutureGold: gold.omittedFutureTerrain} : {}),
        ...(blood&&this.bloodBirths?{omittedFutureBlood:{owner:this.bloodBirths,restore:blood.lineage}}:{}),
        ...(projectiles&&this.projectileBirths?{omittedFutureProjectiles:{owner:this.projectileBirths,restore:projectiles.lineage}}:{}),
        ...(ownership.terrainFlags ? {ownershipFlags: ownership.terrainFlags} : {}),
      })
      if (this.groundOrder) groundOrder = this.groundOrder.prepareRestore(document.groundOrder, document.ownership as unknown as OwnershipSnapshot, registration?.entityRegistry ?? this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
      else if (document.groundOrder !== null) throw new Error('Unexpected ordered ground checkpoint')
      if(this.#fatigueQueueRestorePending)throw new Error('Fatigue checkpoint restore is already being prepared')
      if(this.#bloodQueueRestore)throw new Error('Blood checkpoint attachment restore is already being prepared')
      if(nativeSaved)this.#bloodQueueRestore=Object.freeze({image:nativeSaved.image,pcCorpse:corpseSaved,npcCorpse:npcCorpseSaved,...(blood?{body:blood}:{}),...(registration?{registration}:{})})
      this.#fatigueQueueRestorePending=true
      this.#itemSlotRestoreUniverse = itemBirths?.universe ?? null
      try{scripts = this.scripts.prepareRestore(document.scripts, gold || itemBirths || containerBirths ? id => {
        const owner = containerBirths?.getObject(id)
        if (owner !== undefined) return owner
        const item = itemBirths?.getObject(id)
        if (item !== undefined) return item
        const candidate = gold?.getObject(id)
        return candidate === undefined ? this.scripts.engine.host.getObject(id) : candidate
      } : undefined, npcBirths?.scripts)}finally{this.#fatigueQueueRestorePending=false;this.#bloodQueueRestore=null;this.#itemSlotRestoreUniverse=null}
      if(nativeSaved?.image.pcMotion.profile==='selected-source-pc16086-native-checkpoint-v1'&&
        nativeSaved.image.pcMotion.frameStartGameMs>scripts.transaction.candidate.clockMs)throw new Error('Saved PC motion starts after its actual saved game clock')
      if(this.sourceObjectLocks)sourceObjectLocks=this.sourceObjectLocks.prepareRestore(document.originalObjectLocks,scripts.transaction.candidate)
      else if(document.originalObjectLocks!==null||scripts.transaction.candidate.scheduled.some(call=>call.event?.kind==='original-object-lock'))throw new Error('Unexpected Source lock checkpoint')
      if(this.#npcAgenda){
        if(this.#npcAgendaRestoreToken||this.#npcAgendaRestoreSnapshot!==undefined)throw new Error('Source NPC agenda restore already reserved')
        this.#npcAgendaRestoreSnapshot=document.originalNpcAgenda;this.#npcAgendaRestoreClock=scripts.transaction.candidate.clockMs
        const prepared=prepareAuthorityOriginalNpcAgendaRestore(this.#npcAgenda,document.originalNpcAgenda,scripts.transaction.candidate.clockMs)
        this.#npcAgendaRestoreToken=prepared.token;originalNpcAgenda=prepared.transaction;this.#npcAgendaRestoreTransaction=originalNpcAgenda
      }else if(document.originalNpcAgenda!==null)throw new Error('Unexpected Source NPC agenda checkpoint')
      if (this.originalNewspapers) this.originalNewspapers.validateQueue(scripts.transaction.candidate)
      else if (scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-newspaper')) throw new Error('Unexpected newspaper publication checkpoint')
      if(!this.originalSpellRuns&&scripts.transaction.candidate.scheduled.some(call=>call.event?.kind==='original-spell'))throw Error('Original spell timer checkpoint requires its actual run lifetime owner')
      if (this.stockRefresh) this.stockRefresh.validateQueue(scripts.transaction.candidate)
      if (scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-resting') &&
          (!this.calendar || readAuthorityResourceActor(this.resources,this.player).profile !== 'original-pc64')) throw new Error('Unexpected original Resting checkpoint')
      if (this.itemDecay) {
        this.itemDecay.validateQueue(scripts.transaction.candidate, universe?.records)
        itemDecay = this.itemDecay.prepareRestore(document.originalItemDecay)
      } else if (document.originalItemDecay !== null || scripts.transaction.candidate.scheduled.some(call => call.event?.kind === 'original-item-decay')) throw new Error('Unexpected original item-decay checkpoint')
      if (this.originalSocial) {
        const rows = (document.ownership as ReturnType<InventoryOwnership['checkpointStates']>).destroyed
        const removedNpcHolders = new Set(rows.map(row => (universe?.records ?? this.ownership.items).get(row.id)?.initialOwner).filter((id): id is string => !!id && this.ownership.owners.get(id)?.entity.base.type === 'Npc'))
        const prepared = this.originalSocial.prepareRestore(document.originalSocial, this.originalSocial.checkpointCheckWield(removedNpcHolders), npcBirths?.socialUniverse); social = prepared.participants; candidateParty = prepared.party; equipmentFlags=prepared.equipmentFlags
        if (npcBirths) conversations = this.prepareNpcConversations?.(npcBirths, scripts.transaction.candidate.attachments)
      }
      else if (document.originalSocial !== null) throw new Error('Unexpected original social checkpoint')
      // The headless facade refines real ECS entities into the reviewed
      // authority shapes; the Gold service has validated this exact universe.
      const registeredGold = gold?.registration.entityRegistry as unknown as ReadonlyMap<string, AuthorityEntity> | undefined
      const itemRegistry = itemBirths ? reviewItemAiRegistry(registration!.entityRegistry, this.itemBirths!, universe!) : undefined
      const containerRegistry = containerBirths ? reviewContainerAiRegistry(registration!.entityRegistry, this.containerBirths!, this.ownership, universe!) : undefined
      const projectileRegistry = projectiles ? reviewProjectileAiRegistry(registration!.entityRegistry, this.projectileBirths!, projectiles.lineage, this.world.entityManager as unknown as Manager, this.maps) : undefined
      const bloodRegistry = blood ? reviewBloodAiRegistry(registration!.entityRegistry, this.bloodBirths!, blood.lineage, this.world.entityManager as unknown as Manager, this.maps) : undefined
      worldAi = AuthorityAi.prepareWorldRestore(this.ais, document.ai, scripts.transaction.candidate.clockMs, candidateParty, npcBirths ? undefined : registeredGold, npcBirths?.aiRegistry, itemRegistry, containerRegistry, projectileRegistry, bloodRegistry)
      for (const [mapId, prepared] of worldAi.byMap) for (const [id, point] of prepared.positions) {
        candidateNpcs.set(id, point); candidateNpcMaps.set(id, this.maps.get(mapId)!)
      }
      if(nativeSaved&&nativeRuntime){
        const id=nativeRuntime.actor.sourcePath,point=Object.freeze([nativeSaved.image.actorWords.location.high,nativeSaved.image.actorWords.location.low]) as Position
        if(candidateNpcs.has(id)||nativeRuntime.actor.map!==this.map)throw new Error('Native combat actor cannot share an AI placement owner')
        candidateNpcs.set(id,point);candidateNpcMaps.set(id,candidateMap)
      }
      if (npcImage) {
        const actor = this.npcMotionActor, registry = registration?.entityRegistry ?? this.world.entityManager.entities,
          point = npcImage.actor.location, off = {...scripts.transaction.candidate.off, ...npcBirths?.off}
        if (!actor || actor !== this.npcMotionActor || actor.base.type !== 'Npc' || actor.sourcePath !== NPC_MOTION_SOURCE ||
            actor.map !== this.map || (checkpointOwnedRegistryMetadata(registry)?checkpointOwnedRegistryGet<string,unknown>(registry,actor.id):Map.prototype.get.call(registry, actor.id)) !== actor ||
            candidateNpcs.has(actor.sourcePath) || candidateNpcMaps.has(actor.sourcePath) ||
            (off[actor.sourcePath] ?? actor.base.flags.has('Off'))) throw checkpointError('CHECKPOINT_INVALID')
        const offset=npcImage.motion.profile==='selected-source-npc17106-queued-motion-checkpoint-v1'?npcImage.motion.locomotion.screenOffset:[0,0]
        npcMotionPlacement = Object.freeze({actor, map: candidateMap, location: Object.freeze([...point]) as Position,offset:Object.freeze([...offset]) as Position})
        candidateNpcs.set(actor.sourcePath, npcMotionPlacement.location); candidateNpcMaps.set(actor.sourcePath, candidateMap)
      }
      if(movementImage){const registry=registration?.entityRegistry??this.world.entityManager.entities,off={...scripts.transaction.candidate.off,...npcBirths?.off}
        for(const saved of movementImage.actors){const owner=this.#npcMovementRuntime.find(row=>row.actor.sourcePath===saved.sourcePath),actor=owner?.actor,point=saved.motion.location
          if(!owner||!actor||actor.map!==this.map||actor.base.type!=='Npc'||(checkpointOwnedRegistryMetadata(registry)?checkpointOwnedRegistryGet<string,unknown>(registry,actor.id):Map.prototype.get.call(registry,actor.id))!==actor||candidateNpcs.has(saved.sourcePath)||candidateNpcMaps.has(saved.sourcePath)||(off[saved.sourcePath]??actor.base.flags.has('Off')))throw checkpointError('CHECKPOINT_INVALID')
          const offset='locomotion' in saved.motion?saved.motion.locomotion.screenOffset:[0,0],placement=Object.freeze({actor,map:candidateMap,location:Object.freeze([...point]) as Position,offset:Object.freeze([...offset]) as Position})
          npcMotionPlacements.push(placement);candidateNpcs.set(saved.sourcePath,placement.location);candidateNpcMaps.set(saved.sourcePath,candidateMap)
        }
      }
      quests = this.conversations.validateCheckpoint(document.quests)
      const encounters = this.combat.checkpointEncounters(document.combat)
      const character = this.progression.checkpointCandidate(document.character, document.quests, encounters, originalQuestIds)
      if (campaignSnapshot) {
        const player = campaignSnapshot.players.find(row => row.id === this.player.id)!,
          baseline = this.originalCampaign!.definition.players.find(row => row.id === this.player.id)!,
          apprentice = player.skills.some((packed, index) => (packed & 0xc0) !== (baseline.skills[index] & 0xc0) && (packed >>> 6 & 3) === 1)
        // Native clamps each completion in order; summing rewards or sorting
        // quest IDs changes results near the bounds. XP awards coerced to
        // other-completed/botched do not run4C4E60's alignment branch.
        const completed = new Set(player.quests.filter(quest => quest.state === 4).map(quest => quest.id))
        let expectedAlignment = baseline.alignment
        for (const event of character?.history ?? []) if (event.kind === 'original-quest' && completed.has(event.questId)) {
          const quest = this.originalCampaign!.definition.quests.find(quest => quest.id === event.questId)
          if (!quest) throw new Error('Missing original alignment quest definition')
          expectedAlignment = originalQuestAlignment(expectedAlignment, quest.alignmentAdjustment).alignment
        }
        if (player.alignment !== expectedAlignment) throw new Error('Saved original alignment disagrees with ordered quest rewards')
        if (apprentice) {
          const content = this.originalCampaignContent
          if (!character || character.creation || !this.originalSocial || !content ||
            content.contentIdentity !== this.originalCampaign!.definition.contentIdentity) throw new Error('Missing saved original apprentice source profile')
          // Authenticate the actual neutral Source/effect owner, then use the
          // fully replayed SAVED progression candidate for its governing stats.
          // Current live ranks/attributes may legitimately differ on rewind.
          this.originalSocial.campaignPrimaryStats()
          const primary = ATTRIBUTE_IDS.map(id => character.attributes[id])
          for (let skill = 0; skill < player.skills.length; skill++) {
            const packed = player.skills[skill]!
            if ((packed & 0xc0) !== (baseline.skills[skill]! & 0xc0) && (packed >>> 6 & 3) === 1 &&
              originalCampaignBasicSkill(content, player.id, skill, packed, primary) < 1) throw new Error('Unreviewed saved original apprentice prerequisites')
          }
        }
        campaign = this.originalCampaign!.prepareRestore(campaignSnapshot, calendar!.candidate,
          character?.skills ? {skillPoints: [{playerId: this.player.id, points: character.skills.points.slice(0, 12)}]} : undefined)
      }
      const combatPositions = new Map<string, Position>([...this.map.entityManager.entities.values()]
        .filter(entity => entity.base.type === 'Npc').map(entity => [entity.sourcePath, [entity.base.location.x, entity.base.location.y]]))
      for (const [id, point] of candidateNpcs) combatPositions.set(id, point)
      combatPositions.set(ACTOR_ID, document.actor.location)
      if(nativeSaved?.image.npcDeath){
        if(!nativeRuntime||this.#npcDeathResourceRestore)throw new Error('Native NPC death Resource restore is already reserved')
        this.#npcDeathResourceRestore=Object.freeze({runtime:nativeRuntime,raw:document.resources,clockMs:scripts.transaction.candidate.clockMs,character,npcDeath:nativeSaved.image.npcDeath,pcDeath:nativeSaved.image.pcDeath})
        try{resources=prepareAuthorityResourceNativeNpcDeathRestore(this.resources,nativeRuntime.world,document.resources,scripts.transaction.candidate.clockMs,character)}finally{this.#npcDeathResourceRestore=null}
      }else if(nativeSaved?.image.pcDeath){
        if(!nativeRuntime||this.#pcDeathResourceRestore)throw new Error('Native PC death Resource restore is already reserved')
        this.#pcDeathResourceRestore=Object.freeze({runtime:nativeRuntime,raw:document.resources,clockMs:scripts.transaction.candidate.clockMs,character,death:nativeSaved.image.pcDeath})
        try{resources=prepareAuthorityResourceNativePcDeathRestore(this.resources,nativeRuntime.world,document.resources,scripts.transaction.candidate.clockMs,character)}finally{this.#pcDeathResourceRestore=null}
      }else if(nativeSaved){
        if(!nativeRuntime||this.#pcUnconsciousResourceRestore)throw new Error('Native unconsciousness Resource restore is reserved')
        this.#pcUnconsciousResourceRestore=Object.freeze({runtime:nativeRuntime,raw:document.resources,clockMs:scripts.transaction.candidate.clockMs,character,image:nativeSaved.image})
        try{resources=(require('./AuthorityResources') as typeof import('./AuthorityResources')).prepareAuthorityResourceNativePcUnconsciousRestore(this.resources,nativeRuntime.world,document.resources,scripts.transaction.candidate.clockMs,character)}finally{this.#pcUnconsciousResourceRestore=null}
      }else resources = this.resources.prepareRestore(document.resources, scripts.transaction.candidate.clockMs, character)
      if(this.#expertiseEffects)expertiseEffects=this.#expertiseEffects.prepareRestore(document.originalExpertiseEffects,resources)
      const fatigueEvents=scripts.transaction.candidate.scheduled.flatMap(call=>call.event?.kind==='original-fatigue'?[{dueMs:call.dueMs,event:call.event}]:[])
      this.#validateFatigueEvents(fatigueEvents,actor=>readAuthorityResourceActor(this.resources,actor,undefined,resources))
      const restingEvents=scripts.transaction.candidate.scheduled.flatMap(call=>call.event?.kind==='original-resting'?[{dueMs:call.dueMs,event:call.event}]:[])
      this.#validateRestingEvents(restingEvents,actor=>readAuthorityResourceActor(this.resources,actor,undefined,resources))
      if(nativeSaved)this.#validateNativeBloodTimers(nativeSaved.image,scripts.transaction.candidate,corpseSaved!==null,npcCorpseSaved!==null)
      combat = this.combat.prepareRestore(document.combat, scripts.transaction.candidate.clockMs,
        combatPositions, character, new Map([[ACTOR_ID, candidateMap], ...[...candidateNpcMaps].map(([id, map]) => [id, map!] as const)]), resources)
      progression = prepareOwnWrites(this.progression.checkpointWrites(document.character, document.quests, encounters, originalQuestIds))
      const equipmentRestore=this.#npcEquipment&&this.#npcEquipmentRestoreToken?{owner:this.#npcEquipment,token:this.#npcEquipmentRestoreToken}:undefined
      equipment = this.equipment.prepareRestore(document.equipment, document.ownership,
        character, universe, equipmentRestore)
      this.ownership.validateCheckpointWeight(document.ownership,
        this.progression.checkpointCarryCapacity(document.character, document.quests, encounters, originalQuestIds), universe, equipmentRestore, ammoWeight)
      const [x, y] = document.actor.location
      // Native440700 forces critter bypass (flags OR5). A genuine restored
      // Source mover can therefore share the controlled PC's tile, including
      // mid-step with a nonzero screen offset. Keep ordinary AI occupancy
      // strict; the actual Native image/Source/placement joins are checked below.
      const nativePlayerOverlapActor=nativeSaved&&nativeRuntime?nativeRuntime.actor.sourcePath:undefined
      if (x < 0 || y < 0 || x >= candidateMap.width * Sector.Width || y >= candidateMap.height * Sector.Height ||
          this.checkpointLocationBlocked(x, y, doors.candidate, { ...scripts.transaction.candidate.off, ...npcBirths?.off }, candidateNpcs, nativePlayerOverlapActor, combat.lifeById, candidateMap, candidateNpcMaps, npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>,nativeSaved?{poses:new Map(),flags:new Map(),nativePlayer:this.player}:undefined)) throw checkpointError('CHECKPOINT_INVALID')
      if(nativeSaved&&nativeRuntime){
        const point=candidateNpcs.get(nativeRuntime.actor.sourcePath)!,poses=new Map<AuthorityEntity,AuthoritySpatialPose>((ownership.objectPoses??[]).map(row=>[row.actor,row.pose])),flags=new Map<AuthorityEntity,AuthorityEntity['base']['flags']>(),registry=registration!.entityRegistry
        if(ownership.terrainFlags)for(const row of readOwnershipTerrainFlags(ownership.terrainFlags,this.world.entityManager as unknown as Manager,registry).rows)flags.set(row.entity as unknown as AuthorityEntity,row.after)
        if(point[0]<0||point[1]<0||point[0]>=candidateMap.width*Sector.Width||point[1]>=candidateMap.height*Sector.Height||this.checkpointLocationBlocked(point[0],point[1],doors.candidate,{...scripts.transaction.candidate.off,...npcBirths?.off},candidateNpcs,nativeRuntime.actor.sourcePath,combat.lifeById,candidateMap,candidateNpcMaps,registry as unknown as ReadonlyMap<string,AuthorityEntity>,{poses,flags,nativeActor:nativeRuntime.actor}))throw checkpointError('CHECKPOINT_INVALID')
        nativePlacement=this.prepareNativeCheckpointPlacement(candidateMap,document.actor.location,worldAi,nativeRuntime.actor,point,sectors)
      }
      if (npcMotionPlacement) {
        const registry = registration?.entityRegistry ?? this.world.entityManager.entities,
          poses = new Map<AuthorityEntity, AuthoritySpatialPose>((ownership.objectPoses ?? []).map(row => [row.actor, row.pose])),
          flags = new Map<AuthorityEntity, AuthorityEntity['base']['flags']>()
        if (ownership.terrainFlags) for (const row of readOwnershipTerrainFlags(ownership.terrainFlags, this.world.entityManager as unknown as Manager, registry as unknown as ReadonlyMap<string, Entity>).rows) flags.set(row.entity as unknown as AuthorityEntity, row.after)
        const [nx, ny] = npcMotionPlacement.location
        if (nx < 0 || ny < 0 || nx >= candidateMap.width * Sector.Width || ny >= candidateMap.height * Sector.Height ||
            nx === x && ny === y || this.checkpointLocationBlocked(nx, ny, doors.candidate,
              {...scripts.transaction.candidate.off, ...npcBirths?.off}, candidateNpcs, npcMotionPlacement.actor.sourcePath,
              combat.lifeById, candidateMap, candidateNpcMaps, registry as unknown as ReadonlyMap<string, AuthorityEntity>, {poses, flags})) throw checkpointError('CHECKPOINT_INVALID')
      }
      if(npcMotionPlacements.length){const registry=registration?.entityRegistry??this.world.entityManager.entities,poses=new Map<AuthorityEntity,AuthoritySpatialPose>((ownership.objectPoses??[]).map(row=>[row.actor,row.pose])),flags=new Map<AuthorityEntity,AuthorityEntity['base']['flags']>()
        if(ownership.terrainFlags)for(const row of readOwnershipTerrainFlags(ownership.terrainFlags,this.world.entityManager as unknown as Manager,registry as unknown as ReadonlyMap<string,Entity>).rows)flags.set(row.entity as unknown as AuthorityEntity,row.after)
        for(const row of npcMotionPlacements){const [nx,ny]=row.location;if(nx<0||ny<0||nx>=candidateMap.width*Sector.Width||ny>=candidateMap.height*Sector.Height||nx===x&&ny===y||this.checkpointLocationBlocked(nx,ny,doors.candidate,{...scripts.transaction.candidate.off,...npcBirths?.off},candidateNpcs,row.actor.sourcePath,combat.lifeById,candidateMap,candidateNpcMaps,registry as unknown as ReadonlyMap<string,AuthorityEntity>,{poses,flags}))throw checkpointError('CHECKPOINT_INVALID')}
      }
      for (const [id, prepared] of worldAi.byMap) this.validateAiPlacements(this.maps.get(id)!, prepared, scripts, combat, doors.candidate, candidateMap, document.actor.location, candidateNpcs, candidateNpcMaps, npcBirths?.entities as unknown as ReadonlyMap<string, AuthorityEntity>, npcBirths?.off)
      if (!this.objectLights && document.objectLights !== null) throw new Error('Unexpected original object light checkpoint')
      if (this.originalMapLighting) {
        if (!calendar) throw new Error('Original map lighting checkpoint requires the canonical calendar')
        const expected = this.originalMapLighting.colors(candidateMap.id!, [Math.floor(x / Sector.Width), Math.floor(y / Sector.Height)],
          originalDateTimeHour({days: calendar.candidate.days, milliseconds: calendar.candidate.milliseconds})),
          image = document.objectLights, pair = record(image) ? Object.getOwnPropertyDescriptor(image, 'ambient') : undefined,
          colors: unknown = pair && Object.hasOwn(pair, 'value') ? pair.value : undefined,
          indoor = record(colors) ? Object.getOwnPropertyDescriptor(colors, 'indoor') : undefined,
          outdoor = record(colors) ? Object.getOwnPropertyDescriptor(colors, 'outdoor') : undefined
        if (!indoor || !outdoor || !Object.hasOwn(indoor, 'value') || !Object.hasOwn(outdoor, 'value') ||
          indoor.value !== expected.indoor || outdoor.value !== expected.outdoor) throw new Error('Saved object ambient differs from the canonical map, sector or hour')
      }
      const registry = registration?.entityRegistry ?? this.world.entityManager.entities as unknown as ReadonlyMap<string, Entity>,
        placements = new Map<AuthorityEntity, AuthoritySpatialPose>((ownership.objectPoses ?? []).map(row => [row.actor, row.pose]))
      const bySource = new Map([...registry.values()].map(actor => [actor.sourcePath, actor as unknown as AuthorityEntity]))
      // Physical Source motion owns this offset; Base.offset is immutable
      // retail input. Derived Ground/light candidates must join the same pose
      // which the actual Motion restore participant installs below.
      const playerOffset:AuthoritySpatialPose['offset']=nativeSaved?.image.pcMotion.profile==='selected-source-pc16086-native-checkpoint-v1'?
        nativeSaved.image.pcMotion.screenOffset:[this.player.base.offset?.x??0,this.player.base.offset?.y??0]
      placements.set(this.player, {map: candidateMap, location: document.actor.location,
        offset: playerOffset})
      for (const [mapId, prepared] of worldAi.byMap) for (const [id, location] of prepared.positions) {
        const actor = bySource.get(id)
        if (!actor || !prepared.screenOffsets?.has(id)) throw new Error('Saved NPC light pose has no validated AI candidate')
        placements.set(actor, {map: this.maps.get(mapId)!, location, offset: prepared.screenOffsets.get(id)!})
      }
      if (npcMotionPlacement) placements.set(npcMotionPlacement.actor, {map: npcMotionPlacement.map, location: npcMotionPlacement.location, offset: npcMotionPlacement.offset})
      for(const row of npcMotionPlacements)placements.set(row.actor,{map:row.map,location:row.location,offset:row.offset})
      if(nativeSaved&&nativeRuntime)placements.set(nativeRuntime.actor,{map:candidateMap,location:candidateNpcs.get(nativeRuntime.actor.sourcePath)!,offset:nativeSaved.image.actorWords.screenOffset})
      if(this.actorAnimationAssets.length){
        const words=readOriginalActorAnimationCheckpointWords(document.originalActorAnimation),active=readOriginalActorAnimationCheckpointActiveSubjects(document.originalActorAnimation)
        if(words.length!==this.actorAnimationAssets.length)throw new Error('Saved actor pose roster differs')
        for(const asset of this.actorAnimationAssets){const word=words.find(row=>row.actorId===asset.actor.sourcePath)
          if(!word||word.contentIdentity!==asset.content.identity||asset.actor.map!==candidateMap)throw new Error('Saved actor pose lost its declared Source content')
          if(asset.kind==='follower'){
            const candidate=worldAi.byMap.get(candidateMap.id!),pose=candidate?.originalPoses?.get(asset.actor.sourcePath),offset=candidate?.screenOffsets?.get(asset.actor.sourcePath)
            if(!pose||!offset||active.has(asset.actor.sourcePath)&&(pose.mainGoal||pose.currentAid!==word.currentAid||offset.some(n=>n!==0)))throw Error('Saved follower turn conflicts with its authoritative AI pose')
            continue // The validated AI candidate owns this pose, not the queue's idle-word cache.
          }
          // This owner changes words and offsets only. An unmanaged stationary
          // Source actor has no AI position row; its genuine physical location
          // stays under the existing enrollment/restore-generation lease.
          const point=candidateNpcs.get(asset.actor.sourcePath)??Object.freeze([asset.actor.base.location.x,asset.actor.base.location.y]) as Position
          const initial=asset.actor.base.offset
          placements.set(asset.actor,{map:candidateMap,location:point,offset:word.screenOffset??[initial?.x??0,initial?.y??0]})
        }
      }
      if(projectiles)for(const body of projectiles.image.bodies){const actor=bySource.get(body.declaration.id);if(!actor)throw new Error('Saved projectile has no canonical candidate');placements.set(actor,{map:candidateMap,location:body.location,offset:body.offset})}
      if(blood)for(const body of blood.image.bodies){const actor=bySource.get(body.declaration.id);if(!actor)throw new Error('Saved blood has no canonical candidate');placements.set(actor,{map:candidateMap,location:body.location,offset:body.offset})}
      if (this.ownedSpellLights) ownedSpellLights = this.ownedSpellLights.prepareRestore(document.ownedSpellLights, {placements: [{actor: this.player,
        mapId: candidateMap.id!, location: document.actor.location, offset: playerOffset}],
        ...(registration ? {registration} : {})})
      else if (document.ownedSpellLights !== null) throw new Error('Unexpected owned spell-light checkpoint')
      if (this.originalSpellRuns) {
        spellRuns = this.originalSpellRuns.prepareRestore(document.originalSpellRuns, {references: pendingReferences!, registry, resources,
          scriptRestore:scripts.transaction,
          ...(universe ? {universe} : {}), destroyedSourceIds: new Set((document.ownership as OwnershipSnapshot).destroyed.map(row => row.id))})
      } else if (document.originalSpellRuns !== null) throw new Error('Unexpected original spell run checkpoint')
      validateOriginalPcCorpseDeath(corpseSaved,nativeSaved?.image.pcDeath??null,scripts.transaction.candidate.clockMs)
      if(this.#pcCorpse){
        this.#pcCorpseRestoring=Object.freeze({owner:this.#pcCorpse,raw:document.originalPcCorpse,death:nativeSaved?.image.pcDeath??null,resources})
        try{corpseRestore=this.#pcCorpse.prepareRestore(document.originalPcCorpse,nativeSaved?.image.pcDeath??null,resources)}finally{this.#pcCorpseRestoring=null}
      }
      validateOriginalNpcCorpseDeath(npcCorpseSaved,nativeSaved?.image.npcDeath??null,scripts.transaction.candidate.clockMs)
      if(this.#npcCorpse){
        this.#npcCorpseRestoring=Object.freeze({owner:this.#npcCorpse,raw:document.originalNpcCorpse,death:nativeSaved?.image.npcDeath??null,resources})
        try{npcCorpseRestore=this.#npcCorpse.prepareRestore(document.originalNpcCorpse,nativeSaved?.image.npcDeath??null,resources)}finally{this.#npcCorpseRestoring=null}
      }
      if(this.#npcDestruction){
        this.#npcDestructionRestoring=Object.freeze({owner:this.#npcDestruction,raw:document.originalNpcDestruction,clockMs:scripts.transaction.candidate.clockMs,off:scripts.transaction.candidate.off})
        try{npcDestructionRestore=this.#npcDestruction.prepareRestore(document.originalNpcDestruction,scripts.transaction.candidate.clockMs,scripts.transaction.candidate.off)}finally{this.#npcDestructionRestoring=null}
      }
      if (this.sourceSpellWorld) {
        if (!spellRuns || !this.originalSpellCasting) throw new Error('Source spell restore requires its genuine run and casting owners')
        sourceSpellRestore = this.sourceSpellWorld.prepareRestore(document.originalOverlayWords, {resources, references: pendingReferences!, registry,
          ...(this.#pcCorpse&&corpseRestore?{pcCorpse:{owner:this.#pcCorpse,restore:corpseRestore}}:{}),
          ...(this.#npcCorpse&&npcCorpseRestore?{npcCorpse:{owner:this.#npcCorpse,restore:npcCorpseRestore}}:{}),
          ...(this.#npcDestruction&&npcDestructionRestore?{npcDestruction:{owner:this.#npcDestruction,restore:npcDestructionRestore}}:{}),
          ...(registration ? {registration} : {}), restoredEpoch: this.scriptEpoch + 1, casting: this.originalSpellCasting,
          ...(this.options.pcMotion ? {...(!nativeSaved?{pcMotionSnapshot: document.originalPcMotion}:{}), pcLocation: document.actor.location} : {}),
          ...(nativeSaved&&nativeRuntime&&nativePlacement&&projectiles?{nativeCombat:{native:nativeRuntime.native,image:nativeSaved.image,budget:nativeSaved.budget,placement:nativePlacement,motionContent:nativeRuntime.motion,projectiles:projectiles.lineage,...(blood?{blood:blood.lineage}:{})}}:{}),
          ...(npcImage ? {npcMotionSnapshot: npcImage.motion, npcLocation: npcMotionPlacement!.location} : {}),
          actorAnimationSnapshot: document.originalActorAnimation, animationSnapshot: document.originalAnimationScheduler,
          npcRunSnapshot:runImage,
          ...(movementImage?{npcMovementSnapshot:movementImage,npcLocations:new Map(npcMotionPlacements.map(row=>[row.actor,row.location]))}:{}),
          ...(ownership.terrainFlags ? {ownershipFlags: ownership.terrainFlags} : {}),
          ...(this.#npcEquipment&&this.#npcEquipmentRestoreToken&&equipmentFlags?{equipmentFlags:{owner:this.#npcEquipment,root:this.#npcMovementScriptRoot!,token:this.#npcEquipmentRestoreToken,proof:equipmentFlags,transaction:ownership}}:{}),
          ...(this.#npcAgenda&&this.#npcAgendaRestoreToken&&originalNpcAgenda&&equipmentFlags?{agendaFlags:{owner:this.#npcAgenda,root:this.#npcMovementScriptRoot!,token:this.#npcAgendaRestoreToken,proof:equipmentFlags,transaction:originalNpcAgenda}}:{}),
          castingSnapshot: document.originalSpellCasting, runs: spellRuns})
      } else if (document.originalOverlayWords !== null) throw new Error('Unexpected source overlay checkpoint')
      if (this.originalSpellCasting && !this.sourceSpellWorld) {
        if (!spellRuns) throw new Error('Spell casting restore requires its genuine run candidate')
        spellCasting = this.originalSpellCasting.prepareRestore(document.originalSpellCasting, spellRuns)
      } else if (!this.sourceSpellWorld && document.originalSpellCasting !== null) throw new Error('Unexpected original spell casting checkpoint')
      let beforeDerived=sourceSpellRestore?.beforeDerived
      if(projectiles||blood){
        if(!beforeDerived?.length||!nativeSaved)throw new Error('Native body publication requires its actual Source parent')
        const bodies=[projectiles,blood].filter((v):v is PreparedProjectileBirthRestore|PreparedBloodBirthRestore=>!!v);let published=false
        const release:PreparedAuthoritySpatialMoves=Object.freeze({preflightApply(){},apply(){},preflightRollback(){if(published)throw new Error('Native bodies already published')},rollback(){},discard(){},publish(){if(published)throw new Error('Native body publication replay');for(const body of bodies){body.physical.publish?.();body.metadata.publish?.()}published=true}})
        beforeDerived=Object.freeze([beforeDerived[0]!,release,...beforeDerived.slice(1)])
      }
      if(corpseRestore||npcCorpseRestore||npcDestructionRestore){
        const corpses=[...(corpseRestore?[corpseRestore]:[]),...(npcCorpseRestore?[npcCorpseRestore]:[]),...(npcDestructionRestore?[npcDestructionRestore]:[])]
        const joined=corpses.length===1?corpses[0]!:prepareAuthorityWorldCommit(corpses)
        beforeDerived=Object.freeze([joined,...(beforeDerived??[])])
      }
      objectReferences = this.prepareReferenceWorldCommit(pendingReferences!, registry, {registration,
        ammoRestore:true as const,
        ...(sourceSpellRestore ? {sourceRestore: true as const, sourceBeforeDerived: beforeDerived} : {}),
        spellRestore: sourceSpellRestore ? sourceSpellRestore.participants :
          [...(ownedSpellLights ? [ownedSpellLights] : []), ...(spellRuns ? [spellRuns] : []), ...(spellCasting ? [spellCasting] : [])],
        ...(pendingReferenceLinks ? {links: pendingReferenceLinks} : {}), placements,
        seedContext: {...(universe ? {ownershipUniverse: universe} : {}), ...(gold ? {goldOwnershipUniverse: gold.universe} : {}), ...(npcBirths ? {npcOwnershipUniverse: npcBirths.universe} : {}),...(projectiles?{projectileRestore:projectiles.lineage}:{}),...(blood?{bloodRestore:blood.lineage}:{})},
        ...(this.objectLights ? {restore: document.objectLights} : {})})
      pendingReferenceLinks = undefined
      if(this.#npcHealingSource){const id=this.#npcHealingSource.actor.sourcePath
        if(scripts.transaction.candidate.off[id]||scripts.transaction.candidate.off[this.#npcHealingSource.actor.id])throw new Error('Saved standalone healer is Off')}
      if(this.#npcHealingQueue){
        if(!pendingReferences||!ownership.terrainFlags)throw new Error('Active healing restore requires the actual Reference and Ownership candidates')
        npcHealing=this.#prepareNpcHealingRestore(document.originalNpcHealing,registration,{allocations:pendingReferences.allocations,registry,
          resources,ownership:ownership.terrainFlags,scripts})
      }else npcHealing=this.#prepareNpcHealingRestore(document.originalNpcHealing,registration)
    }
    catch (error) { originalSchematics?.discard?.();expertiseEffects?.discard();writtenStarts?.discard();npcDestructionRestore?.discard();npcCorpseRestore?.discard();corpseRestore?.discard(); ammunition?.discard(); if(this.ammunition&&registration)this.ammunition.discardPreparingWorld(registration); npcHealing?.discard(); originalActorMetadata?.discard(); objectReferences?.discard(); sourceSpellRestore?.discard(); spellCasting?.discard?.(); spellRuns?.discard(); ownedSpellLights?.discard?.(); resources?.discard(); pendingReferenceLinks?.discard(); pendingReferences?.discard(); critterTerrain?.discard?.(); groundOrder?.discard(); conversations?.discard?.(); itemDecay?.discard?.(); sourceObjectLocks?.discard?.(); scripts?.transaction.rollback(); gold?.discard(); goldResources?.discard(); itemResources?.discard(); containerResources?.discard(); npcResources?.discard(); projectileResources?.discard();bloodResources?.discard(); calendar?.discard(); originalNpcAgenda?.discard(); this.releaseNpcAgendaRestore(); this.releaseNpcEquipmentRestore(); throw checkpointError('CHECKPOINT_INVALID', error) }
    return { ...(originalSchematics?{originalSchematics}:{}),...(expertiseEffects?{expertiseEffects}:{}),...(writtenStarts?{writtenStarts}:{}),...(nativePlacement?{nativePlacement}:{}),...(projectiles?{projectiles,projectileResources}:{}),...(blood?{blood,bloodResources}:{}),...(ammunition?{ammunition}:{}), ...(npcHealing?{npcHealing}:{}), ...(originalNpcAgenda?{originalNpcAgenda}:{}), ...(npcMotionPlacements.length?{npcMotionPlacements:Object.freeze(npcMotionPlacements)}:{}), ...(npcMotionPlacement ? {npcMotionPlacement} : {}), ...(originalActorMetadata ? {originalActorMetadata} : {}), objectReferences: objectReferences!, resources: resources!, sectors, social, ...(sourceSpellRestore ? {sourceSpellRestore} : {}), ...(itemDecay ? {itemDecay} : {}), ...(sourceObjectLocks ? {sourceObjectLocks} : {}), ...(townmaps ? {townmaps} : {}), critterTerrain: critterTerrain!, ...(sectorScripts ? { sectorScripts } : {}), ...(tileScripts ? { tileScripts } : {}), ...(groundOrder ? { groundOrder } : {}), ...(conversations ? { conversations } : {}), ...(campaign ? { campaign } : {}), ...(calendar ? { calendar } : {}), ...(registration ? { registration } : {}), ...(npcBirths ? { npcBirths, npcResources } : {}), ...(containerBirths ? { containerBirths, containerResources } : {}), ...(itemBirths ? { itemBirths, itemResources } : {}), map: candidateMap, worldAi: worldAi!, location: new Location(document.actor.location), doors: doors.candidate, ownership, ...(gold ? { gold } : {}), quests, progression, equipment: equipment!, combat: combat!, scripts: scripts! }
  }

  private prepareNativeCheckpointPlacement(map:AuthorityMap,playerPoint:Position,worldAi:PreparedWorldAiRestore,actor:AuthorityEntity,point:Position,sectors:AuthoritySectorPlacement):PreparedPartyPlacement {
    const rows:PartyPlacementRow[]=[{entity:this.player,destination:map,position:playerPoint}],entities=new Map([...this.world.entityManager.entities.values()].map(row=>[row.sourcePath,row]))
    for(const [mapId,prepared]of worldAi.byMap)for(const [id,location]of prepared.positions){const entity=entities.get(id),destination=this.maps.get(mapId);if(!entity||!destination||entity.base.type!=='Npc'||entity===actor)throw new Error('Native checkpoint AI placement ownership changed');rows.push({entity,destination,position:location})}
    if(entities.get(actor.sourcePath)!==actor||actor.map!==this.map)throw new Error('Native checkpoint lost its actual Source actor')
    rows.push({entity:actor,destination:map,position:point,sourceOffset:[0,0]})
    return preparePartyPlacement(rows,'validated-overlap',sectors,'restore')
  }

  private validateAiPlacements(map: AuthorityMap, ai: AiRestoreMetadata, scripts: PreparedAuthorityRestore,
    combat: ReturnType<AuthorityCombat['prepareRestore']>, doors: Map<string, boolean>, playerMap: AuthorityMap, playerPoint: Position,
    candidateNpcs: ReadonlyMap<string, Position>, candidateMaps: ReadonlyMap<string, AuthorityMap | null>,
    candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities, generatedOff: Readonly<Record<string, boolean>> = {}) {
    const candidateOff = { ...scripts.transaction.candidate.off, ...generatedOff }
    const [x, y] = playerPoint
    // Validate all NPC placements and reservations against the restored world,
    // including the restored player, rather than against their current poses.
    const occupied = new Set<string>()
    for (const [id, point] of ai.positions) {
      const disabled = (candidateOff[id] ?? [...candidateRegistry.values()].find(entity => entity.sourcePath === id)!.base.flags.has('Off')) ||
        combat.lifeById[id] === 'dead'
      if ((!disabled && this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, id, combat.lifeById, map, candidateMaps, candidateRegistry)) ||
        (!disabled && (map === playerMap && point[0] === x && point[1] === y))) throw checkpointError('CHECKPOINT_INVALID')
      if (!disabled) occupied.add(point.join(','))
    }
    const reserved = new Set<string>()
    for (const point of ai.reservations) {
      if (reserved.has(point.join(',')) || occupied.has(point.join(',')) || (map === playerMap && point[0] === x && point[1] === y) ||
        this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, undefined, combat.lifeById, map, candidateMaps, candidateRegistry)) throw checkpointError('CHECKPOINT_INVALID')
      reserved.add(point.join(','))
    }
    for (const segment of ai.segments) {
      if (segment.from[0] === segment.to[0] || segment.from[1] === segment.to[1]) continue
      const corners: Position[] = [[segment.from[0], segment.to[1]], [segment.to[0], segment.from[1]]]
      for (const point of corners) {
        if (reserved.has(point.join(',')) || (map === playerMap && point[0] === x && point[1] === y) ||
          this.checkpointLocationBlocked(point[0], point[1], doors, candidateOff, candidateNpcs, undefined, combat.lifeById, map, candidateMaps, candidateRegistry)) throw checkpointError('CHECKPOINT_INVALID')
      }
    }
    for (const pending of ai.pendingDoors) {
      const actor = [...candidateRegistry.values()].find(entity => entity.sourcePath === pending.actorId)
      const origin = ai.positions.get(pending.actorId), door = this.doors.states.get(pending.id)
      const disabled = actor && (candidateOff[pending.actorId] ?? actor.base.flags.has('Off'))
      if (!actor || (candidateMaps.get(pending.actorId) ?? actor.map) !== map || !origin || disabled || !door || !doors.has(pending.id) ||
        door.entity.base.location.x !== pending.location[0] || door.entity.base.location.y !== pending.location[1] ||
        Math.abs(origin[0] - pending.location[0]) + Math.abs(origin[1] - pending.location[1]) !== 1 ||
        !this.aiDoorServices.get(map.id!)!.canRestorePending(actor, pending, candidateMaps.get(pending.actorId) ?? actor.map)) throw checkpointError('CHECKPOINT_INVALID')
    }
    for (const segment of ai.segments) if (combat.lifeById[segment.id] !== undefined && combat.lifeById[segment.id] !== 'conscious') throw checkpointError('CHECKPOINT_INVALID')
  }

  checkpointLocationBlocked(x: number, y: number, candidateDoors: Map<string, boolean>, candidateOff: Readonly<Record<string, boolean>>, candidateNpcs: ReadonlyMap<string, Position> = new Map(), exceptId?: string,
    candidateLife: Readonly<Record<string, string>> = {}, geometry: AuthorityMap = this.map, candidateMaps: ReadonlyMap<string, AuthorityMap | null> = new Map(), candidateRegistry: ReadonlyMap<string, AuthorityEntity> = this.map.entityManager.entities,
    candidateObjects?: Readonly<{poses: ReadonlyMap<AuthorityEntity, AuthoritySpatialPose>; flags: ReadonlyMap<AuthorityEntity, AuthorityEntity['base']['flags']>;nativeActor?:AuthorityEntity;nativePlayer?:AuthorityEntity}>) {
    // Authenticate this Server before any optional candidate supplier access.
    const native=this.#nativeCombatRuntime,nativeActor=candidateObjects?.nativeActor,nativePlayer=candidateObjects?.nativePlayer
    if(nativePlayer){
      if(!native||nativePlayer!==this.player||native.world!==this.sourceSpellWorld||nativePlayer.map!==geometry||this.options.pcMotion?.profile!=='selected-source-pc16086-private-walk-v1')
        throw new Error('Native PC checkpoint occupancy requires its actual Source player and World')
      const owners=readAuthorityOriginalSourcePcPlanningOwners(native.world,nativePlayer)
      if(owners.map!==geometry||owners.player!==nativePlayer||owners.manager!==this.world.entityManager||npcPlanningDeref.call(owners.server)!==this)
        throw new Error('Native PC checkpoint occupancy lost its defining physical owners')
    }
    if(nativeActor&&(this.#nativeCombatRuntime?.actor!==nativeActor||nativeActor.sourcePath!==exceptId||nativeActor.map!==geometry||
      candidateNpcs.get(exceptId!)?.[0]!==x||candidateNpcs.get(exceptId!)?.[1]!==y))throw new Error('Native checkpoint occupancy requires the actual saved Source mover')
    const tile = geometry.getTile(x, y)
    // Native61 can be interrupted between the two LOCATION normalizations
    // of a diagonal step. Its actual42B090 cleanup centers that intermediate
    // LOCATION, even on a SEC-masked cell. Restoring that saved Native pose
    // does not start a new walk. Preserve loaded-tile and bulk occupancy checks;
    // ordinary PC/AI checkpoints still require their walkable terrain policy.
    if (!tile?.type || !nativePlayer&&tile.blocked) return true
    // Inspect the candidate without editing live collision state or moving the
    // player temporarily. The current player occupancy is replaced on load.
    for (const entity of candidateRegistry.values()) {
      const pose = candidateObjects?.poses.get(entity), flags = candidateObjects?.flags.get(entity) ?? entity.base.flags,
        candidatePosition = candidateNpcs.get(entity.sourcePath) ?? pose?.location ?? [entity.base.location.x, entity.base.location.y]
      if (entity === this.player || entity.sourcePath === exceptId || (candidateMaps.has(entity.sourcePath) ? candidateMaps.get(entity.sourcePath) : pose?.map ?? entity.map) !== geometry || !entity.base ||
          candidatePosition[0] !== x || candidatePosition[1] !== y ||
          !['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type) ||
          (flags.has('Inventory') || (this.#checkpointNpcLifetimeFlags?.get(entity) ?? flags.has('Destroyed'))) || (candidateOff[entity.sourcePath] ?? flags.has('Off')) ||
          (candidateLife[entity.sourcePath] ?? entity.combatLife) === 'dead') continue
      // Native43FE00 stores Wall/Portal boundaries on cell edges for both
      // Source mover types. A restored LOCATION does not cross those edges,
      // even when a Door was jammed/closed after the player reached its cell.
      // Only the NPC440700 profile bypasses Critters (flags OR5). Keep PC
      // Critter/bulk occupancy and ordinary grid restoration strict.
      if(nativeActor&&['Wall','Portal','Pc','Npc'].includes(entity.base.type)||nativePlayer&&['Wall','Portal'].includes(entity.base.type))continue
      const door = this.doors.states.get(entity.sourcePath)
      if (entity.base.type === 'Portal' && door?.artSupported && candidateDoors.has(door.id)) {
        if (candidateDoors.get(door.id)) continue
        return true
      }
      if (!flags.has('NoBlock')) return true
    }
    return false
  }

  private releaseNpcEquipmentRestore():void {
    const token=this.#npcEquipmentRestoreToken;this.#npcEquipmentRestoreToken=null;this.#npcEquipmentRestoreSnapshot=undefined;this.#npcEquipmentRestoreTransaction=null;this.#npcEquipmentRestoreMovement=null
    if(token&&this.#npcEquipment)releaseAuthorityOriginalNpcEquipmentOwnershipRestore(this.#npcEquipment,token)
  }
  private releaseNpcAgendaRestore():void {
    const token=this.#npcAgendaRestoreToken
    if(token&&this.#npcAgenda)releaseAuthorityOriginalNpcAgendaRestore(this.#npcAgenda,token)
    this.#npcAgendaRestoreToken=null;this.#npcAgendaRestoreSnapshot=undefined;this.#npcAgendaRestoreClock=null;this.#npcAgendaRestoreTransaction=null
  }
  applyCheckpoint(candidate: CheckpointCandidate) {try{return this.applyWorldCheckpoint(candidate)}finally{this.releaseNpcAgendaRestore();this.releaseNpcEquipmentRestore()}}

  private applyWorldCheckpoint(candidate: CheckpointCandidate) {
    this.assertHealthyWorld()
    let placement: Transaction, activation: Transaction, doors: Transaction
    let sectors: ReturnType<AuthoritySectorPlacement['prepare']>
    let groundApplied = false
    let referencesStarted = false,healingStarted=false,ammunitionApplied=false,projectileMetadataStarted=false,projectilePhysicalStarted=false,bloodMetadataStarted=false,bloodPhysicalStarted=false
    try {
      candidate.originalSchematics?.preflightApply?.();candidate.expertiseEffects?.preflightApply();candidate.writtenStarts?.preflightApply();candidate.objectReferences.preflightApply()
      candidate.nativePlacement?.preflightApply();candidate.projectiles?.metadata.preflightApply?.();candidate.projectiles?.physical.preflightApply?.();candidate.blood?.metadata.preflightApply?.();candidate.blood?.physical.preflightApply?.()
      candidate.npcHealing?.preflightApply()
      candidate.itemDecay?.preflightApply?.(); candidate.sourceObjectLocks?.preflightApply?.()
      candidate.originalActorMetadata?.preflightApply()
      candidate.critterTerrain.preflightApply?.()
      candidate.groundOrder?.preflight(false)
      const rows: PartyPlacementRow[] = [{ entity: this.player, destination: candidate.map, position: [candidate.location.x, candidate.location.y] }]
      const entities = new Map([...this.map.entityManager.entities.values()].map(entity => [entity.sourcePath, entity]))
      for (const [mapId, prepared] of candidate.worldAi.byMap) for (const [id, point] of prepared.positions) {
        const entity = entities.get(id), map = this.maps.get(mapId)
        if (!entity || !map || entity.base.type !== 'Npc') throw new Error('Checkpoint NPC placement identity changed')
        rows.push({ entity, destination: map, position: [...point] })
      }
      if (candidate.npcMotionPlacement) {
        const row = candidate.npcMotionPlacement
        if (row.actor !== this.npcMotionActor || row.actor.map !== this.map || entities.get(NPC_MOTION_SOURCE) !== row.actor || row.map !== candidate.map ||
            rows.some(other => other.entity === row.actor)) throw new Error('Checkpoint selected NPC placement identity changed')
        rows.push({entity: row.actor, destination: row.map, position: [...row.location], sourceOffset: [0, 0]})
      }
      for(const row of candidate.npcMotionPlacements??[]){const actual=this.#npcMovementRuntime.find(owner=>owner.actor===row.actor)
        if(!actual||row.actor.map!==this.map||entities.get(row.actor.sourcePath)!==row.actor||row.map!==candidate.map||rows.some(other=>other.entity===row.actor))throw new Error('Checkpoint declared NPC placement identity changed')
        // Private native offset belongs only to Motion/Light; raw Base.offset
        // remains centered, exactly as for the singular native Source profile.
        rows.push({entity:row.actor,destination:row.map,position:[...row.location],sourceOffset:[0,0]})
      }
      // PC and NPC restoration must share sector-map candidates. Independently
      // prepared clones can otherwise overwrite another actor's membership.
      placement = candidate.nativePlacement??preparePartyPlacement(rows, 'validated-overlap', candidate.sectors, 'restore')
      activation = this.travel && !this.options.pcMotion ? this.prepareActivation(candidate.map) : prepareOwnWrites([
        [this, 'scriptEpoch', this.scriptEpoch + 1], ...this.#npcHealingEpochWrites(this.mapEpoch,this.scriptEpoch+1), [this, 'scriptSequence', 0], [this, 'scriptEffects', []], [this, 'movement', null], [this,'sourcePcMoveCommand',null],
      ])
      const writes: OwnWrite[] = []
      for (const [id, open] of candidate.doors) {
        const state = this.doors.states.get(id)!
        writes.push([state, 'open', open]); if (state.artSupported) writes.push([state.entity, 'portalOpen', open])
      }
      doors = prepareOwnWrites(writes)
      sectors = candidate.sectors.prepare()
      candidate.resources.preflightApply();candidate.originalNpcAgenda?.preflightApply();candidate.ammunition?.preflight?.(false)
    } catch (error) { candidate.originalSchematics?.discard?.();candidate.expertiseEffects?.discard();candidate.writtenStarts?.discard();candidate.ammunition?.discard(); if(this.ammunition&&candidate.registration)this.ammunition.discardPreparingWorld(candidate.registration); candidate.npcHealing?.discard(); candidate.originalActorMetadata?.discard(); candidate.objectReferences.discard(); candidate.sourceSpellRestore?.discard(); candidate.resources.discard(); candidate.critterTerrain.discard?.(); candidate.groundOrder?.discard(); candidate.conversations?.discard?.(); candidate.itemDecay?.discard?.(); candidate.sourceObjectLocks?.discard?.(); candidate.scripts.transaction.rollback(); candidate.gold?.discard(); candidate.itemResources?.discard(); candidate.containerResources?.discard(); candidate.npcResources?.discard(); candidate.projectileResources?.discard();candidate.bloodResources?.discard(); candidate.calendar?.discard(); candidate.originalNpcAgenda?.discard(); throw checkpointError('CHECKPOINT_INVALID', error) }
    try {
      placement.apply(); activation.apply(); (candidate.registration ?? candidate.gold?.registration)?.apply(); candidate.ownership.apply(); sectors.apply(); candidate.npcBirths?.apply(); candidate.containerBirths?.metadata.apply(); candidate.itemBirths?.metadata.apply(); candidate.gold?.currency.apply(); if(candidate.ammunition){candidate.ammunition.apply();ammunitionApplied=true}
      if(candidate.projectiles){projectileMetadataStarted=true;candidate.projectiles.metadata.apply()}
      if(candidate.blood){bloodMetadataStarted=true;candidate.blood.metadata.apply()}
      if (candidate.groundOrder) { candidate.groundOrder.apply(); groundApplied = true }; doors.apply(); candidate.quests.apply()
      candidate.progression.apply(); candidate.campaign?.apply(); candidate.resources.apply(); candidate.combat.apply(); candidate.equipment.apply()
      for (const participant of candidate.social) participant.apply()
      candidate.worldAi.apply()
      candidate.critterTerrain.apply()
      // Terrain authenticates the construction/ownership flag baseline first.
      // Native body fields follow it and rewind before terrain's own guard.
      if(candidate.projectiles){projectilePhysicalStarted=true;candidate.projectiles.physical.apply()}
      if(candidate.blood){bloodPhysicalStarted=true;candidate.blood.physical.apply()}
      candidate.townmaps?.apply()
      candidate.calendar?.apply()
      candidate.itemDecay?.apply(); candidate.sourceObjectLocks?.apply()
      candidate.originalSchematics?.apply();candidate.expertiseEffects?.apply();candidate.writtenStarts?.apply();candidate.originalActorMetadata?.apply()
      candidate.tileScripts?.apply()
      candidate.sectorScripts?.apply()
      this.scripts.restore(candidate.scripts)
      candidate.originalNpcAgenda?.apply()
      candidate.conversations?.apply()
      referencesStarted = true; candidate.objectReferences.apply(); if(this.ammunition){activateAuthorityAmmoReferences(this.ammunition);this.ammunition.validateCurrent()}
      // Full Source/Reference closes are valid again only after real Script
      // and derived Reference activation. Never enter H during the mixed world.
      if(candidate.npcHealing){healingStarted=true;candidate.npcHealing.apply()}
      sectors.preflight(true)
      candidate.npcBirths?.assertApplied()
      this.containerBirths?.validateCurrent()
      this.itemBirths?.validateCurrent()
      this.gold?.validateCurrent()
      this.groundOrder?.validateCurrent()
      candidate.campaign?.preflightRollback?.()
      candidate.originalSchematics?.preflightRollback?.();candidate.expertiseEffects?.preflightRollback();candidate.writtenStarts?.preflightRollback();candidate.originalActorMetadata?.preflightRollback()
      this.scriptTickAt = performance.now()
    } catch (error) {
      try {
      // A blocked resource undo must halt the entire rewind before any other
      // domain is restored. In particular, do not rewind scripts or placement
      // around a canonical life projection which can no longer be undone.
      candidate.resources.preflightRollback(); candidate.combat.preflightRollback()
      candidate.originalSchematics?.preflightRollback?.();candidate.expertiseEffects?.preflightRollback();candidate.writtenStarts?.preflightRollback();candidate.originalActorMetadata?.preflightRollback();candidate.ammunition?.preflight?.(ammunitionApplied)
      if(healingStarted){candidate.npcHealing!.preflightRollback();candidate.npcHealing!.rollback()}
      else candidate.npcHealing?.discard()
      if (referencesStarted) {candidate.objectReferences.preflightRollback(); candidate.objectReferences.rollback()}
      // An unstarted derived restore still owns the Source proof needed by
      // Social/Ownership undo. Retain it until their physical rewind finishes.
      if (referencesStarted) candidate.objectReferences.discard()
      if (groundApplied) candidate.groundOrder!.preflight(true)
      // Target rollback validates the restored live attachment binding. It
      // must preflight and restore its prior target before scripts rewind.
      candidate.conversations?.preflightRollback?.()
      candidate.conversations?.rollback()
      candidate.conversations?.discard?.()
      candidate.itemDecay?.preflightRollback?.()
      candidate.itemDecay?.rollback(); candidate.sourceObjectLocks?.preflightRollback?.(); candidate.sourceObjectLocks?.rollback()
      candidate.originalSchematics?.preflightRollback?.();candidate.expertiseEffects?.preflightRollback();candidate.writtenStarts?.preflightRollback();candidate.originalSchematics?.rollback();candidate.expertiseEffects?.rollback();candidate.writtenStarts?.rollback();candidate.originalSchematics?.discard?.();candidate.expertiseEffects?.discard();candidate.writtenStarts?.discard();candidate.originalActorMetadata?.rollback()
      candidate.originalActorMetadata?.discard()
      candidate.originalNpcAgenda?.preflightRollback();candidate.originalNpcAgenda?.rollback()
      this.scripts.rollbackRestore(candidate.scripts)
      candidate.sectorScripts?.rollback()
      candidate.tileScripts?.rollback()
      candidate.calendar?.rollback()
      candidate.townmaps?.preflightRollback?.()
      candidate.townmaps?.rollback()
      if(bloodPhysicalStarted){candidate.blood!.physical.rollback();bloodPhysicalStarted=false}
      if(projectilePhysicalStarted){candidate.projectiles!.physical.rollback();projectilePhysicalStarted=false}
      candidate.critterTerrain.preflightRollback?.()
      candidate.critterTerrain.rollback()
      candidate.worldAi.rollback()
      for (const participant of [...candidate.social].reverse()) participant.rollback()
      candidate.equipment.rollback(); candidate.combat.rollback(); candidate.resources.rollback(); candidate.resources.discard(); candidate.campaign?.rollback(); candidate.progression.rollback()
      if(bloodMetadataStarted)candidate.blood!.metadata.rollback()
      if(projectileMetadataStarted)candidate.projectiles!.metadata.rollback()
      candidate.quests.rollback(); doors.rollback(); if (groundApplied) { candidate.groundOrder!.rollback(); groundApplied = false }; candidate.groundOrder?.discard(); candidate.ammunition?.rollback(); ammunitionApplied=false; candidate.gold?.currency.rollback(); candidate.itemBirths?.metadata.rollback(); candidate.containerBirths?.metadata.rollback(); candidate.npcBirths?.rollback(); sectors.rollback(); candidate.ownership.rollback(); (candidate.registration ?? candidate.gold?.registration)?.rollback(); candidate.ammunition?.discard(); if(this.ammunition&&candidate.registration)this.ammunition.discardPreparingWorld(candidate.registration); candidate.gold?.discard(); candidate.itemResources?.discard(); candidate.containerResources?.discard(); candidate.npcResources?.discard(); activation.rollback(); placement.rollback()
      candidate.npcHealing?.discard()
      candidate.sourceSpellRestore?.rollbackComplete()
      if (!referencesStarted) candidate.objectReferences.discard()
      candidate.sourceSpellRestore?.discard();candidate.originalNpcAgenda?.discard();candidate.projectileResources?.discard();candidate.bloodResources?.discard()
      } catch (failure) {
        this.worldFault = new AggregateError([error, failure], 'World checkpoint restore rollback failed', {cause: error})
        throw checkpointError('CHECKPOINT_INVALID', this.worldFault)
      }
      throw checkpointError('CHECKPOINT_INVALID', error)
    }
    // Notifications follow the complete world commit. Delivery cannot turn a
    // successful checkpoint into a replayable partial restore.
    // Metadata publication releases its private reservation. It must run even
    // when another domain's observer throws. A failed source guard after commit
    // faults the world; an applied receipt cannot be discarded as unused.
    let ammunitionPublicationFailure:Error|undefined,nativePublicationFailure:Error|undefined
    let healingPublished=!candidate.npcHealing,healingPublicationFailed=false,healingPublicationFailure:unknown
    try{candidate.npcHealing?.publish();healingPublished=true}
    catch(error){healingPublicationFailed=true;healingPublicationFailure=error;this.worldFault=error instanceof Error?error:new Error(String(error))}
    let actorMetadataPublished = !candidate.originalActorMetadata
    let actorMetadataPublicationFailure: Error | undefined
    try { candidate.originalActorMetadata?.publish(); actorMetadataPublished = true }
    catch (error) { actorMetadataPublicationFailure = error instanceof Error ? error : new Error(String(error)); this.worldFault = actorMetadataPublicationFailure }
    const notify = (publish: () => void) => {
      try {publish()} catch (error) {console.error('World restore publication failed:', errorMessage(error))}
    }
    try {
      // Each domain must release its committed receipt even if an earlier
      // observer throws. Skipping the calendar, for example, would leave an
      // applied reservation which cannot be discarded as unused below.
      notify(() => candidate.resources.publish())
      notify(() => candidate.combat.publish?.())
      notify(() => candidate.originalSchematics?.publish?.());notify(() => candidate.expertiseEffects?.publish());notify(() => candidate.writtenStarts?.publish());notify(() => candidate.calendar?.publish())
      notify(() => candidate.itemDecay?.publish?.()); notify(() => candidate.sourceObjectLocks?.publish?.())
      notify(() => candidate.originalNpcAgenda?.publish())
      for (const participant of candidate.social) notify(() => participant.publish?.())
      notify(() => candidate.conversations?.publish?.())
      notify(() => candidate.npcBirths?.publish?.())
    }
    finally {
      try {candidate.objectReferences.publish()} catch (error) {if(candidate.projectiles||candidate.blood){nativePublicationFailure=error instanceof Error?error:new Error(String(error));this.worldFault=nativePublicationFailure}console.error('Object reference publication failed:', errorMessage(error))}
      finally {
        // Downstream light/reference publication still reviews this genuine
        // applied registration. Publish it only after those consumers release.
        try {
          const failures:unknown[]=[]
          try {(candidate.registration ?? candidate.gold?.registration)?.publish()}catch(error){failures.push(error)}
          if(candidate.ammunition){
            // The Source conversion consumes the actual published registration.
            // Its finally cleanup must still run if that publication refused.
            try {candidate.ammunition.publish()}catch(error){failures.push(error)}
            if(failures.length){ammunitionPublicationFailure=new AggregateError(failures,'World restore registration/Ammo publication failed');this.worldFault=ammunitionPublicationFailure}
          }else if(failures.length)console.error('World restore registration publication failed:',errorMessage(failures[0]))
        }
        finally {if(healingPublished)candidate.npcHealing?.discard();if (actorMetadataPublished) candidate.originalActorMetadata?.discard(); candidate.sourceSpellRestore?.discard(); candidate.resources.discard(); candidate.combat.discard?.(); candidate.objectReferences.discard(); candidate.groundOrder?.discard(); candidate.calendar?.discard(); candidate.gold?.discard();candidate.projectileResources?.discard();candidate.bloodResources?.discard()}
      }
    }
    if(ammunitionPublicationFailure)throw checkpointError('CHECKPOINT_INVALID',ammunitionPublicationFailure)
    if(nativePublicationFailure)throw checkpointError('CHECKPOINT_INVALID',nativePublicationFailure)
    if(healingPublicationFailed)throw checkpointError('CHECKPOINT_INVALID',healingPublicationFailure)
    if (actorMetadataPublicationFailure) throw checkpointError('CHECKPOINT_INVALID', actorMetadataPublicationFailure)
    // A failed restore never reaches this point. Old-epoch lines and speaker
    // bindings are retired only after the complete successful world restore.
    if(this.#floatingSpeechConfig)try{this.resetOriginalFloatingSpeech()}catch(error){
      this.worldFault=error instanceof Error?error:new Error(String(error))
      throw checkpointError('CHECKPOINT_INVALID',this.worldFault)
    }
  }

  async checkpoint(command: PlainCommand) {
    while(this.#cooperativeFrame.busy)await this.#cooperativeFrame.whenIdle()
    if(this.stopped)return this.reject(command.id,'SERVER_STOPPED','The local server has stopped')
    if (this.options.pcMotion || this.options.npcMotion || this.#npcHealingQueue) {
      try { if(this.#nativeCombatRuntime)this.#nativeCombatCheckpoint();else this.pcCheckpointImage(); this.npcCheckpointImage();this.npcMovementCheckpointImage();this.#npcHealingCheckpointImage() }
      catch { return this.reject(command.id, 'BUSY', 'Pause with the player standing still before saving or loading; pending game operations must finish first') }
    }
    this.assertHealthyWorld()
    const kind = command.type
    this.invalidateConversations()
    this.checkpointBusy = true
    this.checkpointState = { supported: true, busy: true, lastAction: kind,
      ...(this.checkpointState.savedAt ? { savedAt: this.checkpointState.savedAt } : {}) }
    this.publish()
    try {
      let document
      if (kind === 'save') {
        // Capture once before awaiting disk IO; mutation commands are blocked
        // until the operation completes, independent of client connectivity.
        document = this.createCheckpoint()
        await this.checkpointStore.write(document)
      } else {
        document = await this.checkpointStore.read()
        if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
        const candidate = this.validateCheckpoint(document)
        // Validation above has no side effects. Applying the validated state is
        // synchronous, so no tick/socket can observe a partially restored world.
        this.applyCheckpoint(candidate)
      }
      if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const savedAt = (document as { savedAt: string }).savedAt
      const result = { kind, savedAt }
      this.lastCommand = { id: command.id, type: kind, status: 'completed', result }
      this.checkpointBusy = false
      this.checkpointState = { supported: true, busy: false, lastAction: kind, savedAt }
      this.checkpointFailure = []
      this.publish()
      return { ok: true, version: PROTOCOL_VERSION, id: command.id, actorId: ACTOR_ID,
        status: 'completed', result, revision: this.revision }
    } catch (failure) {
      if (this.stopped) return this.reject(command.id, 'SERVER_STOPPED', 'The local server has stopped')
      const details: string[] = []
      let cause: unknown = failure
      for (let depth = 0; depth < 4 && cause instanceof Error; depth++) {
        details.push(cause.message.slice(0, 1024))
        cause = Object.getOwnPropertyDescriptor(cause, 'cause')?.value
      }
      this.checkpointFailure = Object.freeze(details)
      const failureCode = errorCode(failure)
      const code: CheckpointErrorCode = typeof failureCode === 'string' && Object.hasOwn(CHECKPOINT_ERRORS, failureCode) ? failureCode as CheckpointErrorCode : 'CHECKPOINT_IO_ERROR'
      const message = CHECKPOINT_ERRORS[code]
      this.checkpointBusy = false
      this.checkpointState = { ...this.checkpointState, busy: false, error: { code, message } }
      this.publish()
      return this.reject(command.id, code, message)
    }
  }

  stageNpcEquipment(actorId:string,draft:ScriptTransactionDraft):boolean {
    if(!this.#npcEquipment)throw new Error('Ordinary Source equipment owner is unavailable')
    return stageDirtyAuthorityOriginalNpcEquipment(this.#npcEquipment,actorId,draft)
  }
  private advanceNpcAgenda():boolean {return this.#npcAgenda?advanceAuthorityOriginalNpcAgenda(this.#npcAgenda):false}
  /** Modern dirty-equipment tick. This uses the existing Heartbeat permission
   * and private dialogue state; it is not native event10 timer/campaign AI. */
  private advanceNpcEquipment():boolean {
    if(!this.#npcEquipment)return false
    // The retained Source input cohort requires live actors. Do not enter its
    // equipment reader while any member is Off or destroyed. This gate does
    // not add Off-state support to the separate native movement adapter.
    if([this.player,...this.#npcMovementRuntime.map(row=>row.actor)].some(actor=>actor.scriptOff===true||actor.base.flags.hasAny(['Off','Destroyed'])))return false
    const ready=this.#npcMovementRuntime.filter(row=>{
      if(!this.scripts.canRunAi(row.actor.sourcePath)||this.originalConversations?.active?.targetId===row.actor.sourcePath||this.conversations.active?.targetId===row.actor.sourcePath||row.actor.map!==this.map)return false
      const flags=this.originalSocial!.readFlags(row.actor.sourcePath).npcFlags
      if((flags&0xc0)===0)return false
      if(Math.max(Math.abs(row.actor.base.location.x-this.player.base.location.x),Math.abs(row.actor.base.location.y-this.player.base.location.y))>30)return false
      return readAuthorityOriginalNpcMotionInputs(row.inputs,row.actor).life==='conscious'
    })
    if(!ready.length)return false
    let changed=false
    const transaction=this.scripts.engine.prepareDraft(draft=>{for(const row of ready)changed=stageDirtyAuthorityOriginalNpcEquipment(this.#npcEquipment!,row.actor.sourcePath,draft)||changed},{scriptId:'engine:npc-equipment',line:0})
    transaction.commit();transaction.flushEffects()
    if(transaction.publicationErrors.length)throw new Error('Source equipment publication failed')
    return changed
  }
  advanceSimulation(now: number) {
    if(this.#cooperativeFrame.busy)return
    return runSynchronousFrame(this.#advanceSimulationSteps(now))
  }
  async advanceSimulationAsync(now: number):Promise<void> {
    // Coalesce timer ticks while a frame is draining. A later tick accepts
    // elapsed wall time once; never queue stale clocks behind an active pump.
    if(this.stopped)return
    if(this.#cooperativeFrame.busy)return this.#cooperativeFrame.whenIdle()
    await this.#cooperativeFrame.run(this.#advanceSimulationSteps(now,true))
  }
  /** Host-only discontinuous world/calendar passage, independent of real
   * animation time. Due callbacks retain queue order and re-enqueue relative
   * to the new actual game clock, as with an ordinary accepted clock tick.
   * This primitive grants no player Rest permission or combat regeneration. */
  async passGameTimeAsync(gameMilliseconds:number):Promise<Readonly<{advancedGameMs:number}>> {
    if(!Number.isSafeInteger(gameMilliseconds)||gameMilliseconds<=0||gameMilliseconds>86400000)throw Error('World time passage requires1..86400000 integer game milliseconds')
    while(this.#cooperativeFrame.busy)await this.#cooperativeFrame.whenIdle()
    this.assertHealthyWorld()
    if(this.stopped||this.paused||this.checkpointBusy||this.progression?.creationRequired||this.movement||!this.sourceSpellWorld||!this.originalSpellCasting||this.#gameTimePassage!==null)throw Error('World time passage requires the resumed stationary Source server')
    const start=this.scripts.clockMs,target=start+gameMilliseconds
    if(!Number.isSafeInteger(target))throw Error('World game clock exhausted')
    const server=this
    function* steps():Generator<void,void,void> {
      server.#gameTimePassage=gameMilliseconds
      try{yield* server.#advanceSimulationSteps(server.scriptTickAt,true)}finally{server.#gameTimePassage=null}
    }
    await this.#cooperativeFrame.run(steps())
    if(this.stopped||this.worldFault||this.scripts.fault)throw this.worldFault??this.scripts.engine.failure??Error('World time passage stopped')
    if(this.scripts.clockMs!==target)throw Error('World time passage changed its requested clock boundary')
    return Object.freeze({advancedGameMs:this.scripts.clockMs-start})
  }
  *#advanceSimulationSteps(now: number,cooperative=false):Generator<void,void,void> {
    // Preserve one monotonic accepted timestamp for elapsed and absolute clocks.
    // In particular, a stale live timer cannot rewind explicit paused frames.
    now = Math.max(now, this.scriptTickAt)
    const elapsed = Math.max(0, now - this.scriptTickAt)
    this.scriptTickAt = now
    if (this.stopped) return
    try {this.assertHealthyWorld()} catch (error) {console.error('Authoritative world halted:', errorMessage(error)); void this.stop(); return}
    let lightsChanged = false
    let eyeCandyChanged = false
    try {
      const paused = this.paused || this.checkpointBusy || this.progression?.creationRequired === true
      // Source words and their light/render invalidations join the genuine
      // script clock draft below. The ordinary presentation owner has no
      // canonical word participant and retains its existing clock path.
      if (!this.eyeCandyPool?.usesOriginalOverlayWords) eyeCandyChanged = this.eyeCandyPool?.advance(elapsed, paused) ?? false
    }
    catch (error) {console.error('Authoritative script EyeCandy halted:', errorMessage(error)); void this.stop(); return}
    try {
      const options = {paused: this.paused || this.checkpointBusy || this.progression?.creationRequired === true}
      const sourceChanged = !this.eyeCandyPool?.usesOriginalOverlayWords || options.paused
        ? this.objectLights?.advance(now,options) ?? false : false
      const ownedChanged = this.ownedSpellLights?.advance(now,options) ?? false
      lightsChanged = sourceChanged || ownedChanged
    }
    catch (error) {console.error('Authoritative original object lighting halted:', errorMessage(error)); void this.stop(); return}
    if (this.paused || this.checkpointBusy || this.progression?.creationRequired) {if (lightsChanged || eyeCandyChanged) this.publish(false); return}
    const wasMoving = !!this.movement,scriptClockBefore=this.scripts.clockMs
    const priorItemLifecycle = this.ownership.lifecycleRevision
    let moved: boolean, changed: boolean, calendarAdvanced=false
    try {
      if (this.options.pcMotion) {
        const result = cooperative?yield* this.#nativeMovementSteps(elapsed):this.advanceNativeMovement(elapsed)
        moved = result.moved; changed = result.changed; eyeCandyChanged = result.eyeCandyChanged || eyeCandyChanged; calendarAdvanced=result.calendarAdvanced===true
      } else {
        moved = this.advanceMovement(now, false)
        this.assertHealthyWorld()
        if(this.#npcHealingQueue){
          const queue=this.#npcHealingQueue,clockElapsed=Math.min(250,Math.max(0,Math.round(elapsed)))
          // A restored committed pump owns its already accepted clock. Finish
          // that continuation before accepting another Script/Calendar clock.
          const resumed=queue.drain()
          changed=this.scripts.tick(clockElapsed,this.player,draft=>{draft.enlist(this.calendar!.prepareAdvance(draft.gameClockMs()))},draft=>{queue.stageClock(clockElapsed,false,draft)})
          if(this.scripts.fault)throw new Error('Standalone healing clock stopped: '+this.scripts.fault.message)
          const dispatched=queue.drain();changed=resumed.operations>0||dispatched.operations>0||changed;calendarAdvanced=true
        }else if (this.sourceSpellWorld && this.originalSpellCasting) {
          const result = cooperative?yield* this.#sourceAnimationSteps(elapsed):this.advanceSourceAnimation(elapsed)
          changed = result.changed; eyeCandyChanged = result.eyeCandyChanged || eyeCandyChanged; calendarAdvanced = true
        } else {
          let castingChanged = false
          changed = this.scripts.tick(elapsed, this.player, this.originalSpellCasting || this.eyeCandyPool?.usesOriginalOverlayWords ? draft => {
            if (this.eyeCandyPool?.usesOriginalOverlayWords) eyeCandyChanged = this.eyeCandyPool.stageAdvance(elapsed,false,draft)
            // The native animation pump consumes integer milliseconds. The
            // renderer/server performance clock is fractional; quantize once here.
            if (this.originalSpellCasting) {
              const result = this.originalSpellCasting.advance(Math.min(250,Math.round(elapsed)),false,draft)
              castingChanged = result.trace.length > 0 || result.completed.length > 0
            }
          } : undefined)
          if (this.eyeCandyPool?.usesOriginalOverlayWords && this.scripts.fault) {
            throw new Error(`Original overlay clock stopped: ${this.scripts.fault.message}`)
          }
          changed ||= castingChanged
        }
      }
      this.assertHealthyWorld()
    } catch (error) {this.worldFault??=error instanceof Error?error:new Error(String(error));console.error('Authoritative movement/scripts halted:', authorityFaultReasons(error)); void this.stop(); return}
    try{changed=(this.#npcAgenda?this.advanceNpcAgenda():this.advanceNpcEquipment())||changed}
    catch(error){console.error('Authoritative Source NPC equipment halted:',errorMessage(error));void this.stop();return}
    // A source overlay continuation can retire its light. Advance remaining
    // source-light timers only after that common word/light transaction, while
    // preserving the ordinary profile's pre-movement light clock above.
    if (this.eyeCandyPool?.usesOriginalOverlayWords) try {
      lightsChanged = (this.objectLights?.advance(now,{paused:false}) ?? false) || lightsChanged
    } catch (error) {console.error('Authoritative original object lighting halted:', errorMessage(error)); void this.stop(); return}
    const movementFinished = wasMoving && !this.movement
    try {
      if (this.calendar&&!calendarAdvanced) { const advance = this.calendar.prepareAdvance(this.scripts.clockMs); advance.apply(); advance.publish(); advance.discard() }
    } catch (error) { console.error('Authoritative original calendar halted:', errorMessage(error)); void this.stop(); return }
    try {lightsChanged = this.refreshOriginalMapLighting() || lightsChanged}
    catch (error) {console.error('Authoritative original map lighting halted:', errorMessage(error)); void this.stop(); return}
    try { changed = this.advanceOriginalGenerators(this.scripts.clockMs) || changed }
    catch (error) { console.error('Authoritative original generator halted:', errorMessage(error)); void this.stop(); return }
    changed ||= this.ownership.lifecycleRevision !== priorItemLifecycle
    let combatTick: ReturnType<AuthorityCombat['tick']> | undefined
    try {
      combatTick = this.combat?.tick(this.scripts.clockMs)
      combatTick?.transaction.apply()
    } catch (error) {
      // A corrupt rules binding must not turn into an uncaught timer exception
      // or leave a host running with an uncommitted combat clock.
      combatTick?.transaction.rollback()
      combatTick?.transaction.discard()
      console.error('Authoritative combat halted:', errorMessage(error))
      void this.stop()
      return
    }
    combatTick?.transaction.publish(); combatTick?.transaction.discard()
    if (this.movement?.native && !this.combat.canAct(ACTOR_ID)) {
      console.error('Authoritative source PC Walk halted: incapacitation requires a prepared motion cancellation')
      void this.stop(); return
    }
    if (this.movement && !this.combat.canAct(ACTOR_ID)) {
      this.lastCommand = { id: this.movement.commandId, status: 'interrupted', code: 'COMBAT_INCAPACITATED', message: 'Combat interrupted movement' }
      this.movement = null
    }
    if (this.originalSocial?.dueWaits().length) {
      try { this.invalidateConversations(); if (this.originalSocial.expireWaits(this.scripts.engine)) changed = true }
      catch (error) { console.error('Authoritative original party halted:', errorMessage(error)); void this.stop(); return }
    }
    let aiChanged: boolean
    try {const nativeAiChanged=this.#advanceNativeCombatAi(scriptClockBefore);aiChanged=this.syncAi()||nativeAiChanged
      if(this.#followerAi){
        if(!this.originalSocial)throw Error('Follower runtime lost its Social owner')
        assertAuthorityOriginalFollowerAiWorld(this.#followerAi,this.world.entityManager as unknown as Manager,this.maps,this.ais,this.scripts,this.resources,this.originalSocial,this.player)
        const followerChanged=this.#followerAi.tick(this.scripts.clockMs)
        aiChanged=followerChanged||aiChanged
        if(followerChanged)this.aiActionsChanged=true
      }
    }
    catch (error) {console.error('Authoritative AI halted:', authorityFaultReasons(error)); void this.stop(); return}
    const actionsChanged = this.aiActionsChanged
    this.aiActionsChanged = false
    // A stun can expire underneath ordinary Hit feedback while the public pose
    // stays Hit. Its real eligibility change still needs a private view refresh.
    let itemSpellReadinessChanged: boolean
    try {itemSpellReadinessChanged = this.itemSpellActionContext() !== this.publishedItemSpellActionContext}
    catch (error) {console.error('Authoritative item-spell readiness halted:', errorMessage(error)); void this.stop(); return}
    // Animation/private readiness publishes without expiring unrelated
    // inventory/dialogue/travel views on every light tick.
    if (moved || lightsChanged || eyeCandyChanged || changed || aiChanged || actionsChanged || combatTick?.changed || this.vitalsChanged || this.scriptEffects.length || itemSpellReadinessChanged || this.#pendingScriptedDialogues.length || this.#itemSpellRetirementPending) this.publish(movementFinished || changed || actionsChanged || combatTick?.changed || this.vitalsChanged || this.scriptEffects.length > 0 || this.#pendingScriptedDialogues.length > 0)
  }

  /** Genuine runtime registrations rebind the selected source owners around
   * the common reference/light prefix. Keep the normal generator clock, births
   * and retained AI active, including between source PC motion frames. */
  private advanceOriginalGenerators(clockGameMs: number): boolean {
    if (!this.npcBirths || !this.generatorContext) return false
    const context = this.generatorContext(clockGameMs)
    return this.npcBirths.tick(context)
  }

  private syncAi(): boolean {
    let changed = false
    const services = this.ais?.size ? this.ais : new Map([[this.mapId, this.ai]])
    for (const [id, ai] of services) {
      this.assertHealthyWorld()
      const route = id === this.mapId && this.movement ? this.movement.path.slice(this.movement.index + 1) : []
      const reserved = route[0] || null
      changed = ai?.tick(this.scripts.clockMs, objectId => this.scripts.canRunAi(objectId) &&
        this.activeConversation?.targetId !== objectId && this.combat.canAct(objectId)&&!this.sourceSpellWorld?.followerTurnActive(objectId), reserved, route) || changed
      this.assertHealthyWorld()
    }
    if (this.aiActionsChanged) for (const [mapId, ai] of services) {
      this.assertHealthyWorld()
      const map = this.maps.get(mapId) ?? this.map
      for (const row of ai.snapshots()) {
        const entity = [...map.entityManager.entities.values()].find(value => value.sourcePath === row.id)
        if (!entity || entity.base.flags.has('DontDraw') || (entity.scriptOff ?? entity.base.flags.has('Off')) || !this.scripts.canRunAi(row.id) || this.activeConversation?.targetId === row.id || !this.combat.canAct(row.id)) {
          changed = ai.cancel(row.id, this.activeConversation?.targetId === row.id ? 'conversation' : 'door-script-gate') || changed
          this.assertHealthyWorld()
        }
      }
    }
    return changed
  }

  /** Ordinary nonzero refresh samples source terrain before exits or scripts.
   * This physical-step effect survives a subsequent script fault. */
  private executePositionTerrain(actor: AuthorityEntity, capturedLocation: readonly [number, number]): void {
    const pending = this.positionTerrain?.prepareRefresh(actor, capturedLocation)
    if (!pending) return
    pending.apply()
    if (pending.changed) this.aiActionsChanged = true
  }

  private executeTownmapDiscovery(capturedLocation: readonly [number, number]): void {
    const pending = this.townmaps?.prepareRefresh(this.player, capturedLocation)
    if (!pending) return
    pending.apply()
    if (pending.changed) {
      // An owner-only invalidation carries no discovery cells or raster paths.
      // The next private read projects the current character's known cells.
      this.io?.to('authority:owner').emit('authority:townmap', {version: PROTOCOL_VERSION, actorId: ACTOR_ID,
        epoch: this.scriptEpoch, revision: this.revision, mapId: this.mapId, mapEpoch: this.mapEpoch})
    }
  }

  /** The physical caller chooses mode before callbacks; queued refresh32 must
   * explicitly choose mode2 even at an unchanged LOCATION. Terrain remains
   * before the intervening jump/exit stage, outside this script-only chain. */
  private executePositionScripts(actor: AuthorityEntity, capturedLocation: readonly [number, number], mode: AuthorityPositionScriptMode): number {
    return executeAuthorityPositionScripts({actor, player: this.player, mode, capturedLocation,
      tile: this.tileScripts, sector: this.sectorScripts, followers: this.followerNewSector,
      onPrepared: transaction => {
        transaction.commit()
        // Quiet callbacks also invalidate private sessions and stale routes.
        this.aiActionsChanged = true
        transaction.flushEffects()
      }})
  }

  /** Native JMP lookup reserves the first PC request before source callbacks.
   * Consume it after the source chain, preparing party formation only then.
   * This synchronous boundary preserves exposed script ordering and first-PC
   * request ownership; it does not reproduce the native clock/pool/type32 pump.
   * A later callback fault cannot revoke the already reserved request. */
  private executeOriginalJumpArrival(capturedLocation: Position, mode: AuthorityPositionScriptMode, commandId: number, publish: boolean): boolean {
    let request: ReturnType<AuthorityTravel['reserveOriginalJump']>
    try {request = this.travel?.reserveOriginalJump(capturedLocation) ?? null}
    catch (error) {
      this.movement = null
      this.lastCommand = {...this.lastCommand, id: commandId, status: 'interrupted', code: 'TRAVEL_UNAVAILABLE', message: errorMessage(error)}
      if (publish) this.publish()
      return true
    }
    if (!request) return false
    const sourceEffects = this.scriptEffects, sourceEffectStart = sourceEffects.length
    let scriptFault: {error: unknown} | null = null, travelFault: {error: unknown} | null = null
    try {this.executePositionScripts(this.player, capturedLocation, mode)}
    catch (error) {scriptFault = {error}}
    try {
      request.complete()
      // Activation retires old-epoch presentation. The source callbacks just
      // committed these owner effects as part of this arrival, so publish them
      // under the destination epoch instead of silently discarding them.
      if (this.scriptEffects !== sourceEffects) this.scriptEffects.push(...sourceEffects.slice(sourceEffectStart))
      this.finishExit(request.id)
    }
    catch (error) {travelFault = {error}}
    finally {request.cancel()}
    if (scriptFault || travelFault) {
      this.movement = null
      this.lastCommand = {...this.lastCommand, id: commandId, status: 'interrupted', code: scriptFault ? 'SCRIPT_FAILED' : 'TRAVEL_UNAVAILABLE',
        message: [scriptFault ? errorMessage(scriptFault.error) : null, travelFault ? errorMessage(travelFault.error) : null].filter(value => value !== null).join('; ')}
      if (scriptFault) console.error('Authoritative original jump source script failed:', errorMessage(scriptFault.error))
    }
    if (publish) this.publish()
    return true
  }

  private applyPlayerStep(origin: Location, target: Location): void {
    if (!this.spatialJournal && !this.objectLights) {
      this.map.moveEntity(this.player, origin, target)
      this.player.base.location.set([target.x, target.y])
      return
    }
    const placement = preparePartyPlacement([{entity: this.player, destination: this.map, position: [target.x, target.y]}]),
      links = this.prepareMovementCommit(placement.movementOperations.map(movement => ({...movement, reason: 'pc-step'})))
    let started = false, applied = false
    try {
      links.preflightApply(); placement.apply(); started = true; links.apply(); applied = true
    } catch (error) {
      try {
        if (started) {if (applied) links.preflightRollback(); links.rollback()}
        else links.discard()
      } catch (failure) {
        this.worldFault = failure instanceof Error ? failure : new Error(String(failure))
        throw new AggregateError([error, failure], 'Player movement could not cross its undo barrier')
      }
      placement.rollback(); throw error
    }
    try {links.publish()} finally {links.discard()}
  }

  private interruptAttackApproach(movement: Movement, code: string, message: string): void {
    if (this.movement !== movement) return
    this.movement = null
    this.lastCommand = {id: movement.commandId, type: 'attack', targetId: movement.pendingAttack!.targetId,
      status: 'interrupted', code, message: message.slice(0, 2048)}
  }
  /** Called only at committed tile boundaries. A replan never credits elapsed
   * time to its new path or resets the whole intention's finite work budget. */
  private reviewAttackApproach(movement: Movement, now: number): boolean {
    const pending = movement.pendingAttack!
    try {
      if (this.movement !== movement || this.map !== pending.map || this.mapEpoch !== pending.mapEpoch || this.scriptEpoch !== pending.scriptEpoch ||
          this.player !== pending.player || this.combat !== pending.combat || this.scripts !== pending.scripts || this.world !== pending.world ||
          (this.world.entityManager as unknown) !== pending.manager || (this.map.entityManager as unknown) !== pending.manager || !pending.playerLease.isCurrent() ||
          this.combat.publicView()?.epoch !== pending.combatEpoch || !pending.targetLease.isCurrent() || this.activeConversation ||
          this.lastCommand?.id !== movement.commandId || this.lastCommand.type !== 'attack' || this.lastCommand.status !== 'accepted' ||
          this.combat.approachTarget(ACTOR_ID, pending.targetId, true) !== pending.target) {
        throw Object.assign(new Error('The combat approach target or world context changed'), {code: 'TARGET_CHANGED'})
      }
      const target = position(pending.target), actor = position(this.player)
      if (Math.abs(actor[0] - target[0]) + Math.abs(actor[1] - target[1]) === 1) {
        this.movement = null
        let transaction: ReturnType<AuthorityCombat['attack']> | undefined
        try {transaction = this.combat.attack(ACTOR_ID, pending.targetId); transaction.apply()}
        catch (error) {
          try {transaction?.rollback(); transaction?.discard()}
          catch (undoError) {
            this.worldFault = new AggregateError([error, undoError], 'Combat approach strike could not cross its undo barrier')
            void this.stop(); throw this.worldFault
          }
          this.movement = movement; throw error
        }
        // A publication failure cannot turn a committed strike into a retry.
        this.lastCommand = {id: movement.commandId, type: 'attack', targetId: pending.targetId, status: 'completed', result: {kind: 'combat'}}
        try {transaction.publish(); transaction.discard()}
        catch (error) {this.worldFault = error instanceof Error ? error : new Error(String(error)); void this.stop(); throw error}
        return true
      }
      if (pending.steps >= 128) throw Object.assign(new Error('The melee approach exceeded 128 steps'), {code: 'APPROACH_LIMIT'})
      if (!same(target, pending.targetPosition) || movement.index >= movement.path.length - 1) {
        if (pending.replans >= 16) throw Object.assign(new Error('The melee approach exceeded 16 replans'), {code: 'APPROACH_LIMIT'})
        const plan = this.combat.planApproach(ACTOR_ID, pending.targetId, true)
        if (plan.target !== pending.target || pending.steps + plan.path.length - 1 > 128) {
          throw Object.assign(new Error('No melee approach remains within the step budget'), {code: 'APPROACH_LIMIT'})
        }
        movement.path = plan.path; movement.index = 0; movement.elapsedMs = 0; movement.startedAt = now
        pending.targetPosition = target; pending.replans++
        return true
      }
      return false
    } catch (error) {
      if (this.worldFault) throw error
      this.interruptAttackApproach(movement, String(errorCode(error) ?? 'ATTACK_UNAVAILABLE'), errorMessage(error))
      return true
    }
  }

  advanceMovement(now: number, publish = true): boolean {
    if (this.options.pcMotion) throw new Error('Source PC Walk must advance through its genuine Script clock draft')
    const movement = this.movement
    if (!movement || this.stopped || this.paused) return false
    this.assertHealthyWorld()
    if (movement.pendingAttack && this.reviewAttackApproach(movement, now)) {if (publish) this.publish(); return true}
    const elapsed = Math.max(0, now - movement.startedAt)
    const reached = Math.min(movement.path.length - 1, Math.floor(elapsed / STEP_DURATION_MS))
    while (movement.index < reached) {
      const target = new Location(movement.path[movement.index + 1])
      if (this.map.isTileBlocked(target) || this.ai?.isReserved([target.x, target.y])) {
        this.lastCommand = { ...this.lastCommand, id: movement.commandId, status: 'interrupted',
          code: 'BLOCKED', message: 'The route became blocked during movement' }
        this.movement = null
        if (publish) this.publish()
        return true
      }
      const origin = new Location(this.player.base.location.x, this.player.base.location.y)
      const crossedSector = Math.floor(origin.x / 64) !== Math.floor(target.x / 64) || Math.floor(origin.y / 64) !== Math.floor(target.y / 64)
      try {this.applyPlayerStep(origin, target)} catch (error) {
        this.movement = null
        this.lastCommand = {...this.lastCommand, id: movement.commandId, status: 'interrupted', code: 'MOVEMENT_FAILED', message: errorMessage(error)}
        if (publish) this.publish()
        return true
      }
      movement.index++
      if (movement.pendingAttack) movement.pendingAttack.steps++
      try { this.executePositionTerrain(this.player, [target.x, target.y]); this.executeTownmapDiscovery([target.x, target.y]) }
      catch (error) {
        this.movement = null
        this.lastCommand = {id: movement.commandId, status: 'interrupted', code: 'SCRIPT_FAILED', message: errorMessage(error)}
        console.error('Authoritative terrain refresh failed:', errorMessage(error))
        if (publish) this.publish()
        return true
      }
      if (this.executeOriginalJumpArrival([target.x, target.y], crossedSector ? 2 : 1, movement.commandId, publish)) return true
      // Native source callbacks and request consumption already ran above.
      // The remaining declared exits keep their immediate authored policy.
      let exit: ReturnType<AuthorityTravel['at']>
      try {exit = this.travel?.at([target.x, target.y]) ?? null}
      catch (error) {
        this.movement = null
        this.lastCommand = {...this.lastCommand, id: movement.commandId, status: 'interrupted', code: 'TRAVEL_UNAVAILABLE', message: errorMessage(error)}
        if (publish) this.publish()
        return true
      }
      if (exit) {
        try { this.activateExit(exit.id) }
        catch (error) {
          this.movement = null
          this.lastCommand = { ...this.lastCommand, id: movement.commandId, status: 'interrupted', code: 'TRAVEL_UNAVAILABLE', message: errorMessage(error) }
          if (publish) this.publish()
          return true
        }
        try {
          // Authored exits retain their modern immediate-travel policy. Native
          // JMPs already ran the source chain under a reserved request above.
          this.executePositionScripts(this.player, [target.x, target.y], crossedSector ? 2 : 1)
        }
        catch (error) {
          this.movement = null
          this.lastCommand = { ...this.lastCommand, id: movement.commandId, status: 'interrupted', code: 'SCRIPT_FAILED', message: errorMessage(error) }
          console.error('Authoritative movement script failed:', errorMessage(error))
        }
        if (publish) this.publish()
        return true
      }
      try {
        this.executePositionScripts(this.player, [target.x, target.y], crossedSector ? 2 : 1)
      }
      catch (error) {
        this.movement = null
        this.lastCommand = {id: movement.commandId, status: 'interrupted', code: 'SCRIPT_FAILED', message: errorMessage(error)}
        console.error('Authoritative movement script failed:', errorMessage(error))
        if (publish) this.publish()
        return true
      }
      // A committed tile script can teleport or otherwise cancel this route.
      // Do not continue consuming the old path or run its pending interaction.
      if (this.movement !== movement) {if (publish) this.publish(); return true}
      if (movement.pendingAttack && this.reviewAttackApproach(movement, now)) {if (publish) this.publish(); return true}
    }
    if (movement.index >= movement.path.length - 1) {
      this.movement = null
      if (movement.pendingItemUse) {
        const applied = this.applyHeldPotion(movement.pendingItemUse)
        this.lastCommand = applied.code !== undefined ? {id: movement.commandId, type: 'use-item', status: applied.code === 'ITEM_USE_COMMITTED' ? 'completed' : 'interrupted',
          code: applied.code, message: applied.message, ...(applied.code === 'ITEM_USE_COMMITTED' ? {result: {kind: 'use-item'}} : {})} :
          {id: movement.commandId, type: 'use-item', status: 'completed', result: {kind: 'use-item'}}
      } else if (movement.pendingUse) this.completePendingUse(movement)
      else this.lastCommand = { id: movement.commandId, status: 'completed' }
    } else movement.elapsedMs = elapsed - movement.index * STEP_DURATION_MS
    if (publish) this.publish()
    return true
  }

  /** Collect committed source-backed objects, including retained futures.
   * Ownership and quantities stay private; disclosure history is per socket. */
  private nativeItemRecords(): NativeItemPublicationRecord[] {
    if (this.stopped) return []
    const records: NativeItemPublicationRecord[] = [], ids = new Set<string>()
    const append = (entity: AuthorityEntity, templateHash: string | undefined, active: boolean) => {
      if (!templateHash || ids.has(entity.sourcePath)) throw new Error('Native item publication source identity is missing or duplicated')
      const view = active ? this.ownership.itemView(entity.sourcePath) : null
      if (active && (!view || view.entity !== entity)) throw new Error('Native item publication ownership differs from its source')
      const offset = entity.base.offset
      records.push({ id: entity.sourcePath, prototypeId: entity.base.prototype, templateHash, active,
        destroyed: active && view!.destroyed, ground: active && !view!.destroyed && view!.parent === null,
        mapId: authorityMapId(view?.map ?? entity.map)!, location: view?.location ?? position(entity),
        offset: [offset?.x ?? 0, offset?.y ?? 0], wading: entity.base.flags.has('Wading') })
      ids.add(entity.sourcePath)
    }
    for (const [id, hash] of this.nativeFixedTemplateHashes) {
      const entity = this.ownership.items.get(id)?.entity
      if (!entity || (entity.base.type === 'Gold' ? !this.gold?.reviewGold(entity) : !(this.merchantInventoryHost?.reviewNativeItem(entity) || this.potionInventory?.reviewNativeItem(entity)))) {
        throw new Error('Fixed native item publication source changed')
      }
      append(entity, hash, true)
    }
    for (const entity of this.itemBirths?.retainedBirthObjects() ?? []) {
      const member = this.itemBirths!.sourceMember(entity)
      if (!member) throw new Error('Native item publication has no retained birth witness')
      member.assertCurrent()
      append(entity, this.nativeItemTemplateHashes.get(entity.base.prototype), member.active)
    }
    for (const entity of this.gold?.retainedBirthObjects() ?? []) {
      const member = this.gold!.sourceMember(entity)
      if (!member) throw new Error('Native Gold publication has no retained birth witness')
      member.assertCurrent()
      append(entity, this.nativeGoldTemplateHash ?? undefined, member.active)
    }
    return records
  }

  /** A separate Scenery owner supplies committed blood only. No birth,
   * animation, script, light or reference capability crosses this boundary. */
  private nativeBloodRecords(): NativeBloodPublicationRecord[] {
    if(this.stopped||!this.bloodBirths)return []
    if(!this.nativeBloodTemplateHash)throw new Error('Blood publication has no source-backed template')
    return readAuthorityBloodPublicObjects(this.bloodBirths).map(row=>({...row,location:[...row.location],offset:[...row.offset],templateHash:this.nativeBloodTemplateHash!}))
  }

  /** Containers have a distinct source and audience profile. Neither their
   * contents nor the owner's mutable gameplay fields cross this boundary. */
  private nativeContainerRecords(): NativeContainerPublicationRecord[] {
    if (this.stopped) return []
    const records: NativeContainerPublicationRecord[] = []
    for (const entity of this.containerBirths?.retainedBirthObjects() ?? []) {
      const member = this.containerBirths!.sourceMember(entity)
      if (!member || !this.nativeContainerTemplateHash) throw new Error('Native Container publication has no retained birth witness')
      member.assertCurrent()
      const state = this.ownership.nativeContainerSourceProjection(entity)
      if (!state || state.active !== member.active) throw new Error('Native Container publication differs from its authoritative owner')
      records.push({ id: entity.sourcePath, prototypeId: member.template.prototypeId, templateHash: this.nativeContainerTemplateHash,
        active: state.active, destroyed: state.active && state.destroyed,
        visible: state.active && !state.destroyed && !state.flags.some(flag => ['Off', 'DontDraw', 'Inventory'].includes(flag)),
        mapId: member.declaration.mapId, location: state.location, offset: state.offset, wading: state.flags.includes('Wading') })
    }
    return records
  }

  #publicLightContext(): PublicLightFrameContext {
    const owner = this.objectLights ?? this.ownedSpellLights
    return {owner, ambientOwner: this.originalMapLighting ? this.objectLights : null, lighting: this.originalMapLighting,
      mapId: this.mapId, scriptEpoch: this.scriptEpoch, mapEpoch: this.mapEpoch, revision: this.revision,
      lightRevision: owner?.readProjectionRevision() ?? null}
  }
  #samePublicLightContext(a: PublicLightFrameContext, b: PublicLightFrameContext): boolean {
    return a.owner === b.owner && a.ambientOwner === b.ambientOwner && a.lighting === b.lighting && a.mapId === b.mapId &&
      a.scriptEpoch === b.scriptEpoch && a.mapEpoch === b.mapEpoch && a.revision === b.revision && a.lightRevision === b.lightRevision
  }
  /** One lazy immutable PUBLIC frame per current context in this invocation.
   * Metadata coherence is not actor validation: the first genuine projection
   * still performs its complete live review. Never store this reader on Server. */
  #publicLightFrameReader(): () => LightProjection | null {
    let captured: PublicLightFrameContext | null = null, frame: LightProjection | null = null
    return () => {
      const before = this.#publicLightContext()
      if (captured && this.#samePublicLightContext(captured, before)) return frame
      const projected = before.owner?.projection(before.mapId, {epoch: before.scriptEpoch, revision: before.revision}) ?? null
      if (before.lighting && projected && !before.ambientOwner) throw new Error('Public source lighting requires its actual ambient owner')
      const next = before.lighting && projected ? Object.freeze({...projected, ambient: before.ambientOwner!.readAmbient()}) : projected,
        after = this.#publicLightContext()
      if (!this.#samePublicLightContext(before, after)) throw Object.assign(new Error('Public light context changed during projection'),
        {code: 'STALE_PUBLIC_LIGHT_FRAME'})
      captured = after; frame = next; return frame
    }
  }
  getSnapshot(audience?: object, serverTime = Date.now()) {
    return this.#snapshotForAudience(audience, serverTime, this.#publicLightFrameReader())
  }
  #snapshotForAudience(audience: object | undefined, serverTime: number, readLights: () => LightProjection | null) {
    if (!this.player || this.stopped) return null
    let publication = audience ? this.nativeItemAudiences.get(audience) : this.nativeItemDiagnosticAudience
    if (!publication) {
      publication = new AuthorityNativeItemPublication(this.nativeItemDefinitions)
      if (audience) this.nativeItemAudiences.set(audience, publication)
      else this.nativeItemDiagnosticAudience = publication
    }
    const nativeRecords = this.nativeItemRecords(), nativeIds = new Set(nativeRecords.map(row => row.id))
    const nativeItems = publication.project(nativeRecords, this.mapId)
    const nativePickupTargets = this.potionInventory || this.goldGroundTransfers ? {nativePickupTargets: nativeItems.objects.flatMap<GroundItem>(row => {
      if (row.state !== 'ground' || row.mapId !== this.mapId) return []
      const gold = this.admittedGroundGold(row.id)
      if (gold && gold.parent === null) return [{id: row.id, kind: 'ground' as const, type: 'Gold' as const,
        label: this.itemDisplay?.labelFor(gold.entity, 'Gold') ?? 'Gold', prototypeId: row.prototypeId,
        location: [...row.location] as Position, ...(this.travel ? {mapId: row.mapId} : {})}]
      const ordinary = this.admittedOrdinaryItem(row.id)
      if (ordinary && ordinary.parent === null) return [{id: row.id, kind: 'ground' as const, type: ordinary.entity.base.type,
        label: this.itemDisplay?.labelFor(ordinary.entity, ordinary.entity.base.type) ?? ordinary.entity.base.type, prototypeId: row.prototypeId,
        profile: 'original-item-transfer-v1' as const, location: [...row.location] as Position, ...(this.travel ? {mapId: row.mapId} : {})}]
      const view = this.admittedPotion(row.id), source = view && this.potionInventory!.source(view.entity)
      return source ? [{id: row.id, kind: 'ground' as const, type: 'Food' as const, label: source.label,
        prototypeId: row.prototypeId, location: [...row.location] as Position, ...(this.travel ? {mapId: row.mapId} : {})}] : []
    })} : {}
    let containerPublication = audience ? this.nativeContainerAudiences.get(audience) : this.nativeContainerDiagnosticAudience
    if (!containerPublication) {
      containerPublication = new AuthorityNativeContainerPublication(this.nativeContainerDefinitions)
      if (audience) this.nativeContainerAudiences.set(audience, containerPublication)
      else this.nativeContainerDiagnosticAudience = containerPublication
    }
    const nativeContainers = containerPublication.project(this.nativeContainerRecords(), this.mapId)
    let bloodPublication = audience ? this.nativeBloodAudiences.get(audience) : this.nativeBloodDiagnosticAudience
    if (!bloodPublication) {
      bloodPublication = new AuthorityNativeBloodPublication(this.nativeBloodDefinitions)
      if (audience) this.nativeBloodAudiences.set(audience, bloodPublication)
      else this.nativeBloodDiagnosticAudience = bloodPublication
    }
    const nativeBlood = bloodPublication.project(this.nativeBloodRecords(), this.mapId)
    const movement = this.movement
    const combat = this.combat?.publicView()
    const npcs: (ReturnType<AuthorityAi['snapshots']>[number]&{sourceBody?:OriginalNpcBodyPose;sourceLifecycle?:import('../../shared/render/OriginalNpcLifecycle').OriginalNpcLifecycle})[] = this.ai?.snapshots() || []
    for (const actor of combat?.actors || []) if (actor.id !== ACTOR_ID && !npcs.some(row => row.id === actor.id)) {
      const entity = [...this.map.entityManager.entities.values()].find(value => value.sourcePath === actor.id)!
      npcs.push({ id: actor.id, location: [entity.base.location.x, entity.base.location.y], movement: null, sourcePose: null })
    }
    const generatedNpcs = this.npcBirths?.projection() ?? { version: 1 as const, templates: [], objects: [] }
    const managedNpcs = { version: 1 as const, objects: AuthorityAi.managedNpcPlacements(this.ais) }
    const resourceView = this.resources.publicView(),
      resourceEntities = new Map(authorityEntities(this.map).map(entity => [entity === this.player ? ACTOR_ID : entity.sourcePath, entity]))
    // The selected retail resource actors are also public render targets. They
    // need poses even when no AI/combat profile owns them; this grants neither
    // an AI action nor an attack permission. The selected source NPCs start in
    // Stand, so the existing stationary pose preserves their artwork variant.
    for (const actor of resourceView.actors) if (actor.id !== ACTOR_ID && !npcs.some(row => row.id === actor.id)) {
      const entity = resourceEntities.get(actor.id)
      if (entity?.map === this.map) npcs.push({id: actor.id, location: [entity.base.location.x, entity.base.location.y], movement: null, sourcePose: null})
    }
    if(this.options.npcMotion?.profile==='source-critter-motion-v1'){for(const actual of this.#npcMovementAssets){const actor=actual.actor,owner=npcWorldMotionFor.call(this.sourceSpellWorld!,actor);let row=npcs.find(value=>value.id===actor.sourcePath)
      if(owner!==actual.motion||actor.map!==this.map)throw new Error('Declared Source NPC public pose lost its genuine owner');if(!row){row={id:actor.sourcePath,location:[actor.base.location.x,actor.base.location.y],movement:null,sourcePose:null};npcs.push(row)}row.sourcePose=npcMotionPose.call(owner)
    }}else if (this.options.npcMotion) {
      const actor = this.npcMotionActor, owner = this.npcMotionOwner, row = actor && npcs.find(value => value.id === actor.sourcePath)
      if (!actor || !owner || actor.map !== this.map || !row) throw new Error('Selected source NPC public pose lost its genuine actor')
      row.sourcePose = npcMotionPose.call(owner)
    }
    for (const {actor,kind} of this.actorAnimationAssets) {
      if(kind==='follower')continue
      const pose=actorAnimationPose.call(this.sourceSpellWorld!,actor),row=npcs.find(value=>value.id===actor.sourcePath)
      if(!pose||!row||actor.map!==this.map)throw new Error('Enrolled source actor lost its current public rotation pose')
      const body=actorAnimationBody.call(this.sourceSpellWorld!,actor)
      if(body){const lifecycle=actorAnimationLifecycle.call(this.sourceSpellWorld!,actor);if(!lifecycle)throw new Error('Native Source body lost its explicit lifecycle');row.sourcePose=null;row.sourceBody=body;row.sourceLifecycle=lifecycle}
      else {row.sourcePose={screenOffset:pose.screenOffset,direction:pose.direction,animation:null};const lifecycle=actorAnimationLifecycle.call(this.sourceSpellWorld!,actor);if(lifecycle)row.sourceLifecycle=lifecycle}
    }
    const healingSource=this.#npcHealingSource,healingQueue=this.#npcHealingQueue
    if(healingSource||healingQueue){
      if(!healingSource||!healingQueue||!this.#npcHealingValidate)throw new Error('Native healer body lost its actual Source owner')
      this.#npcHealingValidate()
      const actor=healingSource.actor,raw=createAuthorityRawPlanningData()
      let body:OriginalNpcBodyPose
      try{
        const offset=planningField(raw,planningField(raw,actor,'base'),'offset'),x=planningField(raw,offset,'x'),y=planningField(raw,offset,'y')
        if(typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x< -0x80000000||x>0x7fffffff||y< -0x80000000||y>0x7fffffff)
          throw new Error('Native healer body requires its actual signed Source offset')
        const pose=healingQueue.readPose()
        if(actor.map!==this.map||combat?.actors.some(row=>row.id===actor.sourcePath))throw new Error('Native healer body conflicts with its current map or combat owner')
        body=readOriginalNpcBodyPose({version:1,profile:'source-npc17102-healing-body-v1',contentIdentity:pose.contentIdentity,
          currentAid:pose.currentAid,screenOffset:[x,y],frameCount:pose.frameCount,actionFrame:pose.actionFrame})
        this.#npcHealingValidate();assertAuthorityRawPlanningData(raw)
      }finally{disposeAuthorityRawPlanningData(raw)}
      let row=npcs.find(row=>row.id===actor.sourcePath)
      if(!row){row={id:actor.sourcePath,location:[actor.base.location.x,actor.base.location.y],movement:null,sourcePose:null};npcs.push(row)}
      if(row.movement!==null||row.sourcePose!==null||row.sourceBody!==undefined)throw new Error('Native healer body has competing movement presentation')
      row.sourceBody=body
    }
    const sourceAttackPose=this.sourceSpellWorld?readAuthorityOriginalSourceAttackPublicPose(this.sourceSpellWorld):null
    if(sourceAttackPose){
      const actor=sourceAttackPose.actor
      if(actor.map!==this.map||this.world.entityManager.entities.get(actor.id)!==actor)throw new Error('Native attack public pose lost its actual actor allocation')
      let row=npcs.find(row=>row.id===actor.sourcePath)
      if(!row){row={id:actor.sourcePath,location:[...sourceAttackPose.location],movement:null,sourcePose:null};npcs.push(row)}
      if(row.movement!==null||row.sourcePose!==null||row.sourceBody!==undefined)throw new Error('Native attack has competing public pose owners')
      row.location=[...sourceAttackPose.location];row.sourcePose=sourceAttackPose.sourcePose
      if(sourceAttackPose.sourceBody)row.sourceBody=sourceAttackPose.sourceBody
    }
    const publicCritters = new Set([ACTOR_ID, ...npcs.map(row => row.id), ...managedNpcs.objects.map(row => row.id), ...generatedNpcs.objects.map(row => row.id)]),
      resources = {...resourceView, actors: resourceView.actors.filter(row => publicCritters.has(row.id) && resourceEntities.get(row.id)?.map === this.map)}
    const critterTerrain = this.critterTerrainState!.projection([ACTOR_ID, ...npcs.map(row => row.id), ...managedNpcs.objects.map(row => row.id), ...generatedNpcs.objects.map(row => row.id)]),
      objectLights = readLights()
    const originalFloatingSpeech=this.originalFloatingSpeechState()
    const soundScheme=this.soundSchemeProjection(audience)
    return { version: PROTOCOL_VERSION, ...(soundScheme?{soundScheme}:{}), ...(originalFloatingSpeech?{originalFloatingSpeech}:{}), ...(this.options.pcMotion?{movementModes:PC_MOVEMENT_MODES}:{}), resources, critterTerrain, ...(this.progression?.creationRules ? { creationRequired: this.progression.creationRequired } : {}), ...(this.travel ? { mapEpoch: this.mapEpoch, travel: this.travel.projection() } : {}), ...(combat ? { combat } : {}), nativeItems, nativeContainers, ...(this.bloodBirthContent?{nativeBlood}:{}), scriptTargets: this.scriptedUse?.snapshots() || [], scriptEpoch: this.scriptEpoch, scriptObjects: this.scripts?.publicObjects() || [], itemLifecycle: { version: 1, objects: (this.ownership?.publicObjects() || []).filter(row => !nativeIds.has(row.id)) }, mapId: this.mapId, revision: this.revision, mutationRevision: this.mutationRevision,
      ...nativePickupTargets, objectLights,
      scriptEyeCandy: this.scriptEyeCandy?.state(this.mapId) ?? {version: 1 as const, catalog: null, animationMs: 0, actors: []},
      spellEyeCandy: this.spellEyeCandy?.state(this.mapId) ?? {version: 1 as const, catalog: null, animationMs: 0, actors: []},
      ...(this.sourceSpellWorld ? {originalOverlays: this.sourceSpellWorld.currentPresentation({epoch: this.scriptEpoch, revision: this.revision,
        mapId: this.mapId, ...(this.travel ? {mapEpoch: this.mapEpoch} : {})})} : {}),
      serverTime, npcs, generatedNpcs, managedNpcs, pause: { supported: this.options.allowPause, paused: this.paused }, checkpoint: { ...this.checkpointState,
        ...(this.checkpointState.error ? { error: { ...this.checkpointState.error } } : {}) },
      doors: this.doors?.snapshots() || [], containers: [...(this.containers?.snapshots() || []),...(this.#corpseInteractions?.snapshots() || [])],
      conversationTargets: [...(this.conversations?.snapshots() || []), ...(this.originalConversations?.snapshots() || [])],
      groundItems: this.ownership?.groundItems().filter(row => !nativeIds.has(row.id)).map(row => this.groundDescriptor(row)) || [], actors: [{ id: ACTOR_ID,
        ...(this.equipment?.appearance() || this.progression?.creationAppearance() ? { appearance: { ...this.equipment?.appearance(), ...this.progression?.creationAppearance() } } : {}),
        location: [this.player.base.location.x, this.player.base.location.y],
        ...(this.options.pcMotion ? {sourcePose: this.pcCorpseSourcePose()} : {}),
        movement: movement && !movement.native ? { commandId: movement.commandId,
          path: movement.path.map(point => [...point]), index: movement.index,
          elapsedMs: movement.elapsedMs, durationMs: movement.durationMs,
          progress: movement.index + movement.elapsedMs / movement.durationMs } : null,
        lastCommand: this.lastCommand ? { ...this.lastCommand,
          ...(this.lastCommand.result ? { result: { ...this.lastCommand.result } } : {}) } : null }] }
  }

  /** Poses have their own ordered snapshots without expiring unrelated private
   * interaction views. Every mutation still revalidates its live preconditions. */
  currentRevision(revision: number): boolean {
    return integer(revision) && revision >= this.mutationRevision && revision <= this.revision
  }

  publish(mutated = true) {
    if (this.stopped) return
    if(this.#itemSpellRetirementPending){
      this.#itemSpellRetirementPending=false
      try{this.invalidateConversations()}catch(error){this.#itemSpellRetirementPending=true;throw error}
      mutated=true
    }
    this.refreshOriginalMapLighting()
    if (mutated) this.merchants?.invalidateOnMutation()
    this.revision++
    if (mutated) this.mutationRevision = this.revision
    const serverTime = Date.now(), readLights = this.#publicLightFrameReader()
    const delivered: Socket[] = []
    let itemSpellContext = this.publishedItemSpellInventoryContext, itemSpellContextObserved = false
    for (const socket of this.io?.sockets.sockets.values() ?? []) {
      if (!socket.data.joined) continue
      let snapshot: ReturnType<AuthorityServer['getSnapshot']>
      try { snapshot = this.#snapshotForAudience(socket, serverTime, readLights) }
      catch (error) {
        if (!(error instanceof NativeItemAudienceLimitError) && !(error instanceof NativeContainerAudienceLimitError) && !(error instanceof NativeBloodAudienceLimitError)) throw error
        this.retireNativeItemAudience(socket)
        continue
      }
      if (snapshot && !itemSpellContextObserved) {
        itemSpellContext = this.itemSpellInventoryContext(snapshot)
        itemSpellContextObserved = true
      }
      try { socket.emit('authority:snapshot', snapshot); delivered.push(socket) }
      catch { this.retireNativeItemAudience(socket) }
    }
    this.#publishScriptedDialogues(delivered)
    const itemSpellContextChanged = itemSpellContextObserved && itemSpellContext !== this.publishedItemSpellInventoryContext
    if (itemSpellContextObserved) this.publishedItemSpellInventoryContext = itemSpellContext
    // With no audience a later first owner reads the current private view.
    // Retire this status transition now rather than republishing every tick.
    this.publishedItemSpellActionContext = this.itemSpellActionContext()
    // A native DLG credit can change an existing pile without changing item
    // ownership. Reuse the private invalidation event; no balance enters the
    // public snapshot, and the client reads the current authoritative view.
    const nativeAmmoRefresh=this.#drainNativeAmmoInventoryPresentation()
    const controlledGold = this.gold ? this.gold.amount(this.player.sourcePath) : null,
      controlledGoldChanged = controlledGold !== this.publishedControlledGold
    this.publishedControlledGold = controlledGold
    if (this.ownership && this.ownership.lifecycleRevision !== this.publishedItemLifecycleRevision || itemSpellContextChanged || controlledGoldChanged || nativeAmmoRefresh) {
      if (this.ownership) this.publishedItemLifecycleRevision = this.ownership.lifecycleRevision
      // The owner's private view may contain an initially-held item which
      // intentionally has no public lifecycle row. Controlled resource/status
      // transitions can also change a held Salve's private target capability.
      // Reuse this owner-only invalidation without publishing an item identity.
      this.io?.to('authority:owner').emit('authority:inventory-invalidated', {
        version: PROTOCOL_VERSION, epoch: this.scriptEpoch, revision: this.revision,
      })
    }
    // This dedicated presentation channel follows the exact snapshot delivery.
    // With no audience the ephemeral batch is deliberately consumed, not replayed
    // to a later join. A failed command never publishes a Source participant.
    if(this.#floatingSpeechConfig){
      const host=this.currentOriginalFloatingSpeech(),context=this.#floatingSpeechContext!,
        lines=host.drain({revision:this.revision,scriptEpoch:this.scriptEpoch,mapEpoch:this.mapEpoch,mapId:this.mapId})
      if(lines.length){
        const event:OriginalFloatingSpeechEnvelope=Object.freeze({version:PROTOCOL_VERSION,sessionId:context.sessionId,revision:this.revision,scriptEpoch:this.scriptEpoch,mapEpoch:this.mapEpoch,mapId:this.mapId,lines})
        for(const socket of delivered)try{socket.emit('authority:original-floating-speech',event)}catch{this.retireNativeItemAudience(socket)}
      }
    }
    for (const effect of this.scriptEffects.splice(0)) {
      if(effect.type==='sound-scheme')continue // owner snapshot carries the final committed selection
      this.io?.to('authority:owner').emit('authority:presentation', { version: PROTOCOL_VERSION, epoch: this.scriptEpoch,
        sequence: ++this.scriptSequence, revision: this.revision, ...effect,...(effect.type==='written'?{mapId:this.mapId,mapEpoch:this.mapEpoch}:{}) })
    }
    for (const {namespace, event} of this.eyeCandyPool?.drain({epoch: this.scriptEpoch, revision: this.revision, mapId: this.mapId,
      ...(this.travel ? {mapEpoch: this.mapEpoch} : {})}) ?? []) if (!this.sourceSpellWorld) for (const socket of delivered) socket.emit(`authority:${namespace}-eye-candy`, event)
    this.vitalsChanged = false
  }

  stop() {
    if (this._stopPromise) return this._stopPromise
    this.stopped = true
    this.startupAbort.abort()
    if(this.timer)clearInterval(this.timer)
    this.timer=null
    // Cancellation returns through every delegated generator's finally before
    // revoking native owners. Never dispose an active common animation pump.
    if(this.#cooperativeFrame.busy){
      this.#cooperativeFrame.cancel()
      this._stopPromise=this.#cooperativeFrame.whenIdle().then(()=>this.#finishStop())
    }else this._stopPromise=this.#finishStop()
    return this._stopPromise
  }
  #finishStop():Promise<void> {
    this.#schematics?.dispose();this.#schematics=null
    this.#expertiseEffects?.dispose();this.#expertiseEffects=null;this.expertiseContent=null;this.#writtenStarts?.dispose();this.#writtenStarts=null
    this.#pendingScriptedDialogues.length=0;this.#dialogueConnections.clear()
    this.#sourceAttackFactory=null;this.#sourceAttackFactoryWorld=null;this.#attackPlanningFactory=null;this.#pcItemSkillFactory=null
    const nativeEngine=this.#ammoNativeContext?.owners.engine,nativeRetirement=this.#beginNativeAmmoRetirement(),nativeUnwind=nativeRetirement?.active===true
    if(this.sourceSpellWorld)retireAuthorityOriginalPickupCounter(this.sourceSpellWorld)
    if(!nativeRetirement){
      if(this.#npcScriptMovement)disposeAuthorityOriginalNpcScriptMovement(this.#npcScriptMovement);this.#npcScriptMovement=null;this.#npcScriptMovementOwners=null;this.#npcMovementScriptRoot=null
      this.retireOriginalFloatingSpeech()
      this.#speechFacingOwners=null
      this.merchantInventoryContent = null
      this.merchantInventoryHost?.disposeItemSpellSources()
      this.merchantInventoryHost = null
    }
    this.startupAbort.abort()
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.movement = null
    return (async () => {
      // A stopped load may still be awaiting a bounded local read. Let it
      // reach its cancellation gate before tearing down its staged resources.
      await this.loadingWorld?.catch(() => {})
      // Native retire resolves on leaving the OUTERMOST Owner/kernel scope.
      // Await continuation runs after its synchronous prepare/commit driver's
      // fault, rollback and discard have returned. Never close journal/cache
      // resources while those actual participants still need to unwind.
      if(nativeRetirement){
        await nativeRetirement.idle
        // Completed preparation can retain real journal/Source resources even
        // with native depth zero. Discard it before closing any of its owners.
        if(!nativeEngine)throw new Error('Native ammunition teardown lost its actual Script engine')
        ammoNativeApply(ammoNativeDiscardPrepared,nativeEngine,[])
      }
      if(nativeRetirement&&npcGeneratorSourceData(this.scripts.engine,'phase')!=='idle')throw new Error('Native ammunition teardown requires the completed synchronous Script unwind')
      if(nativeRetirement){
        if(this.#npcScriptMovement)disposeAuthorityOriginalNpcScriptMovement(this.#npcScriptMovement);this.#npcScriptMovement=null;this.#npcScriptMovementOwners=null;this.#npcMovementScriptRoot=null
        this.retireOriginalFloatingSpeech();this.#speechFacingOwners=null
        this.merchantInventoryContent=null
        this.merchantInventoryHost?.disposeItemSpellSources();this.merchantInventoryHost=null
      }
      this.#npcHealingQueue?.dispose();this.#npcHealingQueue=null;this.#npcHealingValidate=null;this.#npcHealingEpochs=null
      this.#npcHealingRender?.dispose();this.#npcHealingRender=null;this.#npcHealingBodyWork=null;this.#npcHealingBodyRevision=0
      // Goal/run reservations retain reference captures; release them before
      // revoking source hosts, the allocation table or canonical resources.
      if(this.#npcScriptMovement)disposeAuthorityOriginalNpcScriptMovement(this.#npcScriptMovement);this.#npcScriptMovement=null;this.#npcScriptMovementOwners=null;this.#npcMovementScriptRoot=null
      if(this.#npcAgenda)disposeAuthorityOriginalNpcAgenda(this.#npcAgenda);this.#npcAgenda=null;this.#npcAgendaCombat=null
      if(this.#npcAgendaBootstrap)Reflect.apply(npcAgendaBootstrapDelete,npcAgendaBootstraps,[this.#npcAgendaBootstrap]);this.#npcAgendaBootstrap=null
      if(this.#npcMovementAssets.length&&this.sourceSpellWorld)npcWorldMovementCanDispose.call(this.sourceSpellWorld)
      for(const row of this.#npcMovementRuntime)assertAuthorityOriginalNpcAnimationPumpCanDispose(row.pump)
      for(const row of this.#npcMovementRuntime)row.pump.dispose()
      for(const row of this.#npcMovementFactories){row.route.dispose();row.planner.dispose()}
      this.npcAnimationPump?.dispose();this.npcAnimationPump=null
      this.npcRunRoute?.dispose();this.npcRunRoute=null
      this.npcRunPlanner?.dispose();this.npcRunPlanner=null
      this.npcRunQueue=null;this.npcRunOptions=null // World owns and disposes its Queue.
      this.retireOriginalFloatingSpeech();this.#floatingSpeechConfig=null
      this.originalSpellCasting?.dispose(); this.originalSpellCasting = null
      this.ownedItemSpellBackend?.dispose(); this.ownedItemSpellBackend = null
      for(const cap of this.#npcPlanningOpen)npcPlanningDispose.call(this,cap)
      for(const token of this.#pcPlanningOpen)pcPlanningServicesDispose.call(this,token)
      for(const token of this.#attackPlanningOpen)attackPlanningDispose.call(this,token)
      this.#npcPlanningFactory=null;this.#npcPlanningSourceOffset=null;this.#actorAnimationSourceAid=null;this.#npcPlanningAiRows=[]
      this.#retireNativeAmmoRuntime()
      this.sourceObjectLocks?.dispose();this.sourceObjectLocks=null
      this.#npcCorpse?.dispose();this.#npcCorpse=null;this.#pcCorpse?.dispose();this.#pcCorpse=null;this.sourceSpellWorld?.dispose();this.#npcDestruction?.dispose();this.#npcDestruction=null;this.#npcDestructionRoles=null; this.sourceSpellWorld = null; this.#npcRouteSourcePolicy = null
      this.#nativeCombatRuntime?.inputs.dispose();this.#nativeCombatRuntime=null
      if(this.#npcEquipment)disposeAuthorityOriginalNpcEquipment(this.#npcEquipment);this.#npcEquipment=null
      this.#npcPickupTransfer=null;this.#npcPickupExecuting=null;this.#npcPickupEffects=new WeakMap()
      for(const metadata of this.#npcEquipmentMetadata.values())metadata.dispose();this.#npcEquipmentMetadata.clear()
      this.#weaponEyeCandyContent?.dispose();this.#weaponEyeCandyContent=null
      this.#damageEyeCandyContent?.dispose();this.#damageEyeCandyContent=null;this.#portalArtContent=null
      for(const content of this.#sourceAttackMotionContents.values())content.dispose();this.#sourceAttackMotionContents.clear()
      for(const metadata of this.#sourceAttackInitialMetadata.values())metadata.dispose();this.#sourceAttackInitialMetadata.clear()
      this.#nativeRunningFatigue?.dispose();this.#nativeRunningFatigue=null;this.#nativeRunningFatigueOwners=null
      this.#nativeNpcDamage?.dispose();this.#nativeNpcDamage=null;this.#nativeNpcDamageOwners=null
      for(const metadata of this.#sourceAttackTargetInitialMetadata.values())metadata.dispose();this.#sourceAttackTargetInitialMetadata.clear();this.#sourceAttackTargetIdentity=null
      this.npcMotionInputs = null; this.npcMotionActor = null
      this.npcMotionSourceBaseline?.dispose(); this.npcMotionSourceBaseline = null
      this.npcMotionContent?.dispose(); this.npcMotionContent = null
      this.npcMotionReader?.dispose(); this.npcMotionReader = null
      for(const row of this.#npcMovementAssets){row.content.dispose();row.reader.dispose()}
      this.#npcMovementRuntime=Object.freeze([]);this.#npcMovementFactories=Object.freeze([]);this.#npcMovementAssets=Object.freeze([]);this.#npcMovementDeclared=Object.freeze([])
      this.actorAnimationInputs = null // World owns and disposes the admitted input services.
      for (const {content, reader} of this.actorAnimationAssets) {if(reader){content.dispose();reader.dispose()}}
      this.actorAnimationAssets = []
      this.originalMapLighting = null
      this.originalSpellAdmission?.dispose(); this.originalSpellAdmission = null
      this.editorSpellSourceBaseline?.dispose(); this.editorSpellSourceBaseline = null
      this.originalSpellRuns?.dispose(); this.originalSpellRuns = null
      // Startup may have constructed a host after stop's first revocation.
      // Revoke that allocation too before releasing the rest of the world.
      this.merchantInventoryHost?.disposeItemSpellSources()
      this.merchantInventoryHost = null
      this.merchantInventoryContent = null
      this.spatialJournal = null
      this.staticReferenceQueries?.dispose(); this.staticReferenceQueries = null
      this.nativeItemDrops = null; this.junkPiles = null; this.goldGroundTransfers = null; this.draftGroundQueries = null; this.nativeContainerInventory = null
      this.sourceGroundOrder?.dispose(); this.sourceGroundOrder = null
      this.initialSpatialOrder?.dispose(); this.initialSpatialOrder = null
      this.editorSpatialOrder?.dispose(); this.editorSpatialOrder = null
      if (this.editorSpatialAcquisition && this.world) disposeEditorAcquisition.call(this.world.entityManager as unknown as Manager, this.editorSpatialAcquisition)
      this.editorSpatialAcquisition = null
      this.ammunition?.dispose(); this.ammunition = null
      this.ammunitionSource?.dispose(); this.ammunitionSource = null
      this.liveReferences?.dispose(); this.liveReferences = null
      this.sourceHistory?.dispose(); this.sourceHistory = null
      this.referenceInitial?.dispose(); this.referenceInitial = null
      this.referenceSourceRows = null
      this.objectDescriptions = null
      this.selectedDetailText = null; this.selectedIcons = null
      let startupError: unknown
      try { this.startingInventoryPending?.rollback() } catch (error) { startupError = error }
      this.startingInventoryPending = null
      if (this.io) await new Promise<void>(resolve => this.io.close(() => resolve()))
      else if (this.httpServer?.listening) await new Promise<void>(resolve => this.httpServer.close(() => resolve()))
      if (this.assetLoader) {
        await Promise.all(this.assetLoader.archives.map(archive => new Promise<void>(resolve => archive.close(() => resolve()))))
        this.assetLoader.archives.length = 0
        this.assetLoader.archiveEntries?.clear()
      }
      this.engine?.events.removeAllListeners()
      this.#followerAi?.dispose();this.#followerAi=null
      for(const asset of this.#followerStandingArt.values()){asset.content.dispose();asset.metadata.dispose()}
      this.#followerStandingArt.clear()
      for (const ai of this.ais.values()) ai.dispose()
      this.ownedSpellLights?.dispose(); this.ownedSpellLights = null
      this.#npcHealingBackend?.dispose();this.#npcHealingBackend=null
      this.#sourcePcScriptDamage?.dispose(); this.#sourcePcScriptDamage = null
      for(const owner of this.#sourceNpcScriptDamage.values())owner.dispose();this.#sourceNpcScriptDamage.clear()
      this.combat?.clear(); this.resources?.clear(); this.vitalsChanged = false; this.publishedItemSpellInventoryContext = null; this.publishedItemSpellActionContext = null
      this.ais.clear(); this.aiDoorServices.clear(); this.maps.clear()
      this.originalPortals = null
      this.npcBirths?.dispose(); this.npcBirths = null
      this.originalNewspapers?.dispose(); this.originalNewspapers = null
      this.writtenAssets?.dispose();this.writtenAssets=null;this.writtenContent=null
      this.calendar?.dispose(); this.calendar = null
      this.originalCampaign?.dispose(); this.originalCampaign = null
      this.originalActorMetadata?.dispose(); this.originalActorMetadata = null
      this.originalNearbyActors?.dispose(); this.originalNearbyActors = null
      this.scripts?.dispose()
      this.scriptEffects = [];this.#itemSpellRetirementPending=false
      this.soundSchemes?.dispose();this.soundSchemes=undefined;this.lastSoundScheme=undefined
      this.doors?.clear()
      this.#corpseInteractions?.clear();this.#corpseInteractions=null
      this.containers?.clear()
      this.originalConversations?.dispose()
      this.merchants?.dispose(); this.merchants = null; this.stockRefresh = null; this.prepareNpcConversations = null
      this.conversations?.clear()
      this.magicTech?.clear()
      this.itemDecay?.dispose()
      this.originalLockContent?.dispose(); this.originalLockContent = null
      this.potionInventory?.dispose()
      this.ownedInventoryGeometry?.dispose()
      this.eyeCandyPool?.clear(); this.eyeCandyPool = null; this.scriptEyeCandy = null; this.spellEyeCandy = null
      this.eyeCandyContent?.dispose(); this.spellEyeCandyContent?.dispose(); this.spellEyeCandyContent = null
      this.itemSpellContent?.dispose(); this.itemSpellContent = null
      this.spellGoalContent?.dispose(); this.spellGoalContent = null
      this.progression?.clear()
      this.equipment?.clear()
      this.itemBirths?.clear(); this.itemBirths = null
      this.projectileBirths?.clear();this.projectileBirths=null
      this.bloodBirths?.clear();this.bloodBirths=null;this.bloodBirthContent=null;this.#bloodAnimationServices=null
      this.containerBirths?.clear(); this.containerBirths = null
      this.nativeItemTransfers = null
      this.namedItemTransfers = null
      this.dialogueItemGifts = null
      this.stockGeneration = null
      this.nativeItemDiagnosticAudience?.clear(); this.nativeItemDiagnosticAudience = null
      this.nativeItemAudiences = new WeakMap()
      this.nativeItemDefinitions = []; this.nativeItemTemplateHashes.clear(); this.nativeFixedTemplateHashes.clear(); this.nativeGoldTemplateHash = null
      this.nativeContainerDiagnosticAudience?.clear(); this.nativeContainerDiagnosticAudience = null
      this.nativeContainerAudiences = new WeakMap(); this.nativeContainerDefinitions = []; this.nativeContainerTemplateHash = null
      this.nativeBloodDiagnosticAudience?.clear(); this.nativeBloodDiagnosticAudience = null
      this.nativeBloodAudiences = new WeakMap(); this.nativeBloodDefinitions = []; this.nativeBloodTemplateHash = null
      this.itemBirthTerrains = null
      this.runtimeReferences?.dispose(); this.runtimeReferences = null
      this.tileScripts?.dispose(); this.tileScripts = null
      this.sectorScripts?.dispose(); this.sectorScripts = null
      this.followerNewSector?.dispose(); this.followerNewSector = null
      this.positionTerrain?.dispose(); this.positionTerrain = null
      this.objectLights?.dispose(); this.objectLights = null
      this.objectLightSeeds?.dispose(); this.objectLightSeeds = null
      this.townmaps?.dispose(); this.townmaps = null
      this.travel?.dispose(); this.travel = null
      this.critterTerrainState?.dispose(); this.critterTerrainState = null
      this.groundReferences?.dispose(); this.groundReferences = null
      this.groundSources = null
      this.gold?.clear(); this.gold = null
      this.#npcHealingGrid=null
      this.#nativeTargetGoldGrid=null;this.#nativeTargetGoldBootstrap=false
      if(this.#npcHealingSource){this.#npcHealingSource.animation.dispose();this.#npcHealingSource.metadata.dispose();this.#npcHealingSource=null}
      this.itemTransactions = null; this.inventoryRecipeContent = null; this.ammoBirthContent = null; this.projectileArtContent=null; this.containerBirthContent = null; this.inventoryRecipePrototypes = null; this.merchantBuyContent = null
      this.groundOrder?.dispose(); this.groundOrder = null
      this.ownership?.clear()
      this.itemDisplay = null
      const manager=this.world?.entityManager
      if(manager){if(typeof manager.clearEntities==='function')manager.clearEntities();else(manager.entities as Map<string,AuthorityEntity>).clear()}
      this.world?.entityManager.dynamicEntities.clear()
      if (globals.AGate === this.core) {
        if (this.previousAGate === undefined) delete globals.AGate
        else globals.AGate = this.previousAGate
        if (this.previousLog === undefined) delete globals.lll
        else globals.lll = this.previousLog
        if (this.previousErrorLog === undefined) delete globals.lle
        else globals.lle = this.previousErrorLog
      }
      if (startupError) throw startupError
    })()
  }
}

export function createAuthorityServer(options: AuthorityOptions) {
  return new AuthorityServer(options)
}

const assertNpcRouteSourceServerPolicy=AuthorityServer.prototype.assertNpcRouteSourceServerPolicy
const npcScriptMovementOwners=AuthorityServer.prototype.readNpcScriptMovementOwners
/** Captured entry point for the original-script adapter; no supplied provider. */
export function readAuthorityOriginalNpcScriptMovementOwners(server:AuthorityServer):AuthorityOriginalNpcScriptMovementOwners {
  return npcScriptMovementOwners.call(server)
}
/** Deferred captured intrinsic: no Server prototype is read by an importer. */
export function assertAuthorityOriginalNpcRouteSourceServerPolicy(server:AuthorityServer,world:AuthorityOriginalSpellWorld,expected:import('./AuthorityOriginalSpellWorld').AuthorityOriginalNpcRouteBindings):Readonly<{profile:'fresh-source-finite-scenery-goals-muted-v1';identity:string;soundPresentation:'server-muted-v1'}> {
  return assertNpcRouteSourceServerPolicy.call(server,world,expected)
}

// Inert declaration wrappers are safe for the Server -> World -> Route -> Server
// import cycle. No caller reads AuthorityServer.prototype during evaluation.
const npcPlanningCapture=AuthorityServer.prototype.captureNpcPlanningServices,npcPlanningAssert=AuthorityServer.prototype.assertNpcPlanningServices,
  npcPlanningRead=AuthorityServer.prototype.readNpcPlanningServices,npcPlanningDispose=AuthorityServer.prototype.disposeNpcPlanningServices,
  npcPlanningScreenOffset=Object.getOwnPropertyDescriptor(AuthorityServer.prototype,'sourceScreenOffset')!.value,
  npcPlanningPcOwnerGetter=Object.getOwnPropertyDescriptor(AuthorityServer.prototype,'pcMotionOwner')!.get!,
  npcPlanningNpcOwnerGetter=Object.getOwnPropertyDescriptor(AuthorityServer.prototype,'npcMotionOwner')!.get!
export function captureAuthorityServerNpcPlanningServices(server:AuthorityServer,route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):AuthorityServerNpcPlanningServices{return npcPlanningCapture.call(server,route,expected)}
export function assertAuthorityServerNpcPlanningServices(server:AuthorityServer,cap:AuthorityServerNpcPlanningServices,route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):void{npcPlanningAssert.call(server,cap,route,expected)}
export function readAuthorityServerNpcPlanningServices(server:AuthorityServer,cap:AuthorityServerNpcPlanningServices,route:AuthorityOriginalNpcRouteWorld,expected:AuthorityOriginalNpcRouteWorldOptions):AuthorityServerNpcPlanningServiceOwners{return npcPlanningRead.call(server,cap,route,expected)}
export function disposeAuthorityServerNpcPlanningServices(server:AuthorityServer,cap:AuthorityServerNpcPlanningServices):void{npcPlanningDispose.call(server,cap)}

/** Factory-attested Source roles; returned identity fields grant no mutation. */
export interface AuthorityOriginalSpeechFacingOwners {
  readonly world:AuthorityOriginalSpellWorld
  readonly manager:Manager
  readonly maps:ReadonlyMap<string,AuthorityMap>
  readonly map:AuthorityMap
  readonly player:AuthorityEntity
  readonly scripts:AuthorityScripts
  readonly resources:AuthorityResources
  readonly references:AuthorityRuntimeReferences
  readonly social:OriginalConversationState
  readonly admission:AuthorityEditorSpellAdmissionWorld
  readonly casting:AuthorityOriginalSpellCasting
  readonly pool:AuthorityEyeCandyPool
  /** Actual factory content and query owners; no floating-speech activation. */
  readonly content:OriginalConversationContent
  readonly nearby:AuthorityOriginalNearbyActors
  readonly ground:AuthoritySourceGroundOrder
}
/** Minimal actual post-startup Source roles; no speech profile or action grant. */
export interface AuthorityOriginalSourceAttackFactoryOwners {
  readonly world:AuthorityOriginalSpellWorld
  readonly manager:Manager
  readonly maps:ReadonlyMap<string,AuthorityMap>
  readonly map:AuthorityMap
  readonly player:AuthorityEntity
  readonly scripts:AuthorityScripts
  readonly resources:AuthorityResources
  readonly references:AuthorityRuntimeReferences
  readonly casting:AuthorityOriginalSpellCasting
  readonly pool:AuthorityEyeCandyPool
  readonly ground:AuthoritySourceGroundOrder
  readonly spatial:AuthoritySpatialJournal
  readonly admission:AuthoritySpellAdmissionWorld|AuthorityOriginalSelfSpellAdmissionWorld
  readonly doors:DoorInteractions
}
const sourceAttackFactoryApply=Reflect.apply,sourceAttackFactoryRead=AuthorityServer.prototype.readSourceAttackFactoryOwners
const timedSpellAssertOwner=AuthorityServer.prototype.assertTimedSpellComponentOwner,timedSpellAssertRun=AuthorityServer.prototype.assertTimedSpellComponentRun,timedSpellStage=AuthorityServer.prototype.stageTimedSpellComponent,
  timedSpellReadRun=AuthorityOriginalSpellRuns.prototype.readStagedRun,
  timedSpellAddEffect=AuthorityOriginalExpertiseEffects.prototype.add,timedSpellRemoveEffect=AuthorityOriginalExpertiseEffects.prototype.remove,
  timedSpellHealFatigue=AuthorityResources.prototype.healFatigue,timedSpellHealHp=AuthorityResources.prototype.healHp
const timedSpellAssertEffects:typeof AuthorityOriginalExpertiseEffects.assertResources=AuthorityOriginalExpertiseEffects.assertResources
export function assertAuthorityOriginalTimedSpellComponentOwner(server:AuthorityServer,backend:AuthorityOriginalItemSpellBackend):void {timedSpellAssertOwner.call(server,backend)}
export function assertAuthorityOriginalTimedSpellComponentRun(server:AuthorityServer,...args:Parameters<AuthorityServer['assertTimedSpellComponentRun']>):void {sourceAttackFactoryApply(timedSpellAssertRun,server,args)}
export function stageAuthorityOriginalTimedSpellComponent(server:AuthorityServer,...args:Parameters<AuthorityServer['stageTimedSpellComponent']>):void {sourceAttackFactoryApply(timedSpellStage,server,args)}
export function readAuthorityOriginalSourceAttackFactoryOwners(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityOriginalSourceAttackFactoryOwners&{readonly ai:AuthorityAi} {return sourceAttackFactoryApply(sourceAttackFactoryRead,server,[world,actor])}
const sourcePcDamageBinding=AuthoritySourcePcScriptDamage.prototype.assertBinding,sourcePcCombatDamageRead=AuthorityServer.prototype.readSourcePcCombatDamageCoordinator
const sourcePcFatigueRecover=AuthoritySourcePcScriptDamage.prototype.recoverFatigue
const sourceNpcFatigueRecover=AuthoritySourceNpcScriptDamage.prototype.recoverFatigue,sourceNpcDamage=AuthoritySourceNpcScriptDamage.prototype.damage,sourceNpcInitialize=AuthoritySourceNpcScriptDamage.prototype.initialize,
  sourceNpcHealHp=AuthoritySourceNpcScriptDamage.prototype.healHp,sourceNpcRestingRecover=AuthoritySourceNpcScriptDamage.prototype.recoverResting,
  sourceNpcOwners=AuthorityServer.prototype.readSourceNpcScriptDamageOwners
export function readAuthoritySourceNpcScriptDamageOwners(server:AuthorityServer,actor:AuthorityEntity,coordinator?:unknown):AuthoritySourceNpcDamageOwners {return sourceAttackFactoryApply(sourceNpcOwners,server,[actor,coordinator])}
const nativeNpcDamageOwnersRead=AuthorityServer.prototype.readNativeNpcDamageOwners,nativeNpcDamageCoordinatorRead=AuthorityServer.prototype.readNativeNpcDamageCoordinator,
  nativeNpcDamageInitialize=AuthorityNativeNpcDamage.prototype.initialize,nativeNpcFatigueRecover=AuthorityNativeNpcDamage.prototype.recoverFatigue,nativeNpcRestingRecover=AuthorityNativeNpcDamage.prototype.recoverResting
export function readAuthorityNativeNpcDamageOwners(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,coordinator?:unknown):AuthorityNativeNpcDamageOwners {
  return sourceAttackFactoryApply(nativeNpcDamageOwnersRead,server,[world,actor,coordinator])
}
export function readAuthorityNativeNpcDamageCoordinator(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityNativeNpcDamage {
  return sourceAttackFactoryApply(nativeNpcDamageCoordinatorRead,server,[world,actor])
}
export function readAuthoritySourcePcCombatDamageCoordinator(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthoritySourcePcScriptDamage {return sourceAttackFactoryApply(sourcePcCombatDamageRead,server,[world,actor])}
const sourceAttackSoundPolicy=AuthorityServer.prototype.readSourceAttackSoundPolicy
export function readAuthorityOriginalSourceAttackSoundPolicy(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):'server-muted-v1' {return sourceAttackFactoryApply(sourceAttackSoundPolicy,server,[world,actor])}

const readSpeechFacingOwners=AuthorityServer.prototype.readSpeechFacingOwners
export function readAuthorityOriginalSpeechFacingOwners(server:AuthorityServer):AuthorityOriginalSpeechFacingOwners&{readonly ai:AuthorityAi} {return readSpeechFacingOwners.call(server)}

const npcMovementScriptApply=Reflect.apply,npcMovementScriptLegacyOwnersRead=AuthorityServer.prototype.readNpcScriptMovementOwners,npcMovementScriptRootRead=AuthorityServer.prototype.readNpcScriptMovementRoot,npcMovementScriptResolve=AuthorityServer.prototype.resolveNpcScriptMovementOwners
export function readAuthorityOriginalNpcScriptMovementRoot(server:AuthorityServer):AuthorityOriginalNpcScriptMovementRoot {return npcMovementScriptApply(npcMovementScriptRootRead,server,[]) as AuthorityOriginalNpcScriptMovementRoot}
export function resolveAuthorityOriginalNpcScriptMovementOwners(server:AuthorityServer,root:AuthorityOriginalNpcScriptMovementRoot,targetId:string):AuthorityOriginalNpcScriptMovementOwners|null {return npcMovementScriptApply(npcMovementScriptResolve,server,[root,targetId]) as AuthorityOriginalNpcScriptMovementOwners|null}

const sourceAttackInitialMetadataRead=AuthorityServer.prototype.readSourceAttackInitialMetadata
const sourceAttackTargetMetadataRead=AuthorityServer.prototype.readSourceAttackTargetMetadata
const sourceAttackTargetMetadataFind=AuthorityServer.prototype.findSourceAttackTargetMetadata
const nativeTargetRecoveryBindingsRead=AuthorityServer.prototype.readNativeTargetRecoveryBindings
const nativeActorEquipmentBindingsRead=AuthorityServer.prototype.readNativeActorEquipmentBindings
export function readAuthorityNativeActorEquipmentBindings(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,draft:ScriptTransactionDraft):ReturnType<AuthorityServer['readNativeActorEquipmentBindings']> {return Reflect.apply(nativeActorEquipmentBindingsRead,server,[world,actor,draft])}
export function readAuthorityNativeTargetRecoveryBindings(server:AuthorityServer,world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity,draft:ScriptTransactionDraft):ReturnType<AuthorityServer['readNativeTargetRecoveryBindings']> {return Reflect.apply(nativeTargetRecoveryBindingsRead,server,[world,attacker,target,draft])}
const nativeCombatOwnersRead=AuthorityServer.prototype.nativeCombatOwners
export function readAuthorityServerNativeCombatOwners(server:AuthorityServer,world:AuthorityOriginalSpellWorld):NativeCombatRuntime {return Reflect.apply(nativeCombatOwnersRead,server,[world])}
export function readAuthorityOriginalSourceAttackInitialMetadata(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalNpcEquipmentContent {return Reflect.apply(sourceAttackInitialMetadataRead,server,[world,actor])}
const followerTurnFactoryRead=AuthorityServer.prototype.readFollowerTurnFactory
export function readAuthorityOriginalFollowerTurnFactory(...args:[AuthorityServer,...Parameters<AuthorityServer['readFollowerTurnFactory']>]):ReturnType<AuthorityServer['readFollowerTurnFactory']>{const [server,...rest]=args;return Reflect.apply(followerTurnFactoryRead,server,rest)}
export function readAuthorityOriginalSourceAttackTargetMetadata(server:AuthorityServer,world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity):OriginalNpcEquipmentContent {return Reflect.apply(sourceAttackTargetMetadataRead,server,[world,attacker,target])}
export function findAuthorityOriginalSourceAttackTargetMetadata(server:AuthorityServer,world:AuthorityOriginalSpellWorld,attacker:AuthorityEntity,target:AuthorityEntity):OriginalNpcEquipmentContent|null {return Reflect.apply(sourceAttackTargetMetadataFind,server,[world,attacker,target])}

const npcEquipmentContextRead=AuthorityServer.prototype.readNpcEquipmentServerContext
export function readAuthorityOriginalNpcEquipmentServerContext(server:AuthorityServer,owner:AuthorityOriginalNpcEquipment|null):AuthorityOriginalNpcEquipmentServerContext {return Reflect.apply(npcEquipmentContextRead,server,[owner])}

const npcEquipmentStage=AuthorityServer.prototype.stageNpcEquipment
export function stageAuthorityOriginalNpcEquipment(server:AuthorityServer,actorId:string,draft:ScriptTransactionDraft):boolean {return Reflect.apply(npcEquipmentStage,server,[actorId,draft])}

export interface AuthorityOriginalNpcAgendaScriptsBootstrapView {readonly map:AuthorityMap;readonly player:AuthorityEntity;readonly rows:readonly Readonly<{actor:AuthorityEntity;metadata:OriginalNpcEquipmentContent}>[]}
const SOURCE_NPC_AGENDA_RUNTIME_POLICY=Object.freeze({profile:'source-npc-unimported-realtime-default-ai-v1' as const,defaultAiEnabled:true as const,combatActive:false as const}),npcAgendaCombatSnapshot=AuthorityCombat.prototype.snapshot,npcAgendaDescriptor=Object.getOwnPropertyDescriptor
const npcAgendaWeakMap=WeakMap,npcAgendaWeakRef=WeakRef,npcAgendaBootstrapGet=WeakMap.prototype.get,npcAgendaBootstrapSet=WeakMap.prototype.set,npcAgendaBootstrapDelete=WeakMap.prototype.delete,npcAgendaDeref=WeakRef.prototype.deref,
 npcAgendaBootstraps=new npcAgendaWeakMap<object,WeakRef<AuthorityServer>>(),npcAgendaBootstrapRead=AuthorityServer.prototype.readNpcAgendaScriptsBootstrap,
 npcAgendaContextRead=AuthorityServer.prototype.readNpcAgendaServerContext,npcAgendaSnapshotRead=AuthorityServer.prototype.snapshotNpcAgenda,
 npcAgendaDuePrepare=AuthorityServer.prototype.prepareNpcAgendaDueCallback,npcAgendaDiagnosticsRead=AuthorityServer.prototype.readNpcAgendaDiagnostics
export function readAuthorityOriginalNpcAgendaScriptsBootstrap(token:object,map:AuthorityMap,player:AuthorityEntity):AuthorityOriginalNpcAgendaScriptsBootstrapView {
 const ref=Reflect.apply(npcAgendaBootstrapGet,npcAgendaBootstraps,[token]) as WeakRef<AuthorityServer>|undefined,server=ref?Reflect.apply(npcAgendaDeref,ref,[]) as AuthorityServer|undefined:undefined;if(!server)throw new Error('Not an actual Source agenda startup token')
 return Reflect.apply(npcAgendaBootstrapRead,server,[token,map,player])
}
export function readAuthorityOriginalNpcAgendaServerContext(server:AuthorityServer,owner:AuthorityOriginalNpcAgenda|null):AuthorityOriginalNpcAgendaServerContext {return Reflect.apply(npcAgendaContextRead,server,[owner])}
export function snapshotAuthorityOriginalNpcAgendaServer(server:AuthorityServer):AuthorityOriginalNpcAgendaSnapshot|null {return Reflect.apply(npcAgendaSnapshotRead,server,[])}
export function prepareAuthorityOriginalNpcAgendaServerDueCallback(server:AuthorityServer,id:string):PreparedScriptTransaction|null {return Reflect.apply(npcAgendaDuePrepare,server,[id])}

export function readAuthorityOriginalNpcAgendaServerDiagnostics(server:AuthorityServer):AuthorityOriginalNpcAgendaHostDiagnostics|null {return npcMovementScriptApply(npcAgendaDiagnosticsRead,server,[])}

const npcPickupEffectPerform=AuthorityServer.prototype.performNpcPickupEffect
/** Only the genuine Equipment owner plus a live Queue callback permit can enter. */
export function performAuthorityOriginalNpcPickupEffect(server:AuthorityServer,equipment:AuthorityOriginalNpcEquipment,queue:AuthorityOriginalNpcRunQueue,permit:AuthorityOriginalNpcPickupEffect,draft:ScriptTransactionDraft):0|1 {
 return Reflect.apply(npcPickupEffectPerform,server,[equipment,queue,permit,draft])
}

const npcRouteRevisionDiagnosticsRead=AuthorityServer.prototype.readNpcRouteRevisionDiagnostics
export function readAuthorityServerNpcRouteRevisionDiagnostics(server:AuthorityServer):AuthorityNpcRouteRevisionDiagnostics {return npcRouteDiagApply(npcRouteRevisionDiagnosticsRead,server,[])}

const ammoNativeApply=Reflect.apply,ammoNativeServerOwners=AuthorityServer.prototype.readAmmoNativeServerOwners,ammoNativeRecipient=AuthorityServer.prototype.assertAmmoNativeRecipient,ammoNativeServerMetadata=AuthorityServer.prototype.assertAmmoNativeServerMetadata,ammoNativeWorldShared=AuthorityOriginalSpellWorld.prototype.usesSharedAnimationScheduler,ammoNativeBackend=Object.getOwnPropertyDescriptor(AuthorityOriginalSpellWorld.prototype,'backend')!.get!,ammoNativeJournalDrain=AuthorityOriginalInventoryPresentation.prototype.drain,ammoNativeDiscardPrepared=ScriptEngine.prototype.discardPreparedTransactions
export function readAuthorityAmmoNativeServerOwners(server:AuthorityServer,token:AuthorityAmmoNativeServerContext,service?:AuthorityOriginalAmmunitionNative):AuthorityAmmoNativeServerOwners {return ammoNativeApply(ammoNativeServerOwners,server,[token,service])}
export function assertAuthorityAmmoNativeRecipient(server:AuthorityServer,token:AuthorityAmmoNativeServerContext,service:AuthorityOriginalAmmunitionNative,actor:AuthorityEntity):void {ammoNativeApply(ammoNativeRecipient,server,[token,service,actor])}
export function assertAuthorityAmmoNativeServerMetadata(server:AuthorityServer,token:AuthorityAmmoNativeServerContext,service:AuthorityOriginalAmmunitionNative,expected:AuthorityAmmoNativeServerOwners):void {ammoNativeApply(ammoNativeServerMetadata,server,[token,service,expected])}

const sourceAttackFactoryMetadata=AuthorityServer.prototype.assertSourceAttackFactoryMetadata
const sourceProjectileBirthOwnerRead=AuthorityServer.prototype.readSourceProjectileBirthOwner
export function readAuthorityOriginalSourceProjectileBirthOwner(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityProjectileBirths|null {return sourceAttackFactoryApply(sourceProjectileBirthOwnerRead,server,[world,actor])}
/** Final identity/lifetime only; no Source/Reference/AI supplier or verdict. */
export function assertAuthorityOriginalSourceAttackFactoryMetadata(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):void {sourceAttackFactoryApply(sourceAttackFactoryMetadata,server,[world,actor])}

const sourceAttackWeaponContentRead=AuthorityServer.prototype.readSourceAttackWeaponEyeCandyContent
export function readAuthorityOriginalSourceWeaponEyeCandyContent(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalWeaponEyeCandyContent|null {return Reflect.apply(sourceAttackWeaponContentRead,server,[world,actor])}
const sourceAttackDamageContentRead=AuthorityServer.prototype.readSourceAttackDamageEyeCandyContent
export function readAuthorityOriginalSourceDamageEyeCandyContent(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalAnimEyeCandyContent|null {return sourceAttackFactoryApply(sourceAttackDamageContentRead,server,[world,actor])}

const sourceAttackInitialMotionContentRead=AuthorityServer.prototype.readSourceAttackInitialMotionContent
export function readAuthorityOriginalSourceAttackInitialMotionContent(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalSourceAttackMotionContent|null {return Reflect.apply(sourceAttackInitialMotionContentRead,server,[world,actor])}

// Defining methods are captured once; service operations never dispatch a
// supplied override. Native imports are lazy to preserve the startup cycle.
const attackPlanningCapture=AuthorityServer.prototype.captureAttackPlanningServices,attackPlanningAssert=AuthorityServer.prototype.assertAttackPlanningServices,
 attackPlanningScenery=AuthorityServer.prototype.assertAttackPlanningSceneryGoalPolicy,attackPlanningRead=AuthorityServer.prototype.readAttackPlanningServices,attackPlanningDispose=AuthorityServer.prototype.disposeAttackPlanningServices,
 attackPlanningCount=AuthorityServer.prototype.attackPlanningServiceCount
let attackPlanningNative:Readonly<Pick<typeof import('./AuthorityOriginalAttackNative'),'readAuthorityOriginalAttackNativeBindings'|'readAuthorityOriginalAttackNativeActivePlanning'|'readAuthorityOriginalAttackNativePlanningActorState'|'assertAuthorityOriginalAttackNativePlanningActorState'|'readAuthorityOriginalAttackNativeCrossingPlanningClaim'>>|undefined
function attackPlanningNativeRoutes(){if(!attackPlanningNative){const m=require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative');attackPlanningNative=npcPlanningFreeze({readAuthorityOriginalAttackNativeBindings:m.readAuthorityOriginalAttackNativeBindings,readAuthorityOriginalAttackNativeActivePlanning:m.readAuthorityOriginalAttackNativeActivePlanning,readAuthorityOriginalAttackNativePlanningActorState:m.readAuthorityOriginalAttackNativePlanningActorState,assertAuthorityOriginalAttackNativePlanningActorState:m.assertAuthorityOriginalAttackNativePlanningActorState,readAuthorityOriginalAttackNativeCrossingPlanningClaim:m.readAuthorityOriginalAttackNativeCrossingPlanningClaim})}return attackPlanningNative}
export function captureAuthorityServerAttackPlanningServices(server:AuthorityServer,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft):AuthorityServerAttackPlanningServices{return sourceAttackFactoryApply(attackPlanningCapture,server,[native,capture,draft])}
export function assertAuthorityServerAttackPlanningServices(server:AuthorityServer,token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'pre-motion'|'outer-undo'):void {sourceAttackFactoryApply(attackPlanningAssert,server,[token,native,capture,draft,phase])}
export function assertAuthorityServerAttackPlanningSceneryGoalPolicy(server:AuthorityServer,token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'pre-motion'|'outer-undo'):void {sourceAttackFactoryApply(attackPlanningScenery,server,[token,native,capture,draft,phase])}
export function readAuthorityServerAttackPlanningServices(server:AuthorityServer,token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft):AuthorityServerAttackPlanningOwners{return sourceAttackFactoryApply(attackPlanningRead,server,[token,native,capture,draft])}
export function disposeAuthorityServerAttackPlanningServices(server:AuthorityServer,token:AuthorityServerAttackPlanningServices):void {sourceAttackFactoryApply(attackPlanningDispose,server,[token])}
export function readAuthorityServerAttackPlanningServiceCount(server:AuthorityServer):number {return sourceAttackFactoryApply(attackPlanningCount,server,[])}

const attackCrossingRefresh=AuthorityServer.prototype.captureAttackCrossingRefresh,attackTileUseCapture=AuthorityTileScripts.prototype.captureNativeUse
export function captureAuthorityServerAttackCrossingRefresh(server:AuthorityServer,token:AuthorityServerAttackPlanningServices,native:AuthorityOriginalAttackNative,capture:AuthorityOriginalAttackPlanningCapture,draft:ScriptTransactionDraft,phase:'check'|'refresh',callback:import('./AuthorityOriginalAttackPayload').AuthorityOriginalAttackCallback):void {sourceAttackFactoryApply(attackCrossingRefresh,server,[token,native,capture,draft,phase,callback])}

const sourceAttackInitialTerrainRead=AuthorityServer.prototype.readSourceAttackInitialTerrain
export function readAuthorityOriginalSourceAttackInitialTerrain(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):ReturnType<AuthorityServer['readSourceAttackInitialTerrain']>{return sourceAttackFactoryApply(sourceAttackInitialTerrainRead,server,[world,actor])}

const nativeRunningFatigueOwnersRead=AuthorityServer.prototype.readNativeRunningFatigueOwners,nativeRunningFatigueCoordinatorRead=AuthorityServer.prototype.readNativeRunningFatigueCoordinator,
  nativeRunningFatigueInitialize=AuthorityNativeRunningFatigue.prototype.initialize,nativeRunningFatigueRecover=AuthorityNativeRunningFatigue.prototype.recover,nativeRunningRestingRecover=AuthorityNativeRunningFatigue.prototype.recoverResting
export function readAuthorityNativeRunningFatigueOwners(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity,coordinator?:unknown):AuthorityNativeRunningFatigueOwners {return sourceAttackFactoryApply(nativeRunningFatigueOwnersRead,server,[world,actor,coordinator])}
export function readAuthorityNativeRunningFatigueCoordinator(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):AuthorityNativeRunningFatigue {return sourceAttackFactoryApply(nativeRunningFatigueCoordinatorRead,server,[world,actor])}

const sourcePortalArtContentRead=AuthorityServer.prototype.readSourcePortalArtContent
export function readAuthorityOriginalSourcePortalArtContent(server:AuthorityServer,world:AuthorityOriginalSpellWorld,actor:AuthorityEntity):OriginalPortalArtContent|null {return Reflect.apply(sourcePortalArtContentRead,server,[world,actor])}

const pcPlanningServicesCapture=AuthorityServer.prototype.capturePcPlanningServices,pcPlanningServicesAssert=AuthorityServer.prototype.assertPcPlanningServices,pcPlanningServicesRead=AuthorityServer.prototype.readPcPlanningServices,pcPlanningServicesDispose=AuthorityServer.prototype.disposePcPlanningServices,pcPlanningServicesCount=AuthorityServer.prototype.pcPlanningServiceCount
const pcCrossingCapture=AuthorityServer.prototype.capturePcCrossing,pcTileUseCapture=AuthorityTileScripts.prototype.capturePcNativeUse
const pcCenterPerform=AuthorityServer.prototype.performPcCenter,pcCenterQueriesAssert=AuthorityServer.prototype.assertPcCenterQueries,
  pcCenterGroundRows=AuthoritySourceGroundOrder.prototype.queryLoadedRows,pcCenterResolve=AuthorityRuntimeReferences.prototype.resolve
export function performAuthorityServerPcCenter(server:AuthorityServer,...args:Parameters<AuthorityServer['performPcCenter']>):ReturnType<AuthorityServer['performPcCenter']> {return sourceAttackFactoryApply(pcCenterPerform,server,args)}
export function assertAuthorityServerPcCenterQueries(server:AuthorityServer,...args:Parameters<AuthorityServer['assertPcCenterQueries']>):void {sourceAttackFactoryApply(pcCenterQueriesAssert,server,args)}
export function captureAuthorityServerPcCrossing(server:AuthorityServer,...args:Parameters<AuthorityServer['capturePcCrossing']>):void {sourceAttackFactoryApply(pcCrossingCapture,server,args)}
export function captureAuthorityServerPcPlanningServices(server:AuthorityServer,...args:Parameters<AuthorityServer['capturePcPlanningServices']>):AuthorityServerPcPlanningServices {return sourceAttackFactoryApply(pcPlanningServicesCapture,server,args)}
export function assertAuthorityServerPcPlanningServices(server:AuthorityServer,...args:Parameters<AuthorityServer['assertPcPlanningServices']>):void {sourceAttackFactoryApply(pcPlanningServicesAssert,server,args)}
export function readAuthorityServerPcPlanningServices(server:AuthorityServer,...args:Parameters<AuthorityServer['readPcPlanningServices']>):AuthorityServerPcPlanningOwners {return sourceAttackFactoryApply(pcPlanningServicesRead,server,args)}
export function disposeAuthorityServerPcPlanningServices(server:AuthorityServer,cap:AuthorityServerPcPlanningServices):void {sourceAttackFactoryApply(pcPlanningServicesDispose,server,[cap])}
export function readAuthorityServerPcPlanningServiceCount(server:AuthorityServer):number {return sourceAttackFactoryApply(pcPlanningServicesCount,server,[])}

const pcPlanningSceneryAssert=AuthorityServer.prototype.assertPcPlanningSceneryGoalPolicy
export function assertAuthorityServerPcPlanningSceneryGoalPolicy(server:AuthorityServer,...args:Parameters<AuthorityServer['assertPcPlanningSceneryGoalPolicy']>):void {sourceAttackFactoryApply(pcPlanningSceneryAssert,server,args)}

const pcServicesEngineCapture=ScriptEngine.prototype.captureNativePlanningState,pcServicesEngineAssert=ScriptEngine.prototype.assertNativePlanningState,pcServicesEngineTransactionAssert=ScriptEngine.prototype.assertNativePlanningTransactionState,pcServicesEngineRelease=ScriptEngine.prototype.releaseNativePlanningState
const pcItemSkillRead=AuthorityServer.prototype.pcItemSkillServices
export function readAuthorityServerPcItemSkillServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcItemSkillServices']>):ReturnType<AuthorityServer['pcItemSkillServices']>{return sourceAttackFactoryApply(pcItemSkillRead,server,args)}
const pcCombatModeServicesRead=AuthorityServer.prototype.pcCombatModeServices
export function readAuthorityServerPcCombatModeServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcCombatModeServices']>):ReturnType<AuthorityServer['pcCombatModeServices']>{return sourceAttackFactoryApply(pcCombatModeServicesRead,server,args)}

const bloodAnimationOwnerBindings=AuthorityBloodBirths.prototype.assertBindings,bloodAnimationServicesRead=AuthorityServer.prototype.readBloodAnimationServices
export function readAuthorityOriginalBloodAnimationServices(server:AuthorityServer,world:AuthorityOriginalSpellWorld):AuthorityOriginalBloodAnimationServices{return Reflect.apply(bloodAnimationServicesRead,server,[world])}
const pcDeathRestoreRequest=AuthorityServer.prototype.nativePcDeathResourceRestore
export function readAuthorityServerPcDeathResourceRestore(server:AuthorityServer,...args:Parameters<AuthorityServer['nativePcDeathResourceRestore']>):OriginalPcDeathCheckpoint{return sourceAttackFactoryApply(pcDeathRestoreRequest,server,args)}

const pcCorpseFactoryRead=AuthorityServer.prototype.pcCorpseFactory,pcCorpseServicesRead=AuthorityServer.prototype.pcCorpseServices,pcCorpseOwnerRead=AuthorityServer.prototype.pcCorpseOwner
export function readAuthorityPcCorpseFactory(server:AuthorityServer,token:object):AuthorityPcCorpseServices{return Reflect.apply(pcCorpseFactoryRead,server,[token])}
export function readAuthorityPcCorpseServices(server:AuthorityServer,owner:AuthorityOriginalPcCorpse):AuthorityPcCorpseServices{return Reflect.apply(pcCorpseServicesRead,server,[owner])}
export function readAuthorityPcCorpseOwner(server:AuthorityServer,world:AuthorityOriginalSpellWorld):AuthorityOriginalPcCorpse|null{return Reflect.apply(pcCorpseOwnerRead,server,[world])}

const pcCorpseRestoreAssert=AuthorityServer.prototype.pcCorpseRestoreRequest
export function assertAuthorityPcCorpseRestore(server:AuthorityServer,owner:AuthorityOriginalPcCorpse,raw:unknown,death:OriginalPcDeathCheckpoint|null,resources:PreparedAuthorityResources):void{return Reflect.apply(pcCorpseRestoreAssert,server,[owner,raw,death,resources])}

const npcDeathRestoreRequest=AuthorityServer.prototype.nativeNpcDeathResourceRestore
export function readAuthorityServerNpcDeathResourceRestore(server:AuthorityServer,...args:Parameters<AuthorityServer["nativeNpcDeathResourceRestore"]>):ReturnType<AuthorityServer["nativeNpcDeathResourceRestore"]>{return sourceAttackFactoryApply(npcDeathRestoreRequest,server,args)}

const npcCorpseFactoryRead=AuthorityServer.prototype.npcCorpseFactory,npcCorpseServicesRead=AuthorityServer.prototype.npcCorpseServices,npcCorpseOwnerRead=AuthorityServer.prototype.npcCorpseOwner,npcCorpseRestoreAssert=AuthorityServer.prototype.npcCorpseRestoreRequest,npcCorpseAiAssert=AuthorityServer.prototype.assertNpcCorpseAiEventsAbsent
export function readAuthorityNpcCorpseFactory(server:AuthorityServer,token:object):AuthorityNpcCorpseServices{return Reflect.apply(npcCorpseFactoryRead,server,[token])}
export function readAuthorityNpcCorpseServices(server:AuthorityServer,owner:AuthorityOriginalNpcCorpse):AuthorityNpcCorpseServices{return Reflect.apply(npcCorpseServicesRead,server,[owner])}
export function readAuthorityNpcCorpseOwner(server:AuthorityServer,world:AuthorityOriginalSpellWorld):AuthorityOriginalNpcCorpse|null{return Reflect.apply(npcCorpseOwnerRead,server,[world])}
export function assertAuthorityNpcCorpseRestore(server:AuthorityServer,owner:AuthorityOriginalNpcCorpse,raw:unknown,death:OriginalNpcDeathCheckpoint|null,resources:PreparedAuthorityResources):void{Reflect.apply(npcCorpseRestoreAssert,server,[owner,raw,death,resources])}
export function assertAuthorityNpcCorpseAiEventsAbsent(server:AuthorityServer,world:AuthorityOriginalSpellWorld,owner:AuthorityOriginalNpcCorpse,draft:ScriptTransactionDraft):void{Reflect.apply(npcCorpseAiAssert,server,[world,owner,draft])}
const nativeNpcInventoryChanged=AuthorityOriginalInventoryEffects.prototype.inventoryChanged
const nativeTargetHeldGold=AuthorityServer.prototype.readNativeTargetHeldGold
export function readAuthorityNativeTargetHeldGold(server:AuthorityServer,...args:Parameters<AuthorityServer['readNativeTargetHeldGold']>):void{Reflect.apply(nativeTargetHeldGold,server,args)}
const nativeTargetOrdinaryHeldWeight=AuthorityServer.prototype.readNativeTargetOrdinaryHeldWeight
export function readAuthorityNativeTargetOrdinaryHeldWeight(server:AuthorityServer,...args:Parameters<AuthorityServer['readNativeTargetOrdinaryHeldWeight']>):number{return Reflect.apply(nativeTargetOrdinaryHeldWeight,server,args)}

const corpseInteractionFactory=AuthorityServer.prototype.corpseInteractionFactory,corpseInteractionServices=AuthorityServer.prototype.corpseInteractionServices
export function readAuthorityCorpseInteractionFactory(server:AuthorityServer,token:object):CorpseInteractionServices{return Reflect.apply(corpseInteractionFactory,server,[token])}
export function readAuthorityCorpseInteractionServices(server:AuthorityServer,owner:CorpseInteractions):CorpseInteractionServices{return Reflect.apply(corpseInteractionServices,server,[owner])}

const pcAttackRequestServices=AuthorityServer.prototype.pcAttackRequestServices
export function readAuthorityServerPcAttackRequestServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcAttackRequestServices']>):ReturnType<AuthorityServer['pcAttackRequestServices']>{return sourceAttackFactoryApply(pcAttackRequestServices,server,args)}
const pcCombatIntentionServicesRead=AuthorityServer.prototype.pcCombatIntentionServices
export function readAuthorityServerPcCombatIntentionServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcCombatIntentionServices']>):ReturnType<AuthorityServer['pcCombatIntentionServices']>{return sourceAttackFactoryApply(pcCombatIntentionServicesRead,server,args)}

const pcStrikeServices=AuthorityServer.prototype.pcStrikeServices
const nativeDialogueVicinityServices=AuthorityServer.prototype.nativeDialogueVicinityServices
export function readAuthorityNativeDialogueVicinityServices(server:AuthorityServer,...args:Parameters<AuthorityServer['nativeDialogueVicinityServices']>):ReturnType<AuthorityServer['nativeDialogueVicinityServices']>{return sourceAttackFactoryApply(nativeDialogueVicinityServices,server,args)}
export function readAuthorityServerPcStrikeServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcStrikeServices']>):ReturnType<AuthorityServer['pcStrikeServices']>{return sourceAttackFactoryApply(pcStrikeServices,server,args)}
const pcStrikeCleanupServices=AuthorityServer.prototype.pcStrikeCleanupServices
export function readAuthorityServerPcStrikeCleanupServices(server:AuthorityServer,...args:Parameters<AuthorityServer['pcStrikeCleanupServices']>):ReturnType<AuthorityServer['pcStrikeCleanupServices']>{return sourceAttackFactoryApply(pcStrikeCleanupServices,server,args)}

const npcDestructionFactoryRead=AuthorityServer.prototype.npcDestructionFactory,npcDestructionServicesRead=AuthorityServer.prototype.npcDestructionServices,npcDestructionRestoreAssert=AuthorityServer.prototype.assertNpcDestructionRestore,npcDestructionAiAssert=AuthorityServer.prototype.assertNpcDestructionAiEventsAbsent
export function readAuthorityNpcDestructionFactory(server:AuthorityServer,token:object):AuthorityNpcDestructionServices{return Reflect.apply(npcDestructionFactoryRead,server,[token])}
export function readAuthorityNpcDestructionServices(server:AuthorityServer,owner:AuthorityOriginalNpcDestruction):AuthorityNpcDestructionServices{return Reflect.apply(npcDestructionServicesRead,server,[owner])}
export function assertAuthorityNpcDestructionRestore(server:AuthorityServer,...args:Parameters<AuthorityServer['assertNpcDestructionRestore']>):void {Reflect.apply(npcDestructionRestoreAssert,server,args)}
export function assertAuthorityNpcDestructionAiEventsAbsent(server:AuthorityServer,...args:Parameters<AuthorityServer['assertNpcDestructionAiEventsAbsent']>):void {Reflect.apply(npcDestructionAiAssert,server,args)}

const npcDirectPhysicalRead=AuthorityServer.prototype.npcDirectPhysicalExpected
export function readAuthorityNpcDirectPhysicalExpected(server:AuthorityServer,corpse:AuthorityOriginalNpcCorpse,actor:AuthorityEntity):boolean {return Reflect.apply(npcDirectPhysicalRead,server,[corpse,actor])}

const pcUnconsciousRestoreRequest=AuthorityServer.prototype.nativePcUnconsciousResourceRestore
export function readAuthorityServerPcUnconsciousResourceRestore(server:AuthorityServer,...args:Parameters<AuthorityServer['nativePcUnconsciousResourceRestore']>):OriginalNativeCombatCheckpoint{return sourceAttackFactoryApply(pcUnconsciousRestoreRequest,server,args)}
const followerAiOwnerRead=AuthorityServer.prototype.readOriginalFollowerAiOwner
export function readAuthorityOriginalFollowerAiOwner(server:AuthorityServer):AuthorityOriginalFollowerAi|null {return Reflect.apply(followerAiOwnerRead,server,[])}
