// SPDX-License-Identifier: GPL-3.0-or-later
import { onLocaleChange } from './i18n'
import {
  ArcanumHudController,
  CLIENT_PRESENTATION_CLASSIC,
  CLIENT_PRESENTATION_ENHANCED,
  DEFAULT_AUTO_PAUSE_CONFIG,
  formatClientPresentationLabel,
  formatFollowerGambitPresetLabel,
  formatServerRulesetLabel,
  inferAcousticZoneFromArea,
  parseServerRulesetLabel,
  resolveClientPresentationProfile,
  resolveHotkeyAction,
  toggleClientPresentationPreset,
  type ArcanumWindowId,
  type AutoPauseConfig,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type ClientPresentationProfile,
  type FollowerGambitPresetId,
  type GameplaySnapshot,
  type BetaWorldTargetInfo,
  type CalledShotZoneKind,
  type CombatModeKind,
  type MartialManeuverKind,
} from '@openarcanum/agate/browser'
import type {
  CharacterState,
  CompanionOrder,
  CompanionState,
  ConversationState,
  EquipmentSlot,
  ExamineState,
  GameClient,
  InteractionState,
  InventoryState,
  ItemRow,
  JournalState,
  MerchantState,
  PortholeFrameInfo,
  ResourcesSnapshot,
  TravelState,
} from '../types/runtime'
import {
  creationRaceIndex,
  creationRaceLabel,
  deriveCreatedStats,
} from '../../@openarcanum/agate/src/shared/character/CharacterCreation'
import type GuiWidget from '../pods/components/gui-widget/component'
import {
  disposeCombatVfxLayer,
  getHeroTile,
  playWorldSfx,
  spawnFloatingCombatText,
  syncDroppedWorldItemMarkers,
  syncSpottedTrapMarkersAndDungeonLos,
  syncMaintainedSpellAura,
} from './gui-bridge/actions/combat-vfx-overlay'
import {
  buildAptitudeComparisonTooltip,
  type InventoryFilterCategory,
  type PinnedSchematicNeed,
} from './gui-bridge/data/inventory-crafting-qol'
import {
  formatOamodItemExamineSummary,
  resolveOamodItemCombatStats,
  resolveOamodWeaponCombatProfile,
} from './gui-bridge/data/archive-prototype-catalog'
import {
  disposeWorldTargetOverlay,
  startWorldTargetOverlay,
  syncWorldTargetOverlay,
} from './gui-bridge/actions/world-target-overlay'
import type GuiButton from '../pods/components/gui-button/component'
import type GuiPropertyGauge from '../pods/components/gui-property-gauge/component'
import { preloadStandardBitmapFonts, renderBitmapTextHtml } from './arcanum-bitmap-font'
import { preloadAllInterfaceSprites, preloadDynamicIconUrls } from './ui-sprite-cache'
import {
  DEFAULT_HERO_IDENTITY,
  guiPortraitBase,
  heroIdentityFromSnapshot,
  type ActiveCharacterInjury,
  type ActiveOverlandEncounter,
  type ActiveOverlandJourney,
  type BottomDrumId,
  type CustomMapNote,
  type ExtendedWindowId,
  type GuiBridgeCallbacks,
  type PaganGodAltarSpec,
  type PlacedGridItem,
  type ResolvedItemVisual,
  type SelectedHeroIdentity,
  type SummonedConstructAlly,
  type WorldMapWaypoint,
  type WrittenDocumentView,
} from './gui-bridge/types'
import {
  arcanumLevelThreshold,
  arcanumXpProgress,
  ensureOverlayHost,
  escapeHtml,
  isSpellKnownInSet,
  packSpatialGrid,
  setOverlayHtml,
} from './gui-bridge/dom-helpers'
import {
  ACTIVE_SKILL_META,
  ALL_BOTTOM_DRUMS,
  ALL_MODAL_WINDOWS,
  COLLEGE_BUTTON_SPRITES,
  COLLEGE_ID_MAP,
  COLLEGE_ORDER,
  DEGREE_INT_REQUIREMENTS,
  DISCIPLINE_ID_MAP,
  DISCIPLINE_ORDER,
  FALLBACK_DEGREE_PARTS,
  NPC_PORTRAIT_BY_KEYWORD,
  PAGAN_GOD_ALTARS,
  PAPERDOLL_SLOT_RECTS,
  SKILL_CATEGORIES,
  TROIKA_SKILL_BY_INDEX,
} from './gui-bridge/data/hud-constants'
import {
  CANONICAL_FOUND_SCHEMATIC_PARTS,
  loadArchiveSchematicCatalog,
  SCHEMATIC_DISCIPLINE_FALLBACK,
  type LoadedArchiveSchematics,
} from './gui-bridge/data/archive-schematic-catalog'
import {
  buildArchiveNewspaperIssuePages,
  getLoadedArchiveLoreSync,
  loadArchiveLoreCatalog,
  resolveRetailWrittenPages,
} from './gui-bridge/data/archive-lore-catalog'
import {
  loadArchiveSoundCatalog,
  resolveArchiveCreatureSfxCue,
  resolveSfxUrlByFilenameOrStem,
} from './gui-bridge/data/archive-sound-catalog'
import {
  bindArchiveSoundCatalogHooks,
} from './gui-bridge/data/retail-audio-resolver'
import {
  bindDynamicCreatureSfxResolver,
} from './gui-bridge/actions/oracle-audio-dialogue-rules'
import {
  getLoadedFacWalkMask,
  isFacadeCellWalkable,
  loadArchiveFacWalkCatalog,
} from './gui-bridge/data/archive-facwalk-catalog'
import {
  getLoadedRetailSpeechSet,
  preloadRetailSpeechManifest,
  resolveRetailAudioUrl,
} from './gui-bridge/data/retail-audio-resolver'
import {
  resolveOracleSlideVoiceCue,
  resolveOracleSoundScheme,
} from './gui-bridge/actions/oracle-audio-dialogue-rules'
import { BetaRpcActions } from './gui-bridge/actions/gameplay-rpc-actions'
import {
  renderFateModal as renderFateModalView,
  renderOptionsMenu as renderOptionsMenuView,
  renderPauseMenu as renderPauseMenuView,
  renderRestModal as renderRestModalView,
  renderWrittenReader as renderWrittenReaderView,
  type SystemModalsRendererHost,
} from './gui-bridge/renderers/system-modals-renderer'
import { renderSchematicsModal as renderSchematicsModalView } from './gui-bridge/renderers/schematics-renderer'
import { renderLogbookModal as renderLogbookModalView } from './gui-bridge/renderers/logbook-renderer'
import { renderWorldMapModal as renderWorldMapModalView } from './gui-bridge/renderers/map-renderer'
import { renderCharacterSheetModal as renderCharacterSheetModalView } from './gui-bridge/renderers/character-sheet-renderer'
import {
  bindPartyMemberSwitcher as bindPartyMemberSwitcherView,
  renderBackpackModal as renderBackpackModalView,
  renderBarterModal as renderBarterModalView,
  renderLootModal as renderLootModalView,
  renderPaperdollModal as renderPaperdollModalView,
  renderPartyMemberSwitcherHtml as renderPartyMemberSwitcherHtmlView,
  type InventoryRendererHost,
} from './gui-bridge/renderers/inventory-renderer'
import { renderSaveAndSystemModal as renderSaveAndSystemModalView } from './gui-bridge/renderers/save-coop-audio-renderer'
import { resolveCompanionProfile as resolveCompanionProfileFromCatalog } from './gui-bridge/data/companion-profiles'
import { resolveItemVisual as resolveItemVisualFromCatalog } from './gui-bridge/data/item-visuals'
import {
  lookupSubMapTransition as lookupSubMapTransitionFromCatalog,
  type SubMapTransition,
} from './gui-bridge/data/submap-transitions'

import {
  endTurnBasedRound as endTurnBasedRoundImpl,
  repairInventoryItem as repairInventoryItemImpl,
  useNpcService as useNpcServiceImpl,
  gambleWithNpc as gambleWithNpcImpl,
  findNearbyLivingHostile as findNearbyLivingHostileImpl,
  pickLockWorldTarget as pickLockWorldTargetImpl,
  pickPocketWorldNpc as pickPocketWorldNpcImpl,
  spotAndDisarmWorldTraps as spotAndDisarmWorldTrapsImpl,
  inflictCharacterCondition as inflictCharacterConditionImpl,
  useMedicalHealSkill as useMedicalHealSkillImpl,
  queueFatePower as queueFatePowerImpl,
  restParty as restPartyImpl,
  useConsumableItem as useConsumableItemImpl,
  drainRunningFatigue as drainRunningFatigueImpl,
  attackWorldEntity as attackWorldEntityImpl,
} from './gui-bridge/actions/combat-thievery-controller'
import {
  cancelAllEntityStepTweens,
  cancelEntityStepTween,
  isWorldNpcCurrentlyHostile,
  stopRealtimeAutoAttack,
} from './gui-bridge/actions/live-combat-loop'
import {
  cancelActiveJourneyRaf,
  clearWorldMapWaypoints as clearWorldMapWaypointsImpl,
  dropPartyAtWorldCoords as dropPartyAtWorldCoordsImpl,
  plotWorldMapWaypoint as plotWorldMapWaypointImpl,
  popWorldMapWaypoint as popWorldMapWaypointImpl,
  startAnimatedOverlandJourney as startAnimatedOverlandJourneyImpl,
  stopOverlandJourney as stopOverlandJourneyImpl,
} from './gui-bridge/actions/animated-world-travel'
import {
  getExecutedWorldScripts as getExecutedWorldScriptsImpl,
  hasEntityUseOrTransferScriptBinding,
  triggerLoadedMapEntityScripts as triggerLoadedMapEntityScriptsImpl,
} from './gui-bridge/actions/world-script-triggers'
import {
  applyOracleAlignmentShift,
  buildChoiceReactiveEpilogueSlides,
  resolveOracleQuestTransition,
  type OracleQuestTransitionResult,
} from './gui-bridge/actions/oracle-quest-progression'
import {
  getActiveRetailMovieState,
  playRetailMovieTrigger,
  skipActiveRetailMovie,
  type ActiveMovieStatus,
  type PlayMovieQueueResult,
  type RetailMovieTriggerKind,
} from './gui-bridge/actions/movie-cutscene-player'
import {
  getVfxBotArenaBenchmarkReport as getVfxBotArenaBenchmarkReportImpl,
  startVfxBotArenaBenchmark as startVfxBotArenaBenchmarkImpl,
  stopVfxBotArenaBenchmark as stopVfxBotArenaBenchmarkImpl,
  type VfxBotArenaBenchmarkOptions,
  type VfxBotArenaBenchmarkReport,
} from './gui-bridge/actions/vfx-bot-arena-benchmark'
import {
  travelToOverlandArea as travelToOverlandAreaImpl,
  getAvailableFastTravelRoutesForCurrentHub as getAvailableFastTravelRoutesForCurrentHubImpl,
  bookFastTravelTicket as bookFastTravelTicketImpl,
  resolveOverlandEncounter as resolveOverlandEncounterImpl,
  addMapNote as addMapNoteImpl,
  computeCompanionWeaponBonus as computeCompanionWeaponBonusImpl,
  getCompanionRosterSummary as getCompanionRosterSummaryImpl,
  manageFollowerGear as manageFollowerGearImpl,
  buildRetailEntityLoot as buildRetailEntityLootImpl,
  lootCurrentContainer as lootCurrentContainerImpl,
  putItemIntoCurrentContainer as putItemIntoCurrentContainerImpl,
  dropInventoryItemToGround as dropInventoryItemToGroundImpl,
  pickupDroppedWorldItem as pickupDroppedWorldItemImpl,
  syncStoryDrivenWorldEntities as syncStoryDrivenWorldEntitiesImpl,
  transitionToSubMap as transitionToSubMapImpl,
  interactWithWorldEntity as interactWithWorldEntityImpl,
} from './gui-bridge/actions/world-travel-controller'
import {
  syncPlayerEquipmentAppearance as syncPlayerEquipmentAppearanceImpl,
  useOrEquipInventoryItem as useOrEquipInventoryItemImpl,
  learnSpell as learnSpellImpl,
  castSpellOnWorldTarget as castSpellOnWorldTargetImpl,
  cancelMaintainedSpell as cancelMaintainedSpellImpl,
  deployMechanicalConstruct as deployMechanicalConstructImpl,
  dismissSummonedAlly as dismissSummonedAllyImpl,
  resolveSchematicIngredients as resolveSchematicIngredientsImpl,
  learnTechDiscipline as learnTechDisciplineImpl,
  learnFoundSchematic as learnFoundSchematicImpl,
  craftRetailOrBetaSchematic as craftRetailOrBetaSchematicImpl,
  offerAtPaganAltar as offerAtPaganAltarImpl,
  toggleWorldPortal as toggleWorldPortalImpl,
} from './gui-bridge/actions/inventory-magick-controller'
import {
  openRetailBarter as openRetailBarterImpl,
  syncRetailMerchantState as syncRetailMerchantStateImpl,
  barterRetailMerchant as barterRetailMerchantImpl,
  hasDialogueItem as hasDialogueItemImpl,
  applyRetailDialogueEffects as applyRetailDialogueEffectsImpl,
  resolveNegativeDialogueScriptTarget as resolveNegativeDialogueScriptTargetImpl,
  openRetailDialogue as openRetailDialogueImpl,
  maybeTriggerCrashSiteOpeningDialogue as maybeTriggerCrashSiteOpeningDialogueImpl,
  hideCrashSitePregenTemplates as hideCrashSitePregenTemplatesImpl,
  evaluateRetailDialogueConditions as evaluateRetailDialogueConditionsImpl,
  resolveRetailDialogueNode as resolveRetailDialogueNodeImpl,
} from './gui-bridge/dialogue/retail-dialogue-engine'
import {
  bindKeyboard as bindKeyboardImpl,
  bindUiEvents as bindUiEventsImpl,
  applyHeroAutoLevelScheme as applyHeroAutoLevelSchemeImpl,
  syncDayNightLighting as syncDayNightLightingImpl,
  syncWindowChrome as syncWindowChromeImpl,
  drawPortholeFrame as drawPortholeFrameImpl,
  syncTopBar as syncTopBarImpl,
  syncBottomBar as syncBottomBarImpl,
  renderDialogDrum as renderDialogDrumImpl,
  renderSkillsDrum as renderSkillsDrumImpl,
  resolveSpellIconUrl as resolveSpellIconUrlImpl,
  resolveHotbarIconUrl as resolveHotbarIconUrlImpl,
  resolveSchematicThumbUrl as resolveSchematicThumbUrlImpl,
  renderSpellsDrum as renderSpellsDrumImpl,
  renderSchematicsDrum as renderSchematicsDrumImpl,
} from './gui-bridge/renderers/hud-chrome-renderer'
import {
  describeStoryStateSummary as describeStoryStateSummaryImpl,
  getSavedCampaignSlots as getSavedCampaignSlotsImpl,
  saveCampaignSlot as saveCampaignSlotImpl,
  loadCampaignSlot as loadCampaignSlotImpl,
  deleteCampaignSlot as deleteCampaignSlotImpl,
} from './gui-bridge/actions/campaign-save-controller'

import {
  ensureRetailRuleTables as ensureRetailRuleTablesImpl,
  lookupEntityDialogueBinding as lookupEntityDialogueBindingImpl,
  resolveEntityDisplayName as resolveEntityDisplayNameImpl,
  enrichItemLabel as enrichItemLabelImpl,
  mapStartingShopSnapItem as mapStartingShopSnapItemImpl,
  getUnifiedInventoryItems as getUnifiedInventoryItemsImpl,
  inferEquipmentSlot as inferEquipmentSlotImpl,
  bindRecruitedFollowerEntity as bindRecruitedFollowerEntityImpl,
  syncFollowerPositions as syncFollowerPositionsImpl,
  startFollowerPursuitLoop as startFollowerPursuitLoopImpl,
  stopFollowerPursuitLoop as stopFollowerPursuitLoopImpl,
} from './gui-bridge/data/retail-entity-helpers'
import { startLiveCombatLoop, stopLiveCombatLoop } from './gui-bridge/actions/live-combat-loop'
import { dismissPlayerDeathOverlay, syncPlayerDeathFlow } from './gui-bridge/actions/oracle-death-resurrection'
import type { TimedGameplayBuff } from './gui-bridge/actions/oracle-timed-effects'

export {
  DEFAULT_HERO_IDENTITY,
  guiPortraitBase,
  heroIdentityFromSnapshot,
  type ActiveCharacterInjury,
  type ActiveOverlandEncounter,
  type BottomDrumId,
  type CustomMapNote,
  type ExtendedWindowId,
  type GuiBridgeCallbacks,
  type SelectedHeroIdentity,
  type SubMapTransition,
  type SummonedConstructAlly,
  type WrittenDocumentView,
}

export class AuthoritativeGuiBridge {
  readonly controller = new ArcanumHudController()
  readonly client: GameClient
  readonly callbacks: GuiBridgeCallbacks
  activeWindow: ExtendedWindowId = 'none'
  activeBottomDrum: BottomDrumId = 'dialogPanel'
  hudCollapsed = false
  showMessageLogInDrum = false
  actionLog: string[] = []

  selectedBookTab = 'Note'
  questFilter: 'all' | 'active' | 'completed' | 'botched' = 'all'
  bookPageIndex = 0
  customFieldNotes: string[] = []

  selectedCharMainTab: 'skillsTab' | 'disciplinesTab' | 'spellsTab' | 'schemeTab' = 'skillsTab'
  selectedSkillCategory = 'combat'
  selectedCollege = 'conveyance'
  selectedDiscipline = 'herbology'
  selectedSchemeId = 'melee-dodge'

  selectedSchematicType: 'learned' | 'found' = 'learned'
  schematicPageIndex = 0

  selectedInventoryItemId: string | null = null
  selectedDestinationId: string | null = null
  mapViewMode: 'world' | 'local' = 'world'
  localMapRadiusTiles = 42
  readonly visitedLocalSectors = new Set<string>()
  readonly customMapNotes: CustomMapNote[] = []
  activeOverlandEncounter: ActiveOverlandEncounter | null = null
  activeOverlandJourney: ActiveOverlandJourney | null = null
  readonly plottedWaypoints: WorldMapWaypoint[] = []
  readonly revealedWorldCells = new Set<string>()
  mapZoomMode: 'zoomed' | 'whole' = 'whole'
  mapPanX = -297
  mapPanY = -1110
  isDraggingMap = false
  mapDragStart: [number, number] = [0, 0]

  assignSlotIndex = 0
  saveSlotName = 'campaign-1'
  saveLoadMode: 'save' | 'load' = 'save'
  /** Local character-sheet portrait cycling override; null follows the authority. */
  portraitOverride: string | null = null
  heroSelectionMeta: {
    readonly customBigPortraitUrl?: string | null
    readonly customSmallPortraitUrl?: string | null
    readonly autoLevelSteps?: readonly string[]
  } | null = null
  get heroIdentity(): SelectedHeroIdentity {
    const base = heroIdentityFromSnapshot(this.controller.viewModel.snapshot?.actor)
    return this.heroSelectionMeta ? { ...base, ...this.heroSelectionMeta } : base
  }
  get selectedPortraitBase(): string {
    return this.portraitOverride ?? this.heroIdentity.portraitBase
  }
  optionsTab: 'game' | 'video' | 'sound' = 'game'
  clientPresentation: ClientPresentationProfile = CLIENT_PRESENTATION_ENHANCED
  gameOptions = {
    module: 'Arcanum',
    difficulty: 'Moderate',
    violenceFilter: 'Off',
    defaultCombatMode: 'Real Time',
    rulesPreset: 'Enhanced',
    autoAttack: 'On',
    autoSwitchWeapons: 'Off',
    alwaysRun: 'Off',
    followerSkills: 'On',
    scrollSpeed: 5,
    brightness: 50,
    objectLighting: 'On',
    shadows: 'On',
    lightingPreset: 'Enhanced HD-2D',
    steampunkAtmosphere: 'On',
    hudLayoutMode: 'Enhanced Widescreen',
    tacticalOverlays: 'On',
    spatialReverb: 'On',
    showFps: 'Off',
    resolution: '1280x900',
    displayMode: 'Windowed',
    availableResolutions: ['800x600', '1024x768', '1280x720', '1280x900', '1600x900', '1920x1080'] as string[],
    displaySynced: false,
  }
  activeWrittenDoc: WrittenDocumentView = {
    title: 'The Tarantian — Special Edition',
    kind: 'newspaper',
    pages: [
      'IFS ZEPHYR LOST OVER SHROUDED HILLS\n\nTragedy struck the skies above the Stonewall Range this morning as the pride of the Caladon-Tarant passenger line, the IFS Zephyr, was brought down under mysterious circumstances.\n\nEyewitnesses in Shrouded Hills reported dark flying contraptions pursuing the luxury airship moments before its hydrogen envelope ignited.',
      'SURVIVORS FEARED LOST\n\nLocal constables and Panarii acolytes have dispatched search parties to the mountain crash site.\n\nAnyone bearing a silver ring marked with the initials "G.B." is urged to contact P. Schuyler & Sons in Tarant immediately.',
    ],
  }
  writtenPageIndex = 0
  writtenBookmarked = false
  disposed = false
  private unsubscribeLocaleChange?: () => void
  keyListener?: (event: KeyboardEvent) => void
  syncTimer?: ReturnType<typeof setTimeout>

  latestInventory: InventoryState | null = null
  latestCharacter: CharacterState | null = null
  latestConversation: ConversationState | null = null
  latestMerchant: MerchantState | null = null
  latestCompanions: CompanionState | null = null
  latestExamine: ExamineState | null = null
  latestJournal: JournalState | null = null
  latestTravel: TravelState | null = null
  latestContainer: InteractionState | null = null
  latestResources: ResourcesSnapshot | null = null
  coopChatMessages: Array<{
    readonly id: string
    readonly senderName: string
    readonly channel: string
    readonly text: string
  }> = []

  constructor(client: GameClient, callbacks: GuiBridgeCallbacks) {
    this.client = client
    this.callbacks = callbacks
    this.unsubscribeLocaleChange = onLocaleChange(() => {
      if (!this.disposed) this.scheduleSync(0)
    })
  }

  selectedFollowerMenuId: string | null = null
  weaponLoadoutSetIndex: 0 | 1 = 0
  savedWeaponLoadouts: [
    { weapon: ItemRow | null; shield: ItemRow | null },
    { weapon: ItemRow | null; shield: ItemRow | null },
  ] = [
    { weapon: null, shield: null },
    { weapon: null, shield: null },
  ]
  bookSearchQuery = ''
  pinnedQuestTitle: string | null = null
  pinnedSchematicIds = new Set<string>()
  inventorySearchQuery = ''
  inventoryCategoryFilter: InventoryFilterCategory = 'all'
  inventoryAutoSort = false
  inventoryKeyringCollapsed = true
  lootScrollRow = 0
  barterScrollRow = 0
  followersCollapsed = false
  tacticalSlowMoActive = false
  tacticalSlowMoSkipParity = false
  autoPauseConfig: AutoPauseConfig = DEFAULT_AUTO_PAUSE_CONFIG
  lastAutoPauseAtMs = 0
  readonly followerGambitPresets = new Map<string, FollowerGambitPresetId>()
  recentActiveSkills: [string, string] = ['prowl', 'pickpocket']
  movementGait: 'walk' | 'run' = 'run'
  lastCriticalCallout: string | null = null
  activeTonicBuffs: Array<{
    readonly id: string
    readonly label: string
    readonly speedBonus: number
    readonly fatigueReductionPct: number
    readonly durationMinutes: number
  }> = []
  extraCarriedStone = 0
  pcAlignment = 0
  currentWeather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' = 'clear'
  torchLit = false
  factionStandings: ReadonlyArray<{
    readonly factionId: string
    readonly factionName: string
    readonly standing: number
    readonly hostile: boolean
    readonly shopBanned: boolean
    readonly shopPriceMultiplier: number
  }> = []
  readonly groundDroppedItems = new Map<string, { readonly id: string; readonly name: string; readonly weight: number }>()
  readonly droppedInventoryItemIds = new Set<string>()
  readonly droppedWorldItems = new Map<
    string,
    { readonly id: string; readonly item: ItemRow; readonly weight: number; readonly tile: readonly [number, number] }
  >()
  hoveredDrumCaption = ''
  openingVirgilTriggered = false
  readonly mapDialogueBindings = new Map<
    string,
    Record<
      string,
      {
        readonly dialogId: number | null
        readonly dialoguePath: string | null
        readonly firstHeartbeatId: number | null
        readonly nameIndex?: number | null
        readonly descIndex?: number | null
      }
    >
  >()
  readonly mapDialogueBindingsLoading = new Set<string>()
  readonly dialogueGlobalFlags = new Map<number, number>()
  readonly dialogueGlobalVariables = new Map<number, number>()
  readonly dialogueLocalFlags = new Map<string, Map<number, number>>()
  readonly metDialoguePaths = new Set<string>()
  readonly retailQuestStates = new Map<number, number>()
  readonly npcReactions = new Map<string, number>()
  lastDialogueJoinSucceeded = false
  retailScriptIndex: Map<number, string> | null = null
  retailStoryState = 0
  activeRetailMerchant: {
    readonly npcName: string
    readonly npcSourceId: string
    readonly containerSourceId: string | null
    merchantGold: number
    items: ItemRow[]
  } | null = null
  readonly recruitedNpcNames = new Set<string>()
  retailDescriptions: Record<string, string> = {}
  retailInvenSources: Record<
    string,
    {
      readonly name: string
      readonly gold: readonly [number, number]
      readonly items: readonly { readonly chance: number; readonly prototype: number }[]
    }
  > = {}
  retailGameNotes: Record<string, string> = {}
  retailGameAreas: Record<
    string,
    {
      readonly id: number
      readonly name: string
      readonly description: string
      readonly tile: readonly [number, number]
      readonly labelOffset: readonly [number, number]
    }
  > = {}
  retailQuestLog: {
    quests: Record<string, string>
    rumors: Record<string, string>
    reputations: Record<string, string>
    storyStates: Record<string, string>
  } = { quests: {}, rumors: {}, reputations: {}, storyStates: {} }
  retailRulesLoaded = false
  playerActionEpoch = 0
  archiveSchematics: LoadedArchiveSchematics | null = null
  readonly betaActions = new BetaRpcActions({
    dispatchGameplay: (type, payload) => this.dispatchGameplay(type, payload),
    pushLog: message => this.pushLog(message),
    scheduleSync: delayMs => this.scheduleSync(delayMs),
    openWrittenDocument: doc => {
      this.activeWrittenDoc = doc
      this.writtenPageIndex = 0
      this.openWindow('written')
    },
    getPcAlignment: () => this.pcAlignment,
    setPcAlignment: v => {
      this.pcAlignment = v
    },
    getExtraCarriedStone: () => this.extraCarriedStone,
    setExtraCarriedStone: v => {
      this.extraCarriedStone = v
    },
    setPoisonLevel: v => {
      this.poisonLevel = v
    },
    getGroundDroppedItems: () => this.groundDroppedItems,
    getRecordedRumors: () => this.recordedRumors,
    getRecruitedNpcNames: () => this.recruitedNpcNames,
    getRecruitedFollowerOrders: () => this.recruitedFollowerOrders,
    getUnifiedInventoryItems: () => this.getUnifiedInventoryItems(),
    degradeItemDurability: (item, amount) => this.degradeItemDurability(item, amount),
    setFactionStandings: standings => {
      this.factionStandings = standings
    },
    setCurrentWeather: weather => {
      this.currentWeather = weather
      this.syncAreaSoundScheme()
    },
    setTorchLit: lit => {
      this.torchLit = lit
    },
  })
  readonly retailLootInventories = new Map<string, ItemRow[]>()
  readonly lootedRetailItems: ItemRow[] = []
  activeRetailLootSourceId: string | null = null
  readonly discoveredAreaIds = new Set<number>([2])
  currentOverlandAreaId = 2
  readonly recordedRumors: string[] = []
  readonly knownRumorIds = new Set<number>()
  readonly localEquippedSlots = new Map<EquipmentSlot, ItemRow>()
  startingEquipmentApplied = false
  readonly recruitedFollowerOrders = new Map<string, 'follow' | 'wait' | 'back-off'>()
  activeTimedBuffs: TimedGameplayBuff[] = []
  readonly recruitedFollowerEntities = new Map<string, Record<string, unknown>>()
  readonly retailCombatStats = new Map<string, { hp: number; maxHp: number }>()
  readonly retailEnemyStatuses = new Map<
    string,
    {
      stunnedUntil?: number
      knockedDownUntil?: number
      crippledLegsUntil?: number
      crippledArmsUntil?: number
      slowedUntil?: number
    }
  >()
  lastPointerAltKey = false
  retailXpEarned = 0
  retailKills = 0
  persuasionQuarterRanks = 0
  readonly allocatedAttributeBonuses = new Map<string, number>()
  readonly localSkillRanks = new Map<string, number>()
  readonly localSkillTraining = new Map<string, 'none' | 'apprentice' | 'expert' | 'master'>()
  readonly completedPaganAltars = new Set<string>()
  readonly activePaganBlessings = new Map<string, string>()
  readonly learnedSpellIds = new Set<number>()
  readonly learnedFoundSchematicIds = new Set<string>()
  readonly consumedShopQuantities = new Map<string, number>()
  readonly unlockedWorldLockIds = new Set<string>()
  readonly jammedWorldLockIds = new Set<string>()
  readonly spottedWorldTrapIds = new Set<string>()
  readonly disarmedWorldTrapIds = new Set<string>()
  readonly pickpocketedWorldNpcIds = new Set<string>()
  readonly itemDurability = new Map<string, { condition: number; maxCondition: number }>()
  inspectedCompanionName: string | null = null
  readonly companionInventories = new Map<string, ItemRow[]>()
  readonly companionEquippedSlots = new Map<string, Map<EquipmentSlot, ItemRow>>()
  readonly summonedAllies: SummonedConstructAlly[] = []
  readonly activeInjuries: ActiveCharacterInjury[] = []
  readonly recordedScars: string[] = []
  poisonLevel = 0
  epilogueCompleted = false
  epilogueEndingId: string | null = null
  inCombatMusicActive = false
  lastSyncedSoundSchemeKey = ''
  lastPlayedDialogueVoiceKey = ''
  readonly campaignSlotMemory = new Map<string, Record<string, unknown>>()
  pendingDialogueScriptPromise: Promise<void> | null = null
  activeRetailDialogue: {
    readonly dlgPath: string
    readonly npcName: string
    readonly npcSourceId?: string
    readonly npcNameIndex?: number | null
    readonly metBefore: boolean
    reaction: number
    readonly level: number
    readonly records: readonly {
      readonly id: number
      readonly kind: 'npc' | 'pc'
      readonly text: string
      readonly femaleText?: string
      readonly speechIdText?: string
      readonly gender?: 0 | 1 | null
      readonly rawFields?: readonly string[]
      readonly iq: number
      readonly target: number
      readonly conditions?: string
      readonly effects?: string
    }[]
    readonly appliedNodes: Set<number>
    nodeId: number
  } | null = null
  unsubscribePostRender?: () => void
  activePortholeSpec: { readonly left: number; readonly top: number; readonly bezelSprite: string } | null =
    null
  portholeCanvas: HTMLCanvasElement | null = null
  portholeCtx: CanvasRenderingContext2D | null = null

  attach(): void {
    const mgr = this.client?.guiManager as { findWidget?: unknown; getSprite?: unknown } | null | undefined
    if (!mgr || typeof mgr.findWidget !== 'function' || typeof mgr.getSprite !== 'function') return
    if (typeof globalThis !== 'undefined') {
      ;(globalThis as Record<string, unknown>).__oaGuiBridge = this
    }
    preloadStandardBitmapFonts(this.client.guiManager)
    bindDynamicCreatureSfxResolver((name, event) => resolveArchiveCreatureSfxCue(name, event))
    bindArchiveSoundCatalogHooks({
      resolveRawSfx: rawStem => resolveSfxUrlByFilenameOrStem(rawStem),
      preload: () => {
        void loadArchiveSoundCatalog()
      },
    })
    void loadArchiveSoundCatalog()
    void loadArchiveFacWalkCatalog()
    void preloadAllInterfaceSprites(this.client.guiManager).then(() => {
      if (!this.disposed) {
        preloadStandardBitmapFonts(this.client.guiManager)
    bindDynamicCreatureSfxResolver((name, event) => resolveArchiveCreatureSfxCue(name, event))
    bindArchiveSoundCatalogHooks({
      resolveRawSfx: rawStem => resolveSfxUrlByFilenameOrStem(rawStem),
      preload: () => {
        void loadArchiveSoundCatalog()
      },
    })
    void loadArchiveSoundCatalog()
    void loadArchiveFacWalkCatalog()
        this.scheduleSync(0)
      }
    })
    this.ensureRetailRuleTables()
    this.restoreStoredClientPresentation()
    this.applyGameAndVideoOptions()
    this.bindUiEvents()
    this.bindClientEvents()
    startWorldTargetOverlay(this)
    startFollowerPursuitLoopImpl(this)
    startLiveCombatLoop(this)
    this.bindKeyboard()
    if (typeof window !== 'undefined') {
      this.controller.audio.setUrlResolver(resolveRetailAudioUrl)
      void preloadRetailSpeechManifest()
      const unlockOnce = () => {
        void this.controller.audio.unlock().catch(() => {})
      }
      window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true })
      window.addEventListener('keydown', unlockOnce, { once: true, passive: true })
      this.syncAreaSoundScheme({ areaName: 'Crash Site' })
    }
    this.unsubscribePostRender = this.client.subscribePostRender?.(info => this.drawPortholeFrame(info))
    this.scheduleSync(60)
    this.scheduleSync(250)
  }

  ensureRetailRuleTables() {
    return ensureRetailRuleTablesImpl(this)
  }

  resolveRetailDescription(descId?: number | null, protoId?: number | null, fallback = 'Item'): string {
    const stripEditorPrefix = (val: string) => val.replace(/^\d{3,6}\s+/, '').trim()
    if (typeof descId === 'number' && Number.isFinite(descId)) {
      const hit = this.retailDescriptions[String(descId)]
      if (hit) return stripEditorPrefix(hit) || hit
    }
    if (typeof protoId === 'number' && Number.isFinite(protoId)) {
      const hit = this.retailDescriptions[String(protoId - 20)] ?? this.retailDescriptions[String(protoId)]
      if (hit) return stripEditorPrefix(hit) || hit
    }
    return fallback
  }

  lookupEntityDialogueBinding(sourcePath?: string) {
    return lookupEntityDialogueBindingImpl(this, sourcePath)
  }

  resolveEntityDisplayName(ent: unknown) {
    return resolveEntityDisplayNameImpl(this, ent)
  }

  enrichItemLabel(rawLabel: string | undefined, prototypeId?: number, entityId?: string) {
    return enrichItemLabelImpl(this, rawLabel, prototypeId, entityId)
  }

  mapStartingShopSnapItem(it: {
    readonly id: string
    readonly name: string
    readonly quantity: number
    readonly category: string
  }) {
    return mapStartingShopSnapItemImpl(this, it)
  }

  consumeInventoryAmmo(
    ammoKind: 'bullet' | 'arrow' | 'charge' | 'fuel',
    amount = 1,
  ): { consumed: boolean; remaining: number } {
    const matchAmmo = (row: ItemRow) => {
      if (row.equippedSlot || row.id === '__pc_gold__') return false
      const l = row.label.toLowerCase().trim()
      if (
        /\b(?:ring|sword|axe|staff|rod|gun|rifle|pistol|revolver|bow|armor|plate|chain|shield|helmet|gauntlet|boot|chapeau|jacket|schematic|manual)\b/.test(
          l,
        )
      ) {
        return false
      }
      if (ammoKind === 'bullet') return /\bbullets?\b/.test(l)
      if (ammoKind === 'arrow') return /\barrows?\b/.test(l)
      if (ammoKind === 'charge') return /\bcharges?\b|\bbatter(?:y|ies)\b|\bpower\s*cells?\b|\bcells?\b/.test(l)
      return /\bfuel\b|\bgasoline\b|\bnapalm\b/.test(l)
    }
    const need = Math.max(1, Math.trunc(amount))
    const target = this.getUnifiedInventoryItems().find(matchAmmo)
    if (!target) return { consumed: false, remaining: 0 }
    this.consumeHeroInventoryUnit(target.id, need)
    const remaining = this.getUnifiedInventoryItems()
      .filter(matchAmmo)
      .reduce((sum, r) => sum + (r.quantity ?? 1), 0)
    return { consumed: true, remaining }
  }

  getUnifiedInventoryItems() {
    return getUnifiedInventoryItemsImpl(this)
  }

  inferEquipmentSlot(item: { label: string; type?: string }) {
    return inferEquipmentSlotImpl(this, item)
  }

  async useOrEquipInventoryItem(
    queryOrId: string,
  ) {
    return useOrEquipInventoryItemImpl(this, queryOrId)
  }

  syncPlayerEquipmentAppearance(): void {
    syncPlayerEquipmentAppearanceImpl(this)
  }

  bindRecruitedFollowerEntity(name: string) {
    return bindRecruitedFollowerEntityImpl(this, name)
  }

  syncFollowerPositions(forceSnapNear?: readonly [number, number]) {
    return syncFollowerPositionsImpl(this, forceSnapNear)
  }

  async setCombatMode(
    mode: CombatModeKind,
  ): Promise<{ ok: boolean; mode: CombatModeKind; inTurnBasedCombat: boolean; ap: number; maxAp: number }> {
    await this.dispatchGameplay('set-combat-mode', { mode })
    this.syncPlayerEquipmentAppearance()
    if (mode === 'realtime' && this.controller.viewModel.snapshot?.combat.active) {
      await this.dispatchGameplay('end-encounter')
    }
    this.syncCursorSprite()
    this.pushLog(
      `Combat mode set to ${mode === 'turn-based' ? 'Turn-Based' : mode === 'fast-turn-based' ? 'Fast Turn-Based' : 'Real-Time'}.`,
    )
    this.scheduleSync(0)
    const vm = this.controller.viewModel
    return {
      ok: true,
      mode: vm.combatMode,
      inTurnBasedCombat: vm.inTurnBasedCombat,
      ap: vm.remainingAp,
      maxAp: vm.maxAp,
    }
  }

  setCalledShotZone(zone: CalledShotZoneKind): { ok: boolean; calledShot: CalledShotZoneKind } {
    this.controller.setCalledShot(zone)
    this.syncCursorSprite()
    this.pushLog(`Called-shot target set to: ${zone === 'none' ? 'Body (Normal)' : zone.toUpperCase()}.`)
    this.scheduleSync(0)
    return { ok: true, calledShot: this.controller.viewModel.calledShot }
  }

  async endTurnBasedRound() {
    return endTurnBasedRoundImpl(this)
  }

  isDurableGearItem(item: { readonly id: string; readonly label: string; readonly type?: string }): boolean {
    if (item.id === '__pc_gold__') return false
    const t = (item.type ?? '').toLowerCase()
    const l = item.label.toLowerCase()
    if (t === 'ammo' || t === 'gold' || t === 'food' || t === 'key' || t === 'written' || t === 'scroll') return false
    if (/\bbullet|\barrow|\bcoin|\bgold\b|potion|salve|note|letter|journal|passport|matchbook/i.test(l)) return false
    return t === 'weapon' || t === 'armor' || this.inferEquipmentSlot(item) !== null
  }

  getEffectiveAttribute(
    statId:
      | 'strength'
      | 'dexterity'
      | 'constitution'
      | 'beauty'
      | 'intelligence'
      | 'perception'
      | 'willpower'
      | 'charisma'
      | 'speed',
  ): number {
    const attrs = this.controller.viewModel.snapshot?.actor.attributes
    let base =
      statId === 'speed'
        ? Math.max(1, attrs?.dexterity ?? 8)
        : Math.max(1, (attrs as Record<string, number | undefined> | undefined)?.[statId] ?? 8)
    for (const inj of this.activeInjuries) {
      if (inj.statId === statId) base -= inj.penaltyAmount
    }
    if (statId === 'beauty' && this.recordedScars.length > 0) {
      base -= this.recordedScars.length
    }
    return Math.max(1, base)
  }

  getItemDurability(item: {
    readonly id: string
    readonly label: string
    readonly type?: string
    readonly prototypeId?: number
  }): { condition: number; maxCondition: number } | null {
    if (!this.isDurableGearItem(item)) return null
    const local = this.itemDurability.get(item.id)
    if (local) return local
    const snapItem = this.controller.viewModel.snapshot?.actor.inventory.find(s => s.id === item.id)
    if (snapItem && typeof snapItem.condition === 'number' && typeof snapItem.maxCondition === 'number') {
      const entry = { condition: snapItem.condition, maxCondition: snapItem.maxCondition }
      this.itemDurability.set(item.id, entry)
      return entry
    }
    let protoMaxHp = 0
    if (typeof item.prototypeId === 'number' && item.prototypeId > 0) {
      const protos = (
        this.client as unknown as {
          world?: {
            entityManager?: {
              prototypes?: Map<string, { readonly base?: { readonly health?: { readonly points?: number } } }>
            }
          }
        }
      ).world?.entityManager?.prototypes
      const pts = protos?.get(String(item.prototypeId))?.base?.health?.points
      if (typeof pts === 'number' && Number.isFinite(pts) && pts > 0) {
        protoMaxHp = Math.max(10, Math.trunc(pts))
      }
    }
    const maxCond = protoMaxHp > 0 ? protoMaxHp : 100
    const seeded = { condition: maxCond, maxCondition: maxCond }
    this.itemDurability.set(item.id, seeded)
    return seeded
  }

  isItemUnbreakable(item: {
    readonly id: string
    readonly label: string
    readonly prototypeId?: number
  }): boolean {
    if (/kryggird|falchion|\barcane\b/i.test(item.label)) return true
    if (typeof item.prototypeId === 'number' && item.prototypeId > 0) {
      const protos = (
        this.client as unknown as {
          world?: {
            entityManager?: {
              prototypes?: Map<
                string,
                {
                  readonly base?: {
                    readonly flags?: { readonly has?: (f: string) => boolean } | readonly string[]
                  }
                }
              >
            }
          }
        }
      ).world?.entityManager?.prototypes
      const flags = protos?.get(String(item.prototypeId))?.base?.flags
      if (
        Array.isArray(flags)
          ? flags.includes('CannotDamage')
          : Boolean((flags as { readonly has?: (f: string) => boolean } | undefined)?.has?.('CannotDamage'))
      ) {
        return true
      }
    }
    return false
  }

  degradeItemDurability(
    item: { readonly id: string; readonly label: string; readonly type?: string; readonly prototypeId?: number } | undefined,
    wearAmount = 2,
  ): { condition: number; maxCondition: number; brokeNow: boolean } | null {
    if (!item) return null
    const cur = this.getItemDurability(item)
    if (!cur) return null
    if (this.isItemUnbreakable(item)) {
      return { condition: cur.condition, maxCondition: cur.maxCondition, brokeNow: false }
    }
    const prev = cur.condition
    const nextCond = Math.max(0, prev - Math.max(1, Math.trunc(wearAmount)))
    const updated = { condition: nextCond, maxCondition: cur.maxCondition }
    this.itemDurability.set(item.id, updated)
    const brokeNow = prev > 0 && nextCond <= 0
    if (brokeNow) {
      this.pushLog(`Warning: ${item.label} has broken (0/${cur.maxCondition} durability)! Repair it soon.`)
    }
    return { ...updated, brokeNow }
  }

  async repairInventoryItem(
    itemQuery?: string,
    options?: { readonly preWear?: number },
  ) {
    return repairInventoryItemImpl(this, itemQuery, options)
  }

  async useNpcService(
    service: 'repair' | 'identify' | 'heal' | 'inn-bed' | 'train',
    options?: {
      readonly itemQuery?: string
      readonly npcName?: string
      readonly spawnUnidentifiedIfNone?: boolean
      readonly skillQuery?: string
    },
  ) {
    return useNpcServiceImpl(this, service, options)
  }

  async gambleWithNpc(
    wagerGold = 50,
    options?: { readonly npcName?: string; readonly forItem?: boolean; readonly roll?: number },
  ) {
    return gambleWithNpcImpl(this, wagerGold, options)
  }

  findNearbyLivingHostile(
    maxDistTiles = 18,
  ): { readonly id: string; readonly name: string; readonly distance: number } | null {
    return findNearbyLivingHostileImpl(this, maxDistTiles)
  }

  syncPlayerStealthVisual(prowling: boolean): void {
    const snapActor = this.controller.viewModel.snapshot?.actor
    const clientAny = this.client as unknown as {
      player?: { visual?: { classes?: { current?: { sprite?: { iso?: { alpha?: number; tint?: number } } } } } }
      setBetaLocomotionContext?: (ctx: {
        prowling?: boolean
        prowlTraining?: 'none' | 'apprentice' | 'expert' | 'master'
        dexterity?: number
        strength?: number
        carriedWeight?: number
        maxCarry?: number
        race?: string
      }) => void
    }
    const iso = clientAny.player?.visual?.classes?.current?.sprite?.iso
    if (iso) {
      iso.alpha = prowling ? 0.52 : 1.0
    }
    const prowlTraining = snapActor?.skills?.prowling?.training ?? 'none'
    clientAny.setBetaLocomotionContext?.({
      prowling,
      prowlTraining,
      dexterity: this.getEffectiveAttribute('dexterity'),
      strength: this.getEffectiveAttribute('strength'),
      race: snapActor?.race ?? this.heroIdentity?.race ?? 'Human',
    })
  }

  async toggleProwl(desired?: boolean): Promise<{ ok: boolean; prowling: boolean; fateUsed: boolean }> {
    const wasProwling = Boolean(this.controller.viewModel.snapshot?.actor.prowling)
    const wantEnable = typeof desired === 'boolean' ? desired : !wasProwling
    const hostile = wantEnable ? this.findNearbyLivingHostile(10) : null
    const res = (await this.dispatchGameplay('toggle-prowl', {
      enabled: wantEnable,
      hostileNearby: Boolean(hostile),
      observerPerception: hostile ? 10 : 0,
      roll: hostile ? 25 : 10,
    })) as { prowling?: boolean; fateUsed?: boolean } | null
    const prowling = Boolean(res?.prowling ?? this.controller.viewModel.snapshot?.actor.prowling)
    const fateUsed = Boolean(res?.fateUsed)
    this.syncPlayerStealthVisual(prowling)
    this.pushLog(
      prowling
        ? `Entered stealth (Prowling — hidden in shadow${fateUsed ? ', Fate Point: Force Prowl!' : ''}).`
        : wantEnable && hostile
          ? `Failed to enter Prowling — spotted by ${hostile.name}!`
          : 'Exited stealth.',
    )
    this.scheduleSync(0)
    return { ok: true, prowling, fateUsed }
  }

  async pickLockWorldTarget(targetQuery?: string) {
    return pickLockWorldTargetImpl(this, targetQuery)
  }

  async pickPocketWorldNpc(targetQuery?: string) {
    return pickPocketWorldNpcImpl(this, targetQuery)
  }

  async spotAndDisarmWorldTraps(
    action: 'spot' | 'disarm' = 'spot',
    targetQuery?: string,
  ) {
    return spotAndDisarmWorldTrapsImpl(this, action, targetQuery)
  }

  getKeyringItems(): ItemRow[] {
    const em = (
      this.client as unknown as {
        world?: {
          entityManager?: {
            entities?: Map<string, { readonly sourcePath?: string; readonly id?: string; readonly key?: { readonly keyId?: number }; readonly Key?: { readonly keyId?: number } }>
            prototypes?: Map<string, { readonly key?: { readonly keyId?: number }; readonly Key?: { readonly keyId?: number } }>
          }
        }
      }
    ).world?.entityManager
    return this.getUnifiedInventoryItems()
      .filter(i => {
        if (/auto skeleton key|lockpick/i.test(i.label)) return false
        return i.type === 'Key' || typeof i.keyId === 'number' || /\bkey\b|passkey|combination/i.test(i.label)
      })
      .map(i => {
        if (typeof i.keyId === 'number' && i.keyId > 0) return i
        let resolvedKeyId: number | undefined
        if (em?.entities && typeof em.entities.values === 'function') {
          const cleanId = i.id.replace(/^stolen:/, '')
          for (const ent of em.entities.values()) {
            if (ent?.sourcePath === cleanId || ent?.id === cleanId) {
              const kid = ent.key?.keyId ?? ent.Key?.keyId
              if (typeof kid === 'number' && kid > 0) resolvedKeyId = kid
              break
            }
          }
        }
        if (resolvedKeyId === undefined && typeof i.prototypeId === 'number' && em?.prototypes) {
          const p = em.prototypes.get(String(i.prototypeId))
          const kid = p?.key?.keyId ?? p?.Key?.keyId
          if (typeof kid === 'number' && kid > 0) resolvedKeyId = kid
        }
        return resolvedKeyId !== undefined ? { ...i, keyId: resolvedKeyId } : i
      })
  }

  inflictCharacterCondition(
    kind: 'crippled-arm' | 'eye-injury' | 'head-trauma' | 'crippled-leg' | 'scar' | 'poison' = 'crippled-arm',
    poisonDelta = 0,
  ) {
    return inflictCharacterConditionImpl(this, kind, poisonDelta)
  }

  async useMedicalHealSkill(options?: { readonly neutralizePoison?: boolean }) {
    return useMedicalHealSkillImpl(this, options)
  }

  async awardFatePoint(deedId: string): Promise<{ ok: boolean; deedId: string; awarded: boolean; fatePoints: number }> {
    const res = (await this.dispatchGameplay('award-fate', { deedId })) as { awarded?: boolean; fatePoints?: number } | null
    const awarded = Boolean(res?.awarded)
    const fatePoints = res?.fatePoints ?? this.controller.viewModel.snapshot?.actor.fatePoints ?? 0
    if (awarded) {
      this.pushLog(`Earned a Fate Point (${deedId})! Total Fate Points: ${fatePoints}.`)
    }
    this.scheduleSync(0)
    return { ok: true, deedId, awarded, fatePoints }
  }

  async queueFatePower(
    action: string,
    grantDeedId?: string,
  ) {
    return queueFatePowerImpl(this, action, grantDeedId)
  }

  async restParty(
    kind:
      | '1-hour'
      | '2-hours'
      | '4-hours'
      | '8-hours'
      | 'until-morning'
      | 'until-evening'
      | 'until-healed' = 'until-healed',
  ) {
    return restPartyImpl(this, kind)
  }

  computeEncumbranceStatus(weight: number, capacity: number): {
    readonly band: 'none' | 'light' | 'moderate' | 'medium' | 'significant' | 'heavy' | 'severe' | 'overloaded'
    readonly speedPenalty: number
    readonly fatigueMult: number
    readonly cannotRun: boolean
  } {
    const ratio = capacity > 0 ? weight / capacity : 0
    if (ratio > 1) return { band: 'overloaded', speedPenalty: 6, fatigueMult: 3, cannotRun: true }
    if (ratio >= 0.9) return { band: 'severe', speedPenalty: 4, fatigueMult: 2.5, cannotRun: false }
    if (ratio >= 0.75) return { band: 'heavy', speedPenalty: 3, fatigueMult: 2, cannotRun: false }
    if (ratio >= 0.6) return { band: 'significant', speedPenalty: 2, fatigueMult: 1.5, cannotRun: false }
    if (ratio >= 0.45) return { band: 'medium', speedPenalty: 1, fatigueMult: 1.25, cannotRun: false }
    if (ratio >= 0.3) return { band: 'moderate', speedPenalty: 1, fatigueMult: 1, cannotRun: false }
    if (ratio >= 0.15) return { band: 'light', speedPenalty: 0, fatigueMult: 1, cannotRun: false }
    return { band: 'none', speedPenalty: 0, fatigueMult: 1, cannotRun: false }
  }

  setExtraCarriedStone(stone: number): { readonly ok: true; readonly extraStone: number } {
    this.extraCarriedStone = Math.max(0, Math.min(20000, Math.trunc(stone)))
    this.scheduleSync(0)
    return { ok: true, extraStone: this.extraCarriedStone }
  }

  adjustSocialState(...args: Parameters<BetaRpcActions['adjustSocialState']>): ReturnType<BetaRpcActions['adjustSocialState']> {
    return this.betaActions.adjustSocialState(...args)
  }
  dropGroundItem(...args: Parameters<BetaRpcActions['dropGroundItem']>): ReturnType<BetaRpcActions['dropGroundItem']> {
    return this.betaActions.dropGroundItem(...args)
  }
  pickupGroundItem(...args: Parameters<BetaRpcActions['pickupGroundItem']>): ReturnType<BetaRpcActions['pickupGroundItem']> {
    return this.betaActions.pickupGroundItem(...args)
  }
  bashWorldObject(...args: Parameters<BetaRpcActions['bashWorldObject']>): ReturnType<BetaRpcActions['bashWorldObject']> {
    return this.betaActions.bashWorldObject(...args)
  }
  tickPoisonStatus(...args: Parameters<BetaRpcActions['tickPoisonStatus']>): ReturnType<BetaRpcActions['tickPoisonStatus']> {
    return this.betaActions.tickPoisonStatus(...args)
  }
  reloadEquippedWeapon(...args: Parameters<BetaRpcActions['reloadEquippedWeapon']>): ReturnType<BetaRpcActions['reloadEquippedWeapon']> {
    return this.betaActions.reloadEquippedWeapon(...args)
  }
  publishTarantianHeadline(...args: Parameters<BetaRpcActions['publishTarantianHeadline']>): ReturnType<BetaRpcActions['publishTarantianHeadline']> {
    return this.betaActions.publishTarantianHeadline(...args)
  }
  throwExplosiveGrenade(...args: Parameters<BetaRpcActions['throwExplosiveGrenade']>): ReturnType<BetaRpcActions['throwExplosiveGrenade']> {
    return this.betaActions.throwExplosiveGrenade(...args)
  }
  refreshMerchantStock(...args: Parameters<BetaRpcActions['refreshMerchantStock']>): ReturnType<BetaRpcActions['refreshMerchantStock']> {
    return this.betaActions.refreshMerchantStock(...args)
  }
  recruitAuthoritativeFollower(...args: Parameters<BetaRpcActions['recruitAuthoritativeFollower']>): ReturnType<BetaRpcActions['recruitAuthoritativeFollower']> {
    return this.betaActions.recruitAuthoritativeFollower(...args)
  }
  dismissAuthoritativeFollower(...args: Parameters<BetaRpcActions['dismissAuthoritativeFollower']>): ReturnType<BetaRpcActions['dismissAuthoritativeFollower']> {
    return this.betaActions.dismissAuthoritativeFollower(...args)
  }
  evaluateItemAptitude(...args: Parameters<BetaRpcActions['evaluateItemAptitude']>): ReturnType<BetaRpcActions['evaluateItemAptitude']> {
    return this.betaActions.evaluateItemAptitude(...args)
  }
  evaluateDialogueCheck(...args: Parameters<BetaRpcActions['evaluateDialogueCheck']>): ReturnType<BetaRpcActions['evaluateDialogueCheck']> {
    return this.betaActions.evaluateDialogueCheck(...args)
  }
  identifyEnchantedGear(...args: Parameters<BetaRpcActions['identifyEnchantedGear']>): ReturnType<BetaRpcActions['identifyEnchantedGear']> {
    return this.betaActions.identifyEnchantedGear(...args)
  }
  consumeTechCharge(...args: Parameters<BetaRpcActions['consumeTechCharge']>): ReturnType<BetaRpcActions['consumeTechCharge']> {
    return this.betaActions.consumeTechCharge(...args)
  }
  evaluateEndingEpilogue(...args: Parameters<BetaRpcActions['evaluateEndingEpilogue']>): ReturnType<BetaRpcActions['evaluateEndingEpilogue']> {
    return this.betaActions.evaluateEndingEpilogue(...args)
  }
  commitCrime(...args: Parameters<BetaRpcActions['commitCrime']>): ReturnType<BetaRpcActions['commitCrime']> {
    return this.betaActions.commitCrime(...args)
  }
  resolveBounty(...args: Parameters<BetaRpcActions['resolveBounty']>): ReturnType<BetaRpcActions['resolveBounty']> {
    return this.betaActions.resolveBounty(...args)
  }
  useArcaneItem(...args: Parameters<BetaRpcActions['useArcaneItem']>): ReturnType<BetaRpcActions['useArcaneItem']> {
    return this.betaActions.useArcaneItem(...args)
  }
  tickMaintainedSpells(...args: Parameters<BetaRpcActions['tickMaintainedSpells']>): ReturnType<BetaRpcActions['tickMaintainedSpells']> {
    return this.betaActions.tickMaintainedSpells(...args)
  }
  degradeEquipment(...args: Parameters<BetaRpcActions['degradeEquipment']>): ReturnType<BetaRpcActions['degradeEquipment']> {
    return this.betaActions.degradeEquipment(...args)
  }
  evaluateLighting(...args: Parameters<BetaRpcActions['evaluateLighting']>): ReturnType<BetaRpcActions['evaluateLighting']> {
    return this.betaActions.evaluateLighting(...args)
  }
  grantPartyXp(...args: Parameters<BetaRpcActions['grantPartyXp']>): ReturnType<BetaRpcActions['grantPartyXp']> {
    return this.betaActions.grantPartyXp(...args)
  }
  performBackstab(...args: Parameters<BetaRpcActions['performBackstab']>): ReturnType<BetaRpcActions['performBackstab']> {
    return this.betaActions.performBackstab(...args)
  }
  evaluateRumors(...args: Parameters<BetaRpcActions['evaluateRumors']>): ReturnType<BetaRpcActions['evaluateRumors']> {
    return this.betaActions.evaluateRumors(...args)
  }
  resolveDamageResistance(...args: Parameters<BetaRpcActions['resolveDamageResistance']>): ReturnType<BetaRpcActions['resolveDamageResistance']> {
    return this.betaActions.resolveDamageResistance(...args)
  }
  evaluatePickpocketRisk(...args: Parameters<BetaRpcActions['evaluatePickpocketRisk']>): ReturnType<BetaRpcActions['evaluatePickpocketRisk']> {
    return this.betaActions.evaluatePickpocketRisk(...args)
  }
  evaluatePaganAltar(...args: Parameters<BetaRpcActions['evaluatePaganAltar']>): ReturnType<BetaRpcActions['evaluatePaganAltar']> {
    return this.betaActions.evaluatePaganAltar(...args)
  }
  evaluateThrowingRange(...args: Parameters<BetaRpcActions['evaluateThrowingRange']>): ReturnType<BetaRpcActions['evaluateThrowingRange']> {
    return this.betaActions.evaluateThrowingRange(...args)
  }
  evaluateHexCurse(...args: Parameters<BetaRpcActions['evaluateHexCurse']>): ReturnType<BetaRpcActions['evaluateHexCurse']> {
    return this.betaActions.evaluateHexCurse(...args)
  }
  deployMechanicalTrap(...args: Parameters<BetaRpcActions['deployMechanicalTrap']>): ReturnType<BetaRpcActions['deployMechanicalTrap']> {
    return this.betaActions.deployMechanicalTrap(...args)
  }
  distributeCoopLoot(...args: Parameters<BetaRpcActions['distributeCoopLoot']>): ReturnType<BetaRpcActions['distributeCoopLoot']> {
    return this.betaActions.distributeCoopLoot(...args)
  }
  conjureSpirit(...args: Parameters<BetaRpcActions['conjureSpirit']>): ReturnType<BetaRpcActions['conjureSpirit']> {
    return this.betaActions.conjureSpirit(...args)
  }
  craftUpgrade(...args: Parameters<BetaRpcActions['craftUpgrade']>): ReturnType<BetaRpcActions['craftUpgrade']> {
    return this.betaActions.craftUpgrade(...args)
  }
  evaluateSchedule(...args: Parameters<BetaRpcActions['evaluateSchedule']>): ReturnType<BetaRpcActions['evaluateSchedule']> {
    return this.betaActions.evaluateSchedule(...args)
  }
  castTelekinesis(...args: Parameters<BetaRpcActions['castTelekinesis']>): ReturnType<BetaRpcActions['castTelekinesis']> {
    return this.betaActions.castTelekinesis(...args)
  }
  evaluateIllusionDefense(...args: Parameters<BetaRpcActions['evaluateIllusionDefense']>): ReturnType<BetaRpcActions['evaluateIllusionDefense']> {
    return this.betaActions.evaluateIllusionDefense(...args)
  }
  snapshotExtendedSummary(...args: Parameters<BetaRpcActions['snapshotExtendedSummary']>): ReturnType<BetaRpcActions['snapshotExtendedSummary']> {
    return this.betaActions.snapshotExtendedSummary(...args)
  }
  evaluateWeather(...args: Parameters<BetaRpcActions['evaluateWeather']>): ReturnType<BetaRpcActions['evaluateWeather']> {
    return this.betaActions.evaluateWeather(...args)
  }
  recordReputation(...args: Parameters<BetaRpcActions['recordReputation']>): ReturnType<BetaRpcActions['recordReputation']> {
    return this.betaActions.recordReputation(...args)
  }
  applyBlessingOrCurse(...args: Parameters<BetaRpcActions['applyBlessingOrCurse']>): ReturnType<BetaRpcActions['applyBlessingOrCurse']> {
    return this.betaActions.applyBlessingOrCurse(...args)
  }
  readWrittenDocument(...args: Parameters<BetaRpcActions['readWrittenDocument']>): ReturnType<BetaRpcActions['readWrittenDocument']> {
    return this.betaActions.readWrittenDocument(...args)
  }
  evaluateCollegeMastery(...args: Parameters<BetaRpcActions['evaluateCollegeMastery']>): ReturnType<BetaRpcActions['evaluateCollegeMastery']> {
    return this.betaActions.evaluateCollegeMastery(...args)
  }
  commandSummonedAlly(...args: Parameters<BetaRpcActions['commandSummonedAlly']>): ReturnType<BetaRpcActions['commandSummonedAlly']> {
    return this.betaActions.commandSummonedAlly(...args)
  }
  evaluateCompanionAiTurn(...args: Parameters<BetaRpcActions['evaluateCompanionAiTurn']>): ReturnType<BetaRpcActions['evaluateCompanionAiTurn']> {
    return this.betaActions.evaluateCompanionAiTurn(...args)
  }
  evaluateFactionStanding(...args: Parameters<BetaRpcActions['evaluateFactionStanding']>): ReturnType<BetaRpcActions['evaluateFactionStanding']> {
    return this.betaActions.evaluateFactionStanding(...args)
  }
  async openRetailWrittenArchive(kind: 'book' | 'note' | 'telegram', docId: number, title?: string): Promise<{ ok: boolean; pages: number; title: string }> {
    const lore = await loadArchiveLoreCatalog()
    const pages = resolveRetailWrittenPages(kind, docId, lore)
    if (pages.length === 0) return { ok: false, pages: 0, title: title ?? `${kind} #${docId}` }
    const resolvedTitle = title ?? (kind === 'telegram' ? `Tarant Union Telegram #${docId}` : kind === 'note' ? `Recovered Note #${docId}` : `Archive Volume #${docId}`)
    this.activeWrittenDoc = {
      title: resolvedTitle,
      kind: kind === 'telegram' ? 'telegram' : kind === 'note' ? 'note' : 'book',
      pages: [...pages],
    }
    this.writtenPageIndex = 0
    await this.readWrittenDocument({ docId: String(docId), docKind: kind, title: resolvedTitle })
    this.openWindow('written')
    return { ok: true, pages: pages.length, title: resolvedTitle }
  }

  async useConsumableItem(itemName: string) {
    return useConsumableItemImpl(this, itemName)
  }

  setMovementGait(gait: 'walk' | 'run'): { readonly ok: true; readonly gait: 'walk' | 'run' } {
    this.movementGait = gait
    this.pushLog(
      `Movement gait set to ${gait === 'run' ? 'RUN (faster, drains fatigue in combat)' : 'WALK (steady, conserves fatigue)'}.`,
    )
    this.scheduleSync(0)
    return { ok: true, gait: this.movementGait }
  }

  async drainRunningFatigue(options?: {
    readonly amount?: number
    readonly tiles?: number
    readonly reason?: string
    readonly recover?: boolean
  }) {
    return drainRunningFatigueImpl(this, options)
  }

  async attackWorldEntity(
    query: string,
    options?: {
      readonly calledShot?: CalledShotZoneKind
      readonly forceCritical?:
        | 'hit'
        | 'miss'
        | 'knockdown'
        | 'stun'
        | 'weapon-break'
        | 'self-hit'
        | 'fumble-knockdown'
        | 'cripple'
      readonly fromAutoAttack?: boolean
    },
  ) {
    return attackWorldEntityImpl(this, query, options)
  }

  async travelToOverlandArea(
    queryOrId: string,
    options?: {
      readonly triggerEncounter?: boolean
      readonly encounterKind?: string
      readonly viaTeleportSpell?: boolean
    },
  ) {
    return travelToOverlandAreaImpl(this, queryOrId, options)
  }

  getAvailableFastTravelRoutesForCurrentHub(): ReadonlyArray<{
    readonly id: string
    readonly kind: 'train' | 'ship'
    readonly fromLocationId: string
    readonly toLocationId: string
    readonly destAreaId: number
    readonly destName: string
    readonly destTile: readonly [number, number]
    readonly fareGold: number
    readonly travelHours: number
    readonly bannedByMagick: boolean
    readonly label: string
  }> {
    return getAvailableFastTravelRoutesForCurrentHubImpl(this)
  }

  async bookFastTravelTicket(
    routeOrDest: string,
    preferredKind?: 'train' | 'ship',
  ) {
    return bookFastTravelTicketImpl(this, routeOrDest, preferredKind)
  }

  async resolveOverlandEncounter(strategy: 'fight' | 'evade' | 'bribe' | 'drop-wilderness' = 'fight') {
    return resolveOverlandEncounterImpl(this, strategy)
  }

  plotWorldMapWaypoint(wp: WorldMapWaypoint, append = false): void {
    plotWorldMapWaypointImpl(this, wp, append)
  }

  clearWorldMapWaypoints(): void {
    clearWorldMapWaypointsImpl(this)
  }

  popWorldMapWaypoint(): void {
    popWorldMapWaypointImpl(this)
  }

  startAnimatedOverlandJourney(options?: {
    readonly waypoints?: readonly WorldMapWaypoint[]
    readonly triggerEncounter?: boolean
    readonly encounterKind?: string
  }) {
    return startAnimatedOverlandJourneyImpl(this, options)
  }

  stopOverlandJourney(): boolean {
    return stopOverlandJourneyImpl(this)
  }

  dropPartyAtWorldCoords(w: number, s: number, label: string, travelHours = 4) {
    return dropPartyAtWorldCoordsImpl(this, w, s, label, travelHours)
  }

  recordCurrentLocalSector(): void {
    const clientAny = this.client as unknown as {
      map?: { id?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
    }
    const mapId = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
    const px = Math.round(clientAny.player?.base?.location?.x ?? 0)
    const py = Math.round(clientAny.player?.base?.location?.y ?? 0)
    if (px <= 0 && py <= 0) return
    const sx = Math.floor(px / 64)
    const sy = Math.floor(py / 64)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.visitedLocalSectors.add(`${mapId}:${sx + dx},${sy + dy}`)
      }
    }
  }

  setMapViewMode(mode: 'world' | 'local'): {
    ok: boolean
    mode: 'world' | 'local'
    noteCount: number
    visitedSectors: number
  } {
    this.mapViewMode = mode
    this.recordCurrentLocalSector()
    if (this.activeWindow !== 'overland') {
      this.openWindow('overland')
    } else {
      this.scheduleSync(0)
    }
    return {
      ok: true,
      mode: this.mapViewMode,
      noteCount: this.customMapNotes.length,
      visitedSectors: this.visitedLocalSectors.size,
    }
  }

  addMapNote(
    rawTitle: string,
    rawText = '',
    explicitTile?: readonly [number, number],
  ) {
    return addMapNoteImpl(this, rawTitle, rawText, explicitTile)
  }

  deleteMapNote(idOrTitle: string): { ok: boolean; deletedId?: string; totalNotes: number; error?: string } {
    const q = idOrTitle.trim().toLowerCase()
    if (!q) return { ok: false, totalNotes: this.customMapNotes.length, error: 'Expected note id or title' }
    const idx = this.customMapNotes.findIndex(
      n => n.id.toLowerCase() === q || n.title.toLowerCase() === q || n.title.toLowerCase().includes(q),
    )
    if (idx < 0)
      return { ok: false, totalNotes: this.customMapNotes.length, error: `No map note matched "${idOrTitle}"` }
    const [removed] = this.customMapNotes.splice(idx, 1)
    this.pushLog(`Removed Map Note "${removed!.title}".`)
    this.scheduleSync(0)
    return { ok: true, deletedId: removed!.id, totalNotes: this.customMapNotes.length }
  }

  getMapNotes(): readonly CustomMapNote[] {
    return [...this.customMapNotes]
  }

  resolveCanonicalCompanionName(rawQuery?: string): string | null {
    const q = (rawQuery ?? this.inspectedCompanionName ?? '').trim()
    const allNames = [...this.recruitedNpcNames, ...(this.latestCompanions?.companions.map(c => c.label) ?? [])]
    const unique = [...new Set(allNames)]
    if (!q) return unique[0] ?? null
    const qLower = q.toLowerCase()
    return (
      unique.find(n => n.toLowerCase() === qLower) ??
      unique.find(n => n.toLowerCase().includes(qLower) || qLower.includes(n.toLowerCase())) ??
      null
    )
  }

  resolveCompanionProfile(companionName: string): ReturnType<typeof resolveCompanionProfileFromCatalog> {
    return resolveCompanionProfileFromCatalog(companionName)
  }

  ensureCompanionGearInitialized(companionName: string): {
    readonly equipped: Map<EquipmentSlot, ItemRow>
    readonly pack: ItemRow[]
  } {
    let equipped = this.companionEquippedSlots.get(companionName)
    let pack = this.companionInventories.get(companionName)
    if (!equipped || !pack) {
      const prof = this.resolveCompanionProfile(companionName)
      if (!equipped) {
        equipped = new Map<EquipmentSlot, ItemRow>()
        for (const { slot, item } of prof.starterEquipped) {
          equipped.set(slot, { ...item, equippedSlot: slot })
        }
        this.companionEquippedSlots.set(companionName, equipped)
      }
      if (!pack) {
        pack = prof.starterPack.map(i => ({ ...i }))
        this.companionInventories.set(companionName, pack)
      }
    }
    return { equipped, pack }
  }

  computeCompanionWeaponBonus(companionName: string) {
    return computeCompanionWeaponBonusImpl(this, companionName)
  }

  getCompanionRosterSummary() {
    return getCompanionRosterSummaryImpl(this)
  }

  async manageFollowerGear(
    action: 'inspect-inventory' | 'inspect-sheet' | 'hero' | 'give' | 'take' | 'equip' | 'unequip' | 'order',
    followerQuery?: string,
    itemQuery?: string,
    orderArg?: 'follow' | 'wait',
  ) {
    return manageFollowerGearImpl(this, action, followerQuery, itemQuery, orderArg)
  }

  buildRetailEntityLoot(ent: unknown, sourceId: string): ItemRow[] {
    return buildRetailEntityLootImpl(this, ent, sourceId)
  }

  async lootCurrentContainer(
    action: 'take-all' | 'take' | 'close',
    itemId?: string,
  ) {
    return lootCurrentContainerImpl(this, action, itemId)
  }

  async putItemIntoCurrentContainer(itemId: string) {
    return putItemIntoCurrentContainerImpl(this, itemId)
  }

  async dropInventoryItemToGround(itemId: string) {
    return dropInventoryItemToGroundImpl(this, itemId)
  }

  async pickupDroppedWorldItem(droppedId: string) {
    return pickupDroppedWorldItemImpl(this, droppedId)
  }

  lookupSubMapTransition(ent: unknown): SubMapTransition | null {
    const fallbackMapId = (this.client as unknown as { map?: { id?: string } }).map?.id ?? ''
    return lookupSubMapTransitionFromCatalog(ent, fallbackMapId)
  }

  syncStoryDrivenWorldEntities(): void {
    return syncStoryDrivenWorldEntitiesImpl(this)
  }

  async transitionToSubMap(
    targetMapId: string,
    tileX: number,
    tileY: number,
    label: string,
  ) {
    return transitionToSubMapImpl(this, targetMapId, tileX, tileY, label)
  }

  interruptPlayerActions(options?: { readonly keepAutoAttack?: boolean }): number {
    this.playerActionEpoch += 1
    if (!options?.keepAutoAttack) {
      stopRealtimeAutoAttack(this)
    }
    cancelActiveJourneyRaf(this)
    return this.playerActionEpoch
  }

  async approachWorldTile(
    candidateTiles: readonly (readonly [number, number])[],
    timeoutMs = 6000,
    expectedEpoch = this.playerActionEpoch,
  ): Promise<boolean> {
    if (this.disposed || this.playerActionEpoch !== expectedEpoch) return false
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: { isTileBlocked?: (x: number, y: number) => boolean }
      retargetAuthoritativePlayerMove?: (dest: [number, number]) => Promise<unknown>
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const moveFn =
      typeof clientAny.retargetAuthoritativePlayerMove === 'function'
        ? (dest: [number, number]) => clientAny.retargetAuthoritativePlayerMove!(dest)
        : typeof clientAny.movePlayerTo === 'function'
          ? (dest: [number, number]) => clientAny.movePlayerTo!(dest)
          : null
    if (!moveFn) return true
    const [hx, hy] = getHeroTile(this)
    const isBlocked = clientAny.map?.isTileBlocked
    const orderedCandidates = [...candidateTiles].sort((a, b) => {
      const aBlocked = typeof isBlocked === 'function' && isBlocked.call(clientAny.map, a[0], a[1]) ? 1 : 0
      const bBlocked = typeof isBlocked === 'function' && isBlocked.call(clientAny.map, b[0], b[1]) ? 1 : 0
      if (aBlocked !== bBlocked) return aBlocked - bBlocked
      return Math.hypot(a[0] - hx, a[1] - hy) - Math.hypot(b[0] - hx, b[1] - hy)
    })
    for (const [tx, ty] of orderedCandidates) {
      if (this.disposed || this.playerActionEpoch !== expectedEpoch) return false
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          moveFn([tx, ty]),
          new Promise<void>(resolve => {
            timer = setTimeout(resolve, timeoutMs)
          }),
        ])
        if (this.disposed || this.playerActionEpoch !== expectedEpoch) return false
        const [endX, endY] = getHeroTile(this)
        if (Math.hypot(endX - tx, endY - ty) <= 1.6) {
          return true
        }
      } catch {
        if (this.disposed || this.playerActionEpoch !== expectedEpoch) return false
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    }
    return false
  }

  cancelFollowerTween(followerName: string): void {
    const ent = this.recruitedFollowerEntities.get(followerName)
    if (ent) cancelEntityStepTween(ent)
  }

  cancelAllCombatTweens(): void {
    cancelAllEntityStepTweens()
  }

  async interactWithWorldEntity(query: string) {
    return interactWithWorldEntityImpl(this, query)
  }

  readonly onWorldObjectClick = (gameObject: unknown) => {
    if (this.disposed || !gameObject || typeof gameObject !== 'object') return
    const data = (gameObject as { data?: Record<string, unknown> }).data
    if (!data || data.scriptOff === true) return
    const baseType = (data.base as { type?: unknown } | undefined)?.type
    const t = typeof baseType === 'string' ? baseType : typeof data.type === 'string' ? data.type : ''
    if (t === 'Tile' || t === 'Facade') {
      this.interruptPlayerActions()
      return
    }
    const subTrans = this.lookupSubMapTransition(data)
    const sourcePath =
      typeof data.sourcePath === 'string' && data.sourcePath
        ? data.sourcePath
        : typeof data.id === 'string'
          ? data.id
          : ''
    const spClick = sourcePath.toLowerCase()
    const isAltarScenery = PAGAN_GOD_ALTARS.some(a => a.uuids.some(u => spClick.includes(u)))
    const hasSceneryUseScript =
      t === 'Scenery' && hasEntityUseOrTransferScriptBinding(this, data as Record<string, unknown>, sourcePath)
    if (
      !t ||
      (t === 'Scenery' && !subTrans && !isAltarScenery && !hasSceneryUseScript) ||
      t === 'Wall'
    )
      return
    if (!sourcePath) return
    if (t === 'Npc') {
      const rec = data as Record<string, unknown>
      const base = rec.base as { health?: { damage?: number } } | undefined
      const critter = rec.critter as { deathTime?: number } | undefined
      const anim = (rec.visual as { classes?: { current?: { animation?: string } } } | undefined)?.classes?.current
        ?.animation
      const isDead = anim === 'FallDown' || anim === 'Death' || (base?.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
      const dispName = this.resolveEntityDisplayName(rec)
      const isFollower = this.recruitedNpcNames.has(dispName) || [...this.recruitedFollowerEntities.values()].includes(rec)
      const forceAttack =
        !isDead &&
        !isFollower &&
        (this.lastPointerAltKey ||
          Boolean(this.controller.viewModel.snapshot?.combat.active) ||
          isWorldNpcCurrentlyHostile(this, rec, sourcePath))
      if (forceAttack) {
        this.interruptPlayerActions()
        void this.attackWorldEntity(sourcePath).catch(() => {})
        return
      }
    }
    this.interruptPlayerActions()
    if (!subTrans && t !== 'Container') {
      const clientAny = this.client as unknown as {
        getInteractionTarget?: (id: string) => { usable?: boolean } | undefined
      }
      const nativeTarget = clientAny.getInteractionTarget?.(sourcePath)
      if (nativeTarget && nativeTarget.usable !== false) return
    }
    void this.interactWithWorldEntity(sourcePath).catch(() => {})
  }

  openWrittenDocument(doc: WrittenDocumentView): void {
    this.activeWrittenDoc = doc
    this.writtenPageIndex = 0
    this.writtenBookmarked = false
    this.openWindow('written')
  }

  getExecutedWorldScripts() {
    return getExecutedWorldScriptsImpl(this)
  }

  ensureMapDialogueBindings(mapName: string): void {
    if (
      !mapName ||
      this.mapDialogueBindings.has(mapName) ||
      this.mapDialogueBindingsLoading.has(mapName) ||
      typeof fetch !== 'function'
    )
      return
    this.mapDialogueBindingsLoading.add(mapName)
    void fetch(`asset://${encodeURIComponent(mapName)}/entity-dialogue-bindings.json`)
      .then(res => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          this.mapDialogueBindings.set(
            mapName,
            raw as Record<
              string,
              {
                readonly dialogId: number | null
                readonly dialoguePath: string | null
                readonly firstHeartbeatId: number | null
                readonly nameIndex?: number | null
                readonly descIndex?: number | null
              }
            >,
          )
          triggerLoadedMapEntityScriptsImpl(this)
          this.scheduleSync(0)
        }
      })
      .catch(() => {})
      .finally(() => {
        this.mapDialogueBindingsLoading.delete(mapName)
      })
  }

  resolveNpcDialoguePath(mapName: string, targetId: string, targetName: string): string | null {
    const bindings = mapName ? this.mapDialogueBindings.get(mapName) : undefined
    if (bindings) {
      const exact = bindings[targetId]
      if (exact?.dialoguePath) return exact.dialoguePath
      const lowerId = targetId.toLowerCase()
      for (const [relPath, entry] of Object.entries(bindings)) {
        if (
          entry.dialoguePath &&
          (relPath.toLowerCase() === lowerId ||
            relPath.toLowerCase().endsWith(lowerId) ||
            lowerId.endsWith(relPath.toLowerCase()))
        ) {
          return entry.dialoguePath
        }
      }
    }
    const lowerName = (targetName || '').toLowerCase()
    if (lowerName.includes('virgil') || targetId.includes('63CD9DA0')) return 'dialogue/01324virgil.json'
    return null
  }

  getEffectiveSkillState(rawSkillId: string): {
    readonly skillId: string
    readonly label: string
    readonly ranks: number
    readonly training: 'none' | 'apprentice' | 'expert' | 'master'
    readonly tierNum: 0 | 1 | 2 | 3
  } {
    const norm = rawSkillId.trim().toLowerCase().replaceAll('_', '-')
    const troika = TROIKA_SKILL_BY_INDEX.find(s => s.id === norm || s.label.toLowerCase() === norm)
    const skillId = troika?.id ?? norm
    const label = troika?.label ?? skillId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
    const actorSkills = this.controller.viewModel.snapshot?.actor.skills ?? {}
    const snapEntry = actorSkills[skillId] ?? actorSkills[skillId.replaceAll('-', '_')]
    const snapRanks = snapEntry?.ranks ?? 0
    const localRanks = this.localSkillRanks.get(skillId) ?? 0
    const ranks = Math.min(5, Math.max(snapRanks, localRanks))
    const tierOrder = { none: 0, apprentice: 1, expert: 2, master: 3 } as const
    const snapTraining = snapEntry?.training ?? 'none'
    const localTraining = this.localSkillTraining.get(skillId) ?? 'none'
    const training = tierOrder[localTraining] >= tierOrder[snapTraining] ? localTraining : snapTraining
    return {
      skillId,
      label,
      ranks,
      training,
      tierNum: tierOrder[training],
    }
  }

  async allocateSkill(
    rawSkillId: string,
    delta = 1,
  ): Promise<{ ok: boolean; skillId: string; ranks?: number; training?: string; error?: string }> {
    const state = this.getEffectiveSkillState(rawSkillId)
    const cp = this.controller.viewModel.snapshot?.actor.unspentPoints ?? 0
    if (delta > 0 && cp <= 0) {
      this.pushLog('No unspent Character Points available.')
      this.scheduleSync(0)
      return { ok: false, skillId: state.skillId, error: 'No unspent Character Points available' }
    }
    const steps = Math.max(1, Math.abs(Math.trunc(delta)))
    const dir = delta < 0 ? -1 : 1
    let lastOutcome: Record<string, unknown> | null = null
    for (let s = 0; s < steps; s++) {
      lastOutcome = await this.dispatchGameplay('allocate-skill', { skillId: state.skillId, delta: dir })
      if (!lastOutcome) break
    }
    if (!lastOutcome) {
      this.scheduleSync(0)
      return {
        ok: false,
        skillId: state.skillId,
        ranks: state.ranks,
        training: state.training,
        error: 'Skill allocation refused by authority',
      }
    }
    const updatedSnap = this.controller.viewModel.snapshot?.actor.skills[state.skillId]
    const nextRanks = updatedSnap?.ranks ?? Math.min(5, Math.max(0, state.ranks + dir * steps))
    this.localSkillRanks.set(state.skillId, nextRanks)
    if (state.skillId === 'persuasion') {
      this.persuasionQuarterRanks = Math.max(this.persuasionQuarterRanks, nextRanks * 4)
    }
    this.pushLog(`Trained ${state.label} (Rank ${nextRanks}/5).`)
    this.scheduleSync(0)
    return {
      ok: true,
      skillId: state.skillId,
      ranks: nextRanks,
      training: updatedSnap?.training ?? state.training,
    }
  }

  async allocateAttribute(statId: string, delta = 1): Promise<{ ok: boolean; statId: string; delta: number }> {
    const norm = statId.trim().toLowerCase()
    const maybeSkill = TROIKA_SKILL_BY_INDEX.find(
      s => s.id === norm.replaceAll('_', '-') || s.label.toLowerCase() === norm,
    )
    if (maybeSkill) {
      const sk = await this.allocateSkill(maybeSkill.id, delta)
      return { ok: sk.ok, statId: maybeSkill.id, delta: sk.ok ? delta : 0 }
    }
    const outcome = await this.dispatchGameplay('allocate-attribute', { statId: norm, delta })
    if (!outcome) {
      this.scheduleSync(0)
      return { ok: false, statId: norm, delta: 0 }
    }
    // `snapshot.actor.attributes` already incorporates authoritative attribute allocations;
    // keep `allocatedAttributeBonuses` cleared so dialogue/perception/quest checks never double-count.
    this.allocatedAttributeBonuses.delete(norm)
    this.scheduleSync(0)
    return { ok: true, statId: norm, delta }
  }

  resolveSpellCatalogEntry(spellIdOrQuery: number | string) {
    const catalog = ArcanumHudController.catalogs.spells
    if (typeof spellIdOrQuery === 'number' && Number.isFinite(spellIdOrQuery)) {
      return catalog.find(s => s.spellId === Math.trunc(spellIdOrQuery)) ?? null
    }
    const q = String(spellIdOrQuery).trim()
    if (!q) return null
    if (/^\d+$/.test(q)) {
      const idNum = Number(q)
      return catalog.find(s => s.spellId === idNum) ?? null
    }
    const qLower = q.toLowerCase()
    return (
      catalog.find(s => s.name.toLowerCase() === qLower) ??
      catalog.find(s => s.name.toLowerCase().includes(qLower)) ??
      null
    )
  }

  async learnSpell(
    spellIdOrQuery: number | string,
  ) {
    return learnSpellImpl(this, spellIdOrQuery)
  }

  async castSpellOnWorldTarget(
    spellIdOrQuery: number | string,
    targetQuery?: string,
    destinationQuery?: string,
    options?: { readonly viaScroll?: boolean },
  ) {
    return castSpellOnWorldTargetImpl(this, spellIdOrQuery, targetQuery, destinationQuery, options)
  }

  async cancelMaintainedSpell(instanceIdOrQuery?: string) {
    return cancelMaintainedSpellImpl(this, instanceIdOrQuery)
  }

  deployMechanicalConstruct(
    queryOrKind = 'Automaton',
    sourceItem?: ItemRow,
  ) {
    return deployMechanicalConstructImpl(this, queryOrKind, sourceItem)
  }

  async dismissSummonedAlly(idOrQuery?: string) {
    return dismissSummonedAllyImpl(this, idOrQuery)
  }

  resolveSchematicIngredients(sc: {
    readonly id: string
    readonly name: string
    readonly source?: string
    readonly primaryDiscipline: string
    readonly degree?: number
    readonly ingredientA: string
    readonly ingredientB: string
  }): readonly [string, string] {
    return resolveSchematicIngredientsImpl(this, sc)
  }

  async learnTechDiscipline(
    disciplineOrQuery?: string,
  ) {
    return learnTechDisciplineImpl(this, disciplineOrQuery)
  }

  async learnFoundSchematic(
    schematicIdOrQuery: string,
  ) {
    return learnFoundSchematicImpl(this, schematicIdOrQuery)
  }

  async craftRetailOrBetaSchematic(schematicIdOrQuery?: string) {
    return craftRetailOrBetaSchematicImpl(this, schematicIdOrQuery)
  }

  async offerAtPaganAltar(
    altarOrQuery: PaganGodAltarSpec | string,
    sourceId = '',
  ) {
    return offerAtPaganAltarImpl(this, altarOrQuery, sourceId)
  }

  async toggleWorldPortal(
    queryOrId: string,
    forceOpen?: boolean,
  ) {
    return toggleWorldPortalImpl(this, queryOrId, forceOpen)
  }

  estimateRetailItemBasePrice(item: ItemRow): number {
    const l = item.label.toLowerCase()
    if (/^unidentified\b/i.test(item.label)) return 40
    const oamod = resolveOamodItemCombatStats(this, item, this.controller.viewModel.aptitude)
    if (oamod && oamod.worth !== null) {
      if (oamod.worth <= 0) return 0
      const dur = this.getItemDurability(item)
      const condRatio =
        dur && dur.maxCondition > 0 ? Math.max(0.1, Math.min(1, dur.condition / dur.maxCondition)) : 1
      return Math.max(1, Math.round(oamod.worth * condRatio))
    }
    if (item.id.includes('37CE6D7B') || l.includes('eye of kraka')) return 120000
    if (item.id.includes('6B6F22E4') || l.includes('falchion') || l.includes('kryggird')) return 25000
    if (item.id.includes('00696D0B') || l.includes('sword of mannox')) return 1800
    if (/armor|plate|chain|robe|suit|coat|jacket/.test(l)) return 180
    if (/rifle|pistol|revolver|sword|axe|bow|staff|mace|hammer/.test(l)) return 140
    if (/dagger|shield|helmet|boot|gauntlet|glove|ring|amulet|medallion/.test(l)) return 65
    if (/camera|passport|boot|key/.test(l)) return 50
    if (/salve|potion|wine|bread|stem|root|capacitor|filament|spring|steel/.test(l)) return 25
    return 35
  }

  resolveItemWeight(item: { readonly id?: string; readonly label: string; readonly prototypeId?: number; readonly weight?: number }): number {
    if (typeof item.weight === 'number' && Number.isFinite(item.weight) && item.weight > 0) return item.weight
    if (/gold|coin/i.test(item.label)) return 0
    const oamod = resolveOamodItemCombatStats(this, item, this.controller.viewModel.aptitude)
    if (oamod && typeof oamod.weight === 'number' && oamod.weight >= 0) return oamod.weight
    return 10
  }

  describeItemStats(
    item: { readonly id: string; readonly label: string; readonly prototypeId?: number; readonly quantity?: number; readonly type?: string },
    priceLabel?: string,
  ): { readonly statsLine: string; readonly tooltip: string } {
    const dur = this.getItemDurability(item)
    const wearApt = this.controller.viewModel.aptitude
    const base = formatOamodItemExamineSummary(this, item, {
      wearerAptitude: wearApt,
      condition: dur,
      priceLabel,
    })
    if (!this.getEffectiveClientPresentation().inventoryQol) return base

    const candStats = resolveOamodItemCombatStats(this, item, wearApt)
    const candAvgDmg =
      candStats && candStats.damageLower !== null && candStats.damageUpper !== null
        ? (candStats.damageLower + candStats.damageUpper) * 0.5
        : undefined
    const eqWpn = this.localEquippedSlots.get('weapon')
    const eqWpnStats = eqWpn ? resolveOamodItemCombatStats(this, eqWpn, wearApt) : null
    const eqAvgDmg =
      eqWpnStats && eqWpnStats.damageLower !== null && eqWpnStats.damageUpper !== null
        ? (eqWpnStats.damageLower + eqWpnStats.damageUpper) * 0.5
        : undefined

    const targetSlot = this.inferEquipmentSlot(item)
    const eqArmor = targetSlot && targetSlot !== 'weapon' ? this.localEquippedSlots.get(targetSlot) : undefined
    const eqArmorStats = eqArmor ? resolveOamodItemCombatStats(this, eqArmor, wearApt) : null

    const cmp = buildAptitudeComparisonTooltip({
      itemLabel: item.label,
      itemType: item.type,
      wearerAptitude: wearApt,
      candidateAvgDamage: candAvgDmg,
      equippedWeaponLabel: eqWpn?.label,
      equippedAvgDamage: eqAvgDmg,
      candidateAc: candStats?.acAdj ?? undefined,
      equippedArmorLabel: eqArmor?.label,
      equippedAc: eqArmorStats?.acAdj ?? undefined,
    })
    if (!cmp) return base
    return {
      statsLine: base.statsLine ? `${base.statsLine} · ${cmp}` : cmp,
      tooltip: `${base.tooltip} [${cmp}]`,
    }
  }

  /**
   * Consumes `count` units of an unequipped hero inventory item across all three
   * backing stores (`lootedRetailItems`, `snapshot.actor.inventory`, and native ECS `latestInventory`).
   */
  consumeHeroInventoryUnit(itemId: string, count = 1): void {
    const qtyToRemove = Math.max(1, Math.trunc(count))
    const lootIdx = this.lootedRetailItems.findIndex(i => i.id === itemId)
    if (lootIdx >= 0) {
      const cur = this.lootedRetailItems[lootIdx]!
      const rem = (cur.quantity ?? 1) - qtyToRemove
      if (rem > 0) {
        this.lootedRetailItems[lootIdx] = { ...cur, quantity: rem }
      } else {
        this.lootedRetailItems.splice(lootIdx, 1)
      }
      return
    }
    const unified = this.getUnifiedInventoryItems().find(i => i.id === itemId)
    const prevConsumed = this.consumedShopQuantities.get(itemId) ?? 0
    this.consumedShopQuantities.set(itemId, prevConsumed + qtyToRemove)
    if (!unified || (unified.quantity ?? 1) <= qtyToRemove) {
      this.droppedInventoryItemIds.add(itemId)
    }
    if (this.selectedInventoryItemId === itemId && (!unified || (unified.quantity ?? 1) <= qtyToRemove)) {
      this.selectedInventoryItemId = null
    }
  }

  openRetailBarter(
    npcName: string,
    npcSourceId = '',
    npcNameIndex?: number | null,
    options?: { readonly allowAfterHours?: boolean },
  ) {
    return openRetailBarterImpl(this, npcName, npcSourceId, npcNameIndex, options)
  }

  syncRetailMerchantState(): void {
    return syncRetailMerchantStateImpl(this)
  }

  async barterRetailMerchant(
    action: 'buy' | 'sell' | 'close',
    queryOrId = '',
  ) {
    return barterRetailMerchantImpl(this, action, queryOrId)
  }

  hasDialogueItem(protoOrNameId: number): boolean {
    return hasDialogueItemImpl(this, protoOrNameId)
  }

  applyRetailDialogueEffects(effects: string | undefined): void {
    return applyRetailDialogueEffectsImpl(this, effects)
  }

  async resolveNegativeDialogueScriptTarget(dlgPath: string, entryLine: number): Promise<void> {
    return resolveNegativeDialogueScriptTargetImpl(this, dlgPath, entryLine)
  }

  openRetailDialogue(
    dlgPath: string,
    npcName: string,
    reaction = 63,
    level = 1,
    npcSourceId?: string,
    npcNameIndex?: number | null,
  ): Promise<boolean> {
    return openRetailDialogueImpl(this, dlgPath, npcName, reaction, level, npcSourceId, npcNameIndex)
  }

  maybeTriggerCrashSiteOpeningDialogue(): void {
    return maybeTriggerCrashSiteOpeningDialogueImpl(this)
  }

  hideCrashSitePregenTemplates(): void {
    return hideCrashSitePregenTemplatesImpl(this)
  }

  evaluateRetailDialogueConditions(
    condStr: string | undefined,
    dlg: NonNullable<AuthoritativeGuiBridge['activeRetailDialogue']>,
  ): boolean {
    return evaluateRetailDialogueConditionsImpl(this, condStr, dlg)
  }

  resolveRetailDialogueNode() {
    return resolveRetailDialogueNodeImpl(this)
  }

  dispose(): void {
    this.disposed = true
    if (typeof globalThis !== 'undefined' && (globalThis as Record<string, unknown>).__oaGuiBridge === this) {
      delete (globalThis as Record<string, unknown>).__oaGuiBridge
    }
    if (this.unsubscribePostRender) {
      this.unsubscribePostRender()
      this.unsubscribePostRender = undefined
    }
    if (this.unsubscribeLocaleChange) {
      this.unsubscribeLocaleChange()
      this.unsubscribeLocaleChange = undefined
    }
    this.activePortholeSpec = null
    this.portholeCanvas = null
    this.portholeCtx = null
    if (this.syncTimer) {
      clearTimeout(this.syncTimer)
      this.syncTimer = undefined
    }
    if (this.keyListener) {
      window.removeEventListener('keydown', this.keyListener)
      this.keyListener = undefined
    }
    if (typeof document !== 'undefined') {
      document.body.classList.remove('oa-hud-collapsed')
      document.querySelector('[data-oa-follower-stack]')?.remove()
      document.querySelector('[data-oa-window-chrome]')?.remove()
      document.getElementById('oa-widescreen-tactical-dock')?.remove()
    }
    disposeCombatVfxLayer()
    disposeWorldTargetOverlay()
    dismissPlayerDeathOverlay()
    stopFollowerPursuitLoopImpl(this)
    stopLiveCombatLoop(this)
    this.unbindClientEvents()
    this.controller.audio.dispose()
  }

  pushLog(entry: string): void {
    if (!entry) return
    const last = this.actionLog[this.actionLog.length - 1]
    if (last === entry) return
    this.actionLog = [...this.actionLog.slice(-39), entry]
  }

  applyBetaSnapshot(snapshot: GameplaySnapshot | null): void {
    if (this.disposed || !snapshot) return
    if (snapshot.hostRules?.rulesPreset) {
      this.gameOptions.rulesPreset = formatServerRulesetLabel(snapshot.hostRules.rulesPreset)
    }
    this.controller.applySnapshot(snapshot)
    if (snapshot.activeDialogue) {
      this.switchBottomDrum('dialogPanel')
      if (this.activeWindow !== 'dialogue') this.activeWindow = 'dialogue'
    }
    this.syncCursorSprite()
    this.scheduleSync(0)
  }

  applySelectedTarget(target: BetaWorldTargetInfo | null): void {
    if (this.disposed) return
    this.controller.setSelectedTarget(target)
    syncWorldTargetOverlay(this)
    if (target) {
      this.showMessageLogInDrum = false
      this.switchBottomDrum('dialogPanel')
      this.pushLog(
        `Targeted ${target.name}${target.hp !== undefined ? ` (${target.hp}/${target.maxHp ?? target.hp} HP)` : ''}.`,
      )
    }
    this.scheduleSync(0)
  }

  applyAudioCue(cue: BetaAudioCueEvent | null): void {
    if (this.disposed || !cue) return
    void this.controller.receiveAudioCue(cue)
  }

  applyEpilogue(epilogue: BetaEpilogueSnapshot | null): void {
    if (this.disposed || !epilogue) return
    this.controller.applyEpilogue(epilogue)
    this.scheduleSync(0)
  }

  syncAreaSoundScheme(options?: {
    readonly inCombat?: boolean
    readonly mapId?: string
    readonly areaName?: string
  }): void {
    if (this.disposed) return
    const clientMap = (this.client as unknown as { map?: { id?: string; name?: string } })?.map
    const snap = this.controller.viewModel.snapshot
    const mapId = options?.mapId ?? clientMap?.id ?? clientMap?.name ?? ''
    const areaName =
      options?.areaName ??
      this.retailGameAreas[String(this.currentOverlandAreaId)]?.name ??
      (this.currentOverlandAreaId === 2 ? 'Crash Site' : mapId)
    const hour = snap?.worldClock?.hour ?? 10
    const inCombat = options?.inCombat ?? (this.inCombatMusicActive || Boolean(snap?.combat.active))
    const scheme = resolveOracleSoundScheme({
      mapId,
      areaName,
      areaId: this.currentOverlandAreaId,
      hour,
      inCombat,
      combatSeed: this.currentOverlandAreaId + this.retailKills,
      weather: this.currentWeather,
    })
    const isUnderground = /cave|mine|sewer|crypt|dungeon|bmc|clan|pit|tomb/i.test(`${mapId} ${areaName}`)
    this.controller.audio.setSpatialReverbEnabled(this.getEffectiveClientPresentation().spatialReverb)
    this.controller.audio.setAcousticZone(inferAcousticZoneFromArea(`${mapId} ${areaName}`, isUnderground))
    const sig = `${scheme.musicCue}|${scheme.ambientCue}`
    if (sig === this.lastSyncedSoundSchemeKey) return
    this.lastSyncedSoundSchemeKey = sig
    void this.controller.audio.setMusicTheme(scheme.musicCue)
    void this.controller.audio.setAmbientLoop(scheme.ambientCue)
  }

  triggerRetailEndgameEpilogue(
    endingKind: 'vendigroth-device' | 'kryggirds-falchion' | 'combat' | 'dark-alliance',
    queuedSlideIds?: readonly number[],
  ): void {
    this.epilogueCompleted = true
    this.epilogueEndingId = endingKind
    this.inCombatMusicActive = false
    this.lastPlayedDialogueVoiceKey = ''
    this.controller.audio.stopVoice()
    void this.controller.audio.setAmbientLoop('')

    const movieTrigger: RetailMovieTriggerKind =
      endingKind === 'vendigroth-device'
        ? 'endgame-vendigroth-device'
        : endingKind === 'kryggirds-falchion'
          ? 'endgame-falchion'
          : endingKind === 'dark-alliance'
            ? 'endgame-dark-alliance'
            : 'endgame-combat'

    const baseSlides = buildChoiceReactiveEpilogueSlides({
      endingKind,
      heroName: this.heroIdentity.name,
      pcAlignment: this.pcAlignment,
      questStates: this.retailQuestStates,
      recruitedFollowers: this.recruitedNpcNames,
    })
    const extraSlides =
      Array.isArray(queuedSlideIds) && queuedSlideIds.length > 0
        ? queuedSlideIds
            .filter(id => Number.isFinite(id) && id > 0)
            .slice(0, 6)
            .map(id => ({
              id: `slide-${id}`,
              heading: `Chronicle Slide #${id}`,
              text: `Recorded in the annals of Arcanum (Endgame Slide #${id}).`,
            }))
        : []
    const slides = [...baseSlides, ...extraSlides]

    const epilogueSnapshot: BetaEpilogueSnapshot = {
      endingId: endingKind,
      title: 'The Chronicles of Arcanum — Epilogue',
      slides,
    }
    this.applyEpilogue(epilogueSnapshot)
    this.openWrittenDocument({
      title: 'The Chronicles of Arcanum — Epilogue',
      kind: 'book',
      pages: slides.map(s => `${s.heading.toUpperCase()}\n\n${s.text}`),
    })
    this.renderEpilogueSlideshowOverlay(slides, endingKind)

    const protoVer = 53 as const
    void playRetailMovieTrigger(movieTrigger, { audioEngine: this.controller.audio })
      .catch(() => ({ played: false, skipped: false, keys: [] }))
      .then(() => {
        if (this.disposed) return
        void this.controller.audio.setMusicTheme('music:epilogue')
        const slideVoice = resolveOracleSlideVoiceCue(endingKind, getLoadedRetailSpeechSet())
        if (slideVoice) {
          void this.controller.receiveAudioCue({ version: protoVer, category: 'voice', soundId: slideVoice })
        }
      })
  }

  private renderEpilogueSlideshowOverlay(
    slides: ReadonlyArray<{ readonly heading: string; readonly text: string }>,
    endingKind: 'vendigroth-device' | 'kryggirds-falchion' | 'combat' | 'dark-alliance',
  ): void {
    if (typeof document === 'undefined' || slides.length === 0) return
    document.querySelector('[data-oa-epilogue-slideshow="true"]')?.remove()
    const host = document.getElementById('gui') ?? document.body
    const el = document.createElement('div')
    el.setAttribute('data-oa-epilogue-slideshow', 'true')
    el.style.cssText =
      'position:fixed;inset:0;z-index:9900;background:radial-gradient(circle at 50% 35%,rgba(38,26,16,0.96),rgba(10,7,5,0.98));display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px;color:#eadcc2;font-family:Georgia,serif;text-align:center;'
    let slideIdx = 0
    const protoVer = 53 as const
    const draw = () => {
      const cur = slides[slideIdx] ?? slides[0]!
      el.innerHTML = `
        <div style="max-width:660px;width:100%;border:2px solid #b58d46;background:rgba(20,14,10,0.92);box-shadow:0 18px 48px rgba(0,0,0,0.88);padding:28px 34px;border-radius:6px">
          <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#c79f59;margin-bottom:8px">The Chronicles of Arcanum · Slide ${slideIdx + 1} of ${slides.length}</div>
          <div style="font-size:24px;font-weight:700;color:#f3e3c3;margin-bottom:16px">${escapeHtml(cur.heading)}</div>
          <div style="font-size:15px;line-height:1.65;color:#dfd0b4;min-height:110px;white-space:pre-line;margin-bottom:24px">${escapeHtml(cur.text)}</div>
          <div style="display:flex;gap:12px;justify-content:center">
            <button type="button" class="oa-sprite-mini-btn" data-epilogue-prev="1" style="padding:7px 16px"${slideIdx === 0 ? ' disabled' : ''}>Previous</button>
            ${
              slideIdx + 1 < slides.length
                ? `<button type="button" class="oa-sprite-mini-btn" data-epilogue-next="1" style="padding:7px 18px">Next Chronicle</button>`
                : `<button type="button" class="oa-sprite-mini-btn" data-epilogue-close="1" style="padding:7px 18px">Finish Epilogue</button>`
            }
            <button type="button" class="oa-sprite-mini-btn" data-epilogue-close="1" style="padding:7px 14px">Close</button>
          </div>
        </div>`
      el.querySelector<HTMLButtonElement>('[data-epilogue-prev]')?.addEventListener('click', e => {
        e.stopPropagation()
        if (slideIdx > 0) {
          slideIdx--
          draw()
        }
      })
      el.querySelector<HTMLButtonElement>('[data-epilogue-next]')?.addEventListener('click', e => {
        e.stopPropagation()
        if (slideIdx + 1 < slides.length) {
          slideIdx++
          const cue = resolveOracleSlideVoiceCue(endingKind, getLoadedRetailSpeechSet())
          if (cue) void this.controller.receiveAudioCue({ version: protoVer, category: 'voice', soundId: cue })
          draw()
        }
      })
      el.querySelectorAll<HTMLButtonElement>('[data-epilogue-close]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation()
          el.remove()
        })
      })
    }
    draw()
    host.appendChild(el)
  }

  playMovieTrigger(
    trigger: RetailMovieTriggerKind,
    options?: { readonly autoSkipMs?: number },
  ): Promise<PlayMovieQueueResult> {
    return playRetailMovieTrigger(trigger, {
      audioEngine: this.controller.audio,
      ...(options?.autoSkipMs !== undefined ? { autoSkipMs: options.autoSkipMs } : {}),
    })
  }

  getMoviePlayerState(): ActiveMovieStatus {
    return getActiveRetailMovieState()
  }

  skipActiveMovie(entireQueue = true): boolean {
    return skipActiveRetailMovie(entireQueue)
  }

  getFacWalkMask(idOrHex: number | string) {
    return getLoadedFacWalkMask(idOrHex)
  }

  isFacadeSubtileWalkable(idOrHex: number | string, x: number, y: number): boolean {
    return isFacadeCellWalkable(idOrHex, x, y)
  }

  advanceRetailQuest(
    questId: number,
    nextState: number,
    options?: { readonly giverReaction?: number },
  ): OracleQuestTransitionResult | null {
    if (!Number.isFinite(questId) || !Number.isFinite(nextState)) return null
    const prev = this.retailQuestStates.get(questId) ?? 0
    const snapActor = this.controller.viewModel.snapshot?.actor
    const prevLevel = snapActor?.level ?? 1
    const archiveLore = getLoadedArchiveLoreSync()
    const qKey = String(questId)
    const qRes = resolveOracleQuestTransition({
      questId,
      prevState: prev,
      nextState,
      heroLevel: prevLevel,
      heroIntelligence:
        (snapActor?.attributes.intelligence ?? 8) + (this.allocatedAttributeBonuses.get('intelligence') ?? 0),
      giverReaction: options?.giverReaction ?? 50,
      archiveQuestXpByLevel: archiveLore.questXpByLevel,
      questProse: archiveLore.quests[qKey] ?? this.retailQuestLog.quests[qKey],
      dumbQuestProse: archiveLore.questsDumb[qKey],
    })
    if (!qRes.applied) return qRes

    this.retailQuestStates.set(questId, qRes.effectiveState)
    if (qRes.storyStateFloor !== null && this.retailStoryState < qRes.storyStateFloor) {
      this.retailStoryState = qRes.storyStateFloor
    }
    if (questId === 1051 && nextState >= 2) {
      this.discoveredAreaIds.add(20)
      this.discoveredAreaIds.add(11)
    }
    if (questId === 1139 && nextState >= 2) {
      this.syncStoryDrivenWorldEntities()
    }
    const serverStatus =
      qRes.status === 'botched' ? 'failed' : qRes.status === 'completed' ? 'completed' : 'accepted'
    void this.dispatchGameplay('update-shared-quest', {
      questId: `quest-${questId}`,
      title: qRes.title,
      status: serverStatus,
      ...(qRes.xpAwarded > 0 ? { rewardXp: qRes.xpAwarded } : {}),
    }).then(res => {
      const levelsGained = typeof res?.levelsGained === 'number' ? res.levelsGained : 0
      const newLevel = typeof res?.newLevel === 'number' ? res.newLevel : (this.controller.viewModel.snapshot?.actor.level ?? prevLevel)
      if (levelsGained > 0 && !this.disposed) {
        const [hx, hy] = getHeroTile(this)
        playWorldSfx(this, 'sfx:levelup', [hx, hy])
        spawnFloatingCombatText(this, hx, hy, `LEVEL UP! (Lv ${newLevel})`, 'xp', { offsetY: -44, delayMs: 120 })
        this.pushLog(`Level Up! Reached Level ${newLevel} (+${levelsGained} Character Point${levelsGained > 1 ? 's' : ''})!`)
      }
    })

    if (qRes.alignmentDelta !== 0) {
      const persuasionMaster = this.getEffectiveSkillState('persuasion').training === 'master'
      const alShift = applyOracleAlignmentShift({
        currentAlignment: this.pcAlignment,
        rawDelta: qRes.alignmentDelta,
        isDirectUiScale: true,
        recruitedFollowers: this.recruitedNpcNames,
        persuasionMaster,
      })
      this.pcAlignment = alShift.alignment
      for (const msg of alShift.warnings) this.pushLog(msg)
      for (const dep of alShift.departedFollowers) {
        this.recruitedNpcNames.delete(dep)
        this.recruitedFollowerOrders.delete(dep)
      }
    }
    if (qRes.newspaperHeadline) {
      const dispatchLine = `The Tarantian: "${qRes.newspaperHeadline.title}"`
      if (!this.recordedRumors.includes(dispatchLine)) {
        this.recordedRumors.push(dispatchLine)
      }
      if (qRes.newspaperHeadline.reputation) {
        const fullIssuePages = buildArchiveNewspaperIssuePages({
          title: qRes.newspaperHeadline.title,
          body: qRes.newspaperHeadline.body,
        })
        void this.dispatchGameplay('publish-headline', {
          title: qRes.newspaperHeadline.title,
          body: fullIssuePages[0] ?? qRes.newspaperHeadline.body,
          reputation: qRes.newspaperHeadline.reputation,
        }).catch(() => {})
      }
    }
    if (qRes.status === 'completed') {
      this.retailXpEarned += qRes.xpAwarded
      const [hx, hy] = getHeroTile(this)
      playWorldSfx(this, 'sfx:quest-complete', [hx, hy])
      if (qRes.xpAwarded > 0) {
        spawnFloatingCombatText(this, hx, hy, `+${qRes.xpAwarded} Quest XP`, 'xp', { offsetY: -26, delayMs: 60 })
      }
      this.pushLog(
        `Completed "${qRes.title}" (+${qRes.xpAwarded} XP${qRes.alignmentDelta ? `, Alignment ${qRes.alignmentDelta > 0 ? `+${qRes.alignmentDelta}` : qRes.alignmentDelta}` : ''})!`,
      )
    } else if (qRes.status === 'botched') {
      this.pushLog(`Quest Botched: "${qRes.title}" (0 XP).`)
    } else {
      this.pushLog(`Logbook updated: "${qRes.title}" (${qRes.status}).`)
    }
    return qRes
  }

  applyContainerInteraction(container: InteractionState | null): void {
    if (this.disposed) return
    this.latestContainer = container
    if (container) {
      this.pushLog(`Opened container (${container.items?.length ?? 0} items).`)
      this.openWindow('loot')
      return
    }
    if (this.activeWindow === 'loot') {
      this.closeAllModalWindows()
      return
    }
    this.scheduleSync(0)
  }

  notifySaveSlotsUpdated(): void {
    this.scheduleSync(0)
  }

  toggleWindow(rawWindowId: ExtendedWindowId | string): void {
    const windowId = this.normalizeWindowAlias(rawWindowId)
    if (windowId === 'none' || this.activeWindow === windowId) {
      this.closeAllModalWindows()
      return
    }
    this.openWindow(windowId)
  }

  normalizeWindowAlias(raw: ExtendedWindowId | string): ExtendedWindowId {
    if (raw === 'quest' || raw === 'quests') {
      this.selectedBookTab = 'Quest'
      return 'records'
    }
    if (raw === 'logbook' || raw === 'journal') return 'records'
    if (raw === 'map' || raw === 'worldmap') return 'overland'
    if (raw === 'close') return 'none'
    return raw as ExtendedWindowId
  }

  openWindow(rawWindowId: ExtendedWindowId | string): void {
    const windowId = this.normalizeWindowAlias(rawWindowId)
    if (windowId !== 'dialogue') {
      if (this.activeRetailDialogue) {
        this.lastPlayedDialogueVoiceKey = ''
        this.controller.audio.stopVoice()
      }
      this.activeRetailDialogue = null
    }
    this.hideAllModalWidgets()
    this.activeWindow = windowId
    if (
      windowId !== 'fate' &&
      windowId !== 'loot' &&
      windowId !== 'pause' &&
      windowId !== 'options' &&
      windowId !== 'written'
    ) {
      this.controller.toggleWindow(windowId)
    }
    if (windowId !== 'none') {
      void this.controller.receiveAudioCue({ version: 53, category: 'ui', soundId: `ui:open-${windowId}` })
    }

    const mgr = this.client.guiManager
    switch (windowId) {
      case 'inventory':
        mgr.findWidget('charWin')?.show()
        mgr.findWidget('inventoryWin')?.show()
        break
      case 'loot':
        mgr.findWidget('lootWin')?.show()
        mgr.findWidget('inventoryWin')?.show()
        break
      case 'merchant':
        mgr.findWidget('barterWin')?.show()
        mgr.findWidget('inventoryWin')?.show()
        break
      case 'character':
        mgr.findWidget('characterEditor')?.show()
        this.selectedCharMainTab = 'skillsTab'
        this.client.emitUI('characterEditor:switchTab', 'skillsTab')
        void this.client.refreshCharacter?.().catch(() => {})
        break
      case 'spells':
        mgr.findWidget('characterEditor')?.show()
        this.selectedCharMainTab = 'spellsTab'
        this.client.emitUI('characterEditor:switchTab', 'spellsTab')
        break
      case 'records':
        mgr.findWidget('bookWin')?.show()
        void this.client.refreshJournal?.().catch(() => {})
        break
      case 'schematics': {
        const schemaWin = mgr.findWidget('schemaWin') as (GuiWidget & { currentDiscipline?: string }) | undefined
        if (schemaWin) {
          const discLabelMap: Record<string, string> = {
            herbology: 'Herbology',
            chemistry: 'Chemistry',
            electric: 'Electric',
            explosives: 'Explosives',
            'gun-smithy': 'Gun Smithy',
            mechanical: 'Mechanical',
            smithy: 'Smithy',
            therapeutics: 'Therapeutics',
          }
          schemaWin.currentDiscipline = discLabelMap[this.selectedDiscipline] ?? 'Herbology'
          schemaWin.show()
        }
        void this.client.refreshSchematics?.().catch(() => {})
        break
      }
      case 'overland':
        mgr.findWidget('mapWin')?.show()
        break
      case 'rest':
        mgr.findWidget('restWin')?.show()
        break
      case 'fate':
        mgr.findWidget('fateWin')?.show()
        break
      case 'pause':
        mgr.findWidget('pauseWin')?.show()
        break
      case 'options':
        mgr.findWidget('optionsWin')?.show()
        break
      case 'written':
        mgr.findWidget('writtenWin')?.show()
        break
      case 'saves':
      case 'audio':
      case 'party':
        mgr.findWidget('saveLoadWin')?.show()
        void this.dispatchGameplay('list-saves')
        break
      default:
        break
    }
    this.syncTopBarActiveButtons()
    this.scheduleSync(0)
  }

  closeAllModalWindows(): void {
    if (this.activeWindow === 'merchant') {
      if (this.activeRetailMerchant) {
        this.activeRetailMerchant = null
        this.latestMerchant = null
      } else if (this.latestMerchant?.status === 'ready') {
        void this.client.closeMerchant()
      }
    }
    this.hideAllModalWidgets()
    if (this.activeRetailDialogue) {
      this.lastPlayedDialogueVoiceKey = ''
      this.controller.audio.stopVoice()
    }
    this.activeRetailDialogue = null
    this.activeWindow = 'none'
    this.controller.closeWindows()
    this.syncTopBarActiveButtons()
    this.scheduleSync(0)
  }

  switchBottomDrum(drumId: BottomDrumId): void {
    const nextDrum: BottomDrumId = drumId !== 'dialogPanel' && this.activeBottomDrum === drumId ? 'dialogPanel' : drumId
    this.activeBottomDrum = nextDrum
    const mgr = this.client.guiManager
    for (const id of ALL_BOTTOM_DRUMS) {
      const panel = mgr.findWidget(id) ?? mgr.findWidget(`bottomWin.${id}`)
      if (!panel) continue
      if (id === nextDrum) {
        panel.show()
        panel.bringToFront()
      } else {
        panel.hide()
      }
    }
    ;(mgr.findWidget('bottomWin.skillsBtn') as GuiButton | undefined)?.setActiveState(nextDrum === 'skillsPanel')
    ;(mgr.findWidget('bottomWin.spellBtn') as GuiButton | undefined)?.setActiveState(nextDrum === 'spellsPanel')
    ;(mgr.findWidget('bottomWin.schemaBtn') as GuiButton | undefined)?.setActiveState(nextDrum === 'schematicsPanel')
    this.scheduleSync(0)
  }

  syncTopBarActiveButtons(): void {
    const mgr = this.client.guiManager
    ;(mgr.findWidget('topWin.characterBtn') as GuiButton | undefined)?.setActiveState(
      this.activeWindow === 'character' || this.activeWindow === 'spells',
    )
    ;(mgr.findWidget('topWin.logbookBtn') as GuiButton | undefined)?.setActiveState(this.activeWindow === 'records')
    ;(mgr.findWidget('topWin.mapBtn') as GuiButton | undefined)?.setActiveState(this.activeWindow === 'overland')
    ;(mgr.findWidget('topWin.inventoryBtn') as GuiButton | undefined)?.setActiveState(
      this.activeWindow === 'inventory' || this.activeWindow === 'loot' || this.activeWindow === 'merchant',
    )
  }

  syncCursorSprite(): void {
    const vm = this.controller.viewModel
    const mgr = this.client.guiManager
    if (vm.calledShot === 'head') mgr.setMouseSprite('Cursor-Called-Head')
    else if (vm.calledShot === 'arms') mgr.setMouseSprite('Cursor-Called-Arm')
    else if (vm.calledShot === 'legs') mgr.setMouseSprite('Cursor-Called-Leg')
    else if (vm.inTurnBasedCombat || vm.combatMode !== 'realtime') mgr.setMouseSprite('battlecur')
    else mgr.setMouseSprite('cursor')
  }

  hideAllModalWidgets(): void {
    const mgr = this.client.guiManager
    for (const id of ALL_MODAL_WINDOWS) {
      mgr.findWidget(id)?.hide()
    }
  }

  scheduleSync(delayMs = 16): void {
    if (this.disposed) return
    if (this.syncTimer) clearTimeout(this.syncTimer)
    this.syncTimer = setTimeout(() => {
      this.syncTimer = undefined
      if (!this.disposed) this.syncAllWidgets()
    }, delayMs)
  }

  async dispatchGameplay(
    type: string,
    payload: Record<string, unknown> = {},
  ): Promise<Record<string, unknown> | null> {
    let outcome: Record<string, unknown> | null = null
    try {
      await this.controller.audio.unlock()
      const res = (await this.callbacks.sendBetaCommand(type, payload)) as
        | { result?: { snapshot?: GameplaySnapshot; message?: string } & Record<string, unknown> }
        | undefined
      if (res?.result?.snapshot) {
        this.controller.applySnapshot(res.result.snapshot, `Completed ${type}.`)
      }
      if (res?.result?.message) this.pushLog(res.result.message)
      outcome = res?.result ?? null
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.controller.setStatus(msg)
      this.pushLog(`Failed (${type}): ${msg}`)
    }
    this.syncCursorSprite()
    this.scheduleSync(0)
    return outcome
  }

  bindKeyboard(): void {
    return bindKeyboardImpl(this)
  }

  bindUiEvents(): void {
    return bindUiEventsImpl(this)
  }

  readonly onInventory = (state: InventoryState | null) => {
    this.latestInventory = state
    this.scheduleSync(0)
  }
  readonly onCharacter = (state: CharacterState | null) => {
    this.latestCharacter = state
    this.scheduleSync(0)
  }
  readonly onConversation = (state: ConversationState | null) => {
    this.latestConversation = state
    if (state?.status === 'ready') this.switchBottomDrum('dialogPanel')
    this.scheduleSync(0)
  }
  readonly onMerchant = (state: MerchantState | null) => {
    this.latestMerchant = state
    if (state?.status === 'ready') this.openWindow('merchant')
    else if (this.activeWindow === 'merchant') this.closeAllModalWindows()
    else this.scheduleSync(0)
  }
  readonly onCompanions = (state: CompanionState | null) => {
    this.latestCompanions = state
    this.scheduleSync(0)
  }
  readonly onExamine = (state: ExamineState | null) => {
    this.latestExamine = state
    if (state?.text) this.pushLog(state.text)
    this.scheduleSync(0)
  }
  readonly onJournal = (state: JournalState | null) => {
    this.latestJournal = state
    this.scheduleSync(0)
  }
  readonly onTravel = (state: TravelState | null) => {
    this.latestTravel = state
    this.scheduleSync(0)
  }
  readonly onResources = (state: ResourcesSnapshot | null) => {
    this.latestResources = state
    this.scheduleSync(0)
  }
  readonly onChat = (msg: {
    readonly id: string
    readonly senderName: string
    readonly channel: string
    readonly text: string
  }) => {
    if (!msg || typeof msg.text !== 'string') return
    if (!this.coopChatMessages.some(m => m.id === msg.id)) {
      this.coopChatMessages = [...this.coopChatMessages.slice(-29), msg]
      this.pushLog(`[Party] ${msg.senderName}: ${msg.text}`)
      this.scheduleSync(0)
    }
  }

  bindClientEvents(): void {
    this.client.events.on('Player:InventoryUpdated', this.onInventory)
    this.client.events.on('Player:CharacterUpdated', this.onCharacter)
    this.client.events.on('Player:ConversationUpdated', this.onConversation)
    this.client.events.on('Player:MerchantUpdated', this.onMerchant)
    this.client.events.on('Player:CompanionsUpdated', this.onCompanions)
    this.client.events.on('Player:ExamineUpdated', this.onExamine)
    this.client.events.on('Player:JournalUpdated', this.onJournal)
    this.client.events.on('World:TravelUpdated', this.onTravel)
    this.client.events.on('Player:ResourcesUpdated', this.onResources)
    this.client.events.on('Game:Chat', this.onChat)
    ;(this.client.events as unknown as { on(event: string, fn: (arg: unknown) => void): void }).on(
      'Object:Click',
      this.onWorldObjectClick,
    )

    this.latestInventory = this.client.inventoryState ?? null
    this.latestCharacter = this.client.characterState ?? null
    this.latestConversation = this.client.conversationState ?? null
    this.latestMerchant = this.client.merchantState ?? null
    this.latestCompanions = this.client.companionState ?? null
    this.latestExamine = this.client.examineState ?? null
    this.latestJournal = this.client.journalState ?? null
    this.latestTravel = this.client.travelState ?? null
    this.latestResources = this.client.resourceState ?? this.client.authorityState?.resources ?? null
  }

  unbindClientEvents(): void {
    this.client.events.off('Player:InventoryUpdated', this.onInventory)
    this.client.events.off('Player:CharacterUpdated', this.onCharacter)
    this.client.events.off('Player:ConversationUpdated', this.onConversation)
    this.client.events.off('Player:MerchantUpdated', this.onMerchant)
    this.client.events.off('Player:CompanionsUpdated', this.onCompanions)
    this.client.events.off('Player:ExamineUpdated', this.onExamine)
    this.client.events.off('Player:JournalUpdated', this.onJournal)
    this.client.events.off('World:TravelUpdated', this.onTravel)
    this.client.events.off('Player:ResourcesUpdated', this.onResources)
    this.client.events.off('Game:Chat', this.onChat)
    ;(this.client.events as unknown as { off(event: string, fn: (arg: unknown) => void): void }).off(
      'Object:Click',
      this.onWorldObjectClick,
    )
  }

  async cycleCombatMode(): Promise<void> {
    const order: readonly CombatModeKind[] = ['realtime', 'turn-based', 'fast-turn-based']
    const current = this.controller.viewModel.combatMode
    const next = order[(order.indexOf(current) + 1) % order.length]!
    await this.dispatchGameplay('set-combat-mode', { mode: next })
    this.syncPlayerEquipmentAppearance()
  }

  async triggerHotbarSlot(slotIndex: number): Promise<void> {
    const vm = this.controller.viewModel
    const slot = vm.hotbar[slotIndex]
    if (!slot || slot.kind === 'empty' || !slot.targetId) return
    if (slot.kind === 'spell') {
      await this.castSpellOnWorldTarget(Number(slot.targetId), vm.selectedTarget?.id)
    } else if (slot.kind === 'schematic') {
      await this.craftRetailOrBetaSchematic(slot.targetId)
    } else if (slot.kind === 'item') {
      await this.useOrEquipInventoryItem(slot.targetId)
    } else if (slot.kind === 'skill') {
      this.client.emitUI('oa:ui:useActiveSkill', slot.targetId)
    }
  }

  bindEntryToQuickslot(kind: 'spell' | 'schematic' | 'item' | 'skill', targetId: string, name: string): void {
    const idx = this.assignSlotIndex
    const cleanName = name.trim().slice(0, 48)
    this.controller.assignHotbarSlot(idx, {
      kind,
      targetId,
      label: cleanName,
    })
    this.pushLog(`Bound ${cleanName} to Quickslot ${idx === 9 ? 0 : idx + 1}.`)
    this.assignSlotIndex = (idx + 1) % 10
    this.scheduleSync(0)
  }

  currentDisciplineSchematics() {
    const all = ArcanumHudController.catalogs.schematics.filter(s => s.primaryDiscipline === this.selectedDiscipline)
    const byType = all.filter(s => s.source === this.selectedSchematicType)
    const snap = this.controller.viewModel.snapshot
    if (this.selectedSchematicType === 'learned') {
      const learnedDegrees = snap?.actor.disciplines[this.selectedDiscipline] ?? 0
      return byType.filter(sc => (sc.degree ?? 1) <= learnedDegrees)
    }
    const knownFound = new Set<string>([...this.learnedFoundSchematicIds, ...(snap?.actor.knownSchematics ?? [])])
    return byType.filter(sc => knownFound.has(sc.id))
  }

  getPortraitAssetUrl(big = false, portraitBaseOverride?: string): string | null {
    if (!portraitBaseOverride && !this.portraitOverride) {
      const custom = big ? this.heroIdentity.customBigPortraitUrl : this.heroIdentity.customSmallPortraitUrl
      if (custom) {
        preloadDynamicIconUrls([custom])
        return custom
      }
    }
    const base = portraitBaseOverride || this.selectedPortraitBase
    const mgr = this.client.guiManager
    const id = big ? `${base}_b` : base
    const meta = mgr.getPortrait?.(id)
    const url =
      meta?.assetUrl ??
      mgr.getSprite(big ? `portrait${base}b` : `portrait${base}`)?.url ??
      null
    if (url) preloadDynamicIconUrls([url])
    return url
  }

  resolveNpcPortraitUrl(name: string, fallbackId = 'npcvirg'): string | null {
    const mgr = this.client.guiManager
    const lower = name.toLowerCase()
    let matchedId = fallbackId
    for (const [kw, pid] of NPC_PORTRAIT_BY_KEYWORD) {
      if (lower.includes(kw)) {
        matchedId = pid
        break
      }
    }
    const meta = mgr.getPortrait?.(matchedId)
    if (meta?.assetUrl) return meta.assetUrl
    return mgr.getSprite(`portrait${matchedId}`)?.url ?? null
  }

  syncRecentSkillButtons(): void {
    const mgr = this.client.guiManager
    const [s1, s2] = this.recentActiveSkills
    const m1 = ACTIVE_SKILL_META[s1] ?? ACTIVE_SKILL_META.prowl!
    const m2 = ACTIVE_SKILL_META[s2] ?? ACTIVE_SKILL_META.pickpocket!
    const b1 = mgr.findWidget('bottomWin.lastSlot1') as GuiButton | undefined
    const b2 = mgr.findWidget('bottomWin.lastSlot2') as GuiButton | undefined
    if (b1) {
      b1.baseSpriteKey = m1.sprite
      b1.setSprite(m1.sprite)
      b1.changeFrame(0)
      if (b1.element instanceof HTMLElement) b1.element.title = m1.label
      b1.onClick = () => this.client.emitUI('oa:ui:useActiveSkill', s1)
    }
    if (b2) {
      b2.baseSpriteKey = m2.sprite
      b2.setSprite(m2.sprite)
      b2.changeFrame(0)
      if (b2.element instanceof HTMLElement) b2.element.title = m2.label
      b2.onClick = () => this.client.emitUI('oa:ui:useActiveSkill', s2)
    }
  }

  async applyHeroAutoLevelScheme(
    schemeIdOrQuery?: string,
    options?: { readonly grantXp?: number; readonly cycleNext?: boolean },
  ) {
    return applyHeroAutoLevelSchemeImpl(this, schemeIdOrQuery, options)
  }

  syncDayNightLighting(snap: GameplaySnapshot | null): void {
    return syncDayNightLightingImpl(this, snap)
  }

  lastSyncedMapId = ''
  lastSyncedHeroPos: { x: number; y: number } | null = null

  syncAllWidgets(): void {
    const mgr = this.client.guiManager
    const vm = this.controller.viewModel
    const snap = vm.snapshot
    const clientAny = this.client as unknown as {
      map?: { id?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
    }
    const activeMapId = String(clientAny.map?.id ?? '')
    const rawLoc = clientAny.player?.base?.location
    const heroLoc =
      rawLoc && typeof rawLoc.x === 'number' && typeof rawLoc.y === 'number' ? { x: rawLoc.x, y: rawLoc.y } : null
    const jumpedFar =
      Boolean(heroLoc && this.lastSyncedHeroPos) &&
      Math.hypot(heroLoc!.x - this.lastSyncedHeroPos!.x, heroLoc!.y - this.lastSyncedHeroPos!.y) > 48
    if ((activeMapId && this.lastSyncedMapId && activeMapId !== this.lastSyncedMapId) || jumpedFar) {
      this.controller.setSelectedTarget(null)
    }
    if (activeMapId) this.lastSyncedMapId = activeMapId
    if (heroLoc) this.lastSyncedHeroPos = { x: heroLoc.x, y: heroLoc.y }

    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions()
    this.syncDayNightLighting(snap)
    syncMaintainedSpellAura(this, snap?.actor.maintainedSpells ?? [])
    syncDroppedWorldItemMarkers(this)
    syncSpottedTrapMarkersAndDungeonLos(this)
    this.syncTopBar(mgr, vm, snap)
    this.syncBottomBar(mgr, vm, snap)
    syncPlayerDeathFlow(this)

    if (this.activeWindow === 'inventory') {
      this.renderPaperdoll()
      this.renderBackpack()
    } else if (this.activeWindow === 'loot') {
      this.renderLootWindow()
      this.renderBackpack()
    } else if (this.activeWindow === 'merchant') {
      this.renderBarterWindow()
      this.renderBackpack()
    } else if (this.activeWindow === 'character' || this.activeWindow === 'spells') {
      this.renderCharacterAndSpells()
    } else if (this.activeWindow === 'records') {
      this.renderLogbook()
    } else if (this.activeWindow === 'schematics') {
      this.renderSchematics()
    } else if (this.activeWindow === 'overland') {
      this.renderWorldMap()
    } else if (this.activeWindow === 'rest') {
      this.renderRestModal()
    } else if (this.activeWindow === 'fate') {
      this.renderFateModal()
    } else if (this.activeWindow === 'pause') {
      this.renderPauseMenu()
    } else if (this.activeWindow === 'options') {
      this.renderOptionsMenu()
    } else if (this.activeWindow === 'written') {
      this.renderWrittenReader()
    } else if (this.activeWindow === 'saves' || this.activeWindow === 'audio' || this.activeWindow === 'party') {
      this.renderSaveAndSystemModal()
    }

    this.syncWindowChrome(mgr)
  }

  syncWindowChrome(mgr: GameClient['guiManager']): void {
    return syncWindowChromeImpl(this, mgr)
  }

  drawPortholeFrame(info: PortholeFrameInfo): void {
    return drawPortholeFrameImpl(this, info)
  }

  syncTopBar(
    mgr: GameClient['guiManager'],
    vm: ReturnType<ArcanumHudController['viewModel']['valueOf']> extends never
      ? never
      : ArcanumHudController['viewModel'],
    snap: GameplaySnapshot | null,
  ): void {
    return syncTopBarImpl(this, mgr, vm, snap)
  }

  syncBottomBar(
    mgr: GameClient['guiManager'],
    vm: ArcanumHudController['viewModel'],
    snap: GameplaySnapshot | null,
  ): void {
    return syncBottomBarImpl(this, mgr, vm, snap)
  }

  renderDialogDrum(bottomWin: GuiWidget, pcHp: number, pcMaxHp: number, pcFt: number, pcMaxFt: number): void {
    return renderDialogDrumImpl(this, bottomWin, pcHp, pcMaxHp, pcFt, pcMaxFt)
  }

  renderSkillsDrum(): void {
    return renderSkillsDrumImpl(this)
  }

  resolveSpellIconUrl(college: string, rankIndex: number): string | null {
    return resolveSpellIconUrlImpl(this, college, rankIndex)
  }

  resolveHotbarIconUrl(entry: { kind: string; targetId: string | null; label: string }): string | null {
    return resolveHotbarIconUrlImpl(this, entry)
  }

  resolveSchematicThumbUrl(name: string): string | null {
    return resolveSchematicThumbUrlImpl(this, name)
  }

  renderSpellsDrum(): void {
    return renderSpellsDrumImpl(this)
  }

  renderSchematicsDrum(): void {
    return renderSchematicsDrumImpl(this)
  }

  private readonly prototypeStatsCache = new Map<
    number,
    {
      readonly invAid: number | null
      readonly acAdj: number | null
      readonly drAdj: number | null
      readonly damageLower: number | null
      readonly damageUpper: number | null
    }
  >()
  private readonly prototypeStatsLoading = new Set<number>()

  private queuePrototypeStatsFetch(prototypeId: number): void {
    if (
      this.prototypeStatsCache.has(prototypeId) ||
      this.prototypeStatsLoading.has(prototypeId) ||
      typeof fetch !== 'function'
    )
      return
    const folder =
      prototypeId >= 6000 && prototypeId < 7000
        ? 'Weapon'
        : prototypeId >= 7000 && prototypeId < 8000
          ? 'Ammo'
          : prototypeId >= 8000 && prototypeId < 9000
            ? 'Armor'
            : prototypeId >= 9000 && prototypeId < 10000
              ? 'Gold'
              : prototypeId >= 10000 && prototypeId < 11000
                ? 'Food'
                : prototypeId >= 11000 && prototypeId < 12000
                  ? 'Scroll'
                  : prototypeId >= 13000 && prototypeId < 14000
                    ? 'Key'
                    : prototypeId >= 14000 && prototypeId < 15000
                      ? 'Written'
                      : 'Generic'
    this.prototypeStatsLoading.add(prototypeId)
    void fetch(`asset://Prototypes/${folder}/${prototypeId}.json`)
      .then(res => (res.ok ? res.json() : null))
      .then(
        (
          doc: {
            Item?: { invAid?: number }
            Armor?: {
              armorClassAdjustment?: number
              magicArmorClassAdjustment?: number
              resistanceAdjustment?: { damage?: number }
              magicResistanceAdjustment?: { damage?: number }
            }
            Weapon?: { damageLower?: number[]; damageUpper?: number[] }
          } | null,
        ) => {
          const aid = typeof doc?.Item?.invAid === 'number' ? doc.Item.invAid : null
          const acAdj =
            typeof doc?.Armor?.armorClassAdjustment === 'number'
              ? doc.Armor.armorClassAdjustment + (doc.Armor.magicArmorClassAdjustment ?? 0)
              : null
          const drAdj =
            typeof doc?.Armor?.resistanceAdjustment?.damage === 'number'
              ? doc.Armor.resistanceAdjustment.damage + (doc.Armor.magicResistanceAdjustment?.damage ?? 0)
              : null
          const damageLower =
            Array.isArray(doc?.Weapon?.damageLower) && typeof doc.Weapon.damageLower[0] === 'number'
              ? doc.Weapon.damageLower[0]
              : null
          const damageUpper =
            Array.isArray(doc?.Weapon?.damageUpper) && typeof doc.Weapon.damageUpper[0] === 'number'
              ? doc.Weapon.damageUpper[0]
              : null
          this.prototypeStatsCache.set(prototypeId, { invAid: aid, acAdj, drAdj, damageLower, damageUpper })
          if ((aid !== null || acAdj !== null || drAdj !== null || damageUpper !== null) && !this.disposed) {
            this.scheduleSync(50)
          }
        },
      )
      .catch(() => {
        this.prototypeStatsCache.set(prototypeId, {
          invAid: null,
          acAdj: null,
          drAdj: null,
          damageLower: null,
          damageUpper: null,
        })
      })
      .finally(() => {
        this.prototypeStatsLoading.delete(prototypeId)
      })
  }

  getPrototypeCombatStats(
    prototypeId?: number,
    itemQuery?: { readonly label?: string | null; readonly id?: string | null },
  ): {
    readonly invAid: number | null
    readonly acAdj: number | null
    readonly drAdj: number | null
    readonly damageLower: number | null
    readonly damageUpper: number | null
  } | null {
    const aptitude = this.controller.viewModel.snapshot?.actor.aptitude ?? 0
    const fromOamod = resolveOamodItemCombatStats(
      this,
      {
        ...(prototypeId !== undefined ? { prototypeId } : {}),
        ...(itemQuery?.id ? { id: itemQuery.id } : {}),
        ...(itemQuery?.label ? { label: itemQuery.label } : {}),
      },
      aptitude,
    )
    if (fromOamod) {
      const entry = {
        invAid: fromOamod.invAid,
        acAdj: fromOamod.acAdj,
        drAdj: fromOamod.drAdj,
        damageLower: fromOamod.damageLower,
        damageUpper: fromOamod.damageUpper,
      }
      this.prototypeStatsCache.set(fromOamod.prototypeId, entry)
      return entry
    }
    if (prototypeId === undefined || !Number.isInteger(prototypeId)) return null
    const cached = this.prototypeStatsCache.get(prototypeId)
    if (cached) return cached
    this.queuePrototypeStatsFetch(prototypeId)
    return null
  }

  resolveItemVisual(item: { label: string; prototypeId?: number; invAid?: number; id?: string }): ResolvedItemVisual {
    let invAid = item.invAid
    if (invAid === undefined) {
      const stats = this.getPrototypeCombatStats(item.prototypeId, { label: item.label, id: item.id })
      if (typeof stats?.invAid === 'number') {
        invAid = stats.invAid
      }
    }
    return resolveItemVisualFromCatalog(
      invAid !== undefined ? { ...item, invAid } : item,
      this.client.guiManager,
    )
  }

  resolveItemIconUrl(item: { label: string; prototypeId?: number }): string | null {
    return this.resolveItemVisual(item).url
  }

  resolveItemIconHtml(item: { label: string; prototypeId?: number }): string {
    const visual = this.resolveItemVisual(item)
    if (visual.url) return `<img src="${escapeHtml(visual.url)}" alt="" class="oa-inv-cell-img" />`
    return `<span class="oa-inv-cell-glyph">${escapeHtml(item.label.slice(0, 2).toUpperCase())}</span>`
  }

  previewItemInDialogDrum(label: string, detail = ''): void {
    const mgr = this.client.guiManager
    const nameW = mgr.findWidget('dialogPanel.name')
    nameW?.setValue(label)
    mgr.findWidget('dialogPanel.reaction')?.setValue(detail)
  }

  getInventoryRendererHost(): InventoryRendererHost {
    const self = this
    return {
      activeWindow: this.activeWindow,
      client: this.client,
      controller: this.controller,
      heroIdentity: this.heroIdentity,
      activeRetailMerchant: this.activeRetailMerchant,
      activeTonicBuffs: this.activeTonicBuffs,
      extraCarriedStone: this.extraCarriedStone,
      latestCompanions: this.latestCompanions,
      latestContainer: this.latestContainer,
      latestInventory: this.latestInventory,
      latestMerchant: this.latestMerchant,
      localEquippedSlots: this.localEquippedSlots,
      droppedWorldItems: this.droppedWorldItems,
      recruitedNpcNames: this.recruitedNpcNames,
      state: {
        get selectedInventoryItemId() {
          return self.selectedInventoryItemId
        },
        set selectedInventoryItemId(v: string | null) {
          self.selectedInventoryItemId = v
        },
        get inspectedCompanionName() {
          return self.inspectedCompanionName
        },
        set inspectedCompanionName(v: string | null) {
          self.inspectedCompanionName = v
        },
        get inventorySearchQuery() {
          return self.inventorySearchQuery
        },
        set inventorySearchQuery(v: string) {
          self.inventorySearchQuery = v
        },
        get inventoryCategoryFilter() {
          return self.inventoryCategoryFilter
        },
        set inventoryCategoryFilter(v: InventoryFilterCategory) {
          self.inventoryCategoryFilter = v
        },
        get inventoryAutoSort() {
          return self.inventoryAutoSort
        },
        set inventoryAutoSort(v: boolean) {
          self.inventoryAutoSort = v
        },
        get inventoryKeyringCollapsed() {
          return self.inventoryKeyringCollapsed
        },
        set inventoryKeyringCollapsed(v: boolean) {
          self.inventoryKeyringCollapsed = v
        },
        get lootScrollRow() {
          return self.lootScrollRow
        },
        set lootScrollRow(v: number) {
          self.lootScrollRow = v
        },
        get barterScrollRow() {
          return self.barterScrollRow
        },
        set barterScrollRow(v: number) {
          self.barterScrollRow = v
        },
      },
      enhancedQolEnabled: this.getEffectiveClientPresentation().inventoryQol,
      pinnedSchematicNeeds: this.resolvePinnedSchematicNeeds(),
      barterRetailMerchant: (action, itemQuery) => this.barterRetailMerchant(action, itemQuery),
      bindEntryToQuickslot: (kind, id, label) => this.bindEntryToQuickslot(kind, id, label),
      bindPartyMemberSwitcher: host => this.bindPartyMemberSwitcher(host),
      computeCompanionWeaponBonus: name => this.computeCompanionWeaponBonus(name),
      computeEncumbranceStatus: (stone, st) => this.computeEncumbranceStatus(stone, st),
      describeItemStats: (item, priceLabel) => this.describeItemStats(item, priceLabel),
      enrichItemLabel: (raw, proto, entId) => this.enrichItemLabel(raw, proto, entId),
      ensureCompanionGearInitialized: name => this.ensureCompanionGearInitialized(name),
      gambleWithNpc: (wager, opts) => this.gambleWithNpc(wager, opts),
      getItemDurability: item => this.getItemDurability(item),
      getUnifiedInventoryItems: () => this.getUnifiedInventoryItems(),
      inferEquipmentSlot: item => this.inferEquipmentSlot(item),
      lootCurrentContainer: (action, itemId) => this.lootCurrentContainer(action, itemId),
      putItemIntoCurrentContainer: itemId => this.putItemIntoCurrentContainer(itemId),
      dropInventoryItemToGround: itemId => this.dropInventoryItemToGround(itemId),
      pickupDroppedWorldItem: droppedId => this.pickupDroppedWorldItem(droppedId),
      manageFollowerGear: (action, f, it, ord) => this.manageFollowerGear(action, f, it, ord),
      previewItemInDialogDrum: (label, detail) => this.previewItemInDialogDrum(label, detail),
      pushLog: msg => this.pushLog(msg),
      resolveCanonicalCompanionName: name => this.resolveCanonicalCompanionName(name),
      resolveCompanionProfile: name => this.resolveCompanionProfile(name),
      resolveItemCombatStats: (item, apt) => resolveOamodItemCombatStats(this, item, apt),
      resolveItemVisual: item => this.resolveItemVisual(item),
      resolveItemWeight: item => this.resolveItemWeight(item),
      resolveWeaponCombatProfile: (item, apt) => resolveOamodWeaponCombatProfile(this, item, apt),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
      useNpcService: (service, opts) => this.useNpcService(service, opts),
      useOrEquipInventoryItem: itemQuery => this.useOrEquipInventoryItem(itemQuery),
      syncPlayerEquipmentAppearance: () => this.syncPlayerEquipmentAppearance(),
    }
  }

  renderPartyMemberSwitcherHtml(): string {
    return renderPartyMemberSwitcherHtmlView(this.getInventoryRendererHost())
  }

  bindPartyMemberSwitcher(root: HTMLElement): void {
    bindPartyMemberSwitcherView(this.getInventoryRendererHost(), root)
  }

  renderPaperdoll(): void {
    renderPaperdollModalView(this.getInventoryRendererHost())
  }

  renderLootWindow(): void {
    renderLootModalView(this.getInventoryRendererHost())
  }

  renderBarterWindow(): void {
    renderBarterModalView(this.getInventoryRendererHost())
  }

  renderBackpack(): void {
    renderBackpackModalView(this.getInventoryRendererHost())
  }

  renderCharacterAndSpells(): void {
    const self = this
    renderCharacterSheetModalView({
      client: this.client,
      controller: this.controller,
      latestCharacter: this.latestCharacter,
      heroIdentity: this.heroIdentity,
      pcAlignment: this.pcAlignment,
      activeInjuries: this.activeInjuries,
      activeTimedBuffs: this.activeTimedBuffs,
      activeTonicBuffs: this.activeTonicBuffs,
      extraCarriedStone: this.extraCarriedStone,
      localEquippedSlots: this.localEquippedSlots,
      latestInventory: this.latestInventory,
      archiveSchematics: this.archiveSchematics,
      completedPaganAltars: this.completedPaganAltars,
      recruitedFollowerOrders: this.recruitedFollowerOrders,
      selectedCharMainTab: this.selectedCharMainTab,
      selectedCollege: this.selectedCollege,
      selectedDiscipline: this.selectedDiscipline,
      selectedPortraitBase: this.selectedPortraitBase,
      selectedSkillCategory: this.selectedSkillCategory,
      state: {
        get selectedSchemeId() {
          return self.selectedSchemeId
        },
        set selectedSchemeId(v: string) {
          self.selectedSchemeId = v
        },
        get inspectedCompanionName() {
          return self.inspectedCompanionName
        },
        set inspectedCompanionName(v: string | null) {
          self.inspectedCompanionName = v
        },
        get portraitOverride() {
          return self.portraitOverride
        },
        set portraitOverride(v: string | null) {
          self.portraitOverride = v
        },
      },
      applyHeroAutoLevelScheme: (id, opts) => this.applyHeroAutoLevelScheme(id, opts),
      bindEntryToQuickslot: (kind, id, label) => this.bindEntryToQuickslot(kind, id, label),
      bindPartyMemberSwitcher: host => this.bindPartyMemberSwitcher(host),
      castSpellOnWorldTarget: (sp, t, d) => this.castSpellOnWorldTarget(sp, t, d),
      computeCompanionWeaponBonus: name => this.computeCompanionWeaponBonus(name),
      computeEncumbranceStatus: (stone, cap) => this.computeEncumbranceStatus(stone, cap),
      ensureCompanionGearInitialized: name => this.ensureCompanionGearInitialized(name),
      getEffectiveSkillState: id => this.getEffectiveSkillState(id),
      getPortraitAssetUrl: small => this.getPortraitAssetUrl(small),
      getUnifiedInventoryItems: () => this.getUnifiedInventoryItems(),
      learnSpell: id => this.learnSpell(id),
      learnTechDiscipline: id => this.learnTechDiscipline(id),
      renderPartyMemberSwitcherHtml: () => this.renderPartyMemberSwitcherHtml(),
      resolveCanonicalCompanionName: name => this.resolveCanonicalCompanionName(name),
      resolveCompanionProfile: name => this.resolveCompanionProfile(name),
      resolveItemCombatStats: (item, apt) => resolveOamodItemCombatStats(this, item, apt),
      resolveItemWeight: item => this.resolveItemWeight(item),
      resolveNpcPortraitUrl: (name, fallback) => this.resolveNpcPortraitUrl(name, fallback),
      resolveSpellIconUrl: (college, tier) => this.resolveSpellIconUrl(college, tier),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
      enhancedRulesEnabled:
        this.controller.viewModel.snapshot?.hostRules?.ruleset?.rulesPreset !== 'vanilla-1074' &&
        this.getEffectiveClientPresentation().inventoryQol,
      getCompanionGambitLabel: name =>
        formatFollowerGambitPresetLabel(this.followerGambitPresets.get(name) ?? 'healer-conservative'),
      cycleCompanionGambitPreset: name => this.cycleCompanionGambitPreset(name),
      requestHeroRespec: () => this.requestHeroRespec(),
    })
  }

  renderLogbook(): void {
    const self = this
    renderLogbookModalView({
      client: this.client,
      controller: this.controller,
      latestJournal: this.latestJournal,
      selectedBookTab: this.selectedBookTab,
      actionLog: this.actionLog,
      activeInjuries: this.activeInjuries,
      activePaganBlessings: this.activePaganBlessings,
      customFieldNotes: this.customFieldNotes,
      customMapNotes: this.customMapNotes,
      dialogueGlobalFlags: this.dialogueGlobalFlags,
      dialogueGlobalVariables: this.dialogueGlobalVariables,
      poisonLevel: this.poisonLevel,
      recordedRumors: this.recordedRumors,
      recordedScars: this.recordedScars,
      retailKills: this.retailKills,
      retailQuestLog: this.retailQuestLog,
      retailQuestStates: this.retailQuestStates,
      retailStoryState: this.retailStoryState,
      retailXpEarned: this.retailXpEarned,
      pcAlignment: this.pcAlignment,
      heroName: this.heroIdentity.name,
      factionStandings: this.factionStandings,
      state: {
        get bookPageIndex() {
          return self.bookPageIndex
        },
        set bookPageIndex(v: number) {
          self.bookPageIndex = v
        },
        get questFilter() {
          return self.questFilter
        },
        set questFilter(v: 'all' | 'active' | 'completed' | 'botched') {
          self.questFilter = v
        },
        get bookSearchQuery() {
          return self.bookSearchQuery
        },
        set bookSearchQuery(v: string) {
          self.bookSearchQuery = v
        },
        get pinnedQuestTitle() {
          return self.pinnedQuestTitle
        },
        set pinnedQuestTitle(v: string | null) {
          self.pinnedQuestTitle = v
        },
      },
      deleteMapNote: id => this.deleteMapNote(id),
      dispatchGameplay: (type, payload) => this.dispatchGameplay(type, payload),
      getEffectiveSkillState: id => this.getEffectiveSkillState(id),
      getKeyringItems: () => this.getKeyringItems(),
      openWindow: win => this.openWindow(win),
      openWrittenDocument: doc => this.openWrittenDocument(doc),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
      setMapViewMode: mode => this.setMapViewMode(mode),
      useMedicalHealSkill: opts => this.useMedicalHealSkill(opts),
      enhancedQolEnabled: this.getEffectiveClientPresentation().inventoryQol,
    })
  }

  renderSchematics(): void {
    const self = this
    renderSchematicsModalView({
      client: this.client,
      controller: this.controller,
      archiveSchematics: this.archiveSchematics,
      selectedDiscipline: this.selectedDiscipline,
      selectedSchematicType: this.selectedSchematicType,
      learnedFoundSchematicIds: this.learnedFoundSchematicIds,
      state: {
        get schematicPageIndex() {
          return self.schematicPageIndex
        },
        set schematicPageIndex(v: number) {
          self.schematicPageIndex = v
        },
      },
      currentDisciplineSchematics: () => this.currentDisciplineSchematics(),
      getUnifiedInventoryItems: () => this.getUnifiedInventoryItems(),
      resolveSchematicIngredients: sc => this.resolveSchematicIngredients(sc),
      resolveItemIconHtml: item => this.resolveItemIconHtml(item),
      craftRetailOrBetaSchematic: id => this.craftRetailOrBetaSchematic(id),
      bindEntryToQuickslot: (kind, id, label) => this.bindEntryToQuickslot(kind, id, label),
      getPartyCraftInventoryItems: () =>
        this.controller.viewModel.snapshot?.hostRules?.ruleset?.craftFromParty !== false
          ? [...this.recruitedNpcNames].flatMap(n => {
              const canon = this.resolveCanonicalCompanionName(n) ?? n
              return this.ensureCompanionGearInitialized(canon).pack
            })
          : [],
      isSchematicPinned: label => this.pinnedSchematicIds.has(label),
      togglePinnedSchematic: label => {
        if (this.pinnedSchematicIds.has(label)) this.pinnedSchematicIds.delete(label)
        else this.pinnedSchematicIds.add(label)
        this.scheduleSync(0)
      },
      enhancedQolEnabled: this.getEffectiveClientPresentation().inventoryQol,
    })
  }

  renderWorldMap(): void {
    const self = this
    renderWorldMapModalView({
      client: this.client,
      controller: this.controller,
      latestTravel: this.latestTravel,
      heroIdentity: this.heroIdentity,
      activeOverlandEncounter: this.activeOverlandEncounter,
      activeOverlandJourney: this.activeOverlandJourney,
      plottedWaypoints: this.plottedWaypoints,
      revealedWorldCells: this.revealedWorldCells,
      currentOverlandAreaId: this.currentOverlandAreaId,
      customMapNotes: this.customMapNotes,
      discoveredAreaIds: this.discoveredAreaIds,
      mapViewMode: this.mapViewMode,
      mapZoomMode: this.mapZoomMode,
      recruitedFollowerEntities: this.recruitedFollowerEntities,
      retailGameAreas: this.retailGameAreas,
      visitedLocalSectors: this.visitedLocalSectors,
      state: {
        get isDraggingMap() {
          return self.isDraggingMap
        },
        set isDraggingMap(v: boolean) {
          self.isDraggingMap = v
        },
        get mapDragStart() {
          return self.mapDragStart
        },
        set mapDragStart(v: [number, number]) {
          self.mapDragStart = v
        },
        get mapPanX() {
          return self.mapPanX
        },
        set mapPanX(v: number) {
          self.mapPanX = v
        },
        get mapPanY() {
          return self.mapPanY
        },
        set mapPanY(v: number) {
          self.mapPanY = v
        },
        get selectedDestinationId() {
          return self.selectedDestinationId
        },
        set selectedDestinationId(v: string | null) {
          self.selectedDestinationId = v
        },
        get localMapRadiusTiles() {
          return self.localMapRadiusTiles
        },
        set localMapRadiusTiles(v: number) {
          self.localMapRadiusTiles = v
        },
      },
      addMapNote: (title, text) => this.addMapNote(title, text),
      bookFastTravelTicket: (routeOrDest, kind) => this.bookFastTravelTicket(routeOrDest, kind),
      closeAllModalWindows: () => this.closeAllModalWindows(),
      deleteMapNote: id => this.deleteMapNote(id),
      getAvailableFastTravelRoutesForCurrentHub: () => this.getAvailableFastTravelRoutesForCurrentHub(),
      interactWithWorldEntity: q => this.interactWithWorldEntity(q),
      lookupSubMapTransition: ent => this.lookupSubMapTransition(ent),
      recordCurrentLocalSector: () => this.recordCurrentLocalSector(),
      resolveEntityDisplayName: ent => this.resolveEntityDisplayName(ent),
      resolveOverlandEncounter: choice => this.resolveOverlandEncounter(choice),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
      setMapViewMode: mode => this.setMapViewMode(mode),
      travelToOverlandArea: (area, opts) => this.travelToOverlandArea(area, opts),
      plotWorldMapWaypoint: (wp, append) => this.plotWorldMapWaypoint(wp, append),
      clearWorldMapWaypoints: () => this.clearWorldMapWaypoints(),
      popWorldMapWaypoint: () => this.popWorldMapWaypoint(),
      startAnimatedOverlandJourney: opts => this.startAnimatedOverlandJourney(opts),
      stopOverlandJourney: () => this.stopOverlandJourney(),
    })
  }

  renderFateModal(): void {
    renderFateModalView(this.getSystemModalsRendererHost())
  }

  renderRestModal(): void {
    renderRestModalView(this.getSystemModalsRendererHost())
  }

  renderPauseMenu(): void {
    renderPauseMenuView(this.getSystemModalsRendererHost())
  }

  renderOptionsMenu(): void {
    renderOptionsMenuView(this.getSystemModalsRendererHost())
  }

  renderWrittenReader(): void {
    renderWrittenReaderView(this.getSystemModalsRendererHost())
  }

  getSystemModalsRendererHost(): SystemModalsRendererHost {
    const self = this
    return {
      client: this.client,
      controller: this.controller,
      callbacks: this.callbacks,
      gameOptions: this.gameOptions,
      state: {
        get activeWrittenDoc() {
          return self.activeWrittenDoc
        },
        set activeWrittenDoc(v: WrittenDocumentView) {
          self.activeWrittenDoc = v
        },
        get writtenPageIndex() {
          return self.writtenPageIndex
        },
        set writtenPageIndex(v: number) {
          self.writtenPageIndex = v
        },
        get writtenBookmarked() {
          return self.writtenBookmarked
        },
        set writtenBookmarked(v: boolean) {
          self.writtenBookmarked = v
        },
        get optionsTab() {
          return self.optionsTab
        },
        set optionsTab(v: 'game' | 'sound' | 'video') {
          self.optionsTab = v
        },
        get saveLoadMode() {
          return self.saveLoadMode
        },
        set saveLoadMode(v: 'save' | 'load') {
          self.saveLoadMode = v
        },
      },
      closeAllModalWindows: () => this.closeAllModalWindows(),
      openWindow: win => this.openWindow(win),
      dispatchGameplay: (type, payload) => this.dispatchGameplay(type, payload),
      setPlayerRunMode: running => this.setPlayerRunMode(running),
      applyGameAndVideoOptions: () => this.applyGameAndVideoOptions(),
      syncServerRulesetPreset: label => this.syncServerRulesetPreset(label),
      loreTooltipsEnabled: () => this.getEffectiveClientPresentation().dialogueSkillTags,
      queueFatePower: power => this.queueFatePower(power),
      restParty: kind => this.restParty(kind),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
    }
  }

  getEffectiveClientPresentation(): ClientPresentationProfile {
    if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-oa-parity-800x600') === 'true') {
      return CLIENT_PRESENTATION_CLASSIC
    }
    return this.clientPresentation
  }

  restoreStoredClientPresentation(): void {
    try {
      if (typeof localStorage === 'undefined') return
      const raw = localStorage.getItem('oa:clientPresentationProfile')
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<ClientPresentationProfile>
      if (!parsed || typeof parsed !== 'object') return
      const restored = resolveClientPresentationProfile(parsed, CLIENT_PRESENTATION_ENHANCED)
      this.clientPresentation = restored
      this.gameOptions.lightingPreset = restored.preset === 'classic-1074' ? 'Classic 1:1' : 'Enhanced HD-2D'
      this.gameOptions.steampunkAtmosphere = restored.steampunkParticles ? 'On' : 'Off'
      this.gameOptions.hudLayoutMode =
        restored.hudLayout === 'enhanced-widescreen' ? 'Enhanced Widescreen' : 'Classic 800x600'
      this.gameOptions.tacticalOverlays = restored.tacticalOverlays ? 'On' : 'Off'
      this.gameOptions.spatialReverb = restored.spatialReverb ? 'On' : 'Off'
    } catch {
      /* ignore corrupt or blocked storage */
    }
  }

  togglePresentationPresetLive(): void {
    const next = toggleClientPresentationPreset(this.clientPresentation)
    this.clientPresentation = next
    const isClassic = next.preset === 'classic-1074'
    this.gameOptions.lightingPreset = isClassic ? 'Classic 1:1' : 'Enhanced HD-2D'
    this.gameOptions.steampunkAtmosphere = next.steampunkParticles ? 'On' : 'Off'
    this.gameOptions.hudLayoutMode = next.hudLayout === 'enhanced-widescreen' ? 'Enhanced Widescreen' : 'Classic 800x600'
    this.gameOptions.tacticalOverlays = next.tacticalOverlays ? 'On' : 'Off'
    this.gameOptions.spatialReverb = next.spatialReverb ? 'On' : 'Off'
    this.applyGameAndVideoOptions()
    this.showPresentationToast(`Presentation: ${formatClientPresentationLabel(next.preset)} (F9 / F11)`)
    this.scheduleSync(0)
  }

  showPresentationToast(label: string): void {
    if (typeof document === 'undefined') return
    let toast = document.querySelector<HTMLElement>('[data-oa-presentation-toast="true"]')
    if (!toast) {
      toast = document.createElement('div')
      toast.setAttribute('data-oa-presentation-toast', 'true')
      toast.style.cssText =
        'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9600;padding:4px 14px;background:rgba(16,12,8,0.92);border:1px solid #b58d46;box-shadow:0 2px 10px rgba(0,0,0,0.65);color:#f4df9e;font:600 12px Georgia,serif;letter-spacing:0.04em;pointer-events:none;border-radius:3px;transition:opacity 220ms ease;'
      ;(document.getElementById('gui') ?? document.body).appendChild(toast)
    }
    toast.textContent = label
    toast.style.opacity = '1'
    const prevTimer = Number(toast.getAttribute('data-timer-id') ?? '0')
    if (prevTimer) window.clearTimeout(prevTimer)
    const tid = window.setTimeout(() => {
      if (toast) toast.style.opacity = '0'
    }, 1800)
    toast.setAttribute('data-timer-id', String(tid))
  }

  applyGameAndVideoOptions(): void {
    const g = this.gameOptions
    const presetIsClassic = g.lightingPreset === 'Classic 1:1'
    const anySubToggleEnabled =
      g.steampunkAtmosphere === 'On' ||
      g.tacticalOverlays === 'On' ||
      g.spatialReverb === 'On' ||
      g.hudLayoutMode === 'Enhanced Widescreen'
    const allowCustomSubToggles = !presetIsClassic || (this.clientPresentation.preset === 'custom' && anySubToggleEnabled)
    this.clientPresentation = resolveClientPresentationProfile(
      {
        lightingAndShadows: !presetIsClassic && g.objectLighting === 'On',
        steampunkParticles: allowCustomSubToggles && g.steampunkAtmosphere === 'On',
        waterReflections: allowCustomSubToggles && g.steampunkAtmosphere === 'On',
        upscalingMode: presetIsClassic ? 'nearest' : 'pixel-aa',
        cameraZoomEnabled: !presetIsClassic,
        tiltShiftDof: allowCustomSubToggles && g.steampunkAtmosphere === 'On',
        hudLayout:
          allowCustomSubToggles && g.hudLayoutMode === 'Enhanced Widescreen' ? 'enhanced-widescreen' : 'classic-800x600',
        tacticalOverlays: allowCustomSubToggles && g.tacticalOverlays === 'On',
        floatingCombatText: allowCustomSubToggles && g.tacticalOverlays === 'On',
        spatialReverb: allowCustomSubToggles && g.spatialReverb === 'On',
        dialogueSkillTags: allowCustomSubToggles && g.tacticalOverlays === 'On',
        inventoryQol: allowCustomSubToggles && g.hudLayoutMode === 'Enhanced Widescreen',
      },
      presetIsClassic ? CLIENT_PRESENTATION_CLASSIC : CLIENT_PRESENTATION_ENHANCED,
    )
    const effective = this.getEffectiveClientPresentation()
    const sceneAny = (
      this.client as unknown as {
        scene?: {
          setLightingPreset?: (preset: 'classic' | 'enhanced') => void
          setClientPresentationProfile?: (profile: Partial<ClientPresentationProfile>) => void
          dynamicShadowLayer?: { container?: { visible?: boolean } }
          lightLayer?: { enabled?: boolean }
          scrollSpeed?: number
        }
      }
    ).scene
    if (sceneAny) {
      sceneAny.setClientPresentationProfile?.(effective)
      sceneAny.setLightingPreset?.(effective.lightingAndShadows ? 'enhanced' : 'classic')
      if (sceneAny.dynamicShadowLayer?.container) {
        sceneAny.dynamicShadowLayer.container.visible = effective.lightingAndShadows && g.shadows === 'On'
      }
      if (sceneAny.lightLayer && typeof sceneAny.lightLayer.enabled === 'boolean') {
        sceneAny.lightLayer.enabled = g.objectLighting === 'On'
      }
      if (typeof g.scrollSpeed === 'number') {
        sceneAny.scrollSpeed = g.scrollSpeed
      }
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-oa-presentation', effective.preset)
      document.documentElement.setAttribute('data-oa-hud-layout', effective.hudLayout)
      this.controller.audio.setSpatialReverbEnabled(effective.spatialReverb)
      const canvasHost = document.getElementById('render2d')
      if (canvasHost) {
        const brightFactor = Number((0.6 + (Math.max(0, Math.min(100, g.brightness)) / 100) * 0.8).toFixed(2))
        canvasHost.style.filter = brightFactor === 1 ? '' : `brightness(${brightFactor})`
        canvasHost.style.imageRendering = effective.upscalingMode === 'nearest' ? 'pixelated' : 'auto'
      }
      let fpsEl = document.querySelector<HTMLElement>('[data-oa-fps-badge="true"]')
      if (g.showFps === 'On') {
        if (!fpsEl) {
          fpsEl = document.createElement('div')
          fpsEl.setAttribute('data-oa-fps-badge', 'true')
          fpsEl.style.cssText =
            'position:fixed;top:6px;right:8px;z-index:9500;padding:2px 7px;background:rgba(12,9,6,0.82);border:1px solid #8a6d3b;color:#f4d258;font:600 11px monospace;pointer-events:none;border-radius:3px;'
          fpsEl.textContent = 'FPS: 60'
          ;(document.getElementById('gui') ?? document.body).appendChild(fpsEl)
        }
      } else {
        fpsEl?.remove()
      }
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('oa:clientPresentationProfile', JSON.stringify(this.clientPresentation))
      }
    } catch {
      /* ignore storage sandbox restrictions */
    }
  }

  syncServerRulesetPreset(label: string): void {
    const rulesPreset = parseServerRulesetLabel(label)
    this.gameOptions.rulesPreset = formatServerRulesetLabel(rulesPreset)
    void this.dispatchGameplay('mp-set-host-rules', { rulesPreset })
  }

  async swapWeaponLoadoutSet(): Promise<void> {
    const curIdx = this.weaponLoadoutSetIndex
    const nextIdx: 0 | 1 = curIdx === 0 ? 1 : 0
    this.savedWeaponLoadouts[curIdx] = {
      weapon: this.localEquippedSlots.get('weapon') ?? null,
      shield: this.localEquippedSlots.get('shield') ?? null,
    }
    this.weaponLoadoutSetIndex = nextIdx
    const nextSet = this.savedWeaponLoadouts[nextIdx]
    const invBefore = this.getUnifiedInventoryItems()

    // Verify cached Set II weapon/shield still exists in player's inventory (cannot resurrect dropped/sold items)
    const verifiedNextWeapon = nextSet.weapon ? (invBefore.find(i => i.id === nextSet.weapon?.id) ?? null) : null
    const verifiedNextShield = nextSet.shield ? (invBefore.find(i => i.id === nextSet.shield?.id) ?? null) : null
    this.savedWeaponLoadouts[nextIdx] = {
      weapon: verifiedNextWeapon,
      shield: verifiedNextShield,
    }

    const prevWeapon = this.savedWeaponLoadouts[curIdx].weapon
    const prevShield = this.savedWeaponLoadouts[curIdx].shield
    if (prevWeapon && prevWeapon.id !== verifiedNextWeapon?.id) {
      this.localEquippedSlots.delete('weapon')
      if (!invBefore.some(i => i.id === prevWeapon.id)) this.lootedRetailItems.push(prevWeapon)
    }
    if (prevShield && prevShield.id !== verifiedNextShield?.id) {
      this.localEquippedSlots.delete('shield')
      if (!invBefore.some(i => i.id === prevShield.id)) this.lootedRetailItems.push(prevShield)
    }

    if (verifiedNextWeapon) {
      this.localEquippedSlots.set('weapon', verifiedNextWeapon)
      const wIdx = this.lootedRetailItems.findIndex(i => i.id === verifiedNextWeapon.id)
      if (wIdx >= 0) this.lootedRetailItems.splice(wIdx, 1)
    }
    if (verifiedNextShield) {
      this.localEquippedSlots.set('shield', verifiedNextShield)
      const sIdx = this.lootedRetailItems.findIndex(i => i.id === verifiedNextShield.id)
      if (sIdx >= 0) this.lootedRetailItems.splice(sIdx, 1)
    }
    this.syncPlayerEquipmentAppearance()
    this.pushLog(`Switched to Weapon ${nextIdx === 0 ? 'Set I' : 'Set II'}: ${verifiedNextWeapon?.label ?? 'Unarmed'}.`)
    this.scheduleSync(0)
  }

  openConsolidatedAreaLoot(): void {
    const [hx, hy] = getHeroTile(this)
    const entities = (
      this.client as unknown as {
        map?: unknown
        world?: { entityManager?: { entities?: Map<string, Record<string, unknown>> } }
      }
    )?.world?.entityManager?.entities
    const consolidated: ItemRow[] = []
    let goldFound = 0

    if (entities) {
      const activeMap = (this.client as unknown as { map?: unknown }).map
      for (const rec of entities.values()) {
        if (activeMap && rec.map && rec.map !== activeMap) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number } }
          | undefined
        if (!base?.location) continue
        const dist = Math.hypot((base.location.x ?? 0) - hx, (base.location.y ?? 0) - hy)
        if (dist > 3.8) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if (!sp) continue
        const stats = this.retailCombatStats.get(sp)
        const critter = rec.critter as { deathTime?: number } | undefined
        const isDeadNpc =
          base.type === 'Npc' &&
          ((critter?.deathTime ?? 0) > 0 || (base.health?.damage ?? 0) >= 1000 || (stats !== undefined && stats.hp <= 0))
        if (!isDeadNpc) continue
        const items = this.buildRetailEntityLoot(rec, sp)
        for (const it of items) {
          if (it.type === 'Gold' || /gold coin/i.test(it.label)) {
            goldFound += it.quantity ?? 1
          } else {
            consolidated.push({ ...it, id: `${sp}::${it.id}` })
          }
        }
        // Remove gold from corpse cache after sweeping
        this.retailLootInventories.set(
          sp,
          items.filter(it => it.type !== 'Gold' && !/gold coin/i.test(it.label)),
        )
      }
    }

    for (const [dropKey, drop] of this.droppedWorldItems.entries()) {
      const dist = Math.hypot(drop.tile[0] - hx, drop.tile[1] - hy)
      if (dist <= 3.8) {
        consolidated.push({ ...drop.item, id: `ground::${dropKey}` })
      }
    }

    if (goldFound > 0) {
      void this.dispatchGameplay('adjust-gold', { delta: goldFound })
      this.pushLog(`Area Loot collected ${goldFound} gold from nearby corpses.`)
    }

    this.retailLootInventories.set('__area_loot_3t__', consolidated)
    this.activeRetailLootSourceId = '__area_loot_3t__'
    this.latestContainer = {
      status: 'ready',
      kind: 'corpse',
      targetId: '__area_loot_3t__',
      message: 'Area Loot (3-tile radius)',
      open: true,
      inspected: true,
      canTake: true,
      canPut: false,
      items: consolidated,
    }
    this.openWindow('loot')
  }

  resolvePinnedSchematicNeeds(): readonly PinnedSchematicNeed[] {
    if (this.pinnedSchematicIds.size === 0) return []
    const out: PinnedSchematicNeed[] = []
    for (const pinnedName of this.pinnedSchematicIds) {
      const sc = ArcanumHudController.catalogs.schematics.find(
        s => s.name === pinnedName || s.id === pinnedName,
      )
      if (!sc) continue
      const [ingA, ingB] = this.resolveSchematicIngredients(sc)
      out.push({
        schematicId: sc.id,
        schematicName: sc.name,
        ingredientA: ingA,
        ingredientB: ingB,
      })
    }
    return out
  }

  toggleTacticalSlowMo(): void {
    if (this.controller.viewModel.snapshot?.hostRules?.ruleset?.tacticalSlowMoAndAutoPause === false) return
    this.tacticalSlowMoActive = !this.tacticalSlowMoActive
    this.showPresentationToast(
      this.tacticalSlowMoActive ? 'RTWP Tactical Slow-Mo: 0.5× ACTIVE' : 'RTWP Tactical Slow-Mo: 1.0× Normal',
    )
    this.scheduleSync(0)
  }

  triggerTacticalAutoPause(reason: string): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - this.lastAutoPauseAtMs < 8000) return
    this.lastAutoPauseAtMs = now
    this.pushLog(`[Auto-Pause] ${reason}`)
    this.showPresentationToast(`⏸ Auto-Pause: ${reason}`)
    ;(this.client as unknown as { setPaused?: (paused: boolean) => void }).setPaused?.(true)
    this.scheduleSync(0)
  }

  cycleCompanionGambitPreset(companionName: string): void {
    const order: readonly FollowerGambitPresetId[] = [
      'healer-conservative',
      'focus-hero-target',
      'ranged-hold',
      'aggressive-melee',
    ]
    const cur = this.followerGambitPresets.get(companionName) ?? 'healer-conservative'
    const next = order[(order.indexOf(cur) + 1) % order.length]!
    this.followerGambitPresets.set(companionName, next)
    void this.dispatchGameplay('configure-follower-gambits', { companionName, preset: next })
    this.pushLog(`${companionName} AI Gambit set to: ${formatFollowerGambitPresetLabel(next)}.`)
    this.scheduleSync(0)
  }

  async requestHeroRespec(): Promise<void> {
    const snap = this.controller.viewModel.snapshot
    const useFatePoint = (snap?.actor.fatePoints ?? 0) > 0 && (snap?.actor.gold ?? 0) < (snap?.actor.level ?? 1) * 120
    const res = await this.dispatchGameplay('respec-character', { useFatePoint })
    if (res) {
      this.allocatedAttributeBonuses.clear()
      this.learnedSpellIds.clear()
      this.pushLog('Character build reset! Refunded Character Points ready to reallocate.')
      this.scheduleSync(0)
    }
  }

  async executeMartialManeuverOnSelected(maneuver: MartialManeuverKind): Promise<void> {
    const target = this.controller.viewModel.selectedTarget
    if (!target) {
      this.pushLog('Select a hostile target first before using a Martial Maneuver.')
      return
    }
    const res = (await this.dispatchGameplay('martial-maneuver', {
      maneuver,
      targetId: target.id,
    })) as { hit?: boolean; damageDealt?: number; summary?: string } | null
    if (!res) return
    const [hx, hy] = getHeroTile(this)
    if (res.hit) {
      const st = this.retailCombatStats.get(target.id)
      if (st) st.hp = Math.max(1, st.hp - (res.damageDealt ?? 0))
    }
    spawnFloatingCombatText(
      this,
      hx,
      hy,
      res.hit ? `${maneuver.toUpperCase()} -${res.damageDealt ?? 0}` : `${maneuver.toUpperCase()} MISS`,
      res.hit ? 'crit' : 'miss',
    )
    if (res.summary) this.pushLog(res.summary)
    this.scheduleSync(0)
  }

  async setPlayerRunMode(running: boolean): Promise<void> {
    const clientAny = this.client as unknown as {
      setBetaRunMode?: (enabled: boolean) => void
      setMovementMode?: (mode: 'walk' | 'run') => void
      movementModeState?: { modes?: readonly string[] | null }
    }
    const res = (await this.dispatchGameplay('set-run-mode', { running }).catch(() => null)) as {
      running?: boolean
      effectiveSpeed?: number
      tilesPerSecond?: number
      reason?: string
    } | null
    const admitted = res && typeof res.running === 'boolean' ? res.running : running
    this.gameOptions.alwaysRun = admitted ? 'On' : 'Off'
    ;(this as unknown as { playerRunMode?: boolean }).playerRunMode = admitted
    const snapActor = this.controller.viewModel.snapshot?.actor
    ;(
      this.client as unknown as {
        setBetaLocomotionContext?: (ctx: {
          prowling?: boolean
          prowlTraining?: 'none' | 'apprentice' | 'expert' | 'master'
          dexterity?: number
          strength?: number
          race?: string
        }) => void
      }
    ).setBetaLocomotionContext?.({
      prowling: Boolean(snapActor?.prowling),
      prowlTraining: snapActor?.skills?.prowling?.training ?? 'none',
      dexterity: snapActor?.attributes?.dexterity ?? 8,
      strength: snapActor?.attributes?.strength ?? 8,
      race: snapActor?.race ?? this.heroIdentity?.race ?? 'Human',
    })
    clientAny.setBetaRunMode?.(admitted)
    if (clientAny.movementModeState?.modes) {
      try {
        clientAny.setMovementMode?.(admitted ? 'run' : 'walk')
      } catch {
        /* fallback betaRunMode already active */
      }
    }
    if (running && !admitted && res?.reason) {
      this.pushLog(res.reason)
    } else {
      this.pushLog(admitted ? 'Movement: Running (press R to toggle).' : 'Movement: Walking (press R to toggle).')
    }
    this.scheduleSync(0)
  }

  describeStoryStateSummary(storyState: number, mapId: string): string {
    return describeStoryStateSummaryImpl(this, storyState, mapId)
  }

  getSavedCampaignSlots() {
    return getSavedCampaignSlotsImpl(this)
  }


  async saveCampaignSlot(rawSlot: string) {
    return saveCampaignSlotImpl(this, rawSlot)
  }

  async loadCampaignSlot(rawSlot: string) {
    return loadCampaignSlotImpl(this, rawSlot)
  }

  async deleteCampaignSlot(rawSlot: string) {
    return deleteCampaignSlotImpl(this, rawSlot)
  }

  async startCoopDialogueVote(
    prompt = 'How should the party handle Constable Owens & the Shrouded Hills bridge?',
    options: readonly string[] = ['Negotiate peaceful passage', 'Bribe Lukan the Witless', 'Storm the bridge by force'],
    npcId = 'npc:constable-owens',
  ): Promise<{ ok: boolean; npcId: string; prompt: string; options: readonly string[] }> {
    await this.dispatchGameplay('coop-dialogue-open', {
      npcId,
      branchId: `vote-${Date.now()}`,
      prompt,
      options,
    })
    this.pushLog(`Opened Co-op Party Dialogue Vote: "${prompt}"`)
    this.scheduleSync(0)
    return { ok: true, npcId, prompt, options }
  }

  renderSaveAndSystemModal(): void {
    const self = this
    renderSaveAndSystemModalView({
      activeWindow: this.activeWindow,
      callbacks: this.callbacks,
      coopChatMessages: this.coopChatMessages,
      client: this.client,
      controller: this.controller,
      currentOverlandAreaId: this.currentOverlandAreaId,
      heroIdentity: this.heroIdentity,
      recruitedNpcNames: this.recruitedNpcNames,
      recruitedFollowerOrders: this.recruitedFollowerOrders,
      summonedAllies: this.summonedAllies,
      retailGameAreas: this.retailGameAreas,
      retailStoryState: this.retailStoryState,
      state: {
        get saveSlotName() {
          return self.saveSlotName
        },
        set saveSlotName(v: string) {
          self.saveSlotName = v
        },
        get saveLoadMode() {
          return self.saveLoadMode
        },
        set saveLoadMode(v: 'save' | 'load') {
          self.saveLoadMode = v
        },
      },
      closeAllModalWindows: () => this.closeAllModalWindows(),
      openWindow: win => this.openWindow(win),
      dispatchGameplay: (type, payload) => this.dispatchGameplay(type, payload),
      getPortraitAssetUrl: (big, portraitOverride) => this.getPortraitAssetUrl(big, portraitOverride),
      getSavedCampaignSlots: () => this.getSavedCampaignSlots(),
      describeStoryStateSummary: (ss, mapId) => this.describeStoryStateSummary(ss, mapId),
      saveCampaignSlot: slot => this.saveCampaignSlot(slot),
      loadCampaignSlot: slot => this.loadCampaignSlot(slot),
      deleteCampaignSlot: slot => this.deleteCampaignSlot(slot),
      startCoopDialogueVote: () => this.startCoopDialogueVote(),
      openWrittenDocument: doc => this.openWrittenDocument(doc),
      scheduleSync: delayMs => this.scheduleSync(delayMs),
    })
  }

  startVfxBotArenaBenchmark(options?: VfxBotArenaBenchmarkOptions) {
    return startVfxBotArenaBenchmarkImpl(this, options)
  }

  getVfxBotArenaBenchmarkReport(): VfxBotArenaBenchmarkReport {
    return getVfxBotArenaBenchmarkReportImpl(this)
  }

  stopVfxBotArenaBenchmark(): VfxBotArenaBenchmarkReport {
    return stopVfxBotArenaBenchmarkImpl(this)
  }
}
