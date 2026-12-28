// SPDX-License-Identifier: GPL-3.0-or-later
import AGateEngine from './AGate'
import Utils from './shared/misc/Utils'
import { staticGuiScripts } from './client/browser-shims/gui-scripts'
import ArcanumHudController, { resolveHotkeyAction, validateLobbyConfig } from './client/ArcanumHudController'
import ClientAudioEngine from './client/ClientAudioEngine'
import MultiplayerClientSession from './client/MultiplayerClientSession'
import {
  MasterServerClient,
  MasterServerClientError,
  normalizeMasterClientBaseUrl,
} from './client/network/MasterServerClient'
import { AUTHORITY_PROTOCOL_VERSION } from './shared/AuthorityProtocol'

if (staticGuiScripts.length > 0) {
  Utils.registerStaticScripts('client/gui', staticGuiScripts)
}

export default AGateEngine
export {
  Utils,
  ArcanumHudController,
  resolveHotkeyAction,
  validateLobbyConfig,
  ClientAudioEngine,
  MultiplayerClientSession,
  MasterServerClient,
  MasterServerClientError,
  normalizeMasterClientBaseUrl,
  AUTHORITY_PROTOCOL_VERSION,
}
export {
  EditorController,
  type EditorDesktopBridgeLike,
  type EditorHostBindings,
} from './client/editor/EditorController'
export { EditorCommandStack, type EditorCommand } from './client/editor/EditorCommandStack'
export { EditorOverlayLayer } from './client/editor/EditorOverlayLayer'
export {
  createDefaultMapSettings,
  createDefaultViewOptions,
  type EditorContextMenuRequest,
  type EditorDayPhaseKind,
  type EditorDiagnosticIssue,
  type EditorDockId,
  type EditorJumpPointRecord,
  type EditorLightRecord,
  type EditorMapSettings,
  type EditorMarqueeBox,
  type EditorPaletteBrush,
  type EditorProjectionMode,
  type EditorSelection,
  type EditorStateSnapshot,
  type EditorTabId,
  type EditorTileScriptRecord,
  type EditorToolId,
  type EditorViewOptions,
  type EditorWeatherKind,
} from './client/editor/EditorTypes'
export {
  ARCANUM_ROOF_PIECE_OPTIONS,
  SAFE_XYWH_VIEW_BOX_PATTERN,
  buildSafeSpriteThumbnailUrl,
  buildSafeViewBoxCss,
  humanizeArcanumLightName,
  humanizeArcanumRoofName,
  humanizeArcanumTileName,
  humanizeFallbackResourceName,
  isSafeCatalogResourcePath,
  resolveCritterFallbackThumbnail,
  type EditorTileBiome,
  type HumanizedCatalogAsset,
} from './shared/editor/EditorCatalogHumanizer'
export {
  ALL_ARCANUM_COMPONENTS,
  ARCANUM_ROTATION_LABELS,
  BASE_OBJECT_FLAGS,
  COMPONENT_SCHEMAS,
  CONTAINER_FLAGS,
  CRITTER_FLAGS,
  ITEM_FLAGS,
  PORTAL_FLAGS,
  getSchemasForEntity,
  type ArcanumComponentName,
  type ComponentFieldKind,
  type ComponentFieldSchema,
  type ComponentSchemaDefinition,
} from './shared/editor/ComponentSchemas'
export {
  WALL_NEIGHBOR_EAST,
  WALL_NEIGHBOR_NORTH,
  WALL_NEIGHBOR_SOUTH,
  WALL_NEIGHBOR_WEST,
  computeWallAutoJunction,
  solveWallNeighborhood,
  type WallAutoJunctionPiece,
  type WallJunctionRole,
} from './shared/editor/WallAutoJunction'
export {
  analyzeDialogueGraph,
  createBlankDialogueDocument,
  isNpcDialogueLine,
  parseArcanumDialogueDocument,
  previewDialogueNode,
  type ArcanumDialogueDocument,
  type ArcanumDialogueRecord,
  type ArcanumQuestRecord,
  type DialogueGraphEdge,
  type DialogueValidationIssue,
} from './shared/editor/DialogueQuestSchema'
export {
  ARCANUM_SCRIPT_COMPLETIONS,
  createStarterTypeScriptScript,
  type ScriptCompletionEntry,
} from './shared/editor/ScriptCompletionCatalog'
export {
  SPARSE_OVERRIDE_DOMAINS,
  applySparseOverridePatch,
  buildSparseOverridePath,
  canonicalJsonStringify,
  computeSparseOverridePatch,
  type SparseOverrideDomain,
} from './shared/modules/DatabaseOverrideMerger'
export {
  evaluateMultiplayerModHandshake,
  normalizeMultiplayerModSummaries,
  parseMultiplayerModSummariesStrict,
  type MultiplayerModHandshakeEvaluation,
  type MultiplayerModHandshakeInput,
  type MultiplayerModSummary,
  type StrictMultiplayerModParseResult,
} from './shared/modules/MultiplayerModHandshake'
export type {
  ActiveModDescriptor,
  ModOverlaySpec,
  ModuleDependency,
  ModuleManifest,
} from './shared/modules/ModuleManifest'
export {
  AI_PACKET_FIELD_GROUPS,
  BUILTIN_AI_PACKET_PRESETS,
  buildMergedAiPacketCatalog,
  coerceAiPacketRecord,
  computeCritterSightFan,
  directionOctantBetween,
  evaluateWorldClockPhase,
  explainNpcAiDecision,
  isWithinForwardFiveOctants,
  probeAStarAndLineOfSight,
  traceBresenhamLineOfSight,
  type AiPacketCategory,
  type AiPacketFieldGroup,
  type AiPacketFieldKey,
  type AiPacketFieldSpec,
  type ArcanumAiPacketRecord,
  type NpcAiDecisionExplanation,
  type PathLosProbeResult,
  type ProbeTileState,
} from './shared/editor/AiPacketCatalog'
export {
  compileModdableRulesSnapshot,
  getActiveModdableRules,
  normalizeModdableQuestRecord,
  normalizeOverlandEncounter,
  normalizeOverlandLocation,
  normalizeRandomQuestTemplate,
  rollModdableOverlandEncounter,
  rollProceduralQuestFromTemplate,
  setActiveModdableRules,
  simulateOverlandEncounterDistribution,
  type ModdableFollowerMoralityRule,
  type ModdableNewspaperHeadline,
  type ModdableOverlandEncounterRecord,
  type ModdableOverlandLocation,
  type ModdableOverlandRollInput,
  type ModdableOverlandRollResult,
  type ModdableQuestRecord,
  type ModdableQuestXpTable,
  type ModdableRulesSnapshot,
  type ModdableRulesSparseOverlays,
  type ModdableTravelTerrain,
  type OverlandEncounterCategory,
  type OverlandEncounterLootEntry,
  type OverlandEncounterRollRules,
  type OverlandEncounterSimulationSummary,
  type OverlandEncounterSquadMember,
  type RandomQuestArchetype,
  type RandomQuestTargetOption,
  type RandomQuestTemplateRecord,
  type RolledProceduralQuest,
} from './shared/editor/QuestEncounterCatalog'
export {
  compileExtendedModdableRulesSnapshot,
  createLiveArrayProxy,
  createLiveRecordProxy,
  evaluateStoryEntityGateDecision,
  getActiveExtendedRules,
  listExtendedModdableCatalogRecords,
  listMapPortalTransitions,
  matchCompanionProfileRecord,
  matchConsumableRecord,
  matchCraftedDeviceRecord,
  matchNpcTrainerRule,
  matchSubMapTransitionRecord,
  matchWeaponCombatProfileRecord,
  setActiveExtendedRules,
  type ExtendedModdableCatalogName,
  type ExtendedModdableRulesSnapshot,
  type ExtendedModdableSparseOverlays,
  type ModdableAutoLevelScheme,
  type ModdableCharacterBackground,
  type ModdableCompanionRecord,
  type ModdableConsumableRecord,
  type ModdableCraftedDeviceRecord,
  type ModdableFastTravelHubRecord,
  type ModdableFastTravelRouteRecord,
  type ModdableHeroPortrait,
  type ModdableHeroRace,
  type ModdableLevelProgression,
  type ModdableNpcTrainerRule,
  type ModdablePaganAltarRecord,
  type ModdableSchematicRecord,
  type ModdableSpellRecord,
  type ModdableStartingShopItem,
  type ModdableStoryEntityGateRecord,
  type ModdableSubMapTransitionRecord,
  type ModdableWeaponCombatProfileRecord,
} from './shared/editor/ExtendedModdableRulesCatalog'
export type {
  StudioAuthorityReply,
  StudioAuthorityRequest,
  StudioLiveActorTelemetry,
  StudioQuestStateTransitionReport,
  StudioScriptDiagnostic,
  StudioSimMode,
  StudioStatusSnapshot,
  StudioTimelineEventKind,
  StudioTimelineEventPin,
  StudioTimelineKeyframeMeta,
  StudioTimelineSummary,
  StudioWorldClockState,
} from './shared/editor/StudioProtocol'
export type {
  MasterAccountSummary,
  MasterAuthSession,
  MasterDirectoryFilter,
  MasterJoinTicket,
  MasterServerClientOptions,
  OpenArcanumDirectoryServer,
  OpenArcanumDirectorySnapshot,
} from './client/network/MasterServerClient'
export { rendererProfile } from './shared/profiler/runtime'
export {
  NETWORK_IMPAIRMENT_PRESET_NAMES,
  NETWORK_IMPAIRMENT_PRESETS,
  isNetworkImpairmentPreset,
  type NetworkImpairmentConfig,
  type NetworkImpairmentDirectionConfig,
  type NetworkImpairmentPresetName,
  type NetworkImpairmentSide,
  type NetworkImpairmentStats,
} from './shared/network/NetworkImpairment'
export type {
  ArcanumHudViewModel,
  ArcanumWindowId,
  HotbarSlotEntry,
  HudHotkeyAction,
  LobbyConfig,
  LobbyMode,
} from './client/ArcanumHudController'
export type {
  BetaAudioCueEvent,
  BetaChatEnvelope,
  BetaEpilogueSnapshot,
  BetaFastTravelRouteSnapshot,
  BetaFastTravelSnapshot,
  GameplaySnapshot,
  BetaKickedEvent,
  BetaNpcPresenceSnapshot,
  BetaOverlandEncounterSnapshot,
  BetaRemoteActorPresence,
  BetaSnapshotPushEvent,
  BetaWorldTargetInfo,
  CalledShotZoneKind,
  CombatModeKind,
  FastTickActorEntry,
  WorldFastTickEvent,
} from './shared/AuthorityProtocol'
export {
  SnapshotDeltaEncoder,
  SnapshotDeltaDecoder,
  BetaSnapshotDeltaEncoder,
  BetaSnapshotDeltaDecoder,
  applyWorldFastTickToGameplaySnapshot,
  createSocketSnapshotStreamDecoder,
  installSocketDeltaDecoder,
} from './shared/network/SnapshotDeltaCodec'
export {
  classifyRuntimeEncumbranceTier,
  computeOriginalCritterMoveFps,
  computePathAverageStepEuclidean,
  computeRuntimeLocomotionMetrics,
  measureLoadedSpriteClipStride,
  type RuntimeClipStrideSpec,
  type RuntimeLocomotionGait,
  type RuntimeLocomotionInput,
  type RuntimeLocomotionMetrics,
  type RuntimeProwlTraining,
} from './shared/character/RuntimeLocomotionCalculator'
