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
import { getAGate, getDataStatus, getDesktopBridge, loadGuiStylesheet } from 'open-arcanum/lib/runtime'
import {
  AUTHORITY_PROTOCOL_VERSION,
  MasterServerClient,
  validateLobbyConfig,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaGameplaySnapshot,
  type BetaWorldTargetInfo,
  type MasterAccountSummary,
  type OpenArcanumDirectoryServer,
} from '@openarcanum/agate/browser'
import { AuthoritativeGuiBridge, type SelectedHeroIdentity } from '../../../lib/authoritative-gui-bridge'
import { preloadLauncherUiSprites } from '../../../lib/ui-sprite-cache'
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

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const EQUIPMENT_LABELS: Record<EquipmentSlot, string> = {
  helmet: 'Helmet',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
  medallion: 'Medallion',
  weapon: 'Weapon',
  shield: 'Shield',
  torso: 'Body armor',
  gauntlets: 'Gauntlets',
  boots: 'Boots',
}
const BASIC_TRAINING_LABELS = ['Untrained', 'Apprentice', 'Expert', 'Master'] as const
const transferableItem = isPrivateItemTransferable
/** Display-only preview of the statistics the authority will compute from the
 * original race/gender/background rules (the server never trusts it). */
function heroPreviewStats(race: string, gender: string, backgroundId = 'none') {
  const index = creationRaceIndex(race) ?? 0
  const sex: 0 | 1 = gender === 'Female' && creationGenderAllowed(index, 0) ? 0 : 1
  const base = originalStartingAttributes(index, sex)
  const bg =
    CHARACTER_BACKGROUNDS.find(b => b.id === backgroundId && isBackgroundEligible(b, index, sex)) ??
    CHARACTER_BACKGROUNDS[0]!
  const a = { ...base }
  for (const [k, delta] of Object.entries(bg.attributeDeltas)) {
    if (typeof delta === 'number' && k in a) {
      const key = k as AttributeId
      a[key] = Math.max(1, Math.min(24, a[key] + delta))
    }
  }
  const d = deriveCreatedStats(a, 1)
  const baseApt = index === 1 ? -16 : index === 2 ? 15 : index === 3 ? 5 : 0
  const aptitude = Math.max(-100, Math.min(100, baseApt + bg.aptitudeDelta))
  const gold = startingGoldForBackground(bg)
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value))
  return {
    st: a.strength,
    cn: a.constitution,
    dx: a.dexterity,
    be: a.beauty,
    inStat: a.intelligence,
    wp: a.willpower,
    pe: a.perception,
    ch: a.charisma,
    carryWeight: d.carryWeight,
    dmgBonus: signed(d.damageBonus),
    acAdj: d.armorClassAdjustment,
    speed: d.speed,
    healRate: d.healRate,
    poisonRec: d.poisonRecovery,
    reactMod: signed(d.reactionModifier + bg.reactionDelta),
    gold,
    aptitude: signed(aptitude),
  }
}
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
  mainMenuView: 'main' | 'single' | 'newgame' | 'chargen' | 'pregen' | 'multiplayer' | 'options' | 'credits' = 'main'
  menuOptionsTab: 'game' | 'video' | 'sound' = 'game'
  menuOptions = {
    module: 'Arcanum',
    difficulty: 'Moderate',
    violenceFilter: 'Off',
    defaultCombatMode: 'Real Time',
    autoAttack: 'On',
    autoSwitchWeapons: 'Off',
    alwaysRun: 'Off',
    followerSkills: 'On',
    brightness: '50%',
    objectLighting: 'On',
    shadows: 'On',
    showFps: 'Off',
    masterVol: '100%',
    musicVol: '80%',
    sfxVol: '100%',
    voiceVol: '100%',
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
  @computed('menuOptionsTab') get menuOptionsTitle() {
    return this.menuOptionsTab === 'video'
      ? 'Video Options'
      : this.menuOptionsTab === 'sound'
        ? 'Sound Options'
        : 'Game Options'
  }
  @action setMenuOptionsTab(tab: 'game' | 'video' | 'sound') {
    this.set('menuOptionsTab', tab)
  }
  @action cycleMenuOption(key: keyof GameRender['menuOptions'], dir: number) {
    const lists: Partial<Record<keyof GameRender['menuOptions'], readonly string[]>> = {
      difficulty: ['Easy', 'Moderate', 'Hard'],
      violenceFilter: ['Off', 'On'],
      defaultCombatMode: ['Real Time', 'Turn-Based', 'Fast Turn-Based'],
      autoAttack: ['On', 'Off'],
      autoSwitchWeapons: ['Off', 'On'],
      alwaysRun: ['Off', 'On'],
      followerSkills: ['On', 'Off'],
      brightness: ['20%', '40%', '50%', '60%', '80%', '100%'],
      objectLighting: ['On', 'Off'],
      shadows: ['On', 'Off'],
      showFps: ['Off', 'On'],
      masterVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      musicVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      sfxVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
      voiceVol: ['0%', '20%', '40%', '60%', '80%', '100%'],
    }
    const vals = lists[key]
    if (!vals) return
    const cur = this.menuOptions[key]
    const next = vals[(vals.indexOf(cur) + dir + vals.length) % vals.length]!
    this.set('menuOptions', { ...this.menuOptions, [key]: next })
  }
  heroName = 'Living One'
  heroRace = 'Human'
  heroGender = 'Male'
  heroAge = 20
  heroPortrait = 'hum1'
  heroBackgroundId = 'none'
  chargenFocusTopic: 'race' | 'background' | 'shop' = 'race'
  shopCartIds: string[] = []
  readonly heroBackgrounds = CHARACTER_BACKGROUNDS.map(bg => ({
    id: bg.id,
    name: bg.id === 'none' ? 'No significant background' : bg.name,
    desc: bg.description,
    raw: bg,
  }))
  readonly heroRaces = [
    {
      id: 'Human',
      icon: 'asset://gui/sprites/racehumanicon.png',
      age: 25,
      st: 8,
      cn: 8,
      dx: 8,
      be: 8,
      inStat: 8,
      wp: 8,
      pe: 8,
      ch: 8,
      desc: 'Humans have no special modifiers to their stats and abilities. Humans are the most populous and distributed race by far, having numerous cities and kingdoms throughout the world. They are not inherently predisposed towards magick or technology, but they are the front-runners in the latest technological race.',
    },
    {
      id: 'Dwarf',
      icon: 'asset://gui/sprites/racedwarficon.png',
      age: 75,
      st: 9,
      cn: 9,
      dx: 7,
      be: 8,
      inStat: 8,
      wp: 8,
      pe: 8,
      ch: 7,
      desc: 'Dwarves gain +1 Strength and +1 Constitution, along with a natural bonus to all technological disciplines, though they suffer -1 Dexterity, -1 Charisma, and double fatigue costs when casting magickal spells.',
    },
    {
      id: 'Elf',
      icon: 'asset://gui/sprites/raceelficon.png',
      age: 120,
      st: 7,
      cn: 6,
      dx: 9,
      be: 9,
      inStat: 8,
      wp: 9,
      pe: 8,
      ch: 8,
      desc: 'Elves are graceful and attuned to ancient magick (+1 DX, +1 BE, +1 WP, +15% Magickal Aptitude), though lighter of frame (-1 ST, -2 CN) and less adept with steam-age machinery.',
    },
    {
      id: 'Half-Elf',
      icon: 'asset://gui/sprites/racehelficon.png',
      age: 40,
      st: 8,
      cn: 7,
      dx: 9,
      be: 9,
      inStat: 8,
      wp: 8,
      pe: 8,
      ch: 8,
      desc: 'Half-Elves inherit elven agility and beauty (+1 DX, +1 BE, +5% Magickal Aptitude) with only a slight penalty to Constitution (-1 CN).',
    },
    {
      id: 'Gnome',
      icon: 'asset://gui/sprites/racegnomeicon.png',
      age: 65,
      st: 8,
      cn: 6,
      dx: 8,
      be: 8,
      inStat: 8,
      wp: 10,
      pe: 8,
      ch: 8,
      desc: 'Gnomes possess keen willpower (+2 WP) and sharp mercantile instincts (+2 Haggle), offset by a smaller stature (-2 CN).',
    },
    {
      id: 'Halfling',
      icon: 'asset://gui/sprites/racehalflingicon.png',
      age: 50,
      st: 5,
      cn: 8,
      dx: 10,
      be: 8,
      inStat: 8,
      wp: 8,
      pe: 8,
      ch: 8,
      desc: 'Halflings are nimble (+2 DX) and naturally gifted in stealth and evasion (+2 Prowling, +2 Dodge), though considerably less strong (-3 ST).',
    },
    {
      id: 'Half-Orc',
      icon: 'asset://gui/sprites/racehorcicon.png',
      age: 22,
      st: 9,
      cn: 9,
      dx: 8,
      be: 6,
      inStat: 8,
      wp: 8,
      pe: 8,
      ch: 6,
      desc: 'Half-Orcs are formidable warriors (+1 ST, +1 CN, +2 Melee, +2 Dodge), but face prejudice in polite society (-2 BE, -2 CH).',
    },
    {
      id: 'Half-Ogre',
      icon: 'asset://gui/sprites/racehogreicon.png',
      age: 28,
      st: 12,
      cn: 8,
      dx: 8,
      be: 7,
      inStat: 4,
      wp: 8,
      pe: 8,
      ch: 8,
      desc: 'Half-Ogres tower over other folk with immense physical might (+4 ST), tempered by slower book-learning (-4 IN, -1 BE).',
    },
  ] as const
  readonly heroPortraits = [
    {
      id: 'hum1',
      label: 'Human M 1',
      races: ['Human', 'Half-Elf'],
      gender: 'Male',
      url: 'asset://gui/portraits/hum1.png',
    },
    {
      id: 'hum2',
      label: 'Human M 2',
      races: ['Human', 'Half-Elf'],
      gender: 'Male',
      url: 'asset://gui/portraits/hum2.png',
    },
    {
      id: 'huf1',
      label: 'Human F 1',
      races: ['Human', 'Half-Elf', 'Half-Orc'],
      gender: 'Female',
      url: 'asset://gui/portraits/huf1.png',
    },
    {
      id: 'elf1',
      label: 'Elf F 1',
      races: ['Elf', 'Half-Elf'],
      gender: 'Female',
      url: 'asset://gui/portraits/elf1.png',
    },
    { id: 'elm1', label: 'Elf M 1', races: ['Elf', 'Half-Elf'], gender: 'Male', url: 'asset://gui/portraits/elm1.png' },
    { id: 'dwm1', label: 'Dwarf M 1', races: ['Dwarf'], gender: 'Male', url: 'asset://gui/portraits/dwm1.png' },
    { id: 'gnm1', label: 'Gnome M 1', races: ['Gnome'], gender: 'Male', url: 'asset://gui/portraits/gnm1.png' },
    { id: 'ham1', label: 'Halfling M 1', races: ['Halfling'], gender: 'Male', url: 'asset://gui/portraits/ham1.png' },
    { id: 'hom1', label: 'Half-Orc M 1', races: ['Half-Orc'], gender: 'Male', url: 'asset://gui/portraits/hom1.png' },
    { id: 'hgm1', label: 'Half-Ogre M 1', races: ['Half-Ogre'], gender: 'Male', url: 'asset://gui/portraits/hgm1.png' },
  ] as const
  selectedPregenIndex = 0
  readonly pregenHeroes: readonly (SelectedHeroIdentity & {
    readonly title: string
    readonly bio: string
  })[] = [
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitBase: 'ham1',
      backgroundId: 'none',
      title: 'Merwin Tumblebrook',
      bio: 'Merwin Tumblebrook was raised in a small halfling town, where he showed a proficiency in various technological disciplines, but was also prone to random acts of theft and pilfery. Although not an evil child, his dresser was often full of the ill-gotten possessions of his friends and neighbors.\n\nMerwin has boarded the IFS Zephyr en route to Tarant, where he is enrolled in the spring semester at the Westrel Military Academy for Promising Young Men. Needless to say, he is less than exuberant over the whole affair.',
    },
    {
      name: 'Clarissa Shalmo',
      race: 'Human',
      gender: 'Female',
      age: 26,
      portraitBase: 'huf1',
      backgroundId: 'none',
      title: 'Arcane Scholar',
      bio: 'Born to a prestigious Tarantian family of mages, Clarissa Shalmo excelled in Conveyance and Force magick from an early age. Disillusioned by the rigid politics of the Magickal Guilds, she set out to study ancient Elven ruins across Arcanum.\n\nShe booked passage aboard the IFS Zephyr hoping to meet fellow scholars in Tarant before journeying north toward the Glimmering Forest.',
    },
    {
      name: 'Garret Ironhand',
      race: 'Dwarf',
      gender: 'Male',
      age: 78,
      portraitBase: 'dwm1',
      backgroundId: 'none',
      title: 'Master Gunsmith',
      bio: 'A veteran engineer from the Wheel Clan, Garret Ironhand dedicated decades to perfecting repeating firearms and steam-forged armor. Distrustful of magick and its unpredictable distortions, he relies exclusively on precision steel and black powder.\n\nHe boarded the IFS Zephyr to deliver a prototype schematics folio to the Industrial Council in Tarant.',
    },
    {
      name: 'Stennar',
      race: 'Half-Orc',
      gender: 'Male',
      age: 24,
      portraitBase: 'hom1',
      backgroundId: 'none',
      title: 'Pit Brawler',
      bio: 'Raised in the rough boilermaker slums of Tarant, Stennar learned early that strength and grit settle arguments faster than polite words. Though often met with suspicion by high society, he values loyalty above coin.\n\nAfter a short stint as a caravan guard in Caladon, he boarded the IFS Zephyr looking for honest mercenary work.',
    },
  ]

  @computed('selectedPregenIndex')
  get currentPregenHero() {
    const hero = this.pregenHeroes[this.selectedPregenIndex] ?? this.pregenHeroes[0]!
    return { ...hero, ...heroPreviewStats(hero.race, hero.gender, hero.backgroundId) }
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
  @computed('mainMenuView') get isMainMenuMultiplayer() {
    return this.mainMenuView === 'multiplayer'
  }
  @computed('mainMenuView') get isMainMenuOptions() {
    return this.mainMenuView === 'options'
  }
  @computed('mainMenuView') get isMainMenuCredits() {
    return this.mainMenuView === 'credits'
  }
  @computed('heroPortrait') get heroPortraitBigUrl() {
    return `asset://gui/portraits/${this.heroPortrait}_b.png`
  }
  @computed('heroRace', 'heroGender', 'heroBackgroundId')
  get heroInitialStats() {
    return heroPreviewStats(this.heroRace, this.heroGender, this.heroBackgroundId)
  }
  @computed('chargenFocusTopic')
  get isChargenShopOpen() {
    return this.chargenFocusTopic === 'shop'
  }
  @computed('chargenFocusTopic')
  get heroLoreHeading() {
    return this.chargenFocusTopic === 'shop'
      ? 'Starting Equipment Shop'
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
    const maxWeight = Math.max(100, (this.heroInitialStats.st ?? 8) * 50)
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

  private syncChargenEligibility(nextRace: string, nextGender: string) {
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
  }

  @action setMainMenuView(
    view: 'main' | 'single' | 'newgame' | 'chargen' | 'pregen' | 'multiplayer' | 'options' | 'credits',
  ) {
    this.set('mainMenuView', view)
  }
  @action toggleChargenShop() {
    this.set('chargenFocusTopic', this.chargenFocusTopic === 'shop' ? 'race' : 'shop')
  }
  @action addChargenShopItem(itemId: string) {
    const item = STARTING_SHOP_CATALOG.find(i => i.itemId === itemId)
    if (!item) return
    const count = this.shopCartIds.filter(id => id === itemId).length
    if (!item.stackable && count >= 1) return
    const maxWeight = Math.max(100, (this.heroInitialStats.st ?? 8) * 50)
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
    if (this.chargenFocusTopic !== 'shop') this.set('chargenFocusTopic', 'background')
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
    this.uiRegistry = new UiExtensionRegistry(() => this.uiExtensionContext)
    ;(globalThis as Record<string, unknown>).OpenArcanumUI = this.uiRegistry
    if (this.authenticMainMenu) {
      preloadLauncherUiSprites()
    }
  }

  authoredGuiActive = false
  spriteHudHidden = false
  canvasGridEnabled = false
  guiBridge: AuthoritativeGuiBridge | null = null
  uiRegistry: UiExtensionRegistry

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
    }
  }

  @action
  async quitToLauncher() {
    this.startupAbort?.abort()
    this.removeBeforeUnloadListener()
    if (this.onWindowResize) window.removeEventListener('resize', this.onWindowResize)
    document.body.classList.remove('oa-sprite-hud-hidden')
    this.pendingHeroSelection = null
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
    if (this.starting || this.running || !this.dataStatus.ready) return
    this.setProperties({ starting: true, error: null, interactionPanelsCollapsed: false })
    this.removeBeforeUnloadListener()
    const startupAbort = (this.startupAbort = new AbortController())
    this.onBeforeUnload = () => {
      startupAbort.abort()
      // Close the replica before navigation invalidates its local host lease.
      // Ember element teardown may run after that host has already exited.
      const client = this.gameEngine?.client || this.client
      client?.stop()
    }
    window.addEventListener('beforeunload', this.onBeforeUnload)
    const desktop = getDesktopBridge()
    const requestId = crypto.randomUUID()
    this.stopLocalServer = () => desktop?.stopLocalServer?.(requestId)
    try {
      const runtime = getAGate()
      if (!runtime) throw new Error('The desktop game runtime is unavailable')
      const ownedModule = this.dataStatus.ownedModule === true
      const alphaWorld = this.dataStatus.alphaWorld === true
      const oamodModule = this.dataStatus.oamodModule === true
      const hasGuiSprites =
        !ownedModule &&
        !alphaWorld &&
        (desktop?.assets
          ? Boolean(await desktop.assets.exists('gui/gui-images.json'))
          : desktop?.config?.authoredGui !== false)
      const hasLegacyGuiCss =
        hasGuiSprites && (desktop?.assets ? Boolean(await desktop.assets.exists('gui/gui-images.css')) : !oamodModule)
      const authoredGui = hasGuiSprites
      const widgets = authoredGui ? await this.store.query('gui-widget', { filter: { type: 'window' } }) : []
      const canvas = this.element?.querySelector('canvas')
      if (!canvas) throw new Error('The game canvas is unavailable')
      if (hasLegacyGuiCss) await loadGuiStylesheet(runtime.getAppUrl('gui/gui-images.css'))
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) return
      const remoteSession = this.pendingRemoteSession
      this.pendingRemoteSession = undefined
      let authoritySession: LocalAuthoritySession | RemoteAuthoritySession
      if (remoteSession) {
        this.stopLocalServer = undefined
        authoritySession = remoteSession
      } else {
        if (!desktop?.startLocalServer) throw new Error('The desktop local server bridge is unavailable')
        const hostOptions = this.pendingHostOptions
        this.pendingHostOptions = undefined
        authoritySession = await desktop.startLocalServer(requestId, hostOptions)
      }
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) {
        await this.stopLocalServer?.()
        return
      }
      this.gameEngine = runtime.createEngine()
      this.client = await this.gameEngine.createClient(canvas, {
        standaloneMode: true,
        ...(!authoredGui ? { authoredGui: false as const } : {}),
        ...(alphaWorld || (oamodModule && !ownedModule) ? { regionalGroundAtlases: true as const } : {}),
        ...(ownedModule
          ? {
              moduleId: this.potionExpedition
                ? 'potion-expedition'
                : this.dataStatus.moduleId === 'perception-workshop'
                  ? 'perception-workshop'
                  : this.dataStatus.moduleId === 'combat-workshop'
                    ? 'combat-workshop'
                    : this.dataStatus.moduleId === 'travel-workshop'
                      ? 'travel-workshop'
                      : this.dataStatus.moduleId === 'creation-workshop'
                        ? 'creation-workshop'
                        : 'inventory-workshop',
            }
          : {}),
        mapId: this.dataStatus.mapId,
        authoritySession,
        scriptManifestPath: desktop?.config.scriptManifestPath,
        signal: startupAbort.signal,
      })
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) {
        this.client.stop()
        await this.stopLocalServer?.()
        return
      }
      const heroSelection = this.pendingHeroSelection
      this.pendingHeroSelection = null
      if (heroSelection && !remoteSession) {
        // The world is ready but the HUD is not yet attached: commit the hero
        // on the authority before the first frame the player can act in.
        await this.commitHeroSelection(heroSelection)
        if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) {
          this.client.stop()
          await this.stopLocalServer?.()
          return
        }
      }
      this.onRuntimeError = error => {
        this.removeBeforeUnloadListener()
        this.removeInteractionListeners()
        if (!this.isDestroying && !this.isDestroyed) this.setProperties({ error: errorMessage(error), running: false })
        desktop?.stopLocalServer(requestId).catch(error => console.error('Local server shutdown failed', error))
      }
      this.client.events.on('Game:Error', this.onRuntimeError)
      this.onInteractionsUpdated = doors => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('doors', doors || [])
        if (!this.doors.some(door => door.id === this.selectedDoorId))
          this.set('selectedDoorId', this.doors[0]?.id || '')
      }
      this.onInteractionUpdated = interaction => {
        if (this.isDestroying || this.isDestroyed) return
        if (!interaction) {
          this.setProperties({ interaction: null, containerInteraction: null })
          return
        }
        if (interaction.kind === 'container' || interaction.kind === 'corpse') {
          const nextContainer = {
            ...interaction,
            ...(interaction.items
              ? {
                  items: interaction.items.map(item => ({
                    ...item,
                    ...(item.ammunition ? { ammunition: { ...item.ammunition } } : {}),
                    ...(item.transfer ? { transfer: { ...item.transfer } } : {}),
                  })),
                }
              : {}),
          }
          this.setProperties({
            interaction: null,
            containerInteraction: nextContainer,
            selectedContainerId: interaction.targetId,
          })
          this.guiBridge?.applyContainerInteraction(nextContainer)
        } else if (interaction.kind === 'ground' || interaction.kind === 'conversation') {
          this.setProperties({ interaction: null, containerInteraction: null })
          this.guiBridge?.applyContainerInteraction(null)
        } else {
          this.setProperties({
            interaction,
            ...(interaction.kind === 'script' ? {} : { selectedDoorId: interaction.targetId }),
            containerInteraction: null,
          })
          this.guiBridge?.applyContainerInteraction(null)
        }
      }
      this.onContainersUpdated = containers => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('containers', containers || [])
        if (!this.containers.some(container => container.id === this.selectedContainerId)) {
          this.setProperties({ selectedContainerId: this.containers[0]?.id || '', containerInteraction: null })
        }
      }
      this.client.events.on('World:InteractionsUpdated', this.onInteractionsUpdated)
      this.client.events.on('Player:InteractionUpdated', this.onInteractionUpdated)
      this.onScriptMessage = message => {
        if (!this.isDestroying && !this.isDestroyed) this.set('scriptMessage', message)
      }
      this.client.events.on('Player:ScriptMessage', this.onScriptMessage)
      this.onNewspaperUpdated = reading => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('newspaperReading', reading)
          if (this.authoredGuiActive && reading) {
            const title =
              reading.document.headline?.text ||
              (reading.document.edition === 'vendigroth' ? 'Vendigroth Daily' : 'The Tarantian')
            const body = reading.document.paragraphs.map(p => p.text).join('\n\n')
            if (body) {
              this.guiBridge?.openWrittenDocument({ title, kind: 'newspaper', pages: [body] })
            }
          }
        }
      }
      this.client.events.on('Player:NewspaperUpdated', this.onNewspaperUpdated)
      if (this.client.newspaperReading) this.onNewspaperUpdated(this.client.newspaperReading)
      this.onWrittenUpdated = reading => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('writtenReading', reading)
          if (this.authoredGuiActive && reading && reading.text) {
            const rawKind = reading.document.kind
            const kind = rawKind === 'telegram' ? 'telegram' : rawKind === 'note' ? 'note' : 'book'
            this.guiBridge?.openWrittenDocument({ title: 'Written Document', kind, pages: [reading.text] })
          }
        }
      }
      this.client.events.on('Player:WrittenUpdated', this.onWrittenUpdated)
      if (this.client.writtenReading) this.onWrittenUpdated(this.client.writtenReading)
      if (this.client.scriptMessage) this.onScriptMessage(this.client.scriptMessage)
      this.onExamineUpdated = examine => {
        if (!this.isDestroying && !this.isDestroyed) this.set('examine', examine)
      }
      this.client.events.on('Player:ExamineUpdated', this.onExamineUpdated)
      if (this.client.examineState) this.onExamineUpdated(this.client.examineState)
      this.client.events.on('World:ContainersUpdated', this.onContainersUpdated)
      this.onCheckpointUpdated = checkpoint => {
        if (this.isDestroying || this.isDestroyed || !checkpoint) return
        this.set('checkpoint', checkpoint)
      }
      this.client.events.on('Player:CheckpointUpdated', this.onCheckpointUpdated)
      this.onPauseUpdated = pause => {
        if (this.isDestroying || this.isDestroyed || !pause) return
        this.setProperties({ pause, pauseSupported: pause.supported === true })
      }
      this.client.events.on('Player:PauseUpdated', this.onPauseUpdated)
      this.onMovementModeUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.setProperties({ movementMode: state, movementModeError: null })
      }
      this.client.events.on('Player:MovementModeUpdated', this.onMovementModeUpdated)
      this.onMovementModeUpdated(this.client.movementModeState ?? null)
      this.onInventoryUpdated = inventory => {
        if (this.isDestroying || this.isDestroyed) return
        // Each event is a new view snapshot, even if a client reuses its
        // object. Keeping that mutable reference leaves Ember's derived rows
        // cached when equipment or carrying fields change in place.
        this.set(
          'inventory',
          inventory
            ? {
                ...inventory,
                items: inventory.items.map(item => ({
                  ...item,
                  ...(item.ammunition ? { ammunition: { ...item.ammunition } } : {}),
                  ...(item.equipSlots ? { equipSlots: [...item.equipSlots] } : {}),
                  ...(item.use
                    ? {
                        use:
                          item.use.profile === 'original-item-spell-use-v1'
                            ? { ...item.use, targetIds: [...item.use.targetIds] }
                            : { ...item.use },
                      }
                    : {}),
                  ...(item.transfer ? { transfer: { ...item.transfer } } : {}),
                })),
                ...(inventory.useTargets ? { useTargets: inventory.useTargets.map(target => ({ ...target })) } : {}),
                ...(inventory.expertise
                  ? { expertise: { ...inventory.expertise, values: [...inventory.expertise.values] } }
                  : {}),
                ...(inventory.carrying ? { carrying: { ...inventory.carrying } } : {}),
                ...(inventory.equipment ? { equipment: structuredClone(inventory.equipment) } : {}),
              }
            : null,
        )
        const selected = this.selectedUseTargetContext,
          authority = this.client.authorityState
        const sameWorld =
          !!authority &&
          !!selected &&
          selected.client === this.client &&
          selected.scriptEpoch === authority.scriptEpoch &&
          selected.mapEpoch === authority.mapEpoch &&
          selected.mapId === authority.mapId
        // Unknown refresh data cannot revoke the user's choice or authorize Use.
        // The ready private reply must independently retain this target/owner.
        const pendingRefresh = inventory?.status === 'pending' && inventory.known === false
        const retained =
          inventory?.status === 'ready' &&
          inventory.known === true &&
          inventory.ownerId === selected?.ownerId &&
          inventory.useTargets?.some(target => target.id === this.selectedUseTargetId)
        if (!sameWorld || (!pendingRefresh && !retained))
          this.setProperties({ selectedUseTargetId: '', selectedUseTargetContext: null })
        if (!inventory) this.set('itemUsePending', null)
      }
      this.onSchematicsUpdated = state => {
        if (!this.isDestroying && !this.isDestroyed) this.set('schematics', state)
      }
      this.client.events.on('Player:SchematicsUpdated', this.onSchematicsUpdated)
      if (this.client.schematicState) this.onSchematicsUpdated(this.client.schematicState)
      this.client.events.on('Player:InventoryUpdated', this.onInventoryUpdated)
      if (this.client.inventoryState) this.onInventoryUpdated(this.client.inventoryState)
      this.onGroundItemsUpdated = items => {
        if (this.isDestroying || this.isDestroyed || !Array.isArray(items)) return
        this.setProperties({ groundItems: items, groundSupported: true })
        if (!items.some(item => item.id === this.selectedGroundId)) this.set('selectedGroundId', items[0]?.id || '')
      }
      this.onGroundUpdated = ground => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('ground', ground || null)
        if (ground?.targetId && this.groundItems.some(item => item.id === ground.targetId))
          this.set('selectedGroundId', ground.targetId)
      }
      this.client.events.on('World:GroundItemsUpdated', this.onGroundItemsUpdated)
      this.client.events.on('Player:GroundUpdated', this.onGroundUpdated)
      this.onGroundItemsUpdated(this.client.getGroundInteractionTargets?.() ?? this.client.authorityState?.groundItems)
      if (this.client.groundState) this.onGroundUpdated(this.client.groundState)
      this.onConversationTargetsUpdated = targets => {
        if (this.isDestroying || this.isDestroyed || !Array.isArray(targets)) return
        this.setProperties({ conversationTargets: targets, conversationSupported: true })
        if (!targets.some(target => target.id === this.selectedConversationId))
          this.set('selectedConversationId', targets[0]?.id || '')
      }
      this.onConversationUpdated = conversation => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('conversation', conversation || null)
        if (conversation?.targetId && this.conversationTargets.some(target => target.id === conversation.targetId)) {
          this.set('selectedConversationId', conversation.targetId)
        }
        if (conversation?.status === 'ready') scheduleOnce('afterRender', this, this.focusConversation)
      }
      this.onJournalUpdated = journal => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('journal', journal || null)
      }
      this.onTownmapUpdated = townmap => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('townmap', townmap ? structuredClone(townmap) : null)
        if (!townmap) this.set('townmapOpen', false)
      }
      this.onMerchantUpdated = merchant => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('merchant', merchant || null)
        if (merchant?.status === 'ready') scheduleOnce('afterRender', this, this.focusMerchant)
      }
      this.client.events.on('World:ConversationTargetsUpdated', this.onConversationTargetsUpdated)
      this.client.events.on('Player:ConversationUpdated', this.onConversationUpdated)
      this.client.events.on('Player:MerchantUpdated', this.onMerchantUpdated)
      this.client.events.on('Player:JournalUpdated', this.onJournalUpdated)
      this.client.events.on('Player:TownmapUpdated', this.onTownmapUpdated)
      this.onConversationTargetsUpdated(this.client.authorityState?.conversationTargets)
      if (this.client.conversationState) this.onConversationUpdated(this.client.conversationState)
      if (this.client.merchantState) this.onMerchantUpdated(this.client.merchantState)
      if (this.client.journalState) this.onJournalUpdated(this.client.journalState)
      if (this.client.townmapState) this.onTownmapUpdated(this.client.townmapState)
      this.onCreationUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('creation', state ? structuredClone(state) : null)
        if (
          state?.supported &&
          state.required &&
          !this.creationChoices.some(choice => choice.id === this.creationChoiceId)
        ) {
          const choice = state.choices[0]
          this.setProperties({
            creationChoiceId: choice ? `${choice.race}:${choice.gender}` : '',
            creationPortraitId: choice?.portraits[0]?.id || '',
          })
        }
      }
      this.client.events.on('Player:CreationUpdated', this.onCreationUpdated)
      if (this.client.creationState) this.onCreationUpdated(this.client.creationState)
      this.onCharacterUpdated = character => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('character', character || null)
      }
      this.client.events.on('Player:CharacterUpdated', this.onCharacterUpdated)
      if (this.client.characterState) this.onCharacterUpdated(this.client.characterState)
      this.onCompanionsUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('companions', state || null)
        if (!state?.companions.some(row => row.id === this.selectedCompanionId))
          this.set('selectedCompanionId', state?.companions[0]?.id || '')
      }
      this.client.events.on('Player:CompanionsUpdated', this.onCompanionsUpdated)
      if (this.client.companionState) this.onCompanionsUpdated(this.client.companionState)
      this.onCombatUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('combat', state ? structuredClone(state) : null)
        if (!this.combatTargets.some(target => target.id === this.selectedCombatId))
          this.set('selectedCombatId', this.combatTargets[0]?.id || '')
      }
      this.client.events.on('Player:CombatUpdated', this.onCombatUpdated)
      if (this.client.combatState) this.onCombatUpdated(this.client.combatState)
      this.onResourcesUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('resources', state ? structuredClone(state) : null)
      }
      this.client.events.on('Player:ResourcesUpdated', this.onResourcesUpdated)
      this.onResourcesUpdated(this.client.resourceState ?? this.client.authorityState?.resources ?? null)
      this.onTravelUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('travel', state ? structuredClone(state) : null)
        if (!state?.targets.some(target => target.id === this.selectedTravelId))
          this.set('selectedTravelId', state?.targets[0]?.id || '')
      }
      this.client.events.on('World:TravelUpdated', this.onTravelUpdated)
      if (this.client.travelState) this.onTravelUpdated(this.client.travelState)
      this.onBetaSnapshot = snapshot => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('betaSnapshot', snapshot)
          this.guiBridge?.applyBetaSnapshot(snapshot)
        }
      }
      this.onAudioCue = cue => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('latestAudioCue', cue)
          this.guiBridge?.applyAudioCue(cue)
        }
      }
      this.onEnding = epilogue => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('latestEpilogue', epilogue)
          this.guiBridge?.applyEpilogue(epilogue)
        }
      }
      this.onBetaChat = message => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('betaChatMessages', [...this.betaChatMessages.slice(-49), message])
        }
      }
      this.onKicked = event => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.setProperties({ error: `Disconnected by host (${event.reason})`, running: false })
        }
      }
      this.onTargetSelected = target => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('selectedWorldTarget', target)
          this.guiBridge?.applySelectedTarget(target)
        }
      }
      this.client.events.on('Game:BetaSnapshot', this.onBetaSnapshot)
      this.client.events.on('Game:AudioCue', this.onAudioCue)
      this.client.events.on('Game:Ending', this.onEnding)
      this.client.events.on('Game:Chat', this.onBetaChat)
      this.client.events.on('Game:Kicked', this.onKicked)
      this.client.events.on('Game:TargetSelected', this.onTargetSelected)
      this.onPauseUpdated(
        this.client.pauseState || {
          ...this.client.authorityState?.pause,
          moving: isActorMoving(this.client.authorityState?.actors?.find(actor => actor.id === this.client.player?.id)),
          status: 'idle',
          message: this.client.authorityState?.pause?.paused ? 'Local game paused.' : 'Local game running.',
        },
      )
      this.set('checkpointSupported', this.client.authorityState?.checkpoint?.supported === true)
      if (this.client.checkpointState) this.onCheckpointUpdated(this.client.checkpointState)
      this.onInteractionsUpdated(this.client.authorityState?.doors || [])
      this.onContainersUpdated(this.client.authorityState?.containers || [])
      if (this.client.interactionState) this.onInteractionUpdated(this.client.interactionState)
      const manager = this.getManager()
      manager.setRootWidget(this)
      if (!ownedModule) manager.setMouseSprite('cursor')
      const canRunAuthoredGui =
        authoredGui &&
        typeof (manager as { findWidget?: unknown } | null | undefined)?.findWidget === 'function' &&
        typeof (manager as { getSprite?: unknown } | null | undefined)?.getSprite === 'function'
      this.setProperties({ widgets, running: true, authoredGuiActive: canRunAuthoredGui })
      if (canRunAuthoredGui) {
        this.guiBridge?.dispose()
        this.guiBridge = new AuthoritativeGuiBridge(this.client, {
          sendBetaCommand: (type, payload) => this.sendBetaCommand(type, payload),
          sendChat: (channel, text) => this.sendBetaChat(channel, text),
          saveSlot: slot => this.saveBetaSlot(slot),
          loadSlot: slot => this.loadBetaSlot(slot),
          deleteSlot: slot => this.deleteBetaSlot(slot),
          quitToMenu: () => this.quitToLauncher(),
          toggleTownmap: () => {
            if (this.townmapOpen) this.closeTownmap()
            else if (this.townmapAvailable) this.openTownmap()
          },
          getSaveSlots: () => this.betaSaveSlots,
        })
        this.guiBridge.attach()
      }
      this.onWindowResize = () => this.client.emitUI('window.resize')
      window.addEventListener('resize', this.onWindowResize)
      void this.sendBetaCommand('beta-state').catch(() => {})
      void this.sendBetaCommand('list-saves').catch(() => {})
    } catch (error) {
      this.removeBeforeUnloadListener()
      this.gameEngine?.client?.stop()
      await this.stopLocalServer?.()?.catch(error => console.error('Local server shutdown failed', error))
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) return
      console.error('Game startup failed', error)
      if (error instanceof Error && error.stack) console.debug('Game startup stack', error.stack)
      if (!this.isDestroying && !this.isDestroyed) this.set('error', errorMessage(error))
    } finally {
      this.pendingHeroSelection = null
      if (!this.isDestroying && !this.isDestroyed) this.set('starting', false)
    }
  }

  /** Sends the menu hero to the authority. The server validates it and computes
   * every statistic from the original race/gender rules. */
  async commitHeroSelection(hero: SelectedHeroIdentity) {
    try {
      const reply = (await this.sendBetaCommand('select-hero', {
        name: hero.name,
        race: hero.race,
        gender: hero.gender,
        age: hero.age,
        portraitId: hero.portraitBase,
        backgroundId: hero.backgroundId,
        ...(hero.applyBackgroundGold ? { applyBackgroundGold: true } : {}),
      })) as { ok?: boolean; code?: string; message?: string } | undefined
      if (reply && reply.ok === false) {
        console.warn(`Hero selection rejected (${reply.code ?? 'unknown'}): ${reply.message ?? ''}`)
        return
      }
      if (Array.isArray(hero.shopItemIds) && hero.shopItemIds.length > 0) {
        const shopReply = (await this.sendBetaCommand('starting-shop', {
          itemIds: [...hero.shopItemIds],
        })) as { ok?: boolean; code?: string; message?: string } | undefined
        if (shopReply && shopReply.ok === false) {
          console.warn(`Starting shop rejected (${shopReply.code ?? 'unknown'}): ${shopReply.message ?? ''}`)
        }
      }
    } catch (error) {
      console.warn('Hero selection failed', error)
    }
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

  private async submitCreation(action: 'preview' | 'create') {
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
    if (!this.running || this.companionRefreshBusy) return
    const request = { action: 'read' as const },
      client = this.client,
      player = client.player,
      actorId = player?.id,
      { mapId, mapEpoch, scriptEpoch } = client.authorityState || {},
      current = () =>
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.client === client &&
        this.companionPending === request &&
        client.player === player &&
        player?.id === actorId &&
        client.authorityState?.mapId === mapId &&
        client.authorityState?.mapEpoch === mapEpoch &&
        client.authorityState?.scriptEpoch === scriptEpoch
    this.set('companionPending', request)
    try {
      if (current()) await client.refreshCompanions()
    } catch (error) {
      if (current() && Object.getOwnPropertyDescriptor(Object(error), 'code')?.value !== 'COMPANIONS_SUPERSEDED')
        this.set('companions', {
          ...this.companions,
          companions: this.companions?.companions || [],
          status: 'rejected',
          message: errorMessage(error),
        })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.companionPending === request)
        this.set('companionPending', null)
    }
  }

  @action
  async orderCompanion(order: CompanionOrder) {
    if (
      !this.running ||
      !this.selectedCompanionId ||
      !this.companionActions.some(value => value.order === order && !value.disabled)
    )
      return
    const request = { action: 'order' as const },
      client = this.client,
      player = client.player,
      actorId = player?.id,
      { mapId, mapEpoch, scriptEpoch } = client.authorityState || {},
      current = () =>
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.client === client &&
        this.companionPending === request &&
        client.player === player &&
        player?.id === actorId &&
        client.authorityState?.mapId === mapId &&
        client.authorityState?.mapEpoch === mapEpoch &&
        client.authorityState?.scriptEpoch === scriptEpoch
    this.set('companionPending', request)
    try {
      if (current()) await client.orderCompanion(this.selectedCompanionId, order)
    } catch (error) {
      if (current() && Object.getOwnPropertyDescriptor(Object(error), 'code')?.value !== 'COMPANIONS_SUPERSEDED')
        this.set('companions', {
          ...this.companions,
          companions: this.companions?.companions || [],
          status: 'rejected',
          message: errorMessage(error),
        })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.companionPending === request)
        this.set('companionPending', null)
    }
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
    if (
      !this.running ||
      this.combatControlsBusy ||
      (action === 'attack' && this.attackDisabled) ||
      (action === 'cancel' && this.cancelAttackDisabled)
    )
      return
    const request = {},
      targetId = this.selectedCombatId
    this.set('combatPending', request)
    try {
      if (action === 'refresh') await this.client.refreshCombat()
      else if (action === 'attack') await this.client.attackTarget(targetId)
      else await this.client.cancelAttack()
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.combat)
        this.set('combat', { ...this.combat, message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.combatPending === request) this.set('combatPending', null)
    }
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
    if (!this.selectedContainerId || this.controlsBusy || !this.running) return
    const targetId = this.selectedContainerId
    this.set('containerInteraction', {
      targetId,
      kind: 'container',
      status: 'pending',
      message: 'Inspecting container…',
    })
    try {
      await this.client.useTarget(targetId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('containerInteraction', {
          targetId,
          kind: 'container',
          status: 'rejected',
          message: errorMessage(error),
        })
      }
    }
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
    const selected = this.inventory?.items.find(item => item.id === itemId)
    const targetId = isPrivateReadAction(selected?.use) ? selected.use.targetIds[0] : this.selectedUseTargetId,
      client = this.client,
      state = client.authorityState
    if (
      !this.running ||
      this.transferControlsBusy ||
      !this.inventory?.items.some(
        item =>
          item.id === itemId &&
          hasPrivateItemUse(item) &&
          privateItemUseAllowsTarget(item, this.inventory?.useTargets, targetId),
      )
    )
      return
    const request = {
      itemId,
      targetId,
      client,
      scriptEpoch: state?.scriptEpoch,
      mapEpoch: state?.mapEpoch,
      mapId: state?.mapId,
    }
    this.set('itemUsePending', request)
    try {
      await client.useInventoryItem(itemId, targetId)
    } catch (error) {
      const current = this.client.authorityState
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.itemUsePending === request &&
        this.client === client &&
        current?.scriptEpoch === request.scriptEpoch &&
        current?.mapEpoch === request.mapEpoch &&
        current?.mapId === request.mapId &&
        this.inventory
      ) {
        this.set('inventory', { ...this.inventory, message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.itemUsePending === request) this.set('itemUsePending', null)
    }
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
    if (
      !this.running ||
      this.transferControlsBusy ||
      !(this.equipment || (action === 'combat-mode' && this.nativeCombatMode))
    )
      return
    if (
      action === 'equip' &&
      !this.inventory?.items.some(
        item => item.id === itemId && item.equippedSlot === undefined && item.equipSlots?.length,
      )
    )
      return
    if (action === 'unequip' && !this.equipment!.slots.some(row => row.slot === slot && row.itemId !== null)) return
    const client = this.client,
      state = client.authorityState
    const request = { client, mapId: state?.mapId, mapEpoch: state?.mapEpoch, scriptEpoch: state?.scriptEpoch },
      enabled = !(this.nativeCombatMode?.enabled ?? this.equipment!.combatMode)
    this.set('equipmentPending', request)
    try {
      if (action === 'equip') await this.client.equipInventoryItem(itemId!)
      else if (action === 'unequip') await this.client.unequipInventorySlot(slot!)
      else await this.client.setCombatMode(enabled)
    } catch (error) {
      const current = this.client.authorityState
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.inventory &&
        this.equipmentPending === request &&
        this.client === client &&
        current?.mapId === request.mapId &&
        current?.mapEpoch === request.mapEpoch &&
        current?.scriptEpoch === request.scriptEpoch
      )
        this.set('inventory', { ...this.inventory, message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.equipmentPending === request)
        this.set('equipmentPending', null)
    }
  }

  async runItemTransfer(kind: 'take' | 'take-all' | 'put', itemId?: string) {
    const interaction = this.containerInteraction
    const taking = kind !== 'put',
      batch = kind === 'take-all'
    const sourceItems = taking ? interaction?.items : this.inventory?.items
    const supported = batch
      ? this.canTakeAllFromSelectedContainer
      : taking
        ? interaction?.canTake === true
        : this.canPutInSelectedContainer
    if (
      !this.running ||
      this.transferControlsBusy ||
      !supported ||
      interaction?.inspected !== true ||
      interaction?.status !== 'completed' ||
      interaction?.targetId !== this.selectedContainerId ||
      !(batch
        ? (sourceItems?.length || 0) > 0
        : sourceItems?.some(item => item.id === itemId && transferableItem(item) && item.equippedSlot === undefined))
    )
      return
    const client = this.client,
      state = client.authorityState
    const request = {
      kind,
      targetId: interaction.targetId,
      itemId,
      client,
      mapId: state?.mapId,
      mapEpoch: state?.mapEpoch,
      scriptEpoch: state?.scriptEpoch,
    }
    this.set('transferPending', request)
    try {
      if (batch) await client.takeAllItems(request.targetId)
      else if (itemId) await client[taking ? 'takeItem' : 'putItem'](request.targetId, itemId)
      // Both owner lists come from the client's private, validated response.
      // The button never removes a row or creates an inventory entry itself.
    } catch (error) {
      const current = this.client.authorityState
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.transferPending === request &&
        this.client === client &&
        current?.mapId === request.mapId &&
        current?.mapEpoch === request.mapEpoch &&
        current?.scriptEpoch === request.scriptEpoch
      ) {
        this.set('containerInteraction', {
          targetId: request.targetId,
          kind: 'container',
          status: 'rejected',
          message: errorMessage(error),
        })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.transferPending === request) this.set('transferPending', null)
    }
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
    if (
      !this.running ||
      this.transferControlsBusy ||
      (action === 'pickup'
        ? !this.groundItems.some(item => item.id === itemId)
        : !this.inventory?.items?.some(item => item.id === itemId && isPrivateItemDroppable(item)))
    )
      return
    if (
      quantity !== undefined &&
      (action !== 'drop' ||
        !this.inventory?.items.some(item => item.id === itemId && this.validGoldDropAmount(item, String(quantity))))
    )
      return
    const request = { action, itemId, quantity }
    this.setProperties({
      groundPending: request,
      ground: { action, status: 'pending', message: action === 'pickup' ? 'Picking up item…' : 'Dropping item…' },
    })
    try {
      if (action === 'pickup') await this.client.pickupGroundItem(itemId)
      else await this.client.dropItem(itemId, quantity)
      // Public floor state and private inventory rows arrive through client
      // events. The view never moves an item before those validated updates.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('ground', { action, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.groundPending === request) this.set('groundPending', null)
    }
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
    if (
      !this.running ||
      this.controlsBusy ||
      (action === 'begin'
        ? !this.conversationTargets.some(target => target.id === value)
        : !this.conversationReady || !this.conversation?.options?.some(option => option.id === value))
    )
      return
    const request = { action, value }
    this.setProperties({
      conversationPending: request,
      conversation: {
        ...this.conversation,
        options: this.conversation?.options || [],
        status: 'pending',
        message: action === 'begin' ? 'Approaching character…' : 'Sending reply…',
      },
    })
    try {
      await this.client[action === 'begin' ? 'beginConversation' : 'replyConversation'](value)
      // Dialogue choices and quest progress arrive only through private client
      // events. The component never infers them from inventory or button intent.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('conversation', {
          ...this.conversation,
          status: 'rejected',
          message: errorMessage(error),
          options: [],
        })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.conversationPending === request)
        this.set('conversationPending', null)
    }
  }

  @action
  async closeConversation() {
    if (!this.running || this.conversationBusy) return
    const request = { action: 'close' as const, value: this.conversation?.targetId || '' }
    this.setProperties({
      conversationPending: request,
      conversation: { ...this.conversation, options: [], status: 'pending', message: 'Closing conversation…' },
    })
    try {
      await this.client.closeConversation()
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running)
        this.set('conversation', {
          ...this.conversation,
          status: 'rejected',
          message: errorMessage(error),
          options: [],
        })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.conversationPending === request)
        this.set('conversationPending', null)
    }
  }

  @action
  async closeMerchant() {
    if (!this.running || this.merchantBusy || !this.merchantCanClose) return
    const request = {},
      targetId = this.merchant?.targetId,
      sessionId = this.merchant?.sessionId
    this.setProperties({
      merchantPending: request,
      merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Closing merchant…' },
    })
    try {
      await this.client.closeMerchant()
    } catch (error) {
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.merchantPending === request &&
        this.merchant?.targetId === targetId &&
        this.merchant?.sessionId === sessionId &&
        this.merchant?.status === 'pending'
      ) {
        this.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.merchantPending === request) this.set('merchantPending', null)
    }
  }

  @action
  async buyMerchant(offerId: string) {
    if (
      !this.running ||
      this.merchantTradeBusy ||
      !this.merchantReady ||
      !this.merchantHasOffers ||
      !this.merchant?.offers?.some(offer => offer.offerId === offerId) ||
      typeof this.client.buyMerchant !== 'function'
    )
      return
    const request = {},
      targetId = this.merchant.targetId,
      sessionId = this.merchant.sessionId
    this.setProperties({
      merchantPending: request,
      merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Buying item…' },
    })
    try {
      await this.client.buyMerchant(offerId)
    } catch (error) {
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.merchantPending === request &&
        this.merchant?.targetId === targetId &&
        this.merchant?.sessionId === sessionId &&
        this.merchant?.status === 'pending'
      ) {
        this.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.merchantPending === request) this.set('merchantPending', null)
    }
  }

  @action
  async sellMerchant(offerId: string) {
    if (
      !this.running ||
      this.merchantTradeBusy ||
      !this.merchantReady ||
      !this.merchantHasSales ||
      !this.merchant?.sellOffers?.some(offer => offer.offerId === offerId) ||
      typeof this.client.sellMerchant !== 'function'
    )
      return
    const request = {},
      targetId = this.merchant.targetId,
      sessionId = this.merchant.sessionId
    this.setProperties({
      merchantPending: request,
      merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Selling item…' },
    })
    try {
      await this.client.sellMerchant(offerId)
    } catch (error) {
      if (
        !this.isDestroying &&
        !this.isDestroyed &&
        this.running &&
        this.merchantPending === request &&
        this.merchant?.targetId === targetId &&
        this.merchant?.sessionId === sessionId &&
        this.merchant?.status === 'pending'
      ) {
        this.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.merchantPending === request) this.set('merchantPending', null)
    }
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
    if (!this.running || this.journalControlsBusy) return
    const request = {}
    this.setProperties({
      journalPending: request,
      journal: {
        ...this.journal,
        entries: this.journal?.entries || [],
        status: 'pending',
        message: 'Refreshing journal…',
      },
    })
    try {
      await this.client.refreshJournal()
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('journal', {
          ...this.journal,
          entries: this.journal?.entries || [],
          status: 'rejected',
          message: errorMessage(error),
        })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.journalPending === request) this.set('journalPending', null)
    }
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
    if (
      !this.running ||
      this.controlsBusy ||
      !this.client?.craftSchematic ||
      !this.schematicGroups.some(g => g.rows.some(r => r.id === id && !r.combineDisabled))
    )
      return
    const request = {}
    this.set('schematicPending', request)
    try {
      await this.client.craftSchematic(id)
    } catch (error) {
      if (this.running && !this.isDestroying && !this.isDestroyed && this.schematics?.status !== 'ready')
        this.set('schematics', { status: 'rejected', view: null, message: errorMessage(error) })
    } finally {
      if (this.schematicPending === request) this.set('schematicPending', null)
    }
  }

  @action
  async refreshCharacter() {
    if (!this.running || this.journalControlsBusy) return
    const request = {}
    this.setProperties({
      characterPending: request,
      character: { supported: false, status: 'pending', message: 'Refreshing character…' },
    })
    try {
      await this.client.refreshCharacter()
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request)
        this.set('characterPending', null)
    }
  }

  @action
  async increaseAttribute(statId: string) {
    if (
      !this.running ||
      this.controlsBusy ||
      !this.characterValuesAvailable ||
      !this.characterAttributes.some(attribute => attribute.id === statId && attribute.canIncrease === true)
    )
      return
    const request = { statId }
    this.setProperties({
      characterPending: request,
      character: { supported: false, status: 'pending', message: 'Increasing attribute…' },
    })
    try {
      await this.client.spendCharacterPoint(statId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.character?.status !== 'ready') {
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request)
        this.set('characterPending', null)
    }
  }

  @action
  async increaseSkill(skillId: string) {
    if (
      !this.running ||
      this.controlsBusy ||
      !this.characterValuesAvailable ||
      !this.characterSkills.some(skill => skill.id === skillId && skill.canIncrease === true)
    )
      return
    const request = { skillId }
    this.setProperties({
      characterPending: request,
      character: { supported: false, status: 'pending', message: 'Increasing skill…' },
    })
    try {
      await this.client.spendSkillPoint(skillId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.character?.status !== 'ready') {
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request)
        this.set('characterPending', null)
    }
  }

  @action
  async learnDiscipline(disciplineId: string) {
    if (
      !this.running ||
      this.controlsBusy ||
      !this.client?.learnDiscipline ||
      !this.characterValuesAvailable ||
      !this.characterDisciplines.some(row => row.id === disciplineId && row.canIncrease)
    )
      return
    const request = { disciplineId }
    this.setProperties({
      characterPending: request,
      character: { supported: false, status: 'pending', message: 'Learning discipline…' },
    })
    try {
      await this.client.learnDiscipline?.(disciplineId)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.character?.status !== 'ready')
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request)
        this.set('characterPending', null)
    }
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
    if (!this.running || !this.checkpointSupported || this.checkpointControlsBusy) return
    this.set('checkpoint', {
      action,
      status: 'pending',
      message: action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…',
    })
    try {
      const result = await this.client[action === 'save' ? 'saveCheckpoint' : 'loadCheckpoint']()
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('checkpoint', {
          action,
          status: 'completed',
          savedAt: result.savedAt,
          message: action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.',
        })
      }
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('checkpoint', { action, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  removeInteractionListeners() {
    this.guiBridge?.dispose()
    this.guiBridge = null
    this.setProperties({
      itemUsePending: null,
      selectedUseTargetId: '',
      selectedUseTargetContext: null,
      schematics: null,
      schematicPending: null,
    })
    if (!this.client) return
    if (this.onInteractionsUpdated) this.client.events.off('World:InteractionsUpdated', this.onInteractionsUpdated)
    if (this.onInteractionUpdated) this.client.events.off('Player:InteractionUpdated', this.onInteractionUpdated)
    if (this.onScriptMessage) this.client.events.off('Player:ScriptMessage', this.onScriptMessage)
    if (this.onNewspaperUpdated) this.client.events.off('Player:NewspaperUpdated', this.onNewspaperUpdated)
    if (this.onWrittenUpdated) this.client.events.off('Player:WrittenUpdated', this.onWrittenUpdated)
    if (this.onContainersUpdated) this.client.events.off('World:ContainersUpdated', this.onContainersUpdated)
    if (this.onCheckpointUpdated) this.client.events.off('Player:CheckpointUpdated', this.onCheckpointUpdated)
    if (this.onPauseUpdated) this.client.events.off('Player:PauseUpdated', this.onPauseUpdated)
    if (this.onMovementModeUpdated) this.client.events.off('Player:MovementModeUpdated', this.onMovementModeUpdated)
    this.setProperties({ movementMode: null, movementModeError: null })
    if (this.onSchematicsUpdated) this.client.events.off('Player:SchematicsUpdated', this.onSchematicsUpdated)
    if (this.onInventoryUpdated) this.client.events.off('Player:InventoryUpdated', this.onInventoryUpdated)
    if (this.onGroundItemsUpdated) this.client.events.off('World:GroundItemsUpdated', this.onGroundItemsUpdated)
    if (this.onGroundUpdated) this.client.events.off('Player:GroundUpdated', this.onGroundUpdated)
    if (this.onConversationTargetsUpdated)
      this.client.events.off('World:ConversationTargetsUpdated', this.onConversationTargetsUpdated)
    if (this.onConversationUpdated) this.client.events.off('Player:ConversationUpdated', this.onConversationUpdated)
    if (this.onMerchantUpdated) this.client.events.off('Player:MerchantUpdated', this.onMerchantUpdated)
    if (this.onJournalUpdated) this.client.events.off('Player:JournalUpdated', this.onJournalUpdated)
    if (this.onTownmapUpdated) this.client.events.off('Player:TownmapUpdated', this.onTownmapUpdated)
    if (this.onExamineUpdated) this.client.events.off('Player:ExamineUpdated', this.onExamineUpdated)
    void this.client.setTownmapOpen?.(false).catch(() => {})
    if (this.onCreationUpdated) this.client.events.off('Player:CreationUpdated', this.onCreationUpdated)
    if (this.onCharacterUpdated) this.client.events.off('Player:CharacterUpdated', this.onCharacterUpdated)
    if (this.onCompanionsUpdated) this.client.events.off('Player:CompanionsUpdated', this.onCompanionsUpdated)
    if (this.onCombatUpdated) this.client.events.off('Player:CombatUpdated', this.onCombatUpdated)
    if (this.onResourcesUpdated) this.client.events.off('Player:ResourcesUpdated', this.onResourcesUpdated)
    if (this.onTravelUpdated) this.client.events.off('World:TravelUpdated', this.onTravelUpdated)
    if (this.onBetaSnapshot) this.client.events.off('Game:BetaSnapshot', this.onBetaSnapshot)
    if (this.onAudioCue) this.client.events.off('Game:AudioCue', this.onAudioCue)
    if (this.onEnding) this.client.events.off('Game:Ending', this.onEnding)
    if (this.onBetaChat) this.client.events.off('Game:Chat', this.onBetaChat)
    if (this.onKicked) this.client.events.off('Game:Kicked', this.onKicked)
    if (this.onTargetSelected) this.client.events.off('Game:TargetSelected', this.onTargetSelected)
  }

  removeBeforeUnloadListener() {
    if (this.onBeforeUnload) window.removeEventListener('beforeunload', this.onBeforeUnload)
    this.onBeforeUnload = undefined
  }

  betaSnapshot: BetaGameplaySnapshot | null = null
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
    if (Number.isSafeInteger(value) && value >= 2 && value <= 16) this.set('coopMaxPlayers', value)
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
      const snap = result.snapshot as BetaGameplaySnapshot
      this.set('betaSnapshot', snap)
      this.guiBridge?.applyBetaSnapshot(snap)
    }
    if (result?.slots && !this.isDestroying && !this.isDestroyed) {
      this.set('betaSaveSlots', result.slots)
      this.guiBridge?.notifySaveSlotsUpdated()
    }
    if (result?.message && !this.isDestroying && !this.isDestroyed) {
      this.set('betaChatMessages', [...this.betaChatMessages.slice(-49), result.message])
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
