import {
  SCHEMATIC_DISCIPLINES,
  type SchematicState,
} from '../../../../@openarcanum/agate/src/client/ClientSchematicTypes'
import { isActorMoving } from '../../../../@openarcanum/agate/src/client/SessionTypes'
import {
  ATTRIBUTE_IDS,
  ATTRIBUTES,
  type AttributeId,
} from '../../../../@openarcanum/agate/src/shared/character/NeutralStats'
import {
  CHARACTER_BACKGROUNDS,
  STARTING_SHOP_CATALOG,
  isBackgroundEligible,
  startingGoldForBackground,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterBackgrounds'
import {
  creationGenderAllowed,
  creationRaceIndex,
  deriveCreatedStats,
  originalStartingAttributes,
} from '../../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import type { CreationBuild, CreationState } from '../../../types/runtime'
import type { ScriptMessageState } from '../../../../@openarcanum/agate/src/client/ClientScriptTypes'
import type { NewspaperReading } from '../../../../@openarcanum/agate/src/client/NewspaperReading'
import type { WrittenReading } from '../../../../@openarcanum/agate/src/client/WrittenReading'
import {
  privateExpertiseRows,
  hasPrivateItemUse,
  isPrivateReadAction,
  privateItemUseAllowsTarget,
  isPrivateItemTransferable,
  isPrivateItemDroppable,
  supportsPrivateItemTakeAll,
  privateAmmunitionLabel,
  privateItemDisplayLabel,
} from '../../../../@openarcanum/agate/src/client/PrivateInventoryTypes'
import Component, { setComponentTemplate } from '@ember/component'
import { service } from '@ember/service'
import { action, computed } from '@ember/object'
import { scheduleOnce } from '@ember/runloop'
import config from 'open-arcanum/config/environment'
import { getAGate, getDataStatus, getDesktopBridge, loadGuiStylesheet } from 'open-arcanum/lib/runtime'
import {
  cycleLocale,
  getLocale,
  getLocaleDisplayName,
  onLocaleChange,
  t,
  translateOptionValue,
  type EuLocaleCode,
} from 'open-arcanum/lib/i18n'
import {
  AUTHORITY_PROTOCOL_VERSION,
  EditorController,
  MasterServerClient,
  validateLobbyConfig,
  type ActiveModDescriptor,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type GameplaySnapshot,
  type BetaWorldTargetInfo,
  type MasterAccountSummary,
  type OpenArcanumDirectoryServer,
} from '@openarcanum/agate/browser'
import { AuthoritativeGuiBridge, type SelectedHeroIdentity } from '../../../lib/authoritative-gui-bridge'
import { playRetailMovieTrigger } from '../../../lib/gui-bridge/actions/movie-cutscene-player'
import { clearUiSpriteCache, preloadLauncherUiSprites } from '../../../lib/ui-sprite-cache'
import { UiExtensionRegistry, type UiExtensionContext } from '../../../lib/ui-extension-registry'
import template from './layout.hbs'
import type Owner from '@ember/owner'
import type {
  DataStatus,
  GameClient,
  GameEngine,
  ClientEvents,
  DoorTarget,
  ContainerTarget,
  ItemRow,
  DisplayTarget,
  InteractionState,
  CheckpointState,
  PauseState,
  MovementModeState,
  InventoryState,
  GroundState,
  ConversationState,
  MerchantState,
  JournalState,
  TownmapState,
  ExamineState,
  CharacterState,
  CompanionState,
  CompanionOrder,
  EquipmentSlot,
  CombatState,
  TravelState,
  ResourcesSnapshot,
  LocalAuthoritySession,
  RemoteAuthoritySession,
} from '../../../types/runtime'

import {
  BASIC_TRAINING_LABELS,
  EQUIPMENT_LABELS,
  HERO_PORTRAITS,
  HERO_RACES,
  PREGEN_HEROES,
  heroPreviewStats,
} from './chargen-catalog'
import {
  startGame as startGameImpl,
  commitHeroSelection as commitHeroSelectionImpl,
  refreshCompanions as refreshCompanionsImpl,
  orderCompanion as orderCompanionImpl,
  runCombatCommand as runCombatCommandImpl,
  inspectSelectedContainer as inspectSelectedContainerImpl,
  useInventoryItem as useInventoryItemImpl,
  runEquipmentCommand as runEquipmentCommandImpl,
  runItemTransfer as runItemTransferImpl,
  runGroundCommand as runGroundCommandImpl,
  runConversationCommand as runConversationCommandImpl,
  closeConversation as closeConversationImpl,
  closeMerchant as closeMerchantImpl,
  buyMerchant as buyMerchantImpl,
  sellMerchant as sellMerchantImpl,
  refreshJournal as refreshJournalImpl,
  craftSchematic as craftSchematicImpl,
  refreshCharacter as refreshCharacterImpl,
  increaseAttribute as increaseAttributeImpl,
  increaseSkill as increaseSkillImpl,
  learnDiscipline as learnDisciplineImpl,
  runCheckpoint as runCheckpointImpl,
  removeInteractionListeners as removeInteractionListenersImpl,
} from './session-lifecycle'

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const transferableItem = isPrivateItemTransferable
// The authored GUI Store is a legacy Ember Data boundary. The renderer only
// displays the queried records; it does not mutate or infer their attributes.
interface GuiStore {
  query(type: 'gui-widget', query: { filter: { type: 'window' } }): PromiseLike<Iterable<unknown>>
}

class GameRender extends Component {
  @service declare store: GuiStore

  classNames = ['game-render']
  classNameBindings = ['dataStatus.ownedModule:owned-workshop']
  attributeBindings = ['runtimeState:data-runtime-state']

  @computed('dataStatus.moduleId')
  get perceptionWorkshop() {
    return this.dataStatus.moduleId === 'perception-workshop'
  }

  @computed('dataStatus.moduleId')
  get combatWorkshop() {
    return this.dataStatus.moduleId === 'combat-workshop'
  }

  @computed('dataStatus.moduleId')
  get travelWorkshop() {
    return this.dataStatus.moduleId === 'travel-workshop'
  }

  @computed('dataStatus.moduleId')
  get creationWorkshop() {
    return this.dataStatus.moduleId === 'creation-workshop'
  }

  @computed('dataStatus.moduleId')
  get potionExpedition() {
    return this.dataStatus.moduleId === 'potion-expedition'
  }

  @computed('perceptionWorkshop', 'combatWorkshop', 'travelWorkshop', 'creationWorkshop', 'potionExpedition')
  get ownedWorkshopName() {
    return this.potionExpedition
      ? 'Created-character potion expedition'
      : this.perceptionWorkshop
        ? 'Perception workshop'
        : this.combatWorkshop
          ? 'Combat workshop'
          : this.travelWorkshop
            ? 'Travel workshop'
            : this.creationWorkshop
              ? 'Character creation workshop'
              : 'Inventory workshop'
  }

  @computed('perceptionWorkshop', 'combatWorkshop', 'travelWorkshop', 'creationWorkshop', 'potionExpedition')
  get ownedWorkshopLabel() {
    return this.potionExpedition
      ? 'potion expedition'
      : this.perceptionWorkshop
        ? 'perception workshop'
        : this.combatWorkshop
          ? 'combat workshop'
          : this.travelWorkshop
            ? 'travel workshop'
            : this.creationWorkshop
              ? 'character creation workshop'
              : 'inventory workshop'
  }

  @computed('running', 'starting', 'error')
  get runtimeState() {
    return this.starting ? 'starting' : this.error ? 'error' : this.running ? 'running' : 'ready'
  }
  @computed('dataStatus.oamodModule', 'dataStatus.ownedModule', 'dataStatus.ready')
  get authenticMainMenu() {
    return Boolean(this.dataStatus.oamodModule) && !this.dataStatus.ownedModule && Boolean(this.dataStatus.ready)
  }
  mainMenuView: 'main' | 'single' | 'newgame' | 'chargen' | 'pregen' | 'loadgame' | 'multiplayer' | 'options' | 'credits' = 'main'
  modManagerOpen = false
  webArchiveOpen = false
  installedModCount = 0
  enabledModCount = 0
  menuSavedGames: readonly {
    readonly slot: string
    readonly savedAt: string
    readonly date: string
    readonly time: string
    readonly heroName: string
    readonly level: number
    readonly locationLabel: string
    readonly storySummary: string
    readonly portraitUrl: string
  }[] = []
  selectedMenuLoadSlot = ''
  menuOptionsTab: 'game' | 'video' | 'sound' = 'game'
  uiLocale: EuLocaleCode = getLocale()
  availableResolutions: readonly string[] = ['800x600', '1024x768', '1280x720', '1280x900', '1600x900', '1920x1080']
  menuOptions = {
    module: 'Arcanum',
    language: getLocaleDisplayName(),
    difficulty: 'Moderate',
    violenceFilter: 'Off',
    defaultCombatMode: 'Real Time',
    autoAttack: 'On',
    autoSwitchWeapons: 'Off',
    alwaysRun: 'Off',
    followerSkills: 'On',
    objectLighting: 'On',
    shadows: 'On',
    showFps: 'Off',
    resolution: '1280x900',
    displayMode: 'Windowed',
    masterVol: '100%',
    musicVol: '80%',
    sfxVol: '100%',
    voiceVol: '100%',
  }
  async refreshDisplayOptions() {
    const getState = window.openArcanumDesktop?.getDisplayState
    if (!getState) return
    try {
      const ds = await getState()
      const labels = ds.resolutions.map(r => r.label)
      if (labels.length > 0) this.set('availableResolutions', labels)
      const curRes = `${ds.currentWidth}x${ds.currentHeight}`
      this.set('menuOptions', {
        ...this.menuOptions,
        resolution: labels.includes(curRes) ? curRes : (labels[labels.length - 1] ?? curRes),
        displayMode: ds.fullscreen ? 'Fullscreen' : 'Windowed',
      })
    } catch {
      // Non-Electron or display query unavailable
    }
  }
  @computed('menuOptionsTab') get isMenuOptGame() {
    return this.menuOptionsTab === 'game'
  }
  @computed('menuOptionsTab') get isMenuOptVideo() {
    return this.menuOptionsTab === 'video'
  }
  @computed('menuOptionsTab') get isMenuOptSound() {
    return this.menuOptionsTab === 'sound'
  }
  @computed('menuOptionsTab', 'uiLocale') get menuOptionsTitle() {
    void this.uiLocale
    return this.menuOptionsTab === 'video'
      ? t('options.tab.video')
      : this.menuOptionsTab === 'sound'
        ? t('options.tab.sound')
        : t('win.gameOptions')
  }
  @computed('menuOptionsTab', 'uiLocale') get menuOptionsHelpText() {
    void this.uiLocale
    return this.menuOptionsTab === 'video'
      ? t('options.help.video')
      : this.menuOptionsTab === 'sound'
        ? t('options.help.sound')
        : t('options.help.game')
  }
  @computed('uiLocale') get uiText() {
    void this.uiLocale
    return {
      optTabGame: t('options.tab.game'),
      optTabVideo: t('options.tab.video'),
      optTabSound: t('options.tab.sound'),
      optDone: t('options.done'),
      optLanguage: t('options.language'),
      optDifficulty: t('options.difficulty'),
      optViolenceFilter: t('options.violenceFilter'),
      optDefaultCombatMode: t('options.defaultCombatMode'),
      optAutoAttack: t('options.autoAttack'),
      optAutoSwitchWeapons: t('options.autoSwitchWeapons'),
      optAlwaysRun: t('options.alwaysRun'),
      optFollowerSkills: t('options.followerSkills'),
      optObjectLighting: t('options.objectLighting'),
      optShadows: t('options.shadows'),
      optShowFps: t('options.showFps'),
      optResolution: t('options.resolution'),
      optDisplayMode: t('options.displayMode'),
      optMasterVolume: t('options.masterVolume'),
      optMusicVolume: t('options.musicVolume'),
      optSfxVolume: t('options.sfxVolume'),
      optVoiceVolume: t('options.voiceVolume'),
      menuSinglePlayer: t('menu.singlePlayer'),
      menuMultiplayer: t('menu.multiplayer'),
      menuOptions: t('menu.options'),
      menuMods: t('menu.mods'),
      menuCredits: t('menu.credits'),
      menuExitGame: t('menu.exitGame'),
      menuNewGame: t('menu.newGame'),
      menuLoadGame: t('menu.loadGame'),
      menuLastSave: t('menu.lastSave'),
      menuLoading: t('menu.loading'),
      menuViewIntro: t('menu.viewIntro'),
      menuCancel: t('menu.cancel'),
      menuPickCharacter: t('menu.pickCharacter'),
      menuNewCharacter: t('menu.newCharacter'),
      menuWebArchive: t('menu.webArchive'),
    }
  }
  @computed('uiLocale', 'menuOptions') get menuOptionValues() {
    void this.uiLocale
    const o = this.menuOptions
    return {
      ...o,
      language: getLocaleDisplayName(),
      difficulty: translateOptionValue(o.difficulty),
      violenceFilter: translateOptionValue(o.violenceFilter),
      defaultCombatMode: translateOptionValue(o.defaultCombatMode),
      autoAttack: translateOptionValue(o.autoAttack),
      autoSwitchWeapons: translateOptionValue(o.autoSwitchWeapons),
      alwaysRun: translateOptionValue(o.alwaysRun),
      followerSkills: translateOptionValue(o.followerSkills),
      objectLighting: translateOptionValue(o.objectLighting),
      shadows: translateOptionValue(o.shadows),
      showFps: translateOptionValue(o.showFps),
      displayMode: translateOptionValue(o.displayMode),
    }
  }
  @action setMenuOptionsTab(tab: 'game' | 'video' | 'sound') {
    this.set('menuOptionsTab', tab)
    if (tab === 'video') void this.refreshDisplayOptions()
  }
  @action cycleMenuOption(key: keyof GameRender['menuOptions'], dir: number) {
    if (key === 'language') {
      const nextLocale = cycleLocale(dir)
      this.set('uiLocale', nextLocale)
      this.set('menuOptions', { ...this.menuOptions, language: getLocaleDisplayName(nextLocale) })
      return
    }
    const lists: Partial<Record<keyof GameRender['menuOptions'], readonly string[]>> = {
      difficulty: ['Easy', 'Moderate', 'Hard'],
      violenceFilter: ['Off', 'On'],
      defaultCombatMode: ['Real Time', 'Turn-Based', 'Fast Turn-Based'],
      autoAttack: ['On', 'Off'],
      autoSwitchWeapons: ['Off', 'On'],
      alwaysRun: ['Off', 'On'],
      followerSkills: ['On', 'Off'],
      objectLighting: ['On', 'Off'],
      shadows: ['On', 'Off'],
      showFps: ['Off', 'On'],
      resolution: this.availableResolutions,
      displayMode: ['Windowed', 'Fullscreen'],
      masterVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      musicVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      sfxVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      voiceVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
    }
    const vals = lists[key]
    if (!vals || vals.length === 0) return
    const cur = this.menuOptions[key]
    const curIdx = vals.indexOf(cur)
    const next = vals[((curIdx >= 0 ? curIdx : 0) + dir + vals.length) % vals.length]!
    this.set('menuOptions', { ...this.menuOptions, [key]: next })
    if (key === 'alwaysRun' && this.guiBridge) {
      void this.guiBridge.setPlayerRunMode(next === 'On')
    }
    if (key === 'resolution' || key === 'displayMode') {
      const applyDisplay = window.openArcanumDesktop?.applyDisplaySettings
      if (applyDisplay) {
        const resStr = key === 'resolution' ? next : this.menuOptions.resolution
        const [w, h] = resStr.split('x').map(Number)
        const fullscreen = key === 'displayMode' ? next === 'Fullscreen' : this.menuOptions.displayMode === 'Fullscreen'
        void applyDisplay({
          ...(key === 'resolution' ? { fullscreen: false } : { fullscreen }),
          ...(Number.isFinite(w) && Number.isFinite(h) ? { width: w, height: h } : {}),
        })
          .then(ds => {
            const labels = ds.resolutions.map(r => r.label)
            if (labels.length > 0) this.set('availableResolutions', labels)
            this.set('menuOptions', {
              ...this.menuOptions,
              resolution: `${ds.currentWidth}x${ds.currentHeight}`,
              displayMode: ds.fullscreen ? 'Fullscreen' : 'Windowed',
            })
            try {
              localStorage.setItem(
                'openarcanum:display-settings',
                JSON.stringify({ width: ds.currentWidth, height: ds.currentHeight, fullscreen: ds.fullscreen }),
              )
            } catch {
              // ignore storage errors
            }
          })
          .catch(() => {})
      }
    }
  }
  heroName = ''
  heroRace = 'Human'
  heroGender = 'Male'
  heroAge = 20
  heroPortrait = 'hum1'
  heroBackgroundId = 'none'
  chargenFocusTopic: 'race' | 'background' | 'shop' | 'points' = 'race'
  shopCartIds: string[] = []
  chargenPointSteps: {
    readonly kind: 'attribute' | 'skill' | 'spell' | 'discipline'
    readonly id: string | number
  }[] = []
  readonly heroBackgrounds = CHARACTER_BACKGROUNDS.map(bg => ({
    id: bg.id,
    name: bg.id === 'none' ? 'No significant background' : bg.name,
    desc: bg.description,
    raw: bg,
  }))
  readonly heroRaces = HERO_RACES
  readonly heroPortraits = HERO_PORTRAITS
  selectedPregenIndex = 0
  pregenHeroes: readonly (SelectedHeroIdentity & {
    readonly title: string
    readonly bio: string
    readonly baseAttributes?: {
      readonly strength: number
      readonly dexterity: number
      readonly constitution: number
      readonly beauty: number
      readonly intelligence: number
      readonly perception: number
      readonly willpower: number
      readonly charisma: number
    }
  })[] = PREGEN_HEROES
  pregenCatalogLoaded = false

  async ensureConvertedPregenCatalogLoaded(): Promise<void> {
    if (this.pregenCatalogLoaded || typeof fetch !== 'function') return
    this.pregenCatalogLoaded = true
    try {
      const res = await fetch('asset://players/players-manifest.json')
      if (!res.ok) return
      const doc = (await res.json()) as {
        players?: readonly {
          displayName: string
          race: string
          gender: 'Male' | 'Female'
          age: number
          baseAttributes: {
            strength: number
            dexterity: number
            constitution: number
            beauty: number
            intelligence: number
            perception: number
            willpower: number
            charisma: number
          }
          biography: string
          portraitSmallFile: string | null
          portraitBigFile: string | null
          autoLevelSteps: readonly string[]
        }[]
      }
      if (!Array.isArray(doc.players) || doc.players.length === 0) return
      const raceDefaultPortrait = (race: string, gender: string): string => {
        const r = race.toLowerCase()
        const fem = gender === 'Female'
        if (r === 'halfling') return 'ham1'
        if (r === 'dwarf') return 'dwm1'
        if (r === 'gnome') return 'gnm1'
        if (r === 'half-ogre') return 'hgm1'
        if (r === 'half-orc') return fem ? 'hof1' : 'hom1'
        if (r === 'elf' || r === 'half-elf') return fem ? 'elf1' : 'elm1'
        return fem ? 'huf1' : 'hum1'
      }
      const mapped = doc.players.map(p => ({
        name: p.displayName,
        race: p.race,
        gender: p.gender,
        age: p.age,
        portraitBase: raceDefaultPortrait(p.race, p.gender),
        backgroundId: 'none',
        customBigPortraitUrl: p.portraitBigFile ? `asset://players/${p.portraitBigFile}` : null,
        customSmallPortraitUrl: p.portraitSmallFile ? `asset://players/${p.portraitSmallFile}` : null,
        autoLevelSteps: p.autoLevelSteps,
        title: p.displayName,
        bio: p.biography || `${p.displayName} (${p.gender} ${p.race})`,
        baseAttributes: p.baseAttributes,
      }))
      if (!this.isDestroying && !this.isDestroyed && mapped.length > 0) {
        this.set('pregenHeroes', mapped)
      }
    } catch {
      // Fall back gracefully to built-in PREGEN_HEROES in non-retail workshops
    }
  }

  @computed('selectedPregenIndex', 'pregenHeroes')
  get currentPregenHero() {
    const hero = this.pregenHeroes[this.selectedPregenIndex] ?? this.pregenHeroes[0]!
    const preview = heroPreviewStats(hero.race, hero.gender, hero.backgroundId)
    const attrs = hero.baseAttributes
    const bigPortraitUrl = hero.customBigPortraitUrl || `asset://gui/portraits/${hero.portraitBase}_b.png`
    if (!attrs) {
      return { ...hero, ...preview, bigPortraitUrl }
    }
    // `.mpc` files store base attributes relative to neutral 8 before racial modifiers;
    // combine `(attrs[stat] - 8)` with `preview`'s racial starting stats and re-derive secondary stats!
    const clampAttr = (v: number) => Math.max(1, Math.min(24, v))
    const effAttrs = {
      strength: clampAttr(preview.st + (attrs.strength - 8)),
      constitution: clampAttr(preview.cn + (attrs.constitution - 8)),
      dexterity: clampAttr(preview.dx + (attrs.dexterity - 8)),
      beauty: clampAttr(preview.be + (attrs.beauty - 8)),
      intelligence: clampAttr(preview.inStat + (attrs.intelligence - 8)),
      willpower: clampAttr(preview.wp + (attrs.willpower - 8)),
      perception: clampAttr(preview.pe + (attrs.perception - 8)),
      charisma: clampAttr(preview.ch + (attrs.charisma - 8)),
    }
    const d = deriveCreatedStats(effAttrs, 1)
    const signed = (v: number) => (v > 0 ? `+${v}` : String(v))
    return {
      ...hero,
      ...preview,
      st: effAttrs.strength,
      cn: effAttrs.constitution,
      dx: effAttrs.dexterity,
      be: effAttrs.beauty,
      inStat: effAttrs.intelligence,
      wp: effAttrs.willpower,
      pe: effAttrs.perception,
      ch: effAttrs.charisma,
      carryWeight: d.carryWeight,
      dmgBonus: signed(d.damageBonus),
      acAdj: d.armorClassAdjustment,
      speed: d.speed,
      healRate: d.healRate,
      poisonRec: d.poisonRecovery,
      reactMod: signed(d.reactionModifier),
      bigPortraitUrl,
    }
  }

  @computed('heroRace', 'heroGender')
  get eligibleHeroBackgrounds() {
    const idx = creationRaceIndex(this.heroRace) ?? 0
    const sex: 0 | 1 = this.heroGender === 'Female' && creationGenderAllowed(idx, 0) ? 0 : 1
    return this.heroBackgrounds.filter(b => isBackgroundEligible(b.raw, idx, sex))
  }

  @computed('heroRace', 'heroGender')
  get eligibleHeroPortraits() {
    const matched = this.heroPortraits.filter(
      p => (p.races as readonly string[]).includes(this.heroRace) && p.gender === this.heroGender,
    )
    return matched.length > 0 ? matched : this.heroPortraits
  }

  @computed('heroBackgroundId', 'eligibleHeroBackgrounds')
  get heroBackground() {
    const found =
      this.eligibleHeroBackgrounds.find(b => b.id === this.heroBackgroundId) ?? this.eligibleHeroBackgrounds[0]!
    return found.name
  }

  @computed('mainMenuView') get isMainMenuHome() {
    return this.mainMenuView === 'main'
  }
  @computed('mainMenuView') get isMainMenuSingle() {
    return this.mainMenuView === 'single'
  }
  @computed('mainMenuView') get isMainMenuNewGame() {
    return this.mainMenuView === 'newgame'
  }
  @computed('mainMenuView') get isMainMenuCharGen() {
    return this.mainMenuView === 'chargen'
  }
  @computed('mainMenuView') get isMainMenuPregen() {
    return this.mainMenuView === 'pregen'
  }
  @computed('mainMenuView') get isMainMenuLoadGame() {
    return this.mainMenuView === 'loadgame'
  }
  @computed('menuSavedGames', 'selectedMenuLoadSlot') get activeMenuSaveSlot() {
    return this.menuSavedGames.find(s => s.slot === this.selectedMenuLoadSlot) ?? this.menuSavedGames[0] ?? null
  }
  @computed('menuSavedGames', 'selectedMenuLoadSlot') get menuSavedGameRows() {
    const active = this.activeMenuSaveSlot?.slot ?? ''
    return this.menuSavedGames.map(s => ({ ...s, selected: s.slot === active }))
  }
  refreshMenuSavedGames() {
    const list: {
      slot: string
      savedAt: string
      date: string
      time: string
      heroName: string
      level: number
      locationLabel: string
      storySummary: string
      portraitUrl: string
    }[] = []
    if (typeof localStorage !== 'undefined') {
      try {
        const rawIdx = localStorage.getItem('oa:campaign-saves:index')
        const names = rawIdx ? (JSON.parse(rawIdx) as unknown) : []
        if (Array.isArray(names)) {
          const validNames: string[] = []
          for (const rawName of names) {
            if (typeof rawName !== 'string' || !rawName) continue
            const raw = localStorage.getItem(`oa:campaign-save:${rawName}`)
            if (!raw) continue
            const parsed = JSON.parse(raw) as Record<string, unknown>
            if (parsed.version !== 2 || typeof parsed.mapId !== 'string' || !Array.isArray(parsed.tile)) {
              localStorage.removeItem(`oa:campaign-save:${rawName}`)
              continue
            }
            validNames.push(rawName)
            const savedAt = typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString()
            const portraitBase = typeof parsed.portraitBase === 'string' && parsed.portraitBase ? parsed.portraitBase : 'hum1'
            list.push({
              slot: rawName,
              savedAt,
              date: savedAt.slice(0, 10),
              time: savedAt.length > 11 ? savedAt.slice(11, 19) : '12:00:00',
              heroName: typeof parsed.heroName === 'string' && parsed.heroName ? parsed.heroName : 'Living One',
              level: typeof parsed.level === 'number' && Number.isFinite(parsed.level) ? parsed.level : 1,
              locationLabel: typeof parsed.locationLabel === 'string' && parsed.locationLabel ? parsed.locationLabel : 'Crash Site',
              storySummary:
                typeof parsed.storySummary === 'string' && parsed.storySummary
                  ? parsed.storySummary
                  : 'Having been given the strange ring by Preston Radcliffe at the Zephyr crash site, you seek its owner across Arcanum.',
              portraitUrl: `asset://gui/portraits/${portraitBase}.png`,
            })
          }
          if (validNames.length !== names.length) {
            localStorage.setItem('oa:campaign-saves:index', JSON.stringify(validNames))
          }
        }
      } catch {
        // ignore storage parse errors
      }
    }
    list.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    this.set('menuSavedGames', list)
    if (!list.some(s => s.slot === this.selectedMenuLoadSlot)) {
      this.set('selectedMenuLoadSlot', list[0]?.slot ?? '')
    }
  }
  @computed('mainMenuView') get isMainMenuMultiplayer() {
    return this.mainMenuView === 'multiplayer'
  }
  @computed('mainMenuView') get isMainMenuOptions() {
    return this.mainMenuView === 'options'
  }
  @computed('mainMenuView') get isMainMenuCredits() {
    return this.mainMenuView === 'credits'
  }
  get appVersionLabel() {
    const raw = (config.APP as { version?: unknown } | undefined)?.version
    const ver = typeof raw === 'string' && raw.trim() ? raw.trim() : '1.1.0'
    return `v${ver}`
  }
  @computed('heroPortrait') get heroPortraitBigUrl() {
    return `asset://gui/portraits/${this.heroPortrait}_b.png`
  }
  @computed('heroRace', 'heroGender', 'heroBackgroundId', 'chargenPointSteps.[]')
  get heroInitialStats() {
    const base = heroPreviewStats(this.heroRace, this.heroGender, this.heroBackgroundId)
    if (this.chargenPointSteps.length === 0) return base
    const bonus = {
      strength: 0,
      constitution: 0,
      dexterity: 0,
      beauty: 0,
      intelligence: 0,
      willpower: 0,
      perception: 0,
      charisma: 0,
    }
    for (const s of this.chargenPointSteps) {
      if (s.kind === 'attribute' && typeof s.id === 'string' && s.id in bonus) {
        bonus[s.id as keyof typeof bonus] += 1
      }
    }
    const st = (base.st ?? 8) + bonus.strength
    const cn = (base.cn ?? 8) + bonus.constitution
    const dx = (base.dx ?? 8) + bonus.dexterity
    const wp = (base.wp ?? 8) + bonus.willpower
    return {
      ...base,
      st,
      cn,
      dx,
      be: (base.be ?? 8) + bonus.beauty,
      inStat: (base.inStat ?? 8) + bonus.intelligence,
      wp,
      pe: (base.pe ?? 8) + bonus.perception,
      ch: (base.ch ?? 8) + bonus.charisma,
      speed: Math.max(1, dx),
      carryWeight: Math.max(300, st * 500),
    }
  }
  @computed('chargenFocusTopic')
  get isChargenShopOpen() {
    return this.chargenFocusTopic === 'shop'
  }
  @computed('chargenFocusTopic')
  get isChargenPointsOpen() {
    return this.chargenFocusTopic === 'points'
  }
  @computed('chargenPointSteps.[]')
  get chargenRemainingPoints() {
    return Math.max(0, 5 - this.chargenPointSteps.length)
  }
  @computed('chargenPointSteps.[]', 'chargenRemainingPoints')
  get chargenPointRows() {
    const catalog: readonly {
      readonly kind: 'attribute' | 'skill' | 'spell' | 'discipline'
      readonly id: string | number
      readonly category: string
      readonly label: string
      readonly maxSteps: number
    }[] = [
      { kind: 'attribute', id: 'strength', category: 'Attr', label: 'Strength (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'constitution', category: 'Attr', label: 'Constitution (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'dexterity', category: 'Attr', label: 'Dexterity (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'beauty', category: 'Attr', label: 'Beauty (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'intelligence', category: 'Attr', label: 'Intelligence (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'willpower', category: 'Attr', label: 'Willpower (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'perception', category: 'Attr', label: 'Perception (+1)', maxSteps: 5 },
      { kind: 'attribute', id: 'charisma', category: 'Attr', label: 'Charisma (+1)', maxSteps: 5 },
      { kind: 'skill', id: 'melee', category: 'Skill', label: 'Melee', maxSteps: 2 },
      { kind: 'skill', id: 'dodge', category: 'Skill', label: 'Dodge', maxSteps: 2 },
      { kind: 'skill', id: 'bow', category: 'Skill', label: 'Bow', maxSteps: 2 },
      { kind: 'skill', id: 'firearms', category: 'Skill', label: 'Firearms', maxSteps: 2 },
      { kind: 'skill', id: 'pick-locks', category: 'Skill', label: 'Pick Locks', maxSteps: 2 },
      { kind: 'skill', id: 'prowling', category: 'Skill', label: 'Prowling', maxSteps: 2 },
      { kind: 'skill', id: 'persuasion', category: 'Skill', label: 'Persuasion', maxSteps: 2 },
      { kind: 'skill', id: 'heal', category: 'Skill', label: 'Heal', maxSteps: 2 },
      { kind: 'skill', id: 'repair', category: 'Skill', label: 'Repair', maxSteps: 2 },
      { kind: 'skill', id: 'haggle', category: 'Skill', label: 'Haggle', maxSteps: 2 },
      { kind: 'spell', id: 55, category: 'Spell', label: 'Harm (Black Necro I)', maxSteps: 1 },
      { kind: 'spell', id: 60, category: 'Spell', label: 'Minor Healing (White Necro I)', maxSteps: 1 },
      { kind: 'spell', id: 30, category: 'Spell', label: 'Shield of Protection (Force I)', maxSteps: 1 },
      { kind: 'spell', id: 0, category: 'Spell', label: 'Disarm (Conveyance I)', maxSteps: 1 },
      { kind: 'spell', id: 35, category: 'Spell', label: 'Charm (Mental I)', maxSteps: 1 },
      { kind: 'discipline', id: 'herbology', category: 'Tech', label: 'Herbology Degree I', maxSteps: 1 },
      { kind: 'discipline', id: 'smithy', category: 'Tech', label: 'Smithy Degree I', maxSteps: 1 },
      { kind: 'discipline', id: 'gun-smithy', category: 'Tech', label: 'Gun Smithy Degree I', maxSteps: 1 },
      { kind: 'discipline', id: 'mechanical', category: 'Tech', label: 'Mechanical Degree I', maxSteps: 1 },
      { kind: 'discipline', id: 'electric', category: 'Tech', label: 'Electrical Degree I', maxSteps: 1 },
      { kind: 'discipline', id: 'therapeutics', category: 'Tech', label: 'Therapeutics Degree I', maxSteps: 1 },
    ]
    return catalog.map(entry => {
      const count = this.chargenPointSteps.filter(s => s.kind === entry.kind && s.id === entry.id).length
      return {
        ...entry,
        key: `${entry.kind}:${entry.id}`,
        count,
        canAdd: this.chargenRemainingPoints > 0 && count < entry.maxSteps,
        canRemove: count > 0,
      }
    })
  }
  @computed('chargenFocusTopic')
  get heroLoreHeading() {
    return this.chargenFocusTopic === 'shop'
      ? 'Starting Equipment Shop'
      : this.chargenFocusTopic === 'points'
        ? 'Starting Character Points (5 CP)'
        : this.chargenFocusTopic === 'background'
          ? 'Background'
          : 'Race'
  }
  @computed('chargenFocusTopic', 'heroRace', 'heroBackgroundId', 'eligibleHeroBackgrounds')
  get heroLoreDescription() {
    if (this.chargenFocusTopic === 'background') {
      const bg =
        this.eligibleHeroBackgrounds.find(b => b.id === this.heroBackgroundId) ?? this.eligibleHeroBackgrounds[0]!
      const parts: string[] = [bg.desc]
      const gold = startingGoldForBackground(bg.raw)
      parts.push(
        `Starting Gold: ${gold}g${bg.raw.aptitudeDelta !== 0 ? ` · Aptitude: ${bg.raw.aptitudeDelta > 0 ? `+${bg.raw.aptitudeDelta} Magick` : `${bg.raw.aptitudeDelta} Tech`}` : ''}`,
      )
      return parts.join('\n\n')
    }
    return (this.heroRaces.find(r => r.id === this.heroRace) ?? this.heroRaces[0]!).desc
  }
  @computed('shopCartIds.[]', 'heroInitialStats')
  get chargenSpentGold() {
    const byId = new Map(STARTING_SHOP_CATALOG.map(i => [i.itemId, i]))
    return this.shopCartIds.reduce((sum, id) => sum + (byId.get(id)?.priceGold ?? 0), 0)
  }
  @computed('heroInitialStats', 'chargenSpentGold')
  get chargenRemainingGold() {
    return Math.max(0, (this.heroInitialStats.gold ?? 400) - this.chargenSpentGold)
  }
  @computed('shopCartIds.[]')
  get chargenSpentWeight() {
    const byId = new Map(STARTING_SHOP_CATALOG.map(i => [i.itemId, i]))
    return this.shopCartIds.reduce((sum, id) => sum + (byId.get(id)?.weightStone ?? 0), 0)
  }
  @computed('shopCartIds.[]', 'chargenRemainingGold', 'chargenSpentWeight', 'heroInitialStats')
  get chargenShopRows() {
    const maxWeight = Math.max(300, (this.heroInitialStats.st ?? 8) * 500)
    return STARTING_SHOP_CATALOG.map(item => {
      const count = this.shopCartIds.filter(id => id === item.itemId).length
      const canAdd =
        item.priceGold <= this.chargenRemainingGold &&
        this.chargenSpentWeight + item.weightStone <= maxWeight &&
        (item.stackable || count === 0)
      return {
        ...item,
        count,
        canAdd,
        canRemove: count > 0,
      }
    })
  }

  syncChargenEligibility(nextRace: string, nextGender: string) {
    const idx = creationRaceIndex(nextRace) ?? 0
    const sex: 0 | 1 = nextGender === 'Female' && creationGenderAllowed(idx, 0) ? 0 : 1
    const curBg = CHARACTER_BACKGROUNDS.find(b => b.id === this.heroBackgroundId)
    if (!curBg || !isBackgroundEligible(curBg, idx, sex)) {
      this.set('heroBackgroundId', 'none')
    }
    const validPortraits = this.heroPortraits.filter(
      p => (p.races as readonly string[]).includes(nextRace) && p.gender === nextGender,
    )
    if (validPortraits.length > 0 && !validPortraits.some(p => p.id === this.heroPortrait)) {
      this.set('heroPortrait', validPortraits[0]!.id)
    }
    this.set('shopCartIds', [])
    this.set('chargenPointSteps', [])
  }

  @action setMainMenuView(
    view: 'main' | 'single' | 'newgame' | 'chargen' | 'pregen' | 'loadgame' | 'multiplayer' | 'options' | 'credits',
  ) {
    if (view === 'loadgame') this.refreshMenuSavedGames()
    this.set('mainMenuView', view)
  }
  async refreshModSummary() {
    const ws = window.openArcanumDesktop?.editor?.modWorkspaces
    if (!ws) return
    try {
      const mods = await ws.list()
      if (!this.isDestroying && !this.isDestroyed) {
        this.applyModSummary(mods)
      }
    } catch {
      // ignore mod summary probe errors during startup
    }
  }
  private applyModSummary(mods: readonly ActiveModDescriptor[]) {
    const enabled = mods.filter(m => m.enabled)
    const moduleLabel = enabled.length > 0 ? `Arcanum (+${enabled.length})` : 'Arcanum'
    this.set('installedModCount', mods.length)
    this.set('enabledModCount', enabled.length)
    this.set('menuOptions', { ...this.menuOptions, module: moduleLabel })
    if (this.guiBridge) {
      this.guiBridge.gameOptions.module = moduleLabel
      this.guiBridge.scheduleSync(0)
    }
  }
  @action openModManager() {
    this.set('modManagerOpen', true)
  }
  @action closeModManager() {
    this.set('modManagerOpen', false)
  }
  @computed('uiLocale') get menuWebArchiveLabel() {
    void this.uiLocale
    return t('menu.webArchive')
  }
  @action openWebArchive() {
    this.set('webArchiveOpen', true)
  }
  @action closeWebArchive() {
    this.set('webArchiveOpen', false)
  }
  @action onModsChanged(mods: readonly ActiveModDescriptor[]) {
    this.applyModSummary(mods)
  }
  @action async editModInStudio(_modId: string) {
    this.set('modManagerOpen', false)
    if (!this.running) {
      await this.startGame()
    }
    if (!this.editorController.getSnapshot().active) {
      await this.editorController.toggleEditorMode()
    }
  }
  @action openMainMenuLoadGame() {
    this.refreshMenuSavedGames()
    this.set('mainMenuView', 'loadgame')
  }
  @action selectMenuLoadSlot(slot: string) {
    this.set('selectedMenuLoadSlot', slot)
  }
  @action deleteMenuLoadSlot(slot: string) {
    if (!slot || typeof localStorage === 'undefined') return
    try {
      localStorage.removeItem(`oa:campaign-save:${slot}`)
      const rawIdx = localStorage.getItem('oa:campaign-saves:index')
      const names = rawIdx ? (JSON.parse(rawIdx) as unknown) : []
      if (Array.isArray(names)) {
        localStorage.setItem(
          'oa:campaign-saves:index',
          JSON.stringify(names.filter(n => typeof n === 'string' && n !== slot)),
        )
      }
    } catch {
      // ignore storage errors
    }
    this.refreshMenuSavedGames()
  }
  @action async loadSelectedMenuSave() {
    const slot = this.activeMenuSaveSlot?.slot
    if (!slot) return
    const win = window as unknown as { __OPENARCANUM_LOADING_SAVE__?: boolean }
    win.__OPENARCANUM_LOADING_SAVE__ = true
    try {
      await this.startGame()
      if (this.guiBridge) {
        this.guiBridge.openingVirgilTriggered = true
        await this.guiBridge.loadCampaignSlot(slot)
      }
    } finally {
      win.__OPENARCANUM_LOADING_SAVE__ = false
    }
  }
  @action async continueLastSave() {
    this.refreshMenuSavedGames()
    const latest = this.menuSavedGames[0]?.slot
    const win = window as unknown as { __OPENARCANUM_LOADING_SAVE__?: boolean }
    if (latest) win.__OPENARCANUM_LOADING_SAVE__ = true
    try {
      await this.startGame()
      if (latest && this.guiBridge) {
        this.guiBridge.openingVirgilTriggered = true
        await this.guiBridge.loadCampaignSlot(latest)
      }
    } finally {
      win.__OPENARCANUM_LOADING_SAVE__ = false
    }
  }
  @action toggleChargenShop() {
    this.set('chargenFocusTopic', this.chargenFocusTopic === 'shop' ? 'race' : 'shop')
  }
  @action toggleChargenPoints() {
    this.set('chargenFocusTopic', this.chargenFocusTopic === 'points' ? 'race' : 'points')
  }
  @action addChargenPointStep(kind: 'attribute' | 'skill' | 'spell' | 'discipline', id: string | number) {
    if (this.chargenRemainingPoints <= 0) return
    const row = this.chargenPointRows.find(r => r.kind === kind && r.id === id)
    if (row && !row.canAdd) return
    this.set('chargenPointSteps', [...this.chargenPointSteps, { kind, id }])
  }
  @action removeChargenPointStep(kind: 'attribute' | 'skill' | 'spell' | 'discipline', id: string | number) {
    let idx = -1
    for (let i = this.chargenPointSteps.length - 1; i >= 0; i--) {
      const s = this.chargenPointSteps[i]!
      if (s.kind === kind && s.id === id) {
        idx = i
        break
      }
    }
    if (idx < 0) return
    const next = [...this.chargenPointSteps]
    next.splice(idx, 1)
    this.set('chargenPointSteps', next)
  }
  @action addChargenShopItem(itemId: string) {
    const item = STARTING_SHOP_CATALOG.find(i => i.itemId === itemId)
    if (!item) return
    const count = this.shopCartIds.filter(id => id === itemId).length
    if (!item.stackable && count >= 1) return
    const maxWeight = Math.max(300, (this.heroInitialStats.st ?? 8) * 500)
    if (item.priceGold > this.chargenRemainingGold || this.chargenSpentWeight + item.weightStone > maxWeight) return
    this.set('shopCartIds', [...this.shopCartIds, itemId])
  }
  @action removeChargenShopItem(itemId: string) {
    const idx = this.shopCartIds.lastIndexOf(itemId)
    if (idx < 0) return
    const next = [...this.shopCartIds]
    next.splice(idx, 1)
    this.set('shopCartIds', next)
  }
  @action selectHeroBackground(event: Event) {
    const val = (event.target as HTMLSelectElement).value
    const found = this.eligibleHeroBackgrounds.find(b => b.id === val || b.name === val)
    this.set('heroBackgroundId', found?.id ?? 'none')
    this.set('shopCartIds', [])
    this.set('chargenPointSteps', [])
  }
  @action stepHeroPortrait(delta: number) {
    const pool = this.eligibleHeroPortraits
    const len = pool.length
    const curIdx = Math.max(
      0,
      pool.findIndex(p => p.id === this.heroPortrait),
    )
    const next = pool[(curIdx + delta + len) % len]!
    this.set('heroPortrait', next.id)
  }
  @action stepHeroRace(delta: number) {
    const len = this.heroRaces.length
    const curIdx = Math.max(
      0,
      this.heroRaces.findIndex(r => r.id === this.heroRace),
    )
    const next = this.heroRaces[(curIdx + delta + len) % len]!
    const raceIndex = creationRaceIndex(next.id)
    const nextGender =
      this.heroGender === 'Female' && (raceIndex === null || !creationGenderAllowed(raceIndex, 0))
        ? 'Male'
        : this.heroGender
    this.set('heroRace', next.id)
    this.set('heroAge', next.age)
    this.set('heroGender', nextGender)
    if (this.chargenFocusTopic !== 'shop') this.set('chargenFocusTopic', 'race')
    this.syncChargenEligibility(next.id, nextGender)
  }
  @action stepHeroBackground(delta: number) {
    const pool = this.eligibleHeroBackgrounds
    const len = pool.length
    const curIdx = Math.max(
      0,
      pool.findIndex(b => b.id === this.heroBackgroundId),
    )
    const next = pool[(curIdx + delta + len) % len]!
    this.set('heroBackgroundId', next.id)
    this.set('shopCartIds', [])
    this.set('chargenPointSteps', [])
    if (this.chargenFocusTopic !== 'shop' && this.chargenFocusTopic !== 'points')
      this.set('chargenFocusTopic', 'background')
  }
  @action exitDesktopApp() {
    window.close()
  }
  @action stepPregenHero(delta: number) {
    const len = this.pregenHeroes.length
    this.set('selectedPregenIndex', (this.selectedPregenIndex + delta + len) % len)
  }
  @action async beginWithCurrentPregen() {
    await this.selectPregenHero(this.currentPregenHero)
  }
  @action editHeroName(event: Event) {
    this.set('heroName', (event.target as HTMLInputElement).value)
  }
  @action selectHeroRace(raceId: string, age: number) {
    const raceIndex = creationRaceIndex(raceId)
    const nextGender =
      this.heroGender === 'Female' && (raceIndex === null || !creationGenderAllowed(raceIndex, 0))
        ? 'Male'
        : this.heroGender
    this.set('heroRace', raceId)
    this.set('heroAge', age)
    this.set('heroGender', nextGender)
    this.syncChargenEligibility(raceId, nextGender)
  }
  @action toggleHeroGender() {
    const next = this.heroGender === 'Male' ? 'Female' : 'Male'
    const race = creationRaceIndex(this.heroRace)
    // Original creation offers women only for Human, Elf, Half-Elf and Half-Orc.
    if (next === 'Female' && (race === null || !creationGenderAllowed(race, 0))) return
    this.set('heroGender', next)
    this.syncChargenEligibility(this.heroRace, next)
  }
  @action selectHeroPortrait(portraitId: string) {
    this.set('heroPortrait', portraitId)
  }
  @action async playIntroMovies() {
    if (this.starting || this.running) return
    await playRetailMovieTrigger('view-intro')
  }
  @action async beginWithCreatedHero() {
    this.pendingHeroSelection = {
      name: this.heroName.trim() || 'Living One',
      race: this.heroRace,
      gender: this.heroGender,
      age: this.heroAge,
      portraitBase: this.heroPortrait,
      backgroundId: this.heroBackgroundId || 'none',
      applyBackgroundGold: true,
      shopItemIds: [...this.shopCartIds],
      chargenPointSteps: [...this.chargenPointSteps],
    }
    if (this.authenticMainMenu && typeof document !== 'undefined' && document.visibilityState === 'visible') {
      await playRetailMovieTrigger('new-game-intro')
    }
    await this.startGame()
  }
  @action async selectPregenHero(hero: SelectedHeroIdentity) {
    this.pendingHeroSelection = {
      name: hero.name,
      race: hero.race,
      gender: hero.gender,
      age: hero.age,
      portraitBase: hero.portraitBase,
      backgroundId: hero.backgroundId,
      ...(hero.customBigPortraitUrl ? { customBigPortraitUrl: hero.customBigPortraitUrl } : {}),
      ...(hero.customSmallPortraitUrl ? { customSmallPortraitUrl: hero.customSmallPortraitUrl } : {}),
      ...(hero.autoLevelSteps ? { autoLevelSteps: hero.autoLevelSteps } : {}),
    }
    if (this.authenticMainMenu && typeof document !== 'undefined' && document.visibilityState === 'visible') {
      await playRetailMovieTrigger('new-game-intro')
    }
    await this.startGame()
  }
  /** Hero chosen in the main menu; sent to the authority once the world is
   * ready and before the player can act. Never trusted for statistics. */
  pendingHeroSelection: SelectedHeroIdentity | null = null
  widgets: Iterable<unknown> | null = null
  running = false
  starting = false
  error: string | null = null
  doors: DoorTarget[] = []
  selectedDoorId = ''
  interaction: InteractionState | null = null
  interactionPanelsCollapsed = false
  scriptMessage: ScriptMessageState | null = null
  newspaperReading: NewspaperReading | null = null
  writtenReading: WrittenReading | null = null
  examine: ExamineState | null = null
  containers: ContainerTarget[] = []
  selectedContainerId = ''
  containerInteraction: InteractionState | null = null
  checkpoint: CheckpointState | null = null
  checkpointSupported = false
  pause: PauseState | null = null
  pauseSupported = false
  movementMode: MovementModeState | null = null
  movementModeError: string | null = null
  inventory: InventoryState | null = null
  equipmentPending: object | null = null
  selectedUseTargetId = ''
  selectedUseTargetContext: {
    client: GameClient
    ownerId?: string
    scriptEpoch?: number
    mapEpoch?: number
    mapId?: string
  } | null = null
  itemUsePending: {
    itemId: string
    targetId: string
    client: GameClient
    scriptEpoch?: number
    mapEpoch?: number
    mapId?: string
  } | null = null
  transferPending: { kind: 'take' | 'take-all' | 'put'; targetId: string; itemId?: string } | null = null
  groundItems: ItemRow[] = []
  groundSupported = false
  selectedGroundId = ''
  ground: GroundState | null = null
  groundPending: { action: 'pickup' | 'drop'; itemId: string; quantity?: number } | null = null
  goldDropAmounts: Record<string, string> = {}
  conversationTargets: DisplayTarget[] = []
  conversationSupported = false
  selectedConversationId = ''
  conversation: ConversationState | null = null
  conversationPending: { action: 'begin' | 'reply' | 'close'; value: string } | null = null
  merchant: MerchantState | null = null
  merchantPending: object | null = null
  journal: JournalState | null = null
  journalPending: object | null = null
  townmap: TownmapState | null = null
  townmapOpen = false
  @computed('running', 'creationRequired', 'checkpointBusy')
  get townmapAvailable() {
    return (
      this.running &&
      !this.creationRequired &&
      !this.checkpointBusy &&
      typeof this.client?.setTownmapOpen === 'function'
    )
  }
  creation: CreationState | null = null
  creationName = ''
  creationChoiceId = ''
  creationPortraitId = ''
  creationAllocation = Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 0])) as CreationBuild['allocation']
  creationPending: object | null = null
  schematics: SchematicState | null = null
  schematicPending: object | null = null
  @computed('client', 'running')
  get schematicsAvailable() {
    return this.running && typeof this.client?.refreshSchematics === 'function'
  }
  @computed('schematics.status', 'schematicPending')
  get schematicBusy() {
    return !!this.schematicPending || this.schematics?.status === 'pending'
  }
  @computed('schematics', 'controlsBusy', 'pause.moving')
  get schematicGroups() {
    const state = this.schematics,
      view = state?.view
    return view?.supported
      ? SCHEMATIC_DISCIPLINES.map((label, id) => ({
          label,
          rows: view.rows
            .filter(r => r.discipline === id)
            .map(r => ({
              ...r,
              combineDisabled:
                this.controlsBusy || this.pause?.moving === true || state?.status !== 'ready' || !r.canCraft,
              components: r.components.map(c => ({ ...c, disciplineLabel: SCHEMATIC_DISCIPLINES[c.discipline] })),
            })),
        })).filter(g => g.rows.length)
      : []
  }
  character: CharacterState | null = null
  characterPending: object | null = null
  companions: CompanionState | null = null
  selectedCompanionId = ''
  companionPending: { action: 'read' | 'order' } | null = null
  combat: CombatState | null = null
  resources: ResourcesSnapshot | null = null
  @computed('resources', 'client')
  get resourcePlayer() {
    return this.resources?.actors.find(row => row.id === this.client?.player?.id) ?? null
  }
  @computed('resources', 'client', 'conversationTargets')
  get resourceOthers() {
    return (
      this.resources?.actors
        .filter(row => row.id !== this.client?.player?.id)
        .map(row => ({
          ...row,
          label: this.conversationTargets.find(target => target.id === row.id)?.label || 'Nearby character',
        })) ?? []
    )
  }
  selectedCombatId = ''
  combatPending: object | null = null
  travel: TravelState | null = null
  selectedTravelId = ''
  travelPending: object | null = null

  @computed('creation', 'creationPending')
  get creationRequired() {
    return this.creation?.supported === true && this.creation.required
  }

  @computed('creation.status', 'creationPending')
  get creationBusy() {
    return !!this.creationPending || this.creation?.status === 'pending'
  }

  @computed('creation', 'creationChoiceId')
  get creationChoices() {
    return this.creation?.supported
      ? this.creation.choices.map(choice => ({
          ...choice,
          id: `${choice.race}:${choice.gender}`,
          selected: `${choice.race}:${choice.gender}` === this.creationChoiceId,
        }))
      : []
  }

  @computed('creationChoices', 'creationChoiceId')
  get selectedCreationChoice() {
    return this.creationChoices.find(choice => choice.id === this.creationChoiceId)
  }

  @computed('selectedCreationChoice', 'creationPortraitId')
  get creationPortraits() {
    return (
      this.selectedCreationChoice?.portraits.map(portrait => ({
        ...portrait,
        selected: portrait.id === this.creationPortraitId,
      })) || []
    )
  }

  @computed('creationPortraits', 'creationPortraitId')
  get creationPortraitUrl() {
    const portrait = this.creationPortraits.find(portrait => portrait.id === this.creationPortraitId)
    return portrait ? getAGate()?.getAppUrl(portrait.path) : undefined
  }

  @computed('creationAllocation')
  get creationUnspent() {
    return 5 - ATTRIBUTE_IDS.reduce((sum, id) => sum + this.creationAllocation[id], 0)
  }

  @computed('creationName', 'selectedCreationChoice', 'creationPortraitId', 'creationAllocation')
  get creationBuild(): CreationBuild | null {
    const choice = this.selectedCreationChoice,
      name = this.creationName.trim()
    if (
      !choice ||
      !name ||
      name.length > 40 ||
      /[\x00-\x1f\x7f]/.test(name) ||
      !choice.portraits.some(portrait => portrait.id === this.creationPortraitId)
    )
      return null
    return {
      name,
      race: choice.race,
      gender: choice.gender,
      portraitId: this.creationPortraitId,
      backgroundId: 0,
      allocation: { ...this.creationAllocation },
    }
  }

  @computed('creation.preview', 'creationBuild')
  get creationPreview() {
    return this.creation?.preview &&
      this.creationBuild &&
      JSON.stringify(this.creation.preview.build) === JSON.stringify(this.creationBuild)
      ? this.creation.preview
      : null
  }

  @computed('creationBusy', 'creationBuild')
  get creationPreviewDisabled() {
    return this.creationBusy || !this.creationBuild
  }

  @computed('creationBusy', 'creationPreview')
  get creationAcceptDisabled() {
    return this.creationBusy || !this.creationPreview
  }

  @computed('selectedCreationChoice', 'creationAllocation', 'creationUnspent', 'creationBusy', 'creationPreview')
  get creationAttributes() {
    return ATTRIBUTE_IDS.map(id => ({
      id,
      label: ATTRIBUTES.find(row => row.id === id)!.label,
      base: this.selectedCreationChoice?.attributes[id],
      maximum: this.selectedCreationChoice?.maximums[id],
      allocated: this.creationAllocation[id],
      effective: this.creationPreview?.attributes[id],
      increaseDisabled:
        this.creationBusy ||
        this.creationUnspent <= 0 ||
        !this.selectedCreationChoice ||
        this.selectedCreationChoice.attributes[id] + this.creationAllocation[id] >=
          this.selectedCreationChoice.maximums[id],
      decreaseDisabled: this.creationBusy || this.creationAllocation[id] <= 0,
    }))
  }

  @computed('creationPreview')
  get creationTraitSkills() {
    const labels: Record<string, string> = {
      repair: 'Repair',
      firearms: 'Firearms',
      picklock: 'Pick locks',
      armtrap: 'Disarm traps',
      haggle: 'Haggle',
      prowling: 'Prowling',
      dodge: 'Dodge',
      melee: 'Melee',
    }
    return Object.entries(this.creationPreview?.traits.skills || {}).map(([id, value]) => ({
      id,
      label: labels[id] || id,
      value,
    }))
  }

  @computed('checkpointBusy', 'creationBusy')
  get creationLoadDisabled() {
    return this.checkpointBusy || this.creationBusy
  }

  @computed('travel.status', 'travelPending')
  get travelBusy() {
    return !!this.travelPending || this.travel?.status === 'loading' || this.travel?.status === 'pending'
  }

  @computed('travel.status')
  get mapLoading() {
    return this.travel?.status === 'loading'
  }

  @computed('travel', 'selectedTravelId')
  get travelChoices() {
    return (this.travel?.targets || []).map(target => ({ ...target, selected: target.id === this.selectedTravelId }))
  }

  @computed('controlsBusy', 'pause.moving', 'selectedTravelId')
  get travelDisabled() {
    return this.controlsBusy || this.pause?.moving === true || !this.selectedTravelId
  }

  @computed('combat.status', 'combatPending')
  get combatBusy() {
    return this.combat?.status === 'pending' || !!this.combatPending
  }

  @computed('combat.supported')
  get combatAvailable() {
    return this.combat?.supported === true
  }

  @computed('combat')
  get combatPlayer() {
    return this.combat?.supported ? this.combat.actor : null
  }

  @computed('combatPlayer.life')
  get combatUnable() {
    return !!this.combatPlayer && this.combatPlayer.life !== 'conscious'
  }

  @computed('combat', 'combatPlayer.action')
  get combatActing() {
    return this.combat?.supported && this.combat.backend === 'source-native'
      ? this.combat.busy
      : !!(this.combatPlayer && 'action' in this.combatPlayer && this.combatPlayer.action)
  }

  @computed('combatPlayer.life')
  get defeatHeading() {
    return this.combatPlayer?.life === 'dead' ? 'You have died' : 'You are unconscious'
  }

  @computed('combatPlayer.life')
  get defeatExplanation() {
    return this.combatPlayer?.life === 'unconscious'
      ? 'Wait for fatigue recovery, or load a checkpoint to return to its saved encounter state.'
      : 'Load a checkpoint to return to its saved encounter state.'
  }

  @computed('combat', 'selectedCombatId')
  get combatTargets() {
    return this.combat?.supported
      ? this.combat.targets.map(target => {
          const actor = this.client?.authorityState?.combat?.actors.find(row => row.id === target.id)
          const vitals = 'vitals' in target ? target.vitals : actor
          return {
            ...target,
            selected: target.id === this.selectedCombatId,
            health: vitals?.health,
            maxHealth: vitals?.maxHealth,
            life: vitals?.life,
          }
        })
      : []
  }

  @computed('combatTargets', 'selectedCombatId')
  get selectedCombatTarget() {
    return this.combatTargets.find(target => target.id === this.selectedCombatId)
  }

  @computed(
    'creationRequired',
    'creationBusy',
    'checkpointBusy',
    'interactionBusy',
    'pauseBusy',
    'inventoryBusy',
    'groundBusy',
    'conversationBusy',
    'merchantBusy',
    'journalBusy',
    'characterBusy',
    'schematicBusy',
    'companionBusy',
    'combatBusy',
    'travelBusy',
  )
  get combatControlsBusy() {
    return (
      this.creationRequired ||
      this.creationBusy ||
      this.checkpointBusy ||
      this.interactionBusy ||
      this.pauseBusy ||
      this.inventoryBusy ||
      this.groundBusy ||
      this.conversationBusy ||
      this.merchantBusy ||
      this.journalBusy ||
      this.characterBusy ||
      this.schematicBusy ||
      this.companionBusy ||
      this.combatBusy ||
      this.travelBusy
    )
  }

  @computed(
    'combatControlsBusy',
    'combatUnable',
    'combatActing',
    'pause.paused',
    'pause.moving',
    'selectedCombatTarget.attackable',
  )
  get attackDisabled() {
    return (
      this.combatControlsBusy ||
      this.combatUnable ||
      this.combatActing ||
      this.pause?.paused === true ||
      this.pause?.moving === true ||
      !this.selectedCombatTarget?.attackable
    )
  }

  @computed('combatControlsBusy', 'combat.canCancel', 'pause.paused')
  get cancelAttackDisabled() {
    return this.combatControlsBusy || this.pause?.paused === true || !this.combat?.supported || !this.combat.canCancel
  }

  @computed('companions.status', 'companionPending')
  get companionBusy() {
    return this.companions?.status === 'pending' || !!this.companionPending
  }

  @computed('companions.status', 'companions.pendingAction', 'companionPending')
  get companionCommandBusy() {
    return (
      (this.companions?.status === 'pending' && this.companions.pendingAction !== 'read') ||
      (!!this.companionPending && this.companionPending.action !== 'read')
    )
  }

  @computed('companions.companions', 'selectedCompanionId')
  get companionChoices() {
    return (this.companions?.companions || []).map(row => ({
      id: row.id,
      label: row.label,
      selected: row.id === this.selectedCompanionId,
    }))
  }

  @computed('companions.companions', 'selectedCompanionId')
  get selectedCompanion() {
    return this.companions?.companions.find(row => row.id === this.selectedCompanionId)
  }

  @computed('selectedCompanion', 'companions.status', 'controlsBusy', 'pause.moving')
  get companionActions() {
    const labels: Record<CompanionOrder, string> = { follow: 'Follow me', wait: 'Wait here', patrol: 'Resume patrol' }
    return (this.selectedCompanion?.actions || []).map(value => ({
      ...value,
      label: labels[value.order],
      disabled:
        this.controlsBusy || this.pause?.moving === true || this.companions?.status !== 'ready' || !value.available,
    }))
  }

  @computed('selectedCompanion.order')
  get companionOrderLabel() {
    return this.selectedCompanion?.order === 'follow'
      ? 'Following you'
      : this.selectedCompanion?.order === 'wait'
        ? 'Waiting here'
        : 'Patrolling'
  }

  @computed('checkpointControlsBusy', 'companionBusy')
  get companionRefreshBusy() {
    return this.checkpointControlsBusy || this.companionBusy
  }

  @computed(
    'doors.length',
    'containers.length',
    'conversationSupported',
    'merchant',
    'journal',
    'companions.companions.length',
    'combatAvailable',
    'travel',
  )
  get interactionStackAvailable() {
    return (
      this.doors.length > 0 ||
      this.containers.length > 0 ||
      this.conversationSupported ||
      !!this.merchant ||
      !!this.journal ||
      !!this.companions?.companions.length ||
      this.combatAvailable ||
      !!this.travel
    )
  }

  @computed('conversationCanClose', 'merchantCanClose', 'combatUnable')
  get interactionPanelsPinned() {
    return this.conversationCanClose || this.merchantCanClose || this.combatUnable
  }

  @computed('interactionPanelsCollapsed', 'interactionPanelsPinned')
  get interactionPanelsHidden() {
    return this.interactionPanelsCollapsed && !this.interactionPanelsPinned
  }

  @computed('creationRequired', 'mapLoading', 'interactionPanelsPinned')
  get interactionPanelsToggleDisabled() {
    return this.creationRequired || this.mapLoading || this.interactionPanelsPinned
  }

  @computed('conversationTargets', 'selectedConversationId')
  get conversationChoices() {
    return this.conversationTargets.map((target, index) => ({
      id: target.id,
      choiceLabel: `${target.label || 'Character'} ${index + 1}`,
      selected: target.id === this.selectedConversationId,
    }))
  }

  @computed('conversation.status')
  get conversationReady() {
    return this.conversation?.status === 'ready'
  }

  @computed('conversation.status', 'conversation.targetId')
  get conversationCanClose() {
    return !!this.conversation?.targetId && this.conversation.status !== 'closed'
  }

  @computed('conversation.status', 'conversationPending')
  get conversationBusy() {
    return this.conversation?.status === 'pending' || !!this.conversationPending
  }

  @computed('merchant.status')
  get merchantReady() {
    return this.merchant?.status === 'ready'
  }

  @computed('merchant.status')
  get merchantCanClose() {
    return !!this.merchant && this.merchant.status !== 'closed'
  }

  @computed('merchant.status', 'merchantPending')
  get merchantBusy() {
    return this.merchant?.status === 'pending' || !!this.merchantPending
  }

  @computed('merchant')
  get merchantHasOffers() {
    return this.merchantReady && Array.isArray(this.merchant?.offers) && typeof this.merchant?.pcGold === 'number'
  }

  @computed('merchant')
  get merchantRows() {
    return (this.merchant?.items || []).map(item => ({
      ...item,
      offer: this.merchant?.offers?.find(offer => offer.itemId === item.id),
    }))
  }

  @computed('merchant')
  get merchantHasSales() {
    return this.merchantHasOffers && Array.isArray(this.merchant?.pcItems) && Array.isArray(this.merchant?.sellOffers)
  }

  @computed('merchant')
  get merchantPcRows() {
    return (this.merchant?.pcItems || []).map(item => ({
      ...item,
      offer: this.merchant?.sellOffers?.find(offer => offer.itemId === item.id),
    }))
  }

  @computed('controlsBusy', 'pause.moving')
  get merchantTradeBusy() {
    return this.controlsBusy || this.pause?.moving === true
  }

  @computed('journal.status', 'journalPending')
  get journalBusy() {
    return this.journal?.status === 'pending' || !!this.journalPending
  }

  @computed('character.status', 'characterPending')
  get characterBusy() {
    return this.character?.status === 'pending' || !!this.characterPending
  }

  @computed('character.status', 'character.supported')
  get characterValuesAvailable() {
    return this.character?.status === 'ready' && this.character?.supported === true
  }

  @computed('characterValuesAvailable', 'character.attributes')
  get characterAttributes() {
    return this.character?.status === 'ready' && this.character.supported ? this.character.attributes || [] : []
  }

  @computed('characterValuesAvailable', 'character.skills')
  get characterSkills() {
    const skills = this.character?.status === 'ready' && this.character.supported ? this.character.skills : undefined
    if (!skills) return []
    return skills.rows.map(row => {
      const tier =
        skills.basicTraining?.profile === 'original-basic-training-v1' &&
        row.group === 'basic' &&
        row.index >= 0 &&
        row.index < 12
          ? skills.basicTraining.tiers[row.index]
          : undefined
      return tier === undefined ? row : { ...row, trainingTier: tier, trainingLabel: BASIC_TRAINING_LABELS[tier] }
    })
  }

  @computed('characterValuesAvailable', 'character.disciplines')
  get characterDisciplines() {
    return this.character?.status === 'ready' && this.character.supported
      ? (this.character.disciplines?.rows ?? [])
      : []
  }

  @computed(
    'creationRequired',
    'creationBusy',
    'checkpointBusy',
    'interactionBusy',
    'pauseBusy',
    'pause.moving',
    'inventoryBusy',
    'groundBusy',
    'conversationBusy',
    'merchantBusy',
    'journalBusy',
    'characterBusy',
    'schematicBusy',
    'companionBusy',
    'combatBusy',
    'travelBusy',
  )
  get journalControlsBusy() {
    return (
      this.creationRequired ||
      this.creationBusy ||
      this.checkpointBusy ||
      this.interactionBusy ||
      this.pauseBusy ||
      this.pause?.moving === true ||
      this.inventoryBusy ||
      this.groundBusy ||
      this.conversationBusy ||
      this.merchantBusy ||
      this.journalBusy ||
      this.characterBusy ||
      this.schematicBusy ||
      this.companionBusy ||
      this.combatBusy ||
      this.travelBusy
    )
  }

  @computed('doors', 'selectedDoorId')
  get doorChoices() {
    return this.doors.map((door, index) => ({
      ...door,
      choiceLabel: `${door.label || 'Door'} ${index + 1} — ${door.open ? 'open' : 'closed'}${door.locked ? ' (locked)' : ''}`,
      selected: door.id === this.selectedDoorId,
    }))
  }

  @computed('doors', 'selectedDoorId')
  get selectedDoor() {
    return this.doors.find(door => door.id === this.selectedDoorId)
  }

  @computed(
    'interaction.targetId',
    'interaction.status',
    'interaction.open',
    'interaction.message',
    'selectedDoor.id',
    'selectedDoor.open',
  )
  get doorStatusMessage() {
    const interaction = this.interaction,
      door = this.selectedDoor
    if (!interaction) return 'The character will approach the door before using it.'
    if (
      interaction.status === 'completed' &&
      interaction.targetId === door?.id &&
      typeof interaction.open === 'boolean' &&
      typeof door.open === 'boolean' &&
      interaction.open !== door.open
    ) {
      return door.open ? 'Door is now open.' : 'Door is now closed.'
    }
    return interaction.message
  }

  @computed('containers', 'selectedContainerId')
  get containerChoices() {
    return this.containers.map((container, index) => ({
      ...container,
      choiceLabel: `${container.label || 'Container'} ${index + 1}${container.locked ? ' (locked)' : ''}`,
      selected: container.id === this.selectedContainerId,
    }))
  }

  @computed('containers', 'selectedContainerId')
  get selectedContainer() {
    return this.containers.find(container => container.id === this.selectedContainerId)
  }

  @computed('groundItems', 'selectedGroundId')
  get groundChoices() {
    return this.groundItems.map((item, index) => ({
      ...item,
      choiceLabel: `${item.label} ${index + 1}`,
      selected: item.id === this.selectedGroundId,
    }))
  }

  @computed('inventory', 'groundSupported', 'character')
  get inventoryPanelAvailable() {
    return !!this.inventory || this.groundSupported || !!this.character
  }

  @computed('containerInteraction.items', 'containerInteraction.canTake')
  get containerItems() {
    return (this.containerInteraction?.items || []).map(item => ({
      ...item,
      displayLabel: privateItemDisplayLabel(item),
      ammunitionLabel: privateAmmunitionLabel(item),
      takeAvailable: this.containerInteraction?.canTake === true && transferableItem(item),
    }))
  }

  @computed(
    'inventory.status',
    'inventory.known',
    'containerInteraction.status',
    'containerInteraction.inspected',
    'containerInteraction.kind',
    'containerInteraction.canTake',
    'containerInteraction.targetId',
    'containerInteraction.items',
    'containerInteraction.items.length',
    'selectedContainerId',
  )
  get canTakeAllFromSelectedContainer() {
    return (
      this.inventory?.known === true &&
      this.inventory?.status === 'ready' &&
      this.containerInteraction?.status === 'completed' &&
      this.containerInteraction?.inspected === true &&
      this.containerInteraction?.kind !== 'corpse' &&
      this.containerInteraction?.canTake === true &&
      this.containerInteraction.targetId === this.selectedContainerId &&
      supportsPrivateItemTakeAll(this.containerInteraction.items || [])
    )
  }

  @computed(
    'inventory.status',
    'inventory.known',
    'containerInteraction.status',
    'containerInteraction.inspected',
    'containerInteraction.kind',
    'containerInteraction.canPut',
    'containerInteraction.targetId',
    'selectedContainerId',
  )
  get canPutInSelectedContainer() {
    return (
      this.inventory?.known === true &&
      this.inventory?.status === 'ready' &&
      this.containerInteraction?.status === 'completed' &&
      this.containerInteraction?.inspected === true &&
      this.containerInteraction?.kind !== 'corpse' &&
      this.containerInteraction?.canPut === true &&
      this.containerInteraction.targetId === this.selectedContainerId
    )
  }

  @computed('inventory.expertise', 'inventory.known', 'inventory.status')
  get expertiseRows() {
    return this.inventory?.known && this.inventory.status === 'ready'
      ? privateExpertiseRows(this.inventory.expertise)
      : []
  }

  @computed('inventory.status', 'inventory.known', 'inventory.carrying')
  get carrying() {
    return this.inventory?.known && this.inventory.status === 'ready' && this.inventory.carrying?.supported
      ? this.inventory.carrying
      : null
  }

  @computed('inventory.equipment', 'inventory.known')
  get equipment() {
    return this.inventory?.known && this.inventory.equipment?.supported ? this.inventory.equipment : null
  }

  @computed('inventory.nativeCombatMode', 'inventory.known', 'inventory.status')
  get nativeCombatMode() {
    return this.inventory?.known && this.inventory.status === 'ready' ? this.inventory.nativeCombatMode : null
  }

  @computed('equipment', 'inventory.items')
  get equipmentSlots() {
    return (this.equipment?.slots || []).map(row => ({
      ...row,
      label: EQUIPMENT_LABELS[row.slot],
      itemLabel: this.inventory?.items.find(item => item.id === row.itemId)?.label || 'Empty',
      occupied: row.itemId !== null,
    }))
  }

  @computed('equipment.weapon')
  get equippedWeapon() {
    const weapon = this.equipment?.weapon
    return weapon ? { ...weapon, damageLabel: weapon.damage.join('–'), fatigueLabel: weapon.fatigue.join('–') } : null
  }

  @computed(
    'inventory.items',
    'inventory.known',
    'canPutInSelectedContainer',
    'carrying',
    'equipment',
    'selectedUseTargetId',
    'inventory.useTargets',
    'goldDropAmounts',
  )
  get inventoryItems() {
    return this.inventory?.known === true
      ? (this.inventory.items || []).map(item => ({
          ...item,
          displayLabel: privateItemDisplayLabel(item),
          ammunitionLabel: privateAmmunitionLabel(item),
          putAvailable: this.canPutInSelectedContainer && transferableItem(item) && item.equippedSlot === undefined,
          equipAvailable: !!this.equipment && !!item.equipSlots?.length && item.equippedSlot === undefined,
          equippedLabel: item.equippedSlot ? EQUIPMENT_LABELS[item.equippedSlot] : null,
          useAvailable: hasPrivateItemUse(item) && !isPrivateReadAction(item.use),
          readAvailable: isPrivateReadAction(item.use),
          readLabel: item.use?.profile === 'original-schematic-use-v1' ? 'Learn' : 'Read',
          useTargetMissing: !privateItemUseAllowsTarget(item, this.inventory?.useTargets, this.selectedUseTargetId),
          dropAvailable: isPrivateItemDroppable(item),
          goldDropAvailable: this.goldDropAmount(item) !== null,
          goldDropAmount: this.goldDropAmounts[item.id] ?? String(item.quantity ?? ''),
          goldDropAmountInvalid: !this.validGoldDropAmount(
            item,
            this.goldDropAmounts[item.id] ?? String(item.quantity ?? ''),
          ),
          weightAvailable: !!this.carrying && item.weight !== undefined,
        }))
      : []
  }

  @computed('inventory.status', 'transferPending', 'groundPending', 'equipmentPending', 'itemUsePending')
  get inventoryBusy() {
    return (
      this.inventory?.status === 'pending' ||
      !!this.transferPending ||
      !!this.groundPending ||
      !!this.equipmentPending ||
      !!this.itemUsePending
    )
  }

  @computed('inventory.useTargets', 'selectedUseTargetId')
  get itemUseTargets() {
    return (this.inventory?.useTargets || []).map(target => ({
      ...target,
      selected: target.id === this.selectedUseTargetId,
    }))
  }

  @computed('inventory.items', 'inventory.known')
  get itemUseAvailable() {
    return (
      this.inventory?.known === true &&
      this.inventory.items.some(item => hasPrivateItemUse(item) && !isPrivateReadAction(item.use))
    )
  }

  @computed('ground.status', 'groundPending')
  get groundBusy() {
    return this.ground?.status === 'pending' || !!this.groundPending
  }

  @computed('interactionBusy', 'transferPending')
  get containerBusy() {
    return this.interactionBusy || !!this.transferPending
  }

  @computed('controlsBusy', 'inventory.known', 'inventory.status')
  get transferControlsBusy() {
    return this.controlsBusy || this.inventory?.known !== true || this.inventory?.status !== 'ready'
  }

  @computed('interaction.status', 'containerInteraction.status')
  get interactionBusy() {
    return (
      ['pending', 'approaching'].includes(this.interaction?.status || '') ||
      ['pending', 'approaching'].includes(this.containerInteraction?.status || '')
    )
  }

  @computed('pauseSupported', 'movementMode.modes')
  get localGameControlsVisible() {
    return this.pauseSupported || !!this.movementMode?.modes
  }

  @computed('movementMode.selected', 'movementMode.modes')
  get movementModeChoices() {
    return (this.movementMode?.modes ?? []).map(id => ({
      id,
      label: id === 'run' ? 'Run' : 'Walk',
      selected: this.movementMode?.selected === id,
    }))
  }

  @computed('running', 'controlsBusy', 'pause.moving', 'movementMode.modes')
  get movementModeDisabled() {
    return !this.running || !this.movementMode?.modes || this.controlsBusy || this.pause?.moving === true
  }

  @computed('checkpoint.status')
  get checkpointBusy() {
    return this.checkpoint?.status === 'pending'
  }

  @computed('pause.status')
  get pauseBusy() {
    return this.pause?.status === 'pending'
  }

  @computed(
    'creationRequired',
    'creationBusy',
    'checkpointBusy',
    'interactionBusy',
    'pauseBusy',
    'pause.paused',
    'inventoryBusy',
    'groundBusy',
    'conversationBusy',
    'merchantBusy',
    'journalBusy',
    'characterBusy',
    'schematicBusy',
    'companionBusy',
    'combatBusy',
    'combatUnable',
    'combatActing',
    'travelBusy',
  )
  get controlsBusy() {
    return (
      this.creationRequired ||
      this.creationBusy ||
      this.checkpointBusy ||
      this.interactionBusy ||
      this.pauseBusy ||
      this.pause?.paused === true ||
      this.inventoryBusy ||
      this.groundBusy ||
      this.conversationBusy ||
      this.merchantBusy ||
      this.journalBusy ||
      this.characterBusy ||
      this.schematicBusy ||
      this.companionBusy ||
      this.combatBusy ||
      this.combatUnable ||
      this.combatActing ||
      this.travelBusy
    )
  }

  @computed(
    'creationBusy',
    'checkpointBusy',
    'interactionBusy',
    'pauseBusy',
    'pause.moving',
    'inventoryBusy',
    'groundBusy',
    'conversationBusy',
    'merchantBusy',
    'journalBusy',
    'characterBusy',
    'schematicBusy',
    'companionBusy',
    'combatBusy',
    'travelBusy',
  )
  get checkpointControlsBusy() {
    return (
      this.creationBusy ||
      this.checkpointBusy ||
      this.interactionBusy ||
      this.pauseBusy ||
      this.pause?.moving === true ||
      this.inventoryBusy ||
      this.groundBusy ||
      this.conversationBusy ||
      this.merchantBusy ||
      this.journalBusy ||
      this.characterBusy ||
      this.schematicBusy ||
      this.companionBusy ||
      this.combatBusy ||
      this.travelBusy
    )
  }

  @computed(
    'creationRequired',
    'creationBusy',
    'checkpointBusy',
    'pauseBusy',
    'inventoryBusy',
    'groundBusy',
    'conversationBusy',
    'merchantBusy',
    'journalBusy',
    'characterBusy',
    'schematicBusy',
    'companionCommandBusy',
    'combatBusy',
    'travelBusy',
  )
  get pauseControlsBusy() {
    return (
      this.creationRequired ||
      this.creationBusy ||
      this.checkpointBusy ||
      this.pauseBusy ||
      this.inventoryBusy ||
      this.groundBusy ||
      this.conversationBusy ||
      this.merchantBusy ||
      this.journalBusy ||
      this.characterBusy ||
      this.schematicBusy ||
      this.companionCommandBusy ||
      this.combatBusy ||
      this.travelBusy
    )
  }

  dataStatus: DataStatus
  declare client: GameClient
  declare gameEngine: GameEngine
  declare startupAbort: AbortController
  declare stopLocalServer: (() => Promise<unknown> | undefined) | undefined
  declare onBeforeUnload: (() => void) | undefined
  declare onWindowResize: (() => void) | undefined
  declare onMenuViewportResize: (() => void) | undefined
  declare unsubscribeLocaleChange: (() => void) | undefined
  declare onRuntimeError: ((error: Error) => void) | undefined
  declare onInteractionsUpdated: (doors: ClientEvents['World:InteractionsUpdated']) => void
  declare onScriptMessage: (message: ClientEvents['Player:ScriptMessage']) => void
  declare onNewspaperUpdated: (reading: NewspaperReading | null) => void
  declare onWrittenUpdated: (reading: WrittenReading | null) => void
  declare onInteractionUpdated: (interaction: ClientEvents['Player:InteractionUpdated']) => void
  declare onContainersUpdated: (containers: ClientEvents['World:ContainersUpdated']) => void
  declare onCheckpointUpdated: (checkpoint: ClientEvents['Player:CheckpointUpdated']) => void
  declare onPauseUpdated: (pause: ClientEvents['Player:PauseUpdated']) => void
  declare onMovementModeUpdated: (state: ClientEvents['Player:MovementModeUpdated']) => void
  declare onSchematicsUpdated: (state: ClientEvents['Player:SchematicsUpdated']) => void
  declare onInventoryUpdated: (inventory: ClientEvents['Player:InventoryUpdated']) => void
  declare onGroundItemsUpdated: (items: ClientEvents['World:GroundItemsUpdated'] | undefined) => void
  declare onGroundUpdated: (ground: ClientEvents['Player:GroundUpdated']) => void
  declare onConversationTargetsUpdated: (targets: ClientEvents['World:ConversationTargetsUpdated'] | undefined) => void
  declare onConversationUpdated: (conversation: ClientEvents['Player:ConversationUpdated']) => void
  declare onMerchantUpdated: (merchant: ClientEvents['Player:MerchantUpdated']) => void
  declare onJournalUpdated: (journal: ClientEvents['Player:JournalUpdated']) => void
  declare onTownmapUpdated: (townmap: ClientEvents['Player:TownmapUpdated']) => void
  declare onExamineUpdated: (examine: ClientEvents['Player:ExamineUpdated']) => void
  declare onCreationUpdated: (state: ClientEvents['Player:CreationUpdated']) => void
  declare onCharacterUpdated: (character: ClientEvents['Player:CharacterUpdated']) => void
  declare onCompanionsUpdated: (state: ClientEvents['Player:CompanionsUpdated']) => void
  declare onCombatUpdated: (state: ClientEvents['Player:CombatUpdated']) => void
  declare onResourcesUpdated: (state: ClientEvents['Player:ResourcesUpdated']) => void
  declare onTravelUpdated: (state: ClientEvents['World:TravelUpdated']) => void
  declare onBetaSnapshot: (snapshot: ClientEvents['Game:BetaSnapshot']) => void
  declare onAudioCue: (cue: ClientEvents['Game:AudioCue']) => void
  declare onEnding: (epilogue: ClientEvents['Game:Ending']) => void
  declare onBetaChat: (message: ClientEvents['Game:Chat']) => void
  declare onKicked: (event: ClientEvents['Game:Kicked']) => void
  declare onTargetSelected: (target: ClientEvents['Game:TargetSelected']) => void

  constructor(owner?: Owner) {
    super(owner)
    this.dataStatus = getDataStatus()
    this.unsubscribeLocaleChange = onLocaleChange(nextLocale => {
      if (this.isDestroying || this.isDestroyed) return
      this.set('uiLocale', nextLocale)
      this.set('menuOptions', { ...this.menuOptions, language: getLocaleDisplayName(nextLocale) })
    })
    this.editorController = new EditorController({
      getClient: () => this.client ?? null,
      getDesktopEditor: () => window.openArcanumDesktop?.editor ?? null,
      setSpriteHudHidden: hidden => {
        this.set('spriteHudHidden', hidden)
        document.body.classList.toggle('oa-sprite-hud-hidden', hidden)
      },
      isSpriteHudHidden: () => this.spriteHudHidden,
      sendBetaCommand: (type, payload) => this.sendBetaCommand(type, payload),
      softReloadApp: () => this.softReloadApp(),
    })
    ;(globalThis as Record<string, unknown>).__OPENARCANUM_WORLDED__ = this.editorController
    this.uiRegistry = new UiExtensionRegistry(() => this.uiExtensionContext)
    ;(globalThis as Record<string, unknown>).OpenArcanumUI = this.uiRegistry
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const updateMenuViewportScale = () => {
        const sidebarRaw = getComputedStyle(document.documentElement).getPropertyValue('--oa-dev-sidebar-width').trim()
        const rightInset = Number.isFinite(parseFloat(sidebarRaw)) ? Math.max(0, Math.ceil(parseFloat(sidebarRaw))) : 0
        const availW = Math.max(320, window.innerWidth - rightInset)
        const availH = Math.max(240, window.innerHeight)
        const scale = Math.max(0.5, Math.min(availW / 800, availH / 600))
        document.documentElement.style.setProperty('--oa-menu-scale', scale.toFixed(4))
        document.documentElement.style.setProperty('--oa-menu-right-inset', `${rightInset}px`)
        document.documentElement.style.setProperty('--oa-menu-bottom-inset', '0px')
      }
      this.onMenuViewportResize = updateMenuViewportScale
      updateMenuViewportScale()
      window.addEventListener('resize', updateMenuViewportScale)
      window.addEventListener('oa:dev-toolbar-layout', updateMenuViewportScale)
      scheduleOnce('afterRender', updateMenuViewportScale)
    }
    if (this.authenticMainMenu) {
      preloadLauncherUiSprites()
      void this.refreshModSummary()
      void this.ensureConvertedPregenCatalogLoaded()
      const win = globalThis as Record<string, unknown>
      if (
        !win.__OPENARCANUM_STARTUP_LOGOS_PLAYED__ &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        win.__OPENARCANUM_STARTUP_LOGOS_PLAYED__ = true
        scheduleOnce('afterRender', () => {
          if (!this.isDestroying && !this.isDestroyed && !this.running && !this.starting) {
            void playRetailMovieTrigger('startup-logos')
          }
        })
      }
    }
  }

  authoredGuiActive = false
  spriteHudHidden = false
  canvasGridEnabled = false
  guiBridge: AuthoritativeGuiBridge | null = null
  uiRegistry: UiExtensionRegistry
  editorController: EditorController

  @computed('running', 'dataStatus', 'betaSnapshot', 'selectedWorldTarget', 'spriteHudHidden', 'canvasGridEnabled')
  get uiExtensionContext(): UiExtensionContext {
    return {
      running: this.running,
      dataStatus: this.dataStatus,
      client: this.client ?? null,
      snapshot: this.betaSnapshot,
      selectedTarget: this.selectedWorldTarget,
      sendBetaCommand: (type, payload) => this.sendBetaCommand(type, payload),
      toggleSpriteHud: () => {
        const next = !this.spriteHudHidden
        this.set('spriteHudHidden', next)
        document.body.classList.toggle('oa-sprite-hud-hidden', next)
      },
      isSpriteHudHidden: () => this.spriteHudHidden,
      toggleCanvasGrid: () => {
        this.set('canvasGridEnabled', !this.canvasGridEnabled)
      },
      isCanvasGridEnabled: () => this.canvasGridEnabled,
      startOrStopGame: async () => {
        if (this.running) await this.quitToLauncher()
        else await this.startGame()
      },
      softReloadApp: () => this.softReloadApp(),
      toggleWorldEditor: async () => {
        if (!this.running) await this.startGame()
        await this.editorController.toggleEditorMode()
      },
      isWorldEditorActive: () => this.editorController.getSnapshot().active,
    }
  }

  softReloading = false

  @action
  async softReloadApp(): Promise<void> {
    if (this.softReloading) return
    this.softReloading = true
    try {
      this.uiRegistry?.closeAllPanels()
      await this.quitToLauncher()
      clearUiSpriteCache()
      const desktop = window.openArcanumDesktop
      if (desktop?.softReload) {
        await desktop.softReload()
      } else {
        window.location.reload()
      }
    } finally {
      this.softReloading = false
    }
  }

  @action
  async quitToLauncher() {
    this.startupAbort?.abort()
    this.removeBeforeUnloadListener()
    if (this.onWindowResize) window.removeEventListener('resize', this.onWindowResize)
    if (this.onMenuViewportResize) {
      window.removeEventListener('resize', this.onMenuViewportResize)
      window.removeEventListener('oa:dev-toolbar-layout', this.onMenuViewportResize)
    }
    this.unsubscribeLocaleChange?.()
    this.unsubscribeLocaleChange = undefined
    if (typeof document !== 'undefined') {
      document.body.classList.remove('oa-sprite-hud-hidden')
      document.querySelector('[data-oa-epilogue-slideshow="true"]')?.remove()
      document.getElementById('oa-player-death-overlay')?.remove()
    }
    this.pendingHeroSelection = null
    this.guiBridge?.dispose()
    this.guiBridge = null
    this.removeInteractionListeners()
    const client = this.client || this.gameEngine?.client
    if (client) {
      if (this.onRuntimeError) client.events.off('Game:Error', this.onRuntimeError)
      client.stop()
    }
    await this.stopLocalServer?.()?.catch(() => {})
    if (!this.isDestroying && !this.isDestroyed) {
      this.setProperties({
        running: false,
        starting: false,
        widgets: [],
        authoredGuiActive: false,
        spriteHudHidden: false,
        error: null,
        shopCartIds: [],
        chargenPointSteps: [],
        chargenFocusTopic: 'race',
        betaChatMessages: [],
        betaSnapshot: null,
      })
    }
  }

  getElement() {
    return this.element
  }
  getManager() {
    return this.client.guiManager
  }

  @action
  refreshDataStatus() {
    this.set('dataStatus', getDataStatus())
  }

  @action
  async startGame() {
    return startGameImpl(this)
  }

  /** Sends the menu hero to the authority. The server validates it and computes
   * every statistic from the original race/gender rules. */
  async commitHeroSelection(hero: SelectedHeroIdentity) {
    return commitHeroSelectionImpl(this, hero)
  }

  @action
  editCreationName(event: Event) {
    this.set('creationName', (event.target as HTMLInputElement).value)
  }

  @action
  selectCreationChoice(event: Event) {
    const id = (event.target as HTMLSelectElement).value,
      choice = this.creationChoices.find(choice => choice.id === id)
    if (!choice || this.creationBusy) return
    this.setProperties({
      creationChoiceId: id,
      creationPortraitId: choice.portraits[0]?.id || '',
      creationAllocation: Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 0])) as CreationBuild['allocation'],
    })
  }

  @action
  selectCreationPortrait(event: Event) {
    this.set('creationPortraitId', (event.target as HTMLSelectElement).value)
  }

  @action
  adjustCreationAttribute(id: AttributeId, delta: number) {
    const row = this.creationAttributes.find(row => row.id === id)
    if (
      !row ||
      (delta === 1 && row.increaseDisabled) ||
      (delta === -1 && row.decreaseDisabled) ||
      ![-1, 1].includes(delta)
    )
      return
    this.set('creationAllocation', { ...this.creationAllocation, [id]: this.creationAllocation[id] + delta })
  }

  @action
  async previewCharacter() {
    return this.submitCreation('preview')
  }

  @action
  async acceptCharacter() {
    return this.submitCreation('create')
  }

  async submitCreation(action: 'preview' | 'create') {
    const build = this.creationBuild
    if (!this.running || !build || (action === 'preview' ? this.creationPreviewDisabled : this.creationAcceptDisabled))
      return
    const request = {}
    this.set('creationPending', request)
    try {
      await (action === 'preview' ? this.client.previewCharacter(build) : this.client.createCharacter(build))
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.creation)
        this.set('creation', { ...this.creation, status: 'rejected', message: errorMessage(error), preview: undefined })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.creationPending === request) this.set('creationPending', null)
    }
  }

  @action
  selectCompanion(event: Event) {
    this.set('selectedCompanionId', (event.target as HTMLSelectElement).value)
  }

  @action
  async refreshCompanions() {
    return refreshCompanionsImpl(this)
  }

  @action
  async orderCompanion(order: CompanionOrder) {
    return orderCompanionImpl(this, order)
  }

  @action
  selectDoor(event: Event) {
    this.setProperties({ selectedDoorId: (event.target as HTMLSelectElement).value, interaction: null })
  }

  @action
  selectCombatTarget(event: Event) {
    this.set('selectedCombatId', (event.target as HTMLSelectElement).value)
  }

  @action
  selectTravelTarget(event: Event) {
    this.set('selectedTravelId', (event.target as HTMLSelectElement).value)
  }

  @action
  async travelToExit() {
    if (!this.running || this.travelDisabled) return
    const request = {},
      targetId = this.selectedTravelId
    this.set('travelPending', request)
    try {
      await this.client.travelToExit(targetId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.travel)
        this.set('travel', { ...this.travel, status: 'rejected', message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.travelPending === request) this.set('travelPending', null)
    }
  }

  @action
  refreshCombat() {
    return this.runCombatCommand('refresh')
  }

  @action
  attackSelectedTarget() {
    return this.runCombatCommand('attack')
  }

  @action
  cancelAttack() {
    return this.runCombatCommand('cancel')
  }

  async runCombatCommand(action: 'refresh' | 'attack' | 'cancel') {
    return runCombatCommandImpl(this, action)
  }

  @action
  async useSelectedDoor() {
    if (!this.selectedDoorId || this.controlsBusy || !this.running) return
    const targetId = this.selectedDoorId
    try {
      await this.client.useTarget(targetId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('interaction', { targetId, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  @action
  selectContainer(event: Event) {
    this.setProperties({ selectedContainerId: (event.target as HTMLSelectElement).value, containerInteraction: null })
  }

  @action
  async inspectSelectedContainer() {
    return inspectSelectedContainerImpl(this)
  }

  @action
  takeContainerItem(itemId: string) {
    return this.runItemTransfer('take', itemId)
  }

  @action
  takeAllContainerItems() {
    return this.runItemTransfer('take-all')
  }

  @action
  putInventoryItem(itemId: string) {
    return this.runItemTransfer('put', itemId)
  }

  @action
  equipItem(itemId: string) {
    return this.runEquipmentCommand('equip', itemId)
  }

  @action
  unequipSlot(slot: EquipmentSlot) {
    return this.runEquipmentCommand('unequip', undefined, slot)
  }

  @action
  toggleCombatMode() {
    return this.runEquipmentCommand('combat-mode')
  }

  @action
  selectItemUseTarget(event: Event) {
    const id = (event.target as HTMLSelectElement).value,
      authority = this.client.authorityState
    const available =
      !!authority &&
      this.inventory?.status === 'ready' &&
      this.inventory.known === true &&
      this.inventory.useTargets?.some(target => target.id === id)
    this.setProperties({
      selectedUseTargetId: available ? id : '',
      selectedUseTargetContext:
        available && authority
          ? {
              client: this.client,
              ownerId: this.inventory?.ownerId,
              scriptEpoch: authority.scriptEpoch,
              mapEpoch: authority.mapEpoch,
              mapId: authority.mapId,
            }
          : null,
    })
  }

  @action
  async useInventoryItem(itemId: string) {
    return useInventoryItemImpl(this, itemId)
  }

  @action closeNewspaper() {
    this.client.closeNewspaper?.()
  }
  @action closeWritten() {
    this.client.closeWritten?.()
  }
  @action previousWrittenPage() {
    this.client.turnWrittenPage?.(-1)
  }
  @action nextWrittenPage() {
    this.client.turnWrittenPage?.(1)
  }

  async runEquipmentCommand(action: 'equip' | 'unequip' | 'combat-mode', itemId?: string, slot?: EquipmentSlot) {
    return runEquipmentCommandImpl(this, action, itemId, slot)
  }

  async runItemTransfer(kind: 'take' | 'take-all' | 'put', itemId?: string) {
    return runItemTransferImpl(this, kind, itemId)
  }

  @action
  selectGroundItem(event: Event) {
    this.set('selectedGroundId', (event.target as HTMLSelectElement).value)
  }

  @action
  pickupGroundItem() {
    return this.runGroundCommand('pickup', this.selectedGroundId)
  }

  goldDropAmount(item: ItemRow): number | null {
    return item.type === 'Gold' &&
      item.prototypeId === 9076 &&
      item.canDrop === true &&
      Number.isInteger(item.quantity) &&
      item.quantity! > 0 &&
      item.quantity! <= 0x7fffffff
      ? item.quantity!
      : null
  }

  validGoldDropAmount(item: ItemRow, text: string): boolean {
    const maximum = this.goldDropAmount(item),
      amount = Number(text)
    return maximum !== null && text.trim() !== '' && Number.isInteger(amount) && amount > 0 && amount <= maximum
  }

  @action
  changeGoldDropAmount(itemId: string, event: Event) {
    if (
      this.transferControlsBusy ||
      !this.inventory?.items.some(item => item.id === itemId && this.goldDropAmount(item) !== null)
    )
      return
    this.set('goldDropAmounts', { ...this.goldDropAmounts, [itemId]: (event.target as HTMLInputElement).value })
  }

  @action
  dropGoldAmount(itemId: string) {
    const item = this.inventory?.items.find(row => row.id === itemId),
      text = this.goldDropAmounts[itemId] ?? String(item?.quantity ?? '')
    if (!item || !this.validGoldDropAmount(item, text)) return
    return this.runGroundCommand('drop', itemId, Number(text))
  }

  @action
  dropInventoryItem(itemId: string) {
    return this.runGroundCommand('drop', itemId)
  }

  async runGroundCommand(action: 'pickup' | 'drop', itemId: string, quantity?: number) {
    return runGroundCommandImpl(this, action, itemId, quantity)
  }

  focusConversation() {
    if (this.isDestroying || this.isDestroyed || !this.running || !this.conversationReady) return
    const content = this.element?.querySelector<HTMLElement>('[data-conversation-content]')
    content?.scrollIntoView({ block: 'nearest' })
    content?.focus({ preventScroll: true })
  }

  focusMerchant() {
    if (this.isDestroying || this.isDestroyed || !this.running || !this.merchantReady) return
    const content = this.element?.querySelector<HTMLElement>('[data-merchant-content]')
    content?.scrollIntoView({ block: 'nearest' })
    content?.focus({ preventScroll: true })
  }

  @action
  selectConversation(event: Event) {
    this.set('selectedConversationId', (event.target as HTMLSelectElement).value)
  }

  @action
  beginConversation() {
    return this.runConversationCommand('begin', this.selectedConversationId)
  }

  @action
  replyConversation(optionId: string) {
    return this.runConversationCommand('reply', optionId)
  }

  async runConversationCommand(action: 'begin' | 'reply', value: string) {
    return runConversationCommandImpl(this, action, value)
  }

  @action
  async closeConversation() {
    return closeConversationImpl(this)
  }

  @action
  async closeMerchant() {
    return closeMerchantImpl(this)
  }

  @action
  async buyMerchant(offerId: string) {
    return buyMerchantImpl(this, offerId)
  }

  @action
  async sellMerchant(offerId: string) {
    return sellMerchantImpl(this, offerId)
  }

  @action
  async openTownmap() {
    if (!this.townmapAvailable) return
    this.set('townmapOpen', true)
    try {
      await this.client.setTownmapOpen?.(true)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.townmapOpen)
        this.set('townmap', { open: true, status: 'rejected', message: errorMessage(error), view: null })
    }
  }

  @action
  closeTownmap() {
    this.setProperties({ townmapOpen: false, townmap: null })
    void this.client.setTownmapOpen?.(false).catch(() => {})
  }

  @action
  async refreshTownmap(id?: number) {
    if (!this.running || !this.townmapOpen || this.checkpointBusy) return
    try {
      await this.client.refreshTownmap?.(id)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.townmapOpen)
        this.set('townmap', { open: true, status: 'rejected', message: errorMessage(error), view: null })
    }
  }

  @action
  async refreshJournal() {
    return refreshJournalImpl(this)
  }

  @action
  async refreshSchematics() {
    if (!this.running || this.journalControlsBusy || !this.client?.refreshSchematics) return
    const request = {}
    this.set('schematicPending', request)
    try {
      await this.client.refreshSchematics()
    } catch (error) {
      if (this.running && !this.isDestroying && !this.isDestroyed)
        this.set('schematics', { status: 'rejected', view: null, message: errorMessage(error) })
    } finally {
      if (this.schematicPending === request) this.set('schematicPending', null)
    }
  }
  @action
  async craftSchematic(id: number) {
    return craftSchematicImpl(this, id)
  }

  @action
  async refreshCharacter() {
    return refreshCharacterImpl(this)
  }

  @action
  async increaseAttribute(statId: string) {
    return increaseAttributeImpl(this, statId)
  }

  @action
  async increaseSkill(skillId: string) {
    return increaseSkillImpl(this, skillId)
  }

  @action
  async learnDiscipline(disciplineId: string) {
    return learnDisciplineImpl(this, disciplineId)
  }

  @action
  saveCheckpoint() {
    return this.runCheckpoint('save')
  }

  @action
  loadCheckpoint() {
    return this.runCheckpoint('load')
  }

  @action
  toggleInteractionPanels() {
    if (
      this.isDestroying ||
      this.isDestroyed ||
      !this.running ||
      !this.interactionStackAvailable ||
      this.interactionPanelsToggleDisabled
    )
      return
    this.set('interactionPanelsCollapsed', !this.interactionPanelsCollapsed)
  }

  @action
  changeMovementMode(event: Event) {
    if (this.movementModeDisabled || !this.client.setMovementMode) return
    const value = (event.target as HTMLSelectElement).value
    if (value !== 'walk' && value !== 'run') return
    try {
      this.client.setMovementMode(value)
    } catch (error) {
      this.set('movementModeError', errorMessage(error))
    }
  }

  @action
  async togglePause() {
    if (!this.running || !this.pauseSupported || this.pauseControlsBusy) return
    const paused = !this.pause?.paused
    this.set('pause', {
      ...this.pause,
      status: 'pending',
      message: paused ? 'Pausing local game…' : 'Resuming local game…',
    })
    try {
      await this.client.setPaused(paused)
      // The client publishes completed state only after its ACK and matching
      // snapshot. The component never derives server state from button intent.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('pause', { ...this.pause, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  async runCheckpoint(action: 'save' | 'load') {
    return runCheckpointImpl(this, action)
  }

  removeInteractionListeners() {
    return removeInteractionListenersImpl(this)
  }

  removeBeforeUnloadListener() {
    if (this.onBeforeUnload) window.removeEventListener('beforeunload', this.onBeforeUnload)
    this.onBeforeUnload = undefined
  }

  betaSnapshot: GameplaySnapshot | null = null
  latestAudioCue: BetaAudioCueEvent | null = null
  latestEpilogue: BetaEpilogueSnapshot | null = null
  selectedWorldTarget: BetaWorldTargetInfo | null = null
  betaChatMessages: readonly {
    readonly id: string
    readonly senderName: string
    readonly channel: string
    readonly text: string
  }[] = []
  betaSaveSlots: readonly { readonly slot: string; readonly savedAt: string }[] = []
  coopMaxPlayers = 4
  coopPort = 7777
  coopPassword = ''
  remoteServerUrl = 'http://127.0.0.1:7777'
  remoteDisplayName = 'Traveler'
  remotePassword = ''
  remoteAsObserver = false
  masterServerUrl = 'http://127.0.0.1:8788'
  masterServers: readonly OpenArcanumDirectoryServer[] = []
  masterLoading = false
  masterStatus = ''
  masterUsername = ''
  masterPassword = ''
  masterAccount: MasterAccountSummary | null = null
  masterAccessToken: string | null = null
  pendingRemoteSession:
    | {
        protocolVersion: number
        url: string
        role: 'player' | 'observer'
        displayName: string
        password?: string
        masterTicket?: string
        remote: true
      }
    | undefined = undefined

  @action editMasterServerUrl(event: Event) {
    this.set('masterServerUrl', (event.target as HTMLInputElement).value)
  }

  @action editMasterUsername(event: Event) {
    this.set('masterUsername', (event.target as HTMLInputElement).value)
  }

  @action editMasterPassword(event: Event) {
    this.set('masterPassword', (event.target as HTMLInputElement).value)
  }

  @action async refreshMasterDirectory() {
    this.set('masterLoading', true)
    this.set('masterStatus', 'Querying master server...')
    try {
      const client = new MasterServerClient(this.masterServerUrl, {
        accessToken: () => this.masterAccessToken,
      })
      const snapshot = await client.directory()
      this.set('masterServers', snapshot.servers)
      this.set(
        'masterStatus',
        snapshot.servers.length === 0
          ? 'No active OpenArcanum servers listed.'
          : `Found ${snapshot.servers.length} server${snapshot.servers.length === 1 ? '' : 's'}.`,
      )
    } catch (error) {
      this.set('masterServers', [])
      this.set('masterStatus', error instanceof Error ? error.message : String(error))
    } finally {
      this.set('masterLoading', false)
    }
  }

  @action async signInMasterServer() {
    this.set('masterLoading', true)
    this.set('masterStatus', 'Signing in...')
    try {
      const client = new MasterServerClient(this.masterServerUrl)
      const session = await client.login({
        username: this.masterUsername.trim(),
        password: this.masterPassword,
      })
      this.set('masterAccessToken', session.accessToken)
      this.set('masterAccount', session.account)
      this.set('remoteDisplayName', session.account.displayName)
      this.set('masterPassword', '')
      this.set('masterStatus', `Signed in as ${session.account.displayName}.`)
    } catch (error) {
      this.set('masterStatus', error instanceof Error ? error.message : String(error))
    } finally {
      this.set('masterLoading', false)
    }
  }

  @action async registerMasterServer() {
    this.set('masterLoading', true)
    this.set('masterStatus', 'Creating account...')
    try {
      const client = new MasterServerClient(this.masterServerUrl)
      const username = this.masterUsername.trim()
      const displayName = this.remoteDisplayName.trim() || username
      const session = await client.register({
        username,
        password: this.masterPassword,
        displayName,
      })
      this.set('masterAccessToken', session.accessToken)
      this.set('masterAccount', session.account)
      this.set('remoteDisplayName', session.account.displayName)
      this.set('masterPassword', '')
      this.set('masterStatus', `Registered and signed in as ${session.account.displayName}.`)
    } catch (error) {
      this.set('masterStatus', error instanceof Error ? error.message : String(error))
    } finally {
      this.set('masterLoading', false)
    }
  }

  @action signOutMasterServer() {
    this.set('masterAccessToken', null)
    this.set('masterAccount', null)
    this.set('masterStatus', 'Signed out.')
  }

  @action async joinMasterServer(server: OpenArcanumDirectoryServer) {
    if (!server.compatible) {
      this.set(
        'error',
        `Server "${server.name}" uses protocol v${server.protocolVersion} (client expects v${AUTHORITY_PROTOCOL_VERSION}).`,
      )
      return
    }
    let masterTicket: string | undefined
    if (server.ticketsRequired || this.masterAccessToken) {
      if (!this.masterAccessToken) {
        this.set('masterStatus', `Server "${server.name}" requires signing in to the master server first.`)
        return
      }
      try {
        const client = new MasterServerClient(this.masterServerUrl, {
          accessToken: () => this.masterAccessToken,
        })
        const minted = await client.mintTicket({ serverId: server.id })
        masterTicket = minted.ticket
      } catch (error) {
        this.set('masterStatus', error instanceof Error ? error.message : String(error))
        return
      }
    }
    this.set('remoteServerUrl', server.endpoint)
    const validated = validateLobbyConfig({
      mode: 'join',
      serverUrl: server.endpoint,
      displayName: this.remoteDisplayName,
      password: this.remotePassword,
      asObserver: this.remoteAsObserver,
    })
    if (!validated.ok) {
      this.set('error', validated.message)
      return
    }
    this.pendingRemoteSession = {
      protocolVersion: AUTHORITY_PROTOCOL_VERSION,
      url: validated.config.serverUrl,
      role: validated.config.asObserver ? 'observer' : 'player',
      displayName: validated.config.displayName,
      ...(validated.config.password ? { password: validated.config.password } : {}),
      ...(masterTicket ? { masterTicket } : {}),
      remote: true,
    }
    try {
      return await this.startGame()
    } finally {
      this.pendingRemoteSession = undefined
    }
  }

  @action editRemoteServerUrl(event: Event) {
    this.set('remoteServerUrl', (event.target as HTMLInputElement).value)
  }

  @action editRemoteDisplayName(event: Event) {
    this.set('remoteDisplayName', (event.target as HTMLInputElement).value)
  }

  @action editRemotePassword(event: Event) {
    this.set('remotePassword', (event.target as HTMLInputElement).value)
  }

  @action toggleRemoteObserver(event: Event) {
    this.set('remoteAsObserver', (event.target as HTMLInputElement).checked)
  }

  @action async joinRemoteCoop() {
    const validated = validateLobbyConfig({
      mode: 'join',
      serverUrl: this.remoteServerUrl,
      displayName: this.remoteDisplayName,
      password: this.remotePassword,
      asObserver: this.remoteAsObserver,
    })
    if (!validated.ok) {
      this.set('error', validated.message)
      return
    }
    this.pendingRemoteSession = {
      protocolVersion: AUTHORITY_PROTOCOL_VERSION,
      url: validated.config.serverUrl,
      role: validated.config.asObserver ? 'observer' : 'player',
      displayName: validated.config.displayName,
      ...(validated.config.password ? { password: validated.config.password } : {}),
      remote: true,
    }
    try {
      return await this.startGame()
    } finally {
      this.pendingRemoteSession = undefined
    }
  }

  @action editCoopMaxPlayers(event: Event) {
    const value = Number((event.target as HTMLInputElement).value)
    if (Number.isSafeInteger(value) && value >= 2 && value <= 32) this.set('coopMaxPlayers', value)
  }

  @action editCoopPort(event: Event) {
    const value = Number((event.target as HTMLInputElement).value)
    if (Number.isSafeInteger(value) && value >= 1024 && value <= 65535) this.set('coopPort', value)
  }

  @action editCoopPassword(event: Event) {
    this.set('coopPassword', (event.target as HTMLInputElement).value)
  }

  @action async startCoopHost() {
    return this.startGameWithHostOptions({
      bindHost: '0.0.0.0',
      port: this.coopPort,
      maxPlayers: this.coopMaxPlayers,
      serverName: 'OpenArcanum Co-op',
      ...(this.coopPassword ? { password: this.coopPassword } : {}),
    })
  }

  @action async sendBetaCommand(type: string, payload: Record<string, unknown> = {}) {
    const authority = (
      this.client as unknown as {
        authority?: {
          actorId?: string
          command?: (
            actorId: string,
            type: string,
            payload: Record<string, unknown>,
          ) => Promise<Record<string, unknown>>
        }
      } | null
    )?.authority
    if (!authority?.command) return undefined
    const actorId = authority.actorId ?? '0'
    const reply = await authority.command(actorId, type, payload)
    const result = reply?.result as
      | {
          snapshot?: unknown
          slots?: readonly { readonly slot: string; readonly savedAt: string }[]
          message?: {
            readonly id: string
            readonly senderName: string
            readonly channel: string
            readonly text: string
          }
        }
      | undefined
    if (result?.snapshot && !this.isDestroying && !this.isDestroyed) {
      const snap = result.snapshot as GameplaySnapshot
      this.set('betaSnapshot', snap)
      this.guiBridge?.applyBetaSnapshot(snap)
    }
    if (result?.slots && !this.isDestroying && !this.isDestroyed) {
      this.set('betaSaveSlots', result.slots)
      this.guiBridge?.notifySaveSlotsUpdated()
    }
    if (result?.message && !this.isDestroying && !this.isDestroyed) {
      this.set('betaChatMessages', [...this.betaChatMessages.slice(-49), result.message])
      this.guiBridge?.onChat(result.message)
    }
    return reply
  }

  @action sendBetaChat(channel: 'party' | 'global', text: string) {
    return this.sendBetaCommand('chat', { channel, text })
  }

  @action async saveBetaSlot(slot: string) {
    await this.sendBetaCommand('save', { slot })
    return this.sendBetaCommand('list-saves')
  }

  @action loadBetaSlot(slot: string) {
    return this.sendBetaCommand('load', { slot })
  }

  @action async deleteBetaSlot(slot: string) {
    await this.sendBetaCommand('delete-save', { slot })
    return this.sendBetaCommand('list-saves')
  }

  pendingHostOptions: import('../../../../ember-electron/local-server.cjs').ListenHostOptions | undefined = undefined

  async startGameWithHostOptions(
    hostOptions?: import('../../../../ember-electron/local-server.cjs').ListenHostOptions,
  ) {
    this.pendingHostOptions = hostOptions
    try {
      return await this.startGame()
    } finally {
      this.pendingHostOptions = undefined
    }
  }

  willDestroyElement() {
    this.uiRegistry?.dispose()
    ;(globalThis as { OpenArcanumUI?: unknown }).OpenArcanumUI = undefined
    document.body.classList.remove('oa-sprite-hud-hidden')
    this.startupAbort?.abort()
    this.removeBeforeUnloadListener()
    if (this.onWindowResize) window.removeEventListener('resize', this.onWindowResize)
    if (this.onMenuViewportResize) {
      window.removeEventListener('resize', this.onMenuViewportResize)
      window.removeEventListener('oa:dev-toolbar-layout', this.onMenuViewportResize)
    }
    this.unsubscribeLocaleChange?.()
    this.unsubscribeLocaleChange = undefined
    const client = this.client || this.gameEngine?.client
    this.removeInteractionListeners()
    if (client) {
      if (this.onRuntimeError) client.events.off('Game:Error', this.onRuntimeError)
      client.stop()
    }
    this.stopLocalServer?.()?.catch(error => console.error('Local server shutdown failed', error))
    return super.willDestroyElement()
  }
}

setComponentTemplate(template, GameRender)
export default GameRender
