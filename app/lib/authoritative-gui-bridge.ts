// SPDX-License-Identifier: GPL-3.0-or-later
import {
  ArcanumHudController,
  resolveHotkeyAction,
  type ArcanumWindowId,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaGameplaySnapshot,
  type BetaWorldTargetInfo,
  type CalledShotZoneKind,
  type CombatModeKind,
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
import type GuiButton from '../pods/components/gui-button/component'
import type GuiPropertyGauge from '../pods/components/gui-property-gauge/component'
import { preloadStandardBitmapFonts, renderBitmapTextHtml } from './arcanum-bitmap-font'
import { preloadAllInterfaceSprites, preloadDynamicIconUrls } from './ui-sprite-cache'

export type ExtendedWindowId = ArcanumWindowId | 'fate' | 'loot' | 'pause' | 'options' | 'written'
export type BottomDrumId = 'dialogPanel' | 'skillsPanel' | 'spellsPanel' | 'schematicsPanel'

export interface WrittenDocumentView {
  readonly title: string
  readonly kind: 'book' | 'note' | 'newspaper' | 'telegram'
  readonly pages: readonly string[]
}

export interface CustomMapNote {
  readonly id: string
  readonly mapId: string
  readonly areaName: string
  readonly tile: readonly [number, number]
  readonly title: string
  readonly text: string
  readonly createdAt: string
}

export interface ActiveOverlandEncounter {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly kind: 'molochean' | 'wolves' | 'orcs'
  readonly originAreaId: number
  readonly originName: string
  readonly destAreaId: number
  readonly destName: string
  readonly destTile: readonly [number, number]
  readonly midpointW: number
  readonly midpointS: number
  readonly travelHours: number
  readonly enemies: readonly string[]
  readonly lootDropLabel: string
  readonly lootPrototypeId: number
}

export interface SelectedHeroIdentity {
  readonly name: string
  readonly race: string
  readonly gender: string
  readonly age: number
  readonly portraitBase: string
  readonly backgroundId: string
  readonly applyBackgroundGold?: boolean
  readonly shopItemIds?: readonly string[]
}

export const DEFAULT_HERO_IDENTITY: SelectedHeroIdentity = Object.freeze({
  name: 'Living One',
  race: 'Human',
  gender: 'Male',
  age: 20,
  portraitBase: 'hum1',
  backgroundId: 'none',
})

/** GUI portrait ids are the retail `portrait/*.art` stems (hum1, ham1, huf1 ...). */
export function guiPortraitBase(portraitId: unknown, fallback = DEFAULT_HERO_IDENTITY.portraitBase): string {
  return typeof portraitId === 'string' && /^[a-z]{3}\d{1,2}$/.test(portraitId) ? portraitId : fallback
}

/** Renders hero identity strictly from the authoritative Beta actor snapshot,
 * falling back to the neutral defaults before a snapshot arrives. */
export function heroIdentityFromSnapshot(
  actor: BetaGameplaySnapshot['actor'] | null | undefined,
): SelectedHeroIdentity {
  if (!actor) return DEFAULT_HERO_IDENTITY
  const race = creationRaceIndex(actor.race)
  const gender = typeof actor.gender === 'string' && actor.gender.toLowerCase() === 'female' ? 'Female' : 'Male'
  return Object.freeze({
    name: typeof actor.name === 'string' && actor.name ? actor.name : DEFAULT_HERO_IDENTITY.name,
    race: race === null ? DEFAULT_HERO_IDENTITY.race : creationRaceLabel(race),
    gender,
    age:
      typeof actor.age === 'number' && Number.isSafeInteger(actor.age) && actor.age > 0
        ? actor.age
        : DEFAULT_HERO_IDENTITY.age,
    portraitBase: guiPortraitBase(actor.portraitId),
    backgroundId: actor.backgroundId ?? 'none',
  })
}

export interface GuiBridgeCallbacks {
  readonly sendBetaCommand: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly sendChat: (channel: 'party' | 'global', text: string) => Promise<unknown>
  readonly saveSlot: (slot: string) => Promise<unknown>
  readonly loadSlot: (slot: string) => Promise<unknown>
  readonly deleteSlot: (slot: string) => Promise<unknown>
  readonly quitToMenu: () => Promise<unknown>
  readonly toggleTownmap: () => void
  readonly getSaveSlots: () => readonly { readonly slot: string; readonly savedAt: string }[]
}

const ALL_MODAL_WINDOWS = [
  'inventoryWin',
  'charWin',
  'lootWin',
  'barterWin',
  'characterEditor',
  'bookWin',
  'schemaWin',
  'mapWin',
  'saveLoadWin',
  'restWin',
  'fateWin',
  'pauseWin',
  'optionsWin',
  'writtenWin',
] as const

const ALL_BOTTOM_DRUMS: readonly BottomDrumId[] = ['dialogPanel', 'skillsPanel', 'spellsPanel', 'schematicsPanel']

const DISCIPLINE_ORDER = [
  'herbology',
  'chemistry',
  'electric',
  'explosives',
  'gun-smithy',
  'mechanical',
  'smithy',
  'therapeutics',
] as const

const COLLEGE_ORDER = [
  'conveyance',
  'divination',
  'air',
  'earth',
  'fire',
  'water',
  'force',
  'mental',
  'meta',
  'morph',
  'nature',
  'necromantic-white',
  'necromantic-black',
  'phantasm',
  'summoning',
  'temporal',
] as const

const DISCIPLINE_ID_MAP: Readonly<Record<string, string>> = {
  Herbology: 'herbology',
  Chemistry: 'chemistry',
  Electrical: 'electric',
  Electric: 'electric',
  Explosives: 'explosives',
  GunSmithy: 'gun-smithy',
  'Gun Smithy': 'gun-smithy',
  Mechanical: 'mechanical',
  Smithy: 'smithy',
  Therapeutics: 'therapeutics',
}

const COLLEGE_ID_MAP: Readonly<Record<string, string>> = {
  Conveyance: 'conveyance',
  Divination: 'divination',
  Air: 'air',
  Earth: 'earth',
  Fire: 'fire',
  Water: 'water',
  Force: 'force',
  Mental: 'mental',
  Meta: 'meta',
  Morph: 'morph',
  Nature: 'nature',
  GoodNecro: 'necromantic-white',
  EvilNecro: 'necromantic-black',
  Phantasm: 'phantasm',
  Summoning: 'summoning',
  Temporal: 'temporal',
}

const SKILL_CATEGORIES: Readonly<Record<string, readonly { readonly id: string; readonly title: string }[]>> = {
  combat: [
    { id: 'bow', title: 'Bow' },
    { id: 'dodge', title: 'Dodge' },
    { id: 'melee', title: 'Melee' },
    { id: 'throwing', title: 'Throwing' },
  ],
  thieving: [
    { id: 'backstab', title: 'Backstab' },
    { id: 'pick-pocket', title: 'Pick Pocket' },
    { id: 'prowling', title: 'Prowling' },
    { id: 'spot-trap', title: 'Spot Trap' },
  ],
  social: [
    { id: 'gambling', title: 'Gambling' },
    { id: 'haggle', title: 'Haggle' },
    { id: 'heal', title: 'Heal' },
    { id: 'persuasion', title: 'Persuasion' },
  ],
  tech: [
    { id: 'repair', title: 'Repair' },
    { id: 'firearms', title: 'Firearms' },
    { id: 'pick-locks', title: 'Pick Locks' },
    { id: 'disarm-traps', title: 'Disarm Traps' },
  ],
}

const TROIKA_SKILL_BY_INDEX: readonly { readonly id: string; readonly label: string }[] = [
  { id: 'bow', label: 'Bow' },
  { id: 'dodge', label: 'Dodge' },
  { id: 'melee', label: 'Melee' },
  { id: 'throwing', label: 'Throwing' },
  { id: 'backstab', label: 'Backstab' },
  { id: 'pick-pocket', label: 'Pick Pocket' },
  { id: 'prowling', label: 'Prowling' },
  { id: 'spot-trap', label: 'Spot Trap' },
  { id: 'gambling', label: 'Gambling' },
  { id: 'haggle', label: 'Haggle' },
  { id: 'heal', label: 'Heal' },
  { id: 'persuasion', label: 'Persuasion' },
  { id: 'repair', label: 'Repair' },
  { id: 'firearms', label: 'Firearms' },
  { id: 'pick-locks', label: 'Pick Locks' },
  { id: 'disarm-traps', label: 'Disarm Traps' },
]

const CANONICAL_RETAIL_DEGREE_PARTS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  herbology: [
    ['Ginka Root', 'Kadura Stem'],
    ['Coca Leaves', 'Tobacco Leaves'],
    ['Venom', 'Kadura Stem'],
    ['Fatigue Restorer', 'Witchbane'],
    ['Healing Salve', 'Coca Leaves'],
    ['Accelerate Healing', 'Poppy Flowers'],
    ['Wonder Drug', 'Big Chief Snake Oil'],
  ],
  chemistry: [
    ["Varham's Aqua", 'Cleaned Bones'],
    ['Electrolyte Solution', 'Metal Plates'],
    ['Bromide', 'Perfume'],
    ["Pete's Carbolic", 'Sulfur Pills'],
    ['Mushrooms', 'Rubbing Alcohol'],
    ['Venom', 'Bromide'],
    ['Hallucinite', 'Paralyzer'],
  ],
  electric: [
    ['Filament', 'Lantern'],
    ['Capacitor', 'Copper Ring'],
    ['Compass', 'Small Electrical Parts'],
    ['Large Capacitor', 'Staff'],
    ['Metal Shavings', 'Top Hat'],
    ['Leather Jacket', 'Small Electrical Parts'],
    ['Large Tesla Coil', 'Shocking Staff'],
  ],
  explosives: [
    ['Fuel', 'Rag'],
    ['Magnesium', 'Saltpeter'],
    ['Charcoal', 'Fertilizer'],
    ['Bromide', 'Flash Grenade'],
    ['Black Powder', 'Metal Can'],
    ['Fuel', 'Liquid Soap'],
    ['Nitroglycerin', 'Saltpeter'],
  ],
  'gun-smithy': [
    ['Broken Flintlock', 'Small Metal Tube'],
    ['Revolver Chamber', 'Revolver Parts'],
    ['Fine Revolver', 'Rifle Barrel'],
    ['Fine Revolver', 'Muffler'],
    ['Marksman Rifle', 'Spyglass'],
    ['Clarington Rifle', 'Fine Hilt'],
    ['Big Game Rifle', 'Metal Tube'],
  ],
  mechanical: [
    ['Railroad Spike', 'Small Spring'],
    ['Metal Casing', 'Small Spring'],
    ['Lockpicks', 'Small Metal Tube'],
    ['Pocket Watch', 'Spectacles'],
    ['Large Jaw', 'Large Spring'],
    ['Clockwork', 'Small Tin Plate'],
    ['Arachnid Chassis', 'Steam Engine'],
  ],
  smithy: [
    ['Iron Ore', 'Steel'],
    ['Fine Hilt', 'Pure Ore'],
    ['Dwarven Ore', 'Oak Haft'],
    ['Leather Gloves', 'Sheet Metal'],
    ['Leather Straps', 'Sheet Metal'],
    ['Chainmail', 'Mithril Ore'],
    ['Dwarven Steel', 'Elite Plate'],
  ],
  therapeutics: [
    ['Iodine', "Mind's Eye"],
    ['Energizer', 'Tonic'],
    ['Liquid Awareness', 'Coca Extract'],
    ['Ginka Root', 'Stimulant'],
    ['Bromide', 'Brain Builder'],
    ['Quinine', 'Tonic Base'],
    ['Energizer', 'Mind Marvel'],
  ],
}

const CANONICAL_FOUND_SCHEMATIC_PARTS: Readonly<Record<string, readonly [string, string]>> = {
  'found:pyrotechnic-axe': ['Feather-Weight Axe', 'Fuel'],
  'found:automaton': ['Mechanized Arachnid', 'Elite Platemail'],
  'found:drochs-warbringer': ['Hand Cannon', 'Vendigroth Device'],
}

interface PaganGodAltarSpec {
  readonly key: string
  readonly altarLabel: string
  readonly blessingId: string
  readonly blessingName: string
  readonly uuids: readonly string[]
  readonly requiredOfferingLabel: string | null
  readonly prerequisiteGods: readonly string[]
  readonly supersedes: readonly string[]
  readonly gv1065Mask: number
  readonly attributeDeltas: Readonly<Record<string, number>>
  readonly skillDeltas: Readonly<Record<string, number>>
  readonly maxHpDelta?: number
  readonly maxFatigueDelta?: number
  readonly matchOffering?: (item: ItemRow) => boolean
}

const PAGAN_GOD_ALTARS: readonly PaganGodAltarSpec[] = [
  {
    key: 'terel',
    altarLabel: "Altar of Ter'el",
    blessingId: 'god:terel',
    blessingName: "Blessing of Ter'el (+1 PE, +1 Bow)",
    uuids: ['88b593e2'],
    requiredOfferingLabel: "Li'tani",
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: { perception: 1 },
    skillDeltas: { bow: 1 },
    matchOffering: it => it.prototypeId === 5682 || it.prototypeId === 15201 || /li'tani|litani/i.test(it.label),
  },
  {
    key: 'makaal',
    altarLabel: 'Altar of Makaal',
    blessingId: 'god:makaal',
    blessingName: 'Blessing of Makaal (+1 DX)',
    uuids: ['a5b9f34f'],
    requiredOfferingLabel: 'Heartstone',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: { dexterity: 1 },
    skillDeltas: {},
    matchOffering: it => it.prototypeId === 5683 || it.prototypeId === 15202 || /heartstone/i.test(it.label),
  },
  {
    key: 'alberich',
    altarLabel: 'Altar of Alberich',
    blessingId: 'god:alberich',
    blessingName: 'Blessing of Alberich (+1 ST)',
    uuids: ['a65bcf96'],
    requiredOfferingLabel: 'Lava Rock',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: { strength: 1 },
    skillDeltas: {},
    matchOffering: it => it.prototypeId === 5685 || it.prototypeId === 15204 || /lava rock/i.test(it.label),
  },
  {
    key: 'geshtianna',
    altarLabel: 'Altar of Geshtianna',
    blessingId: 'god:geshtianna',
    blessingName: 'Blessing of Geshtianna (+1 BE)',
    uuids: ['6d0a7b65', 'ed563b96519f'],
    requiredOfferingLabel: 'Passion Root',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: { beauty: 1 },
    skillDeltas: {},
    matchOffering: it => it.prototypeId === 3609 || it.prototypeId === 10145 || /passion root/i.test(it.label),
  },
  {
    key: 'halcyon',
    altarLabel: 'Altar of Halcyon',
    blessingId: 'god:halcyon',
    blessingName: 'Greater Blessing of Halcyon (+2 WP, +2 PE, +1 Heal, +1 Spot Trap)',
    uuids: ['1a94315c', '7bc37d809a59', 'dd4648ed1bbe'],
    requiredOfferingLabel: 'Olive Branch',
    prerequisiteGods: ['terel', 'makaal', 'alberich', 'geshtianna'],
    supersedes: ['god:terel', 'god:makaal', 'god:alberich', 'god:geshtianna'],
    gv1065Mask: 1,
    attributeDeltas: { willpower: 2, perception: 2 },
    skillDeltas: { heal: 1, 'spot-trap': 1 },
    matchOffering: it => it.prototypeId === 5686 || it.prototypeId === 15205 || /olive branch/i.test(it.label),
  },
  {
    key: 'torg',
    altarLabel: 'Altar of Torg',
    blessingId: 'god:torg',
    blessingName: 'Blessing of Torg (+1 CN)',
    uuids: ['eaa5d98f'],
    requiredOfferingLabel: 'Ruby',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: { constitution: 1 },
    skillDeltas: {},
    matchOffering: it =>
      it.prototypeId === 5684 ||
      it.prototypeId === 15151 ||
      it.prototypeId === 15221 ||
      it.prototypeId === 15224 ||
      /\bruby\b/i.test(it.label),
  },
  {
    key: 'bolo',
    altarLabel: 'Altar of Bolo',
    blessingId: 'god:bolo',
    blessingName: 'Blessing of Bolo (+1 Pick Pocket, +1 Pick Locks)',
    uuids: ['eca3ab47'],
    requiredOfferingLabel: 'Ring',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: {},
    skillDeltas: { 'pick-pocket': 1, 'pick-locks': 1 },
    matchOffering: it => /\bring\b/i.test(it.label) && !it.equippedSlot,
  },
  {
    key: 'kerlin',
    altarLabel: 'Altar of Kerlin',
    blessingId: 'god:kerlin',
    blessingName: 'Blessing of Kerlin (+1 Haggle, +1 Gambling)',
    uuids: ['0364ed87'],
    requiredOfferingLabel: 'Mnura Coin',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: {},
    skillDeltas: { haggle: 1, gambling: 1 },
    matchOffering: it => it.prototypeId === 5691 || it.prototypeId === 15210 || /mnura/i.test(it.label),
  },
  {
    key: 'shakar',
    altarLabel: 'Altar of Shakar',
    blessingId: 'god:shakar',
    blessingName: 'Blessing of Shakar (+1 Melee, +1 Dodge)',
    uuids: ['383308e0'],
    requiredOfferingLabel: 'Bone-Handled Dagger',
    prerequisiteGods: [],
    supersedes: [],
    gv1065Mask: 0,
    attributeDeltas: {},
    skillDeltas: { melee: 1, dodge: 1 },
    matchOffering: it =>
      !it.equippedSlot &&
      (it.prototypeId === 2027 || /bone|dagger|sword|axe|mace/i.test(it.label) || it.type === 'Weapon'),
  },
  {
    key: 'moorindal',
    altarLabel: 'Altar of Moorindal',
    blessingId: 'god:moorindal',
    blessingName: 'Greater Blessing of Moorindal (+2 Backstab, +2 Prowling)',
    uuids: ['7f85471e'],
    requiredOfferingLabel: 'Black Diamond',
    prerequisiteGods: ['torg', 'bolo', 'kerlin', 'shakar'],
    supersedes: ['god:torg', 'god:bolo', 'god:kerlin', 'god:shakar'],
    gv1065Mask: 2,
    attributeDeltas: {},
    skillDeltas: { backstab: 2, prowling: 2 },
    matchOffering: it => it.prototypeId === 5687 || it.prototypeId === 15207 || /black diamond/i.test(it.label),
  },
  {
    key: 'kaitan',
    altarLabel: "Altar of Kai'tan",
    blessingId: 'god:kaitan',
    blessingName: "Greater Blessing of Kai'tan (+1 BE, +1 CH, +1 Persuasion, +1 Bow)",
    uuids: ['286ec296'],
    requiredOfferingLabel: 'Geode',
    prerequisiteGods: ['alberich', 'makaal', 'bolo', 'kerlin'],
    supersedes: ['god:alberich', 'god:makaal', 'god:bolo', 'god:kerlin'],
    gv1065Mask: 12,
    attributeDeltas: { beauty: 1, charisma: 1 },
    skillDeltas: { persuasion: 1, bow: 1 },
    matchOffering: it => it.prototypeId === 5688 || it.prototypeId === 15206 || /geode/i.test(it.label),
  },
  {
    key: 'velorien',
    altarLabel: 'Altar of Velorien',
    blessingId: 'god:velorien',
    blessingName:
      "Velorien's Blessing (+100 HP, +100 FT, +4 DX, +30% DR/MR, +3 Melee/Firearms/Dodge/Persuasion/Pick-Pocket)",
    uuids: ['7787ec313459', '9164ba35d255', 'e191f5a62d6e'],
    requiredOfferingLabel: null,
    prerequisiteGods: ['halcyon', 'moorindal', 'kaitan'],
    supersedes: [
      'god:terel',
      'god:makaal',
      'god:alberich',
      'god:geshtianna',
      'god:halcyon',
      'god:torg',
      'god:bolo',
      'god:kerlin',
      'god:shakar',
      'god:moorindal',
      'god:kaitan',
    ],
    gv1065Mask: 16,
    attributeDeltas: { dexterity: 4 },
    skillDeltas: { melee: 3, firearms: 3, dodge: 3, persuasion: 3, 'pick-pocket': 3 },
    maxHpDelta: 100,
    maxFatigueDelta: 100,
  },
]

const SCHEMATIC_BLUEPRINT_BY_NAME: Readonly<Record<string, string>> = {
  'healing salve': 'SInvigorator',
  'fatigue restorer': 'fatiguerestorescheme',
  'poison cure': 'curepoisonscheme',
  'fatigue limiter': 'fatiguelimiterscheme',
  'accelerate healing': 'healacceleratorscheme',
  'wonder drug': 'wonderdrugscheme',
  'cure all': 'cureallscheme',
  'strong poison': 'poisonscheme',
  charges: 'Chargesscheme',
  'animal scent': 'animalscentscheme',
  'corrosive acid': 'acidscheme',
  hallucinite: 'hallicinitescheme',
  paralyzer: 'SPotionofParalysis',
  anaesthisizer: 'SKnockOutGas',
  'electric light': 'electriclightscheme',
  'charged ring': 'Schargedring',
  'flow spektrometer': 'magicdetectorscheme',
  'shocking staff': 'shockingstaffscheme',
  'chapeau of magnetic inversion': 'invmaghatscheme',
  'healing jacket': 'healingjacketscheme',
  'tesla rod': 'telsarodscheme',
  'molotov cocktail': 'MolitovSchematic',
  'flash grenade': 'flashgrenadescheme',
  'smoke grenade': 'smokegrenadescheme',
  'stun grenade': 'stungrenadescheme',
  'explosive grenade': 'explosivegrenadescheme',
  'fire obstruction': 'fireobstructionscheme',
  dynamite: 'Sdynamite',
  'hand crafted flintlock': 'CrudeFlintlockschem',
  'fine revolver': 'revolverschem',
  'repeater rifle': 'repeaterriflescheme',
  'hushed revolver': 'hushedrevolverschem',
  'looking glass rifle': 'lookingglassriflescheme',
  'hand cannon': 'shandcannon',
  'elephant gun': 'elephantgunscheme',
  'spike trap': 'Sspiketrap',
  'trap springer': 'Strapspringer',
  'auto skeleton key': 'SAutoSkeletonKey',
  'eye gear': 'Seyegear',
  'bear trap': 'Sbeartrap',
  'clockwork decoy': 'clockwotkdecoyscheme',
  'mechanized arachnid': 'SchmMechAracnid',
  'pure ore': 'pureorescheme',
  'balanced sword': 'swordofbalancescheme',
  'feather-weight axe': 'ultraliteaxescheme',
  'dwarven gauntlets': 'dwarvengauntletscheme',
  'helmet of vision': 'HelmetofVisionSchem',
  'feather-weight chainmail': 'ultralitechainmailscheme',
  'elite platemail': 'ElitePlateSchematic',
  'elixir of persuasion': 'SElixirofHypnoticSuggestion',
  'elixir of physical prowess': 'strengthboosterscheme',
  'liquid of awareness': 'perceptionboosterscheme',
  'tonic of increased reflexes': 'Sdexbooster',
  'mind marvel': 'intelligenceboosterscheme',
  energizer: 'energizerscheme',
  revitalizer: 'svivifier',
  'pyrotechnic axe': 'ultraliteaxescheme',
  automaton: 'AutomatonSchem',
  "droch's warbringer": 'shandcannon',
}

const SCHEMATIC_DISCIPLINE_FALLBACK: Readonly<Record<string, string>> = {
  herbology: 'SInvigorator',
  chemistry: 'acidscheme',
  electric: 'Chargesscheme',
  explosives: 'MolitovSchematic',
  'gun-smithy': 'CrudeFlintlockschem',
  mechanical: 'AutomatonSchem',
  smithy: 'MachinedPlateSchematic',
  therapeutics: 'intelligenceboosterscheme',
}

const PAPERDOLL_SLOT_RECTS: ReadonlyArray<{
  readonly slot: EquipmentSlot
  readonly widgetId: string
  readonly label: string
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}> = [
  { slot: 'gauntlets', widgetId: 'gauntletSlot', label: 'Gauntlets', left: 55, top: 107, width: 63, height: 64 },
  { slot: 'helmet', widgetId: 'helmetSlot', label: 'Helmet', left: 152, top: 107, width: 62, height: 64 },
  { slot: 'ring1', widgetId: 'rintSlot', label: 'Left Ring', left: 247, top: 107, width: 32, height: 32 },
  { slot: 'ring2', widgetId: 'ringSlot2', label: 'Right Ring', left: 279, top: 107, width: 32, height: 32 },
  { slot: 'medallion', widgetId: 'medalionSlot', label: 'Amulet', left: 247, top: 139, width: 64, height: 31 },
  { slot: 'weapon', widgetId: 'weaponSlot', label: 'Primary Weapon', left: 23, top: 170, width: 96, height: 129 },
  { slot: 'torso', widgetId: 'armorSlot', label: 'Body Armor', left: 119, top: 171, width: 128, height: 160 },
  { slot: 'shield', widgetId: 'shieldSlot', label: 'Off-Hand / Shield', left: 247, top: 171, width: 95, height: 127 },
  { slot: 'boots', widgetId: 'bootSlot', label: 'Boots', left: 150, top: 331, width: 64, height: 63 },
]

interface ResolvedItemVisual {
  readonly url: string | null
  readonly width: number
  readonly height: number
  readonly cols: number
  readonly rows: number
}

export interface SummonedConstructAlly {
  readonly id: string
  readonly name: string
  readonly kind: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid'
  readonly attackDamage: number
  readonly portraitSprite: string
  readonly spellInstanceId?: string
  readonly spellId?: number
  readonly returnItem?: ItemRow
  hp: number
  readonly maxHp: number
  order: 'follow' | 'wait'
}

export interface ActiveCharacterInjury {
  readonly id: string
  readonly label: string
  readonly penaltyText: string
  readonly statId: 'dexterity' | 'perception' | 'intelligence' | 'beauty' | 'speed'
  readonly penaltyAmount: number
}

interface PlacedGridItem<T> {
  readonly item: T
  readonly visual: ResolvedItemVisual
  readonly col: number
  readonly row: number
}

function packSpatialGrid<T>(
  entries: readonly { readonly item: T; readonly visual: ResolvedItemVisual }[],
  gridCols: number,
  gridRows: number,
): PlacedGridItem<T>[] {
  const occupied = new Uint8Array(gridCols * gridRows)
  const placed: PlacedGridItem<T>[] = []
  for (const entry of entries) {
    const w = Math.min(gridCols, Math.max(1, entry.visual.cols))
    const h = Math.min(gridRows, Math.max(1, entry.visual.rows))
    let placedHere = false
    for (let r = 0; r <= gridRows - h && !placedHere; r++) {
      for (let c = 0; c <= gridCols - w; c++) {
        let fits = true
        for (let dy = 0; dy < h && fits; dy++) {
          for (let dx = 0; dx < w; dx++) {
            if (occupied[(r + dy) * gridCols + (c + dx)] !== 0) {
              fits = false
              break
            }
          }
        }
        if (fits) {
          for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
              occupied[(r + dy) * gridCols + (c + dx)] = 1
            }
          }
          placed.push({ item: entry.item, visual: entry.visual, col: c, row: r })
          placedHere = true
          break
        }
      }
    }
  }
  return placed
}

const DEGREE_INT_REQUIREMENTS = [5, 8, 11, 14, 16, 18, 19] as const

const COLLEGE_BUTTON_SPRITES: Readonly<Record<string, string>> = {
  conveyance: 'sconveyance',
  divination: 'sdivination',
  air: 'sair',
  earth: 'searth',
  fire: 'sfire',
  water: 'swater',
  force: 'sforc',
  mental: 'smental',
  meta: 'smeta',
  morph: 'smorph',
  nature: 'snature',
  'necromantic-white': 'sgoodnecro',
  'necromantic-black': 'sevilnecro',
  phantasm: 'sphantasm',
  summoning: 'ssummoning',
  temporal: 'stemporal',
}

const ACTIVE_SKILL_META: Readonly<Record<string, { readonly sprite: string; readonly label: string }>> = {
  prowl: { sprite: 'SKLConceal', label: 'Prowl' },
  pickpocket: { sprite: 'SKLPickPocket', label: 'Pick Pocket' },
  'spot-traps': { sprite: 'SKLTraps', label: 'Spot & Disarm Traps' },
  repair: { sprite: 'SKLRepair', label: 'Repair' },
  lockpick: { sprite: 'SKLPickLock', label: 'Pick Locks' },
  heal: { sprite: 'SKLHeal', label: 'Heal' },
}

const NPC_PORTRAIT_BY_KEYWORD: ReadonlyArray<readonly [string, string]> = [
  ['virgil', 'npcvirg'],
  ['sogg', 'npcsogg'],
  ['magnus', 'npcmag'],
  ['gar', 'npcgar'],
  ['chukka', 'npcchukk'],
  ['jayna', 'npcjay'],
  ['raven', 'npcrav'],
  ['zan', 'npczan'],
  ["z'an", 'npczan'],
  ['loghaire', 'npclog'],
  ['worthless', 'npcdog'],
  ['dog', 'npcdog'],
  ['dante', 'npcdante'],
  ['jormund', 'npcjor'],
  ['thorvald', 'npcthor'],
  ['franklin', 'npcfrank'],
  ['payne', 'npcfrank'],
  ['sebastian', 'npcseb'],
  ['vollinger', 'npcvoll'],
  ['perriman', 'npcperr'],
  ['geoffrey', 'npcgeof'],
  ['torian', 'npctor'],
  ['bane', 'npcbane'],
  ['arronax', 'npcarr'],
  ['kraka', 'npckrak'],
  ['gorgoth', 'npcgorg'],
  ['waromon', 'npcwar'],
  ['weldo', 'npcweldo'],
  ['tollo', 'npctollo'],
  ['cynthia', 'npccyn'],
  ['swyft', 'npcswyft'],
  ['doc', 'npcdoc'],
  ['roberts', 'npcdoc'],
  ['murgo', 'npcmerg'],
]

function arcanumLevelThreshold(level: number): number {
  if (level <= 1) return 0
  let total = 0
  for (let lv = 1; lv < level; lv++) {
    total += 1000 + Math.max(0, lv - 1) * 100
  }
  return total
}

function arcanumXpProgress(xp: number, level: number): { readonly percent: number; readonly nextThreshold: number } {
  const safeLv = Math.max(1, level)
  const floorXp = arcanumLevelThreshold(safeLv)
  const ceilXp = arcanumLevelThreshold(safeLv + 1)
  const span = Math.max(1, ceilXp - floorXp)
  const into = Math.max(0, xp - floorXp)
  return {
    percent: Math.min(100, Math.max(0, Math.round((into / span) * 100))),
    nextThreshold: ceilXp,
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function isSpellKnownInSet(
  known: ReadonlySet<string>,
  sp: { readonly spellId: number; readonly name: string },
): boolean {
  return known.has(sp.name) || known.has(String(sp.spellId))
}

const overlayHtmlCache = new WeakMap<HTMLElement, string>()

function setOverlayHtml(host: HTMLElement, html: string, onUpdated?: () => void): boolean {
  if (overlayHtmlCache.get(host) === html) return false
  overlayHtmlCache.set(host, html)
  host.innerHTML = html
  onUpdated?.()
  return true
}

function ensureOverlayHost(
  widget: GuiWidget | undefined,
  overlayId: string,
  rect: { left: number; top: number; width: number; height: number },
): HTMLElement | null {
  const root = widget?.element
  if (!(root instanceof HTMLElement)) return null
  let host = root.querySelector<HTMLElement>(`[data-oa-gui-overlay="${overlayId}"]`)
  if (!host) {
    host = document.createElement('div')
    host.setAttribute('data-oa-gui-overlay', overlayId)
    host.className = `oa-sprite-overlay oa-sprite-overlay--${overlayId}`
    root.appendChild(host)
  }
  host.style.position = 'absolute'
  host.style.left = `${rect.left}px`
  host.style.top = `${rect.top}px`
  host.style.width = `${rect.width}px`
  host.style.height = `${rect.height}px`
  host.style.zIndex = '1010'
  host.style.pointerEvents = 'auto'
  return host
}

export class AuthoritativeGuiBridge {
  readonly controller = new ArcanumHudController()
  private readonly client: GameClient
  private readonly callbacks: GuiBridgeCallbacks
  private activeWindow: ExtendedWindowId = 'none'
  private activeBottomDrum: BottomDrumId = 'dialogPanel'
  private hudCollapsed = false
  private showMessageLogInDrum = false
  private actionLog: string[] = []

  private selectedBookTab = 'Note'
  private questFilter: 'all' | 'active' | 'completed' = 'all'
  private bookPageIndex = 0
  private customFieldNotes: string[] = []

  private selectedCharMainTab: 'skillsTab' | 'disciplinesTab' | 'spellsTab' = 'skillsTab'
  private selectedSkillCategory = 'combat'
  private selectedCollege = 'conveyance'
  private selectedDiscipline = 'herbology'
  private selectedSchemeId = 'melee-dodge'

  private selectedSchematicType: 'learned' | 'found' = 'learned'
  private schematicPageIndex = 0

  private selectedInventoryItemId: string | null = null
  private selectedDestinationId: string | null = null
  private mapViewMode: 'world' | 'local' = 'world'
  private localMapRadiusTiles = 42
  private readonly visitedLocalSectors = new Set<string>()
  private readonly customMapNotes: CustomMapNote[] = []
  private activeOverlandEncounter: ActiveOverlandEncounter | null = null
  private mapZoomMode: 'zoomed' | 'whole' = 'whole'
  private mapPanX = -297
  private mapPanY = -1110
  private isDraggingMap = false
  private mapDragStart: [number, number] = [0, 0]

  private assignSlotIndex = 0
  private saveSlotName = 'campaign-1'
  /** Local character-sheet portrait cycling override; null follows the authority. */
  private portraitOverride: string | null = null
  private get heroIdentity(): SelectedHeroIdentity {
    return heroIdentityFromSnapshot(this.controller.viewModel.snapshot?.actor)
  }
  private get selectedPortraitBase(): string {
    return this.portraitOverride ?? this.heroIdentity.portraitBase
  }
  private optionsTab: 'game' | 'video' | 'sound' = 'game'
  private gameOptions = {
    module: 'Arcanum',
    difficulty: 'Moderate',
    violenceFilter: 'Off',
    defaultCombatMode: 'Real Time',
    autoAttack: 'On',
    autoSwitchWeapons: 'Off',
    alwaysRun: 'Off',
    followerSkills: 'On',
    brightness: 50,
    objectLighting: 'On',
    shadows: 'Off',
    showFps: 'Off',
  }
  private activeWrittenDoc: WrittenDocumentView = {
    title: 'The Tarantian — Special Edition',
    kind: 'newspaper',
    pages: [
      'IFS ZEPHYR LOST OVER SHROUDED HILLS\n\nTragedy struck the skies above the Stonewall Range this morning as the pride of the Caladon-Tarant passenger line, the IFS Zephyr, was brought down under mysterious circumstances.\n\nEyewitnesses in Shrouded Hills reported dark flying contraptions pursuing the luxury airship moments before its hydrogen envelope ignited.',
      'SURVIVORS FEARED LOST\n\nLocal constables and Panarii acolytes have dispatched search parties to the mountain crash site.\n\nAnyone bearing a silver ring marked with the initials "G.B." is urged to contact P. Schuyler & Sons in Tarant immediately.',
    ],
  }
  private writtenPageIndex = 0
  private writtenBookmarked = false
  private disposed = false
  private keyListener?: (event: KeyboardEvent) => void
  private syncTimer?: ReturnType<typeof setTimeout>

  private latestInventory: InventoryState | null = null
  private latestCharacter: CharacterState | null = null
  private latestConversation: ConversationState | null = null
  private latestMerchant: MerchantState | null = null
  private latestCompanions: CompanionState | null = null
  private latestExamine: ExamineState | null = null
  private latestJournal: JournalState | null = null
  private latestTravel: TravelState | null = null
  private latestContainer: InteractionState | null = null
  private latestResources: ResourcesSnapshot | null = null

  constructor(client: GameClient, callbacks: GuiBridgeCallbacks) {
    this.client = client
    this.callbacks = callbacks
  }

  private selectedFollowerMenuId: string | null = null
  private recentActiveSkills: [string, string] = ['prowl', 'pickpocket']
  private movementGait: 'walk' | 'run' = 'run'
  private lastCriticalCallout: string | null = null
  private activeTonicBuffs: Array<{
    readonly id: string
    readonly label: string
    readonly speedBonus: number
    readonly fatigueReductionPct: number
    readonly durationMinutes: number
  }> = []
  private extraCarriedStone = 0
  private pcAlignment = 0
  private readonly groundDroppedItems = new Map<string, { readonly id: string; readonly name: string; readonly weight: number }>()
  private hoveredDrumCaption = ''
  private openingVirgilTriggered = false
  private readonly mapDialogueBindings = new Map<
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
  private readonly mapDialogueBindingsLoading = new Set<string>()
  private readonly dialogueGlobalFlags = new Map<number, number>()
  private readonly dialogueGlobalVariables = new Map<number, number>()
  private readonly dialogueLocalFlags = new Map<string, Map<number, number>>()
  private readonly metDialoguePaths = new Set<string>()
  private readonly retailQuestStates = new Map<number, number>()
  private retailScriptIndex: Map<number, string> | null = null
  private retailStoryState = 0
  private activeRetailMerchant: {
    readonly npcName: string
    readonly npcSourceId: string
    readonly containerSourceId: string | null
    merchantGold: number
    items: ItemRow[]
  } | null = null
  private readonly recruitedNpcNames = new Set<string>()
  private retailDescriptions: Record<string, string> = {}
  private retailInvenSources: Record<
    string,
    {
      readonly name: string
      readonly gold: readonly [number, number]
      readonly items: readonly { readonly chance: number; readonly prototype: number }[]
    }
  > = {}
  private retailGameNotes: Record<string, string> = {}
  private retailGameAreas: Record<
    string,
    {
      readonly id: number
      readonly name: string
      readonly description: string
      readonly tile: readonly [number, number]
      readonly labelOffset: readonly [number, number]
    }
  > = {}
  private retailQuestLog: {
    quests: Record<string, string>
    rumors: Record<string, string>
    reputations: Record<string, string>
    storyStates: Record<string, string>
  } = { quests: {}, rumors: {}, reputations: {}, storyStates: {} }
  private retailRulesLoaded = false
  private readonly retailLootInventories = new Map<string, ItemRow[]>()
  private readonly lootedRetailItems: ItemRow[] = []
  private activeRetailLootSourceId: string | null = null
  private readonly discoveredAreaIds = new Set<number>([2])
  private currentOverlandAreaId = 2
  private readonly recordedRumors: string[] = []
  private readonly knownRumorIds = new Set<number>()
  private readonly localEquippedSlots = new Map<EquipmentSlot, ItemRow>()
  private readonly recruitedFollowerOrders = new Map<string, 'follow' | 'wait'>()
  private readonly recruitedFollowerEntities = new Map<string, Record<string, unknown>>()
  private readonly retailCombatStats = new Map<string, { hp: number; maxHp: number }>()
  private retailXpEarned = 0
  private retailKills = 0
  private persuasionQuarterRanks = 0
  private readonly allocatedAttributeBonuses = new Map<string, number>()
  private readonly localSkillRanks = new Map<string, number>()
  private readonly localSkillTraining = new Map<string, 'none' | 'apprentice' | 'expert' | 'master'>()
  private readonly completedPaganAltars = new Set<string>()
  private readonly activePaganBlessings = new Map<string, string>()
  private readonly learnedSpellIds = new Set<number>()
  private readonly learnedFoundSchematicIds = new Set<string>()
  private readonly consumedShopQuantities = new Map<string, number>()
  private readonly unlockedWorldLockIds = new Set<string>()
  private readonly jammedWorldLockIds = new Set<string>()
  private readonly spottedWorldTrapIds = new Set<string>()
  private readonly disarmedWorldTrapIds = new Set<string>()
  private readonly pickpocketedWorldNpcIds = new Set<string>()
  private readonly itemDurability = new Map<string, { condition: number; maxCondition: number }>()
  private inspectedCompanionName: string | null = null
  private readonly companionInventories = new Map<string, ItemRow[]>()
  private readonly companionEquippedSlots = new Map<string, Map<EquipmentSlot, ItemRow>>()
  private readonly summonedAllies: SummonedConstructAlly[] = []
  private readonly activeInjuries: ActiveCharacterInjury[] = []
  private readonly recordedScars: string[] = []
  private poisonLevel = 0
  private epilogueCompleted = false
  private epilogueEndingId: string | null = null
  private readonly campaignSlotMemory = new Map<string, Record<string, unknown>>()
  pendingDialogueScriptPromise: Promise<void> | null = null
  private activeRetailDialogue: {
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
      readonly iq: number
      readonly target: number
      readonly conditions?: string
      readonly effects?: string
    }[]
    readonly appliedNodes: Set<number>
    nodeId: number
  } | null = null
  private unsubscribePostRender?: () => void
  private activePortholeSpec: { readonly left: number; readonly top: number; readonly bezelSprite: string } | null =
    null
  private portholeCanvas: HTMLCanvasElement | null = null
  private portholeCtx: CanvasRenderingContext2D | null = null

  attach(): void {
    const mgr = this.client?.guiManager as { findWidget?: unknown; getSprite?: unknown } | null | undefined
    if (!mgr || typeof mgr.findWidget !== 'function' || typeof mgr.getSprite !== 'function') return
    if (typeof globalThis !== 'undefined') {
      ;(globalThis as Record<string, unknown>).__oaGuiBridge = this
    }
    preloadStandardBitmapFonts(this.client.guiManager)
    void preloadAllInterfaceSprites(this.client.guiManager).then(() => {
      if (!this.disposed) {
        preloadStandardBitmapFonts(this.client.guiManager)
        this.scheduleSync(0)
      }
    })
    this.ensureRetailRuleTables()
    this.bindUiEvents()
    this.bindClientEvents()
    this.bindKeyboard()
    this.unsubscribePostRender = this.client.subscribePostRender?.(info => this.drawPortholeFrame(info))
    this.scheduleSync(60)
    this.scheduleSync(250)
  }

  private ensureRetailRuleTables(): void {
    if (this.retailRulesLoaded || typeof fetch !== 'function') return
    this.retailRulesLoaded = true
    void Promise.all([
      fetch('asset://rules/Description.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('asset://rules/InvenSource.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('asset://rules/GameNotes.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('asset://rules/GameAreas.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('asset://rules/GameQuestLog.json')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([descRaw, invRaw, notesRaw, areasRaw, qlogRaw]) => {
      if (this.disposed) return
      if (descRaw && typeof descRaw === 'object' && !Array.isArray(descRaw)) {
        this.retailDescriptions = descRaw as Record<string, string>
      }
      if (invRaw && typeof invRaw === 'object' && !Array.isArray(invRaw)) {
        this.retailInvenSources = invRaw as Record<
          string,
          {
            readonly name: string
            readonly gold: readonly [number, number]
            readonly items: readonly { readonly chance: number; readonly prototype: number }[]
          }
        >
      }
      if (notesRaw && typeof notesRaw === 'object' && !Array.isArray(notesRaw)) {
        this.retailGameNotes = notesRaw as Record<string, string>
      }
      if (areasRaw && typeof areasRaw === 'object' && !Array.isArray(areasRaw)) {
        this.retailGameAreas = areasRaw as Record<
          string,
          {
            readonly id: number
            readonly name: string
            readonly description: string
            readonly tile: readonly [number, number]
            readonly labelOffset: readonly [number, number]
          }
        >
      }
      if (qlogRaw && typeof qlogRaw === 'object' && !Array.isArray(qlogRaw)) {
        const q = qlogRaw as Partial<typeof this.retailQuestLog>
        this.retailQuestLog = {
          quests: q.quests ?? {},
          rumors: q.rumors ?? {},
          reputations: q.reputations ?? {},
          storyStates: q.storyStates ?? {},
        }
      }
      this.scheduleSync(0)
    })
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

  private lookupEntityDialogueBinding(sourcePath?: string): {
    readonly dialogId: number | null
    readonly dialoguePath: string | null
    readonly firstHeartbeatId: number | null
    readonly nameIndex?: number | null
    readonly descIndex?: number | null
  } | null {
    if (!sourcePath) return null
    const snap = this.controller.viewModel.snapshot as { mapId?: string } | null | undefined
    const clientMap = (this.client as unknown as { map?: { id?: string; name?: string } }).map
    const mapName = snap?.mapId || clientMap?.id || clientMap?.name || ''
    if (mapName && !this.mapDialogueBindings.has(mapName)) this.ensureMapDialogueBindings(mapName)
    const bindings = mapName ? this.mapDialogueBindings.get(mapName) : undefined
    if (!bindings) return null
    if (bindings[sourcePath]) return bindings[sourcePath]!
    const prefix = mapName ? `${mapName}/` : ''
    if (prefix && sourcePath.startsWith(prefix) && bindings[sourcePath.slice(prefix.length)]) {
      return bindings[sourcePath.slice(prefix.length)]!
    }
    const lower = sourcePath.toLowerCase()
    for (const [k, v] of Object.entries(bindings)) {
      const kl = k.toLowerCase()
      if (kl === lower || lower.endsWith(kl) || kl.endsWith(lower)) return v
    }
    return null
  }

  resolveEntityDisplayName(ent: unknown): string {
    if (!ent || typeof ent !== 'object') return 'Object'
    const rec = ent as {
      sourcePath?: string
      base?: { type?: string; prototype?: number; descIndex?: number; nameIndex?: number }
      critter?: { descUnknown?: number }
      item?: { descriptionUnknown?: number; descriptionEffects?: number }
    }
    const spLower = (rec.sourcePath ?? '').toLowerCase()
    if (spLower.includes('cd485541') || spLower.includes('99e92c8cb0e9')) {
      return 'Pillar of Truth'
    }
    if (spLower.includes('6b6f22e4')) {
      return "Kryggird's Falchion"
    }
    if (spLower.includes('cfd5ed68')) {
      return 'The Vendigroth Device'
    }
    if (spLower.includes('99609a59')) {
      return "The Warven's Crystal"
    }
    if (spLower.includes('3de88d4c')) {
      return "Pelojian's Amulet"
    }
    if (spLower.includes('fa006f32')) {
      return 'Mural of Enlightenment'
    }
    if (spLower.includes('79cb6bb1')) {
      return "Arronax's Magickal Shell"
    }
    if (spLower.includes('08ec7bf7')) {
      return "Torian Kel's Ancestral Sword"
    }
    if (spLower.includes('87ace252')) {
      return 'Ceremonial Silver Dagger'
    }
    if (spLower.includes('b5b59aa0')) {
      return 'The Dragon Pool'
    }
    if (spLower.includes('fd3227ac')) {
      return 'Void Ring'
    }
    for (const altar of PAGAN_GOD_ALTARS) {
      if (altar.uuids.some(u => spLower.includes(u))) return altar.altarLabel
    }
    if (spLower.includes('92f034ea') || rec.base?.prototype === 15202 || rec.base?.nameIndex === 5683)
      return 'Heartstone'
    if (spLower.includes('446a5060') || rec.base?.prototype === 15204 || rec.base?.nameIndex === 5685)
      return 'Lava Rock'
    if (spLower.includes('1210de31') || rec.base?.prototype === 10145 || rec.base?.nameIndex === 3609)
      return 'Passion Root'
    if (spLower.includes('26ac1c90') || rec.base?.prototype === 15205 || rec.base?.nameIndex === 5686)
      return 'Olive Branch'
    if (
      spLower.includes('44f862b4') ||
      rec.base?.prototype === 15151 ||
      rec.base?.prototype === 15221 ||
      rec.base?.prototype === 15224 ||
      rec.base?.nameIndex === 5684
    )
      return 'Ruby'
    if (spLower.includes('9ab405ca') || rec.base?.prototype === 15207 || rec.base?.nameIndex === 5687)
      return 'Black Diamond'
    if (
      spLower.includes('0432a08a') ||
      spLower.includes('1d0a69df') ||
      rec.base?.prototype === 15206 ||
      rec.base?.nameIndex === 5688
    )
      return 'Geode'
    if (rec.base?.prototype === 15201 || rec.base?.nameIndex === 5682) return "Li'tani"
    if (rec.base?.prototype === 15210 || rec.base?.nameIndex === 5691) return 'Mnura Coin'
    if (spLower.includes('63cd9da0')) return 'Virgil'
    if (spLower.includes('afd80937')) return 'Sogg Mead Mug'
    if (spLower.includes('fc519f79')) return 'Magnus'
    if (spLower.includes('ec9330e4')) return 'Raven'
    if (spLower.includes('5539e886')) return 'Loghaire Thunder Stone'
    if (spLower.includes('e90e8753')) return 'Arronax'
    if (spLower.includes('cb2ad2c9')) return 'Jayna Stiles'
    if (spLower.includes('3e7f79b1')) return 'Dante'
    if (spLower.includes('e07079e8')) return 'Geoffrey Tarrelond-Ashe'
    if (spLower.includes('4815e655')) return 'Worthless Mutt'
    if (spLower.includes('6657c4ad')) return 'Torian Kel'
    if (spLower.includes('6d349471') || spLower.includes('4b467a53')) return 'Vollinger'
    if (spLower.includes('32d4bd4e')) return 'Sebastian'
    if (spLower.includes('98f7dae0')) return 'Franklin Payne'
    if (spLower.includes('7ecfbfc3')) return "Z'an Al'urin"
    if (spLower.includes('5ce10335')) return 'Gorgoth'
    if (spLower.includes('7681b1d3')) return 'Kraka-tur'
    if (spLower.includes('88ebc896')) return 'The Bane of Kree'
    const base = rec.base
    const fallback = base?.type === 'Container' ? 'Chest' : base?.type === 'Portal' ? 'Door' : (base?.type ?? 'Object')
    const binding = this.lookupEntityDialogueBinding(rec.sourcePath)
    if (binding) {
      const byBindDesc = this.resolveRetailDescription(binding.descIndex ?? null, null, '')
      if (byBindDesc && !/^Shopkeeper\s*\d*$/i.test(byBindDesc)) return byBindDesc
      const byBindName = this.resolveRetailDescription(binding.nameIndex ?? null, null, '')
      if (byBindName && !/^Shopkeeper\s*\d*$/i.test(byBindName)) return byBindName
      if (byBindDesc) return byBindDesc
    }
    const byCritter = this.resolveRetailDescription(rec.critter?.descUnknown ?? null, null, '')
    if (byCritter) return byCritter
    const byNameIdx = this.resolveRetailDescription(base?.nameIndex ?? null, null, '')
    const isPlaceholderDesc = (s: string) => /^Generic Item\b|^Written Item\b|^Item$/i.test(s.trim())
    const byItem = this.resolveRetailDescription(
      rec.item?.descriptionUnknown ?? rec.item?.descriptionEffects ?? null,
      null,
      '',
    )
    if (byItem && !(isPlaceholderDesc(byItem) && byNameIdx)) return byItem
    const byBase = this.resolveRetailDescription(base?.descIndex ?? null, base?.prototype ?? null, '')
    if (byBase && !(isPlaceholderDesc(byBase) && byNameIdx)) return byBase
    return byNameIdx || byItem || byBase || fallback
  }

  private enrichItemLabel(rawLabel: string | undefined, prototypeId?: number, entityId?: string): string {
    const clean = (rawLabel ?? '').trim()
    if (entityId) {
      const idLower = entityId.toLowerCase()
      if (idLower.includes('6b6f22e4')) return "Kryggird's Falchion"
      if (idLower.includes('cfd5ed68')) return 'The Vendigroth Device'
      if (idLower.includes('99609a59')) return "The Warven's Crystal"
      if (idLower.includes('3de88d4c')) return "Pelojian's Amulet"
      if (idLower.includes('08ec7bf7')) return "Torian Kel's Ancestral Sword"
      if (idLower.includes('87ace252')) return 'Ceremonial Silver Dagger'
      if (idLower.includes('fd3227ac')) return 'Void Ring'
      if (idLower.includes('92f034ea')) return 'Heartstone'
      if (idLower.includes('446a5060')) return 'Lava Rock'
      if (idLower.includes('1210de31')) return 'Passion Root'
      if (idLower.includes('26ac1c90')) return 'Olive Branch'
      if (idLower.includes('44f862b4')) return 'Ruby'
      if (idLower.includes('9ab405ca')) return 'Black Diamond'
      if (idLower.includes('0432a08a') || idLower.includes('1d0a69df')) return 'Geode'
    }
    if (clean.startsWith('crafted:')) {
      return clean
        .slice(8)
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase())
    }
    const genericNames = new Set([
      '',
      'Item',
      'Generic',
      'Food',
      'Weapon',
      'Armor',
      'Written',
      'Written item',
      'Scroll',
      'Key',
      'Ammo',
    ])
    if (clean && !genericNames.has(clean)) return clean
    if (entityId) {
      const entities = (this.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
        .world?.entityManager?.entities
      if (entities && typeof entities.values === 'function') {
        for (const ent of entities.values()) {
          const e = ent as { id?: string; sourcePath?: string }
          if (e?.sourcePath === entityId || e?.id === entityId) {
            const resolved = this.resolveEntityDisplayName(ent)
            if (resolved && !genericNames.has(resolved)) return resolved
            break
          }
        }
      }
    }
    if (prototypeId !== undefined) {
      const resolved = this.resolveRetailDescription(null, prototypeId, '')
      if (resolved) return resolved
    }
    return clean || 'Item'
  }

  private mapStartingShopSnapItem(it: {
    readonly id: string
    readonly name: string
    readonly quantity: number
    readonly category: string
  }): ItemRow | null {
    const consumed = this.consumedShopQuantities.get(it.id) ?? 0
    const lower = it.name.toLowerCase()
    if (lower.startsWith('arrows')) {
      const total = it.quantity * 20 - consumed
      if (total <= 0) return null
      return { id: it.id, label: 'Arrow', quantity: total, type: 'Ammo', prototypeId: 7001 }
    }
    if (lower.startsWith('bullets')) {
      const total = it.quantity * 20 - consumed
      if (total <= 0) return null
      return { id: it.id, label: 'Bullet', quantity: total, type: 'Ammo', prototypeId: 7002 }
    }
    const rem = it.quantity - consumed
    if (rem <= 0) return null
    if (lower.includes('revolver'))
      return { id: it.id, label: 'Revolver', quantity: rem, type: 'Weapon', prototypeId: 6041 }
    if (lower.includes('short bow'))
      return { id: it.id, label: 'Short Bow', quantity: rem, type: 'Weapon', prototypeId: 6014 }
    if (lower.includes('rapier'))
      return { id: it.id, label: 'Rapier', quantity: rem, type: 'Weapon', prototypeId: 6011 }
    if (lower.includes('dagger'))
      return { id: it.id, label: 'Dagger', quantity: rem, type: 'Weapon', prototypeId: 6001 }
    if (lower.includes('leather armor'))
      return { id: it.id, label: 'Leather Armor', quantity: rem, type: 'Armor', prototypeId: 8005 }
    if (lower.includes('cloak') || lower.includes('jacket'))
      return { id: it.id, label: it.name, quantity: rem, type: 'Armor', prototypeId: 8001 }
    if (lower.includes('lockpick'))
      return { id: it.id, label: 'Lockpicks', quantity: rem, type: 'Generic', prototypeId: 12004 }
    if (lower.includes('schematic'))
      return { id: it.id, label: it.name, quantity: rem, type: 'Generic', prototypeId: 15180 }
    return { id: it.id, label: it.name, quantity: rem, type: 'Food', prototypeId: 10040 }
  }

  private consumeInventoryAmmo(ammoKind: 'bullet' | 'arrow'): { consumed: boolean; remaining: number } {
    const matchAmmo = (row: ItemRow) => {
      const l = row.label.toLowerCase()
      return ammoKind === 'bullet' ? /\bbullet/i.test(l) : /\barrow/i.test(l)
    }
    const lootIdx = this.lootedRetailItems.findIndex(matchAmmo)
    if (lootIdx >= 0) {
      const cur = this.lootedRetailItems[lootIdx]!
      const q = cur.quantity ?? 1
      if (q > 1) this.lootedRetailItems[lootIdx] = { ...cur, quantity: q - 1 }
      else this.lootedRetailItems.splice(lootIdx, 1)
    } else {
      const shopItem = this.getUnifiedInventoryItems().find(r => r.id.startsWith('shop-start:') && matchAmmo(r))
      if (!shopItem) return { consumed: false, remaining: 0 }
      this.consumedShopQuantities.set(shopItem.id, (this.consumedShopQuantities.get(shopItem.id) ?? 0) + 1)
    }
    const remaining = this.getUnifiedInventoryItems()
      .filter(matchAmmo)
      .reduce((sum, r) => sum + (r.quantity ?? 1), 0)
    return { consumed: true, remaining }
  }

  getUnifiedInventoryItems(): ItemRow[] {
    const native = this.latestInventory?.items ?? []
    const snap = this.controller.viewModel.snapshot
    const snapItems = snap?.actor.inventory ?? []
    const shopDone = snap?.actor.startingShopCompleted === true
    const baseRows: ItemRow[] =
      native.length > 0
        ? native.map(it => ({
            ...it,
            label: this.enrichItemLabel(it.label, it.prototypeId, it.id),
          }))
        : snapItems
            .filter(it => !it.id.startsWith('crafted-crafted:') && !it.id.startsWith('shop-start:'))
            .filter(it => !(shopDone && (it.id === 'starter-dagger-0' || it.id === 'starter-salve-0')))
            .map(it => {
              const rem = it.quantity - (this.consumedShopQuantities.get(it.id) ?? 0)
              return {
                id: it.id,
                label: this.enrichItemLabel(it.name, undefined, it.id),
                quantity: rem,
                type: it.category,
              }
            })
            .filter(it => (it.quantity ?? 1) > 0)
    const seen = new Set(baseRows.map(r => r.id))
    for (const it of snapItems) {
      if (it.id.startsWith('shop-start:') && !seen.has(it.id)) {
        const mapped = this.mapStartingShopSnapItem(it)
        if (mapped) {
          seen.add(mapped.id)
          baseRows.push(mapped)
        }
      }
    }
    for (const extra of this.lootedRetailItems) {
      if (!seen.has(extra.id)) {
        seen.add(extra.id)
        baseRows.push(extra)
      }
    }
    const equippedSlotByItem = new Map<string, EquipmentSlot>()
    for (const [slot, item] of this.localEquippedSlots.entries()) {
      equippedSlotByItem.set(item.id, slot)
    }
    return baseRows.map(row => {
      const localSlot = equippedSlotByItem.get(row.id)
      return localSlot && !row.equippedSlot ? { ...row, equippedSlot: localSlot } : row
    })
  }

  private inferEquipmentSlot(item: { label: string; type?: string }): EquipmentSlot | null {
    const l = item.label.toLowerCase()
    const t = (item.type ?? '').toLowerCase()
    if (
      t === 'weapon' ||
      /dagger|sword|axe|mace|hammer|staff|bow|rifle|pistol|gun|revolver|flintlock|rapier|blade|falchion/.test(l)
    )
      return 'weapon'
    if (l.includes('shield')) return 'shield'
    if (
      l.includes('helmet') ||
      l.includes('helm') ||
      l.includes('hat') ||
      /\bcap\b/.test(l) ||
      l.includes('chapeau') ||
      l.includes('spectacle') ||
      l.includes('glasses') ||
      l.includes('goggle') ||
      l.includes('eye gear')
    )
      return 'helmet'
    if (l.includes('glove') || l.includes('gauntlet')) return 'gauntlets'
    if (l.includes('boot') || l.includes('shoe')) return 'boots'
    if (l.includes('amulet') || l.includes('medallion') || l.includes('necklace')) return 'medallion'
    if (l.includes('ring'))
      return this.localEquippedSlots.has('ring1') && !this.localEquippedSlots.has('ring2') ? 'ring2' : 'ring1'
    if (t === 'armor' || /jacket|suit|coat|robe|armor|leather|mail|\bplate\b|dress/.test(l)) return 'torso'
    return null
  }

  async useOrEquipInventoryItem(
    queryOrId: string,
  ): Promise<{ ok: boolean; action?: string; item?: string; slot?: string; documentTitle?: string; error?: string }> {
    const q = queryOrId.trim()
    if (!q) return { ok: false, error: 'Expected item id or name' }
    const qLower = q.toLowerCase()
    const allItems = this.getUnifiedInventoryItems()
    const found = allItems.find(
      i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
    )
    if (!found) return { ok: false, error: `No inventory item matched "${q}"` }

    const lower = found.label.toLowerCase()
    if (lower.includes('passport')) {
      this.dialogueGlobalFlags.set(2130, 1)
      const rumor =
        "Preston Radcliffe's passport identifies him as an elderly passenger from Tarant aboard the doomed IFS Zephyr."
      if (!this.recordedRumors.includes(rumor)) this.recordedRumors.push(rumor)
      this.pushLog("Examined Preston Radcliffe's Passport — recorded clue in Logbook.")
      this.openWrittenDocument({
        title: 'Preston Radcliffe — Passport',
        kind: 'note',
        pages: [
          'UNITED KINGDOM OF TARANT — PASSENGER PASSPORT\n\nBearer: Preston Radcliffe\nResidence: Tarant\nVessel: I.F.S. Zephyr (Caladon → Tarant Inaugural Flight)\n\n[A blood-stained passport recovered from the dying gnome at the crash site. Whatever drove him onto the Zephyr with the silver signet ring began in Tarant or Roseborough.]',
        ],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Preston Radcliffe — Passport' }
    }
    if (lower.includes('matchbook')) {
      const rumor =
        "A matchbook from The Roseborough Inn was found on Preston Radcliffe's body. Someone in Shrouded Hills may recognize his effects."
      if (!this.recordedRumors.includes(rumor)) this.recordedRumors.push(rumor)
      this.pushLog('Examined Matchbook from The Roseborough Inn — recorded clue in Logbook.')
      this.openWrittenDocument({
        title: 'Matchbook — The Roseborough Inn',
        kind: 'note',
        pages: [
          'THE ROSEBOROUGH INN\n"Finest Lodging on the Southern Coast"\n\n[Inside the matchbook cover, several matches have been struck. Preston Radcliffe stayed at the Roseborough Inn shortly before boarding the I.F.S. Zephyr.]',
        ],
      })
      return {
        ok: true,
        action: 'examine-document',
        item: found.label,
        documentTitle: 'Matchbook — The Roseborough Inn',
      }
    }
    if (lower.includes('purchase order') || lower.includes('telegram') || found.id.includes('AE1C189D')) {
      this.dialogueGlobalFlags.set(1022, 1)
      if (this.retailStoryState < 2) this.retailStoryState = 2
      for (const qDone of [1010, 1011]) {
        if ((this.retailQuestStates.get(qDone) ?? 0) < 4) {
          this.retailQuestStates.set(qDone, 4)
          void this.dispatchBeta('update-shared-quest', { questId: `quest-${qDone}`, status: 'completed' })
        }
      }
      if ((this.retailQuestStates.get(1012) ?? 0) < 2) {
        this.retailQuestStates.set(1012, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1012', status: 'accepted' })
      }
      const rText =
        this.retailQuestLog.rumors['2038'] ??
        'P. Schuyler & Sons sold the silver signet ring ("G.B.") to the Tarant industrialist Gilbert Bates.'
      this.knownRumorIds.add(2038)
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      const noteText =
        'P. SCHUYLER & SONS — CUSTOM SIGNET ORDER\n\nItem: Sterling Silver Signet Ring, engraved "G.B."\nPurchaser: Gilbert Bates, Bates Estate, Tarant\nStatus: Delivered & Paid in Full'
      this.pushLog("Examined Signet Ring Purchase Order — Gilbert Bates is the ring's original owner!")
      this.openWrittenDocument({
        title: found.label,
        kind: 'note',
        pages: [noteText],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: found.label }
    }
    if (
      found.id.includes('FECE330C') ||
      found.prototypeId === 14086 ||
      lower.includes("gorad's note") ||
      lower.includes("k'an hua")
    ) {
      this.dialogueGlobalFlags.set(1099, 1)
      this.dialogueGlobalFlags.set(2744, 1)
      if (this.retailStoryState < 15) this.retailStoryState = 15
      if ((this.retailQuestStates.get(1016) ?? 0) < 4) {
        this.retailQuestStates.set(1016, 4)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1016', status: 'completed' })
      }
      this.discoveredAreaIds.add(4)
      const rText =
        this.retailQuestLog.rumors['2104'] ??
        "K'an Hua's note in M'in Gorad's chamber reveals that the Black Mountain Clan is being worked in the Void to hasten Arronax's return, and orders the destruction of the Vendigroth Device."
      this.knownRumorIds.add(2104)
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      const noteText = (
        this.retailGameNotes['1030'] ??
        "Stennar's escape from the Void using the unfinished gate pushed our timetable back a fair amount. The dwarves are now being worked twice as hard to facilitate the imminent return of Arronax. Please report on your progress in regards to the Vendigroth matter. We must destroy the device in order to ensure the success of our plan.\n\n— K'an Hua"
      ).replaceAll('\r\n', '\n')
      this.pushLog("Examined K'an Hua's Note to M'in Gorad — Arronax's return & the Vendigroth plot revealed!")
      this.openWrittenDocument({
        title: "K'an Hua's Note to M'in Gorad",
        kind: 'note',
        pages: [noteText],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: "K'an Hua's Note to M'in Gorad" }
    }
    if (found.id.includes('A7A20E8D') || lower.includes('horror among') || lower.includes('dark elves')) {
      if (this.retailStoryState < 14) this.retailStoryState = 14
      this.knownRumorIds.add(2005)
      this.knownRumorIds.add(2001)
      const rText =
        this.retailQuestLog.rumors['2005'] ??
        "Renford A. Terwilliger's forbidden volume 'Horror Among the Dark Elves' pins the hidden dark-elf city of T'sen-Ang deep within the northern Glimmering Forest."
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      for (const qDone of [1020, 1022]) {
        this.retailQuestStates.set(qDone, 4)
        void this.dispatchBeta('update-shared-quest', { questId: `quest-${qDone}`, status: 'completed' })
      }
      this.discoveredAreaIds.add(16)
      const noteText = (
        this.retailGameNotes['1230'] ??
        "HORROR AMONG THE DARK ELVES\nBy Renford A. Terwilliger\n\nDedicated to dearest Raven of Qintarra.\n\nBeyond the misty canopies west of Qintarra, at the northern edge of the Glimmering Forest, stand the blood-soaked treetops of T'sen-Ang — stronghold of M'in Gorad and the Dark Elves who broke from the Silver Lady's rule in the Age of Legends."
      ).replaceAll('\r\n', '\n')
      this.pushLog("Read 'Horror Among the Dark Elves' — T'sen-Ang (#16) marked on World Map!")
      this.openWrittenDocument({
        title: 'Horror Among the Dark Elves — Renford A. Terwilliger',
        kind: 'book',
        pages: [noteText],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Horror Among the Dark Elves' }
    }
    if (found.id.includes('1C7A4BAC') || lower.includes('curse of t') || lower.includes("t'sen-ang")) {
      if (this.retailStoryState < 12) this.retailStoryState = 12
      this.knownRumorIds.add(2099)
      const rText =
        this.retailQuestLog.rumors['2099'] ??
        "'The Curse of T'sen-Ang' notes that the last surviving copy of Terwilliger's 'Horror Among the Dark Elves' passed into the estate of Victor Misk in Caladon."
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      this.discoveredAreaIds.add(4)
      for (const qAcc of [1022, 1048]) {
        if ((this.retailQuestStates.get(qAcc) ?? 0) < 2) {
          this.retailQuestStates.set(qAcc, 2)
          void this.dispatchBeta('update-shared-quest', { questId: `quest-${qAcc}`, status: 'accepted' })
        }
      }
      this.pushLog("Read 'The Curse of T'sen-Ang' — Caladon (#4) marked on World Map!")
      this.openWrittenDocument({
        title: "The Curse of T'sen-Ang",
        kind: 'book',
        pages: [
          "THE CURSE OF T'SEN-ANG\n\nEvery collector who possessed Renford A. Terwilliger's suppressed account, 'Horror Among the Dark Elves', met an untimely end. The sole remaining volume was last catalogued in the private collection of Victor Misk of Caladon, whose family plot lies in Roseborough.",
        ],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: "The Curse of T'sen-Ang" }
    }
    if (found.id.includes('DA52E2FD') || lower.includes('terwilliger')) {
      if (this.retailStoryState < 11) this.retailStoryState = 11
      this.retailQuestStates.set(1021, 4)
      void this.dispatchBeta('update-shared-quest', { questId: 'quest-1021', status: 'completed' })
      if ((this.retailQuestStates.get(1022) ?? 0) < 2) {
        this.retailQuestStates.set(1022, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1022', status: 'accepted' })
      }
      this.pushLog("Examined Renford A. Terwilliger's Obituary — author of 'Horror Among the Dark Elves'!")
      this.openWrittenDocument({
        title: 'The Tarantian — Obituary of Renford A. Terwilliger',
        kind: 'newspaper',
        pages: [
          "OBITUARY — RENFORD A. TERWILLIGER (1804)\n\nNoted Tarant historian and explorer Renford A. Terwilliger passed away yesterday. Best known for his controversial anthropological monograph 'Horror Among the Dark Elves', Terwilliger maintained until his final days that a hidden dark-elf enclave endures in the Glimmering Forest.",
        ],
      })
      return {
        ok: true,
        action: 'examine-document',
        item: found.label,
        documentTitle: "Renford A. Terwilliger's Obituary",
      }
    }
    if (
      found.id.includes('A4CE79E3') ||
      found.prototypeId === 5214 ||
      lower.includes('saint mannox') ||
      lower.includes('mannox')
    ) {
      this.dialogueGlobalFlags.set(2020, 1)
      this.knownRumorIds.add(2004)
      const rText =
        this.retailQuestLog.rumors['2004'] ??
        "Saint Mannox's hidden journal reveals that K'an Hua betrayed Nasrudin, murdered Mannox by entombing him beneath Roseborough, and forged the Panarii relic cult while Nasrudin sailed across the waters to the Isle of Thanatos."
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      this.pushLog("Read the Journal of Saint Mannox — K'an Hua's betrayal & Nasrudin's voyage to Thanatos uncovered!")
      this.openWrittenDocument({
        title: 'Journal of Saint Mannox',
        kind: 'book',
        pages: [
          "JOURNAL OF SAINT MANNOX\n\nMay Nasrudin forgive my silence. K'an Hua did not witness my ascension — he sealed me within this vault when I uncovered his deceit.\n\nThe skeleton resting beneath the First Panarii Temple in Caladon is not Nasrudin's, nor did Nasrudin perish upon the mainland. After the Banishment of Arronax, Nasrudin crossed the southern waters to the Isle of Thanatos to keep eternal vigil against the Void.",
        ],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Journal of Saint Mannox' }
    }
    if (
      found.id.includes('8744B48D') ||
      found.id === 'dlg-item-5207' ||
      found.prototypeId === 5207 ||
      lower.includes('discrepancy') ||
      lower.includes('archaeon')
    ) {
      this.dialogueGlobalFlags.set(2037, 1)
      this.dialogueGlobalFlags.set(2040, 1)
      if (this.retailStoryState < 17) this.retailStoryState = 17
      this.discoveredAreaIds.add(3)
      this.knownRumorIds.add(2073)
      const noteText = (
        this.retailGameNotes['1020'] ??
        'I\'ve found a discrepancy in the translations of the Archaeon. We assumed that "southernmost tip of the land" meant the MAINLAND. Not true. This older translation says Nasrudin "crossed the waters" and then laid himself down to rest.\nPerhaps his remains are not here, but on the Isle of Thanatos. The island is southernmost of ANY land in Arcanum.'
      ).replaceAll('\r\n', '\n')
      this.pushLog("Examined Gunther's Archaeon Translation Note — Nasrudin crossed the waters to Thanatos!")
      this.openWrittenDocument({
        title: "Gunther's Archaeon Note",
        kind: 'note',
        pages: [noteText],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: "Gunther's Archaeon Note" }
    }
    if (found.id.includes('5A27E4A1') || lower.includes('thanatos') || lower.includes('ashlag')) {
      this.discoveredAreaIds.add(51)
      this.discoveredAreaIds.add(54)
      this.discoveredAreaIds.add(23)
      this.pushLog(
        "Read Explorer's Journal on Thanatos — Ashlag Village (#51), Land Bridge (#54) & Nasrudin's Sanctuary (#23) marked!",
      )
      this.openWrittenDocument({
        title: 'Expedition Journal — Isle of Thanatos',
        kind: 'book',
        pages: [
          'EXPEDITION TO THE ISLE OF THANATOS\n\nThree weeks ashore upon this mist-choked jungle island. Far to the northeast lies the ruined Village of the Ashlag Tribe, slaughtered by a dreadful beast in the swamps.\n\nBeyond the eastern ridge spans a narrow Land Bridge leading to a secluded headland where the natives whispered an ancient elven sage still walks among the banyan trees.',
        ],
      })
      return {
        ok: true,
        action: 'examine-document',
        item: found.label,
        documentTitle: 'Expedition Journal — Isle of Thanatos',
      }
    }
    if (
      lower.includes("m'in gorad") ||
      lower.includes('gorad') ||
      found.prototypeId === 5203 ||
      found.prototypeId === 14083
    ) {
      const rText =
        this.retailQuestLog.rumors['2046'] ??
        "M'in Gorad's letter proves that dark elves operating through Stillwater arranged the banishment of the Black Mountain Clan."
      this.knownRumorIds.add(2046)
      if (!this.recordedRumors.includes(rText)) this.recordedRumors.push(rText)
      const noteText = (
        this.retailGameNotes['1180'] ??
        this.retailGameNotes['1024'] ??
        "Loghaire,\n\nThe judgement on the Black Mountain Clan has been passed. Make certain they are at the appointed meeting place at the agreed upon time. I speak with the authority of the Silver Lady, Queen of the Elves. If all conditions are not met, we will next meet upon the field of battle.\n\n— M'in Gorad"
      ).replaceAll('\r\n', '\n')
      this.pushLog("Examined M'in Gorad's Letter — dark elves traced to Stillwater & Qintarra!")
      this.openWrittenDocument({
        title: found.label,
        kind: 'note',
        pages: [noteText],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: found.label }
    }
    if (found.id.includes('CFD5ED68') || found.prototypeId === 5616 || lower.includes('vendigroth device')) {
      if (this.retailStoryState < 19) this.retailStoryState = 19
      if ((this.retailQuestStates.get(1028) ?? 0) < 2) {
        this.retailQuestStates.set(1028, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1028', status: 'accepted' })
      }
      this.discoveredAreaIds.add(13)
      this.discoveredAreaIds.add(14)
      this.syncStoryDrivenWorldEntities()
      this.pushLog('Examined The Vendigroth Device — Nasrudin awaits at the Ring of Brodgar!')
      this.openWrittenDocument({
        title: 'The Vendigroth Device',
        kind: 'book',
        pages: [
          "VENDIGROTHIAN SOUL-SEVERANCE APPARATUS\n\nForged in the deepest subterranean vault of Vendigroth on the eve of Arronax's wrath, this intricate brass-and-quartz resonator generates a harmonic anti-necromantic field capable of severing an immortal Void-bound spirit from the mortal plane forever.\n\nReturn immediately to Nasrudin at the Ring of Brodgar outside Roseborough to undergo the Banishment into the Void.",
        ],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'The Vendigroth Device' }
    }
    if (
      found.id.includes('94A676E1') ||
      found.id.includes('A3B8B500') ||
      found.id.includes('06901CF2') ||
      found.id.includes('E890A9B2') ||
      lower.includes('wanderer') ||
      lower.includes('canto')
    ) {
      this.dialogueGlobalFlags.set(2552, 1)
      this.syncStoryDrivenWorldEntities()
      this.pushLog("Read Pelojian's Verses of the Wanderer — the four school symbols align around Pelojian's Pool!")
      this.openWrittenDocument({
        title: 'Verses of the Wanderer — Pelojian of Tulla',
        kind: 'note',
        pages: [
          'VERSES OF THE WANDERER\n\n"First tread the shadow where Phantasm gleams,\nThen cross the threshold of Diviner\'s dreams;\nNext bind the Elements in mortal clay,\nLast speak to Time before the break of day.\nBear my silver amulet unto the pool,\nAnd wake the sleeper of the mystic school."',
        ],
      })
      return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Verses of the Wanderer' }
    }
    if (
      found.prototypeId === 3619 ||
      found.prototypeId === 10124 ||
      lower.includes("dragon's blood") ||
      lower.includes('dragon blood')
    ) {
      const mapId = (this.client as unknown as { map?: { id?: string } }).map?.id ?? ''
      if (mapId === 'Temple of the Derian Ka') {
        this.dialogueGlobalFlags.set(2680, 1)
        const bloodIdx = this.lootedRetailItems.findIndex(i => i.id === found.id)
        if (bloodIdx >= 0) this.lootedRetailItems.splice(bloodIdx, 1)
        this.syncStoryDrivenWorldEntities()
        this.pushLog(
          "Poured the Dragon's Blood over the ancient skeleton — flesh knits upon bone and Torian Kel rises!",
        )
        await this.openRetailDialogue('dialogue/01661torian_kel.json', 'Torian Kel', 68, 1, '6657C4AD', 6616)
        return { ok: true, action: 'revive-torian-kel', item: found.label }
      }
      this.pushLog("Carry the Dragon's Blood into the Temple of the Derian-Ka to restore the cursed skeleton.")
      this.scheduleSync(0)
      return { ok: true, action: 'examine-item', item: found.label }
    }
    if (
      lower.includes('schematic') ||
      lower.includes('pyrotechnic axe') ||
      lower.includes('automaton') ||
      lower.includes("droch's warbringer") ||
      lower.includes('warbringer')
    ) {
      if (
        lower.includes('schematic') ||
        found.type === 'Written' ||
        found.type === 'Scroll' ||
        found.type === 'Generic'
      ) {
        const foundCat = ArcanumHudController.catalogs.schematics.find(
          s =>
            s.source === 'found' &&
            (lower.includes(s.name.toLowerCase()) ||
              s.name.toLowerCase().includes(lower.replace(/\s*schematic\s*/g, '').trim())),
        )
        if (foundCat) {
          const learned = await this.learnFoundSchematic(foundCat.id)
          if (learned.ok) {
            const scIdx = this.lootedRetailItems.findIndex(i => i.id === found.id)
            if (scIdx >= 0) this.lootedRetailItems.splice(scIdx, 1)
            this.selectedDiscipline = foundCat.primaryDiscipline
            this.selectedSchematicType = 'found'
            this.openWindow('schematics')
            return { ok: true, action: 'learn-schematic', item: found.label, documentTitle: foundCat.name }
          }
        }
      }
    }
    if (
      lower.includes('note') ||
      lower.includes('letter') ||
      lower.includes('journal') ||
      lower.includes('wilhemina')
    ) {
      const noteText =
        this.retailGameNotes['1063'] ??
        'My dearest Jared,\n\nI board the I.F.S. Zephyr this morning bound for Tarant. Every newspaper hails this marvel of steam and hydrogen, yet I cannot shake an uneasy chill. Watch for my telegram upon arrival.\n\nForever yours,\nWilhemina'
      this.openWrittenDocument({
        title: found.label,
        kind: 'note',
        pages: [noteText],
      })
      return { ok: true, action: 'read-note', item: found.label, documentTitle: found.label }
    }

    const isWheelClanSpectacles =
      found.prototypeId === 2806 || found.prototypeId === 8227 || lower.includes('spectacle')
    const isPelojiansAmulet =
      found.id.includes('3DE88D4C') ||
      found.prototypeId === 8181 ||
      found.prototypeId === 2848 ||
      lower.includes('pelojian')
    const isKryggirdsFalchion =
      found.id.includes('6B6F22E4') ||
      found.prototypeId === 2008 ||
      lower.includes('kryggird') ||
      lower.includes('falchion')
    if (found.equippedSlot) {
      if (this.localEquippedSlots.get(found.equippedSlot)?.id === found.id) {
        this.localEquippedSlots.delete(found.equippedSlot)
        if (isWheelClanSpectacles) this.dialogueGlobalFlags.set(2095, 0)
        if (isPelojiansAmulet) this.dialogueGlobalFlags.set(2552, 0)
        this.pushLog(`Unequipped ${found.label}.`)
        this.scheduleSync(0)
        return { ok: true, action: 'unequip', item: found.label, slot: found.equippedSlot }
      }
      await this.client.unequipInventorySlot(found.equippedSlot)
      if (isWheelClanSpectacles) this.dialogueGlobalFlags.set(2095, 0)
      if (isPelojiansAmulet) this.dialogueGlobalFlags.set(2552, 0)
      this.pushLog(`Unequipped ${found.label}.`)
      return { ok: true, action: 'unequip', item: found.label, slot: found.equippedSlot }
    }

    if (found.equipSlots && found.equipSlots.length > 0) {
      await this.client.equipInventoryItem(found.id, found.equipSlots[0])
      if (isWheelClanSpectacles) this.dialogueGlobalFlags.set(2095, 1)
      if (isPelojiansAmulet) {
        this.dialogueGlobalFlags.set(2552, 1)
        this.syncStoryDrivenWorldEntities()
      }
      if (isKryggirdsFalchion && this.retailStoryState < 23) this.retailStoryState = 23
      this.pushLog(`Equipped ${found.label}.`)
      return { ok: true, action: 'equip', item: found.label, slot: found.equipSlots[0] }
    }

    const inferredSlot = this.inferEquipmentSlot(found)
    if (inferredSlot) {
      this.localEquippedSlots.set(inferredSlot, { ...found, equippedSlot: inferredSlot })
      if (isWheelClanSpectacles) this.dialogueGlobalFlags.set(2095, 1)
      if (isPelojiansAmulet) {
        this.dialogueGlobalFlags.set(2552, 1)
        this.syncStoryDrivenWorldEntities()
      }
      if (isKryggirdsFalchion && this.retailStoryState < 23) this.retailStoryState = 23
      this.pushLog(`Equipped ${found.label} (${inferredSlot}).`)
      this.scheduleSync(0)
      return { ok: true, action: 'equip', item: found.label, slot: inferredSlot }
    }

    if (/\bautomaton\b|arachnid|clockwork physician|explosive decoy/i.test(lower)) {
      const deployed = this.deployMechanicalConstruct(found.label, found)
      if (deployed.ok) {
        return { ok: true, action: 'deploy-construct', item: found.label }
      }
    }

    if (
      lower.includes('bandage') ||
      lower.includes('medical') ||
      lower.includes('antidote') ||
      lower.includes('cure')
    ) {
      const med = await this.useMedicalHealSkill({
        neutralizePoison: lower.includes('antidote') || lower.includes('cure') || true,
      })
      return { ok: med.ok, action: 'medical-heal', item: found.label }
    }

    if (lower.includes('salve') || lower.includes('potion') || lower.includes('wine') || lower.includes('heal')) {
      void this.dispatchBeta('rest', { kind: '1-hour' }).catch(() => {})
      this.pushLog(`Used ${found.label}.`)
      this.scheduleSync(0)
      return { ok: true, action: 'consume', item: found.label }
    }

    if (this.client.player?.id) {
      await this.client.useInventoryItem(found.id, this.client.player.id).catch(() => {})
    }
    return { ok: true, action: 'use', item: found.label }
  }

  private bindRecruitedFollowerEntity(name: string): void {
    if (this.recruitedFollowerEntities.has(name)) return
    const clientAny = this.client as unknown as {
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      map?: {
        getSectorFromLocation?: (loc: unknown) => {
          getTileFromLocation?: (loc: unknown) => unknown
          removeEntityFromTile?: (tile: unknown, ent: unknown) => void
        } | null
      }
      player?: unknown
    }
    const entities = clientAny.world?.entityManager?.entities
    if (!entities || typeof entities.values !== 'function') return
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      const sp = String(rec.sourcePath ?? '')
      const disp = this.resolveEntityDisplayName(rec)
      if (
        (name === 'Virgil' && sp.includes('63CD9DA0')) ||
        (name.toLowerCase().includes('sogg') && sp.includes('AFD80937')) ||
        (name.toLowerCase().includes('magnus') && sp.includes('FC519F79')) ||
        (name.toLowerCase().includes('raven') && sp.includes('EC9330E4')) ||
        (name.toLowerCase().includes('loghaire') && sp.includes('5539E886')) ||
        (name.toLowerCase().includes('arronax') && sp.includes('E90E8753')) ||
        (name.toLowerCase().includes('jayna') && sp.includes('CB2AD2C9')) ||
        (name.toLowerCase().includes('dante') && sp.includes('3E7F79B1')) ||
        (name.toLowerCase().includes('geoffrey') && sp.includes('E07079E8')) ||
        ((name.toLowerCase().includes('mutt') || name.toLowerCase().includes('dog')) && sp.includes('4815E655')) ||
        (name.toLowerCase().includes('torian') && sp.includes('6657C4AD')) ||
        (name.toLowerCase().includes('vollinger') && (sp.includes('6D349471') || sp.includes('4B467A53'))) ||
        (name.toLowerCase().includes('sebastian') && sp.includes('32D4BD4E')) ||
        ((name.toLowerCase().includes('franklin') || name.toLowerCase().includes('payne')) &&
          sp.includes('98F7DAE0')) ||
        ((name.toLowerCase().includes("z'an") || name.toLowerCase().includes('zan')) && sp.includes('7ECFBFC3')) ||
        (name.toLowerCase().includes('bane') && sp.includes('88EBC896')) ||
        (name.toLowerCase().includes('gorgoth') && sp.includes('5CE10335')) ||
        (name.toLowerCase().includes('kraka') && sp.includes('7681B1D3')) ||
        disp.toLowerCase() === name.toLowerCase()
      ) {
        const loc = (rec.base as { location?: unknown; flags?: { add?: (f: string) => void } } | undefined)?.location
        const flags = (rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags
        flags?.add?.('NoBlock')
        if (loc && clientAny.map?.getSectorFromLocation) {
          const sec = clientAny.map.getSectorFromLocation(loc)
          const tile = sec?.getTileFromLocation?.(loc)
          if (tile) sec?.removeEntityFromTile?.(tile, rec)
        }
        this.recruitedFollowerEntities.set(name, rec)
        if (!this.recruitedFollowerOrders.has(name)) this.recruitedFollowerOrders.set(name, 'follow')
        break
      }
    }
  }

  private syncFollowerPositions(forceSnapNear?: readonly [number, number]): void {
    if (this.recruitedNpcNames.size === 0) return
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: {
        objectGroup?: unknown
        isTileBlocked?: (x: number, y: number) => boolean
        moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
      }
      scene?: { sortGroup?: (group: unknown) => void }
    }
    const pLoc =
      forceSnapNear ??
      (clientAny.player?.base?.location
        ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
        : null)
    if (!pLoc || !clientAny.map) return

    let idx = 0
    const followOffsets: readonly (readonly [number, number])[] = [
      [1, 1],
      [-1, 1],
      [2, 0],
      [0, 2],
      [-2, 0],
      [1, -1],
    ]
    for (const name of this.recruitedNpcNames) {
      this.bindRecruitedFollowerEntity(name)
      if (this.recruitedFollowerOrders.get(name) === 'wait' && !forceSnapNear) continue
      const ent = this.recruitedFollowerEntities.get(name)
      if (!ent) continue
      const base = ent.base as
        | { location?: { x: number; y: number; set?: (xy: [number, number]) => void }; offset?: unknown }
        | undefined
      if (!base?.location) continue
      const curX = Math.round(base.location.x)
      const curY = Math.round(base.location.y)
      const sameMap = ent.map === clientAny.map
      const dist = Math.hypot(curX - pLoc[0], curY - pLoc[1])
      if (!forceSnapNear && sameMap && dist <= 2.6) {
        idx++
        continue
      }
      ent.map = clientAny.map
      let chosen: readonly [number, number] | null = null
      for (let k = 0; k < followOffsets.length; k++) {
        const [dx, dy] = followOffsets[(idx + k) % followOffsets.length]!
        const cx = pLoc[0] + dx
        const cy = pLoc[1] + dy
        if (!clientAny.map.isTileBlocked || !clientAny.map.isTileBlocked(cx, cy)) {
          chosen = [cx, cy]
          break
        }
      }
      if (!chosen) chosen = [pLoc[0] + 1, pLoc[1] + 1]
      if (typeof base.location.set === 'function') {
        base.location.set([chosen[0], chosen[1]])
      } else {
        base.location.x = chosen[0]
        base.location.y = chosen[1]
      }
      const sprite = (
        ent.visual as
          | {
              classes?: {
                current?: {
                  sprite?: {
                    addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                    iso?: { visible?: boolean }
                  }
                }
              }
            }
          | undefined
      )?.classes?.current?.sprite
      if (sprite?.addToScene && clientAny.map.objectGroup) {
        sprite.addToScene(clientAny.map.objectGroup, chosen[0] * 40, chosen[1] * 40, 0, base.offset ?? null)
        if (sprite.iso) sprite.iso.visible = true
        clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
      }
      idx++
    }
  }

  async setCombatMode(
    mode: CombatModeKind,
  ): Promise<{ ok: boolean; mode: CombatModeKind; inTurnBasedCombat: boolean; ap: number; maxAp: number }> {
    await this.dispatchBeta('set-combat-mode', { mode })
    if (mode === 'realtime' && this.controller.viewModel.snapshot?.combat.active) {
      await this.dispatchBeta('end-encounter')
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

  async endTurnBasedRound(): Promise<{
    ok: boolean
    round: number
    ap: number
    maxAp: number
    enemyCounterDamage: number
    error?: string
  }> {
    const snap = this.controller.viewModel.snapshot
    if (!snap?.combat.active) {
      return {
        ok: false,
        round: 0,
        ap: 0,
        maxAp: 0,
        enemyCounterDamage: 0,
        error: 'No active turn-based combat encounter',
      }
    }
    await this.dispatchBeta('end-turn', { resolveAiTurns: true })
    let enemyCounterDamage = 0
    const nearbyHostile = this.findNearbyLivingHostile(3.2)
    if (nearbyHostile) {
      const hasVelorien = this.completedPaganAltars.has('velorien')
      const equippedTorso = this.localEquippedSlots.get('torso')
      if (equippedTorso) this.degradeItemDurability(equippedTorso, 2)
      const armorMitigation = equippedTorso && (this.getItemDurability(equippedTorso)?.condition ?? 100) > 0 ? 2 : 0
      enemyCounterDamage = Math.max(1, Math.round((5 - armorMitigation) * (hasVelorien ? 0.7 : 1)))
      this.pushLog(`${nearbyHostile.name} counter-attacks during the enemy turn for ${enemyCounterDamage} dmg!`)
    }
    const vm = this.controller.viewModel
    const round = vm.snapshot?.combat.round ?? 1
    this.pushLog(`Turn ended — Round ${round} begins (${vm.remainingAp}/${vm.maxAp} AP).`)
    this.scheduleSync(0)
    return { ok: true, round, ap: vm.remainingAp, maxAp: vm.maxAp, enemyCounterDamage }
  }

  isDurableGearItem(item: { readonly id: string; readonly label: string; readonly type?: string }): boolean {
    if (item.id === '__pc_gold__') return false
    const t = (item.type ?? '').toLowerCase()
    const l = item.label.toLowerCase()
    if (t === 'ammo' || t === 'gold' || t === 'food' || t === 'key' || t === 'written' || t === 'scroll') return false
    if (/\bbullet|\barrow|\bcoin|\bgold\b|potion|salve|note|letter|journal|passport|matchbook/i.test(l)) return false
    return t === 'weapon' || t === 'armor' || this.inferEquipmentSlot(item) !== null
  }

  getItemDurability(item: {
    readonly id: string
    readonly label: string
    readonly type?: string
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
    const seeded = { condition: 100, maxCondition: 100 }
    this.itemDurability.set(item.id, seeded)
    return seeded
  }

  private degradeItemDurability(
    item: { readonly id: string; readonly label: string; readonly type?: string } | undefined,
    wearAmount = 2,
  ): { condition: number; maxCondition: number; brokeNow: boolean } | null {
    if (!item) return null
    const cur = this.getItemDurability(item)
    if (!cur) return null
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
  ): Promise<{
    ok: boolean
    item?: string
    itemId?: string
    previousCondition?: number
    condition?: number
    maxCondition?: number
    repairSkillRanks?: number
    repairTraining?: string
    fateUsed?: boolean
    error?: string
  }> {
    const q = (itemQuery ?? this.selectedInventoryItemId ?? '').trim().toLowerCase()
    const equippedCandidates = [...this.localEquippedSlots.values()]
    const invCandidates = this.getUnifiedInventoryItems()
    const allDurable = [
      ...equippedCandidates,
      ...invCandidates.filter(i => !equippedCandidates.some(e => e.id === i.id)),
    ].filter(i => this.isDurableGearItem(i))
    let target = q
      ? allDurable.find(
          i => i.id.toLowerCase() === q || i.id.toLowerCase().includes(q) || i.label.toLowerCase().includes(q),
        )
      : (allDurable.find(
          i => (this.getItemDurability(i)?.condition ?? 100) < (this.getItemDurability(i)?.maxCondition ?? 100),
        ) ?? allDurable[0])
    if (!target) {
      return {
        ok: false,
        error: q ? `No repairable weapon or armor matched "${itemQuery}"` : 'No repairable weapon or armor carried',
      }
    }
    if (typeof options?.preWear === 'number' && options.preWear > 0) {
      this.degradeItemDurability(target, options.preWear)
    }
    const before = this.getItemDurability(target) ?? { condition: 85, maxCondition: 100 }
    const sk = this.getEffectiveSkillState('repair')
    const queuedFate = this.controller.viewModel.snapshot?.actor.queuedFateAction
    if (sk.ranks < 1 && queuedFate !== 'critical-success') {
      const msg = `Cannot field-repair ${target.label}: invest at least 1 rank in Repair (or visit a Blacksmith).`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, item: target.label, itemId: target.id, previousCondition: before.condition, error: msg }
    }
    const startCond = before.condition >= before.maxCondition ? Math.max(1, before.maxCondition - 12) : before.condition
    const res = (await this.dispatchBeta('repair-item', {
      itemId: target.id,
      condition: startCond,
      maxCondition: before.maxCondition,
    })) as { condition?: number; maxCondition?: number; fateUsed?: boolean } | null
    if (!res) {
      return { ok: false, item: target.label, itemId: target.id, error: 'Field repair failed' }
    }
    const nextCond = res.condition ?? before.maxCondition
    const nextMax = res.maxCondition ?? before.maxCondition
    const fateUsed = Boolean(res.fateUsed)
    this.itemDurability.set(target.id, { condition: nextCond, maxCondition: nextMax })
    this.pushLog(
      `Repaired ${target.label} (${startCond}/${before.maxCondition} → ${nextCond}/${nextMax} HP${sk.training === 'master' ? ', Master Repair: 0 max loss' : ''}${fateUsed ? ', Fate Critical!' : ''}).`,
    )
    this.scheduleSync(0)
    return {
      ok: true,
      item: target.label,
      itemId: target.id,
      previousCondition: startCond,
      condition: nextCond,
      maxCondition: nextMax,
      repairSkillRanks: sk.ranks,
      repairTraining: sk.training,
      fateUsed,
    }
  }

  async useNpcService(
    service: 'repair' | 'identify' | 'heal' | 'inn-bed',
    options?: { readonly itemQuery?: string; readonly npcName?: string; readonly spawnUnidentifiedIfNone?: boolean },
  ): Promise<{
    ok: boolean
    service: 'repair' | 'identify' | 'heal' | 'inn-bed'
    npcName: string
    feePaid?: number
    remainingGold?: number
    repairedItems?: readonly string[]
    identifiedItems?: readonly string[]
    calendar?: { day: number; hour: number; minute: number }
    hp?: readonly [number, number]
    fatigue?: readonly [number, number]
    error?: string
  }> {
    const snapBefore = this.controller.viewModel.snapshot
    const goldBefore = snapBefore?.actor.gold ?? 0
    const defaultNpc =
      service === 'identify'
        ? 'Wise Woman'
        : service === 'repair'
          ? (this.activeRetailMerchant?.npcName ?? 'Lloyd Gurloes (Blacksmith)')
          : service === 'inn-bed'
            ? 'Innkeeper'
            : 'Doc Roberts'
    const npcName = options?.npcName?.trim() || defaultNpc

    if (service === 'inn-bed') {
      const fee = 25
      if (goldBefore < fee) {
        const msg = `${npcName}: "A room for the night costs ${fee} gold coins (you carry ${goldBefore})."`
        this.pushLog(msg)
        this.scheduleSync(0)
        return { ok: false, service, npcName, error: msg }
      }
      await this.dispatchBeta('adjust-gold', { delta: -fee })
      await this.dispatchBeta('rest', { kind: 'inn-bed', hostileWithinRange: false })
      const vm = this.controller.viewModel
      const cal = vm.snapshot?.worldClock ?? { day: 2, hour: 8, minute: 0 }
      const remGold = vm.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
      this.pushLog(
        `Rented a warm bed at ${npcName}'s inn (-${fee} gold) — rested until Day ${cal.day}, ${String(cal.hour).padStart(2, '0')}:${String(cal.minute).padStart(2, '0')}. Full Health & Fatigue restored!`,
      )
      this.scheduleSync(0)
      return {
        ok: true,
        service,
        npcName,
        feePaid: fee,
        remainingGold: remGold,
        calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
        hp: [vm.healthVial.current, vm.healthVial.max],
        fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
      }
    }

    const fee = service === 'identify' ? 100 : service === 'heal' ? 50 : 40
    if (goldBefore < fee) {
      const msg = `${npcName}: "That ${service} service costs ${fee} gold coins (you have ${goldBefore})."`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, service, npcName, error: msg }
    }

    if (service === 'identify') {
      const q = (options?.itemQuery ?? '').trim().toLowerCase()
      const hasUnid =
        this.lootedRetailItems.some(it => /^unidentified\b/i.test(it.label)) ||
        (snapBefore?.actor.inventory ?? []).some(it => !it.identified)
      if (!hasUnid && options?.spawnUnidentifiedIfNone) {
        this.lootedRetailItems.push({
          id: `mystery-artifact-${Date.now()}`,
          label: 'Unidentified Magick Ring',
          quantity: 1,
          type: 'Armor',
          prototypeId: 2804,
        })
      }
      const res = (await this.dispatchBeta('merchant-service', { service: 'identify' })) as {
        feePaid?: number
        remainingGold?: number
      } | null
      if (!res) return { ok: false, service, npcName, error: 'Merchant identify command failed' }
      const identifiedItems: string[] = []
      const revealTitle = (rawLabel: string): string => {
        const l = rawLabel.toLowerCase()
        if (l.includes('ring')) return 'Ring of Virility (+2 CN)'
        if (l.includes('dagger') || l.includes('blade')) return 'Arcane Dagger (+4 Magick Dmg)'
        if (l.includes('sword')) return 'Enchanted Broadsword (+6 Dmg)'
        if (l.includes('amulet') || l.includes('medallion')) return "Amulet of N'Tala (+1 ST, +1 CN)"
        if (l.includes('robe') || l.includes('armor')) return 'Charmed Traveller Cloak (+12 AC)'
        return rawLabel.replace(/^Unidentified\s+/i, 'Enchanted ')
      }
      for (let i = 0; i < this.lootedRetailItems.length; i++) {
        const it = this.lootedRetailItems[i]!
        if (!/^unidentified\b/i.test(it.label)) continue
        if (q && !it.label.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) continue
        const revealed = revealTitle(it.label)
        this.lootedRetailItems[i] = { ...it, label: revealed }
        identifiedItems.push(revealed)
      }
      for (const snapIt of this.controller.viewModel.snapshot?.actor.inventory ?? []) {
        if (!snapIt.identified) {
          await this.dispatchBeta('identify-item', { itemId: snapIt.id })
          identifiedItems.push(snapIt.name)
        }
      }
      const remGold = this.controller.viewModel.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
      this.pushLog(
        identifiedItems.length > 0
          ? `${npcName} divined ${identifiedItems.join(', ')} (-${res.feePaid ?? fee} gold)!`
          : `${npcName} inspected your pack — all carried artifacts are now identified (-${res.feePaid ?? fee} gold).`,
      )
      this.scheduleSync(0)
      return { ok: true, service, npcName, feePaid: res.feePaid ?? fee, remainingGold: remGold, identifiedItems }
    }

    if (service === 'repair') {
      const res = (await this.dispatchBeta('merchant-service', { service: 'repair' })) as {
        feePaid?: number
        remainingGold?: number
      } | null
      if (!res) return { ok: false, service, npcName, error: 'Merchant repair command failed' }
      const q = (options?.itemQuery ?? '').trim().toLowerCase()
      const repairedItems: string[] = []
      const candidates = [...this.localEquippedSlots.values(), ...this.getUnifiedInventoryItems()]
      const seen = new Set<string>()
      for (const it of candidates) {
        if (seen.has(it.id) || !this.isDurableGearItem(it)) continue
        seen.add(it.id)
        if (q && !it.label.toLowerCase().includes(q) && !it.id.toLowerCase().includes(q)) continue
        const dur = this.getItemDurability(it)
        if (dur && (dur.condition < dur.maxCondition || q)) {
          this.itemDurability.set(it.id, { condition: dur.maxCondition, maxCondition: dur.maxCondition })
          repairedItems.push(`${it.label} (${dur.maxCondition}/${dur.maxCondition})`)
        }
      }
      const remGold = this.controller.viewModel.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
      this.pushLog(
        repairedItems.length > 0
          ? `${npcName} forged & restored ${repairedItems.join(', ')} (-${res.feePaid ?? fee} gold)!`
          : `${npcName} polished all equipped weapons & armor to 100% durability (-${res.feePaid ?? fee} gold).`,
      )
      this.scheduleSync(0)
      return { ok: true, service, npcName, feePaid: res.feePaid ?? fee, remainingGold: remGold, repairedItems }
    }

    // service === 'heal'
    const res = (await this.dispatchBeta('merchant-service', { service: 'heal' })) as {
      feePaid?: number
      remainingGold?: number
    } | null
    if (!res) return { ok: false, service, npcName, error: 'Healer service command failed' }
    this.activeInjuries.splice(0, this.activeInjuries.length)
    this.poisonLevel = 0
    const vm = this.controller.viewModel
    const remGold = vm.snapshot?.actor.gold ?? Math.max(0, goldBefore - fee)
    this.pushLog(
      `${npcName} tended the party's wounds, purged venom & mended injuries — full Health restored (-${res.feePaid ?? fee} gold)!`,
    )
    this.scheduleSync(0)
    return {
      ok: true,
      service,
      npcName,
      feePaid: res.feePaid ?? fee,
      remainingGold: remGold,
      hp: [vm.healthVial.current, vm.healthVial.max],
      fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
    }
  }

  async gambleWithNpc(
    wagerGold = 50,
    options?: { readonly npcName?: string; readonly forItem?: boolean; readonly roll?: number },
  ): Promise<{
    ok: boolean
    npcName: string
    wagerGold: number
    won: boolean
    goldDelta: number
    remainingGold: number
    wonItem?: string
    gamblingRanks: number
    gamblingTraining: string
    error?: string
  }> {
    const npcName = options?.npcName?.trim() || this.activeRetailMerchant?.npcName || 'Tavern Gambler'
    const amount = Math.max(10, Math.min(500, Math.trunc(wagerGold || 50)))
    const curGold = this.controller.viewModel.snapshot?.actor.gold ?? 0
    const sk = this.getEffectiveSkillState('gambling')
    if (curGold < amount) {
      const msg = `${npcName}: "Put ${amount} gold on the table first (you only carry ${curGold})."`
      this.pushLog(msg)
      this.scheduleSync(0)
      return {
        ok: false,
        npcName,
        wagerGold: amount,
        won: false,
        goldDelta: 0,
        remainingGold: curGold,
        gamblingRanks: sk.ranks,
        gamblingTraining: sk.training,
        error: msg,
      }
    }
    const res = (await this.dispatchBeta('gamble', {
      wagerGold: amount,
      ...(typeof options?.roll === 'number' ? { roll: options.roll } : {}),
    })) as { outcome?: { won?: boolean; goldDelta?: number; wonItemId?: string | null }; remainingGold?: number } | null
    if (!res?.outcome) {
      return {
        ok: false,
        npcName,
        wagerGold: amount,
        won: false,
        goldDelta: 0,
        remainingGold: curGold,
        gamblingRanks: sk.ranks,
        gamblingTraining: sk.training,
        error: 'Gambling wager could not be resolved',
      }
    }
    const won = Boolean(res.outcome.won)
    const goldDelta = res.outcome.goldDelta ?? (won ? amount : -amount)
    const remainingGold = res.remainingGold ?? this.controller.viewModel.snapshot?.actor.gold ?? curGold + goldDelta
    let wonItem: string | undefined
    if (won && (options?.forItem || amount >= 100 || res.outcome.wonItemId)) {
      const prizeLabel = amount >= 150 ? 'Unidentified Enchanted Dagger' : 'Unidentified Magick Ring'
      const prizeId = `gamble-prize-${Date.now()}`
      this.lootedRetailItems.push({
        id: prizeId,
        label: prizeLabel,
        quantity: 1,
        type: prizeLabel.includes('Dagger') ? 'Weapon' : 'Armor',
        prototypeId: prizeLabel.includes('Dagger') ? 6001 : 2804,
      })
      wonItem = prizeLabel
    }
    this.pushLog(
      won
        ? `Won dice wager against ${npcName} (+${goldDelta} gold${wonItem ? ` & ${wonItem}` : ''}; Gambling Rank ${sk.ranks})!`
        : `Lost dice wager to ${npcName} (${goldDelta} gold; Gambling Rank ${sk.ranks}).`,
    )
    this.scheduleSync(0)
    return {
      ok: true,
      npcName,
      wagerGold: amount,
      won,
      goldDelta,
      remainingGold,
      ...(wonItem ? { wonItem } : {}),
      gamblingRanks: sk.ranks,
      gamblingTraining: sk.training,
    }
  }

  private findNearbyLivingHostile(
    maxDistTiles = 18,
  ): { readonly id: string; readonly name: string; readonly distance: number } | null {
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
    }
    const entities = clientAny.world?.entityManager?.entities
    const pLoc = clientAny.player?.base?.location
    if (!entities || !pLoc) return null
    const px = Math.round(pLoc.x)
    const py = Math.round(pLoc.y)
    let best: { readonly id: string; readonly name: string; readonly distance: number } | null = null
    for (const ent of entities.values()) {
      if (!ent || ent === clientAny.player) continue
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as
        | {
            type?: string
            location?: { x?: number; y?: number }
            health?: { damage?: number }
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!base || base.type !== 'Npc') continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const critter = rec.critter as
        | { deathTime?: number; flags?: { has?: (f: string) => boolean } | string[] }
        | undefined
      const anim =
        (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
      if (anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
      if ([...this.recruitedFollowerEntities.values()].includes(rec)) continue
      const disp = this.resolveEntityDisplayName(rec)
      const isAnimal = Array.isArray(critter?.flags)
        ? critter!.flags.includes('Animal')
        : Boolean(critter?.flags?.has?.('Animal'))
      const isHostileMonster =
        isAnimal ||
        /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|warven|beast|demon|elemental/i.test(
          disp,
        )
      if (!isHostileMonster) continue
      const d = Math.hypot((base.location?.x ?? 0) - px, (base.location?.y ?? 0) - py)
      if (d <= maxDistTiles && (!best || d < best.distance)) {
        best = { id: String(rec.sourcePath ?? rec.id ?? disp), name: disp, distance: Number(d.toFixed(1)) }
      }
    }
    return best
  }

  private syncPlayerStealthVisual(prowling: boolean): void {
    const clientAny = this.client as unknown as {
      player?: { visual?: { classes?: { current?: { sprite?: { iso?: { alpha?: number; tint?: number } } } } } }
    }
    const iso = clientAny.player?.visual?.classes?.current?.sprite?.iso
    if (iso) {
      iso.alpha = prowling ? 0.52 : 1.0
    }
  }

  async toggleProwl(desired?: boolean): Promise<{ ok: boolean; prowling: boolean; fateUsed: boolean }> {
    const hostile = this.findNearbyLivingHostile(10)
    const res = (await this.dispatchBeta('toggle-prowl', {
      ...(typeof desired === 'boolean' ? { enabled: desired } : {}),
      observerPerception: hostile ? 10 : 6,
      roll: hostile ? 25 : 10,
    })) as { prowling?: boolean; fateUsed?: boolean } | null
    const prowling = Boolean(res?.prowling ?? this.controller.viewModel.snapshot?.actor.prowling)
    const fateUsed = Boolean(res?.fateUsed)
    this.syncPlayerStealthVisual(prowling)
    this.pushLog(
      prowling
        ? `Entered stealth (Prowling — hidden in shadow${fateUsed ? ', Fate Point: Force Prowl!' : ''}).`
        : 'Exited stealth.',
    )
    this.scheduleSync(0)
    return { ok: true, prowling, fateUsed }
  }

  async pickLockWorldTarget(targetQuery?: string): Promise<{
    ok: boolean
    targetId?: string
    name?: string
    unlocked?: boolean
    jammed?: boolean
    fateUsed?: boolean
    error?: string
  }> {
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const entities = clientAny.world?.entityManager?.entities
    const pLoc = clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : ([0, 0] as const)
    const q = (targetQuery ?? this.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
    let targetEnt: Record<string, unknown> | null = null
    let bestDist = Infinity
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        if (!base || (base.type !== 'Portal' && base.type !== 'Container')) continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const disp = this.resolveEntityDisplayName(rec)
        if (/non opening window|stained glass/i.test(disp)) continue
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        const matches = q
          ? sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)
          : d <= 14 && rec.portalOpen !== true && !this.unlockedWorldLockIds.has(sp)
        if (matches && d < bestDist) {
          bestDist = d
          targetEnt = rec
        }
      }
    }
    if (!targetEnt)
      return {
        ok: false,
        error: q ? `No lockable door or container matched "${targetQuery}"` : 'No locked door or container nearby',
      }
    const sourceId = String(targetEnt.sourcePath ?? targetEnt.id ?? '')
    const disp = this.resolveEntityDisplayName(targetEnt)
    if (this.jammedWorldLockIds.has(sourceId)) {
      const msg = `${disp} lock is jammed — use Unlocking Cantrip or smash it open!`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, targetId: sourceId, name: disp, unlocked: false, jammed: true, error: msg }
    }
    const base = targetEnt.base as {
      type?: string
      location?: { x?: number; y?: number }
      flags?: { add?: (f: string) => void }
    }
    const tx = Math.round(base.location?.x ?? pLoc[0])
    const ty = Math.round(base.location?.y ?? pLoc[1])
    if (clientAny.movePlayerTo && Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ] as const) {
        try {
          await Promise.race([clientAny.movePlayerTo([tx + dx, ty + dy]), new Promise(r => setTimeout(r, 5000))])
          break
        } catch {}
      }
    }
    const inv = this.getUnifiedInventoryItems()
    const keyring = this.getKeyringItems()
    const matchingKey = keyring.find(k => {
      const kl = k.label.toLowerCase()
      const dl = disp.toLowerCase()
      if (/skeleton key/i.test(kl)) return false
      if (kl.includes('safe') && dl.includes('safe')) return true
      if (kl.includes('chest') && dl.includes('chest')) return true
      if (
        kl.includes('door') ||
        kl.includes('bridge') ||
        kl.includes('vault') ||
        kl.includes('schuyler') ||
        kl.includes('ogdin') ||
        kl.includes('iron key') ||
        kl.includes('brass key')
      ) {
        return base.type === 'Portal' || dl.includes('chest') || dl.includes('safe')
      }
      return true
    })
    if (matchingKey) {
      this.unlockedWorldLockIds.add(sourceId)
      this.jammedWorldLockIds.delete(sourceId)
      if (base.type === 'Portal') {
        targetEnt.portalOpen = true
        base.flags?.add?.('NoBlock')
        await this.dispatchBeta('toggle-portal', { portalId: sourceId, open: true }).catch(() => {})
      }
      this.pushLog(`Unlocked ${disp} automatically using ${matchingKey.label} from Keyring!`)
      this.scheduleSync(0)
      return { ok: true, targetId: sourceId, name: disp, unlocked: true, jammed: false, fateUsed: false }
    }
    const hasAutoKey = inv.some(i => /auto skeleton key/i.test(i.label))
    const hasLockpicks = hasAutoKey || inv.some(i => /lockpick|skeleton key/i.test(i.label) || i.prototypeId === 12004)
    const queuedFate = this.controller.viewModel.snapshot?.actor.queuedFateAction
    if (!hasLockpicks && queuedFate !== 'lockpick' && queuedFate !== 'critical-success') {
      const msg = `You need Lockpicks (or Auto Skeleton Key) to pick ${disp}!`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, targetId: sourceId, name: disp, unlocked: false, error: msg }
    }
    const containerMeta = targetEnt.container as { lockDifficulty?: number } | undefined
    const portalMeta = targetEnt.portal as { lockDifficulty?: number } | undefined
    const rawDiff = containerMeta?.lockDifficulty ?? portalMeta?.lockDifficulty ?? 20
    const difficulty = Math.max(10, hasAutoKey ? Math.max(5, rawDiff - 15) : rawDiff)
    const res = (await this.dispatchBeta('lockpick', {
      targetId: sourceId,
      hasLockpicks: true,
      difficulty,
    })) as { outcome?: { unlocked?: boolean; jammed?: boolean }; fateUsed?: boolean } | null
    const unlocked = Boolean(res?.outcome?.unlocked)
    const jammed = Boolean(res?.outcome?.jammed)
    const fateUsed = Boolean(res?.fateUsed)
    if (unlocked) {
      this.unlockedWorldLockIds.add(sourceId)
      this.jammedWorldLockIds.delete(sourceId)
      if (base.type === 'Portal') {
        targetEnt.portalOpen = true
        base.flags?.add?.('NoBlock')
        await this.dispatchBeta('toggle-portal', { targetId: sourceId, open: true }).catch(() => {})
      }
      this.retailXpEarned += 30
      this.pushLog(`Picked lock on ${disp}${fateUsed ? ' (Fate Point: Force Pick Lock!)' : ''}! (+30 XP)`)
    } else if (jammed) {
      this.jammedWorldLockIds.add(sourceId)
      this.pushLog(`Critical failure — jammed the lock on ${disp}!`)
    } else {
      this.pushLog(`Failed to pick the lock on ${disp}.`)
    }
    this.scheduleSync(0)
    return {
      ok: unlocked,
      targetId: sourceId,
      name: disp,
      unlocked,
      jammed,
      fateUsed,
      ...(!unlocked ? { error: jammed ? 'Lock jammed' : 'Lockpick attempt failed' } : {}),
    }
  }

  async pickPocketWorldNpc(targetQuery?: string): Promise<{
    ok: boolean
    targetId?: string
    npcName?: string
    stolenItem?: string
    stolenGold?: number
    caught?: boolean
    fateUsed?: boolean
    error?: string
  }> {
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const entities = clientAny.world?.entityManager?.entities
    const pLoc = clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : ([0, 0] as const)
    const q = (targetQuery ?? this.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
    if (!q) return { ok: false, error: 'Expected NPC target name or sourcePath to Pick Pocket' }
    let npcEnt: Record<string, unknown> | null = null
    let bestDist = Infinity
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        if (!ent || ent === clientAny.player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | {
              type?: string
              location?: { x?: number; y?: number }
              health?: { damage?: number }
              flags?: { has?: (f: string) => boolean }
            }
          | undefined
        if (!base || base.type !== 'Npc') continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const critter = rec.critter as { deathTime?: number } | undefined
        if ((base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const disp = this.resolveEntityDisplayName(rec)
        if (sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)) {
          const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
          if (d < bestDist) {
            bestDist = d
            npcEnt = rec
          }
        }
      }
    }
    if (!npcEnt) return { ok: false, error: `No living NPC matched "${targetQuery}"` }
    const sourceId = String(npcEnt.sourcePath ?? npcEnt.id ?? '')
    const npcName = this.resolveEntityDisplayName(npcEnt)
    const base = npcEnt.base as { location?: { x?: number; y?: number } }
    const tx = Math.round(base.location?.x ?? pLoc[0])
    const ty = Math.round(base.location?.y ?? pLoc[1])
    if (clientAny.movePlayerTo && Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ] as const) {
        try {
          await Promise.race([clientAny.movePlayerTo([tx + dx, ty + dy]), new Promise(r => setTimeout(r, 5000))])
          break
        } catch {}
      }
    }
    const res = (await this.dispatchBeta('pickpocket', {
      targetId: sourceId,
      action: 'steal',
      targetPerception: 8,
    })) as { outcome?: { succeeded?: boolean; caught?: boolean }; fateUsed?: boolean } | null
    const succeeded = Boolean(res?.outcome?.succeeded)
    const caught = Boolean(res?.outcome?.caught)
    const fateUsed = Boolean(res?.fateUsed)
    if (succeeded) {
      let pool = this.retailLootInventories.get(sourceId)
      if (!pool) {
        pool = this.buildRetailEntityLoot(npcEnt, sourceId)
        this.retailLootInventories.set(sourceId, pool)
      }
      const nonGold = pool.find(it => it.type !== 'Gold')
      let stolenItem: string | undefined
      let stolenGold = 0
      if (nonGold) {
        const idx = pool.findIndex(it => it.id === nonGold.id)
        if (idx >= 0) pool.splice(idx, 1)
        this.lootedRetailItems.push({ ...nonGold, id: `stolen:${nonGold.id}` })
        stolenItem = nonGold.label
      } else if (!this.pickpocketedWorldNpcIds.has(sourceId)) {
        stolenGold = 45
        await this.dispatchBeta('adjust-gold', { delta: stolenGold })
      } else {
        this.pushLog(`${npcName}'s pockets are already empty.`)
        this.scheduleSync(0)
        return { ok: true, targetId: sourceId, npcName, stolenGold: 0, fateUsed }
      }
      this.pickpocketedWorldNpcIds.add(sourceId)
      this.pushLog(
        `Pickpocketed ${stolenItem ? stolenItem : `${stolenGold} gold coins`} from ${npcName}${fateUsed ? ' (Fate Point: Force Pick Pocket!)' : ''}!`,
      )
      this.scheduleSync(0)
      return {
        ok: true,
        targetId: sourceId,
        npcName,
        ...(stolenItem ? { stolenItem } : {}),
        stolenGold,
        caught: false,
        fateUsed,
      }
    }
    if (caught) {
      if (this.activeRetailDialogue && this.activeRetailDialogue.npcName === npcName) {
        this.activeRetailDialogue.reaction = Math.max(1, this.activeRetailDialogue.reaction - 30)
      }
      this.pushLog(`Caught attempting to pickpocket ${npcName}! (-30 Reaction)`)
    } else {
      this.pushLog(`Pickpocket attempt on ${npcName} came up empty.`)
    }
    this.scheduleSync(0)
    return {
      ok: false,
      targetId: sourceId,
      npcName,
      caught,
      fateUsed,
      error: caught ? `Caught pickpocketing ${npcName}` : 'Pickpocket failed',
    }
  }

  async spotAndDisarmWorldTraps(
    action: 'spot' | 'disarm' = 'spot',
    targetQuery?: string,
  ): Promise<{
    ok: boolean
    action: 'spot' | 'disarm'
    spotted: readonly string[]
    disarmedTarget?: string
    triggered?: boolean
    fateUsed?: boolean
    error?: string
  }> {
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const entities = clientAny.world?.entityManager?.entities
    const pLoc = clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : ([0, 0] as const)
    const q = (targetQuery ?? '').trim().toLowerCase()
    const candidates: {
      readonly id: string
      readonly name: string
      readonly rec: Record<string, unknown>
      readonly dist: number
    }[] = []
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        if (
          !base ||
          (base.type !== 'Container' && base.type !== 'Portal' && base.type !== 'Trap' && base.type !== 'Scenery')
        )
          continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if (this.disarmedWorldTrapIds.has(sp)) continue
        const disp = this.resolveEntityDisplayName(rec)
        if (/non opening window|stained glass/i.test(disp)) continue
        const isTrapCandidate =
          base.type === 'Trap' ||
          /trap|safe|chest|vault|door/i.test(disp) ||
          Boolean((rec.scripts as unknown[] | undefined)?.length)
        if (!isTrapCandidate && !q) continue
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        if (q ? sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q) : d <= 14) {
          candidates.push({ id: sp, name: disp, rec, dist: d })
        }
      }
    }
    candidates.sort((a, b) => a.dist - b.dist)
    if (action === 'spot') {
      const target = candidates[0]
      if (!target) {
        this.pushLog('Scanned surroundings for traps — none detected nearby.')
        this.scheduleSync(0)
        return { ok: true, action: 'spot', spotted: [] }
      }
      await this.dispatchBeta('spot-traps', { trapId: target.id, difficulty: 12, roll: 5 })
      this.spottedWorldTrapIds.add(target.id)
      this.pushLog(`Spotted mechanical trap wired to ${target.name}!`)
      this.scheduleSync(0)
      return { ok: true, action: 'spot', spotted: [target.name] }
    }
    const target = candidates[0]
    if (!target) return { ok: false, action: 'disarm', spotted: [], error: 'No trapped object nearby to disarm' }
    const base = target.rec.base as { location?: { x?: number; y?: number } }
    const tx = Math.round(base.location?.x ?? pLoc[0])
    const ty = Math.round(base.location?.y ?? pLoc[1])
    if (clientAny.movePlayerTo && Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ] as const) {
        try {
          await Promise.race([clientAny.movePlayerTo([tx + dx, ty + dy]), new Promise(r => setTimeout(r, 5000))])
          break
        } catch {}
      }
    }
    if (!this.spottedWorldTrapIds.has(target.id)) {
      await this.dispatchBeta('spot-traps', { trapId: target.id, difficulty: 12, roll: 1 })
      this.spottedWorldTrapIds.add(target.id)
    }
    const res = (await this.dispatchBeta('disarm-trap', {
      trapId: target.id,
      difficulty: 15,
      damage: 8,
    })) as { outcome?: { disarmed?: boolean; triggered?: boolean; damageDealt?: number }; fateUsed?: boolean } | null
    const disarmed = Boolean(res?.outcome?.disarmed)
    const triggered = Boolean(res?.outcome?.triggered)
    const fateUsed = Boolean(res?.fateUsed)
    if (disarmed) {
      this.disarmedWorldTrapIds.add(target.id)
      this.retailXpEarned += 35
      this.pushLog(`Disarmed trap on ${target.name}${fateUsed ? ' (Fate Point: Force Disarm Trap!)' : ''}! (+35 XP)`)
      this.scheduleSync(0)
      return {
        ok: true,
        action: 'disarm',
        spotted: [target.name],
        disarmedTarget: target.name,
        triggered: false,
        fateUsed,
      }
    }
    if (triggered) {
      this.disarmedWorldTrapIds.add(target.id)
      this.inflictCharacterCondition('crippled-arm', 12)
      this.pushLog(
        `Trap on ${target.name} detonated for ${res?.outcome?.damageDealt ?? 8} dmg — shrapnel inflicted Crippled Arm & venom!`,
      )
    } else {
      this.pushLog(`Failed to disarm trap on ${target.name}.`)
    }
    this.scheduleSync(0)
    return {
      ok: false,
      action: 'disarm',
      spotted: [target.name],
      triggered,
      fateUsed,
      error: triggered ? 'Trap triggered' : 'Disarm failed',
    }
  }

  getKeyringItems(): ItemRow[] {
    return this.getUnifiedInventoryItems().filter(i => {
      if (/auto skeleton key|lockpick/i.test(i.label)) return false
      return i.type === 'Key' || /\bkey\b|passkey|combination/i.test(i.label)
    })
  }

  inflictCharacterCondition(
    kind: 'crippled-arm' | 'eye-injury' | 'head-trauma' | 'crippled-leg' | 'scar' | 'poison' = 'crippled-arm',
    poisonDelta = 0,
  ): {
    ok: boolean
    activeInjuries: ReadonlyArray<ActiveCharacterInjury>
    scars: readonly string[]
    poisonLevel: number
  } {
    if (kind === 'poison') {
      this.poisonLevel = Math.min(100, this.poisonLevel + Math.max(15, poisonDelta || 25))
      this.pushLog(`Afflicted by venom! (Poison Level: ${this.poisonLevel})`)
    } else if (kind === 'scar') {
      const scarText = 'Jagged Battle Scar (-1 BE until Expert Heal)'
      if (!this.recordedScars.includes(scarText)) this.recordedScars.push(scarText)
      this.pushLog(`Sustained ${scarText}!`)
    } else {
      const INJURY_CATALOG: Readonly<Record<string, Omit<ActiveCharacterInjury, 'id'>>> = {
        'crippled-arm': { label: 'Crippled Sword-Arm', penaltyText: '-2 DX', statId: 'dexterity', penaltyAmount: 2 },
        'eye-injury': { label: 'Blinded Eye Trauma', penaltyText: '-2 PE', statId: 'perception', penaltyAmount: 2 },
        'head-trauma': { label: 'Cranial Concussion', penaltyText: '-2 IN', statId: 'intelligence', penaltyAmount: 2 },
        'crippled-leg': { label: 'Shattered Knee', penaltyText: '-3 Speed', statId: 'speed', penaltyAmount: 3 },
      }
      const spec = INJURY_CATALOG[kind] ?? INJURY_CATALOG['crippled-arm']!
      if (!this.activeInjuries.some(a => a.label === spec.label)) {
        this.activeInjuries.push({ id: `inj:${kind}:${Date.now()}`, ...spec })
      }
      if (poisonDelta > 0) {
        this.poisonLevel = Math.min(100, this.poisonLevel + poisonDelta)
      }
      this.pushLog(`Critical wound sustained: ${spec.label} (${spec.penaltyText})!`)
    }
    this.scheduleSync(0)
    return {
      ok: true,
      activeInjuries: [...this.activeInjuries],
      scars: [...this.recordedScars],
      poisonLevel: this.poisonLevel,
    }
  }

  async useMedicalHealSkill(options?: { readonly neutralizePoison?: boolean }): Promise<{
    ok: boolean
    healedHp: number
    curesScars: boolean
    injuriesTreated: readonly string[]
    scarsRemoved: number
    poisonCleared: boolean
    remainingInjuries: number
    remainingScars: number
    poisonLevel: number
  }> {
    const effHeal = this.getEffectiveSkillState('heal')
    const res = (await this.dispatchBeta('heal-target', {})) as { healedHp?: number; curesScars?: boolean } | null
    const healedHp = res?.healedHp ?? Math.max(6, 4 + effHeal.ranks * 5)
    const curesScars = Boolean(res?.curesScars) || effHeal.training === 'expert' || effHeal.training === 'master'
    const inv = this.getUnifiedInventoryItems()
    const bandage = inv.find(i => /bandage|medical|herb|salve/i.test(i.label))
    if (bandage) {
      const bIdx = this.lootedRetailItems.findIndex(r => r.id === bandage.id)
      if (bIdx >= 0) {
        const row = this.lootedRetailItems[bIdx]!
        if ((row.quantity ?? 1) > 1) this.lootedRetailItems[bIdx] = { ...row, quantity: (row.quantity ?? 1) - 1 }
        else this.lootedRetailItems.splice(bIdx, 1)
      }
    }
    const injuriesTreated: string[] = []
    if (this.activeInjuries.length > 0) {
      for (const inj of this.activeInjuries) {
        injuriesTreated.push(inj.label)
        if (!curesScars) {
          const scarNote = `Healed Scar (${inj.label})`
          if (!this.recordedScars.includes(scarNote)) this.recordedScars.push(scarNote)
        }
      }
      this.activeInjuries.splice(0, this.activeInjuries.length)
    }
    let scarsRemoved = 0
    if (curesScars && this.recordedScars.length > 0) {
      scarsRemoved = this.recordedScars.length
      this.recordedScars.splice(0, this.recordedScars.length)
    }
    let poisonCleared = false
    if (this.poisonLevel > 0 && (options?.neutralizePoison || effHeal.ranks >= 1 || curesScars)) {
      this.poisonLevel = 0
      poisonCleared = true
    } else if (this.poisonLevel > 0) {
      this.poisonLevel = Math.max(0, this.poisonLevel - 15)
    }
    const summaryParts = [`+${healedHp} HP`]
    if (injuriesTreated.length > 0) {
      summaryParts.push(
        `mended ${injuriesTreated.join(', ')}${curesScars ? ' (scarless Expert/Master surgery!)' : ' (left battle scar)'}`,
      )
    }
    if (scarsRemoved > 0) summaryParts.push(`erased ${scarsRemoved} old scar(s)`)
    if (poisonCleared) summaryParts.push('purged venom')
    this.pushLog(`Applied Medical Heal skill (${summaryParts.join(' · ')})!`)
    this.scheduleSync(0)
    return {
      ok: true,
      healedHp,
      curesScars,
      injuriesTreated,
      scarsRemoved,
      poisonCleared,
      remainingInjuries: this.activeInjuries.length,
      remainingScars: this.recordedScars.length,
      poisonLevel: this.poisonLevel,
    }
  }

  async awardFatePoint(deedId: string): Promise<{ ok: boolean; deedId: string; awarded: boolean; fatePoints: number }> {
    const res = (await this.dispatchBeta('award-fate', { deedId })) as { awarded?: boolean; fatePoints?: number } | null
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
  ): Promise<{
    ok: boolean
    action: string
    fatePoints: number
    queuedFateAction: string | null
    immediateEffect?: string
    error?: string
  }> {
    if (action === 'cancel') {
      await this.dispatchBeta('fate-cancel')
      const pts = this.controller.viewModel.snapshot?.actor.fatePoints ?? 0
      this.pushLog(`Cancelled queued Fate Power (Fate Points: ${pts}).`)
      this.scheduleSync(0)
      return { ok: true, action: 'cancel', fatePoints: pts, queuedFateAction: null }
    }
    if (action === 'identify') {
      const res = await this.dispatchBeta('fate-queue', {
        action: 'identify',
        ...(grantDeedId ? { grantDeedId } : {}),
      })
      if (!res)
        return {
          ok: false,
          action,
          fatePoints: this.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
          queuedFateAction: null,
          error: 'No Fate Points available',
        }
      let identifiedCount = 0
      for (let idx = 0; idx < this.lootedRetailItems.length; idx++) {
        const it = this.lootedRetailItems[idx]!
        if (/^unidentified\b/i.test(it.label)) {
          const clean = it.label.replace(/^Unidentified\s+/i, 'Enchanted ')
          this.lootedRetailItems[idx] = { ...it, label: clean }
          identifiedCount++
        }
      }
      await this.dispatchBeta('fate-cancel')
      await this.dispatchBeta('fate-queue', { action: 'heal-full', deferConsume: false })
      this.pushLog(`Fate Point spent — divined ${identifiedCount || 1} enchanted item(s) in inventory!`)
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        fatePoints: this.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
        queuedFateAction: null,
        immediateEffect: `identified-${identifiedCount || 1}`,
      }
    }
    if (action === 'good-reaction') {
      const res = await this.dispatchBeta('fate-queue', {
        action: 'good-reaction',
        ...(grantDeedId ? { grantDeedId } : {}),
      })
      if (!res)
        return {
          ok: false,
          action,
          fatePoints: this.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
          queuedFateAction: null,
          error: 'No Fate Points available',
        }
      if (this.activeRetailDialogue) {
        this.activeRetailDialogue.reaction = Math.min(100, Math.max(85, this.activeRetailDialogue.reaction + 35))
      }
      this.pushLog('Fate Point queued — Force Good Reaction (+35 NPC Reaction)!')
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        fatePoints: this.controller.viewModel.snapshot?.actor.fatePoints ?? 0,
        queuedFateAction: this.controller.viewModel.snapshot?.actor.queuedFateAction ?? action,
      }
    }
    const res = (await this.dispatchBeta('fate-queue', {
      action,
      ...(grantDeedId ? { grantDeedId } : {}),
    })) as { healedImmediate?: boolean; fatePoints?: number } | null
    const snap = this.controller.viewModel.snapshot
    const pts = res?.fatePoints ?? snap?.actor.fatePoints ?? 0
    if (!res) {
      return {
        ok: false,
        action,
        fatePoints: pts,
        queuedFateAction: snap?.actor.queuedFateAction ?? null,
        error: 'No Fate Points available',
      }
    }
    if (res.healedImmediate) {
      this.pushLog('Fate Point spent — Miraculous Heal restores full Health and Fatigue!')
      this.scheduleSync(0)
      return { ok: true, action, fatePoints: pts, queuedFateAction: null, immediateEffect: 'healed-full' }
    }
    this.pushLog(`Fate Point queued: ${action} (Remaining Fate Points: ${pts}).`)
    this.scheduleSync(0)
    return { ok: true, action, fatePoints: pts, queuedFateAction: snap?.actor.queuedFateAction ?? action }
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
  ): Promise<{
    ok: boolean
    kind: string
    hoursAdvanced: number
    calendar: { day: number; hour: number; minute: number }
    hp: readonly [number, number]
    fatigue: readonly [number, number]
    blockedBy?: string
    error?: string
  }> {
    const nearbyHostile = this.findNearbyLivingHostile(18)
    const vm = this.controller.viewModel
    const curCal = vm.snapshot?.worldClock ?? { day: 1, hour: 10, minute: 0 }
    if (nearbyHostile) {
      const msg = `Cannot rest while hostile creatures (${nearbyHostile.name}, ${nearbyHostile.distance} tiles away) are nearby!`
      this.pushLog(msg)
      this.scheduleSync(0)
      return {
        ok: false,
        kind,
        hoursAdvanced: 0,
        calendar: { day: curCal.day, hour: curCal.hour, minute: curCal.minute },
        hp: [vm.healthVial.current, vm.healthVial.max],
        fatigue: [vm.fatigueVial.current, vm.fatigueVial.max],
        blockedBy: nearbyHostile.name,
        error: msg,
      }
    }
    let totalHours = 0
    if (kind === '2-hours' || kind === '4-hours' || kind === '8-hours') {
      const n = Number.parseInt(kind, 10)
      for (let i = 0; i < n; i++) {
        const r = (await this.dispatchBeta('rest', { kind: '1-hour', hostileWithinRange: false })) as {
          hoursAdvanced?: number
        } | null
        totalHours += r?.hoursAdvanced ?? 1
      }
    } else {
      const r = (await this.dispatchBeta('rest', { kind, hostileWithinRange: false })) as {
        hoursAdvanced?: number
      } | null
      totalHours = r?.hoursAdvanced ?? 1
    }
    const nextVm = this.controller.viewModel
    const cal = nextVm.snapshot?.worldClock ?? curCal
    const hh = String(cal.hour).padStart(2, '0')
    const mm = String(cal.minute).padStart(2, '0')
    this.pushLog(`Rested (${kind}, +${totalHours}h) — Day ${cal.day}, ${hh}:${mm}. Health & Fatigue restored.`)
    this.scheduleSync(0)
    return {
      ok: true,
      kind,
      hoursAdvanced: totalHours,
      calendar: { day: cal.day, hour: cal.hour, minute: cal.minute },
      hp: [nextVm.healthVial.current, nextVm.healthVial.max],
      fatigue: [nextVm.fatigueVial.current, nextVm.fatigueVial.max],
    }
  }

  private computeEncumbranceStatus(weight: number, capacity: number): {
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

  async adjustSocialState(options: {
    readonly alignmentDelta?: number
    readonly npcId?: string
    readonly reactionDelta?: number
    readonly wearingFineAttire?: boolean
    readonly followerAlignment?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('adjust-social', {
      ...(typeof options.alignmentDelta === 'number' ? { alignmentDelta: options.alignmentDelta } : {}),
      ...(options.npcId ? { npcId: options.npcId } : {}),
      ...(typeof options.reactionDelta === 'number' ? { reactionDelta: options.reactionDelta } : {}),
      ...(options.wearingFineAttire ? { wearingFineAttire: true } : {}),
      ...(typeof options.followerAlignment === 'number' ? { followerAlignment: options.followerAlignment } : {}),
    })) as Record<string, unknown> | null
    if (res && typeof res.alignment === 'number') {
      this.pcAlignment = res.alignment
    }
    const loyalty = typeof res?.loyaltyStatus === 'string' ? res.loyaltyStatus : 'allowed'
    const npcLabel = typeof res?.npcId === 'string' ? res.npcId : 'Follower'
    if (loyalty === 'too-bad') {
      this.pushLog(`${npcLabel} warns: "Your dark deeds disgust me! Mend your ways or I shall leave!" (Alignment ${this.pcAlignment})`)
    } else if (loyalty === 'too-good') {
      this.pushLog(`${npcLabel} sneers: "All this charity makes me ill — do not push my patience!" (Alignment ${this.pcAlignment})`)
    } else if (loyalty === 'reaction-warning') {
      this.pushLog(`${npcLabel} glares coldly (Reaction ${String(res?.reaction ?? 0)} — ${String(res?.reactionBand ?? 'Hostile')}): loyalty strained!`)
    } else {
      this.pushLog(
        `Social update: ${npcLabel} Reaction ${String(res?.reaction ?? 50)} (${String(res?.reactionBand ?? 'Neutral')}), Buy ×${String(res?.buyMultiplier ?? 1)} / Sell ×${String(res?.sellMultiplier ?? 0.5)}, Alignment ${this.pcAlignment}.`,
      )
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async dropGroundItem(itemName: string, weight: number): Promise<Record<string, unknown>> {
    const cleanWeight = Math.max(0, Math.trunc(weight))
    const res = (await this.dispatchBeta('drop-ground-item', { itemName, weight: cleanWeight })) as {
      dropped?: { id: string; name: string; weight: number }
      groundItemCount?: number
    } | null
    if (res?.dropped) {
      this.groundDroppedItems.set(res.dropped.id, res.dropped)
      this.extraCarriedStone = Math.max(0, this.extraCarriedStone - res.dropped.weight)
      this.pushLog(`Dropped ${res.dropped.name} (${res.dropped.weight} stone) onto the ground.`)
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}), extraCarriedStone: this.extraCarriedStone }
  }

  async pickupGroundItem(itemQuery: string): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('pickup-ground-item', {
      itemName: itemQuery,
      carriedWeight: this.extraCarriedStone,
    })) as {
      pickedUp?: { id: string; name: string; weight: number }
      carriedWeightAfter?: number
      capacity?: number
    } | null
    if (!res?.pickedUp) {
      this.pushLog(`Cannot pick up ${itemQuery}: too heavy or not on the ground!`)
      this.scheduleSync(0)
      return { ok: false, code: 'TOO_HEAVY', error: `Cannot pick up ${itemQuery} (exceeds carry capacity or missing)` }
    }
    this.groundDroppedItems.delete(res.pickedUp.id)
    this.extraCarriedStone += res.pickedUp.weight
    this.pushLog(`Picked up ${res.pickedUp.name} (+${res.pickedUp.weight} stone).`)
    this.scheduleSync(0)
    return { ok: true, ...res, extraCarriedStone: this.extraCarriedStone }
  }

  async bashWorldObject(
    objectId: string,
    options?: { readonly damage?: number; readonly material?: string; readonly maxHp?: number },
  ): Promise<Record<string, unknown>> {
    const equippedWeapon = this.getUnifiedInventoryItems().find(i => i.equippedSlot === 'weapon')
    const unarmed = !equippedWeapon
    const res = (await this.dispatchBeta('bash-object', {
      objectId: objectId.trim() || 'door:locked',
      ...(typeof options?.damage === 'number' ? { damage: options.damage } : {}),
      ...(options?.material ? { material: options.material } : {}),
      ...(typeof options?.maxHp === 'number' ? { maxHp: options.maxHp } : {}),
      unarmed,
    })) as {
      objectId?: string
      damageDealt?: number
      remainingHp?: number
      maxHp?: number
      broken?: boolean
      weaponWear?: number
      selfHandDamage?: number
    } | null
    if (equippedWeapon && (res?.weaponWear ?? 0) > 0) {
      this.degradeItemDurability(equippedWeapon, res!.weaponWear!)
    }
    if (res?.broken) {
      this.pushLog(`Smashed ${res.objectId} open! (${res.damageDealt} dmg — lock shattered, nearby NPCs alerted)`)
    } else {
      this.pushLog(
        `Bashed ${res?.objectId ?? objectId} for ${res?.damageDealt ?? 0} dmg (${res?.remainingHp ?? 0}/${res?.maxHp ?? 30} HP left)${(res?.selfHandDamage ?? 0) > 0 ? ` — bruised hands (-${res!.selfHandDamage} HP)` : ''}.`,
      )
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async tickPoisonStatus(options?: { readonly applyPoison?: number; readonly ticks?: number; readonly cure?: boolean }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('poison-tick', {
      ...(typeof options?.applyPoison === 'number' ? { applyPoison: options.applyPoison } : {}),
      ...(typeof options?.ticks === 'number' ? { ticks: options.ticks } : {}),
      ...(options?.cure === true ? { cure: true } : {}),
    })) as { poisonLevel?: number; damageTaken?: number; cured?: boolean; hitPoints?: number; maxHitPoints?: number } | null
    if (res && typeof res.poisonLevel === 'number') {
      this.poisonLevel = res.poisonLevel
    }
    if (res?.cured) {
      this.pushLog('Poison purged cleanly from your bloodstream!')
    } else if ((res?.damageTaken ?? 0) > 0) {
      this.pushLog(`Venom courses through your veins: -${res!.damageTaken} HP (Poison ${res!.poisonLevel ?? 0} remaining).`)
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async reloadEquippedWeapon(options?: {
    readonly weaponId?: string
    readonly ammoKind?: 'bullets' | 'arrows' | 'fuel' | 'charges'
    readonly capacity?: number
    readonly reserve?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('reload-weapon', {
      ...(options?.weaponId ? { weaponId: options.weaponId } : {}),
      ...(options?.ammoKind ? { ammoKind: options.ammoKind } : {}),
      ...(typeof options?.capacity === 'number' ? { capacity: options.capacity } : {}),
      ...(typeof options?.reserve === 'number' ? { reserve: options.reserve } : {}),
    })) as { weaponId?: string; ammoKind?: string; reloadedCount?: number; loaded?: number; capacity?: number; reserve?: number } | null
    if (!res) {
      this.pushLog('Reload failed: out of ammunition!')
      this.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_AMMO', error: 'Out of ammunition' }
    }
    this.pushLog(
      `Reloaded ${res.weaponId ?? 'Firearm'}: +${res.reloadedCount ?? 0} ${res.ammoKind ?? 'bullets'} (${res.loaded ?? 0}/${res.capacity ?? 6} loaded, ${res.reserve ?? 0} reserve).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async publishTarantianHeadline(options: {
    readonly title: string
    readonly body?: string
    readonly reputation?: string
    readonly openReader?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('publish-headline', {
      title: options.title,
      ...(options.body ? { body: options.body } : {}),
      ...(options.reputation ? { reputation: options.reputation } : {}),
    })) as {
      published?: { issue: number; title: string; body: string; reputation?: string; publishedDay: number }
      totalIssues?: number
      headlines?: readonly { issue: number; title: string; body: string; publishedDay: number }[]
    } | null
    if (res?.published) {
      this.recordedRumors.push(`The Tarantian #${res.published.issue}: ${res.published.title}`)
      this.pushLog(
        `Extra! The Tarantian Issue #${res.published.issue}: "${res.published.title}"${res.published.reputation ? ` [Reputation Earned: ${res.published.reputation}]` : ''}`,
      )
      if (options.openReader !== false) {
        const pages = (res.headlines ?? [res.published])
          .slice()
          .reverse()
          .map(h => `ISSUE #${h.issue} (Day ${h.publishedDay})\n\n${h.title}\n\n${h.body}`)
        this.activeWrittenDoc = {
          title: 'The Tarantian — Special Edition',
          kind: 'newspaper',
          pages,
        }
        this.writtenPageIndex = 0
        this.openWindow('written')
      }
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async throwExplosiveGrenade(options: {
    readonly grenadeName?: string
    readonly targetId?: string
    readonly targets?: readonly string[]
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('throw-explosive', {
      ...(options.grenadeName ? { grenadeName: options.grenadeName } : {}),
      ...(options.targetId ? { targetId: options.targetId } : {}),
      ...(options.targets ? { targets: options.targets } : {}),
    })) as {
      grenadeName?: string
      radiusTiles?: number
      damagePerTarget?: number
      fatigueDamagePerTarget?: number
      statusEffect?: string
      affectedTargets?: readonly string[]
    } | null
    if (!res) {
      this.pushLog('Cannot throw explosive right now!')
      this.scheduleSync(0)
      return { ok: false, error: 'Throw explosive failed' }
    }
    this.pushLog(
      `Threw ${res.grenadeName ?? 'Grenade'} (${res.radiusTiles ?? 3}-tile AoE): hit ${(res.affectedTargets ?? []).join(', ')} for ${res.damagePerTarget ?? 0} HP / ${res.fatigueDamagePerTarget ?? 0} FT [${(res.statusEffect ?? 'blast').toUpperCase()}]!`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async refreshMerchantStock(options?: { readonly merchantId?: string; readonly advanceHours?: number; readonly force?: boolean }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('refresh-merchant-stock', {
      ...(options?.merchantId ? { merchantId: options.merchantId } : {}),
      ...(typeof options?.advanceHours === 'number' ? { advanceHours: options.advanceHours } : {}),
      ...(options?.force === true ? { force: true } : {}),
    })) as { merchantId?: string; refreshed?: boolean; day?: number; merchantGold?: number; stock?: readonly { name: string; qty: number }[] } | null
    if (res?.refreshed) {
      this.pushLog(
        `${res.merchantId ?? 'Merchant'} restocked on Day ${res.day ?? 1} (${res.merchantGold ?? 1200}g, ${(res.stock ?? []).length} wares refreshed).`,
      )
    } else {
      this.pushLog(`${res?.merchantId ?? 'Merchant'} already restocked today (Day ${res?.day ?? 1}).`)
    }
    this.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async recruitAuthoritativeFollower(name: string, options?: { readonly alignment?: number; readonly exemptFromCap?: boolean }): Promise<Record<string, unknown>> {
    const cleanName = name.trim() || 'Virgil'
    const res = (await this.dispatchBeta('recruit-follower', {
      name: cleanName,
      ...(typeof options?.alignment === 'number' ? { alignment: options.alignment } : {}),
      ...(options?.exemptFromCap === true ? { exemptFromCap: true } : {}),
    })) as {
      recruited?: { name: string; exemptFromCap: boolean }
      countedFollowers?: number
      maxFollowers?: number
      alreadyRecruited?: boolean
    } | null
    if (!res) {
      this.pushLog(`Cannot recruit ${cleanName}: party follower limit reached!`)
      this.scheduleSync(0)
      return { ok: false, code: 'PARTY_FULL', error: `Cannot recruit ${cleanName}: party is full` }
    }
    this.recruitedNpcNames.add(cleanName)
    if (!this.recruitedFollowerOrders.has(cleanName)) this.recruitedFollowerOrders.set(cleanName, 'follow')
    this.pushLog(
      `${cleanName} joined your party${res.recruited?.exemptFromCap ? ' (free companion slot)' : ` (${res.countedFollowers ?? 1}/${res.maxFollowers ?? 2} followers)`}!`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async dismissAuthoritativeFollower(name: string): Promise<Record<string, unknown>> {
    const cleanName = name.trim()
    const res = (await this.dispatchBeta('dismiss-follower', { name: cleanName })) as { dismissed?: { name: string } } | null
    if (res?.dismissed) {
      this.recruitedNpcNames.delete(res.dismissed.name)
      this.recruitedFollowerOrders.delete(res.dismissed.name)
      this.pushLog(`${res.dismissed.name} parted ways with your party.`)
    }
    this.scheduleSync(0)
    return { ok: Boolean(res?.dismissed), ...(res ?? {}) }
  }

  async evaluateItemAptitude(itemName: string, options?: { readonly affinity?: 'magick' | 'tech' | 'neutral'; readonly aptitudeOverride?: number }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-item-aptitude', {
      itemName: itemName.trim() || 'Arcane Sword',
      ...(options?.affinity ? { affinity: options.affinity } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      itemName?: string
      itemAffinity?: string
      actorAptitude?: number
      magickPowerAvailablePct?: number
      effectiveBonusPct?: number
      critFailPenaltyPct?: number
      status?: string
    } | null
    if (res) {
      this.pushLog(
        `Aptitude Check (${res.itemName} [${res.itemAffinity}] at Apt ${res.actorAptitude}): ${res.effectiveBonusPct}% efficiency, ${res.critFailPenaltyPct}% crit-fail risk (${res.status}).`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateDialogueCheck(options: {
    readonly checkKind?: 'persuasion' | 'intimidate' | 'bribe' | 'intelligence'
    readonly difficulty?: number
    readonly bribeCost?: number
    readonly intelligenceOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-dialogue-check', {
      ...(options.checkKind ? { checkKind: options.checkKind } : {}),
      ...(typeof options.difficulty === 'number' ? { difficulty: options.difficulty } : {}),
      ...(typeof options.bribeCost === 'number' ? { bribeCost: options.bribeCost } : {}),
      ...(typeof options.intelligenceOverride === 'number' ? { intelligenceOverride: options.intelligenceOverride } : {}),
    })) as { reason?: string; passed?: boolean; dumbDialogue?: boolean } | null
    if (res?.reason) {
      this.pushLog(`Dialogue Check: ${res.reason}`)
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async identifyEnchantedGear(options: {
    readonly itemId?: string
    readonly itemName?: string
    readonly method?: 'wise-woman' | 'divine-magic' | 'scroll'
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('identify-gear', {
      ...(options.itemId ? { itemId: options.itemId } : {}),
      ...(options.itemName ? { itemName: options.itemName } : {}),
      ...(options.method ? { method: options.method } : {}),
    })) as { identifiedName?: string; method?: string; feePaid?: number; revealedBonus?: string } | null
    if (!res) {
      this.pushLog('Identification failed: insufficient gold (100g required).')
      this.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_GOLD', error: 'Insufficient gold' }
    }
    this.pushLog(
      `Identified ${res.identifiedName} via ${res.method}${res.feePaid ? ` (-${res.feePaid}g)` : ''}: ${res.revealedBonus}!`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async consumeTechCharge(options: {
    readonly deviceName?: string
    readonly chargeKind?: 'battery' | 'fuel'
    readonly cost?: number
    readonly recharge?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('consume-tech-charge', {
      ...(options.deviceName ? { deviceName: options.deviceName } : {}),
      ...(options.chargeKind ? { chargeKind: options.chargeKind } : {}),
      ...(typeof options.cost === 'number' ? { cost: options.cost } : {}),
      ...(typeof options.recharge === 'number' ? { recharge: options.recharge } : {}),
    })) as { deviceName?: string; chargeKind?: string; consumed?: number; recharged?: number; chargesRemaining?: number } | null
    if (!res) {
      this.pushLog(`${options.deviceName ?? 'Tech Device'} out of ${options.chargeKind ?? 'battery'} charges!`)
      this.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_CHARGES', error: 'Out of charges' }
    }
    this.pushLog(
      res.recharged
        ? `Recharged ${res.deviceName} (+${res.recharged} ${res.chargeKind}, ${res.chargesRemaining} total).`
        : `${res.deviceName} fired (-${res.consumed} ${res.chargeKind}, ${res.chargesRemaining} left).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateEndingEpilogue(options?: {
    readonly kerghanOutcome?: 'persuaded' | 'defeated' | 'joined'
    readonly alignmentOverride?: number
    readonly aptitudeOverride?: number
    readonly openViewer?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-ending-epilogue', {
      ...(options?.kerghanOutcome ? { kerghanOutcome: options.kerghanOutcome } : {}),
      ...(typeof options?.alignmentOverride === 'number' ? { alignmentOverride: options.alignmentOverride } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      kerghanOutcome?: string
      slideCount?: number
      slides?: readonly { region: string; headline: string; narration: string }[]
    } | null
    if (res?.slides && res.slides.length > 0) {
      this.pushLog(`Campaign Epilogue unlocked (${res.kerghanOutcome ?? 'defeated'}): ${res.slideCount ?? res.slides.length} narrated slides.`)
      if (options?.openViewer !== false) {
        this.activeWrittenDoc = {
          title: 'Arcanum — Campaign Ending Epilogue',
          kind: 'book',
          pages: res.slides.map((s, idx) => `SLIDE ${idx + 1} — ${s.region.toUpperCase()}\n\n${s.headline}\n\n${s.narration}`),
        }
        this.writtenPageIndex = 0
        this.openWindow('written')
      }
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async commitCrime(options?: {
    readonly town?: string
    readonly crimeKind?: 'theft' | 'assault' | 'trespass' | 'murder'
    readonly witnessed?: boolean
    readonly witnessName?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('commit-crime', {
      ...(options?.town ? { town: options.town } : {}),
      ...(options?.crimeKind ? { crimeKind: options.crimeKind } : {}),
      ...(typeof options?.witnessed === 'boolean' ? { witnessed: options.witnessed } : {}),
      ...(options?.witnessName ? { witnessName: options.witnessName } : {}),
    })) as {
      town?: string
      crimeKind?: string
      witnessed?: boolean
      witnessName?: string
      bountyGold?: number
      guardsHostile?: boolean
    } | null
    if (res) {
      this.pushLog(
        res.witnessed
          ? `${res.witnessName ?? 'Town Guard'} witnessed ${res.crimeKind ?? 'theft'} in ${res.town ?? 'Shrouded Hills'}! Bounty: ${res.bountyGold ?? 0}g (Guards hostile).`
          : `Committed unwitnessed ${res.crimeKind ?? 'theft'} in ${res.town ?? 'Shrouded Hills'} — guards unaware.`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async resolveBounty(options?: {
    readonly town?: string
    readonly method?: 'pay-fine' | 'bribe' | 'persuade'
    readonly persuasionOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('resolve-bounty', {
      ...(options?.town ? { town: options.town } : {}),
      ...(options?.method ? { method: options.method } : {}),
      ...(typeof options?.persuasionOverride === 'number' ? { persuasionOverride: options.persuasionOverride } : {}),
    })) as {
      town?: string
      method?: string
      cleared?: boolean
      paidGold?: number
      bountyGold?: number
      guardsHostile?: boolean
    } | null
    if (!res) {
      this.pushLog(`Could not resolve bounty in ${options?.town ?? 'Shrouded Hills'} (insufficient gold).`)
      this.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_GOLD', error: 'Insufficient gold' }
    }
    this.pushLog(
      res.cleared
        ? `Bounty cleared in ${res.town ?? 'Shrouded Hills'} via ${res.method ?? 'pay-fine'} (${res.paidGold ?? 0}g paid). Guards stand down.`
        : `Failed to ${res.method ?? 'persuade'} guards in ${res.town ?? 'Shrouded Hills'} — bounty remains ${res.bountyGold ?? 0}g.`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async useArcaneItem(options?: {
    readonly itemName?: string
    readonly kind?: 'scroll' | 'staff'
    readonly spellName?: string
    readonly chargeCost?: number
    readonly maxCharges?: number
    readonly recharge?: number
    readonly aptitudeOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('use-arcane-item', {
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.kind ? { kind: options.kind } : {}),
      ...(options?.spellName ? { spellName: options.spellName } : {}),
      ...(typeof options?.chargeCost === 'number' ? { chargeCost: options.chargeCost } : {}),
      ...(typeof options?.maxCharges === 'number' ? { maxCharges: options.maxCharges } : {}),
      ...(typeof options?.recharge === 'number' ? { recharge: options.recharge } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      itemKind?: string
      itemName?: string
      spellName?: string
      chargesRemaining?: number
      maxCharges?: number
      recharged?: number
      effectAmount?: number
    } | null
    if (!res) {
      this.pushLog(`${options?.itemName ?? 'Arcane item'} failed (out of mana or technological interference).`)
      this.scheduleSync(0)
      return { ok: false, code: 'ARCANE_ITEM_FAILED', error: 'Out of mana or technological interference' }
    }
    this.pushLog(
      res.recharged
        ? `Recharged ${res.itemName} (+${res.recharged} mana, ${res.chargesRemaining}/${res.maxCharges}).`
        : res.itemKind === 'scroll'
          ? `Read ${res.itemName}: cast ${res.spellName} (power ${res.effectAmount}, 0 Fatigue, scroll consumed).`
          : `Channeled ${res.itemName}: cast ${res.spellName} (power ${res.effectAmount}, ${res.chargesRemaining}/${res.maxCharges} mana, 0 Fatigue).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async tickMaintainedSpells(options?: {
    readonly action?: 'cast' | 'tick' | 'list'
    readonly spellName?: string
    readonly upkeepPerTick?: number
    readonly ticks?: number
    readonly intelligenceOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('tick-maintained-spells', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.spellName ? { spellName: options.spellName } : {}),
      ...(typeof options?.upkeepPerTick === 'number' ? { upkeepPerTick: options.upkeepPerTick } : {}),
      ...(typeof options?.ticks === 'number' ? { ticks: options.ticks } : {}),
      ...(typeof options?.intelligenceOverride === 'number' ? { intelligenceOverride: options.intelligenceOverride } : {}),
    })) as {
      action?: string
      spellName?: string
      alreadyActive?: boolean
      activeSlots?: readonly { spellName: string; upkeepPerTick: number }[]
      maxSlots?: number
      drainedFatigue?: number
      fatigue?: number
      autoCancelled?: readonly string[]
    } | null
    if (!res) {
      this.pushLog(`Cannot maintain ${options?.spellName ?? 'spell'}: at IN/4 maintained spell slot cap.`)
      this.scheduleSync(0)
      return { ok: false, code: 'MAINTAINED_SLOT_CAP', error: 'Maintained spell slot cap reached' }
    }
    if (res.action === 'cast') {
      this.pushLog(
        res.alreadyActive
          ? `${res.spellName} is already maintained (non-stacking; ${res.activeSlots?.length ?? 0}/${res.maxSlots ?? 1} slots).`
          : `Maintaining ${res.spellName} (${res.activeSlots?.length ?? 0}/${res.maxSlots ?? 1} IN/4 slots).`,
      )
    } else if (res.action === 'tick') {
      this.pushLog(
        res.autoCancelled && res.autoCancelled.length > 0
          ? `Fatigue exhausted (0 FT) — auto-cancelled maintained spells: ${res.autoCancelled.join(', ')}.`
          : `Maintained spell upkeep drained ${res.drainedFatigue ?? 0} FT (${res.fatigue ?? 0} FT remaining).`,
      )
    }
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async degradeEquipment(options?: {
    readonly itemName?: string
    readonly targetMaterial?: 'flesh' | 'wood' | 'stone' | 'metal'
    readonly wear?: number
    readonly repair?: number
    readonly unbreakable?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('degrade-equipment', {
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.targetMaterial ? { targetMaterial: options.targetMaterial } : {}),
      ...(typeof options?.wear === 'number' ? { wear: options.wear } : {}),
      ...(typeof options?.repair === 'number' ? { repair: options.repair } : {}),
      ...(typeof options?.unbreakable === 'boolean' ? { unbreakable: options.unbreakable } : {}),
    })) as {
      itemName?: string
      targetMaterial?: string
      wearApplied?: number
      repaired?: number
      condition?: number
      maxCondition?: number
      broken?: boolean
    } | null
    if (res) {
      this.pushLog(
        res.repaired
          ? `Repaired ${res.itemName} (+${res.repaired}, condition ${res.condition}/${res.maxCondition}).`
          : res.broken
            ? `${res.itemName} SHATTERED against ${res.targetMaterial ?? 'stone'} (0/${res.maxCondition} — needs Repair)!`
            : `${res.itemName} took ${res.wearApplied ?? 0} wear vs ${res.targetMaterial ?? 'flesh'} (${res.condition}/${res.maxCondition}).`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateLighting(options?: {
    readonly ambientLight?: 'daylight' | 'dusk' | 'night' | 'dungeon'
    readonly lightSource?: 'none' | 'torch' | 'lantern' | 'illuminate' | 'helm-of-light'
    readonly prowling?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-lighting', {
      ...(options?.ambientLight ? { ambientLight: options.ambientLight } : {}),
      ...(options?.lightSource ? { lightSource: options.lightSource } : {}),
      ...(typeof options?.prowling === 'boolean' ? { prowling: options.prowling } : {}),
    })) as {
      ambientLight?: string
      lightSource?: string
      lightRadiusTiles?: number
      toHitPenaltyPct?: number
      revealedByLight?: boolean
    } | null
    if (res) {
      this.pushLog(
        res.revealedByLight
          ? `Lighting (${res.ambientLight}, ${res.lightSource}): 0% hit penalty, but Prowl REVEALED (-50% stealth).`
          : `Lighting (${res.ambientLight}, ${res.lightSource}): radius ${res.lightRadiusTiles ?? 0} tiles, to-hit ${res.toHitPenaltyPct ?? 0}%.`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async grantPartyXp(options?: { readonly xp?: number; readonly source?: string }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('grant-party-xp', {
      ...(typeof options?.xp === 'number' ? { xp: options.xp } : {}),
      ...(options?.source ? { source: options.source } : {}),
    })) as {
      source?: string
      xpGranted?: number
      heroLevel?: number
      heroLevelsGained?: number
      followerUpdates?: readonly { name: string; level: number; levelsGained: number; scheme: string }[]
    } | null
    if (res) {
      const leveledFollowers = (res.followerUpdates ?? []).filter(f => f.levelsGained > 0).map(f => `${f.name} Lv ${f.level}`)
      this.pushLog(
        leveledFollowers.length > 0 || (res.heroLevelsGained ?? 0) > 0
          ? `Party gained +${res.xpGranted ?? 0} XP (${res.source ?? 'Quest'})! Hero Lv ${res.heroLevel ?? 1}${leveledFollowers.length > 0 ? ` · ${leveledFollowers.join(', ')}` : ''}.`
          : `Party gained +${res.xpGranted ?? 0} XP (${res.source ?? 'Quest'}).`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async performBackstab(options?: {
    readonly targetName?: string
    readonly weaponKind?: 'dagger' | 'sword' | 'axe' | 'firearm'
    readonly behindTarget?: boolean
    readonly prowling?: boolean
    readonly baseDamage?: number
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('perform-backstab', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(options?.weaponKind ? { weaponKind: options.weaponKind } : {}),
      ...(typeof options?.behindTarget === 'boolean' ? { behindTarget: options.behindTarget } : {}),
      ...(typeof options?.prowling === 'boolean' ? { prowling: options.prowling } : {}),
      ...(typeof options?.baseDamage === 'number' ? { baseDamage: options.baseDamage } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
    })) as {
      targetName?: string
      qualified?: boolean
      multiplier?: number
      finalDamage?: number
      remainedProwling?: boolean
    } | null
    if (!res) {
      this.pushLog(`Backstab rejected: incompatible weapon or training tier.`)
      this.scheduleSync(0)
      return { ok: false, code: 'BACKSTAB_REJECTED', error: 'Incompatible weapon or training tier' }
    }
    this.pushLog(
      res.qualified
        ? `BACKSTAB on ${res.targetName ?? 'target'}! ${res.multiplier}x damage (${res.finalDamage} HP)${res.remainedProwling ? ' — stayed hidden!' : '.'}`
        : `Standard strike on ${res.targetName ?? 'target'} (${res.finalDamage} HP; not positioned for Backstab).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateRumors(options?: { readonly town?: string; readonly reaction?: number }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-rumors', {
      ...(options?.town ? { town: options.town } : {}),
      ...(typeof options?.reaction === 'number' ? { reaction: options.reaction } : {}),
    })) as {
      town?: string
      text?: string
      unlockedLocation?: string
      totalRumors?: number
    } | null
    if (!res) {
      this.pushLog(`Locals in ${options?.town ?? 'Shrouded Hills'} refuse to share rumors (reaction too low).`)
      this.scheduleSync(0)
      return { ok: false, code: 'LOW_REACTION', error: 'Reaction too low' }
    }
    this.pushLog(`New Rumor (${res.town}): ${res.text} [Marked: ${res.unlockedLocation}]`)
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async resolveDamageResistance(options?: {
    readonly channel?: 'normal' | 'fire' | 'electrical' | 'poison' | 'magick'
    readonly rawDamage?: number
    readonly resistance?: number
    readonly armorClass?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('resolve-damage-resistance', {
      ...(options?.channel ? { channel: options.channel } : {}),
      ...(typeof options?.rawDamage === 'number' ? { rawDamage: options.rawDamage } : {}),
      ...(typeof options?.resistance === 'number' ? { resistance: options.resistance } : {}),
      ...(typeof options?.armorClass === 'number' ? { armorClass: options.armorClass } : {}),
    })) as {
      channel?: string
      rawDamage?: number
      effectiveResistance?: number
      finalDamage?: number
    } | null
    if (res) {
      this.pushLog(
        `${res.channel ?? 'normal'} hit: ${res.rawDamage ?? 0} raw → ${res.finalDamage ?? 0} final (${res.effectiveResistance ?? 0}% resist).`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluatePickpocketRisk(options?: {
    readonly targetName?: string
    readonly itemWeight?: number
    readonly targetPerception?: number
    readonly behindTarget?: boolean
    readonly darkAmbient?: boolean
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
    readonly roll?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-pickpocket-risk', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(typeof options?.itemWeight === 'number' ? { itemWeight: options.itemWeight } : {}),
      ...(typeof options?.targetPerception === 'number' ? { targetPerception: options.targetPerception } : {}),
      ...(typeof options?.behindTarget === 'boolean' ? { behindTarget: options.behindTarget } : {}),
      ...(typeof options?.darkAmbient === 'boolean' ? { darkAmbient: options.darkAmbient } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
      ...(typeof options?.roll === 'number' ? { roll: options.roll } : {}),
    })) as {
      targetName?: string
      succeeded?: boolean
      detected?: boolean
      successChancePct?: number
    } | null
    if (res) {
      this.pushLog(
        res.succeeded
          ? `Pick Pocket succeeded on ${res.targetName ?? 'target'} (${res.successChancePct ?? 0}% chance) — unseen!`
          : res.detected
            ? `CAUGHT pickpocketing ${res.targetName ?? 'target'}! Reaction dropped -30.`
            : `Pick Pocket missed on ${res.targetName ?? 'target'}, but Master finesse avoided detection.`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluatePaganAltar(options?: {
    readonly god?: string
    readonly offering?: string
    readonly forceChain?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-pagan-altar', {
      ...(options?.god ? { god: options.god } : {}),
      ...(options?.offering ? { offering: options.offering } : {}),
      ...(options?.forceChain ? { forceChain: true } : {}),
    })) as {
      god?: string
      circle?: string
      bonus?: string
      replacedConflictingCircle?: boolean
      previousGod?: string | null
    } | null
    if (!res) {
      this.pushLog(`Altar of ${options?.god ?? 'the Gods'} rejected offering '${options?.offering ?? ''}'.`)
      this.scheduleSync(0)
      return { ok: false, code: 'ALTAR_REJECTED', error: 'Offering or circle prerequisite rejected' }
    }
    this.pushLog(
      `Blessed by ${res.god} (${res.circle}): ${res.bonus}${res.replacedConflictingCircle ? ` [Replaced rival ${res.previousGod}]` : ''}.`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateThrowingRange(options?: {
    readonly weaponName?: string
    readonly distanceTiles?: number
    readonly strengthOverride?: number
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-throwing-range', {
      ...(options?.weaponName ? { weaponName: options.weaponName } : {}),
      ...(typeof options?.distanceTiles === 'number' ? { distanceTiles: options.distanceTiles } : {}),
      ...(typeof options?.strengthOverride === 'number' ? { strengthOverride: options.strengthOverride } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
    })) as {
      weaponName?: string
      distanceTiles?: number
      maxRangeTiles?: number
      returnsToHand?: boolean
      hitChancePct?: number
    } | null
    if (!res) {
      this.pushLog(`${options?.weaponName ?? 'Thrown weapon'} out of range!`)
      this.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_THROW_RANGE', error: 'Out of throw range' }
    }
    this.pushLog(
      `Threw ${res.weaponName} (${res.distanceTiles}/${res.maxRangeTiles} tiles, ${res.hitChancePct}% hit${res.returnsToHand ? ', returns to hand' : ''}).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateHexCurse(options?: {
    readonly action?: 'equip' | 'unequip' | 'remove-curse'
    readonly itemName?: string
    readonly slot?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-hex-curse', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.slot ? { slot: options.slot } : {}),
    })) as {
      action?: string
      itemName?: string
      alignmentPenalty?: number
      cleansed?: boolean
    } | null
    if (!res) {
      this.pushLog(`${options?.itemName ?? 'Item'} is HEXED and locked — cast Remove Curse first!`)
      this.scheduleSync(0)
      return { ok: false, code: 'CURSED_ITEM_LOCKED', error: 'Cursed item locked' }
    }
    this.pushLog(
      res.action === 'equip'
        ? `Equipped HEXED ${res.itemName}! Bound to hand (${res.alignmentPenalty} alignment).`
        : res.cleansed
          ? `Remove Curse cleansed ${res.itemName} — safe to unequip.`
          : `Unequipped ${res.itemName}.`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async deployMechanicalTrap(options?: {
    readonly action?: 'deploy' | 'trigger' | 'disarm'
    readonly trapName?: string
    readonly trapId?: string
    readonly targetName?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('deploy-mechanical-trap', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.trapName ? { trapName: options.trapName } : {}),
      ...(options?.trapId ? { trapId: options.trapId } : {}),
      ...(options?.targetName ? { targetName: options.targetName } : {}),
    })) as {
      action?: string
      trapName?: string
      targetName?: string
      damage?: number
      damageDealt?: number
      immobilizeRounds?: number
    } | null
    if (!res) {
      this.pushLog(`No armed trap available to ${options?.action ?? 'trigger'}.`)
      this.scheduleSync(0)
      return { ok: false, code: 'NO_ARMED_TRAP', error: 'No armed trap' }
    }
    this.pushLog(
      res.action === 'deploy'
        ? `Armed ${res.trapName} on ground (${res.damage} dmg${(res.immobilizeRounds ?? 0) > 0 ? `, roots ${res.immobilizeRounds}r` : ''}).`
        : res.action === 'trigger'
          ? `${res.trapName} SNAPPED on ${res.targetName}! ${res.damageDealt} dmg${(res.immobilizeRounds ?? 0) > 0 ? ` + rooted ${res.immobilizeRounds} rounds` : ''}.`
          : `Disarmed ${res.trapName}.`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async distributeCoopLoot(options?: {
    readonly mode?: 'equal-gold-split' | 'round-robin' | 'need-greed'
    readonly goldAmount?: number
    readonly itemName?: string
    readonly members?: readonly string[]
    readonly needBidder?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('distribute-coop-loot', {
      ...(options?.mode ? { mode: options.mode } : {}),
      ...(typeof options?.goldAmount === 'number' ? { goldAmount: options.goldAmount } : {}),
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.members ? { members: options.members } : {}),
      ...(options?.needBidder ? { needBidder: options.needBidder } : {}),
    })) as {
      mode?: string
      totalGold?: number
      perMemberGold?: number
      memberCount?: number
      itemName?: string
      recipient?: string
      winner?: string
    } | null
    if (res) {
      this.pushLog(
        res.mode === 'equal-gold-split'
          ? `Co-op Loot: split ${res.totalGold}g equally across ${res.memberCount} party members (${res.perMemberGold}g each).`
          : `Co-op Loot (${res.mode}): awarded ${res.itemName} to ${res.recipient ?? res.winner}.`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async conjureSpirit(options?: {
    readonly corpseName?: string
    readonly disintegrated?: boolean
    readonly targetAptitude?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('conjure-spirit', {
      ...(options?.corpseName ? { corpseName: options.corpseName } : {}),
      ...(options?.disintegrated ? { disintegrated: true } : {}),
      ...(typeof options?.targetAptitude === 'number' ? { targetAptitude: options.targetAptitude } : {}),
    })) as {
      corpseName?: string
      revelation?: string
      questHook?: string
    } | null
    if (!res) {
      this.pushLog(`Conjure Spirit failed on ${options?.corpseName ?? 'corpse'} (destroyed or resisted).`)
      this.scheduleSync(0)
      return { ok: false, code: 'CONJURE_SPIRIT_FAILED', error: 'Corpse destroyed or resisted' }
    }
    this.pushLog(`Spirit of ${res.corpseName}: "${res.revelation}" [Clue: ${res.questHook}]`)
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async craftUpgrade(options?: { readonly schematic?: string; readonly expertise?: number }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('craft-upgrade', {
      ...(options?.schematic ? { schematic: options.schematic } : {}),
      ...(typeof options?.expertise === 'number' ? { expertise: options.expertise } : {}),
    })) as {
      schematic?: string
      discipline?: string
      ingredientsConsumed?: readonly string[]
      resultValue?: number
    } | null
    if (!res) {
      this.pushLog(`Cannot assemble ${options?.schematic ?? 'schematic'}: insufficient discipline expertise.`)
      this.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_EXPERTISE', error: 'Insufficient expertise' }
    }
    this.pushLog(
      `Crafted ${res.schematic} (${res.discipline}) from ${(res.ingredientsConsumed ?? []).join(' + ')} (value ${res.resultValue}g).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateSchedule(options?: {
    readonly npcName?: string
    readonly hour?: number
    readonly isShopkeeper?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-schedule', {
      ...(options?.npcName ? { npcName: options.npcName } : {}),
      ...(typeof options?.hour === 'number' ? { hour: options.hour } : {}),
      ...(typeof options?.isShopkeeper === 'boolean' ? { isShopkeeper: options.isShopkeeper } : {}),
    })) as {
      npcName?: string
      hour?: number
      statusLabel?: string
      trespassingIfInside?: boolean
    } | null
    if (res) {
      this.pushLog(
        `Schedule (${res.npcName} @ ${String(res.hour ?? 0).padStart(2, '0')}:00): ${res.statusLabel}${res.trespassingIfInside ? ' — Trespassing!' : ''}.`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async castTelekinesis(options?: {
    readonly targetName?: string
    readonly targetKind?: 'item' | 'lever' | 'door'
    readonly distanceTiles?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('cast-telekinesis', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(options?.targetKind ? { targetKind: options.targetKind } : {}),
      ...(typeof options?.distanceTiles === 'number' ? { distanceTiles: options.distanceTiles } : {}),
    })) as {
      targetName?: string
      targetKind?: string
      distanceTiles?: number
      fatigue?: number
    } | null
    if (!res) {
      this.pushLog(`Telekinesis failed: ${options?.targetName ?? 'target'} out of 12-tile range.`)
      this.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_TELEKINESIS_RANGE', error: 'Out of range' }
    }
    this.pushLog(
      `Telekinesis pulled ${res.targetName} (${res.targetKind}) from ${res.distanceTiles} tiles away (bypassed traps; ${res.fatigue} FT left).`,
    )
    this.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateIllusionDefense(options?: {
    readonly defenseKind?: 'invisibility' | 'mirror-image' | 'reflection-shield'
    readonly attackerPerception?: number
    readonly attackerSeeInvisible?: boolean
    readonly incomingSpell?: boolean
    readonly decoys?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-illusion-defense', {
      ...(options?.defenseKind ? { defenseKind: options.defenseKind } : {}),
      ...(typeof options?.attackerPerception === 'number' ? { attackerPerception: options.attackerPerception } : {}),
      ...(options?.attackerSeeInvisible ? { attackerSeeInvisible: true } : {}),
      ...(options?.incomingSpell ? { incomingSpell: true } : {}),
      ...(typeof options?.decoys === 'number' ? { decoys: options.decoys } : {}),
    })) as {
      defenseKind?: string
      attackerHitPenaltyPct?: number
      absorbedByDecoy?: boolean
      remainingDecoys?: number
      reflectedToCaster?: boolean
    } | null
    if (res) {
      this.pushLog(
        res.defenseKind === 'invisibility'
          ? `Invisibility active: attacker hit modifier ${res.attackerHitPenaltyPct ?? 0}%.`
          : res.defenseKind === 'mirror-image'
            ? `Mirror Image ${res.absorbedByDecoy ? `absorbed blow (${res.remainingDecoys} decoys left)` : 'exhausted'}.`
            : `Reflection Shield ${res.reflectedToCaster ? 'REFLECTED hostile spell back at caster!' : 'standing by.'}`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async snapshotExtendedSummary(): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('snapshot-extended-summary', {})) as Record<string, unknown> | null
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateWeather(options?: {
    readonly weather?: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
  }): Promise<Record<string, unknown>> {
    const res = (await this.dispatchBeta('evaluate-weather', {
      ...(options?.weather ? { weather: options.weather } : {}),
    })) as {
      weather?: string
      rangedPenaltyPct?: number
      electricalDamageModPct?: number
      fireDamageModPct?: number
    } | null
    if (res) {
      this.pushLog(
        `Weather shifted to ${res.weather ?? 'clear'} (ranged ${res.rangedPenaltyPct ?? 0}%, electrical +${res.electricalDamageModPct ?? 0}%, fire ${res.fireDamageModPct ?? 0}%).`,
      )
    }
    this.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async useConsumableItem(itemName: string): Promise<{
    readonly ok: boolean
    readonly itemName: string
    readonly hpRestored: number
    readonly fatigueRestored: number
    readonly curedPoison: boolean
    readonly wokeUp: boolean
    readonly buff: { readonly id: string; readonly label: string; readonly speedBonus: number; readonly fatigueReductionPct: number; readonly durationMinutes: number } | null
    readonly hp: readonly [number, number]
    readonly fatigue: readonly [number, number]
    readonly activeBuffs: readonly string[]
  }> {
    const cleanName = itemName.trim() || 'Healing Salve'
    const res = (await this.dispatchBeta('use-consumable', { itemName: cleanName })) as {
      itemName?: string
      hpRestored?: number
      fatigueRestored?: number
      curedPoison?: boolean
      wokeUp?: boolean
      buff?: { readonly id: string; readonly label: string; readonly speedBonus: number; readonly fatigueReductionPct: number; readonly durationMinutes: number } | null
      hitPoints?: number
      maxHitPoints?: number
      fatiguePoints?: number
      maxFatigue?: number
    } | null
    if (res?.curedPoison) this.poisonLevel = 0
    if (res?.buff) {
      this.activeTonicBuffs = [...this.activeTonicBuffs.filter(b => b.id !== res.buff!.id), res.buff]
    }
    const parts: string[] = []
    if ((res?.hpRestored ?? 0) > 0) parts.push(`+${res!.hpRestored} HP`)
    if ((res?.fatigueRestored ?? 0) > 0) parts.push(`+${res!.fatigueRestored} FT`)
    if (res?.curedPoison) parts.push('Poison cured')
    if (res?.wokeUp) parts.push('Regained consciousness')
    if (res?.buff) parts.push(res.buff.label)
    this.pushLog(`Used ${cleanName}${parts.length > 0 ? `: ${parts.join(', ')}` : ''}.`)
    this.scheduleSync(0)
    const vm = this.controller.viewModel
    return {
      ok: true,
      itemName: res?.itemName ?? cleanName,
      hpRestored: res?.hpRestored ?? 0,
      fatigueRestored: res?.fatigueRestored ?? 0,
      curedPoison: Boolean(res?.curedPoison),
      wokeUp: Boolean(res?.wokeUp),
      buff: res?.buff ?? null,
      hp: [res?.hitPoints ?? vm.healthVial.current, res?.maxHitPoints ?? vm.healthVial.max],
      fatigue: [res?.fatiguePoints ?? vm.fatigueVial.current, res?.maxFatigue ?? vm.fatigueVial.max],
      activeBuffs: this.activeTonicBuffs.map(b => b.label),
    }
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
  }): Promise<{
    readonly ok: boolean
    readonly gait: 'walk' | 'run'
    readonly fatigue: readonly [number, number]
    readonly unconscious: boolean
    readonly cancelledSpells: number
  }> {
    const recover = options?.recover === true
    const amt =
      typeof options?.amount === 'number' && Number.isFinite(options.amount)
        ? Math.max(0, Math.trunc(options.amount))
        : typeof options?.tiles === 'number' && Number.isFinite(options.tiles)
          ? this.movementGait === 'run'
            ? Math.max(1, Math.floor(options.tiles / 5))
            : 0
          : 4
    const res = (await this.dispatchBeta('drain-fatigue', {
      amount: amt,
      reason: options?.reason ?? (this.movementGait === 'run' ? 'run' : 'exhaustion'),
      recover,
    })) as {
      fatiguePoints?: number
      maxFatigue?: number
      unconscious?: boolean
      newlyUnconscious?: boolean
      wokeUp?: boolean
      cancelledSpells?: number
    } | null
    const vm = this.controller.viewModel
    const ftNow = res?.fatiguePoints ?? vm.fatigueVial.current
    const ftMax = res?.maxFatigue ?? vm.fatigueVial.max
    const unc = Boolean(res?.unconscious)
    if (res?.newlyUnconscious) {
      this.pushLog(
        `Exhaustion! Fatigue reached 0 — collapsed UNCONSCIOUS!${(res.cancelledSpells ?? 0) > 0 ? ` (${res.cancelledSpells} maintained spell(s) dropped)` : ''}`,
      )
    } else if (res?.wokeUp) {
      this.pushLog(`Recovered stamina (${ftNow}/${ftMax} FT) and regained consciousness.`)
    } else if (!recover && amt > 0) {
      this.pushLog(`Running drained ${amt} Fatigue (${ftNow}/${ftMax} FT remaining).`)
    }
    this.scheduleSync(0)
    return {
      ok: true,
      gait: this.movementGait,
      fatigue: [ftNow, ftMax],
      unconscious: unc,
      cancelledSpells: res?.cancelledSpells ?? 0,
    }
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
    },
  ): Promise<{
    ok: boolean
    targetId?: string
    name?: string
    weapon?: string
    weaponCondition?: readonly [number, number]
    ranged?: boolean
    shotsFired?: number
    ammoRemaining?: number
    calledShot?: CalledShotZoneKind
    criticalTier?: 'critical-hit' | 'critical-miss' | 'normal'
    criticalEffect?: string
    selfDamage?: number
    selfFatigueDamage?: number
    targetKnockedDown?: boolean
    targetStunned?: boolean
    backstab?: boolean
    fateUsed?: boolean
    combatMode?: CombatModeKind
    apRemaining?: number
    damage?: number
    followerDamage?: number
    remainingHp?: number
    maxHp?: number
    killed?: boolean
    xpAwarded?: number
    code?: string
    error?: string
  }> {
    if (this.controller.viewModel.snapshot?.actor.unconscious) {
      const msg = 'Cannot attack while UNCONSCIOUS — recover Fatigue first!'
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, code: 'UNCONSCIOUS', error: msg }
    }
    const q = query.trim()
    if (!q) return { ok: false, error: 'Expected attack target query or sourcePath' }
    const qLower = q.toLowerCase()
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const entities = clientAny.world?.entityManager?.entities
    this.syncStoryDrivenWorldEntities()
    let found: Record<string, unknown> | null = null
    let bestDist = Infinity
    const pStart = clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : ([0, 0] as const)

    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        if (!ent || ent === clientAny.player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | {
              type?: string
              location?: { x?: number; y?: number }
              health?: { damage?: number }
              flags?: { has?: (f: string) => boolean }
            }
          | undefined
        if (!base || base.type !== 'Npc') continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const critter = rec.critter as { deathTime?: number } | undefined
        const anim =
          (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
        const dead = anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
        if (dead) continue
        if ([...this.recruitedFollowerEntities.values()].includes(rec)) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const disp = this.resolveEntityDisplayName(rec)
        if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
          const d = Math.hypot((base.location?.x ?? 0) - pStart[0], (base.location?.y ?? 0) - pStart[1])
          if (d < bestDist) {
            bestDist = d
            found = rec
          }
        }
      }
    }
    if (!found) return { ok: false, error: `No living NPC or monster matched "${q}"` }

    const sourceId = String(found.sourcePath ?? found.id ?? q)
    const displayName = this.resolveEntityDisplayName(found)
    const base = found.base as {
      location?: { x?: number; y?: number }
      health?: { damage?: number }
      flags?: { add?: (f: string) => void }
    }
    const tx = Math.round(base.location?.x ?? 0)
    const ty = Math.round(base.location?.y ?? 0)
    const equippedWeapon =
      this.localEquippedSlots.get('weapon') ??
      (this.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
    const weaponName = equippedWeapon?.label ?? 'Fists'
    const wLower = weaponName.toLowerCase()
    const rangedKind: 'firearm' | 'bow' | 'thrown' | null =
      /revolver|pistol|rifle|flintlock|gun|cannon|warbringer/i.test(wLower)
        ? 'firearm'
        : /\bbow\b/i.test(wLower)
          ? 'bow'
          : /boomerang|chakram|grenade|molotov|dynamite|throwing/i.test(wLower)
            ? 'thrown'
            : null

    if (options?.calledShot) {
      this.controller.setCalledShot(options.calledShot)
      this.syncCursorSprite()
    }
    const calledZone: CalledShotZoneKind = options?.calledShot ?? this.controller.viewModel.calledShot
    const curMode = this.controller.viewModel.combatMode
    if (curMode !== 'realtime' && !this.controller.viewModel.snapshot?.combat.active) {
      await this.dispatchBeta('start-encounter', { mode: curMode, enemyIds: [sourceId] })
    }
    if (this.controller.viewModel.snapshot?.combat.active) {
      const curAp = this.controller.viewModel.remainingAp
      if (curAp < 4) {
        const msg = `Insufficient Action Points (${curAp}/4 AP) — end your turn to restore AP!`
        this.pushLog(msg)
        this.scheduleSync(0)
        return {
          ok: false,
          code: 'INSUFFICIENT_AP',
          targetId: sourceId,
          name: displayName,
          combatMode: curMode,
          apRemaining: curAp,
          error: msg,
        }
      }
    }

    const distToTarget = Math.hypot(tx - pStart[0], ty - pStart[1])
    if (rangedKind) {
      if (clientAny.movePlayerTo && distToTarget > 14) {
        const ratio = (distToTarget - 10) / distToTarget
        const stepX = Math.round(pStart[0] + (tx - pStart[0]) * ratio)
        const stepY = Math.round(pStart[1] + (ty - pStart[1]) * ratio)
        try {
          await Promise.race([clientAny.movePlayerTo([stepX, stepY]), new Promise(r => setTimeout(r, 6000))])
        } catch {}
      }
    } else if (clientAny.movePlayerTo && distToTarget > 1.8) {
      const offsets: readonly (readonly [number, number])[] = [
        [0, -1],
        [-1, 0],
        [0, 1],
        [1, 0],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]
      for (const [dx, dy] of offsets) {
        try {
          await Promise.race([
            clientAny.movePlayerTo([tx + dx, ty + dy]),
            new Promise(resolve => setTimeout(resolve, 7500)),
          ])
          break
        } catch {
          // Try next adjacent melee tile
        }
      }
      await new Promise(resolve => setTimeout(resolve, 150))
    }
    this.syncFollowerPositions()

    const critter = (found.critter ?? {}) as {
      flags?: { has?: (f: string) => boolean } | string[]
      deathTime?: number
      stats?: { level?: number }
    }
    const isAnimal = Array.isArray(critter.flags)
      ? critter.flags.includes('Animal')
      : Boolean(critter.flags?.has?.('Animal'))
    let stats = this.retailCombatStats.get(sourceId)
    if (!stats) {
      const isKerghan = sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)
      const isWarven = sourceId.includes('9B69841C') || /warven/i.test(displayName)
      const defaultMax = isKerghan
        ? 120
        : isWarven
          ? 36
          : isAnimal
            ? 14
            : /kite|wolf|bear|rat|zombie|bandit/i.test(displayName)
              ? 18
              : 24
      stats = { hp: defaultMax, maxHp: defaultMax }
      this.retailCombatStats.set(sourceId, stats)
    }

    const wieldingFalchion = Boolean(
      equippedWeapon && (equippedWeapon.id.includes('6B6F22E4') || /kryggird|falchion/i.test(equippedWeapon.label)),
    )
    const preWeaponDur = equippedWeapon ? this.getItemDurability(equippedWeapon) : null
    const weaponBrokenBefore = Boolean(preWeaponDur && preWeaponDur.condition <= 0)
    let heroDamage = wieldingFalchion
      ? 28
      : /rapier/i.test(wLower)
        ? 11
        : /sword|katana|axe|mace|hammer/i.test(wLower)
          ? 12
          : equippedWeapon
            ? 8
            : 4
    if (weaponBrokenBefore) {
      heroDamage = Math.max(2, Math.round(heroDamage * 0.5))
    }
    let shotsFired = 1
    let ammoRemaining: number | undefined
    let criticalTier: 'critical-hit' | 'critical-miss' | 'normal' = 'normal'
    let criticalEffect = 'normal'
    let selfDamage = 0
    let selfFatigueDamage = 0
    let weaponDamagePenalty = 0
    let targetKnockedDown = false
    let targetStunned = false
    let backstabTriggered = false
    let fateUsed = false

    if (rangedKind) {
      const neededAmmoKind = rangedKind === 'firearm' ? 'bullet' : rangedKind === 'bow' ? 'arrow' : null
      if (neededAmmoKind) {
        const ammoLabel = neededAmmoKind === 'bullet' ? 'Bullet' : 'Arrow'
        const avail = this.getUnifiedInventoryItems()
          .filter(r => (neededAmmoKind === 'bullet' ? /\bbullet/i.test(r.label) : /\barrow/i.test(r.label)))
          .reduce((s, r) => s + (r.quantity ?? 1), 0)
        if (avail <= 0) {
          const msg = `Out of ${ammoLabel}s for ${weaponName}!`
          this.pushLog(msg)
          this.scheduleSync(0)
          return {
            ok: false,
            code: 'OUT_OF_AMMO',
            targetId: sourceId,
            name: displayName,
            weapon: weaponName,
            ranged: true,
            ammoRemaining: 0,
            error: msg,
          }
        }
        const pNow = clientAny.player?.base?.location
          ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
          : pStart
        const liveDist = Math.max(1, Math.round(Math.hypot(tx - pNow[0], ty - pNow[1])))
        const rangedRes = (await this.dispatchBeta('ranged-attack', {
          weaponKind: rangedKind,
          weaponId: equippedWeapon?.id ?? `ranged-${rangedKind}`,
          distanceTiles: Math.min(14, liveDist),
          ammoAvailable: avail,
          allowOverreach: false,
        })) as { shotsFired?: number; damage?: number; fateUsed?: boolean } | null
        const spent = this.consumeInventoryAmmo(neededAmmoKind)
        ammoRemaining = spent.remaining
        shotsFired = rangedRes?.shotsFired ?? 1
        fateUsed = Boolean(rangedRes?.fateUsed)
        const zoneMult = calledZone === 'head' ? 1.5 : calledZone === 'arms' || calledZone === 'legs' ? 1.25 : 1
        heroDamage = Math.max(4, Math.round((rangedRes?.damage ?? 11) * zoneMult))
        if (calledZone === 'head') criticalEffect = 'head-shot-stun'
        else if (calledZone === 'arms') criticalEffect = 'arm-shot-disarm'
        else if (calledZone === 'legs') criticalEffect = 'leg-shot-cripple'
      } else {
        heroDamage = 12
      }
      if (this.controller.viewModel.snapshot?.actor.prowling) {
        await this.dispatchBeta('toggle-prowl', { enabled: false })
        this.syncPlayerStealthVisual(false)
      }
    } else {
      const csRes = (await this.dispatchBeta('called-shot', {
        targetId: sourceId,
        zone: calledZone,
        baseDamage: heroDamage,
        roll: calledZone !== 'none' ? 88 : 50,
        ...(options?.forceCritical ? { forceCritical: options.forceCritical } : {}),
        allowOverreach: false,
      })) as {
        damage?: number
        criticalTier?: 'critical-hit' | 'critical-miss' | 'normal'
        effect?: string
        selfDamage?: number
        selfFatigueDamage?: number
        weaponDamagePenalty?: number
        targetKnockedDown?: boolean
        targetStunned?: boolean
        backstab?: boolean
        fateUsed?: boolean
      } | null
      if (csRes && typeof csRes.damage === 'number') {
        heroDamage = csRes.damage
        criticalTier = csRes.criticalTier ?? 'normal'
        criticalEffect = csRes.effect ?? 'normal'
        selfDamage = csRes.selfDamage ?? 0
        selfFatigueDamage = csRes.selfFatigueDamage ?? 0
        weaponDamagePenalty = csRes.weaponDamagePenalty ?? 0
        targetKnockedDown = Boolean(csRes.targetKnockedDown)
        targetStunned = Boolean(csRes.targetStunned)
        backstabTriggered = Boolean(csRes.backstab)
        fateUsed = Boolean(csRes.fateUsed)
      }
      this.syncPlayerStealthVisual(false)
    }

    // Critical Miss (Fumble) — attacker misses target, takes self-hit / knockdown / weapon wear, 0 XP
    if (criticalTier === 'critical-miss') {
      const wearExtra =
        equippedWeapon && weaponDamagePenalty > 0
          ? this.degradeItemDurability(equippedWeapon, weaponDamagePenalty)
          : null
      const fumbleMsg =
        criticalEffect === 'weapon-break'
          ? `CRITICAL MISS! ${weaponName} struck hard stone and suffered -${weaponDamagePenalty} durability!${wearExtra ? ` (${wearExtra.condition}/${wearExtra.maxCondition})` : ''}`
          : criticalEffect === 'fumble-knockdown'
            ? `CRITICAL MISS! Slipped and fell prone (${selfDamage} self-dmg, -${selfFatigueDamage} FT, turn lost)!`
            : `CRITICAL MISS! Self-hit with ${weaponName} for ${selfDamage} HP and ${selfFatigueDamage} FT (0 XP)!`
      this.lastCriticalCallout = fumbleMsg
      this.pushLog(fumbleMsg)
      this.scheduleSync(0)
      const vmMiss = this.controller.viewModel
      return {
        ok: true,
        targetId: sourceId,
        name: displayName,
        weapon: weaponName,
        ...(wearExtra ? { weaponCondition: [wearExtra.condition, wearExtra.maxCondition] as const } : {}),
        ranged: rangedKind !== null,
        shotsFired,
        calledShot: calledZone,
        criticalTier,
        criticalEffect,
        selfDamage,
        selfFatigueDamage,
        targetKnockedDown: false,
        targetStunned: false,
        backstab: false,
        fateUsed: false,
        combatMode: vmMiss.combatMode,
        apRemaining: vmMiss.remainingAp,
        damage: 0,
        followerDamage: 0,
        remainingHp: stats.hp,
        maxHp: stats.maxHp,
        killed: false,
        xpAwarded: 0,
      }
    }
    const weaponWear = equippedWeapon ? this.degradeItemDurability(equippedWeapon, 2) : null
    const activePartyOrder = (kw: string) =>
      [...this.recruitedNpcNames].some(
        n => n.toLowerCase().includes(kw) && this.recruitedFollowerOrders.get(n) !== 'wait',
      )
    const hasVirgil = this.recruitedNpcNames.has('Virgil') && this.recruitedFollowerOrders.get('Virgil') !== 'wait'
    const hasSogg = activePartyOrder('sogg')
    const hasMagnus = activePartyOrder('magnus')
    const hasChukka = activePartyOrder('chukka')
    const hasRaven = activePartyOrder('raven')
    const hasArronax = activePartyOrder('arronax')
    const hasJayna = activePartyOrder('jayna')
    const hasDante = activePartyOrder('dante')
    const hasGeoffrey = activePartyOrder('geoffrey')
    const hasDog = activePartyOrder('mutt') || activePartyOrder('dog')
    const hasTorian = activePartyOrder('torian')
    const hasVollinger = activePartyOrder('vollinger')
    const hasSebastian = activePartyOrder('sebastian')
    const hasFranklin = activePartyOrder('franklin') || activePartyOrder('payne')
    const hasZan = activePartyOrder("z'an") || activePartyOrder('zan')
    const hasBane = activePartyOrder('bane')
    const hasGorgoth = activePartyOrder('gorgoth')
    const hasKraka = activePartyOrder('kraka')
    const virgilBonus = hasVirgil ? this.computeCompanionWeaponBonus('Virgil') : { bonus: 0, weaponLabel: null }
    const soggBonus = hasSogg ? this.computeCompanionWeaponBonus('Sogg Mead Mug') : { bonus: 0, weaponLabel: null }
    const magnusBonus = hasMagnus ? this.computeCompanionWeaponBonus('Magnus') : { bonus: 0, weaponLabel: null }
    const virgilDmg = hasVirgil ? 6 + virgilBonus.bonus : 0
    const soggDmg = hasSogg ? 10 + soggBonus.bonus : 0
    const magnusDmg = hasMagnus ? 9 + magnusBonus.bonus : 0
    const chukkaDmg = hasChukka ? 11 + this.computeCompanionWeaponBonus('Chukka').bonus : 0
    const ravenDmg = hasRaven ? 9 + this.computeCompanionWeaponBonus('Raven').bonus : 0
    const arronaxDmg = hasArronax ? 18 + this.computeCompanionWeaponBonus('Arronax').bonus : 0
    const extraCompanions: readonly [boolean, string, number][] = [
      [hasJayna, 'Jayna Stiles', 7 + (hasJayna ? this.computeCompanionWeaponBonus('Jayna Stiles').bonus : 0)],
      [hasDante, 'Dante', 9 + (hasDante ? this.computeCompanionWeaponBonus('Dante').bonus : 0)],
      [
        hasGeoffrey,
        'Geoffrey Tarrelond-Ashe',
        11 + (hasGeoffrey ? this.computeCompanionWeaponBonus('Geoffrey Tarrelond-Ashe').bonus : 0),
      ],
      [hasDog, 'Worthless Mutt', 14],
      [hasTorian, 'Torian Kel', 13 + (hasTorian ? this.computeCompanionWeaponBonus('Torian Kel').bonus : 0)],
      [hasVollinger, 'Vollinger', 10 + (hasVollinger ? this.computeCompanionWeaponBonus('Vollinger').bonus : 0)],
      [hasSebastian, 'Sebastian', 12 + (hasSebastian ? this.computeCompanionWeaponBonus('Sebastian').bonus : 0)],
      [
        hasFranklin,
        'Franklin Payne',
        12 + (hasFranklin ? this.computeCompanionWeaponBonus('Franklin Payne').bonus : 0),
      ],
      [hasZan, "Z'an Al'urin", 11 + (hasZan ? this.computeCompanionWeaponBonus("Z'an Al'urin").bonus : 0)],
      [hasBane, 'The Bane of Kree', 17 + (hasBane ? this.computeCompanionWeaponBonus('The Bane of Kree').bonus : 0)],
      [hasGorgoth, 'Gorgoth', 19 + (hasGorgoth ? this.computeCompanionWeaponBonus('Gorgoth').bonus : 0)],
      [hasKraka, 'Kraka-tur', 20],
    ]
    const extraDmg = extraCompanions.reduce((sum, [active, , dmg]) => sum + (active ? dmg : 0), 0)
    const activeSummons = this.summonedAllies.filter(a => a.order !== 'wait' && a.hp > 0)
    const summonDamage = activeSummons.reduce((sum, a) => sum + a.attackDamage, 0)
    const followerDamage = virgilDmg + soggDmg + magnusDmg + chukkaDmg + ravenDmg + arronaxDmg + extraDmg + summonDamage
    const totalDmg = heroDamage + followerDamage
    stats.hp = Math.max(0, stats.hp - totalDmg)

    const attackDescParts: string[] = []
    if (rangedKind) {
      attackDescParts.push(`Fired ${weaponName}${shotsFired > 1 ? ` (${shotsFired}x Expert Volley)` : ''}`)
    } else if (backstabTriggered) {
      attackDescParts.push(`Backstabbed with ${weaponName}`)
    } else {
      attackDescParts.push(`Hit with ${weaponName}`)
    }
    if (calledZone !== 'none') attackDescParts.push(`[${calledZone.toUpperCase()} Called Shot]`)
    if (criticalTier === 'critical-hit') {
      attackDescParts.push(`[CRITICAL HIT: ${criticalEffect.toUpperCase()}!]`)
      this.lastCriticalCallout = `CRITICAL HIT (${criticalEffect.toUpperCase()}) on ${displayName} for ${heroDamage} dmg!`
    }
    if (fateUsed) attackDescParts.push('[FATE CRITICAL!]')
    this.pushLog(
      `${attackDescParts.join(' ')} → ${displayName} takes ${heroDamage} dmg!${typeof ammoRemaining === 'number' ? ` (${ammoRemaining} ammo left)` : ''}`,
    )
    if (virgilDmg > 0) {
      this.pushLog(
        `Virgil strikes ${displayName}${virgilBonus.weaponLabel ? ` with ${virgilBonus.weaponLabel}` : ''} for ${virgilDmg} dmg!`,
      )
    }
    if (soggDmg > 0) {
      this.pushLog(
        `Sogg Mead Mug smashes ${displayName}${soggBonus.weaponLabel ? ` with ${soggBonus.weaponLabel}` : ''} for ${soggDmg} dmg!`,
      )
    }
    if (magnusDmg > 0) {
      this.pushLog(
        `Magnus cleaves ${displayName}${magnusBonus.weaponLabel ? ` with ${magnusBonus.weaponLabel}` : ''} for ${magnusDmg} dmg!`,
      )
    }
    if (chukkaDmg > 0) {
      this.pushLog(`Chukka crushes ${displayName} for ${chukkaDmg} dmg!`)
    }
    if (ravenDmg > 0) {
      this.pushLog(`Raven looses an elven arrow into ${displayName} for ${ravenDmg} dmg!`)
    }
    if (arronaxDmg > 0) {
      this.pushLog(`Arronax unleashes arcane wrath upon ${displayName} for ${arronaxDmg} dmg!`)
    }
    for (const [active, compLabel, dmg] of extraCompanions) {
      if (active) this.pushLog(`${compLabel} strikes ${displayName} for ${dmg} dmg!`)
    }
    for (const ally of activeSummons) {
      const verb =
        ally.kind === 'automaton' || ally.kind === 'arachnid'
          ? 'delivers a steam-driven strike to'
          : ally.kind === 'demon' || ally.kind === 'elemental'
            ? 'sears'
            : 'savages'
      this.pushLog(`${ally.name} ${verb} ${displayName} for ${ally.attackDamage} dmg!`)
    }

    let killed = false
    let xpAwarded = 0
    if (stats.hp <= 0) {
      killed = true
      xpAwarded = isAnimal ? 65 : 110
      this.retailKills++
      this.retailXpEarned += xpAwarded
      critter.deathTime = 1
      if (base.health) base.health.damage = 32000
      base.flags?.add?.('Flat')
      base.flags?.add?.('NoBlock')
      const iso = (
        found.visual as
          | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
          | undefined
      )?.classes?.current?.sprite?.iso
      if (iso) {
        iso.alpha = 0.72
        iso.angle = -78
      }
      const curMapId = (clientAny.map as { id?: string } | undefined)?.id ?? ''
      const entProto = (base as { prototype?: number }).prototype ?? 0
      const isVoidBeast =
        curMapId === 'Void' && ((entProto >= 28456 && entProto <= 28459) || /lizard|beast|stalker/i.test(displayName))
      if (!this.retailLootInventories.has(sourceId)) {
        const builtLoot = this.buildRetailEntityLoot(found, sourceId)
        if (isVoidBeast && !builtLoot.some(i => i.prototypeId === 5620 || i.prototypeId === 15198)) {
          this.retailLootInventories.set(sourceId, [
            ...builtLoot,
            {
              id: `${sourceId}#carcass-5620`,
              label: 'Animal Carcass',
              quantity: 1,
              type: 'Generic',
              prototypeId: 5620,
            },
          ])
        } else if (builtLoot.length === 0) {
          this.retailLootInventories.set(
            sourceId,
            isAnimal
              ? [
                  {
                    id: `${sourceId}#pelt`,
                    label: `${displayName} Pelt`,
                    quantity: 1,
                    type: 'Generic',
                    prototypeId: 15100,
                  },
                ]
              : [{ id: `${sourceId}#coins`, label: 'Gold Coins', quantity: 12, type: 'Gold', prototypeId: 9076 }],
          )
        }
      }
      this.pushLog(`Defeated ${displayName}! (+${xpAwarded} XP)`)
      if (/lukan/i.test(displayName)) {
        await this.awardFatePoint('deed:slay-lukan-bridge-thieves')
      }
      if (sourceId.includes('9B69841C') || /warven/i.test(displayName)) {
        this.dialogueGlobalFlags.set(2091, 1)
        this.dialogueGlobalFlags.set(2068, 1)
        this.dialogueGlobalFlags.set(2060, 1)
        this.retailQuestStates.set(1057, 4)
        this.syncStoryDrivenWorldEntities()
        this.pushLog("With the Warven slain, Arronax's magickal prison shell shatters!")
        await this.awardFatePoint('deed:free-arronax')
      }
      if (sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)) {
        this.retailQuestStates.set(1030, 4)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1030', status: 'completed' })
        this.retailStoryState = 24
        this.dialogueGlobalFlags.set(2676, 1)
        this.triggerRetailEndgameEpilogue('combat')
      }
      void this.dispatchBeta('npc-attack', {
        targetNpcId: sourceId,
        damage: heroDamage + followerDamage,
        killed: true,
      })
      if (this.controller.viewModel.snapshot?.combat.active && !this.findNearbyLivingHostile(8)) {
        await this.dispatchBeta('end-encounter')
      }
    }

    const vmAfter = this.controller.viewModel
    this.controller.setSelectedTarget({
      id: sourceId,
      name: displayName,
      kind: killed ? 'corpse' : 'npc',
      hp: stats.hp,
      maxHp: stats.maxHp,
      hostile: !killed,
      corpseId: killed ? sourceId : null,
    })
    this.scheduleSync(0)
    return {
      ok: true,
      targetId: sourceId,
      name: displayName,
      weapon: weaponName,
      ...(weaponWear ? { weaponCondition: [weaponWear.condition, weaponWear.maxCondition] as const } : {}),
      ranged: rangedKind !== null,
      shotsFired,
      ...(typeof ammoRemaining === 'number' ? { ammoRemaining } : {}),
      calledShot: calledZone,
      criticalTier,
      criticalEffect,
      selfDamage,
      selfFatigueDamage,
      targetKnockedDown,
      targetStunned,
      backstab: backstabTriggered,
      fateUsed,
      combatMode: vmAfter.combatMode,
      apRemaining: vmAfter.remainingAp,
      damage: heroDamage,
      followerDamage,
      remainingHp: stats.hp,
      maxHp: stats.maxHp,
      killed,
      xpAwarded,
    }
  }

  async travelToOverlandArea(
    queryOrId: string,
    options?: { readonly triggerEncounter?: boolean; readonly encounterKind?: 'molochean' | 'wolves' | 'orcs' },
  ): Promise<{
    ok: boolean
    areaId?: number
    name?: string
    description?: string
    destinationTile?: readonly [number, number]
    travelHours?: number
    encounterTriggered?: boolean
    encounter?: ActiveOverlandEncounter
    error?: string
  }> {
    const q = queryOrId.trim().replace(/^area:/i, '')
    if (!q) return { ok: false, error: 'Expected overland destination name or area id' }
    const qLower = q.toLowerCase().replace(/^loc:/, '').replace(/-/g, ' ')
    let targetArea: {
      readonly id: number
      readonly name: string
      readonly description: string
      readonly tile: readonly [number, number]
    } | null = null
    if (qLower.includes('ring of brodgar') || qLower === 'brodgar') {
      targetArea = {
        id: 14,
        name: 'Ring of Brodgar',
        description: 'Ancient circle of standing stones northwest of Roseborough.',
        tile: [96793, 111985],
      }
    } else if (qLower.includes("kai'tan") || qLower.includes('kaitan')) {
      targetArea = {
        id: 18,
        name: 'Gorgoth Pass',
        description: "Treacherous mountain pass housing the Altar of Kai'tan.",
        tile: [92252, 95842],
      }
    } else if (/^\d+$/.test(q) && this.retailGameAreas[q]) {
      targetArea = this.retailGameAreas[q]!
    } else {
      for (const area of Object.values(this.retailGameAreas)) {
        if (area.name.toLowerCase() === qLower || area.name.toLowerCase().includes(qLower)) {
          targetArea = area
          break
        }
      }
    }
    if (!targetArea) {
      if (qLower.includes('shrouded'))
        targetArea = { id: 1, name: 'Shrouded Hills', description: 'A small mining town.', tile: [84176, 90226] }
      else if (qLower.includes('crash'))
        targetArea = {
          id: 2,
          name: 'Crash Site',
          description: 'The remains of the crashed blimp.',
          tile: [82592, 92960],
        }
      else if (qLower.includes('black root') || qLower.includes('blackroot'))
        targetArea = { id: 3, name: 'Black Root', description: 'A border town.', tile: [92096, 70218] }
      else if (qLower.includes('caladon'))
        targetArea = { id: 4, name: 'Caladon', description: 'A thriving feudal kingdom.', tile: [116894, 102768] }
      else if (qLower.includes('dernholm'))
        targetArea = {
          id: 5,
          name: 'Dernholm, capital of Cumbria',
          description: 'A dying feudal kingdom.',
          tile: [105618, 79163],
        }
      else if (qLower.includes('qintarra') || qLower.includes('quintarra'))
        targetArea = { id: 6, name: 'Qintarra', description: 'A large elven community.', tile: [42009, 98922] }
      else if (qLower.includes('black mountain') || qLower === 'bmc')
        targetArea = {
          id: 7,
          name: 'The Black Mountain Mines',
          description: 'Ancient Dwarven mines high in the Stonewall Range.',
          tile: [48174, 83690],
        }
      else if (qLower.includes('ashbury'))
        targetArea = { id: 8, name: 'Ashbury', description: 'A city on the eastern seaboard.', tile: [62472, 32320] }
      else if (qLower.includes('wheel clan'))
        targetArea = {
          id: 9,
          name: 'Wheel Clan',
          description: 'Hidden Dwarven stronghold beneath the Stonewall Range.',
          tile: [42562, 61050],
        }
      else if (qLower.includes('stillwater'))
        targetArea = {
          id: 10,
          name: 'Stillwater',
          description: "A quiet mountain village near Hardin's Pass.",
          tile: [48162, 76113],
        }
      else if (qLower.includes('tulla'))
        targetArea = {
          id: 11,
          name: 'Tulla',
          description: 'A mysterious city of mages deep in the Vendigroth Wastes.',
          tile: [31171, 28455],
        }
      else if (qLower.includes('falcon'))
        targetArea = {
          id: 12,
          name: "Falcon's Ache",
          description: 'Elven holy ground, at the edge of the Glimmering Forest.',
          tile: [35969, 104172],
        }
      else if (qLower.includes('roseborough'))
        targetArea = {
          id: 13,
          name: 'Roseborough',
          description: 'A small town near the Ring of Brodgar.',
          tile: [96883, 112027],
        }
      else if (qLower.includes('ancient ruins'))
        targetArea = { id: 14, name: 'Ancient Ruins', description: 'Ancient Ruins.', tile: [94639, 112279] }
      else if (qLower.includes('dark elf camp'))
        targetArea = {
          id: 15,
          name: 'Dark Elf Camp',
          description: "The dark elves' base camp near the ruins of Vendigroth.",
          tile: [41521, 22184],
        }
      else if (qLower.includes("t'sen") || qLower.includes('tsen'))
        targetArea = { id: 16, name: "T'sen-Ang", description: 'Home of the Dark Elves.', tile: [18911, 96416] }
      else if (qLower.includes('hardin'))
        targetArea = {
          id: 17,
          name: "Hardin's Pass",
          description: 'A treacherous snowy pass leading to the Glimmering Forest.',
          tile: [45629, 82492],
        }
      else if (qLower.includes('gateway') || qLower.includes('wastes'))
        targetArea = {
          id: 20,
          name: 'Gateway to the Wastes',
          description: 'A bridge leading into the Vendigroth Wastes.',
          tile: [47350, 29874],
        }
      else if (qLower.includes('tarant'))
        targetArea = { id: 21, name: 'Tarant', description: 'The industrial capital of Arcanum.', tile: [65663, 62178] }
      else if (qLower.includes('vendigroth'))
        targetArea = {
          id: 22,
          name: 'Vendigroth Ruins',
          description: 'The remnants of an ancient city.',
          tile: [37452, 19704],
        }
      else if (qLower.includes('nasrudin'))
        targetArea = {
          id: 23,
          name: "Nasrudin's Resting Place",
          description: 'Reputed to be the location of the remains of Nasrudin.',
          tile: [120881, 46198],
        }
      else if (qLower.includes('stringy pete'))
        targetArea = { id: 24, name: 'Stringy Petes Cove', description: 'A haunted cove.', tile: [85717, 43669] }
      else if (qLower.includes('boat landing') || qLower.includes('thanatos'))
        targetArea = {
          id: 50,
          name: 'Boat Landing on Thanatos',
          description: 'Landing for the Isle of Death.',
          tile: [101945, 40223],
        }
      else if (qLower.includes('ashlag'))
        targetArea = {
          id: 51,
          name: 'Village of the Ashlag Tribe',
          description: 'The home of a primitive tribe.',
          tile: [108786, 47628],
        }
      else if (qLower.includes('bogaroth'))
        targetArea = {
          id: 52,
          name: 'The Lair of the Bogaroth',
          description: 'The reputed lair of the Bogaroth.',
          tile: [112926, 41056],
        }
      else if (qLower.includes('land bridge'))
        targetArea = {
          id: 54,
          name: 'Land Bridge',
          description: 'Beginning of the trail leading to the god of Thanatos.',
          tile: [120624, 46112],
        }
      else if (qLower.includes('dragon pool'))
        targetArea = {
          id: 55,
          name: 'Dungeon of the Dragon Pool',
          description: "Ancient mountain cavern rumoured to hold a pool of Dragon's Blood.",
          tile: [50488, 63608],
        }
      else if (qLower.includes('ancient temple') || qLower.includes('derian'))
        targetArea = {
          id: 56,
          name: 'Ancient Temple',
          description: 'Ruined temple of the Derian-Ka.',
          tile: [58743, 49718],
        }
      else if (qLower.includes('vollinger'))
        targetArea = {
          id: 47,
          name: "Vollinger's Meeting Place",
          description: 'Secluded cabin rendezvous.',
          tile: [62751, 78754],
        }
      else if (qLower.includes('thieves cave'))
        targetArea = { id: 62, name: 'Thieves Cave', description: 'Hidden bandit cavern.', tile: [98206, 99225] }
      else if (qLower.includes('gorgoth pass'))
        targetArea = {
          id: 18,
          name: 'Gorgoth Pass',
          description: 'A long forgotten pass joining the kingdoms of Dernholm and Caladon.',
          tile: [92287, 96014],
        }
      else if (qLower.includes('kree'))
        targetArea = { id: 43, name: 'Kree', description: 'Ruined barbarian city.', tile: [76973, 40699] }
      else if (qLower.includes('vooriden'))
        targetArea = { id: 26, name: 'Vooriden', description: 'Shrine village of Halcyon.', tile: [76127, 55779] }
      else if (qLower.includes('bedokaan'))
        targetArea = {
          id: 34,
          name: 'The Bedokaan Village',
          description: 'Hidden marshland village of the Bedokaan.',
          tile: [20051, 75497],
        }
      else if (qLower.includes('torg'))
        targetArea = { id: 69, name: "Torg's Altar", description: 'Ancient stone altar of Torg.', tile: [72805, 77797] }
      else if (qLower.includes('kerlin'))
        targetArea = {
          id: 70,
          name: "Kerlin's Altar",
          description: 'Ancient altar of Kerlin, God of Coin.',
          tile: [26977, 56490],
        }
      else if (qLower.includes('bolo'))
        targetArea = {
          id: 71,
          name: "Bolo's Altar",
          description: 'Secluded woodland altar of Bolo.',
          tile: [104610, 104104],
        }
      else if (qLower.includes('ancient maze') || qLower === 'maze')
        targetArea = {
          id: 78,
          name: 'Ancient Maze',
          description: 'Overgrown labyrinth of weathered stone.',
          tile: [101345, 87527],
        }
      else return { ok: false, error: `Unknown overland destination "${q}"` }
    }

    this.discoveredAreaIds.add(targetArea.id)
    const originArea = this.retailGameAreas[String(this.currentOverlandAreaId)] ?? {
      id: this.currentOverlandAreaId,
      name: this.currentOverlandAreaId === 2 ? 'Crash Site' : 'Shrouded Hills',
      tile: [84176, 90226] as const,
    }
    const rawTileDist = Math.hypot(targetArea.tile[0] - originArea.tile[0], targetArea.tile[1] - originArea.tile[1])
    const travelHours = Math.max(4, Math.min(96, Math.round(rawTileDist / 850) || 6))

    if (options?.triggerEncounter) {
      const originW = Math.round(originArea.tile[1] / 64)
      const originS = Math.round(originArea.tile[0] / 64)
      const destW = Math.round(targetArea.tile[1] / 64)
      const destS = Math.round(targetArea.tile[0] / 64)
      const midpointW = Math.round((originW + destW) * 0.5)
      const midpointS = Math.round((originS + destS) * 0.5)
      const encKind = options.encounterKind ?? (this.retailStoryState >= 1 ? 'molochean' : 'wolves')
      const encounterSpec: ActiveOverlandEncounter =
        encKind === 'wolves'
          ? {
              id: `enc-wolves-${Date.now()}`,
              title: 'Voracious Mountain Wolves',
              subtitle: 'A snarling pack of grey Stonewall timber wolves surrounds your camp along the trail!',
              kind: 'wolves',
              originAreaId: originArea.id,
              originName: originArea.name,
              destAreaId: targetArea.id,
              destName: targetArea.name,
              destTile: targetArea.tile,
              midpointW,
              midpointS,
              travelHours,
              enemies: ['Voracious Timber Wolf', 'Alpha Crag Wolf', 'Timber Wolf'],
              lootDropLabel: 'Wolf Pelt',
              lootPrototypeId: 15085,
            }
          : encKind === 'orcs'
            ? {
                id: `enc-orcs-${Date.now()}`,
                title: 'Stonewall Orc Bandits',
                subtitle: 'Armed orcish highwaymen block the mountain road and demand a toll!',
                kind: 'orcs',
                originAreaId: originArea.id,
                originName: originArea.name,
                destAreaId: targetArea.id,
                destName: targetArea.name,
                destTile: targetArea.tile,
                midpointW,
                midpointS,
                travelHours,
                enemies: ['Orc Highwayman', 'Orc Crossbowman'],
                lootDropLabel: 'Unidentified Enchanted Dagger',
                lootPrototypeId: 6001,
              }
            : {
                id: `enc-molochean-${Date.now()}`,
                title: 'Molochean Hand Ambush',
                subtitle: 'Cloaked assassins bearing crimson hand medallions emerge from ambush on the overland trail!',
                kind: 'molochean',
                originAreaId: originArea.id,
                originName: originArea.name,
                destAreaId: targetArea.id,
                destName: targetArea.name,
                destTile: targetArea.tile,
                midpointW,
                midpointS,
                travelHours,
                enemies: ['Molochean Hand Assassin', 'Molochean Hand Cutthroat'],
                lootDropLabel: 'Molochean Hand Amulet',
                lootPrototypeId: 8179,
              }
      const curBetaLocEnc = this.controller.viewModel.snapshot?.overland?.currentLocationId
      const encBetaDest = curBetaLocEnc === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant'
      await this.dispatchBeta('overland-travel', {
        destinationId: encBetaDest,
        discoverFirst: true,
        triggerEncounter: true,
        pauseForEncounter: true,
        terrain: encKind === 'wolves' ? 'mountain' : 'road',
      })
      this.selectedDestinationId = `area:${targetArea.id}`
      this.activeOverlandEncounter = encounterSpec
      this.mapViewMode = 'world'
      this.openWindow('overland')
      this.pushLog(
        `Overland ambush en route to ${targetArea.name}: ${encounterSpec.title} at (${midpointW} W, ${midpointS} S)!`,
      )
      this.scheduleSync(0)
      return {
        ok: true,
        areaId: targetArea.id,
        name: targetArea.name,
        description: targetArea.description,
        destinationTile: targetArea.tile,
        travelHours,
        encounterTriggered: true,
        encounter: encounterSpec,
      }
    }
    const slugMap: Record<number, string> = {
      1: 'loc:shrouded-hills',
      2: 'loc:crash-site',
      3: 'loc:black-root',
      4: 'loc:caladon',
      5: 'loc:dernholm',
      6: 'loc:quintarra',
      7: 'loc:wheel-clan',
      8: 'loc:ashbury',
      9: 'loc:wheel-clan',
      10: 'loc:quintarra',
      11: 'loc:tarant',
      12: 'loc:quintarra',
      13: 'loc:caladon',
      14: 'loc:caladon',
      15: 'loc:tarant',
      16: 'loc:quintarra',
      17: 'loc:quintarra',
      19: 'loc:isle-of-despair',
      20: 'loc:tarant',
      21: 'loc:tarant',
      22: 'loc:tarant',
      23: 'loc:caladon',
      24: 'loc:black-root',
      50: 'loc:caladon',
      51: 'loc:caladon',
      52: 'loc:caladon',
      54: 'loc:caladon',
    }
    const betaDestId = slugMap[targetArea.id] ?? 'loc:shrouded-hills'
    const clientAny = this.client as unknown as {
      authorityLastPath?: unknown
      player?: {
        base?: {
          location?: {
            x: number
            y: number
            constructor?: new (xy: readonly [number, number]) => unknown
            set?: (xy: [number, number]) => void
          }
          offset?: unknown
        }
        visual?: {
          classes?: {
            current?: {
              sprite?: {
                addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                setPosition?: (x: number, y: number) => void
                iso?: { visible?: boolean }
              }
            }
          }
        }
      }
      map?: {
        objectGroup?: unknown
        streamToLocation?: (loc: unknown) => Promise<void>
        relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
        ensureLocationLoaded?: (loc: unknown) => Promise<void>
        moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
      }
      scene?: {
        addMap?: (map: unknown) => Promise<void>
        setCameraLocation?: (loc: unknown) => void
        sortGroup?: (group: unknown) => void
        renderer?: { clearViewportCulling?: () => void }
      }
      updateAuthorityPresentation?: () => void
    }
    const currentMapId = (this.client as unknown as { map?: { id?: string } }).map?.id
    if (currentMapId && currentMapId !== 'Arcanum1-024-fixed') {
      const switched = await this.transitionToSubMap(
        'Arcanum1-024-fixed',
        targetArea.tile[0],
        targetArea.tile[1],
        targetArea.name,
      )
      this.currentOverlandAreaId = targetArea.id
      this.closeAllModalWindows()
      return {
        ok: switched.ok,
        areaId: targetArea.id,
        name: targetArea.name,
        description: targetArea.description,
        destinationTile: switched.destinationTile ?? targetArea.tile,
        ...(switched.error ? { error: switched.error } : {}),
      }
    }

    const LocCtor = clientAny.player?.base?.location?.constructor
    // Pre-stream the destination sector on the client BEFORE dispatching the server command
    // so ClientEngine.prepareAuthorityNpcProjection already has the destination sector loaded when the snapshot arrives.
    if (LocCtor && clientAny.map && clientAny.scene) {
      const preLoc = new LocCtor(targetArea.tile)
      if (typeof clientAny.map.streamToLocation === 'function') {
        await clientAny.map.streamToLocation(preLoc)
      } else {
        await clientAny.map.ensureLocationLoaded?.(preLoc)
      }
      await clientAny.scene.addMap?.(clientAny.map)
    }

    const curBetaLoc = this.controller.viewModel.snapshot?.overland?.currentLocationId
    const effectiveBetaDestId =
      curBetaLoc === betaDestId ? (betaDestId === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant') : betaDestId
    const res = (await this.dispatchBeta('overland-travel', {
      destinationId: effectiveBetaDestId,
      discoverFirst: true,
      targetMapId: 'Arcanum1-024-fixed',
      tileX: targetArea.tile[0],
      tileY: targetArea.tile[1],
    })) as { mapTransition?: { destinationTile?: readonly [number, number] } } | null

    const destTile: readonly [number, number] = res?.mapTransition?.destinationTile ?? targetArea.tile
    if (LocCtor && clientAny.map && clientAny.scene) {
      clientAny.authorityLastPath = null
      const destLoc = new LocCtor(destTile)
      if (destTile[0] !== targetArea.tile[0] || destTile[1] !== targetArea.tile[1]) {
        if (typeof clientAny.map.streamToLocation === 'function') {
          await clientAny.map.streamToLocation(destLoc)
        } else {
          await clientAny.map.ensureLocationLoaded?.(destLoc)
        }
        await clientAny.scene.addMap?.(clientAny.map)
      }
      const pBaseLoc = clientAny.player?.base?.location
      const prevLoc = pBaseLoc ? new LocCtor([Math.round(pBaseLoc.x), Math.round(pBaseLoc.y)]) : destLoc
      if (typeof clientAny.map.relocateEntityToStreamedTile === 'function' && clientAny.player) {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, destLoc)
      } else if (pBaseLoc) {
        if (typeof pBaseLoc.set === 'function') pBaseLoc.set([destTile[0], destTile[1]])
        else {
          pBaseLoc.x = destTile[0]
          pBaseLoc.y = destTile[1]
        }
      }
      const pSprite = clientAny.player?.visual?.classes?.current?.sprite
      if (pSprite && clientAny.map.objectGroup) {
        if (typeof pSprite.addToScene === 'function') {
          pSprite.addToScene(
            clientAny.map.objectGroup,
            destTile[0] * 40,
            destTile[1] * 40,
            0,
            clientAny.player?.base?.offset ?? null,
          )
        } else {
          pSprite.setPosition?.(destTile[0] * 40, destTile[1] * 40)
        }
        if (pSprite.iso) pSprite.iso.visible = true
      }
      clientAny.scene.renderer?.clearViewportCulling?.()
      clientAny.updateAuthorityPresentation?.()
      if (clientAny.map.objectGroup) clientAny.scene.sortGroup?.(clientAny.map.objectGroup)
      clientAny.scene.setCameraLocation?.(destLoc)
    }

    this.currentOverlandAreaId = targetArea.id
    this.selectedDestinationId = `area:${targetArea.id}`
    this.activeOverlandEncounter = null
    this.activeRetailDialogue = null
    this.closeAllModalWindows()
    this.recordCurrentLocalSector()
    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions(destTile)
    this.pushLog(
      `Traveled overland to ${targetArea.name} (+${travelHours}h)${targetArea.description ? ` — ${targetArea.description}` : ''}`,
    )
    this.scheduleSync(0)
    await new Promise(resolve => setTimeout(resolve, 350))
    return {
      ok: true,
      areaId: targetArea.id,
      name: targetArea.name,
      description: targetArea.description,
      destinationTile: destTile,
      travelHours,
      encounterTriggered: false,
    }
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
    const HUB_BY_AREA: Readonly<Record<number, string>> = {
      21: 'loc:tarant',
      3: 'loc:black-root',
      8: 'loc:ashbury',
      4: 'loc:caladon',
      19: 'loc:isle-of-despair',
    }
    const DEST_META: Readonly<
      Record<
        string,
        {
          readonly areaId: number
          readonly name: string
          readonly stationTile: readonly [number, number]
          readonly harborTile: readonly [number, number]
        }
      >
    > = {
      'loc:tarant': { areaId: 21, name: 'Tarant', stationTile: [65663, 62178], harborTile: [65760, 62310] },
      'loc:black-root': { areaId: 3, name: 'Black Root', stationTile: [92096, 70218], harborTile: [92166, 70276] },
      'loc:ashbury': { areaId: 8, name: 'Ashbury', stationTile: [62472, 32320], harborTile: [62497, 32199] },
      'loc:caladon': { areaId: 4, name: 'Caladon', stationTile: [116894, 102768], harborTile: [116894, 102768] },
      'loc:isle-of-despair': {
        areaId: 19,
        name: 'Isle of Despair',
        stationTile: [56027, 20691],
        harborTile: [56027, 20691],
      },
    }
    const snap = this.controller.viewModel.snapshot
    const aptitude = snap?.actor.aptitude ?? 0
    const curHub = HUB_BY_AREA[this.currentOverlandAreaId] ?? snap?.overland?.currentLocationId ?? ''
    const allRoutes = snap?.fastTravel?.routes ?? []
    const out: Array<{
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
    }> = []
    for (const rt of allRoutes) {
      if (curHub && rt.fromLocationId !== curHub) continue
      const meta = DEST_META[rt.toLocationId]
      if (!meta) continue
      const bannedByMagick = rt.kind === 'train' && aptitude >= 45
      const destTile = rt.kind === 'train' ? meta.stationTile : meta.harborTile
      out.push({
        id: rt.id,
        kind: rt.kind,
        fromLocationId: rt.fromLocationId,
        toLocationId: rt.toLocationId,
        destAreaId: meta.areaId,
        destName: meta.name,
        destTile,
        fareGold: rt.fareGold,
        travelHours: rt.travelHours,
        bannedByMagick,
        label: `${rt.kind === 'train' ? '🚂 Rail' : '⛵ Ship'} → ${meta.name} (${rt.fareGold}g · ${rt.travelHours}h)${bannedByMagick ? ' [Magick Ban]' : ''}`,
      })
    }
    return out
  }

  async bookFastTravelTicket(
    routeOrDest: string,
    preferredKind?: 'train' | 'ship',
  ): Promise<{
    ok: boolean
    routeId?: string
    kind?: 'train' | 'ship'
    destination?: string
    areaId?: number
    fareGold?: number
    remainingGold?: number
    travelHours?: number
    destinationTile?: readonly [number, number]
    bannedByMagick?: boolean
    code?: string
    error?: string
  }> {
    const q = routeOrDest.trim().toLowerCase()
    if (!q) return { ok: false, error: 'Expected fast-travel routeId or destination city' }
    const DEST_META: Readonly<
      Record<
        string,
        {
          readonly areaId: number
          readonly name: string
          readonly stationTile: readonly [number, number]
          readonly harborTile: readonly [number, number]
        }
      >
    > = {
      'loc:tarant': { areaId: 21, name: 'Tarant', stationTile: [65663, 62178], harborTile: [65760, 62310] },
      'loc:black-root': { areaId: 3, name: 'Black Root', stationTile: [92096, 70218], harborTile: [92166, 70276] },
      'loc:ashbury': { areaId: 8, name: 'Ashbury', stationTile: [62472, 32320], harborTile: [62497, 32199] },
      'loc:caladon': { areaId: 4, name: 'Caladon', stationTile: [116894, 102768], harborTile: [116894, 102768] },
      'loc:isle-of-despair': {
        areaId: 19,
        name: 'Isle of Despair',
        stationTile: [56027, 20691],
        harborTile: [56027, 20691],
      },
    }
    const HUB_BY_AREA: Readonly<Record<number, string>> = {
      21: 'loc:tarant',
      3: 'loc:black-root',
      8: 'loc:ashbury',
      4: 'loc:caladon',
      19: 'loc:isle-of-despair',
    }
    const snap = this.controller.viewModel.snapshot
    const allRoutes = snap?.fastTravel?.routes ?? []
    const curHub = HUB_BY_AREA[this.currentOverlandAreaId] ?? snap?.overland?.currentLocationId ?? 'loc:tarant'
    let matched = allRoutes.find(r => r.id.toLowerCase() === q)
    if (!matched) {
      const slug = q.replace(/\s+/g, '-')
      const candidates = allRoutes.filter(r => {
        const destSlug = r.toLocationId.replace(/^loc:/, '')
        return r.fromLocationId === curHub && (destSlug === slug || destSlug.includes(slug))
      })
      matched =
        (preferredKind ? candidates.find(c => c.kind === preferredKind) : undefined) ??
        candidates.find(c => c.kind === 'train') ??
        candidates[0]
    }
    if (!matched) {
      return { ok: false, error: `No Steam Rail or Passenger Ship route matched "${routeOrDest}" from current hub` }
    }
    const aptitude = snap?.actor.aptitude ?? 0
    const meta = DEST_META[matched.toLocationId] ?? {
      areaId: 21,
      name: 'Tarant',
      stationTile: [65663, 62178] as const,
      harborTile: [65760, 62310] as const,
    }
    if (matched.kind === 'train' && aptitude >= 45) {
      await this.dispatchBeta('fast-travel', { routeId: matched.id })
      const msg = `Train Conductor refuses boarding on ${matched.id}: your Magickal Aptitude (+${aptitude}) threatens the steam locomotive boiler! Travel by passenger ship or overland instead.`
      this.pushLog(msg)
      this.scheduleSync(0)
      return {
        ok: false,
        routeId: matched.id,
        kind: matched.kind,
        destination: meta.name,
        bannedByMagick: true,
        code: 'MAGICK_TRAIN_BANNED',
        error: msg,
      }
    }
    const curGold = snap?.actor.gold ?? 0
    if (curGold < matched.fareGold) {
      const msg = `Need ${matched.fareGold} gold coins for ${matched.kind === 'train' ? 'Steam Rail' : 'Passenger Ship'} ticket to ${meta.name} (have ${curGold}g).`
      this.pushLog(msg)
      this.scheduleSync(0)
      return {
        ok: false,
        routeId: matched.id,
        kind: matched.kind,
        destination: meta.name,
        fareGold: matched.fareGold,
        code: 'INSUFFICIENT_GOLD',
        error: msg,
      }
    }

    const targetTile = matched.kind === 'train' ? meta.stationTile : meta.harborTile
    const currentMapId = (this.client as unknown as { map?: { id?: string } }).map?.id
    if (currentMapId && currentMapId !== 'Arcanum1-024-fixed') {
      await this.transitionToSubMap('Arcanum1-024-fixed', targetTile[0], targetTile[1], meta.name)
    }
    const clientAny = this.client as unknown as {
      authorityLastPath?: unknown
      player?: {
        base?: {
          location?: {
            x: number
            y: number
            constructor?: new (xy: readonly [number, number]) => unknown
            set?: (xy: [number, number]) => void
          }
          offset?: unknown
        }
        visual?: {
          classes?: {
            current?: {
              sprite?: {
                addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                setPosition?: (x: number, y: number) => void
                iso?: { visible?: boolean }
              }
            }
          }
        }
      }
      map?: {
        objectGroup?: unknown
        streamToLocation?: (loc: unknown) => Promise<void>
        relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
        ensureLocationLoaded?: (loc: unknown) => Promise<void>
      }
      scene?: {
        addMap?: (map: unknown) => Promise<void>
        setCameraLocation?: (loc: unknown) => void
        sortGroup?: (group: unknown) => void
        renderer?: { clearViewportCulling?: () => void }
      }
      updateAuthorityPresentation?: () => void
    }
    const LocCtor = clientAny.player?.base?.location?.constructor
    if (LocCtor && clientAny.map && clientAny.scene) {
      const preLoc = new LocCtor(targetTile)
      if (typeof clientAny.map.streamToLocation === 'function') {
        await clientAny.map.streamToLocation(preLoc)
      } else {
        await clientAny.map.ensureLocationLoaded?.(preLoc)
      }
      await clientAny.scene.addMap?.(clientAny.map)
    }

    const res = (await this.dispatchBeta('fast-travel', {
      routeId: matched.id,
      targetMapId: 'Arcanum1-024-fixed',
      tileX: targetTile[0],
      tileY: targetTile[1],
    })) as { remainingGold?: number; mapTransition?: { destinationTile?: readonly [number, number] } } | null
    if (!res) {
      return {
        ok: false,
        routeId: matched.id,
        kind: matched.kind,
        destination: meta.name,
        error: this.actionLog[this.actionLog.length - 1] ?? 'Fast-travel booking failed',
      }
    }

    const destTile: readonly [number, number] = res.mapTransition?.destinationTile ?? targetTile
    if (LocCtor && clientAny.map && clientAny.scene) {
      clientAny.authorityLastPath = null
      const destLoc = new LocCtor(destTile)
      const pBaseLoc = clientAny.player?.base?.location
      const prevLoc = pBaseLoc ? new LocCtor([Math.round(pBaseLoc.x), Math.round(pBaseLoc.y)]) : destLoc
      if (typeof clientAny.map.relocateEntityToStreamedTile === 'function' && clientAny.player) {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, destLoc)
      } else if (pBaseLoc) {
        if (typeof pBaseLoc.set === 'function') pBaseLoc.set([destTile[0], destTile[1]])
        else {
          pBaseLoc.x = destTile[0]
          pBaseLoc.y = destTile[1]
        }
      }
      const pSprite = clientAny.player?.visual?.classes?.current?.sprite
      if (pSprite && clientAny.map.objectGroup) {
        if (typeof pSprite.addToScene === 'function') {
          pSprite.addToScene(
            clientAny.map.objectGroup,
            destTile[0] * 40,
            destTile[1] * 40,
            0,
            clientAny.player?.base?.offset ?? null,
          )
        } else {
          pSprite.setPosition?.(destTile[0] * 40, destTile[1] * 40)
        }
        if (pSprite.iso) pSprite.iso.visible = true
      }
      clientAny.scene.renderer?.clearViewportCulling?.()
      clientAny.updateAuthorityPresentation?.()
      if (clientAny.map.objectGroup) clientAny.scene.sortGroup?.(clientAny.map.objectGroup)
      clientAny.scene.setCameraLocation?.(destLoc)
    }

    this.discoveredAreaIds.add(meta.areaId)
    this.currentOverlandAreaId = meta.areaId
    this.selectedDestinationId = `area:${meta.areaId}`
    this.activeOverlandEncounter = null
    this.activeRetailDialogue = null
    this.closeAllModalWindows()
    this.recordCurrentLocalSector()
    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions(destTile)
    const remainingGold = this.controller.viewModel.snapshot?.actor.gold ?? curGold - matched.fareGold
    this.pushLog(
      matched.kind === 'train'
        ? `Boarded Steam Train → ${meta.name} Station (-${matched.fareGold}g, +${matched.travelHours}h)!`
        : `Sailed aboard Passenger Ship → ${meta.name} Harbor (-${matched.fareGold}g, +${matched.travelHours}h)!`,
    )
    this.scheduleSync(0)
    await new Promise(resolve => setTimeout(resolve, 350))
    return {
      ok: true,
      routeId: matched.id,
      kind: matched.kind,
      destination: meta.name,
      areaId: meta.areaId,
      fareGold: matched.fareGold,
      remainingGold,
      travelHours: matched.travelHours,
      destinationTile: destTile,
    }
  }

  async resolveOverlandEncounter(strategy: 'fight' | 'evade' | 'bribe' = 'fight'): Promise<{
    ok: boolean
    strategy: 'fight' | 'evade' | 'bribe'
    encounterTitle?: string
    awardedXp?: number
    goldDelta?: number
    lootDropped?: readonly string[]
    arrivedAt?: string
    destinationTile?: readonly [number, number]
    error?: string
  }> {
    const enc = this.activeOverlandEncounter
    if (!enc) {
      return { ok: false, strategy, error: 'No active overland random encounter to resolve' }
    }
    const betaRes = (await this.dispatchBeta('resolve-encounter', { action: strategy })) as {
      awardedXp?: number
      goldDelta?: number
      fateUsed?: boolean
    } | null
    const awardedXp =
      betaRes?.awardedXp ?? (strategy === 'fight' ? enc.enemies.length * 60 : strategy === 'bribe' ? 45 : 35)
    const goldDelta =
      betaRes?.goldDelta ?? (strategy === 'fight' ? enc.enemies.length * 25 : strategy === 'bribe' ? -50 : 0)
    const lootDropped: string[] = []
    if (strategy === 'fight') {
      this.retailKills += enc.enemies.length
      this.retailXpEarned += awardedXp
      const dropId = `encounter-loot-${enc.kind}-${enc.lootPrototypeId}`
      if (!this.lootedRetailItems.some(i => i.id === dropId)) {
        this.lootedRetailItems.push({
          id: dropId,
          label: enc.lootDropLabel,
          quantity: 1,
          type: enc.lootPrototypeId === 8179 ? 'Armor' : enc.lootPrototypeId === 6001 ? 'Weapon' : 'Generic',
          prototypeId: enc.lootPrototypeId,
        })
        lootDropped.push(enc.lootDropLabel)
      }
      if (enc.kind === 'molochean' && !this.lootedRetailItems.some(i => i.id === 'encounter-unid-ring')) {
        this.lootedRetailItems.push({
          id: 'encounter-unid-ring',
          label: 'Unidentified Magick Ring',
          quantity: 1,
          type: 'Armor',
          prototypeId: 2804,
        })
        lootDropped.push('Unidentified Magick Ring')
      }
      this.pushLog(
        `Defeated ${enc.title} (+${awardedXp} XP, +${Math.max(0, goldDelta)} gold${lootDropped.length ? `, looted ${lootDropped.join(' & ')}` : ''})!`,
      )
    } else if (strategy === 'evade') {
      this.retailXpEarned += awardedXp
      this.pushLog(`Evaded ${enc.title} through stealth (+${awardedXp} XP)!`)
    } else {
      this.pushLog(
        goldDelta < 0
          ? `Paid ${Math.abs(goldDelta)} gold to bypass ${enc.title} safely.`
          : `Parleyed past ${enc.title} with Persuasion (+${awardedXp} XP)!`,
      )
    }
    this.activeOverlandEncounter = null
    const arrived = await this.travelToOverlandArea(String(enc.destAreaId))
    return {
      ok: arrived.ok,
      strategy,
      encounterTitle: enc.title,
      awardedXp,
      goldDelta,
      lootDropped,
      ...(arrived.name ? { arrivedAt: arrived.name } : {}),
      ...(arrived.destinationTile ? { destinationTile: arrived.destinationTile } : {}),
      ...(arrived.error ? { error: arrived.error } : {}),
    }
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
  ): { ok: boolean; note?: CustomMapNote; totalNotes: number; error?: string } {
    const title = rawTitle.trim()
    if (!title) return { ok: false, totalNotes: this.customMapNotes.length, error: 'Expected non-empty map note title' }
    const clientAny = this.client as unknown as {
      map?: { id?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
    }
    const mapId = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
    const px = explicitTile ? Math.round(explicitTile[0]) : Math.round(clientAny.player?.base?.location?.x ?? 84176)
    const py = explicitTile ? Math.round(explicitTile[1]) : Math.round(clientAny.player?.base?.location?.y ?? 90226)
    const areaName =
      mapId === 'Arcanum1-024-fixed'
        ? (this.retailGameAreas[String(this.currentOverlandAreaId)]?.name ?? 'Arcanum Overland')
        : mapId
    const note: CustomMapNote = {
      id: `note-${Date.now()}-${this.customMapNotes.length + 1}`,
      mapId,
      areaName,
      tile: [px, py],
      title,
      text: rawText.trim() || `Marked at ${areaName} [${px}, ${py}].`,
      createdAt: new Date().toISOString(),
    }
    this.customMapNotes.push(note)
    this.recordCurrentLocalSector()
    this.pushLog(`Added Map Note "${note.title}" at ${areaName} [${px}, ${py}].`)
    this.scheduleSync(0)
    return { ok: true, note, totalNotes: this.customMapNotes.length }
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

  private resolveCanonicalCompanionName(rawQuery?: string): string | null {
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

  resolveCompanionProfile(companionName: string): {
    readonly name: string
    readonly race: string
    readonly gender: 'Male' | 'Female'
    readonly age: number
    readonly portraitFallback: string
    readonly baseLevel: number
    readonly aptitude: number
    readonly schemeTitle: string
    readonly attributes: Readonly<
      Record<
        'strength' | 'constitution' | 'dexterity' | 'beauty' | 'intelligence' | 'willpower' | 'perception' | 'charisma',
        number
      >
    >
    readonly skills: Readonly<
      Record<string, { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }>
    >
    readonly knownSpellNames: readonly string[]
    readonly disciplines: Readonly<Record<string, number>>
    readonly starterEquipped: readonly { readonly slot: EquipmentSlot; readonly item: ItemRow }[]
    readonly starterPack: readonly ItemRow[]
  } {
    const n = companionName.trim()
    const low = n.toLowerCase()
    if (low.includes('virgil')) {
      return {
        name: 'Virgil',
        race: 'Human',
        gender: 'Male',
        age: 25,
        portraitFallback: 'npcvirg',
        baseLevel: 1,
        aptitude: 18,
        schemeTitle: 'White Necromancer & Healer',
        attributes: {
          strength: 9,
          constitution: 9,
          dexterity: 10,
          beauty: 10,
          intelligence: 9,
          willpower: 12,
          perception: 9,
          charisma: 10,
        },
        skills: {
          melee: { ranks: 1, training: 'apprentice' },
          dodge: { ranks: 1, training: 'none' },
          heal: { ranks: 1, training: 'apprentice' },
          'pick-locks': { ranks: 1, training: 'none' },
        },
        knownSpellNames: ['Minor Healing', 'Halt Poison', 'Major Healing', 'Resurrect'],
        disciplines: {},
        starterEquipped: [
          {
            slot: 'weapon',
            item: { id: 'comp-virgil-staff', label: 'Walking Staff', quantity: 1, type: 'Weapon', prototypeId: 6008 },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-virgil-robes',
              label: "Panarii Acolyte's Robes",
              quantity: 1,
              type: 'Armor',
              prototypeId: 8001,
            },
          },
        ],
        starterPack: [
          { id: 'comp-virgil-lockpicks', label: 'Crude Lockpicks', quantity: 1, type: 'Generic', prototypeId: 12004 },
        ],
      }
    }
    if (low.includes('sogg')) {
      return {
        name: 'Sogg Mead Mug',
        race: 'Half-Ogre',
        gender: 'Male',
        age: 31,
        portraitFallback: 'npcsogg',
        baseLevel: 2,
        aptitude: 0,
        schemeTitle: 'Melee Bodyguard',
        attributes: {
          strength: 15,
          constitution: 12,
          dexterity: 9,
          beauty: 6,
          intelligence: 5,
          willpower: 8,
          perception: 8,
          charisma: 7,
        },
        skills: {
          melee: { ranks: 2, training: 'apprentice' },
          dodge: { ranks: 2, training: 'apprentice' },
        },
        knownSpellNames: [],
        disciplines: {},
        starterEquipped: [
          {
            slot: 'weapon',
            item: { id: 'comp-sogg-sword', label: 'Heavy Broadsword', quantity: 1, type: 'Weapon', prototypeId: 6011 },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-sogg-leather',
              label: 'Stout Leather Armor',
              quantity: 1,
              type: 'Armor',
              prototypeId: 8005,
            },
          },
        ],
        starterPack: [{ id: 'comp-sogg-wine', label: 'Dwarven Ale', quantity: 1, type: 'Food', prototypeId: 10040 }],
      }
    }
    if (low.includes('magnus')) {
      return {
        name: 'Magnus',
        race: 'Dwarf',
        gender: 'Male',
        age: 112,
        portraitFallback: 'npcmag',
        baseLevel: 8,
        aptitude: -38,
        schemeTitle: 'Dwarven Smith & Mechanician',
        attributes: {
          strength: 11,
          constitution: 12,
          dexterity: 10,
          beauty: 8,
          intelligence: 12,
          willpower: 10,
          perception: 10,
          charisma: 8,
        },
        skills: {
          melee: { ranks: 3, training: 'expert' },
          dodge: { ranks: 2, training: 'apprentice' },
          repair: { ranks: 2, training: 'apprentice' },
        },
        knownSpellNames: [],
        disciplines: { mechanical: 3, smithy: 3 },
        starterEquipped: [
          {
            slot: 'weapon',
            item: { id: 'comp-magnus-axe', label: 'Dwarven War Axe', quantity: 1, type: 'Weapon', prototypeId: 6011 },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-magnus-chain',
              label: 'Dwarven Clan Chainmail',
              quantity: 1,
              type: 'Armor',
              prototypeId: 8005,
            },
          },
          {
            slot: 'gauntlets',
            item: {
              id: 'comp-magnus-gauntlets',
              label: 'Dwarven Iron Clan Gauntlets',
              quantity: 1,
              type: 'Armor',
              prototypeId: 8020,
            },
          },
        ],
        starterPack: [],
      }
    }
    if (low.includes('jayna')) {
      return {
        name: 'Jayna Stiles',
        race: 'Human',
        gender: 'Female',
        age: 24,
        portraitFallback: 'huf2',
        baseLevel: 4,
        aptitude: -28,
        schemeTitle: 'Herbologist & Physician',
        attributes: {
          strength: 8,
          constitution: 9,
          dexterity: 11,
          beauty: 12,
          intelligence: 13,
          willpower: 9,
          perception: 10,
          charisma: 10,
        },
        skills: {
          melee: { ranks: 1, training: 'apprentice' },
          dodge: { ranks: 1, training: 'none' },
          heal: { ranks: 2, training: 'apprentice' },
        },
        knownSpellNames: [],
        disciplines: { herbology: 3, therapeutics: 2 },
        starterEquipped: [
          {
            slot: 'weapon',
            item: {
              id: 'comp-jayna-dagger',
              label: 'Fine Steel Dagger',
              quantity: 1,
              type: 'Weapon',
              prototypeId: 6001,
            },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-jayna-dress',
              label: "Physician's Travelling Coat",
              quantity: 1,
              type: 'Armor',
              prototypeId: 8001,
            },
          },
        ],
        starterPack: [
          { id: 'comp-jayna-salve', label: 'Healing Salve', quantity: 2, type: 'Food', prototypeId: 10040 },
        ],
      }
    }
    if (low.includes('raven')) {
      return {
        name: 'Raven',
        race: 'Elf',
        gender: 'Female',
        age: 164,
        portraitFallback: 'elf1',
        baseLevel: 16,
        aptitude: 62,
        schemeTitle: 'Royal Elven Ranger-Mage',
        attributes: {
          strength: 10,
          constitution: 10,
          dexterity: 16,
          beauty: 15,
          intelligence: 13,
          willpower: 16,
          perception: 15,
          charisma: 13,
        },
        skills: {
          bow: { ranks: 4, training: 'expert' },
          dodge: { ranks: 4, training: 'expert' },
        },
        knownSpellNames: ['Call Winds', 'Body of Water', 'Charm Beast', 'Minor Healing'],
        disciplines: {},
        starterEquipped: [
          {
            slot: 'weapon',
            item: { id: 'comp-raven-bow', label: 'Elven Hunter Bow', quantity: 1, type: 'Weapon', prototypeId: 6014 },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-raven-mail',
              label: 'Qintarran Chain Tunic',
              quantity: 1,
              type: 'Armor',
              prototypeId: 8005,
            },
          },
        ],
        starterPack: [{ id: 'comp-raven-arrows', label: 'Arrow', quantity: 40, type: 'Ammo', prototypeId: 7001 }],
      }
    }
    if (low.includes('arronax')) {
      return {
        name: 'Arronax',
        race: 'Elf',
        gender: 'Male',
        age: 2150,
        portraitFallback: 'elm1',
        baseLevel: 35,
        aptitude: 95,
        schemeTitle: 'Archmage of the Council',
        attributes: {
          strength: 11,
          constitution: 12,
          dexterity: 14,
          beauty: 13,
          intelligence: 19,
          willpower: 20,
          perception: 15,
          charisma: 14,
        },
        skills: {
          melee: { ranks: 3, training: 'expert' },
          dodge: { ranks: 4, training: 'expert' },
        },
        knownSpellNames: ['Disintegrate', 'Fireflash', 'Harm', 'Quench Life', 'Teleport'],
        disciplines: {},
        starterEquipped: [
          {
            slot: 'weapon',
            item: {
              id: 'comp-arronax-staff',
              label: 'Arcane Archmage Staff',
              quantity: 1,
              type: 'Weapon',
              prototypeId: 6008,
            },
          },
          {
            slot: 'torso',
            item: {
              id: 'comp-arronax-robes',
              label: 'Arcane Robes of Renewal',
              quantity: 1,
              type: 'Armor',
              prototypeId: 8001,
            },
          },
        ],
        starterPack: [],
      }
    }
    return {
      name: n,
      race: low.includes('loghaire') ? 'Dwarf' : low.includes('mutt') || low.includes('dog') ? 'Beast' : 'Human',
      gender: low.includes('zan') || low.includes("z'an") ? 'Female' : 'Male',
      age: 32,
      portraitFallback: 'hum1',
      baseLevel: 8,
      aptitude: low.includes('vollinger') || low.includes('sebastian') || low.includes('franklin') ? -45 : 15,
      schemeTitle: low.includes('vollinger') || low.includes('sebastian') ? 'Technologist Marksman' : 'Sworn Companion',
      attributes: {
        strength: 12,
        constitution: 11,
        dexterity: 12,
        beauty: 10,
        intelligence: 11,
        willpower: 11,
        perception: 11,
        charisma: 10,
      },
      skills: {
        melee: { ranks: 3, training: 'expert' },
        dodge: { ranks: 3, training: 'expert' },
        ...(low.includes('vollinger') || low.includes('sebastian') || low.includes('franklin')
          ? { firearms: { ranks: 3, training: 'expert' as const } }
          : {}),
      },
      knownSpellNames: [],
      disciplines: {},
      starterEquipped:
        low.includes('mutt') || low.includes('dog')
          ? []
          : [
              {
                slot: 'weapon',
                item: {
                  id: `comp-${low.replace(/\W+/g, '-')}-wpn`,
                  label: low.includes('vollinger') || low.includes('sebastian') ? 'Fine Revolver' : 'Fine Broadsword',
                  quantity: 1,
                  type: 'Weapon',
                  prototypeId: 6011,
                },
              },
              {
                slot: 'torso',
                item: {
                  id: `comp-${low.replace(/\W+/g, '-')}-arm`,
                  label: 'Adventurer Leather Coat',
                  quantity: 1,
                  type: 'Armor',
                  prototypeId: 8005,
                },
              },
            ],
      starterPack: [],
    }
  }

  private ensureCompanionGearInitialized(companionName: string): {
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

  private computeCompanionWeaponBonus(companionName: string): {
    readonly bonus: number
    readonly weaponLabel: string | null
  } {
    const canon = this.resolveCanonicalCompanionName(companionName) ?? companionName
    const eqMap = this.companionEquippedSlots.get(canon)
    const wpn = eqMap?.get('weapon')
    if (!wpn) return { bonus: 0, weaponLabel: null }
    const l = wpn.label.toLowerCase()
    if (
      /walking staff|fine steel dagger|heavy broadsword|dwarven war axe|elven hunter bow|arcane archmage staff/.test(
        l,
      ) &&
      wpn.id.startsWith('comp-')
    ) {
      return { bonus: 0, weaponLabel: wpn.label }
    }
    const bonus = /falchion|kryggird|warbringer|pyrotechnic|arcane/i.test(l)
      ? 14
      : /balanced|enchanted|revolver|rifle|katana|great|charmed/i.test(l)
        ? 8
        : /sword|axe|mace|hammer|rapier|bow|pistol/i.test(l)
          ? 5
          : 3
    return { bonus, weaponLabel: wpn.label }
  }

  getCompanionRosterSummary(): readonly {
    readonly name: string
    readonly order: string
    readonly level: number
    readonly scheme: string
    readonly equipped: readonly { readonly slot: EquipmentSlot; readonly id: string; readonly label: string }[]
    readonly inventory: readonly { readonly id: string; readonly label: string; readonly quantity: number }[]
  }[] {
    const heroLv = this.controller.viewModel.snapshot?.actor.level ?? 1
    const allNames = [
      ...new Set([...this.recruitedNpcNames, ...(this.latestCompanions?.companions.map(c => c.label) ?? [])]),
    ]
    return allNames.map(name => {
      const prof = this.resolveCompanionProfile(name)
      const { equipped, pack } = this.ensureCompanionGearInitialized(name)
      return {
        name,
        order: this.recruitedFollowerOrders.get(name) ?? 'follow',
        level: Math.max(prof.baseLevel, heroLv),
        scheme: prof.schemeTitle,
        equipped: [...equipped.entries()].map(([slot, it]) => ({ slot, id: it.id, label: it.label })),
        inventory: pack.map(it => ({ id: it.id, label: it.label, quantity: it.quantity ?? 1 })),
      }
    })
  }

  async manageFollowerGear(
    action: 'inspect-inventory' | 'inspect-sheet' | 'hero' | 'give' | 'take' | 'equip' | 'unequip' | 'order',
    followerQuery?: string,
    itemQuery?: string,
    orderArg?: 'follow' | 'wait',
  ): Promise<{
    ok: boolean
    action: string
    follower?: string
    inspectedCompanion?: string | null
    item?: string
    slot?: string
    order?: string
    equipped?: readonly { readonly slot: EquipmentSlot; readonly label: string }[]
    inventory?: readonly string[]
    error?: string
  }> {
    if (action === 'hero') {
      this.inspectedCompanionName = null
      this.scheduleSync(0)
      return { ok: true, action, inspectedCompanion: null }
    }
    const followerName = this.resolveCanonicalCompanionName(followerQuery)
    if (!followerName) {
      return {
        ok: false,
        action,
        error: followerQuery ? `No recruited follower matched "${followerQuery}"` : 'No followers currently in party',
      }
    }
    const { equipped, pack } = this.ensureCompanionGearInitialized(followerName)
    const summarize = () => ({
      equipped: [...equipped.entries()].map(([slot, it]) => ({ slot, label: it.label })),
      inventory: pack.map(it => it.label),
    })

    if (action === 'inspect-inventory') {
      this.inspectedCompanionName = followerName
      this.openWindow('inventory')
      return { ok: true, action, follower: followerName, inspectedCompanion: followerName, ...summarize() }
    }
    if (action === 'inspect-sheet') {
      this.inspectedCompanionName = followerName
      this.openWindow('character')
      return { ok: true, action, follower: followerName, inspectedCompanion: followerName, ...summarize() }
    }
    if (action === 'order') {
      const nextOrd: 'follow' | 'wait' = orderArg === 'wait' ? 'wait' : 'follow'
      this.recruitedFollowerOrders.set(followerName, nextOrd)
      const authComp = this.latestCompanions?.companions.find(c => c.label.toLowerCase() === followerName.toLowerCase())
      if (authComp) void this.client.orderCompanion(authComp.id, nextOrd)
      if (nextOrd === 'follow') this.syncFollowerPositions()
      this.pushLog(`Ordered ${followerName} to ${nextOrd}.`)
      this.scheduleSync(0)
      return { ok: true, action, follower: followerName, order: nextOrd, ...summarize() }
    }

    const q = (itemQuery ?? this.selectedInventoryItemId ?? '').trim()
    const qLower = q.toLowerCase()

    if (action === 'give' || action === 'equip') {
      const heroItems = this.getUnifiedInventoryItems().filter(i => !i.equippedSlot && i.id !== '__pc_gold__')
      const target = q
        ? heroItems.find(
            i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
          )
        : heroItems[0]
      if (!target) {
        // Also check if the item is already in the follower's pack when action === 'equip'
        if (action === 'equip' && q) {
          const inPackIdx = pack.findIndex(
            i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
          )
          if (inPackIdx >= 0) {
            const fromPack = pack[inPackIdx]!
            const slot = this.inferEquipmentSlot(fromPack)
            if (!slot)
              return { ok: false, action, follower: followerName, error: `${fromPack.label} cannot be equipped` }
            pack.splice(inPackIdx, 1)
            const prevEq = equipped.get(slot)
            if (prevEq) pack.push({ ...prevEq, equippedSlot: undefined })
            equipped.set(slot, { ...fromPack, equippedSlot: slot })
            this.inspectedCompanionName = followerName
            this.pushLog(`${followerName} equipped ${fromPack.label} (${slot}).`)
            this.scheduleSync(0)
            return {
              ok: true,
              action,
              follower: followerName,
              inspectedCompanion: followerName,
              item: fromPack.label,
              slot,
              ...summarize(),
            }
          }
        }
        return {
          ok: false,
          action,
          follower: followerName,
          error: q ? `No unequipped hero item matched "${q}"` : 'No unequipped hero item to transfer',
        }
      }

      // Remove 1 unit from hero inventory
      const lootIdx = this.lootedRetailItems.findIndex(i => i.id === target.id)
      if (lootIdx >= 0) {
        const cur = this.lootedRetailItems[lootIdx]!
        if ((cur.quantity ?? 1) > 1) {
          this.lootedRetailItems[lootIdx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
        } else {
          this.lootedRetailItems.splice(lootIdx, 1)
        }
      } else if (target.id.startsWith('shop-start:')) {
        this.consumedShopQuantities.set(target.id, (this.consumedShopQuantities.get(target.id) ?? 0) + 1)
      }

      const transferred: ItemRow = { ...target, quantity: 1, equippedSlot: undefined }
      const slot = action === 'equip' ? this.inferEquipmentSlot(transferred) : null
      if (slot) {
        const prevEq = equipped.get(slot)
        if (prevEq) pack.push({ ...prevEq, equippedSlot: undefined })
        equipped.set(slot, { ...transferred, equippedSlot: slot })
        this.inspectedCompanionName = followerName
        this.pushLog(`Gave & equipped ${transferred.label} on ${followerName} (${slot})!`)
        this.scheduleSync(0)
        return {
          ok: true,
          action,
          follower: followerName,
          inspectedCompanion: followerName,
          item: transferred.label,
          slot,
          ...summarize(),
        }
      }
      pack.push(transferred)
      this.inspectedCompanionName = followerName
      this.pushLog(`Transferred ${transferred.label} to ${followerName}'s pack.`)
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        follower: followerName,
        inspectedCompanion: followerName,
        item: transferred.label,
        ...summarize(),
      }
    }

    if (action === 'unequip') {
      const matchEntry = [...equipped.entries()].find(
        ([slot, it]) =>
          !q ||
          slot.toLowerCase() === qLower ||
          it.id.toLowerCase().includes(qLower) ||
          it.label.toLowerCase().includes(qLower),
      )
      if (!matchEntry) {
        return {
          ok: false,
          action,
          follower: followerName,
          error: q ? `No equipped item on ${followerName} matched "${q}"` : `${followerName} has no equipped items`,
        }
      }
      const [slot, removed] = matchEntry
      equipped.delete(slot)
      pack.push({ ...removed, equippedSlot: undefined })
      this.pushLog(`Unequipped ${removed.label} from ${followerName}.`)
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        follower: followerName,
        inspectedCompanion: this.inspectedCompanionName,
        item: removed.label,
        slot,
        ...summarize(),
      }
    }

    // action === 'take' (return item from follower pack or equipped slot to hero backpack)
    const packIdx = q
      ? pack.findIndex(i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower))
      : pack.length > 0
        ? 0
        : -1
    if (packIdx >= 0) {
      const [taken] = pack.splice(packIdx, 1)
      this.lootedRetailItems.push({ ...taken!, equippedSlot: undefined })
      this.pushLog(`Took ${taken!.label} from ${followerName}'s pack.`)
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        follower: followerName,
        inspectedCompanion: this.inspectedCompanionName,
        item: taken!.label,
        ...summarize(),
      }
    }
    const eqEntry = [...equipped.entries()].find(
      ([slot, it]) =>
        !q ||
        slot.toLowerCase() === qLower ||
        it.id.toLowerCase().includes(qLower) ||
        it.label.toLowerCase().includes(qLower),
    )
    if (eqEntry) {
      const [slot, taken] = eqEntry
      equipped.delete(slot)
      this.lootedRetailItems.push({ ...taken, equippedSlot: undefined })
      this.pushLog(`Took ${taken.label} from ${followerName} (${slot}).`)
      this.scheduleSync(0)
      return {
        ok: true,
        action,
        follower: followerName,
        inspectedCompanion: this.inspectedCompanionName,
        item: taken.label,
        slot,
        ...summarize(),
      }
    }
    return { ok: false, action, follower: followerName, error: `No item on ${followerName} matched "${q}"` }
  }

  private buildRetailEntityLoot(ent: unknown, sourceId: string): ItemRow[] {
    const cached = this.retailLootInventories.get(sourceId)
    if (cached) return cached
    const rec = ent as {
      base?: { type?: string }
      critter?: { inventory?: readonly { id: string; slot?: number }[] }
      container?: { inventory?: readonly { id: string; slot?: number }[]; inventorySource?: number }
    }
    const items: ItemRow[] = []
    const entities = (this.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
      .world?.entityManager?.entities
    const byPath = new Map<string, unknown>()
    if (entities && typeof entities.values === 'function') {
      for (const e of entities.values()) {
        const er = e as { sourcePath?: string; id?: string }
        if (er?.sourcePath) byPath.set(er.sourcePath, e)
        if (er?.id) byPath.set(er.id, e)
      }
    }
    const listed = rec.critter?.inventory ?? rec.container?.inventory ?? []
    for (const entry of listed) {
      const child = byPath.get(entry.id) as
        | {
            base?: { type?: string; prototype?: number }
            gold?: { quantity?: number }
            ammo?: { quantity?: number }
          }
        | undefined
      const proto = child?.base?.prototype
      const idLower = entry.id.toLowerCase()
      const type = child?.base?.type ?? (idLower.includes('6b6f22e4') ? 'Weapon' : 'Generic')
      const qty = type === 'Gold' ? (child?.gold?.quantity ?? 1) : type === 'Ammo' ? (child?.ammo?.quantity ?? 1) : 1
      const label = child ? this.resolveEntityDisplayName(child) : this.enrichItemLabel(type, proto, entry.id)
      items.push({
        id: entry.id,
        label,
        quantity: qty,
        type,
        ...(proto !== undefined ? { prototypeId: proto } : {}),
      })
    }
    const invSrc = rec.container?.inventorySource ?? 0
    if (items.length === 0 && invSrc > 0) {
      const recipe = this.retailInvenSources[String(invSrc)]
      if (recipe) {
        let hash = 2166136261 >>> 0
        for (let i = 0; i < sourceId.length; i++) {
          hash = Math.imul(hash ^ sourceId.charCodeAt(i), 16777619) >>> 0
        }
        const nextRoll = () => {
          hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0
          return hash % 100
        }
        for (let idx = 0; idx < recipe.items.length; idx++) {
          const spec = recipe.items[idx]!
          if (nextRoll() < spec.chance) {
            const protoId = spec.prototype + 20
            const label = this.resolveRetailDescription(spec.prototype, protoId, 'Supply')
            items.push({
              id: `${sourceId}#spawn-${idx}-${protoId}`,
              label,
              quantity: 1,
              type: 'Generic',
              prototypeId: protoId,
            })
            if (items.length >= 6) break
          }
        }
        if (items.length === 0 && recipe.items.length > 0) {
          const first = recipe.items[0]!
          const protoId = first.prototype + 20
          items.push({
            id: `${sourceId}#spawn-0-${protoId}`,
            label: this.resolveRetailDescription(first.prototype, protoId, 'Supply'),
            quantity: 1,
            type: 'Generic',
            prototypeId: protoId,
          })
        }
      }
    }
    this.retailLootInventories.set(sourceId, items)
    return items
  }

  async lootCurrentContainer(
    action: 'take-all' | 'take' | 'close',
    itemId?: string,
  ): Promise<{ ok: boolean; looted?: string[]; targetId?: string; error?: string }> {
    if (action === 'close') {
      this.activeRetailLootSourceId = null
      this.closeAllModalWindows()
      return { ok: true }
    }
    const container = this.latestContainer
    if (!container?.targetId) {
      return { ok: false, error: 'No inspected corpse or container is currently open' }
    }
    if (this.activeRetailLootSourceId && this.activeRetailLootSourceId === container.targetId) {
      const current = this.retailLootInventories.get(container.targetId) ?? []
      const toTake = action === 'take' && itemId ? current.filter(i => i.id === itemId) : [...current]
      const remaining = action === 'take' && itemId ? current.filter(i => i.id !== itemId) : []
      for (const item of toTake) {
        if (item.type === 'Gold' || /^gold(\s+coins?)?$/i.test(item.label)) {
          const coins = Math.max(1, item.quantity ?? 1)
          await this.dispatchBeta('adjust-gold', { delta: coins })
          this.pushLog(`Looted ${coins} gold coins.`)
          continue
        }
        if (!this.lootedRetailItems.some(existing => existing.id === item.id)) {
          this.lootedRetailItems.push(item)
        }
        if (item.id.includes('A4CE79E3') || item.label.toLowerCase().includes('saint mannox')) {
          this.knownRumorIds.add(2004)
          this.pushLog('Recovered the Journal of Saint Mannox from his hidden vault!')
        }
        if (item.id.includes('A7A20E8D') || item.label.toLowerCase().includes('horror among')) {
          if (this.retailStoryState < 14) this.retailStoryState = 14
          this.knownRumorIds.add(2005)
          this.knownRumorIds.add(2001)
          for (const qDone of [1020, 1022]) {
            this.retailQuestStates.set(qDone, 4)
            void this.dispatchBeta('update-shared-quest', { questId: `quest-${qDone}`, status: 'completed' })
          }
          this.discoveredAreaIds.add(16)
          this.pushLog("Recovered 'Horror Among the Dark Elves' — T'sen-Ang (#16) marked on World Map!")
        }
        if (item.id.includes('CFD5ED68') || item.label.toLowerCase().includes('vendigroth device')) {
          if (this.retailStoryState < 19) this.retailStoryState = 19
          if ((this.retailQuestStates.get(1028) ?? 0) < 2) {
            this.retailQuestStates.set(1028, 2)
            void this.dispatchBeta('update-shared-quest', { questId: 'quest-1028', status: 'accepted' })
          }
          this.discoveredAreaIds.add(13)
          this.discoveredAreaIds.add(14)
          this.syncStoryDrivenWorldEntities()
          this.pushLog('Recovered The Vendigroth Device — travel to Nasrudin at the Ring of Brodgar!')
        }
        if (
          item.id.includes('6B6F22E4') ||
          item.label.toLowerCase().includes('falchion') ||
          item.label.toLowerCase().includes('kryggird')
        ) {
          if (this.retailStoryState < 23) this.retailStoryState = 23
          this.dialogueGlobalFlags.set(2675, 1)
          this.syncStoryDrivenWorldEntities()
          this.pushLog("Claimed Kryggird's Falchion from the Void Altar!")
        }
      }
      this.retailLootInventories.set(container.targetId, remaining)
      this.latestContainer = {
        ...container,
        items: remaining,
      }
      if (toTake.length > 0) {
        this.pushLog(`Looted ${toTake.map(i => i.label).join(', ')}.`)
      }
      this.scheduleSync(0)
      return { ok: true, targetId: container.targetId, looted: toTake.map(i => i.label) }
    }
    if (action === 'take' && itemId) {
      await this.client.takeItem(container.targetId, itemId)
    } else {
      await this.client.takeAllItems(container.targetId)
    }
    return { ok: true, targetId: container.targetId }
  }

  lookupSubMapTransition(ent: unknown): {
    readonly objectName: string
    readonly targetMapId: string
    readonly tileX: number
    readonly tileY: number
    readonly label: string
  } | null {
    if (!ent || typeof ent !== 'object') return null
    const rec = ent as {
      sourcePath?: string
      id?: string
      map?: { id?: string }
      base?: { type?: string; location?: { x?: number; y?: number } }
    }
    const sp = String(rec.sourcePath ?? rec.id ?? '').toLowerCase()
    const mapId = rec.map?.id ?? (this.client as unknown as { map?: { id?: string } }).map?.id ?? ''
    const tx = Math.round(rec.base?.location?.x ?? -1)
    const ty = Math.round(rec.base?.location?.y ?? -1)

    if (sp.includes('c0d77f6cacdf') || (mapId === 'Arcanum1-024-fixed' && tx === 65626 && ty === 62102)) {
      return {
        objectName: 'Trap Door',
        targetMapId: 'PSchuylers Lev 1-fixed',
        tileX: 79,
        tileY: 88,
        label: 'P. Schuyler & Sons — Basement Level 1',
      }
    }
    if (sp.includes('736689aef739') || (mapId === 'PSchuylers Lev 1-fixed' && tx === 78 && ty === 86)) {
      return {
        objectName: 'Ladder',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 65629,
        tileY: 62105,
        label: 'P. Schuyler & Sons Jewelers — Tarant',
      }
    }
    if (sp.includes('f56fb327cefd') || (mapId === 'PSchuylers Lev 1-fixed' && tx === 95 && ty === 102)) {
      return {
        objectName: 'Trap Door',
        targetMapId: 'PSchuylers Lev 2-fixed',
        tileX: 94,
        tileY: 83,
        label: 'P. Schuyler & Sons — Catacombs Level 2',
      }
    }
    if (sp.includes('299b73adc8ca') || (mapId === 'PSchuylers Lev 2-fixed' && tx === 95 && ty === 82)) {
      return {
        objectName: 'Ladder',
        targetMapId: 'PSchuylers Lev 1-fixed',
        tileX: 93,
        tileY: 101,
        label: 'P. Schuyler & Sons — Basement Level 1',
      }
    }
    if (sp.includes('870d22cd9f8a') || (mapId === 'PSchuylers Lev 2-fixed' && tx === 111 && ty === 95)) {
      return {
        objectName: 'Trap Door',
        targetMapId: 'PSchuylers Lev 3-fixed',
        tileX: 121,
        tileY: 95,
        label: "P. Schuyler & Sons — Necromancers' Sanctum (Level 3)",
      }
    }
    if (sp.includes('635d6ba7947a') || (mapId === 'PSchuylers Lev 3-fixed' && tx === 123 && ty === 94)) {
      return {
        objectName: 'Ladder',
        targetMapId: 'PSchuylers Lev 2-fixed',
        tileX: 112,
        tileY: 96,
        label: 'P. Schuyler & Sons — Catacombs Level 2',
      }
    }
    if (
      sp.includes('f4b64302491a') ||
      sp.includes('878a1fd09de2') ||
      (mapId === 'Arcanum1-024-fixed' && (tx === 65664 || tx === 65662) && ty === 61974)
    ) {
      return {
        objectName: 'Bates Mansion Front Door',
        targetMapId: 'Bates Mansion Lev 1',
        tileX: 93,
        tileY: 107,
        label: "Gilbert Bates' Mansion — Ground Floor",
      }
    }
    if (
      sp.includes('972c27b76622') ||
      sp.includes('729322735597') ||
      (mapId === 'Bates Mansion Lev 1' && tx >= 92 && tx <= 94 && ty >= 109 && ty <= 110 && rec.base?.type === 'Portal')
    ) {
      return {
        objectName: 'Mansion Exit Door',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 65663,
        tileY: 61977,
        label: "Gilbert Bates' Estate — Tarant",
      }
    }
    if (sp.includes('1ee452ff7e59') || (mapId === 'Bates Mansion Lev 1' && tx === 97 && ty === 101)) {
      return {
        objectName: 'Grand Stairs',
        targetMapId: 'Bates Mansion Lev 2',
        tileX: 93,
        tileY: 98,
        label: "Gilbert Bates' Mansion — Upper Floor",
      }
    }
    if (
      sp.includes('33c5e79e7b42') ||
      sp.includes('c32118eabd7a') ||
      (mapId === 'Bates Mansion Lev 2' && (tx === 92 || tx === 96) && ty === 100)
    ) {
      return {
        objectName: 'Grand Stairs',
        targetMapId: 'Bates Mansion Lev 1',
        tileX: 92,
        tileY: 104,
        label: "Gilbert Bates' Mansion — Ground Floor",
      }
    }
    if (sp.includes('d87a83022af8') || (mapId === 'Arcanum1-024-fixed' && tx === 48173 && ty === 83686)) {
      return {
        objectName: 'Mine Entrance',
        targetMapId: 'BMC',
        tileX: 124,
        tileY: 672,
        label: 'The Black Mountain Mines — Level 1',
      }
    }
    if (sp.includes('29195b42b2c4') || (mapId === 'BMC' && tx === 125 && ty === 678)) {
      return {
        objectName: 'Mine Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 48174,
        tileY: 83690,
        label: 'The Black Mountain Mines — Exterior',
      }
    }
    if (sp.includes('ad8ac993fce2') || (mapId === 'BMC' && tx === 86 && ty === 694)) {
      return {
        objectName: 'Dwarven Stairs Down',
        targetMapId: 'BMC',
        tileX: 68,
        tileY: 440,
        label: 'Black Mountain Mines — Level 2 Tunnels',
      }
    }
    if (sp.includes('7353d877') || (mapId === 'BMC' && tx === 66 && ty === 440)) {
      return {
        objectName: 'Dwarven Stairs Up',
        targetMapId: 'BMC',
        tileX: 88,
        tileY: 694,
        label: 'Black Mountain Mines — Level 1 Cavern',
      }
    }
    if (sp.includes('e6554cee94a0') || (mapId === 'BMC' && tx === 70 && ty === 677)) {
      return {
        objectName: 'Dwarven Stairs Down',
        targetMapId: 'BMC',
        tileX: 68,
        tileY: 358,
        label: 'Black Mountain Mines — Level 2 North',
      }
    }
    if (sp.includes('b42533cda001') || (mapId === 'BMC' && tx === 66 && ty === 359)) {
      return {
        objectName: 'Dwarven Stairs Up',
        targetMapId: 'BMC',
        tileX: 71,
        tileY: 677,
        label: 'Black Mountain Mines — Three-Archway Hub',
      }
    }
    if (sp.includes('55c2ddb9e517') || (mapId === 'BMC' && tx === 70 && ty === 671)) {
      return {
        objectName: 'Dwarven Stairs Down',
        targetMapId: 'BMC',
        tileX: 158,
        tileY: 157,
        label: 'Black Mountain Mines — Deep Dwarven Halls',
      }
    }
    if (sp.includes('7debda20472a') || (mapId === 'BMC' && tx === 162 && ty === 159)) {
      return {
        objectName: 'Dwarven Passage Up',
        targetMapId: 'BMC',
        tileX: 71,
        tileY: 670,
        label: 'Black Mountain Mines — Three-Archway Hub',
      }
    }
    if (sp.includes('c0ca923d6cd0') || (mapId === 'BMC' && tx === 70 && ty === 665)) {
      return {
        objectName: 'Dwarven Stairs Down',
        targetMapId: 'BMC',
        tileX: 79,
        tileY: 577,
        label: 'Black Mountain Mines — Dwarven Quarters',
      }
    }
    if (sp.includes('daf1df671f96') || (mapId === 'BMC' && tx === 78 && ty === 578)) {
      return {
        objectName: 'Dwarven Stairs Up',
        targetMapId: 'BMC',
        tileX: 71,
        tileY: 665,
        label: 'Black Mountain Mines — Three-Archway Hub',
      }
    }
    if (sp.includes('550e9584bde8') || (mapId === 'BMC' && tx === 86 && ty === 650)) {
      return {
        objectName: 'Dwarven Stairs Down',
        targetMapId: 'BMC',
        tileX: 67,
        tileY: 529,
        label: 'Black Mountain Mines — Great Vaults',
      }
    }
    if (sp.includes('1e971d5ce147') || (mapId === 'BMC' && tx === 66 && ty === 530)) {
      return {
        objectName: 'Dwarven Stairs Up',
        targetMapId: 'BMC',
        tileX: 87,
        tileY: 649,
        label: 'Black Mountain Mines — Level 1 North',
      }
    }
    if (sp.includes('10528b16e724') || (mapId === 'Arcanum1-024-fixed' && tx === 42557 && ty === 61039)) {
      return {
        objectName: 'Wheel Clan Hidden Entrance',
        targetMapId: 'Wheel Clan',
        tileX: 96,
        tileY: 696,
        label: 'The Wheel Clan — Entrance Hall',
      }
    }
    if (sp.includes('8aa5aed36b0e') || (mapId === 'Wheel Clan' && tx === 96 && ty === 699)) {
      return {
        objectName: 'Wheel Clan Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 42562,
        tileY: 61050,
        label: 'The Wheel Clan — Mountain Exterior',
      }
    }
    if (sp.includes('13124d2559ba') || (mapId === 'Wheel Clan' && tx === 79 && ty === 646)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 75,
        tileY: 479,
        label: 'The Wheel Clan — Residential Plaza',
      }
    }
    if (sp.includes('bb4e6421a615') || (mapId === 'Wheel Clan' && tx === 74 && ty === 478)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 80,
        tileY: 647,
        label: 'The Wheel Clan — Entrance Hall',
      }
    }
    if (sp.includes('58abf8f1b90b') || (mapId === 'Wheel Clan' && tx === 111 && ty === 646)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 121,
        tileY: 475,
        label: 'The Wheel Clan — Market Tier',
      }
    }
    if (sp.includes('48e563f393c7') || (mapId === 'Wheel Clan' && tx === 121 && ty === 474)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 111,
        tileY: 648,
        label: 'The Wheel Clan — Entrance Hall',
      }
    }
    if (sp.includes('11b492c4') || (mapId === 'Wheel Clan' && tx === 98 && ty === 450)) {
      return {
        objectName: 'Dwarven Passage',
        targetMapId: 'Wheel Clan',
        tileX: 224,
        tileY: 634,
        label: 'The Wheel Clan — Upper Halls',
      }
    }
    if (sp.includes('9b16768e') || (mapId === 'Wheel Clan' && tx === 223 && ty === 638)) {
      return {
        objectName: 'Dwarven Passage',
        targetMapId: 'Wheel Clan',
        tileX: 98,
        tileY: 452,
        label: 'The Wheel Clan — Residential Plaza',
      }
    }
    if (sp.includes('3da66a8d2d46') || (mapId === 'Wheel Clan' && tx === 68 && ty === 464)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 30,
        tileY: 465,
        label: 'The Wheel Clan — Western Quarters',
      }
    }
    if (sp.includes('0a5424b913d5') || (mapId === 'Wheel Clan' && tx === 29 && ty === 464)) {
      return {
        objectName: 'Dwarven Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 69,
        tileY: 465,
        label: 'The Wheel Clan — Residential Plaza',
      }
    }
    if (sp.includes('f5a6daec3c8d') || (mapId === 'Wheel Clan' && tx === 194 && ty === 602)) {
      return {
        objectName: 'Royal Corridor Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 194,
        tileY: 548,
        label: 'The Wheel Clan — Royal Antechamber',
      }
    }
    if (sp.includes('04800408b25c') || (mapId === 'Wheel Clan' && tx === 193 && ty === 546)) {
      return {
        objectName: 'Royal Corridor Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 193,
        tileY: 605,
        label: 'The Wheel Clan — Upper Halls',
      }
    }
    if (sp.includes('3bb5e3a2d7e8') || (mapId === 'Wheel Clan' && tx === 255 && ty === 602)) {
      return {
        objectName: 'East Gallery Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 254,
        tileY: 548,
        label: 'The Wheel Clan — East Royal Gallery',
      }
    }
    if (sp.includes('8facafd100ab') || (mapId === 'Wheel Clan' && tx === 253 && ty === 546)) {
      return {
        objectName: 'East Gallery Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 254,
        tileY: 605,
        label: 'The Wheel Clan — Upper Halls',
      }
    }
    if (sp.includes('7085e6903168') || (mapId === 'Wheel Clan' && tx === 224 && ty === 524)) {
      return {
        objectName: 'Throne Room Entry',
        targetMapId: 'Wheel Clan',
        tileX: 224,
        tileY: 486,
        label: "The Wheel Clan — Randver's Throne Room",
      }
    }
    if (sp.includes('01060277cd06') || (mapId === 'Wheel Clan' && tx === 224 && ty === 487)) {
      return {
        objectName: 'Throne Room Exit',
        targetMapId: 'Wheel Clan',
        tileX: 223,
        tileY: 525,
        label: 'The Wheel Clan — Royal Antechamber',
      }
    }
    if (
      sp.includes('995b2fd2caa6') ||
      sp.includes('16a264986042') ||
      (mapId === 'Wheel Clan' && (tx === 224 || tx === 220) && ty === 478)
    ) {
      return {
        objectName: 'Secret Stone Passage',
        targetMapId: 'Wheel Clan',
        tileX: 372,
        tileY: 79,
        label: "The Wheel Clan — King Loghaire's Exile Chamber",
      }
    }
    if (sp.includes('57d74d52b2d4') || (mapId === 'Wheel Clan' && tx === 377 && ty === 86)) {
      return {
        objectName: 'Secret Stone Stairs',
        targetMapId: 'Wheel Clan',
        tileX: 224,
        tileY: 481,
        label: "The Wheel Clan — Randver's Throne Room",
      }
    }
    if (sp.includes('42e560fa03b2') || (mapId === 'Wheel Clan' && tx === 197 && ty === 535)) {
      return {
        objectName: 'Dredge Descent',
        targetMapId: 'Wheel Clan',
        tileX: 263,
        tileY: 162,
        label: 'The Wheel Clan — The Dredge',
      }
    }
    if (sp.includes('1506a1212a07') || (mapId === 'Wheel Clan' && tx === 262 && ty === 160)) {
      return {
        objectName: 'Dredge Ascent',
        targetMapId: 'Wheel Clan',
        tileX: 198,
        tileY: 536,
        label: 'The Wheel Clan — Royal Antechamber',
      }
    }
    if (mapId === 'Arcanum1-024-fixed' && Math.abs(tx - 48133) <= 3 && Math.abs(ty - 75983) <= 3) {
      return {
        objectName: 'Stillwater Cave Entrance',
        targetMapId: 'Stillwater Giants Cave',
        tileX: 2095,
        tileY: 2083,
        label: "Stillwater Giant's Cave",
      }
    }
    if (mapId === 'Stillwater Giants Cave' && Math.abs(tx - 2095) <= 4 && Math.abs(ty - 2085) <= 4) {
      return {
        objectName: 'Cave Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 48133,
        tileY: 75986,
        label: 'Stillwater — North Hills',
      }
    }
    if (sp.includes('82b7a6ddd445') || (mapId === 'Qintarra' && tx === 2032 && ty === 2006)) {
      return {
        objectName: 'Qintarra Exit Passage',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 42009,
        tileY: 98910,
        label: 'Glimmering Forest — Qintarra Gate',
      }
    }
    if (sp.includes('4f4cbc942e7f') || (mapId === 'Qintarra' && tx === 2063 && ty === 1974)) {
      return {
        objectName: "Queen's Chambers Door",
        targetMapId: 'Qintarra-Queens Chambers',
        tileX: 99,
        tileY: 100,
        label: "Qintarra — The Silver Lady's Sanctuary",
      }
    }
    if (sp.includes('3a3ec634dd2f') || (mapId === 'Qintarra-Queens Chambers' && tx === 99 && ty === 102)) {
      return {
        objectName: 'Sanctuary Exit',
        targetMapId: 'Qintarra',
        tileX: 2064,
        tileY: 1975,
        label: 'Qintarra — Royal Platform',
      }
    }
    if (sp.includes('ae43f9d2ed8a') || (mapId === 'Arcanum1-024-fixed' && tx === 18912 && ty === 96387)) {
      return {
        objectName: "T'sen-Ang Tree Lift",
        targetMapId: "T'sen-Ang",
        tileX: 2038,
        tileY: 2040,
        label: "T'sen-Ang — Dark Elf Treetop Walkways",
      }
    }
    if (
      sp.includes('2f8155e0c467') ||
      sp.includes('fcb2930c3f9b') ||
      (mapId === "T'sen-Ang" && ((tx === 2038 && ty === 2037) || (tx === 2035 && ty === 2033)))
    ) {
      return {
        objectName: "T'sen-Ang Forest Descent",
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 18909,
        tileY: 96390,
        label: "Glimmering Forest — Beneath T'sen-Ang",
      }
    }
    if (sp.includes('96cd69a77646') || (mapId === "T'sen-Ang" && tx === 2008 && ty === 2006)) {
      return {
        objectName: "M'in Gorad's Chamber Door",
        targetMapId: "T'sen-Ang",
        tileX: 1955,
        tileY: 1939,
        label: "T'sen-Ang — M'in Gorad's Sanctum",
      }
    }
    if (sp.includes('90438db47cb7') || (mapId === "T'sen-Ang" && tx === 1955 && ty === 1942)) {
      return {
        objectName: 'Sanctum Exit',
        targetMapId: "T'sen-Ang",
        tileX: 2008,
        tileY: 2007,
        label: "T'sen-Ang — Upper Canopy",
      }
    }
    if (sp.includes('9fc9ed9364da') || (mapId === 'Arcanum1-024-fixed' && tx === 116817 && ty === 102645)) {
      return {
        objectName: 'First Panarii Temple Entrance',
        targetMapId: 'Caladon-Panarrii Temple',
        tileX: 96,
        tileY: 124,
        label: 'Caladon — First Panarii Temple',
      }
    }
    if (sp.includes('eb047445768f') || (mapId === 'Caladon-Panarrii Temple' && tx === 96 && ty === 127)) {
      return {
        objectName: 'Temple Courtyard Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 116816,
        tileY: 102647,
        label: 'Caladon — Panarii Temple Courtyard',
      }
    }
    if (sp.includes('ed6e98d2d5e4') || (mapId === 'Caladon-Panarrii Temple' && tx === 94 && ty === 46)) {
      return {
        objectName: 'Catacomb Stairs Down',
        targetMapId: 'Caladon-Panarrii Temple',
        tileX: 36,
        tileY: 129,
        label: "First Panarii Temple — Nasrudin's Crypt",
      }
    }
    if (sp.includes('2b5438854d98') || (mapId === 'Caladon-Panarrii Temple' && tx === 34 && ty === 130)) {
      return {
        objectName: 'Catacomb Stairs Up',
        targetMapId: 'Caladon-Panarrii Temple',
        tileX: 93,
        tileY: 47,
        label: 'First Panarii Temple — Inner Hall',
      }
    }
    if (sp.includes('a02455a874f8') || (mapId === 'Caladon-Panarrii Temple' && tx === 78 && ty === 62)) {
      return {
        objectName: 'High Priesthood Stairs',
        targetMapId: 'Caladon-Panarrii Temple',
        tileX: 149,
        tileY: 117,
        label: "First Panarii Temple — K'an Hua's Sanctum",
      }
    }
    if (sp.includes('1691dd896c32') || (mapId === 'Caladon-Panarrii Temple' && tx === 146 && ty === 118)) {
      return {
        objectName: 'High Priesthood Exit',
        targetMapId: 'Caladon-Panarrii Temple',
        tileX: 79,
        tileY: 61,
        label: 'First Panarii Temple — Inner Hall',
      }
    }
    if (sp.includes('c2f688ff825b') || (mapId === 'Arcanum1-024-fixed' && tx === 96651 && ty === 112027)) {
      return {
        objectName: "Mannox's Stone Vault",
        targetMapId: "Mannox's Hole",
        tileX: 89,
        tileY: 163,
        label: 'Roseborough — Hidden Tomb of Saint Mannox',
      }
    }
    if (sp.includes('afc1b06ea7b1') || (mapId === "Mannox's Hole" && tx === 90 && ty === 162)) {
      return {
        objectName: 'Vault Ladder Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 96650,
        tileY: 112028,
        label: 'Roseborough — Coastal Cliffs',
      }
    }
    if (sp.includes('13c1320e') || (mapId === 'Arcanum1-024-fixed' && tx === 31171 && ty === 28376)) {
      return {
        objectName: 'Tulla Sanctum Entrance',
        targetMapId: 'Tulla Interior',
        tileX: 221,
        tileY: 507,
        label: 'Tulla — Great Hall of the Mage-Masters',
      }
    }
    if (sp.includes('5d2d4e13e787') || (mapId === 'Tulla Interior' && tx === 221 && ty === 510)) {
      return {
        objectName: 'Tulla Courtyard Door',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 31171,
        tileY: 28378,
        label: "Tulla — Pelojian's Courtyard",
      }
    }
    if (sp.includes('be855ea13e72') || (mapId === 'Tulla Interior' && tx === 218 && ty === 282)) {
      return {
        objectName: "Simeon Tor's Sanctum Door",
        targetMapId: 'Tulla Interior',
        tileX: 218,
        tileY: 165,
        label: "Tulla — Master Simeon Tor's Sanctum",
      }
    }
    if (sp.includes('5225440e1abf') || (mapId === 'Tulla Interior' && tx === 219 && ty === 169)) {
      return {
        objectName: 'Sanctum Descent Door',
        targetMapId: 'Tulla Interior',
        tileX: 217,
        tileY: 284,
        label: 'Tulla — Hall of Divination',
      }
    }
    if (sp.includes('2fad5cf17e0d') || (mapId === 'Tulla Interior' && tx === 217 && ty === 156)) {
      return {
        objectName: 'Ring of Brodgar Teleporter',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 96793,
        tileY: 111985,
        label: 'Ring of Brodgar — Standing Stones',
      }
    }
    if (sp.includes('90f1db7c2aeb') || (mapId === 'Arcanum1-024-fixed' && tx === 37486 && ty === 19689)) {
      return {
        objectName: 'Vendigroth Subterranean Entrance',
        targetMapId: 'Vendigroth Underground',
        tileX: 2038,
        tileY: 2051,
        label: 'Vendigroth Ruins — Underground Level 1',
      }
    }
    if (sp.includes('f2832b8292a1') || (mapId === 'Vendigroth Underground' && tx === 2038 && ty === 2050)) {
      return {
        objectName: 'Vendigroth Surface Stairs',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 37487,
        tileY: 19689,
        label: 'Vendigroth Wastes — Surface Ruins',
      }
    }
    if (sp.includes('621771e8b4b9') || (mapId === 'Vendigroth Underground' && tx === 1982 && ty === 2094)) {
      return {
        objectName: 'Vendigroth Shaft Down (L2)',
        targetMapId: 'Vendigroth Underground',
        tileX: 2033,
        tileY: 1951,
        label: 'Vendigroth Underground — Level 2',
      }
    }
    if (sp.includes('845bf4588d9c') || (mapId === 'Vendigroth Underground' && tx === 2034 && ty === 1950)) {
      return {
        objectName: 'Vendigroth Shaft Up (L1)',
        targetMapId: 'Vendigroth Underground',
        tileX: 1982,
        tileY: 2094,
        label: 'Vendigroth Underground — Level 1',
      }
    }
    if (sp.includes('04ff3cfe1c12') || (mapId === 'Vendigroth Underground' && tx === 1998 && ty === 1964)) {
      return {
        objectName: 'Vendigroth Shaft Down (L3)',
        targetMapId: 'Vendigroth Underground',
        tileX: 2032,
        tileY: 1803,
        label: 'Vendigroth Underground — Level 3',
      }
    }
    if (sp.includes('a18b3b4d6c8b') || (mapId === 'Vendigroth Underground' && tx === 2032 && ty === 1802)) {
      return {
        objectName: 'Vendigroth Shaft Up (L2)',
        targetMapId: 'Vendigroth Underground',
        tileX: 1998,
        tileY: 1963,
        label: 'Vendigroth Underground — Level 2',
      }
    }
    if (sp.includes('3140188c8623') || (mapId === 'Vendigroth Underground' && tx === 1999 && ty === 1878)) {
      return {
        objectName: 'Vendigroth Shaft Down (L4)',
        targetMapId: 'Vendigroth Underground',
        tileX: 1994,
        tileY: 1708,
        label: 'Vendigroth Underground — Sunken City Plaza (Level 4)',
      }
    }
    if (sp.includes('78d7fe14c550') || (mapId === 'Vendigroth Underground' && tx === 1998 && ty === 1708)) {
      return {
        objectName: 'Vendigroth Shaft Up (L3)',
        targetMapId: 'Vendigroth Underground',
        tileX: 1998,
        tileY: 1882,
        label: 'Vendigroth Underground — Level 3',
      }
    }
    if (sp.includes('7a2dd63b4d6f') || (mapId === 'Vendigroth Underground' && tx === 2019 && ty === 1697)) {
      return {
        objectName: 'Vendigroth Great Laboratory Archway',
        targetMapId: 'Vendigroth Underground',
        tileX: 2008,
        tileY: 1594,
        label: 'Vendigroth Underground — Great Laboratory',
      }
    }
    if (
      sp.includes('b43230fbc42f') ||
      sp.includes('1f9506436bf4') ||
      (mapId === 'Vendigroth Underground' && ((tx === 2009 && ty === 1598) || (tx === 2011 && ty === 1602)))
    ) {
      return {
        objectName: 'Vendigroth Plaza Exit',
        targetMapId: 'Vendigroth Underground',
        tileX: 2020,
        tileY: 1700,
        label: 'Vendigroth Underground — Sunken City Plaza',
      }
    }
    if (sp.includes('5050fc67f27d') || (mapId === 'Vendigroth Underground' && tx === 2007 && ty === 1527)) {
      return {
        objectName: 'Vendigroth Deep Vault Stairs',
        targetMapId: 'Vendigroth Underground',
        tileX: 2042,
        tileY: 1444,
        label: 'Vendigroth Underground — Bottom Vault (Level 5)',
      }
    }
    if (sp.includes('9f5769d1d66a') || (mapId === 'Vendigroth Underground' && tx === 2041 && ty === 1446)) {
      return {
        objectName: 'Vendigroth Laboratory Stairs Up',
        targetMapId: 'Vendigroth Underground',
        tileX: 2008,
        tileY: 1530,
        label: 'Vendigroth Underground — Great Laboratory',
      }
    }
    if (
      sp.includes('707ba1a90444') ||
      sp.includes('9c428924b8af') ||
      (mapId === 'Void' && tx === 1185 && ty === 1050)
    ) {
      return {
        objectName: 'Void Arrival Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('70d8e714f470') || (mapId === 'Void' && tx === 1046 && ty === 1037)) {
      return {
        objectName: "Void Teleporter (Arronax's Prison)",
        targetMapId: 'Void',
        tileX: 1126,
        tileY: 932,
        label: "The Void — Arronax's Prison Island",
      }
    }
    if (sp.includes('de10518c6144') || (mapId === 'Void' && tx === 1037 && ty === 1047)) {
      return {
        objectName: "Void Teleporter (Kryggird's Cave)",
        targetMapId: 'Void',
        tileX: 996,
        tileY: 957,
        label: "The Void — Island of Kryggird's Falchion",
      }
    }
    if (sp.includes('8707d9c1006e') || (mapId === 'Void' && tx === 1039 && ty === 1055)) {
      return {
        objectName: "Void Teleporter (Kerghan's Castle)",
        targetMapId: 'Void',
        tileX: 871,
        tileY: 1052,
        label: "The Void — Kerghan's Fortress Approach",
      }
    }
    if (sp.includes('b7e46c4b570a') || (mapId === 'Void' && tx === 1050 && ty === 1049)) {
      return {
        objectName: 'Void Return Teleporter',
        targetMapId: 'Void',
        tileX: 1180,
        tileY: 1055,
        label: 'The Void — Arrival Island',
      }
    }
    if (
      sp.includes('8574bf7489ac') ||
      sp.includes('dcb47089d72b') ||
      (mapId === 'Void' && ((tx === 1125 && ty === 937) || (tx === 1124 && ty === 933)))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('91c80a19c553') || (mapId === 'Void' && tx === 982 && ty === 937)) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('647eaa4c5efd') || (mapId === 'Void' && tx === 875 && ty === 1053)) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('9e4198b75dcb') || (mapId === 'Void' && tx === 1127 && ty === 934)) {
      return {
        objectName: "Arronax's Prison Entrance",
        targetMapId: "VOID - Arronax's Interior",
        tileX: 349,
        tileY: 361,
        label: "The Void — Arronax's Prison",
      }
    }
    if (
      sp.includes('505914775b8c') ||
      sp.includes('947596ab0932') ||
      (mapId === "VOID - Arronax's Interior" && tx === 346 && ty === 364)
    ) {
      return {
        objectName: 'Prison Exit Teleporter',
        targetMapId: 'Void',
        tileX: 1126,
        tileY: 932,
        label: "The Void — Arronax's Prison Island",
      }
    }
    if (sp.includes('06cd41f7577c') || (mapId === 'Void' && tx === 997 && ty === 957)) {
      return {
        objectName: "Cave of Kryggird's Falchion Entrance",
        targetMapId: "Void - Cave Of Kriggyrd's Falchion",
        tileX: 379,
        tileY: 435,
        label: "The Void — Cave of Kryggird's Falchion",
      }
    }
    if (sp.includes('3e3f162654e2') || (mapId === "Void - Cave Of Kriggyrd's Falchion" && tx === 379 && ty === 441)) {
      return {
        objectName: 'Cave Exit Passage',
        targetMapId: 'Void',
        tileX: 996,
        tileY: 957,
        label: "The Void — Island of Kryggird's Falchion",
      }
    }
    if (sp.includes('4f54b2b27fe4') || (mapId === 'Void' && tx === 871 && ty === 1051)) {
      return {
        objectName: "Kerghan's Castle Gate",
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 93,
        tileY: 696,
        label: "The Void — Kerghan's Castle",
      }
    }
    if (sp.includes('41870d626309') || (mapId === 'VOID-Kerghans Castle' && tx === 94 && ty === 703)) {
      return {
        objectName: 'Castle Exterior Gate',
        targetMapId: 'Void',
        tileX: 871,
        tileY: 1052,
        label: "The Void — Kerghan's Fortress Approach",
      }
    }
    if (sp.includes('f56f44fcbe35') || (mapId === 'VOID-Kerghans Castle' && tx === 93 && ty === 653)) {
      return {
        objectName: 'Stargate Chamber Teleporter',
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 96,
        tileY: 563,
        label: "Kerghan's Castle — Black Mountain Clan Stargate Chamber",
      }
    }
    if (sp.includes('6dd0d65fa66c') || (mapId === 'VOID-Kerghans Castle' && tx === 96 && ty === 565)) {
      return {
        objectName: 'Castle Entrance Teleporter',
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 93,
        tileY: 656,
        label: "Kerghan's Castle — Entrance Hall",
      }
    }
    if (sp.includes('5c3bdcbe36f4') || (mapId === 'VOID-Kerghans Castle' && tx === 106 && ty === 553)) {
      return {
        objectName: 'Upper Sanctum Teleporter',
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 73,
        tileY: 439,
        label: "Kerghan's Castle — Upper Sanctum Halls",
      }
    }
    if (sp.includes('5b52365f7f09') || (mapId === 'VOID-Kerghans Castle' && tx === 71 && ty === 439)) {
      return {
        objectName: 'Stargate Chamber Teleporter',
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 104,
        tileY: 553,
        label: "Kerghan's Castle — Black Mountain Clan Stargate Chamber",
      }
    }
    if (
      sp.includes('6498c7045b44') ||
      sp.includes('0dc2c0e377af') ||
      sp.includes('9f2d7e537e06') ||
      (mapId === 'VOID-Kerghans Castle' && (tx === 112 || tx === 122) && ty === 428)
    ) {
      return {
        objectName: "Kerghan's Sanctum Teleporter",
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 667,
        tileY: 96,
        label: "Kerghan's Castle — Inner Throne Sanctum",
      }
    }
    if (sp.includes('32ca989c68b1') || (mapId === 'VOID-Kerghans Castle' && tx === 667 && ty === 105)) {
      return {
        objectName: 'Castle Halls Teleporter',
        targetMapId: 'VOID-Kerghans Castle',
        tileX: 109,
        tileY: 426,
        label: "Kerghan's Castle — Upper Sanctum Halls",
      }
    }
    // Void Floating Exile Islands (Gorgoth, Kraka-tur, Bane of Kree, and outer ring)
    if (sp.includes('fc50a52750aa') || (mapId === 'Void' && tx === 1039 && ty === 1039)) {
      return {
        objectName: "Void Teleporter (Gorgoth's Island)",
        targetMapId: 'Void',
        tileX: 843,
        tileY: 942,
        label: "The Void — Gorgoth's Island",
      }
    }
    if (
      sp.includes('4a5619a642de') ||
      sp.includes('7a55f814ab14') ||
      (mapId === 'Void' && ((tx === 843 && ty === 942) || (tx === 876 && ty === 940)))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('70569ebd203a') || (mapId === 'Void' && tx === 1056 && ty === 1060)) {
      return {
        objectName: "Void Teleporter (Kraka-tur's Island)",
        targetMapId: 'Void',
        tileX: 1060,
        tileY: 1173,
        label: "The Void — Kraka-tur's Island",
      }
    }
    if (
      sp.includes('4efb181dcd30') ||
      sp.includes('8ad5f3e0808e') ||
      (mapId === 'Void' && ((tx === 1060 && ty === 1173) || (tx === 1048 && ty === 1176)))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('79041b21ae1c') || (mapId === 'Void' && tx === 1047 && ty === 1061)) {
      return {
        objectName: 'Void Teleporter (Bane of Kree)',
        targetMapId: 'Void',
        tileX: 865,
        tileY: 1167,
        label: 'The Void — Island of the Bane of Kree',
      }
    }
    if (
      sp.includes('93add493689a') ||
      sp.includes('40303339c138') ||
      (mapId === 'Void' && ((tx === 865 && ty === 1167) || (tx === 853 && ty === 1167)))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('c9b3e995eb74') || (mapId === 'Void' && tx === 1055 && ty === 1038)) {
      return {
        objectName: 'Void Teleporter (North Ridge)',
        targetMapId: 'Void',
        tileX: 1100,
        tileY: 947,
        label: 'The Void — North Ridge Island',
      }
    }
    if (
      sp.includes('409ca0796e9e') ||
      sp.includes('2a39c19e4b84') ||
      (mapId === 'Void' && tx === 1100 && (ty === 947 || ty === 938))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('4e8210564e86') || (mapId === 'Void' && tx === 1062 && ty === 1046)) {
      return {
        objectName: 'Void Teleporter (Beast Hunting Grounds)',
        targetMapId: 'Void',
        tileX: 1166,
        tileY: 1068,
        label: 'The Void — Beast Hunting Grounds',
      }
    }
    if (sp.includes('83ddd1482778') || (mapId === 'Void' && tx === 1166 && ty === 1068)) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    if (sp.includes('6776aef253a6') || (mapId === 'Void' && tx === 1062 && ty === 1055)) {
      return {
        objectName: 'Void Teleporter (Eastern Ruins)',
        targetMapId: 'Void',
        tileX: 1178,
        tileY: 1159,
        label: 'The Void — Eastern Ruins Island',
      }
    }
    if (
      sp.includes('4f47fb707c8d') ||
      sp.includes('67e839997853') ||
      (mapId === 'Void' && ((tx === 1178 && ty === 1159) || (tx === 1165 && ty === 1181)))
    ) {
      return {
        objectName: 'Void Hub Return Teleporter',
        targetMapId: 'Void',
        tileX: 1049,
        tileY: 1049,
        label: 'The Void — Central Nexus Island',
      }
    }
    // Dernholm Castle (5070) & Dernholm Pits (5068)
    if (
      sp.includes('03fc5a269941') ||
      sp.includes('685c7d9d4980') ||
      sp.includes('6bb874b64d1d') ||
      sp.includes('abe4b5abef9c') ||
      (mapId === 'Arcanum1-024-fixed' && tx >= 105618 && tx <= 105621 && ty === 79071 && rec.base?.type === 'Scenery')
    ) {
      return {
        objectName: 'Dernholm Castle Entrance',
        targetMapId: 'Dernholm-Castle',
        tileX: 225,
        tileY: 246,
        label: 'Dernholm Castle — Royal Hall of King Praetor',
      }
    }
    if (sp.includes('cb579df3a120') || (mapId === 'Dernholm-Castle' && tx === 226 && ty === 250)) {
      return {
        objectName: 'Dernholm Castle Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 105620,
        tileY: 79072,
        label: 'Dernholm — Castle Courtyard',
      }
    }
    if (sp.includes('2361a2562721') || (mapId === 'Arcanum1-024-fixed' && tx === 105609 && ty === 79027)) {
      return {
        objectName: 'The Pits of Dernholm',
        targetMapId: 'Dernholm Pits',
        tileX: 360,
        tileY: 414,
        label: 'The Pits of Dernholm — Prison Cavern',
      }
    }
    if (
      sp.includes('672a8386d97d') ||
      sp.includes('ff9639ba1b66') ||
      (mapId === 'Arcanum1-024-fixed' && tx === 105433 && (ty === 79133 || ty === 79134))
    ) {
      return {
        objectName: 'Dernholm Cliff Tunnel',
        targetMapId: 'Dernholm Pits',
        tileX: 279,
        tileY: 435,
        label: 'The Pits of Dernholm — Escape Tunnel',
      }
    }
    if (
      sp.includes('435146b3e5a1') ||
      sp.includes('506f0d55a9fa') ||
      (mapId === 'Dernholm Pits' && tx === 358 && ty === 414)
    ) {
      return {
        objectName: 'Pit Rope Ladder',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 105611,
        tileY: 79029,
        label: 'Dernholm — Pit Rim',
      }
    }
    if (
      sp.includes('a0ecdd8819cb') ||
      sp.includes('c6450e03d0c3') ||
      (mapId === 'Dernholm Pits' && tx === 279 && ty === 433)
    ) {
      return {
        objectName: 'Pit Escape Passage',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 105437,
        tileY: 79134,
        label: 'Dernholm — Western Cliffs',
      }
    }
    // Castle Caladon (5024)
    if (
      sp.includes('3e9554c7-6bb1') ||
      sp.includes('6a9d8ef5-6899') ||
      sp.includes('e3d916f1-a8f4') ||
      sp.includes('f4b0454e-004a') ||
      (mapId === 'Arcanum1-024-fixed' && tx >= 116893 && tx <= 116896 && ty === 102612 && rec.base?.type === 'Scenery')
    ) {
      return {
        objectName: 'Castle Caladon Entrance',
        targetMapId: 'Caladon-Castle Main Floor',
        tileX: 93,
        tileY: 502,
        label: 'Castle Caladon — Royal Palace Hall',
      }
    }
    if (
      sp.includes('106d3628a197') ||
      sp.includes('36d7e1ea5e53') ||
      sp.includes('5992953ca46b') ||
      sp.includes('6cf92c522997') ||
      sp.includes('d64786eab8eb') ||
      (mapId === 'Caladon-Castle Main Floor' && tx >= 93 && tx <= 96 && (ty === 506 || ty === 507))
    ) {
      return {
        objectName: 'Castle Caladon Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 116894,
        tileY: 102613,
        label: 'Caladon — Royal Palace Steps',
      }
    }
    // Ashbury Haunted Castle (5039)
    if (
      sp.includes('04e7c7d35660') ||
      sp.includes('31b5b1ecd93a') ||
      sp.includes('88889bce3215') ||
      sp.includes('bb263ea84853') ||
      (mapId === 'Arcanum1-024-fixed' && tx >= 62366 && tx <= 62369 && ty === 32231 && rec.base?.type === 'Scenery')
    ) {
      return {
        objectName: 'Haunted Castle Entrance',
        targetMapId: 'Ashbury Haunted Castle',
        tileX: 92,
        tileY: 376,
        label: 'Ashbury Haunted Castle — Entrance Hall',
      }
    }
    if (
      sp.includes('3674793623d7') ||
      sp.includes('3846fb9be4a2') ||
      sp.includes('82276f1b1e28') ||
      sp.includes('dbfea28d932f') ||
      (mapId === 'Ashbury Haunted Castle' && tx >= 92 && tx <= 95 && ty === 382)
    ) {
      return {
        objectName: 'Haunted Castle Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 62368,
        tileY: 32233,
        label: 'Ashbury — Castle Courtyard',
      }
    }
    if (
      mapId === 'Ashbury Haunted Castle' &&
      tx >= 66 &&
      tx <= 70 &&
      ty >= 373 &&
      ty <= 378 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: 'Castle Stairs Up',
        targetMapId: 'Ashbury Haunted Castle',
        tileX: 68,
        tileY: 120,
        label: 'Ashbury Haunted Castle — Upper Gallery',
      }
    }
    if (
      mapId === 'Ashbury Haunted Castle' &&
      tx >= 66 &&
      tx <= 70 &&
      ty >= 118 &&
      ty <= 123 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: 'Castle Stairs Down',
        targetMapId: 'Ashbury Haunted Castle',
        tileX: 68,
        tileY: 376,
        label: 'Ashbury Haunted Castle — Entrance Hall',
      }
    }
    if (
      mapId === 'Ashbury Haunted Castle' &&
      tx >= 114 &&
      tx <= 118 &&
      ty >= 321 &&
      ty <= 327 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: 'Castle Crypt Stairs Down',
        targetMapId: 'Ashbury Haunted Castle',
        tileX: 121,
        tileY: 196,
        label: "Ashbury Haunted Castle — Lorderdam's Crypt",
      }
    }
    if (
      mapId === 'Ashbury Haunted Castle' &&
      tx >= 119 &&
      tx <= 124 &&
      ty >= 193 &&
      ty <= 199 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: 'Castle Crypt Stairs Up',
        targetMapId: 'Ashbury Haunted Castle',
        tileX: 116,
        tileY: 324,
        label: 'Ashbury Haunted Castle — East Wing',
      }
    }
    // Ancient Temple / Temple of the Derian Ka (5065) & Dungeon of the Dragon Pool (5066)
    if (
      sp.includes('62fa33662a94') ||
      (mapId === 'Arcanum1-024-fixed' &&
        Math.abs(tx - 58734) <= 3 &&
        Math.abs(ty - 49713) <= 3 &&
        rec.base?.type === 'Scenery')
    ) {
      return {
        objectName: 'Ancient Temple Entrance',
        targetMapId: 'Temple of the Derian Ka',
        tileX: 340,
        tileY: 323,
        label: 'Ancient Temple — Hall of the Derian-Ka',
      }
    }
    if (
      sp.includes('68982e5eda0a') ||
      sp.includes('d5c538efc82e') ||
      (mapId === 'Temple of the Derian Ka' && ((tx === 342 && ty === 322) || (tx === 338 && ty === 325)))
    ) {
      return {
        objectName: 'Ancient Temple Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 58716,
        tileY: 49689,
        label: 'Ancient Temple — Ruined Courtyard',
      }
    }
    if (
      sp.includes('546aa826126f') ||
      sp.includes('e20cba6ce581') ||
      (mapId === 'Arcanum1-024-fixed' && tx === 50449 && (ty === 63570 || ty === 63571))
    ) {
      return {
        objectName: 'Dragon Pool Cavern Entrance',
        targetMapId: 'Dungeon of the Dragon Pool',
        tileX: 327,
        tileY: 416,
        label: 'Dungeon of the Dragon Pool — Upper Cavern',
      }
    }
    if (sp.includes('2ac9e9afcd2e') || (mapId === 'Dungeon of the Dragon Pool' && tx === 326 && ty === 416)) {
      return {
        objectName: 'Cavern Surface Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 50452,
        tileY: 63571,
        label: 'Grey Mountains — Dragon Pool Cavern Mouth',
      }
    }
    if (sp.includes('91b4231f8160') || (mapId === 'Dungeon of the Dragon Pool' && tx === 347 && ty === 334)) {
      return {
        objectName: 'Dragon Pool Descent',
        targetMapId: 'Dungeon of the Dragon Pool',
        tileX: 331,
        tileY: 267,
        label: 'Dungeon of the Dragon Pool — Sanctum of the Pool',
      }
    }
    if (sp.includes('4cec1998412c') || (mapId === 'Dungeon of the Dragon Pool' && tx === 331 && ty === 266)) {
      return {
        objectName: 'Dragon Pool Ascent',
        targetMapId: 'Dungeon of the Dragon Pool',
        tileX: 347,
        tileY: 335,
        label: 'Dungeon of the Dragon Pool — Upper Cavern',
      }
    }
    // Vollinger's Basement (5073) & Bessie Toone's Mine (5001)
    if (sp.includes('89f7b20967b2') || (mapId === 'Arcanum1-024-fixed' && tx === 62743 && ty === 78741)) {
      return {
        objectName: "Vollinger's Trap Door",
        targetMapId: 'Vollingers Basement',
        tileX: 155,
        tileY: 163,
        label: "Vollinger's Basement",
      }
    }
    if (
      sp.includes('2c9a9500664f') ||
      sp.includes('eca96aec00ed') ||
      (mapId === 'Vollingers Basement' && tx >= 154 && tx <= 155 && ty >= 158 && ty <= 160)
    ) {
      return {
        objectName: 'Basement Ladder',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 62744,
        tileY: 78738,
        label: "Vollinger's Meeting Place",
      }
    }
    if (
      mapId === 'Arcanum1-024-fixed' &&
      Math.abs(tx - 84096) <= 3 &&
      Math.abs(ty - 90318) <= 3 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: "Bessie Toone's Mine Entrance",
        targetMapId: 'BessieToonesMine-fixed',
        tileX: 124,
        tileY: 95,
        label: "Bessie Toone's Mine",
      }
    }
    if (
      mapId === 'BessieToonesMine-fixed' &&
      Math.abs(tx - 124) <= 4 &&
      Math.abs(ty - 95) <= 4 &&
      rec.base?.type === 'Scenery'
    ) {
      return {
        objectName: 'Mine Exit',
        targetMapId: 'Arcanum1-024-fixed',
        tileX: 84096,
        tileY: 90318,
        label: 'Shrouded Hills — Mine Entrance',
      }
    }
    return null
  }

  private syncStoryDrivenWorldEntities(): void {
    const clientAny = this.client as unknown as {
      map?: { id?: string; objectGroup?: unknown }
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      scene?: { addEntity?: (ent: unknown, group: unknown) => Promise<unknown>; sortGroup?: (group: unknown) => void }
    }
    const entities = clientAny.world?.entityManager?.entities
    if (!entities || typeof entities.values !== 'function') return
    const mapId = clientAny.map?.id ?? ''
    const shouldUnhide = (sp: string): boolean => {
      if (mapId === 'BMC' && this.retailStoryState >= 4 && sp.includes('4187123A')) return true
      if (mapId === 'Arcanum1-024-fixed' && this.retailStoryState >= 8 && sp.includes('31F152A3')) return true
      if ((mapId === 'Qintarra' || this.recruitedNpcNames.has('Raven')) && sp.includes('EC9330E4')) return true
      if (mapId === "T'sen-Ang" && (sp.includes('8E633C20') || sp.includes('EA78902F') || sp.includes('ECB7776C')))
        return true
      if (
        mapId === 'Caladon-Panarrii Temple' &&
        (sp.includes('BC3A4281') ||
          sp.includes('9504A4F2') ||
          sp.includes('BC3A4285') ||
          ((this.retailStoryState >= 15 || (this.retailQuestStates.get(1026) ?? 0) >= 2) && sp.includes('12081D55')))
      ) {
        return true
      }
      if (
        mapId === 'Arcanum1-024-fixed' &&
        this.retailStoryState >= 17 &&
        (sp.includes('67F14C77') || sp.includes('52CB9E16') || sp.includes('97877195'))
      ) {
        return true
      }
      if (
        mapId === 'Arcanum1-024-fixed' &&
        (this.retailStoryState >= 19 || this.hasDialogueItem(5616) || (this.retailQuestStates.get(1028) ?? 0) >= 2) &&
        sp.includes('EECA6E6F')
      ) {
        return true
      }
      if (
        mapId === 'Arcanum1-024-fixed' &&
        (this.retailQuestStates.get(1027) ?? 0) >= 2 &&
        (this.dialogueGlobalFlags.get(2035) ?? 0) !== 1 &&
        sp.includes('BA544F06')
      ) {
        return true
      }
      if (
        mapId === 'Arcanum1-024-fixed' &&
        ((this.retailQuestStates.get(1139) ?? 0) >= 2 ||
          (this.dialogueGlobalFlags.get(2552) ?? 0) === 1 ||
          this.hasDialogueItem(2848)) &&
        (this.dialogueGlobalFlags.get(2553) ?? 0) !== 1 &&
        sp.includes('8630A5FE')
      ) {
        return true
      }
      if (
        (mapId === 'Temple of the Derian Ka' ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))) &&
        ((this.dialogueGlobalFlags.get(2680) ?? 0) === 1 ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))) &&
        sp.includes('6657C4AD')
      ) {
        return true
      }
      if (
        (mapId === 'Arcanum1-024-fixed' ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('sebastian'))) &&
        (this.knownRumorIds.has(2139) ||
          this.retailStoryState >= 5 ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('sebastian'))) &&
        sp.includes('32D4BD4E')
      ) {
        return true
      }
      if (
        (mapId === 'Arcanum1-024-fixed' ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('franklin'))) &&
        (this.retailStoryState >= 16 ||
          this.discoveredAreaIds.has(3) ||
          (this.retailQuestStates.get(1053) ?? 0) >= 1 ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('franklin'))) &&
        sp.includes('98F7DAE0')
      ) {
        return true
      }
      return false
    }
    const shouldHide = (sp: string): boolean => {
      const spLow = sp.toLowerCase()
      if (
        mapId === 'Temple of the Derian Ka' &&
        ((this.dialogueGlobalFlags.get(2680) ?? 0) === 1 ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))) &&
        spLow.includes('400eb7ca')
      ) {
        return true
      }
      if (
        mapId === 'Arcanum1-024-fixed' &&
        ((this.dialogueGlobalFlags.get(2368) ?? 0) === 1 ||
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('mutt') || n.toLowerCase().includes('dog'))) &&
        spLow.includes('3c502fbe')
      ) {
        return true
      }
      if (
        mapId === "VOID - Arronax's Interior" &&
        ((this.dialogueGlobalFlags.get(2091) ?? 0) === 1 ||
          (this.dialogueGlobalFlags.get(2068) ?? 0) === 1 ||
          this.recruitedNpcNames.has('Arronax')) &&
        spLow.includes('79cb6bb1')
      ) {
        return true
      }
      if (
        mapId === "Void - Cave Of Kriggyrd's Falchion" &&
        ((this.dialogueGlobalFlags.get(2675) ?? 0) === 1 || this.hasDialogueItem(2008)) &&
        spLow.includes('e86dd72a')
      ) {
        return true
      }
      return false
    }
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (rec.map && rec.map !== clientAny.map) continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      if (shouldHide(sp)) {
        const base = rec.base as { flags?: { add?: (f: string) => void } } | undefined
        rec.scriptOff = true
        base?.flags?.add?.('Off')
        const sprite = (
          rec.visual as
            | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
            | undefined
        )?.classes?.current?.sprite
        if (sprite?.iso) {
          sprite.iso.visible = false
          sprite.iso.renderable = false
        }
        continue
      }
      if (!shouldUnhide(sp)) continue
      const base = rec.base as
        | { flags?: { has?: (f: string) => boolean; remove?: (f: string) => void; delete?: (f: string) => void } }
        | undefined
      if (rec.scriptOff === true || base?.flags?.has?.('Off')) {
        rec.scriptOff = false
        base?.flags?.remove?.('Off')
        base?.flags?.delete?.('Off')
        const sprite = (
          rec.visual as
            | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
            | undefined
        )?.classes?.current?.sprite
        if (sprite?.iso) {
          sprite.iso.visible = true
          sprite.iso.renderable = true
        } else if (clientAny.scene?.addEntity && clientAny.map?.objectGroup) {
          void clientAny.scene
            .addEntity(rec, clientAny.map.objectGroup)
            .then(() => {
              const loaded = (
                rec.visual as
                  | { classes?: { current?: { sprite?: { iso?: { visible?: boolean; renderable?: boolean } } } } }
                  | undefined
              )?.classes?.current?.sprite
              if (loaded?.iso) {
                loaded.iso.visible = true
                loaded.iso.renderable = true
              }
              clientAny.scene?.sortGroup?.(clientAny.map?.objectGroup)
            })
            .catch(() => {})
        }
      }
    }
    if (
      (this.dialogueGlobalFlags.get(1036) === 1 || this.hasDialogueItem(4419)) &&
      clientAny.map?.id === 'Arcanum1-024-fixed'
    ) {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (rec.map && rec.map !== clientAny.map) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '').toLowerCase()
        if (
          (sp.includes('a86a1b45197a') ||
            sp.includes('e77b24f15e7e') ||
            sp.includes('6409b585d706') ||
            sp.includes('463a7426f2ff')) &&
          rec.portalOpen !== true
        ) {
          void this.toggleWorldPortal(
            sp.includes('6409') || sp.includes('463a') ? '6409b585d706' : 'a86a1b45197a',
            true,
          )
        }
      }
    }
  }

  async transitionToSubMap(
    targetMapId: string,
    tileX: number,
    tileY: number,
    label: string,
  ): Promise<{
    ok: boolean
    targetMapId: string
    destinationTile: readonly [number, number]
    label: string
    error?: string
  }> {
    const clientAny = this.client as unknown as {
      authorityLastPath?: unknown
      mapVisualReady?: Promise<void>
      player?: {
        base?: {
          location?: {
            x: number
            y: number
            set?: (xy: [number, number]) => void
            constructor?: new (xy: readonly [number, number]) => unknown
          }
        }
        visual?: { classes?: { current?: { sprite?: { setPosition?: (x: number, y: number) => void } } } }
      }
      map?: {
        id?: string
        objectGroup?: unknown
        moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
        relocateEntityToStreamedTile?: (ent: unknown, origin: unknown, target: unknown) => void
        isOverlandStreamed?: () => boolean
      }
      world?: {
        loadMap?: (
          id: string,
          landing?: unknown,
        ) => Promise<{
          id?: string
          width?: number
          height?: number
          getLoadableSectorCoordinates?: () => readonly (readonly [number, number])[]
          loadSector?: (sx: number, sy: number) => Promise<unknown>
          sectors?: { load?: (sx: number, sy: number) => Promise<unknown> }
          streamToLocation?: (loc: unknown) => Promise<void>
        }>
      }
      scene?: {
        addMap?: (map: unknown) => Promise<void>
        setCameraLocation?: (loc: unknown) => void
        sortGroup?: (group: unknown) => void
        renderer?: { clearViewportCulling?: () => void }
      }
    }
    const sameMapBefore = clientAny.map?.id === targetMapId
    this.activeRetailDialogue = null
    const LocCtor = clientAny.player?.base?.location?.constructor
    const landingLoc = LocCtor ? new LocCtor([tileX, tileY]) : undefined
    this.ensureMapDialogueBindings(targetMapId)
    for (let bWait = 0; bWait < 20 && this.mapDialogueBindingsLoading.has(targetMapId); bWait++) {
      await new Promise(resolve => setTimeout(resolve, 25))
    }

    if (clientAny.world?.loadMap) {
      const isStreamedTarget =
        targetMapId === 'Arcanum1-024-fixed' ||
        targetMapId === 'Wheel Clan' ||
        targetMapId === 'Qintarra' ||
        targetMapId === "T'sen-Ang" ||
        targetMapId === 'Caladon-Panarrii Temple' ||
        targetMapId === 'Caladon-Castle Main Floor' ||
        targetMapId === 'Dernholm-Castle' ||
        targetMapId === 'Dernholm Pits' ||
        targetMapId === 'Ashbury Haunted Castle' ||
        targetMapId === 'Temple of the Derian Ka' ||
        targetMapId === 'Dungeon of the Dragon Pool' ||
        targetMapId === 'Vollingers Basement' ||
        targetMapId === 'Tulla Interior' ||
        targetMapId === 'Vendigroth Underground' ||
        targetMapId === 'Void' ||
        targetMapId === "VOID - Arronax's Interior" ||
        targetMapId === "Void - Cave Of Kriggyrd's Falchion" ||
        targetMapId === 'VOID-Kerghans Castle'
      const preMap = await clientAny.world.loadMap(targetMapId, isStreamedTarget ? undefined : landingLoc)
      if (isStreamedTarget && landingLoc && typeof preMap.streamToLocation === 'function') {
        await preMap.streamToLocation(landingLoc)
        if (sameMapBefore && clientAny.scene?.addMap) {
          await clientAny.scene.addMap(preMap)
        }
      } else {
        const coords =
          typeof preMap.getLoadableSectorCoordinates === 'function' ? preMap.getLoadableSectorCoordinates() : []
        if (coords.length > 0 && coords.length <= 9 && typeof preMap.loadSector === 'function') {
          for (const [sx, sy] of coords) {
            await preMap.loadSector(sx, sy).catch(() => {})
          }
        }
        if (typeof preMap.sectors?.load === 'function') {
          await preMap.sectors.load(Math.floor(tileX / 64), Math.floor(tileY / 64)).catch(() => {})
        }
        if (sameMapBefore && clientAny.scene?.addMap) {
          await clientAny.scene.addMap(preMap)
        }
      }
    }

    const curBetaLoc = this.controller.viewModel.snapshot?.overland?.currentLocationId
    const subBetaDestId = curBetaLoc === 'loc:tarant' ? 'loc:shrouded-hills' : 'loc:tarant'
    const res = (await this.dispatchBeta('overland-travel', {
      destinationId: subBetaDestId,
      discoverFirst: true,
      targetMapId,
      tileX,
      tileY,
    })) as { mapTransition?: { destinationTile?: readonly [number, number] } } | null

    const destTile: readonly [number, number] = res?.mapTransition?.destinationTile ?? [tileX, tileY]
    for (let wait = 0; wait < 80; wait++) {
      if (clientAny.mapVisualReady) {
        await clientAny.mapVisualReady.catch(() => {})
      }
      const loading = Boolean(
        (clientAny as { mapLoading?: boolean; mapActivationPending?: boolean }).mapLoading ||
          (clientAny as { mapActivationPending?: boolean }).mapActivationPending,
      )
      if (clientAny.map?.id === targetMapId && !loading) break
      await new Promise(resolve => setTimeout(resolve, 60))
    }

    clientAny.authorityLastPath = null
    if (sameMapBefore && LocCtor && clientAny.player?.base?.location && clientAny.map) {
      const prevLoc = new LocCtor([clientAny.player.base.location.x, clientAny.player.base.location.y])
      const nextLoc = new LocCtor(destTile)
      if (clientAny.map.isOverlandStreamed?.() && typeof clientAny.map.relocateEntityToStreamedTile === 'function') {
        clientAny.map.relocateEntityToStreamedTile(clientAny.player, prevLoc, nextLoc)
      } else {
        clientAny.map.moveEntity?.(clientAny.player, prevLoc, nextLoc)
        clientAny.player.base.location.set?.([destTile[0], destTile[1]])
      }
      clientAny.player.visual?.classes?.current?.sprite?.setPosition?.(destTile[0] * 40, destTile[1] * 40)
    }
    if (LocCtor) {
      clientAny.scene?.setCameraLocation?.(new LocCtor(destTile))
    }
    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions(destTile)
    clientAny.scene?.renderer?.clearViewportCulling?.()
    if (clientAny.map?.objectGroup) {
      clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
    }
    this.pushLog(`Entered ${label}.`)
    this.scheduleSync(0)
    await new Promise(resolve => setTimeout(resolve, 250))
    return { ok: true, targetMapId, destinationTile: destTile, label }
  }

  async interactWithWorldEntity(query: string): Promise<{
    ok: boolean
    action?: string
    targetId?: string
    name?: string
    targetMapId?: string
    items?: string[]
    dialoguePath?: string
    error?: string
  }> {
    const q = query.trim()
    if (!q) return { ok: false, error: 'Expected target query or entity sourcePath' }
    const qLower = q.toLowerCase()
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: { id?: string; name?: string }
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
      getInteractionTarget?: (id: string) => { id: string; kind?: string; usable?: boolean } | undefined
    }
    const entities = clientAny.world?.entityManager?.entities
    this.syncStoryDrivenWorldEntities()
    let found: Record<string, unknown> | null = null
    let bestDist = Infinity
    const pSearch = clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : ([0, 0] as const)
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        if (!ent || ent === clientAny.player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        const subTrans = this.lookupSubMapTransition(rec)
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const spLow = sp.toLowerCase()
        const isPaganScenery = PAGAN_GOD_ALTARS.some(a => a.uuids.some(u => spLow.includes(u)))
        const isInteractiveScenery =
          spLow.includes('99e92c8cb0e9') || spLow.includes('fa006f32') || spLow.includes('b5b59aa0') || isPaganScenery
        if (
          !base ||
          (base.type === 'Scenery' && !subTrans && !isInteractiveScenery) ||
          base.type === 'Wall' ||
          base.type === 'Tile'
        )
          continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const disp = subTrans?.objectName ?? this.resolveEntityDisplayName(rec)
        if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
          const d = Math.hypot((base.location?.x ?? 0) - pSearch[0], (base.location?.y ?? 0) - pSearch[1])
          if (d < bestDist) {
            bestDist = d
            found = rec
          }
        }
      }
    }
    if (!found) {
      return { ok: false, error: `No nearby world entity matched "${q}"` }
    }
    const sourceId = String(found.sourcePath ?? found.id ?? q)
    const base = (found.base ?? {}) as {
      type?: string
      location?: { x?: number; y?: number }
      health?: { damage?: number }
      flags?: { has?: (f: string) => boolean }
    }
    const displayName = this.resolveEntityDisplayName(found)
    const tx = Math.round(base.location?.x ?? 0)
    const ty = Math.round(base.location?.y ?? 0)
    const snapLoc = (this.controller.viewModel.snapshot?.actor as { location?: readonly [number, number] } | undefined)
      ?.location
    const pLoc: readonly [number, number] = clientAny.player?.base?.location
      ? [Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)]
      : snapLoc
        ? [snapLoc[0], snapLoc[1]]
        : [0, 0]

    if (clientAny.movePlayerTo && Math.hypot(tx - pLoc[0], ty - pLoc[1]) > 2.2) {
      const offsets: readonly (readonly [number, number])[] = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]
      for (const [dx, dy] of offsets) {
        try {
          await Promise.race([
            clientAny.movePlayerTo([tx + dx, ty + dy]),
            new Promise(resolve => setTimeout(resolve, 6500)),
          ])
          break
        } catch {
          // Try next adjacent tile
        }
      }
      await new Promise(resolve => setTimeout(resolve, 180))
    }

    const subTransition = this.lookupSubMapTransition(found)
    if (subTransition) {
      const spCheck = sourceId.toLowerCase()
      if (spCheck.includes('10528b16e724')) {
        const wearingSpectacles =
          [...this.localEquippedSlots.values()].some(
            it =>
              it.prototypeId === 2806 ||
              it.prototypeId === 8227 ||
              it.prototypeId === 8203 ||
              it.prototypeId === 8204 ||
              /spectacle|glasses|eye gear|goggle/i.test(it.label),
          ) ||
          this.dialogueGlobalFlags.get(2095) === 1 ||
          this.hasDialogueItem(2806)
        if (!wearingSpectacles) {
          this.pushLog(
            'Solid mountain rock blocks the cliffside. Only Wheel Clan crystal lenses can pierce the illusion.',
          )
          this.scheduleSync(0)
          return { ok: false, error: 'Wheel Clan entrance illusion unrevealed — equip Wheel Clan Spectacles first' }
        }
        this.dialogueGlobalFlags.set(2095, 1)
        this.pushLog(
          'Through the crystal lenses of the Wheel Clan Spectacles, an ancient dwarven archway shimmers into view!',
        )
      }
      if (
        (spCheck.includes('995b2fd2caa6') || spCheck.includes('16a264986042')) &&
        (this.dialogueGlobalFlags.get(1056) ?? 0) !== 1
      ) {
        this.pushLog('The carved dwarven stone wall behind the throne shows no visible handle.')
        this.scheduleSync(0)
        return {
          ok: false,
          error: 'The carved dwarven stone wall is sealed shut — persuade Randver Thunder Stone first',
        }
      }
      if (spCheck.includes('4f4cbc942e7f')) {
        const gf1098 = this.dialogueGlobalFlags.get(1098) ?? 0
        const gf1088 = this.dialogueGlobalFlags.get(1088) ?? 0
        const gf1084 = this.dialogueGlobalFlags.get(1084) ?? 0
        const allowedFirstVisit = this.knownRumorIds.has(2053) && gf1084 !== 1
        const allowedReturnVisit = gf1098 === 1 && gf1088 !== 1
        if (!allowedFirstVisit && !allowedReturnVisit) {
          this.pushLog("Princess Raven guards the threshold to the Silver Lady's sanctuary.")
          this.scheduleSync(0)
          return { ok: false, error: 'Speak with Raven first to earn an audience with the Silver Lady' }
        }
      }
      if (spCheck.includes('ae43f9d2ed8a') && (this.dialogueGlobalFlags.get(2541) ?? 0) !== 1) {
        this.pushLog("Dark Elf sentries bar the rope lift into T'sen-Ang.")
        this.scheduleSync(0)
        return {
          ok: false,
          error: "Convince the Dark Elf Guard (present the Molochean Hand Amulet) before ascending into T'sen-Ang",
        }
      }
      if (spCheck.includes('c2f688ff825b')) {
        const knowsMannoxClue =
          this.knownRumorIds.has(2072) || (this.dialogueGlobalFlags.get(2016) ?? 0) === 1 || this.hasDialogueItem(5618)
        if (!knowsMannoxClue) {
          this.pushLog('The weathered stone vault near Roseborough reveals no seam or keyhole.')
          this.scheduleSync(0)
          return {
            ok: false,
            error: "Uncover the Panarii catacomb & Gunther Willhelm clue before opening Mannox's Stone Vault",
          }
        }
        this.dialogueGlobalFlags.set(2671, 1)
        this.pushLog("Using the Glass Key and the Panarii clue, Saint Mannox's hidden vault grinds open!")
      }
      if (spCheck.includes('13c1320e') && (this.dialogueGlobalFlags.get(2527) ?? 0) !== 1) {
        this.pushLog('The arcane wards of Tulla hum softly — speak with the Tulla Gate Guard first to gain admission.')
        this.scheduleSync(0)
        return { ok: false, error: 'Speak with the Tulla Gate Guard first to gain admission into Tulla' }
      }
      if ((spCheck.includes('707ba1a90444') || spCheck.includes('9c428924b8af')) && this.retailStoryState < 21) {
        this.retailStoryState = 21
      }
      const moved = await this.transitionToSubMap(
        subTransition.targetMapId,
        subTransition.tileX,
        subTransition.tileY,
        subTransition.label,
      )
      return {
        ok: moved.ok,
        action: 'transition-submap',
        targetId: sourceId,
        name: subTransition.objectName,
        targetMapId: subTransition.targetMapId,
        ...(moved.error ? { error: moved.error } : {}),
      }
    }

    const entType = base.type ?? 'Object'
    const critter = found.critter as { deathTime?: number } | undefined
    const anim =
      (found.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
    const dead = anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
    const itemTypes = new Set([
      'Weapon',
      'Ammo',
      'Armor',
      'Gold',
      'Food',
      'Scroll',
      'Key',
      'KeyRing',
      'Keyring',
      'Written',
      'Generic',
    ])
    const inInventoryFlag = Boolean(base.flags?.has?.('Inventory'))

    if (itemTypes.has(entType) && !inInventoryFlag) {
      const nativeGround = clientAny.getInteractionTarget?.(sourceId)
      if (nativeGround?.kind === 'ground') {
        await this.client.pickupGroundItem(sourceId)
      } else {
        found.scriptOff = true
        ;(base.flags as { add?: (f: string) => void } | undefined)?.add?.('Off')
        ;(base.flags as { add?: (f: string) => void } | undefined)?.add?.('Inventory')
        const iso = (
          found.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
        )?.classes?.current?.sprite?.iso
        if (iso) iso.visible = false
        const proto = (base as { prototype?: number }).prototype
        if (entType === 'Gold' || /^gold(\s+coins?)?$/i.test(displayName)) {
          const coins = Math.max(1, (found as { gold?: { quantity?: number } }).gold?.quantity ?? 1)
          await this.dispatchBeta('adjust-gold', { delta: coins })
          this.pushLog(`Picked up ${coins} gold coins.`)
          this.scheduleSync(0)
          return { ok: true, action: 'pickup-gold', targetId: sourceId, name: `${coins} Gold Coins` }
        }
        if (!this.lootedRetailItems.some(i => i.id === sourceId)) {
          this.lootedRetailItems.push({
            id: sourceId,
            label: displayName,
            quantity: 1,
            type: entType,
            ...(proto !== undefined ? { prototypeId: proto } : {}),
          })
        }
      }
      if (sourceId.includes('FECE330C') || displayName.toLowerCase().includes("gorad's note")) {
        this.dialogueGlobalFlags.set(2744, 1)
      }
      if (sourceId.includes('3DE88D4C') || displayName.toLowerCase().includes('pelojian')) {
        this.dialogueGlobalFlags.set(2552, 1)
        this.syncStoryDrivenWorldEntities()
      }
      if (sourceId.includes('CFD5ED68') || displayName.toLowerCase().includes('vendigroth device')) {
        if (this.retailStoryState < 19) this.retailStoryState = 19
        if ((this.retailQuestStates.get(1028) ?? 0) < 2) {
          this.retailQuestStates.set(1028, 2)
          void this.dispatchBeta('update-shared-quest', { questId: 'quest-1028', status: 'accepted' })
        }
        this.discoveredAreaIds.add(13)
        this.discoveredAreaIds.add(14)
        this.syncStoryDrivenWorldEntities()
      }
      if (sourceId.includes('6B6F22E4') || displayName.toLowerCase().includes('falchion')) {
        if (this.retailStoryState < 23) this.retailStoryState = 23
        this.dialogueGlobalFlags.set(2675, 1)
        this.syncStoryDrivenWorldEntities()
      }
      if (sourceId.includes('A7A20E8D') || displayName.toLowerCase().includes('horror among')) {
        if (this.retailStoryState < 14) this.retailStoryState = 14
        this.knownRumorIds.add(2005)
        this.knownRumorIds.add(2001)
        for (const qDone of [1020, 1022]) {
          this.retailQuestStates.set(qDone, 4)
          void this.dispatchBeta('update-shared-quest', { questId: `quest-${qDone}`, status: 'completed' })
        }
        this.discoveredAreaIds.add(16)
      }
      this.pushLog(`Picked up ${displayName}.`)
      this.scheduleSync(0)
      return { ok: true, action: 'pickup-ground-item', targetId: sourceId, name: displayName }
    }

    if (entType === 'Portal') {
      const toggled = await this.toggleWorldPortal(sourceId)
      return {
        ok: toggled.ok,
        action: toggled.open ? 'open-door' : 'close-door',
        targetId: sourceId,
        name: displayName,
        ...(toggled.error ? { error: toggled.error } : {}),
      }
    }

    if (sourceId.toLowerCase().includes('99e92c8cb0e9') && this.retailStoryState >= 4) {
      await this.openRetailDialogue('dialogue/01168pillaroftruthstory.json', 'Pillar of Truth', 63, 1, sourceId, null)
      return {
        ok: true,
        action: 'talk-retail-dlg',
        targetId: sourceId,
        name: 'Pillar of Truth',
        dialoguePath: 'dialogue/01168pillaroftruthstory.json',
      }
    }

    if (sourceId.toLowerCase().includes('fa006f32')) {
      this.dialogueGlobalFlags.set(2528, 1)
      this.knownRumorIds.add(2200)
      this.pushLog(
        "Studied Pelojian's Mural of Enlightenment — the four outer arcane sigils converge upon the Wanderer!",
      )
      this.openWrittenDocument({
        title: 'The Mural of Enlightenment — Tulla',
        kind: 'book',
        pages: [
          "THE MURAL OF ENLIGHTENMENT\n\nPainted by Pelojian, founder of Tulla, across the marble wall of the Great Hall. Four luminous arcane seals — Phantasm, Divination, Nature, and Temporal — spiral inward toward a solitary silver chalice above Pelojian's Pool.\n\nThose who wear Pelojian's Amulet and trace his four canti in the courtyard may commune with his waiting spirit.",
        ],
      })
      return { ok: true, action: 'inspect-mural', targetId: sourceId, name: 'Mural of Enlightenment' }
    }

    if (sourceId.toLowerCase().includes('b5b59aa0')) {
      if (!this.hasDialogueItem(3619)) {
        this.lootedRetailItems.push({
          id: 'dlg-item-3619',
          label: "Dragon's Blood",
          quantity: 1,
          type: 'Food',
          prototypeId: 3619,
        })
        this.pushLog("Filled a crystal flask from the simmering Dragon Pool — acquired Dragon's Blood!")
      } else {
        this.pushLog("You already carry a flask of Dragon's Blood from the pool.")
      }
      this.scheduleSync(0)
      return {
        ok: true,
        action: 'collect-dragons-blood',
        targetId: sourceId,
        name: 'The Dragon Pool',
        items: ["Dragon's Blood"],
      }
    }

    const matchedAltar = PAGAN_GOD_ALTARS.find(a => a.uuids.some(u => sourceId.toLowerCase().includes(u)))
    if (matchedAltar) {
      return await this.offerAtPaganAltar(matchedAltar, sourceId)
    }

    const isPelojianSpirit = sourceId.includes('F5B47B99') || sourceId.includes('8630A5FE')
    if (
      entType === 'Npc' &&
      (!dead || isPelojianSpirit || (sourceId.includes('EA78AF98') && this.dialogueGlobalFlags.get(2345) === 1))
    ) {
      this.controller.setSelectedTarget({
        id: sourceId,
        name: displayName,
        kind: 'npc',
        hp: 24,
        maxHp: 24,
        hostile: false,
        corpseId: null,
      })
      const snap = this.controller.viewModel.snapshot as { mapId?: string } | null | undefined
      const mapName = snap?.mapId || clientAny.map?.id || clientAny.map?.name || ''
      const binding = this.lookupEntityDialogueBinding(sourceId)
      let dlgPath = binding?.dialoguePath ?? this.resolveNpcDialoguePath(mapName, sourceId, displayName)
      if (isPelojianSpirit && !dlgPath) {
        dlgPath = 'dialogue/01921pelojian.json'
      }
      if (
        (sourceId.includes('E505FDAE') || dlgPath === 'dialogue/01937batesbeforess2.json') &&
        (this.retailStoryState >= 2 ||
          this.dialogueGlobalFlags.get(1022) === 1 ||
          this.dialogueGlobalFlags.get(1024) === 1)
      ) {
        dlgPath = 'dialogue/01047gilbertbatesdialogue.json'
      }
      if (dlgPath) {
        await this.openRetailDialogue(dlgPath, displayName, 63, 1, sourceId, binding?.nameIndex ?? null)
        return { ok: true, action: 'talk-retail-dlg', targetId: sourceId, name: displayName, dialoguePath: dlgPath }
      }
      const nativeTarget = clientAny.getInteractionTarget?.(sourceId)
      if (nativeTarget?.kind === 'conversation') {
        await this.client.beginConversation(sourceId)
        return { ok: true, action: 'talk-authority', targetId: sourceId, name: displayName }
      }
      this.scheduleSync(0)
      return { ok: true, action: 'inspect-npc', targetId: sourceId, name: displayName }
    }

    if ((entType === 'Npc' && dead) || entType === 'Container') {
      if (sourceId.includes('A5D6A2F7')) {
        this.dialogueGlobalFlags.set(2016, 1)
        this.dialogueGlobalFlags.set(2096, 1)
        this.knownRumorIds.add(2003)
        this.pushLog(
          'Inside the lid of the sarcophagus, a broken ring and the word "Roseborough" are scrawled in dried blood — and the skeleton is missing a finger!',
        )
      } else if (sourceId.includes('BC3A4280')) {
        this.dialogueGlobalFlags.set(2017, 1)
      } else if (sourceId.includes('BC3A427E')) {
        this.dialogueGlobalFlags.set(2018, 1)
      } else if (sourceId.includes('BC3A427F')) {
        this.dialogueGlobalFlags.set(2019, 1)
      }
      const lootItems = this.buildRetailEntityLoot(found, sourceId)
      this.activeRetailLootSourceId = sourceId
      this.controller.setSelectedTarget({
        id: sourceId,
        name: displayName,
        kind: dead ? 'corpse' : 'container',
        hp: 0,
        maxHp: 0,
        hostile: false,
        corpseId: dead ? sourceId : null,
      })
      this.applyContainerInteraction({
        targetId: sourceId,
        kind: dead ? 'corpse' : 'container',
        status: 'completed',
        message: displayName,
        inspected: true,
        canTake: true,
        canPut: !dead,
        items: lootItems,
      })
      return {
        ok: true,
        action: dead ? 'loot-corpse' : 'loot-container',
        targetId: sourceId,
        name: displayName,
        items: lootItems.map(i => i.label),
      }
    }

    const nativeTarget = clientAny.getInteractionTarget?.(sourceId)
    if (nativeTarget && nativeTarget.usable !== false) {
      this.activeRetailLootSourceId = null
      await this.client.useTarget(sourceId)
      return { ok: true, action: 'use-authority-target', targetId: sourceId, name: displayName }
    }

    if (['Generic', 'Weapon', 'Armor', 'Key', 'Food', 'Scroll', 'Gold', 'Ammo'].includes(entType)) {
      const clientGround = (this.client as unknown as { groundTargets?: readonly { id: string }[] }).groundTargets ?? []
      const groundMatch = clientGround.find(g => g.id === sourceId)
      if (groundMatch && typeof this.client.pickupGroundItem === 'function') {
        await this.client.pickupGroundItem(sourceId)
        return { ok: true, action: 'pickup-ground-item', targetId: sourceId, name: displayName }
      }
      const fBase = found.base as
        | { flags?: { add?: (f: string) => void }; prototype?: number; location?: unknown }
        | undefined
      fBase?.flags?.add?.('Inventory')
      fBase?.flags?.add?.('Off')
      const fSprite = (
        found.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
      )?.classes?.current?.sprite
      if (fSprite?.iso) fSprite.iso.visible = false
      const cMap = (
        this.client as unknown as {
          map?: {
            getSectorFromLocation?: (loc: unknown) => {
              getTileFromLocation?: (loc: unknown) => unknown
              removeEntityFromTile?: (tile: unknown, ent: unknown) => void
            } | null
          }
        }
      ).map
      if (fBase?.location && cMap?.getSectorFromLocation) {
        const sec = cMap.getSectorFromLocation(fBase.location)
        const tile = sec?.getTileFromLocation?.(fBase.location)
        if (tile) sec?.removeEntityFromTile?.(tile, found)
      }
      if (!this.lootedRetailItems.some(i => i.id === sourceId)) {
        this.lootedRetailItems.push({
          id: sourceId,
          label: displayName,
          quantity: 1,
          type: entType,
          ...(typeof fBase?.prototype === 'number' ? { prototypeId: fBase.prototype } : {}),
        })
      }
      this.pushLog(`Picked up ${displayName}.`)
      this.scheduleSync(0)
      return { ok: true, action: 'pickup-retail-item', targetId: sourceId, name: displayName }
    }

    await this.client.useTarget(sourceId)
    return { ok: true, action: 'use-target', targetId: sourceId, name: displayName }
  }

  private readonly onWorldObjectClick = (gameObject: unknown) => {
    if (this.disposed || !gameObject || typeof gameObject !== 'object') return
    const data = (gameObject as { data?: Record<string, unknown> }).data
    if (!data || data.scriptOff === true) return
    const t = typeof data.type === 'string' ? data.type : ''
    const subTrans = this.lookupSubMapTransition(data)
    const spClick = typeof data.sourcePath === 'string' ? data.sourcePath.toLowerCase() : ''
    const isAltarScenery = PAGAN_GOD_ALTARS.some(a => a.uuids.some(u => spClick.includes(u)))
    if (!t || t === 'Tile' || t === 'Facade' || (t === 'Scenery' && !subTrans && !isAltarScenery) || t === 'Wall')
      return
    const sourcePath = typeof data.sourcePath === 'string' ? data.sourcePath : ''
    if (!sourcePath) return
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

  private ensureMapDialogueBindings(mapName: string): void {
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
          this.scheduleSync(0)
        }
      })
      .catch(() => {})
      .finally(() => {
        this.mapDialogueBindingsLoading.delete(mapName)
      })
  }

  private resolveNpcDialoguePath(mapName: string, targetId: string, targetName: string): string | null {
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
      lastOutcome = await this.dispatchBeta('allocate-skill', { skillId: state.skillId, delta: dir })
      if (!lastOutcome) break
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
      ok: Boolean(lastOutcome),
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
      return { ok: sk.ok, statId: maybeSkill.id, delta }
    }
    await this.dispatchBeta('allocate-attribute', { statId: norm, delta })
    this.allocatedAttributeBonuses.set(norm, (this.allocatedAttributeBonuses.get(norm) ?? 0) + delta)
    this.scheduleSync(0)
    return { ok: true, statId: norm, delta }
  }

  private resolveSpellCatalogEntry(spellIdOrQuery: number | string) {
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
  ): Promise<{ ok: boolean; spellId?: number; spellName?: string; college?: string; tier?: number; error?: string }> {
    const def = this.resolveSpellCatalogEntry(spellIdOrQuery)
    if (!def) return { ok: false, error: `Unknown spell "${String(spellIdOrQuery)}"` }
    const known = new Set(this.controller.viewModel.snapshot?.actor.knownSpells ?? [])
    if (isSpellKnownInSet(known, def) || this.learnedSpellIds.has(def.spellId)) {
      return { ok: true, spellId: def.spellId, spellName: def.name, college: def.college, tier: def.tier }
    }
    const res = await this.dispatchBeta('learn-spell', { spellId: def.spellId })
    if (!res) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: this.actionLog[this.actionLog.length - 1] ?? `Could not learn ${def.name}`,
      }
    }
    this.learnedSpellIds.add(def.spellId)
    this.selectedCollege = def.college
    this.pushLog(`Learned ${def.name} (${def.college.replace('-', ' ')} Tier ${def.tier})!`)
    this.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, college: def.college, tier: def.tier }
  }

  async castSpellOnWorldTarget(
    spellIdOrQuery: number | string,
    targetQuery?: string,
    destinationQuery?: string,
  ): Promise<{
    ok: boolean
    spellId?: number
    spellName?: string
    effectCategory?: string
    targetId?: string
    targetName?: string
    damage?: number
    healedHp?: number
    killed?: boolean
    xpAwarded?: number
    destination?: string
    error?: string
  }> {
    const def = this.resolveSpellCatalogEntry(spellIdOrQuery)
    if (!def) return { ok: false, error: `Unknown spell "${String(spellIdOrQuery)}"` }

    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: { id?: string }
      world?: { entityManager?: { entities?: Map<string, unknown> } }
    }
    const entities = clientAny.world?.entityManager?.entities
    const pLoc: readonly [number, number] = clientAny.player?.base?.location
      ? [Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)]
      : [0, 0]

    if (def.name === 'Teleport' || def.effectCategory === 'teleport') {
      const betaRes = await this.dispatchBeta('cast-spell', { spellId: def.spellId })
      if (!betaRes) {
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: this.actionLog[this.actionLog.length - 1] ?? 'Spell cast failed',
        }
      }
      if (destinationQuery && destinationQuery.trim()) {
        const traveled = await this.travelToOverlandArea(destinationQuery.trim())
        if (traveled.ok) {
          this.pushLog(`Cast ${def.name} — materialized instantaneously at ${traveled.name}!`)
          this.scheduleSync(0)
          return {
            ok: true,
            spellId: def.spellId,
            spellName: def.name,
            effectCategory: def.effectCategory,
            destination: traveled.name,
          }
        }
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: traveled.error ?? 'Teleport destination failed',
        }
      }
      this.openWindow('overland')
      this.pushLog(`Cast ${def.name} — choose a destination on the World Map to materialize there!`)
      this.scheduleSync(0)
      return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
    }

    if (def.name === 'Unlocking Cantrip') {
      let lockEnt: Record<string, unknown> | null = null
      let bestDist = Infinity
      const q = (targetQuery ?? this.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
      if (entities && typeof entities.values === 'function') {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
          const base = rec.base as
            | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
            | undefined
          if (!base || (base.type !== 'Portal' && base.type !== 'Container')) continue
          if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          const disp = this.resolveEntityDisplayName(rec)
          const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
          const matchesQuery = q
            ? sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)
            : d <= 14 && rec.portalOpen !== true
          if (matchesQuery && d < bestDist) {
            bestDist = d
            lockEnt = rec
          }
        }
      }
      const lockTargetId = lockEnt ? String(lockEnt.sourcePath ?? lockEnt.id ?? '') : targetQuery || 'nearest-lock'
      const betaRes = await this.dispatchBeta('cast-spell', { spellId: def.spellId, targetId: lockTargetId })
      if (!betaRes) {
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: this.actionLog[this.actionLog.length - 1] ?? 'Spell cast failed',
        }
      }
      let targetName = 'Lock'
      if (lockEnt) {
        targetName = this.resolveEntityDisplayName(lockEnt)
        const entType = (lockEnt.base as { type?: string } | undefined)?.type
        if (entType === 'Portal') {
          await this.toggleWorldPortal(lockTargetId, true)
        } else {
          await this.interactWithWorldEntity(lockTargetId)
        }
      }
      this.pushLog(`Cast Unlocking Cantrip — arcane tumblers snap open on ${targetName}!`)
      this.scheduleSync(0)
      return {
        ok: true,
        spellId: def.spellId,
        spellName: def.name,
        effectCategory: def.effectCategory,
        targetId: lockTargetId,
        targetName,
      }
    }

    if (def.name === 'Divine Magic') {
      const betaRes = await this.dispatchBeta('cast-spell', { spellId: def.spellId })
      if (!betaRes) {
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: this.actionLog[this.actionLog.length - 1] ?? 'Spell cast failed',
        }
      }
      const snapItems = this.controller.viewModel.snapshot?.actor.inventory ?? []
      for (const it of snapItems) {
        if (!it.identified) await this.dispatchBeta('identify-item', { itemId: it.id })
      }
      this.pushLog('Cast Divine Magic — revealed the true nature of all carried artifacts!')
      this.scheduleSync(0)
      return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
    }

    if (def.effectCategory === 'damage') {
      this.syncStoryDrivenWorldEntities()
      let found: Record<string, unknown> | null = null
      let bestDist = Infinity
      const q = (targetQuery ?? this.controller.viewModel.selectedTarget?.id ?? '').trim()
      const qLower = q.toLowerCase()
      if (entities && typeof entities.values === 'function') {
        for (const ent of entities.values()) {
          if (!ent || ent === (this.client as unknown as { player?: unknown }).player) continue
          const rec = ent as Record<string, unknown>
          if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
          const base = rec.base as
            | {
                type?: string
                location?: { x?: number; y?: number }
                health?: { damage?: number }
                flags?: { has?: (f: string) => boolean }
              }
            | undefined
          if (!base || base.type !== 'Npc') continue
          if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
          const critter = rec.critter as
            | { deathTime?: number; flags?: { has?: (f: string) => boolean } | string[] }
            | undefined
          const anim =
            (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
          const dead = anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
          if (dead) continue
          if ([...this.recruitedFollowerEntities.values()].includes(rec)) continue
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          const disp = this.resolveEntityDisplayName(rec)
          const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
          if (q) {
            if (
              (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) &&
              d < bestDist
            ) {
              bestDist = d
              found = rec
            }
          } else {
            const isAnimal = Array.isArray(critter?.flags)
              ? critter.flags.includes('Animal')
              : Boolean(critter?.flags?.has?.('Animal'))
            const looksHostile =
              isAnimal ||
              /wolf|kite|rat|bear|spider|zombie|skeleton|ghoul|bandit|thief|rogue|guard|beast|stalker|demon|kerghan|warven/i.test(
                disp,
              )
            if (looksHostile && d <= 22 && d < bestDist) {
              bestDist = d
              found = rec
            }
          }
        }
      }
      if (!found) {
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: q ? `No living target matched "${q}"` : 'No hostile target within spell range',
        }
      }
      const sourceId = String(found.sourcePath ?? found.id ?? '')
      const displayName = this.resolveEntityDisplayName(found)
      const betaRes = await this.dispatchBeta('cast-spell', { spellId: def.spellId, targetId: sourceId })
      if (!betaRes) {
        return {
          ok: false,
          spellId: def.spellId,
          spellName: def.name,
          error: this.actionLog[this.actionLog.length - 1] ?? 'Spell cast failed',
        }
      }
      const spellDamage =
        typeof betaRes.spellDamage === 'number' && betaRes.spellDamage > 0
          ? betaRes.spellDamage
          : Math.max(12, def.tier * 16)
      const base = found.base as {
        prototype?: number
        health?: { damage?: number }
        flags?: { add?: (f: string) => void }
      }
      const critter = (found.critter ?? {}) as {
        flags?: { has?: (f: string) => boolean } | string[]
        deathTime?: number
      }
      const isAnimal = Array.isArray(critter.flags)
        ? critter.flags.includes('Animal')
        : Boolean(critter.flags?.has?.('Animal'))
      let stats = this.retailCombatStats.get(sourceId)
      if (!stats) {
        const isKerghan = sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)
        const isWarven = sourceId.includes('9B69841C') || /warven/i.test(displayName)
        const defaultMax = isKerghan
          ? 120
          : isWarven
            ? 36
            : isAnimal
              ? 14
              : /kite|wolf|bear|rat|zombie|bandit/i.test(displayName)
                ? 18
                : 24
        stats = { hp: defaultMax, maxHp: defaultMax }
        this.retailCombatStats.set(sourceId, stats)
      }
      stats.hp = Math.max(0, stats.hp - spellDamage)
      this.pushLog(`Cast ${def.name} on ${displayName} for ${spellDamage} arcane dmg!`)

      let killed = false
      let xpAwarded = 0
      if (stats.hp <= 0) {
        killed = true
        xpAwarded = isAnimal ? 65 : 110
        this.retailKills++
        this.retailXpEarned += xpAwarded
        critter.deathTime = 1
        if (base.health) base.health.damage = 32000
        base.flags?.add?.('Flat')
        base.flags?.add?.('NoBlock')
        const iso = (
          found.visual as
            | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
            | undefined
        )?.classes?.current?.sprite?.iso
        if (iso) {
          iso.alpha = 0.72
          iso.angle = -78
        }
        const curMapId = clientAny.map?.id ?? ''
        const entProto = base.prototype ?? 0
        const isVoidBeast =
          curMapId === 'Void' && ((entProto >= 28456 && entProto <= 28459) || /lizard|beast|stalker/i.test(displayName))
        if (!this.retailLootInventories.has(sourceId)) {
          const builtLoot = this.buildRetailEntityLoot(found, sourceId)
          if (isVoidBeast && !builtLoot.some(i => i.prototypeId === 5620 || i.prototypeId === 15198)) {
            this.retailLootInventories.set(sourceId, [
              ...builtLoot,
              {
                id: `${sourceId}#carcass-5620`,
                label: 'Animal Carcass',
                quantity: 1,
                type: 'Generic',
                prototypeId: 5620,
              },
            ])
          } else if (builtLoot.length === 0) {
            this.retailLootInventories.set(
              sourceId,
              isAnimal
                ? [
                    {
                      id: `${sourceId}#pelt`,
                      label: `${displayName} Pelt`,
                      quantity: 1,
                      type: 'Generic',
                      prototypeId: 15100,
                    },
                  ]
                : [{ id: `${sourceId}#coins`, label: 'Gold Coins', quantity: 12, type: 'Gold', prototypeId: 9076 }],
            )
          }
        }
        this.pushLog(`Defeated ${displayName} with ${def.name}! (+${xpAwarded} XP)`)
        if (sourceId.includes('9B69841C') || /warven/i.test(displayName)) {
          this.dialogueGlobalFlags.set(2091, 1)
          this.dialogueGlobalFlags.set(2068, 1)
          this.dialogueGlobalFlags.set(2060, 1)
          this.retailQuestStates.set(1057, 4)
          this.syncStoryDrivenWorldEntities()
          this.pushLog("With the Warven slain, Arronax's magickal prison shell shatters!")
        }
        if (sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)) {
          this.retailQuestStates.set(1030, 4)
          void this.dispatchBeta('update-shared-quest', { questId: 'quest-1030', status: 'completed' })
          this.retailStoryState = 24
          this.dialogueGlobalFlags.set(2676, 1)
          this.triggerRetailEndgameEpilogue('combat')
        }
        void this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: xpAwarded })
        void this.dispatchBeta('npc-attack', {
          targetNpcId: sourceId,
          damage: spellDamage,
          killed: true,
        })
      }
      this.controller.setSelectedTarget({
        id: sourceId,
        name: displayName,
        kind: killed ? 'corpse' : 'npc',
        hp: stats.hp,
        maxHp: stats.maxHp,
        hostile: !killed,
        corpseId: killed ? sourceId : null,
      })
      this.scheduleSync(0)
      return {
        ok: true,
        spellId: def.spellId,
        spellName: def.name,
        effectCategory: def.effectCategory,
        targetId: sourceId,
        targetName: displayName,
        damage: spellDamage,
        killed,
        xpAwarded,
      }
    }

    const betaRes = await this.dispatchBeta('cast-spell', {
      spellId: def.spellId,
      ...(targetQuery ? { targetId: targetQuery } : {}),
    })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: this.actionLog[this.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const healedHp = typeof betaRes.healedHp === 'number' ? betaRes.healedHp : 0
    if (def.effectCategory === 'summon') {
      const maintainedList = this.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
      const matchedMaint = [...maintainedList].reverse().find(m => Number(m.spellId) === def.spellId)
      const summonSpec: {
        readonly name: string
        readonly kind: SummonedConstructAlly['kind']
        readonly maxHp: number
        readonly dmg: number
        readonly port: string
      } =
        def.name === 'Orcish Champion'
          ? { name: 'Orcish Champion', kind: 'nature', maxHp: 68, dmg: 16, port: 'npcchukk' }
          : def.name === 'Guardian Ogre'
            ? { name: 'Guardian Ogre', kind: 'nature', maxHp: 90, dmg: 20, port: 'npcsogg' }
            : def.name === 'Hellgate'
              ? { name: 'Hellgate Demon', kind: 'demon', maxHp: 115, dmg: 26, port: 'npcgorg' }
              : def.name === 'Familiar'
                ? { name: 'Arcane Familiar', kind: 'nature', maxHp: 38, dmg: 9, port: 'npcdog' }
                : def.name === 'Create Undead' || def.name === 'Summon Undead'
                  ? {
                      name: def.name === 'Create Undead' ? 'Reanimated Zombie' : 'Undead Guardian',
                      kind: 'undead',
                      maxHp: 52,
                      dmg: 13,
                      port: 'npctor',
                    }
                  : def.name === 'Phantasmal Fiend'
                    ? { name: 'Phantasmal Fiend', kind: 'demon', maxHp: 60, dmg: 15, port: 'npcbane' }
                    : def.name === 'Succour Beast'
                      ? { name: 'Vorpal Forest Beast', kind: 'nature', maxHp: 58, dmg: 14, port: 'npcdog' }
                      : {
                          name: def.name.replace(/^Call\s+/i, ''),
                          kind: 'elemental',
                          maxHp: 82,
                          dmg: 19,
                          port: 'npcarr',
                        }
      const allyId = `summon:${def.spellId}:${matchedMaint?.instanceId ?? Date.now()}`
      this.summonedAllies.push({
        id: allyId,
        name: summonSpec.name,
        kind: summonSpec.kind,
        attackDamage: summonSpec.dmg,
        portraitSprite: summonSpec.port,
        ...(matchedMaint?.instanceId ? { spellInstanceId: matchedMaint.instanceId } : {}),
        spellId: def.spellId,
        hp: summonSpec.maxHp,
        maxHp: summonSpec.maxHp,
        order: 'follow',
      })
      this.pushLog(
        `Summoned ${summonSpec.name} (${summonSpec.maxHp} HP, +${summonSpec.dmg} dmg) — maintained in top bar!`,
      )
    } else if (def.effectCategory === 'heal' || def.effectCategory === 'resurrect') {
      if (def.name === 'Halt Poison' || def.name === 'Major Healing') {
        this.poisonLevel = 0
      }
      if (def.name === 'Major Healing' && this.activeInjuries.length > 0) {
        this.activeInjuries.splice(0, this.activeInjuries.length)
      }
      this.pushLog(`Cast ${def.name} (+${healedHp} HP restored).`)
    } else {
      this.pushLog(`Cast ${def.name}${def.maintained ? ' (maintained)' : ''}!`)
    }
    this.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      ...(healedHp > 0 ? { healedHp } : {}),
    }
  }

  async cancelMaintainedSpell(instanceIdOrQuery?: string): Promise<{
    ok: boolean
    cancelledInstanceId?: string
    spellName?: string
    dismissedAllies?: readonly string[]
    remainingMaintained?: number
    error?: string
  }> {
    const maintained = this.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
    if (maintained.length === 0) {
      return { ok: false, error: 'No maintained spells are currently active' }
    }
    const q = (instanceIdOrQuery ?? '').trim().toLowerCase()
    const target = !q
      ? maintained[maintained.length - 1]
      : maintained.find(m => {
          if ((m.instanceId ?? '').toLowerCase() === q || String(m.spellId) === q) return true
          const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(m.spellId))
          return Boolean(sp && sp.name.toLowerCase().includes(q))
        })
    if (!target) {
      return { ok: false, error: `No active maintained spell matched "${instanceIdOrQuery}"` }
    }
    const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(target.spellId))
    const spellName = sp?.name ?? `Spell #${target.spellId}`
    const cancelKey = target.instanceId ?? String(target.spellId)
    const res = await this.dispatchBeta('cancel-maintained-spell', { instanceId: cancelKey })
    if (!res) {
      return { ok: false, error: `Failed to cancel maintained spell ${spellName}` }
    }
    const dismissedAllies: string[] = []
    for (let i = this.summonedAllies.length - 1; i >= 0; i--) {
      const ally = this.summonedAllies[i]!
      if (
        (target.instanceId && ally.spellInstanceId === target.instanceId) ||
        (ally.spellId !== undefined && String(ally.spellId) === String(target.spellId))
      ) {
        dismissedAllies.push(ally.name)
        this.summonedAllies.splice(i, 1)
      }
    }
    this.pushLog(
      `Cancelled maintained spell: ${spellName}${dismissedAllies.length > 0 ? ` — banished ${dismissedAllies.join(', ')}` : ''}.`,
    )
    this.scheduleSync(0)
    return {
      ok: true,
      cancelledInstanceId: cancelKey,
      spellName,
      dismissedAllies,
      remainingMaintained: this.controller.viewModel.snapshot?.actor.maintainedSpells.length ?? 0,
    }
  }

  deployMechanicalConstruct(
    queryOrKind = 'Automaton',
    sourceItem?: ItemRow,
  ): {
    ok: boolean
    allyId?: string
    name?: string
    kind?: SummonedConstructAlly['kind']
    hp?: number
    attackDamage?: number
    fromInventory?: boolean
    error?: string
  } {
    const q = queryOrKind.trim().toLowerCase()
    const inv = this.getUnifiedInventoryItems()
    const foundItem =
      sourceItem ??
      inv.find(i => (q ? i.label.toLowerCase().includes(q) : /\bautomaton\b|arachnid|clockwork/i.test(i.label)))
    let returnItem: ItemRow | undefined
    if (foundItem) {
      const lIdx = this.lootedRetailItems.findIndex(r => r.id === foundItem.id)
      if (lIdx >= 0) {
        const row = this.lootedRetailItems[lIdx]!
        if ((row.quantity ?? 1) > 1) {
          this.lootedRetailItems[lIdx] = { ...row, quantity: (row.quantity ?? 1) - 1 }
        } else {
          this.lootedRetailItems.splice(lIdx, 1)
        }
      } else {
        this.consumedShopQuantities.set(foundItem.id, (this.consumedShopQuantities.get(foundItem.id) ?? 0) + 1)
      }
      returnItem = { ...foundItem, quantity: 1 }
    }
    const labelSrc = (foundItem?.label ?? queryOrKind).trim()
    const lower = labelSrc.toLowerCase()
    const spec: {
      readonly name: string
      readonly kind: SummonedConstructAlly['kind']
      readonly hp: number
      readonly dmg: number
      readonly port: string
    } =
      lower.includes('medical') || lower.includes('physician')
        ? { name: 'Medical Arachnid', kind: 'arachnid', hp: 58, dmg: 11, port: 'npcmag' }
        : lower.includes('poison') || lower.includes('venom')
          ? { name: 'Poisonous Arachnid', kind: 'arachnid', hp: 62, dmg: 16, port: 'npcseb' }
          : lower.includes('arachnid')
            ? { name: 'Mechanical Arachnid', kind: 'arachnid', hp: 54, dmg: 14, port: 'npcmag' }
            : { name: 'Steam Automaton', kind: 'automaton', hp: 96, dmg: 22, port: 'npcmag' }
    const allyId = `construct:${spec.kind}:${Date.now()}`
    this.summonedAllies.push({
      id: allyId,
      name: spec.name,
      kind: spec.kind,
      attackDamage: spec.dmg,
      portraitSprite: spec.port,
      ...(returnItem
        ? { returnItem }
        : {
            returnItem: {
              id: `folded:${allyId}`,
              label: spec.name,
              quantity: 1,
              type: 'Generic',
              prototypeId: spec.kind === 'automaton' ? 15210 : 15208,
            },
          }),
      hp: spec.hp,
      maxHp: spec.hp,
      order: 'follow',
    })
    if (spec.name === 'Medical Arachnid') {
      this.poisonLevel = 0
      void this.dispatchBeta('heal-target', {})
    }
    this.pushLog(`Deployed ${spec.name} (${spec.hp} HP, +${spec.dmg} mechanical dmg)!`)
    this.scheduleSync(0)
    return {
      ok: true,
      allyId,
      name: spec.name,
      kind: spec.kind,
      hp: spec.hp,
      attackDamage: spec.dmg,
      fromInventory: Boolean(foundItem),
    }
  }

  async dismissSummonedAlly(idOrQuery?: string): Promise<{
    ok: boolean
    dismissedName?: string
    foldedToInventory?: boolean
    remainingAllies?: number
    error?: string
  }> {
    if (this.summonedAllies.length === 0) {
      return { ok: false, error: 'No summoned creatures or deployed constructs are active' }
    }
    const q = (idOrQuery ?? '').trim().toLowerCase()
    const idx = !q
      ? this.summonedAllies.length - 1
      : this.summonedAllies.findIndex(
          a => a.id.toLowerCase() === q || a.name.toLowerCase().includes(q) || a.kind.toLowerCase() === q,
        )
    if (idx < 0) {
      return { ok: false, error: `No active summon or construct matched "${idOrQuery}"` }
    }
    const [ally] = this.summonedAllies.splice(idx, 1)
    if (!ally) return { ok: false, error: 'Ally already dismissed' }
    let foldedToInventory = false
    if (ally.returnItem && (ally.kind === 'automaton' || ally.kind === 'arachnid')) {
      this.lootedRetailItems.push({ ...ally.returnItem, id: `folded:${Date.now()}:${ally.returnItem.id}`, quantity: 1 })
      foldedToInventory = true
      this.pushLog(`Folded ${ally.name} back into inventory.`)
    } else {
      if (ally.spellInstanceId) {
        await this.dispatchBeta('cancel-maintained-spell', { instanceId: ally.spellInstanceId }).catch(() => {})
      }
      this.pushLog(`Dismissed ${ally.name}.`)
    }
    this.scheduleSync(0)
    return {
      ok: true,
      dismissedName: ally.name,
      foldedToInventory,
      remainingAllies: this.summonedAllies.length,
    }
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
    if (CANONICAL_FOUND_SCHEMATIC_PARTS[sc.id]) {
      return CANONICAL_FOUND_SCHEMATIC_PARTS[sc.id]!
    }
    const discPairs = CANONICAL_RETAIL_DEGREE_PARTS[sc.primaryDiscipline]
    const degIdx =
      typeof sc.degree === 'number' && sc.degree >= 1
        ? sc.degree - 1
        : (() => {
            const tail = Number(sc.id.split(':').pop())
            return Number.isFinite(tail) && tail >= 1 ? tail - 1 : 0
          })()
    if (discPairs && discPairs[degIdx]) {
      return discPairs[degIdx]!
    }
    const humanize = (raw: string) => {
      const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
      return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
    }
    return [humanize(sc.ingredientA), humanize(sc.ingredientB)]
  }

  async learnTechDiscipline(
    disciplineOrQuery?: string,
  ): Promise<{ ok: boolean; discipline?: string; degree?: number; error?: string }> {
    const raw = (disciplineOrQuery ?? this.selectedDiscipline).trim()
    const mapped = DISCIPLINE_ID_MAP[raw] ?? raw.toLowerCase().replace(/\s+/g, '-')
    if (!(DISCIPLINE_ORDER as readonly string[]).includes(mapped)) {
      return { ok: false, error: `Unknown technological discipline "${raw}"` }
    }
    this.selectedDiscipline = mapped
    const res = await this.dispatchBeta('learn-tech-degree', { discipline: mapped })
    if (!res) {
      return {
        ok: false,
        discipline: mapped,
        error: this.actionLog[this.actionLog.length - 1] ?? `Could not learn ${mapped}`,
      }
    }
    const deg =
      typeof res.degree === 'number' ? res.degree : (this.controller.viewModel.snapshot?.actor.disciplines[mapped] ?? 1)
    const learnedSchem = ArcanumHudController.catalogs.schematics.find(
      s => s.primaryDiscipline === mapped && s.source === 'learned' && s.degree === deg,
    )
    this.pushLog(`Learned ${mapped.replace('-', ' ')} Degree ${deg}${learnedSchem ? `: ${learnedSchem.name}` : ''}!`)
    this.scheduleSync(0)
    return { ok: true, discipline: mapped, degree: deg }
  }

  async learnFoundSchematic(
    schematicIdOrQuery: string,
  ): Promise<{ ok: boolean; schematicId?: string; name?: string; error?: string }> {
    const q = schematicIdOrQuery.trim().toLowerCase()
    const found = ArcanumHudController.catalogs.schematics.find(
      s =>
        s.source === 'found' &&
        (s.id.toLowerCase() === q ||
          s.name.toLowerCase() === q ||
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)),
    )
    if (!found) return { ok: false, error: `Unknown found schematic "${schematicIdOrQuery}"` }
    const res = await this.dispatchBeta('learn-found-schematic', { schematicId: found.id })
    if (!res) {
      return {
        ok: false,
        schematicId: found.id,
        error: this.actionLog[this.actionLog.length - 1] ?? `Could not learn ${found.name}`,
      }
    }
    this.learnedFoundSchematicIds.add(found.id)
    this.selectedDiscipline = found.primaryDiscipline
    this.selectedSchematicType = 'found'
    this.pushLog(`Studied Found Schematic: ${found.name}!`)
    this.scheduleSync(0)
    return { ok: true, schematicId: found.id, name: found.name }
  }

  async craftRetailOrBetaSchematic(schematicIdOrQuery?: string): Promise<{
    ok: boolean
    schematicId?: string
    outputItem?: string
    consumed?: readonly [string, string]
    quantity?: number
    error?: string
  }> {
    const catalog = ArcanumHudController.catalogs.schematics
    const list = this.currentDisciplineSchematics()
    const currentFallback = list[this.schematicPageIndex] ?? list[0]
    const q = (schematicIdOrQuery ?? '').trim().toLowerCase()
    const schematic = q
      ? (catalog.find(s => s.id.toLowerCase() === q || s.name.toLowerCase() === q) ??
        catalog.find(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) ??
        null)
      : (currentFallback ?? null)
    if (!schematic) return { ok: false, error: `Unknown schematic "${schematicIdOrQuery ?? ''}"` }

    const [ingALabel, ingBLabel] = this.resolveSchematicIngredients(schematic)
    const inv = this.getUnifiedInventoryItems().filter(i => !i.equippedSlot)
    const matchesIng = (row: ItemRow, humanLabel: string, rawCode: string): boolean => {
      const l = row.label.toLowerCase()
      const h = humanLabel.toLowerCase()
      const r = rawCode.toLowerCase()
      return l === h || l === r || l.includes(h) || h.includes(l)
    }
    const itemA = inv.find(row => matchesIng(row, ingALabel, schematic.ingredientA))
    if (!itemA) {
      const msg = `Missing ingredient: ${ingALabel} (for ${schematic.name})`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, schematicId: schematic.id, error: msg }
    }
    const itemB = inv.find(
      row => (row.id !== itemA.id || (row.quantity ?? 1) >= 2) && matchesIng(row, ingBLabel, schematic.ingredientB),
    )
    if (!itemB) {
      const msg = `Missing ingredient: ${ingBLabel} (for ${schematic.name})`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, schematicId: schematic.id, error: msg }
    }

    const manualCount = inv.filter(row => /manual/i.test(row.label)).length
    const res = await this.dispatchBeta('craft-beta-schematic', {
      schematicId: schematic.id,
      grantComponents: [schematic.ingredientA, schematic.ingredientB],
      ...(this.learnedFoundSchematicIds.has(schematic.id) ? { learnFoundFirst: true } : {}),
      ...(manualCount > 0 ? { manualBonus: manualCount * 15 } : {}),
    })
    if (!res) {
      return {
        ok: false,
        schematicId: schematic.id,
        error: this.actionLog[this.actionLog.length - 1] ?? `Cannot assemble ${schematic.name}`,
      }
    }

    const consumeOne = (targetId: string) => {
      const idx = this.lootedRetailItems.findIndex(i => i.id === targetId)
      if (idx >= 0) {
        const cur = this.lootedRetailItems[idx]!
        if ((cur.quantity ?? 1) > 1) {
          this.lootedRetailItems[idx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
        } else {
          this.lootedRetailItems.splice(idx, 1)
        }
      }
    }
    consumeOne(itemA.id)
    consumeOne(itemB.id)

    const lowerOut = schematic.name.toLowerCase()
    const outType = /flintlock|revolver|rifle|cannon|gun|warbringer|sword|axe|staff|rod|grenade|cocktail|dynamite/.test(
      lowerOut,
    )
      ? 'Weapon'
      : /ring|chapeau|jacket|gauntlet|helmet|chainmail|platemail|eye gear/.test(lowerOut)
        ? 'Armor'
        : /salve|restorer|cure|limiter|healing|drug|elixir|prowess|awareness|reflexes|marvel|energizer|revitalizer/.test(
              lowerOut,
            )
          ? 'Food'
          : 'Generic'
    const outId = `crafted:${schematic.id}`
    const existingOut = this.lootedRetailItems.find(i => i.id === outId || i.label.toLowerCase() === lowerOut)
    if (existingOut) {
      const idx = this.lootedRetailItems.indexOf(existingOut)
      this.lootedRetailItems[idx] = {
        ...existingOut,
        quantity: (existingOut.quantity ?? 1) + schematic.outputQuantity,
      }
    } else {
      this.lootedRetailItems.push({
        id: outId,
        label: schematic.name,
        quantity: schematic.outputQuantity,
        type: outType,
      })
    }
    this.pushLog(`Assembled ${schematic.name} from ${itemA.label} + ${itemB.label}!`)
    this.scheduleSync(0)
    return {
      ok: true,
      schematicId: schematic.id,
      outputItem: schematic.name,
      consumed: [itemA.label, itemB.label],
      quantity: schematic.outputQuantity,
    }
  }

  async offerAtPaganAltar(
    altarOrQuery: PaganGodAltarSpec | string,
    sourceId = '',
  ): Promise<{
    ok: boolean
    action: string
    targetId?: string
    name: string
    blessing?: string
    items?: string[]
    error?: string
  }> {
    const spec =
      typeof altarOrQuery === 'string'
        ? PAGAN_GOD_ALTARS.find(
            a =>
              a.key === altarOrQuery.toLowerCase() ||
              a.altarLabel.toLowerCase().includes(altarOrQuery.toLowerCase()) ||
              a.uuids.some(u => altarOrQuery.toLowerCase().includes(u)),
          )
        : altarOrQuery
    if (!spec)
      return { ok: false, action: 'pagan-altar', name: 'Altar', error: `Unknown Pagan Altar "${String(altarOrQuery)}"` }

    const missingPrereqs = spec.prerequisiteGods.filter(reqKey => !this.completedPaganAltars.has(reqKey))
    if (missingPrereqs.length > 0) {
      const prettyMissing = missingPrereqs
        .map(k => PAGAN_GOD_ALTARS.find(a => a.key === k)?.altarLabel.replace(/^Altar of /, '') ?? k)
        .join(', ')
      const msg = `${spec.altarLabel} remains silent — you must first receive the blessings of ${prettyMissing}.`
      this.pushLog(msg)
      if (spec.key === 'velorien') {
        this.openWrittenDocument({
          title: 'Altar of Velorien — The All-Father',
          kind: 'book',
          pages: [
            `THE THREE CIRCLES OF THE ANCIENT GODS\n\n"Only one who bears the Greater Blessings of all Three Circles — Halcyon of Truth, Moorindal of Shadow, and Kai'tan of Balance — may kneel before Velorien, Father of All."\n\nMissing Greater Blessings: ${prettyMissing}`,
          ],
        })
      }
      this.scheduleSync(0)
      return {
        ok: false,
        action: 'pagan-altar-locked',
        targetId: sourceId || spec.key,
        name: spec.altarLabel,
        error: msg,
      }
    }

    let consumedLabel: string | null = null
    if (spec.requiredOfferingLabel && spec.matchOffering) {
      const inv = this.getUnifiedInventoryItems()
      const nonQuestRingFirst =
        spec.key === 'bolo'
          ? (inv.find(it => spec.matchOffering!(it) && it.prototypeId !== 2804 && !/strange silver/i.test(it.label)) ??
            inv.find(it => spec.matchOffering!(it)))
          : inv.find(it => spec.matchOffering!(it))
      if (!nonQuestRingFirst) {
        const msg = `${spec.altarLabel} awaits its sacred offering: ${spec.requiredOfferingLabel}.`
        this.pushLog(msg)
        this.scheduleSync(0)
        return {
          ok: false,
          action: 'pagan-altar-needs-offering',
          targetId: sourceId || spec.key,
          name: spec.altarLabel,
          error: msg,
        }
      }
      consumedLabel = nonQuestRingFirst.label
      const idx = this.lootedRetailItems.findIndex(i => i.id === nonQuestRingFirst.id)
      if (idx >= 0) {
        const cur = this.lootedRetailItems[idx]!
        if ((cur.quantity ?? 1) > 1) this.lootedRetailItems[idx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
        else this.lootedRetailItems.splice(idx, 1)
      }
    }

    for (const remId of spec.supersedes) {
      this.activePaganBlessings.delete(remId)
    }
    this.completedPaganAltars.add(spec.key)
    this.activePaganBlessings.set(spec.blessingId, spec.blessingName)
    if (spec.gv1065Mask > 0) {
      const prevMask = this.dialogueGlobalVariables.get(1065) ?? 0
      this.dialogueGlobalVariables.set(1065, prevMask | spec.gv1065Mask)
    }

    const blessingPayload = {
      blessingId: spec.blessingId,
      name: spec.blessingName,
      kind: 'blessing',
      removeIds: [...spec.supersedes],
      attributeDeltas: spec.attributeDeltas,
      skillDeltas: spec.skillDeltas,
      ...(spec.maxHpDelta ? { maxHpDelta: spec.maxHpDelta } : {}),
      ...(spec.maxFatigueDelta ? { maxFatigueDelta: spec.maxFatigueDelta } : {}),
    }
    let blessingRes = await this.dispatchBeta('grant-blessing', blessingPayload)
    if (!blessingRes) {
      await new Promise(resolve => setTimeout(resolve, 250))
      blessingRes = await this.dispatchBeta('grant-blessing', blessingPayload)
    }
    this.controller.setSelectedTarget({
      id: sourceId || spec.key,
      name: spec.altarLabel,
      kind: 'object',
    })
    for (const [sk, delta] of Object.entries(spec.skillDeltas)) {
      const next = this.getEffectiveSkillState(sk)
      this.localSkillRanks.set(sk, Math.min(5, next.ranks))
      if (sk === 'persuasion') {
        this.persuasionQuarterRanks = Math.max(this.persuasionQuarterRanks, (next.ranks + delta) * 4)
      }
    }

    if (spec.key === 'velorien') {
      this.retailXpEarned += 2500
      await this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: 2500, fateDelta: 1 })
      this.pushLog(
        'Velorien the All-Father bestows His Supreme Blessing upon you! (+100 HP, +100 FT, +4 DX, +30% DR/MR, +2500 XP, +1 Fate Point)',
      )
      this.openWrittenDocument({
        title: "Velorien's Supreme Blessing",
        kind: 'book',
        pages: [
          "APOTHEOSIS OF VELORIEN, FATHER OF ALL\n\nGolden light erupts across the sunken Vendigrothian altar as the Three Circles of Halcyon, Moorindal, and Kai'tan converge into one.\n\n• +100 Maximum Health & +100 Maximum Fatigue\n• +4 Dexterity\n• +30% Damage Resistance & +30% Magick Resistance\n• +3 Ranks in Melee, Firearms, Dodge, Persuasion & Pick Pocket",
        ],
      })
    } else {
      this.pushLog(
        consumedLabel
          ? `Offered ${consumedLabel} upon the ${spec.altarLabel} — received ${spec.blessingName}!`
          : `Prayed at the ${spec.altarLabel} — received ${spec.blessingName}!`,
      )
    }
    this.scheduleSync(0)
    return {
      ok: true,
      action: 'pagan-blessing',
      targetId: sourceId || spec.key,
      name: spec.altarLabel,
      blessing: spec.blessingName,
      ...(consumedLabel ? { items: [consumedLabel] } : {}),
    }
  }

  async toggleWorldPortal(
    queryOrId: string,
    forceOpen?: boolean,
  ): Promise<{ ok: boolean; portalId?: string; open?: boolean; pairedIds?: string[]; error?: string }> {
    const q = queryOrId.trim()
    if (!q) return { ok: false, error: 'Expected portal id or query' }
    const qLower = q.toLowerCase()
    const clientAny = this.client as unknown as {
      player?: { base?: { location?: { x: number; y: number } } }
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      scene?: { roofLayer?: { lastLocation: string | null; updateVisibility?: (loc: unknown) => void } }
    }
    const entities = clientAny.world?.entityManager?.entities
    if (!entities || typeof entities.values !== 'function') return { ok: false, error: 'World entities unavailable' }
    let primary: Record<string, unknown> | null = null
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as { type?: string } | undefined
      if (!base || base.type !== 'Portal') continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const disp = this.resolveEntityDisplayName(rec)
      if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
        primary = rec
        break
      }
    }
    if (!primary) return { ok: false, error: `No door portal matched "${q}"` }
    const pBase = primary.base as {
      location?: { x?: number; y?: number }
      flags?: { has?: (f: string) => boolean; add?: (f: string) => void; delete?: (f: string) => void }
    }
    const currentlyOpen = primary.portalOpen === true || Boolean(pBase.flags?.has?.('NoBlock'))
    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen
    const portalId = String(primary.sourcePath ?? primary.id ?? q)
    await this.dispatchBeta('toggle-portal', { portalId, open: nextOpen })

    const px = pBase.location?.x ?? 0
    const py = pBase.location?.y ?? 0
    const pairedIds: string[] = []
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
      if (!base || base.type !== 'Portal') continue
      if (rec === primary || Math.hypot((base.location?.x ?? 0) - px, (base.location?.y ?? 0) - py) <= 1.6) {
        rec.portalOpen = nextOpen
        const sprite = (
          rec.visual as
            | {
                classes?: {
                  current?: {
                    sprite?: { totalFrames?: number; setFrame?: (f: number) => void; iso?: { alpha?: number } }
                  }
                }
              }
            | undefined
        )?.classes?.current?.sprite
        if (sprite) {
          const total = sprite.totalFrames ?? 0
          if (typeof sprite.setFrame === 'function' && total > 1) {
            sprite.setFrame(nextOpen ? Math.min(total - 1, 3) : 0)
          }
          if (sprite.iso) sprite.iso.alpha = nextOpen ? 0.38 : 1
        }
        pairedIds.push(String(rec.sourcePath ?? rec.id ?? ''))
      }
    }
    if (clientAny.scene?.roofLayer) {
      clientAny.scene.roofLayer.lastLocation = null
      clientAny.scene.roofLayer.updateVisibility?.(clientAny.player?.base?.location)
    }
    this.pushLog(`${nextOpen ? 'Opened' : 'Closed'} ${this.resolveEntityDisplayName(primary)}.`)
    this.scheduleSync(0)
    return { ok: true, portalId, open: nextOpen, pairedIds }
  }

  private estimateRetailItemBasePrice(item: ItemRow): number {
    const l = item.label.toLowerCase()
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

  openRetailBarter(
    npcName: string,
    npcSourceId = '',
    npcNameIndex?: number | null,
    options?: { readonly allowAfterHours?: boolean },
  ): {
    ok: boolean
    merchant: string
    itemCount: number
    merchantGold: number
    closedForNight?: boolean
    hour?: number
    error?: string
  } {
    const hour = this.controller.viewModel.snapshot?.worldClock.hour ?? 10
    const is24HourVenue = /inn|bartender|tavern|fence|razzia|madame|lil|doc|healer|herbalist|wise woman/i.test(npcName)
    if (!options?.allowAfterHours && !is24HourVenue && (hour < 7 || hour >= 20)) {
      const msg = `${npcName}'s shop is closed for the night (${String(hour).padStart(2, '0')}:00 — open 07:00–20:00). Rest until morning, rent an inn bed, or prowl after hours!`
      this.pushLog(msg)
      this.scheduleSync(0)
      return { ok: false, merchant: npcName, itemCount: 0, merchantGold: 0, closedForNight: true, hour, error: msg }
    }
    const clientAny = this.client as unknown as {
      map?: unknown
      world?: { entityManager?: { entities?: Map<string, unknown> } }
    }
    const entities = clientAny.world?.entityManager?.entities
    let shopContainer: Record<string, unknown> | null = null
    let npcLoc: readonly [number, number] | null = null
    if (entities && typeof entities.values === 'function') {
      if (npcSourceId) {
        for (const ent of entities.values()) {
          const r = ent as { sourcePath?: string; id?: string; base?: { location?: { x?: number; y?: number } } }
          if (r.sourcePath === npcSourceId || r.id === npcSourceId) {
            if (r.base?.location) npcLoc = [r.base.location.x ?? 0, r.base.location.y ?? 0]
            break
          }
        }
      }
      let bestDist = Infinity
      let bestNotifyScore = -1
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
        const cont = rec.container as
          | { notifyNpc?: number; inventorySource?: number; inventory?: readonly unknown[] }
          | undefined
        if (!base || base.type !== 'Container' || !cont) continue
        if (typeof npcNameIndex === 'number' && npcNameIndex > 0 && cont.notifyNpc === npcNameIndex) {
          const score = ((cont.inventorySource ?? 0) > 0 ? 1000 : 0) + (cont.inventory?.length ?? 0)
          if (score > bestNotifyScore) {
            bestNotifyScore = score
            shopContainer = rec
          }
          continue
        }
        if (bestNotifyScore < 0 && npcLoc && ((cont.inventorySource ?? 0) > 0 || (cont.inventory?.length ?? 0) >= 4)) {
          const d = Math.hypot((base.location?.x ?? 0) - npcLoc[0], (base.location?.y ?? 0) - npcLoc[1])
          if (d <= 16 && d < bestDist) {
            bestDist = d
            shopContainer = rec
          }
        }
      }
    }

    let stockItems: ItemRow[] = []
    let merchantGold = 650
    let containerSourceId: string | null = null
    if (shopContainer) {
      containerSourceId = String(shopContainer.sourcePath ?? shopContainer.id ?? '')
      const built = this.buildRetailEntityLoot(shopContainer, containerSourceId)
      const goldRows = built.filter(i => i.type === 'Gold' || /gold coin/i.test(i.label))
      if (goldRows.length > 0) {
        merchantGold = Math.max(
          250,
          goldRows.reduce((s, r) => s + (r.quantity ?? 1), 0),
        )
      }
      stockItems = built.filter(i => i.type !== 'Gold' && !/gold coin/i.test(i.label))
    }
    if (
      (npcSourceId.includes('73A3B338') || /razzia|fence|magick|shop|merchant/i.test(npcName)) &&
      this.getUnifiedInventoryItems().some(
        i => i.id.includes('37CE6D7B') || i.label.toLowerCase().includes('eye of kraka'),
      )
    ) {
      merchantGold = Math.max(merchantGold, 65000)
    }
    if (stockItems.length === 0) {
      stockItems = [
        { id: `shop:${npcName}:salve`, label: 'Healing Salve', quantity: 3, type: 'Food', prototypeId: 10100 },
        { id: `shop:${npcName}:rapier`, label: 'Fine Rapier', quantity: 1, type: 'Weapon', prototypeId: 6050 },
        { id: `shop:${npcName}:jacket`, label: 'Smoking Jacket', quantity: 1, type: 'Armor', prototypeId: 8050 },
        { id: `shop:${npcName}:boots`, label: 'Leather Boots', quantity: 1, type: 'Armor', prototypeId: 8080 },
      ]
    }
    this.activeRetailMerchant = {
      npcName,
      npcSourceId,
      containerSourceId,
      merchantGold,
      items: [...stockItems],
    }
    this.syncRetailMerchantState()
    this.openWindow('merchant')
    this.pushLog(`Opened barter with ${npcName} (${stockItems.length} items in stock).`)
    return { ok: true, merchant: npcName, itemCount: stockItems.length, merchantGold }
  }

  private syncRetailMerchantState(): void {
    const rm = this.activeRetailMerchant
    if (!rm) return
    const haggleRanks = this.controller.viewModel.snapshot?.actor.skills?.haggle?.ranks ?? 0
    const buyMult = Math.max(0.75, 1.15 - haggleRanks * 0.06)
    const sellMult = Math.min(0.8, 0.45 + haggleRanks * 0.06)
    const offers = rm.items.map(it => ({
      offerId: `buy:${it.id}`,
      itemId: it.id,
      label: it.label,
      quantity: it.quantity ?? 1,
      price: Math.max(5, Math.round(this.estimateRetailItemBasePrice(it) * buyMult)),
    }))
    const sellOffers = this.getUnifiedInventoryItems()
      .filter(it => !it.equippedSlot)
      .map(it => ({
        offerId: `sell:${it.id}`,
        itemId: it.id,
        label: it.label,
        quantity: 1,
        price: Math.max(2, Math.round(this.estimateRetailItemBasePrice(it) * sellMult)),
      }))
    this.latestMerchant = {
      kind: 'merchant',
      status: 'ready',
      speaker: rm.npcName,
      merchantGold: rm.merchantGold,
      items: rm.items,
      offers,
      sellOffers,
      message: `${rm.npcName}'s Shop`,
    } as unknown as MerchantState
  }

  async barterRetailMerchant(
    action: 'buy' | 'sell' | 'close',
    queryOrId = '',
  ): Promise<{
    ok: boolean
    action: string
    item?: string
    goldDelta?: number
    remainingGold?: number
    merchantGold?: number
    error?: string
  }> {
    if (action === 'close') {
      this.activeRetailMerchant = null
      this.latestMerchant = null
      this.closeAllModalWindows()
      return { ok: true, action: 'close' }
    }
    const rm = this.activeRetailMerchant
    if (!rm) return { ok: false, action, error: 'No retail merchant barter window is open' }
    this.syncRetailMerchantState()
    const q = queryOrId.trim().replace(/^(buy:|sell:)/i, '')
    const qLower = q.toLowerCase()
    const playerGold = this.controller.viewModel.snapshot?.actor.gold ?? 0

    if (action === 'buy') {
      const target = q
        ? rm.items.find(
            i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
          )
        : rm.items[0]
      if (!target) return { ok: false, action: 'buy', error: `No merchant item matched "${queryOrId}"` }
      const offer = (this.latestMerchant?.offers ?? []).find(o => o.itemId === target.id)
      const price = offer?.price ?? this.estimateRetailItemBasePrice(target)
      if (playerGold < price) return { ok: false, action: 'buy', error: `Need ${price} gold (have ${playerGold})` }
      await this.dispatchBeta('adjust-gold', { delta: -price })
      rm.merchantGold += price
      if ((target.quantity ?? 1) > 1) {
        rm.items = rm.items.map(i => (i.id === target.id ? { ...i, quantity: (i.quantity ?? 1) - 1 } : i))
      } else {
        rm.items = rm.items.filter(i => i.id !== target.id)
      }
      if (rm.containerSourceId) {
        this.retailLootInventories.set(rm.containerSourceId, [...rm.items])
      }
      const existing = this.lootedRetailItems.find(i => i.id === target.id)
      if (existing) {
        const idx = this.lootedRetailItems.indexOf(existing)
        this.lootedRetailItems[idx] = { ...existing, quantity: (existing.quantity ?? 1) + 1 }
      } else {
        this.lootedRetailItems.push({ ...target, quantity: 1 })
      }
      this.syncRetailMerchantState()
      this.pushLog(`Purchased ${target.label} from ${rm.npcName} for ${price} gold.`)
      this.scheduleSync(0)
      return {
        ok: true,
        action: 'buy',
        item: target.label,
        goldDelta: -price,
        remainingGold: this.controller.viewModel.snapshot?.actor.gold ?? playerGold - price,
        merchantGold: rm.merchantGold,
      }
    }

    const inv = this.getUnifiedInventoryItems().filter(i => !i.equippedSlot)
    const sellItem = q
      ? inv.find(i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower))
      : inv[0]
    if (!sellItem) return { ok: false, action: 'sell', error: `No unequipped inventory item matched "${queryOrId}"` }
    const sellOffer = (this.latestMerchant?.sellOffers ?? []).find(o => o.itemId === sellItem.id)
    const price = Math.min(
      rm.merchantGold,
      sellOffer?.price ?? Math.max(2, Math.round(this.estimateRetailItemBasePrice(sellItem) * 0.5)),
    )
    if (price <= 0) return { ok: false, action: 'sell', error: `${rm.npcName} has no gold left` }
    await this.dispatchBeta('adjust-gold', { delta: price })
    rm.merchantGold = Math.max(0, rm.merchantGold - price)
    const lootedIdx = this.lootedRetailItems.findIndex(i => i.id === sellItem.id)
    if (lootedIdx >= 0) {
      const cur = this.lootedRetailItems[lootedIdx]!
      if ((cur.quantity ?? 1) > 1) this.lootedRetailItems[lootedIdx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
      else this.lootedRetailItems.splice(lootedIdx, 1)
    }
    rm.items.push({ ...sellItem, quantity: 1 })
    this.syncRetailMerchantState()
    this.pushLog(`Sold ${sellItem.label} to ${rm.npcName} for ${price} gold.`)
    this.scheduleSync(0)
    return {
      ok: true,
      action: 'sell',
      item: sellItem.label,
      goldDelta: price,
      remainingGold: this.controller.viewModel.snapshot?.actor.gold ?? playerGold + price,
      merchantGold: rm.merchantGold,
    }
  }

  private hasDialogueItem(protoOrNameId: number): boolean {
    const items = this.getUnifiedInventoryItems()
    for (const it of items) {
      if (
        it.prototypeId === protoOrNameId ||
        it.prototypeId === protoOrNameId + 20 ||
        it.prototypeId === protoOrNameId - 20
      )
        return true
      const l = it.label.toLowerCase()
      if (protoOrNameId === 2804 && (l.includes('ring') || it.id.includes('2804'))) return true
      if (protoOrNameId === 2806 && (l.includes('spectacle') || it.id.includes('2806'))) return true
      if (
        protoOrNameId === 2807 &&
        (it.prototypeId === 8179 ||
          (l.includes('amulet') && l.includes('molochean')) ||
          l.includes('molochean') ||
          it.id.includes('2807'))
      )
        return true
      if (
        protoOrNameId === 5612 &&
        (it.prototypeId === 15085 ||
          it.prototypeId === 15199 ||
          l.includes('pelt') ||
          it.id.includes('5612') ||
          it.id.includes('9D736C3A'))
      )
        return true
      if (protoOrNameId === 5615 && (it.id.includes('9973A72F') || it.id.includes('1E7AA4E7') || l.includes('skull')))
        return true
      if (protoOrNameId === 5618 && (it.id.includes('319B5D9B') || (l.includes('glass') && l.includes('key'))))
        return true
      if (protoOrNameId === 5619 && (it.id.includes('37CE6D7B') || l.includes('kraka-tur'))) return true
      if (
        protoOrNameId === 2005 &&
        (it.prototypeId === 6077 || it.id.includes('00696D0B') || l.includes('sword of mannox'))
      )
        return true
      if (protoOrNameId === 2008 && (it.id.includes('6B6F22E4') || l.includes('falchion') || l.includes('kryggird')))
        return true
      if (protoOrNameId === 2808 && (it.id.includes('99609A59') || l.includes('warven'))) return true
      if (protoOrNameId === 2848 && (it.id.includes('3DE88D4C') || it.prototypeId === 8181 || l.includes('pelojian')))
        return true
      if (protoOrNameId === 5616 && (it.id.includes('CFD5ED68') || l.includes('vendigroth device'))) return true
      if (protoOrNameId === 8278 && (l.includes('void ring') || it.id.includes('8278'))) return true
      if (protoOrNameId === 5207 && (it.id.includes('8744B48D') || l.includes('archaeon') || l.includes('gunther')))
        return true
      if (protoOrNameId === 5214 && (it.id.includes('A4CE79E3') || l.includes('saint mannox'))) return true
      if (protoOrNameId === 5607 && l.includes('camera')) return true
      if (protoOrNameId === 5606 && l.includes('boot') && l.includes('bessie')) return true
      if (protoOrNameId === 5203 && l.includes('gorad')) return true
      if (protoOrNameId === 2004 && l.includes('harrow')) return true
      if (protoOrNameId === 4402 && l.includes('bridge') && l.includes('key')) return true
      if (protoOrNameId === 4403 && l.includes('key')) return true
      if (protoOrNameId === 4419 && l.includes('key')) return true
      if (
        protoOrNameId === 2002 &&
        (it.id.toUpperCase().includes('87ACE252') ||
          (l.includes('ceremonial') && l.includes('dagger')) ||
          l.includes('silver dagger'))
      )
        return true
      if (
        (protoOrNameId === 2008 || protoOrNameId === 2031) &&
        (it.id.toUpperCase().includes('08EC7BF7') ||
          l.includes('ancestral sword') ||
          (l.includes('torian') && l.includes('sword')))
      )
        return true
      if (
        protoOrNameId === 2857 &&
        (it.prototypeId === 8278 || it.id.toLowerCase().includes('fd3227ac') || l.includes('void ring'))
      )
        return true
      if (
        protoOrNameId === 3619 &&
        (it.prototypeId === 10124 || l.includes("dragon's blood") || l.includes('dragons blood'))
      )
        return true
      if (protoOrNameId === 5601 && l.includes('black root') && l.includes('tax')) return true
      if (
        protoOrNameId === 5620 &&
        (it.prototypeId === 15198 || l.includes('animal carcass') || it.id.includes('carcass-5620'))
      )
        return true
    }
    return false
  }

  private applyRetailDialogueEffects(effects: string | undefined): void {
    const dlg = this.activeRetailDialogue
    if (!dlg || !effects || !effects.trim()) return
    const tokens = effects
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
    for (const token of tokens) {
      const gf = /^gf\s*(\d+)\s+(\d+)$/i.exec(token)
      if (gf) {
        const gfId = Number(gf[1])
        const gfVal = Number(gf[2])
        this.dialogueGlobalFlags.set(gfId, gfVal)
        if (gfId === 1015 && gfVal === 1) {
          void this.toggleWorldPortal('71805C16', true)
        }
        if (gfId === 1024 && gfVal === 1) {
          void this.toggleWorldPortal('462024187b09', true)
        }
        if (gfId === 1036 && gfVal === 1) {
          void this.toggleWorldPortal('a86a1b45197a', true)
          void this.toggleWorldPortal('6409b585d706', true)
        }
        if (gfId === 2087 && gfVal === 1) {
          void this.toggleWorldPortal('68fe02421af5', true)
          void this.toggleWorldPortal('1d815ab92bc7', true)
          void this.toggleWorldPortal('9cdc66117891', true)
        }
        if (gfId === 2730 && gfVal === 1) {
          void this.toggleWorldPortal('f1ebdf4079c4', true)
        }
        if (gfId === 2553 && gfVal === 1) {
          this.dialogueGlobalFlags.set(2070, 1)
          this.syncStoryDrivenWorldEntities()
        }
        continue
      }
      const gv = /^gv\s*(\d+)\s+(-?\d+)$/i.exec(token)
      if (gv) {
        this.dialogueGlobalVariables.set(Number(gv[1]), Number(gv[2]))
        continue
      }
      const lf = /^(?:lf|lc)\s*(\d+)\s+(\d+)$/i.exec(token)
      if (lf) {
        let map = this.dialogueLocalFlags.get(dlg.dlgPath)
        if (!map) {
          map = new Map()
          this.dialogueLocalFlags.set(dlg.dlgPath, map)
        }
        const keyOffset = token.toLowerCase().startsWith('lc') ? 1000 : 0
        map.set(keyOffset + Number(lf[1]), Number(lf[2]))
        continue
      }
      const ss = /^ss\s*(\d+)$/i.exec(token)
      if (ss) {
        this.retailStoryState = Number(ss[1])
        if (this.retailStoryState >= 17) {
          this.discoveredAreaIds.add(3)
        }
        if (this.retailStoryState >= 18) {
          this.discoveredAreaIds.add(20)
          this.discoveredAreaIds.add(11)
        }
        this.pushLog(`Main story advanced (state #${this.retailStoryState}).`)
        continue
      }
      const re = /^re\s*([+-]?\d+)$/i.exec(token)
      if (re) {
        const rawVal = re[1]!
        const n = Number(rawVal)
        if (rawVal.startsWith('+') || rawVal.startsWith('-')) {
          dlg.reaction = Math.max(0, Math.min(100, dlg.reaction + n))
        } else {
          dlg.reaction = Math.max(0, Math.min(100, n))
        }
        continue
      }
      const qu = /^qu\s*(\d+)\s+(\d+)$/i.exec(token)
      if (qu) {
        const qId = Number(qu[1])
        const qState = Number(qu[2])
        const prev = this.retailQuestStates.get(qId) ?? 0
        this.retailQuestStates.set(qId, qState)
        if (qId === 1051 && qState >= 2) {
          this.discoveredAreaIds.add(20)
          this.discoveredAreaIds.add(11)
        }
        if (qId === 1139 && qState >= 2) {
          this.syncStoryDrivenWorldEntities()
        }
        const status = qState >= 4 ? 'completed' : qState >= 2 ? 'accepted' : 'mentioned'
        void this.dispatchBeta('update-shared-quest', { questId: `quest-${qId}`, status })
        if (qState >= 4 && prev < 4) {
          this.retailXpEarned += 1000
          void this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: 1000 })
          this.pushLog(`Completed Quest #${qId} (+1000 XP)!`)
        } else {
          this.pushLog(`Logbook updated: Quest #${qId} (${status}).`)
        }
        continue
      }
      const ru = /^ru\s*(\d+)$/i.exec(token)
      if (ru) {
        const rCode = ru[1]!
        const rNum = Number(rCode)
        if (Number.isFinite(rNum)) this.knownRumorIds.add(rNum)
        const rText = this.retailQuestLog.rumors[rCode]
        if (rText && !this.recordedRumors.includes(rText)) {
          this.recordedRumors.push(rText)
        }
        this.pushLog(`New rumor (#${rCode}) recorded in Logbook.`)
        continue
      }
      const fl = /^fl\s*(\d+)$/i.exec(token)
      if (fl) {
        const flId = Number(fl[1])
        const flRec = dlg.records.find(r => r.id === flId)
        if (flRec && !dlg.appliedNodes.has(flRec.id)) {
          dlg.appliedNodes.add(flRec.id)
          if (flRec.text) this.pushLog(`${dlg.npcName}: "${flRec.text}"`)
          if (flRec.effects) this.applyRetailDialogueEffects(flRec.effects)
        }
        continue
      }
      const mm = /^mm\s*(\d+)$/i.exec(token)
      if (mm) {
        const areaId = Number(mm[1])
        if (Number.isFinite(areaId) && areaId > 0) {
          this.discoveredAreaIds.add(areaId)
        }
        const areaName = this.retailGameAreas[String(areaId)]?.name
        this.pushLog(`World Map updated with ${areaName ? `${areaName} (#${areaId})` : `location #${areaId}`}.`)
        continue
      }
      const goldEff = /^\$\$\s*([+-]?\d+)$/.exec(token)
      if (goldEff) {
        const delta = Number(goldEff[1])
        if (Number.isFinite(delta) && delta !== 0) {
          void this.dispatchBeta('adjust-gold', { delta })
          this.pushLog(`${delta > 0 ? `Received ${delta}` : `Paid ${Math.abs(delta)}`} gold coins.`)
        }
        continue
      }
      const xpEff = /^xp\s*(\d+)$/i.exec(token)
      if (xpEff) {
        const xpGain = Math.max(25, Number(xpEff[1]) * 100)
        this.retailXpEarned += xpGain
        void this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: xpGain })
        this.pushLog(`Gained ${xpGain} experience!`)
        continue
      }
      if (/^fp\b/i.test(token)) {
        void this.dispatchBeta('adjust-gold', { delta: 0, fateDelta: 1 })
        this.pushLog('Earned a Fate Point!')
        continue
      }
      const itemEff = /^in\s*(-?\d+)$/i.exec(token)
      if (itemEff) {
        const rawNum = Number(itemEff[1])
        const absId = Math.abs(rawNum)
        if (rawNum < 0) {
          const fallbackLabels: Record<number, string> = {
            2002: 'Ceremonial Silver Dagger',
            2004: 'Harrow',
            2008: "Torian Kel's Ancestral Sword",
            2031: "Torian Kel's Ancestral Sword",
            2806: 'Wheel Clan Spectacles',
            3619: "Dragon's Blood",
            4419: "Ogdin's Key",
            5203: "M'in Gorad's Letter",
            5207: "Gunther's Archaeon Note",
            5601: 'Black Root Taxes',
            5620: 'Animal Carcass',
            5681: 'Ship Deed',
          }
          const itemLabel =
            fallbackLabels[absId] ?? this.resolveRetailDescription(absId, absId + 20, `Quest Item #${absId}`)
          const syntheticId = `dlg-item-${absId}`
          const itemType =
            absId === 4402 || absId === 4403 || absId === 4417 || absId === 4419
              ? 'Key'
              : absId === 2806
                ? 'Armor'
                : absId === 2002 || absId === 2004 || absId === 2008 || absId === 2031
                  ? 'Weapon'
                  : absId === 5203
                    ? 'Written'
                    : absId === 3619
                      ? 'Food'
                      : 'Generic'
          if (!this.lootedRetailItems.some(i => i.id === syntheticId)) {
            this.lootedRetailItems.push({
              id: syntheticId,
              label: itemLabel,
              quantity: 1,
              type: itemType,
              prototypeId: absId,
            })
          }
          if (absId === 4402) {
            void this.toggleWorldPortal('71805C16', true)
          }
          if (absId === 4403) {
            void this.toggleWorldPortal('a1b8402fb148', true)
          }
          if (absId === 4419) {
            void this.toggleWorldPortal('a86a1b45197a', true)
            void this.toggleWorldPortal('6409b585d706', true)
          }
          this.pushLog(`Received ${itemLabel}.`)
        } else {
          const idx = this.lootedRetailItems.findIndex(i => {
            if (i.prototypeId === absId || i.prototypeId === absId + 20) return true
            const l = i.label.toLowerCase()
            if (
              absId === 2002 &&
              (i.id.toUpperCase().includes('87ACE252') ||
                (l.includes('ceremonial') && l.includes('dagger')) ||
                l.includes('silver dagger'))
            )
              return true
            if (
              (absId === 2008 || absId === 2031) &&
              (i.id.toUpperCase().includes('08EC7BF7') || l.includes('ancestral sword'))
            )
              return true
            if (absId === 3619 && (i.prototypeId === 10124 || l.includes("dragon's blood"))) return true
            if (absId === 5601 && l.includes('black root') && l.includes('tax')) return true
            if (
              absId === 5620 &&
              (i.prototypeId === 15198 || l.includes('animal carcass') || i.id.includes('carcass-5620'))
            )
              return true
            if (absId === 5607 && l.includes('camera')) return true
            if (absId === 5606 && l.includes('boot') && l.includes('bessie')) return true
            if (absId === 5615 && (i.id.includes('9973A72F') || l.includes('skull'))) return true
            if (absId === 2005 && (i.id.includes('00696D0B') || l.includes('sword of mannox'))) return true
            return false
          })
          if (idx >= 0) this.lootedRetailItems.splice(idx, 1)
        }
        continue
      }
      const jo = /^jo(?:\b|\d)/i.exec(token)
      if (jo) {
        const joinName = dlg.dlgPath.includes('01324virgil')
          ? 'Virgil'
          : dlg.dlgPath.includes('01644sogg')
            ? 'Sogg Mead Mug'
            : dlg.dlgPath.includes('01046magnus')
              ? 'Magnus'
              : dlg.dlgPath.includes('01074raven')
                ? 'Raven'
                : dlg.dlgPath.includes('01068king_loghaire')
                  ? 'Loghaire Thunder Stone'
                  : dlg.dlgPath.includes('01116arronax')
                    ? 'Arronax'
                    : dlg.dlgPath.includes('02886jayna')
                      ? 'Jayna Stiles'
                      : dlg.dlgPath.includes('01013dante')
                        ? 'Dante'
                        : dlg.dlgPath.includes('01677franklin')
                          ? 'Franklin Payne'
                          : dlg.dlgPath.includes('01358geoffrey')
                            ? 'Geoffrey Tarrelond-Ashe'
                            : dlg.dlgPath.includes('02911dog')
                              ? 'Worthless Mutt'
                              : dlg.dlgPath.includes('01661torian_kel')
                                ? 'Torian Kel'
                                : dlg.dlgPath.includes('01650vollinger')
                                  ? 'Vollinger'
                                  : dlg.dlgPath.includes('02834sebastian')
                                    ? 'Sebastian'
                                    : dlg.dlgPath.includes('01649zan')
                                      ? "Z'an Al'urin"
                                      : dlg.dlgPath.includes('01113gorgoth')
                                        ? 'Gorgoth'
                                        : dlg.dlgPath.includes('01114kraka')
                                          ? 'Kraka-tur'
                                          : dlg.dlgPath.includes('01115bane')
                                            ? 'The Bane of Kree'
                                            : dlg.npcName
        if (!this.recruitedNpcNames.has(joinName)) {
          this.recruitedNpcNames.add(joinName)
          this.recruitedFollowerOrders.set(joinName, 'follow')
          this.bindRecruitedFollowerEntity(joinName)
          this.syncFollowerPositions()
          this.pushLog(`${joinName} has joined your party!`)
        }
        continue
      }
      if (/^lv\b/i.test(token)) {
        for (const n of [...this.recruitedNpcNames]) {
          if (
            dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
            n.toLowerCase().includes(dlg.npcName.toLowerCase())
          ) {
            this.recruitedNpcNames.delete(n)
            this.recruitedFollowerOrders.delete(n)
            this.pushLog(`${n} has left your party.`)
          }
        }
        continue
      }
      if (/^wa\b/i.test(token)) {
        for (const n of this.recruitedNpcNames) {
          if (
            dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
            n.toLowerCase().includes(dlg.npcName.toLowerCase())
          ) {
            this.recruitedFollowerOrders.set(n, 'wait')
          }
        }
        continue
      }
      if (/^uw\b/i.test(token)) {
        for (const n of this.recruitedNpcNames) {
          if (
            dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
            n.toLowerCase().includes(dlg.npcName.toLowerCase())
          ) {
            this.recruitedFollowerOrders.set(n, 'follow')
          }
        }
        this.syncFollowerPositions()
        continue
      }
      if (/^co\b/i.test(token)) {
        const combatTarget = dlg.npcSourceId || dlg.npcName
        this.activeRetailDialogue = null
        if (combatTarget) {
          void this.attackWorldEntity(combatTarget)
        }
        return
      }
      const atEff = /^at\s*(\d+)$/i.exec(token)
      if (atEff) {
        const skIdx = Number(atEff[1])
        const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
        if (skMeta) {
          const cur = this.getEffectiveSkillState(skMeta.id)
          const goldNow = this.controller.viewModel.snapshot?.actor.gold ?? 0
          if (cur.ranks < 1) {
            this.pushLog(
              `${dlg.npcName}: "You lack the basic aptitude in ${skMeta.label} — invest at least 1 rank first."`,
            )
          } else if (goldNow < 100) {
            this.pushLog(`${dlg.npcName}: "Apprentice training in ${skMeta.label} costs 100 gold coins."`)
          } else {
            this.localSkillTraining.set(skMeta.id, 'apprentice')
            void this.dispatchBeta('train-skill', { skillId: skMeta.id, targetTier: 'apprentice' })
            this.pushLog(`Trained as an Apprentice in ${skMeta.label} (-100 gold)!`)
          }
        }
        continue
      }
      const trEff = /^tr\s*(\d+)\s+([123])$/i.exec(token)
      if (trEff) {
        const skIdx = Number(trEff[1])
        const tierNum = Number(trEff[2]) as 1 | 2 | 3
        const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
        if (skMeta) {
          const tierName = tierNum === 3 ? 'master' : tierNum === 2 ? 'expert' : 'apprentice'
          const minRanks = tierNum === 3 ? 5 : tierNum === 2 ? 3 : 1
          const cur = this.getEffectiveSkillState(skMeta.id)
          this.localSkillTraining.set(skMeta.id, tierName)
          this.localSkillRanks.set(skMeta.id, Math.max(cur.ranks, minRanks))
          void this.dispatchBeta('train-skill', {
            skillId: skMeta.id,
            targetTier: tierName,
            freeFromDialogue: true,
            grantMinRanks: cur.ranks < minRanks,
            ...(tierNum === 3 ? { masteryQuestCompleted: true } : {}),
          })
          this.pushLog(`Achieved ${tierName[0]!.toUpperCase()}${tierName.slice(1)} Mastery in ${skMeta.label}!`)
        }
        continue
      }
      const rpEff = /^rp\s*(\d+)$/i.exec(token)
      if (rpEff) {
        const repId = Number(rpEff[1])
        if (Number.isFinite(repId)) {
          this.dialogueGlobalFlags.set(3000 + repId, 1)
          const repText = this.retailQuestLog.reputations[String(repId)]
          if (repText) this.pushLog(`Earned Reputation: ${repText}`)
        }
        continue
      }
      const al = /^al\s*([+-]?\d+)$/i.exec(token)
      if (al) {
        this.pushLog(`Alignment shifted (${al[1]}).`)
      }
    }
  }

  private async resolveNegativeDialogueScriptTarget(dlgPath: string, entryLine: number): Promise<void> {
    const idMatch = /0*(\d+)/.exec(dlgPath)
    if (!idMatch || typeof fetch !== 'function') {
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    const scriptId = Number(idMatch[1])
    if (scriptId === 1040 && (entryLine === 8 || entryLine === 16 || entryLine === 24) && this.activeRetailDialogue) {
      this.dialogueGlobalFlags.set(1007, 1)
      this.activeRetailDialogue.nodeId = 370
      const r370 = this.activeRetailDialogue.records.find(r => r.id === 370)
      this.activeRetailDialogue.appliedNodes.add(370)
      this.applyRetailDialogueEffects(r370?.effects)
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1046 && entryLine === 40 && this.activeRetailDialogue) {
      this.activeRetailDialogue.nodeId = 39
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1047 && entryLine === 42 && this.activeRetailDialogue) {
      this.activeRetailDialogue.nodeId = 1500
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1047 && entryLine === 46 && this.activeRetailDialogue) {
      this.activeRetailDialogue.nodeId = 440
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1047 && entryLine === 48 && this.activeRetailDialogue) {
      this.activeRetailDialogue.nodeId = 550
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1061 && (entryLine === 15 || entryLine === 18)) {
      const toIsle = entryLine === 15
      const destTile: readonly [number, number] = toIsle ? [56027, 20691] : [62497, 32199]
      this.activeRetailDialogue = null
      if (toIsle) {
        this.dialogueGlobalFlags.set(1029, 1)
        this.discoveredAreaIds.add(19)
        this.currentOverlandAreaId = 19
      } else {
        this.dialogueGlobalFlags.set(1030, 1)
        this.currentOverlandAreaId = 8
      }
      await this.transitionToSubMap(
        'Arcanum1-024-fixed',
        destTile[0],
        destTile[1],
        toIsle ? 'Isle of Despair — Ship Landing' : 'Ashbury Docks',
      )
      const entities = (
        this.client as unknown as {
          map?: { objectGroup?: unknown }
          scene?: { sortGroup?: (g: unknown) => void }
          world?: { entityManager?: { entities?: Map<string, unknown> } }
        }
      ).world?.entityManager?.entities
      if (entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          if (!sp.includes('1E7AA4DE')) continue
          const teachTile: [number, number] = toIsle ? [56024, 20680] : [62497, 32197]
          const base = rec.base as
            | { location?: { x: number; y: number; set?: (xy: [number, number]) => void }; offset?: unknown }
            | undefined
          if (base?.location) {
            if (typeof base.location.set === 'function') base.location.set(teachTile)
            else {
              base.location.x = teachTile[0]
              base.location.y = teachTile[1]
            }
          }
          const cMap = (this.client as unknown as { map?: { objectGroup?: unknown } }).map
          if (cMap) rec.map = cMap
          const sprite = (
            rec.visual as
              | {
                  classes?: {
                    current?: {
                      sprite?: {
                        addToScene?: (g: unknown, x: number, y: number, z: number, o: unknown) => void
                        setPosition?: (x: number, y: number) => void
                      }
                    }
                  }
                }
              | undefined
          )?.classes?.current?.sprite
          if (sprite?.addToScene && cMap?.objectGroup) {
            sprite.addToScene(cMap.objectGroup, teachTile[0] * 40, teachTile[1] * 40, 0, base?.offset ?? null)
          } else {
            sprite?.setPosition?.(teachTile[0] * 40, teachTile[1] * 40)
          }
        }
      }
      this.pushLog(
        toIsle
          ? 'Sailed aboard the Gypsy Shadow with Captain Edward Teach to the Isle of Despair!'
          : 'Sailed back with Captain Edward Teach to the Ashbury Docks.',
      )
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1060 && (entryLine === 48 || entryLine === 62)) {
      this.dialogueGlobalFlags.set(1024, 1)
      void this.toggleWorldPortal('462024187b09', true)
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1059 && (entryLine === 4 || entryLine === 9)) {
      this.dialogueGlobalFlags.set(2266, 1)
      void this.toggleWorldPortal('a1b8402fb148', true)
      if (entryLine === 4 && this.activeRetailDialogue?.npcSourceId) {
        const combatTarget = this.activeRetailDialogue.npcSourceId
        this.activeRetailDialogue = null
        void this.attackWorldEntity(combatTarget)
        this.scheduleSync(0)
        return
      }
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1049 && (entryLine === 10 || entryLine === 15)) {
      this.dialogueGlobalFlags.set(2345, 1)
      this.activeRetailDialogue = null
      void this.openRetailDialogue('dialogue/01054pelonious_schuyler.json', 'Pelonious Schuyler', 63, 1)
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1067 && entryLine === 9) {
      this.dialogueGlobalFlags.set(1056, 1)
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1082 && entryLine === 7) {
      this.retailQuestStates.set(1018, 4)
      void this.dispatchBeta('update-shared-quest', { questId: 'quest-1018', status: 'completed' })
      this.activeRetailDialogue = null
      await this.transitionToSubMap('Qintarra', 2030, 2007, 'Qintarra — Elven Treetop City')
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1074 && entryLine === 31 && this.activeRetailDialogue) {
      const actor = this.controller.viewModel.snapshot?.actor
      const isMaleElfOrHuman =
        actor?.gender !== 'Female' && /^(human|elf|half-elf|half elf)$/i.test(actor?.race ?? 'Human')
      this.activeRetailDialogue.nodeId = isMaleElfOrHuman ? 498 : 493
      this.scheduleSync(0)
      return
    }
    if ((scriptId === 1159 && entryLine === 5) || (scriptId === 1071 && entryLine === 17)) {
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    if (scriptId === 2873 || scriptId === 2511 || scriptId === 2510) {
      const destinations: Record<number, { tile: readonly [number, number]; areaId: number; label: string }> =
        scriptId === 2510
          ? {
              5: { tile: [101945, 40223], areaId: 50, label: 'Isle of Thanatos — Boat Landing' },
              7: { tile: [116952, 102689], areaId: 4, label: 'Caladon Docks' },
              9: { tile: [65740, 62168], areaId: 21, label: 'Tarant Docks' },
              11: { tile: [62480, 32190], areaId: 8, label: 'Ashbury Docks' },
              13: { tile: [92075, 70089], areaId: 3, label: 'Black Root Docks' },
            }
          : {
              5: { tile: [101945, 40223], areaId: 50, label: 'Isle of Thanatos — Boat Landing' },
              7: { tile: [62499, 32206], areaId: 8, label: 'Ashbury Docks' },
              9: { tile: [65756, 62183], areaId: 21, label: 'Tarant Docks' },
              11: { tile: [116968, 102703], areaId: 4, label: 'Caladon Docks' },
              13: { tile: [92094, 70104], areaId: 3, label: 'Black Root Docks' },
            }
      const dest = destinations[entryLine]
      if (dest) {
        this.activeRetailDialogue = null
        this.discoveredAreaIds.add(dest.areaId)
        this.currentOverlandAreaId = dest.areaId
        await this.transitionToSubMap('Arcanum1-024-fixed', dest.tile[0], dest.tile[1], dest.label)
        this.pushLog(`Sailed across the southern sea to ${dest.label}!`)
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 2969 && this.activeRetailDialogue) {
      if (entryLine === 2) {
        this.dialogueGlobalFlags.set(2730, 1)
        this.activeRetailDialogue.nodeId = 50
        this.applyRetailDialogueEffects('gf2730 1')
        this.scheduleSync(0)
        return
      }
      if (entryLine === 14) {
        this.dialogueGlobalFlags.set(2730, 1)
        void this.toggleWorldPortal('f1ebdf4079c4', true)
        this.activeRetailDialogue = null
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1092) {
      if (entryLine === 9 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 61
        this.scheduleSync(0)
        return
      }
      if (entryLine === 7) {
        this.activeRetailDialogue = null
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1108) {
      if (entryLine === 20 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 90
        const r90 = this.activeRetailDialogue.records.find(r => r.id === 90)
        this.activeRetailDialogue.appliedNodes.add(90)
        this.applyRetailDialogueEffects(r90?.effects)
        this.scheduleSync(0)
        return
      }
      if ((entryLine === 28 || entryLine === 35) && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 46
        this.scheduleSync(0)
        return
      }
      if (entryLine === 40 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 192
        this.scheduleSync(0)
        return
      }
      if (entryLine === 24) {
        this.discoveredAreaIds.add(14)
        this.activeRetailDialogue = null
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 2098 && this.activeRetailDialogue) {
      if (entryLine === 6 || entryLine === 9) {
        this.activeRetailDialogue.nodeId = 44
        this.scheduleSync(0)
        return
      }
      if (entryLine === 53) {
        const stake = this.dialogueGlobalVariables.get(1019) ?? 1500
        this.dialogueGlobalVariables.set(1063, (this.dialogueGlobalVariables.get(1063) ?? 0) + stake)
        this.activeRetailDialogue.nodeId = 185
        this.scheduleSync(0)
        return
      }
      if (entryLine === 56) {
        this.activeRetailDialogue.nodeId = 196
        this.scheduleSync(0)
        return
      }
      if (entryLine === 59) {
        const won = this.dialogueGlobalVariables.get(1063) ?? 0
        this.activeRetailDialogue.nodeId = won >= 15000 ? 17 : 216
        this.scheduleSync(0)
        return
      }
    }
    if ((scriptId === 1171 || scriptId === 1172) && entryLine === 2) {
      this.activeRetailDialogue = null
      if (this.retailStoryState < 20) this.retailStoryState = 20
      this.retailQuestStates.set(1051, 4)
      this.retailQuestStates.set(1028, 4)
      if (scriptId === 1171) {
        this.retailQuestStates.set(1111, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1051', status: 'completed' })
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1111', status: 'accepted' })
      } else {
        this.retailQuestStates.set(1029, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1029', status: 'accepted' })
      }
      await this.transitionToSubMap('Void', 1180, 1055, 'The Void — Arrival Island')
      this.pushLog(
        'At the Ring of Brodgar, Nasrudin invokes the Banishment ritual — reality tears open and hurls your party into the Void!',
      )
      this.scheduleSync(0)
      return
    }
    if (scriptId === 2630 && entryLine === 7) {
      const warvenId = this.activeRetailDialogue?.npcSourceId
      this.activeRetailDialogue = null
      this.dialogueGlobalFlags.set(2091, 1)
      this.dialogueGlobalFlags.set(2068, 1)
      this.dialogueGlobalFlags.set(2060, 1)
      this.retailQuestStates.set(1057, 4)
      const entities = (this.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
        .world?.entityManager?.entities
      if (entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          if ((warvenId && sp === warvenId) || sp.includes('9B69841C')) {
            rec.scriptOff = true
            ;(rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags?.add?.('Off')
            ;(rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags?.add?.('NoBlock')
            const iso = (
              rec.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
            )?.classes?.current?.sprite?.iso
            if (iso) iso.visible = false
          }
        }
      }
      this.syncStoryDrivenWorldEntities()
      this.pushLog(
        "Released from its crystalline bond, the Warven fades from the Void — and Arronax's magickal prison shell shatters!",
      )
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1116 && this.activeRetailDialogue) {
      if (entryLine === 57) {
        this.activeRetailDialogue.nodeId = 108
        this.scheduleSync(0)
        return
      }
      if (entryLine === 22 || entryLine === 30) {
        if (!this.recruitedNpcNames.has('Arronax')) {
          this.recruitedNpcNames.add('Arronax')
          this.recruitedFollowerOrders.set('Arronax', 'follow')
          this.bindRecruitedFollowerEntity('Arronax')
          this.syncFollowerPositions()
          this.pushLog('Arronax, Mage of Vengeance, has joined your party!')
        }
        if (this.retailStoryState < 22) this.retailStoryState = 22
        this.retailQuestStates.set(1111, 4)
        this.retailQuestStates.set(1030, 2)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1111', status: 'completed' })
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1030', status: 'accepted' })
        this.syncStoryDrivenWorldEntities()
        this.activeRetailDialogue.nodeId = 655
        const r655 = this.activeRetailDialogue.records.find(r => r.id === 655)
        this.activeRetailDialogue.appliedNodes.add(655)
        this.applyRetailDialogueEffects(r655?.effects)
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1105) {
      if (entryLine === 103 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 103
        this.scheduleSync(0)
        return
      }
      if ((entryLine === 24 || entryLine === 32 || entryLine === 41) && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 129
        const r129 = this.activeRetailDialogue.records.find(r => r.id === 129)
        this.activeRetailDialogue.appliedNodes.add(129)
        this.applyRetailDialogueEffects(r129?.effects)
        this.scheduleSync(0)
        return
      }
      if (entryLine === 18 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 688
        this.scheduleSync(0)
        return
      }
      if (entryLine === 51 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 557
        this.scheduleSync(0)
        return
      }
      if (entryLine === 53 && this.activeRetailDialogue) {
        this.retailQuestStates.set(1031, 2)
        this.activeRetailDialogue.nodeId = 358
        this.scheduleSync(0)
        return
      }
      if (entryLine === 55 && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = 324
        this.scheduleSync(0)
        return
      }
      if (entryLine === 68 && this.activeRetailDialogue) {
        if (!this.lootedRetailItems.some(i => i.prototypeId === 8278)) {
          this.lootedRetailItems.push({
            id: 'dlg-item-8278',
            label: 'Void Ring',
            quantity: 1,
            type: 'Armor',
            prototypeId: 8278,
          })
        }
        this.activeRetailDialogue.nodeId = 364
        this.scheduleSync(0)
        return
      }
      if (entryLine === 81) {
        const kerghanId = this.activeRetailDialogue?.npcSourceId
        this.activeRetailDialogue = null
        this.retailQuestStates.set(1030, 4)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1030', status: 'completed' })
        this.retailStoryState = 24
        this.retailXpEarned += 5000
        void this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: 5000, fateDelta: 1 })
        const entities = (this.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
          .world?.entityManager?.entities
        if (entities) {
          for (const ent of entities.values()) {
            const rec = ent as Record<string, unknown>
            const sp = String(rec.sourcePath ?? rec.id ?? '')
            if ((kerghanId && sp === kerghanId) || sp.includes('36A0BF2E')) {
              const critter = rec.critter as { deathTime?: number } | undefined
              if (critter) critter.deathTime = 1
              const base = rec.base as
                | { health?: { damage?: number }; flags?: { add?: (f: string) => void } }
                | undefined
              if (base?.health) base.health.damage = 32000
              base?.flags?.add?.('Flat')
              base?.flags?.add?.('NoBlock')
              const iso = (
                rec.visual as
                  | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
                  | undefined
              )?.classes?.current?.sprite?.iso
              if (iso) {
                iso.alpha = 0.45
                iso.angle = -78
              }
            }
          }
        }
        const usedDevice = (this.dialogueGlobalFlags.get(2674) ?? 0) === 1 || this.hasDialogueItem(5616)
        this.pushLog(
          usedDevice
            ? 'Activated The Vendigroth Device — Kerghan the Terrible is severed from Arcanum forever! (+5000 XP)'
            : "With Kryggird's Falchion, Kerghan's bond to the mortal plane is severed forever! (+5000 XP)",
        )
        this.triggerRetailEndgameEpilogue(usedDevice ? 'vendigroth-device' : 'kryggirds-falchion')
        this.scheduleSync(0)
        return
      }
      if (entryLine === 71 || entryLine === 72) {
        const combatTarget = this.activeRetailDialogue?.npcSourceId || '36A0BF2E'
        this.activeRetailDialogue = null
        if ((this.retailQuestStates.get(1030) ?? 0) < 2) {
          this.retailQuestStates.set(1030, 2)
          void this.dispatchBeta('update-shared-quest', { questId: 'quest-1030', status: 'accepted' })
        }
        this.dialogueGlobalFlags.set(2066, 1)
        this.pushLog('Kerghan the Terrible rises in necrotic fury — final battle for the fate of Arcanum!')
        void this.attackWorldEntity(combatTarget)
        this.scheduleSync(0)
        return
      }
      if (entryLine === 101) {
        this.activeRetailDialogue = null
        this.retailQuestStates.set(1031, 4)
        void this.dispatchBeta('update-shared-quest', { questId: 'quest-1031', status: 'completed' })
        this.retailStoryState = 24
        this.triggerRetailEndgameEpilogue('dark-alliance')
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1000 && this.activeRetailDialogue) {
      if (entryLine === 58) {
        this.activeRetailDialogue.nodeId = 63
        this.scheduleSync(0)
        return
      }
      if (entryLine === 60 || entryLine === 75) {
        this.applyRetailDialogueEffects('in5601')
        this.activeRetailDialogue.nodeId = 100
        const r100 = this.activeRetailDialogue.records.find(r => r.id === 100)
        this.activeRetailDialogue.appliedNodes.add(100)
        this.applyRetailDialogueEffects(r100?.effects)
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1825 && entryLine === 22) {
      this.activeRetailDialogue = null
      this.dialogueGlobalFlags.set(2368, 1)
      this.syncStoryDrivenWorldEntities()
      this.pushLog('Stopped the cruel gnome in Ashbury — the stray dog trots over gratefully!')
      await this.openRetailDialogue('dialogue/02911dog.json', 'Worthless Mutt', 75, 5, '4815E655', 6636)
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1113 && this.activeRetailDialogue) {
      if (entryLine === 8) {
        this.activeRetailDialogue = null
        this.scheduleSync(0)
        return
      }
      if (entryLine === 22) {
        this.applyRetailDialogueEffects('in5620')
        this.dialogueGlobalFlags.set(2065, 1)
        if (!this.recruitedNpcNames.has('Gorgoth')) {
          this.recruitedNpcNames.add('Gorgoth')
          this.recruitedFollowerOrders.set('Gorgoth', 'follow')
          this.bindRecruitedFollowerEntity('Gorgoth')
          this.syncFollowerPositions()
          this.pushLog('Gorgoth the Devourer has joined your party in the Void!')
        }
        const nextNode = this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 89) ? 89 : 101
        this.activeRetailDialogue.nodeId = nextNode
        this.scheduleSync(0)
        return
      }
    }
    if (scriptId === 1115 && this.activeRetailDialogue && entryLine === 10) {
      const hasTorian = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))
      const nextNode =
        hasTorian && this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 131)
          ? 131
          : this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 125)
            ? 125
            : 50
      this.activeRetailDialogue.nodeId = nextNode
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1650 && this.activeRetailDialogue && entryLine === 11) {
      const hasVirgil = this.recruitedNpcNames.has('Virgil')
      const nextNode =
        hasVirgil && this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 121)
          ? 121
          : this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 103)
            ? 103
            : 143
      this.activeRetailDialogue.nodeId = nextNode
      this.scheduleSync(0)
      return
    }
    if (scriptId === 2834 && this.activeRetailDialogue && entryLine === 11) {
      this.activeRetailDialogue.nodeId = this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 127)
        ? 127
        : 36
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1649 && this.activeRetailDialogue && (entryLine === 16 || entryLine === 22 || entryLine === 28)) {
      if (!this.recruitedNpcNames.has("Z'an Al'urin")) {
        this.recruitedNpcNames.add("Z'an Al'urin")
        this.recruitedFollowerOrders.set("Z'an Al'urin", 'follow')
        this.bindRecruitedFollowerEntity("Z'an Al'urin")
        this.syncFollowerPositions()
        this.pushLog("Z'an Al'urin has joined your party!")
      }
      this.activeRetailDialogue.nodeId = this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 198)
        ? 198
        : 202
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1661 && this.activeRetailDialogue && (entryLine === 13 || entryLine === 25)) {
      if (!this.recruitedNpcNames.has('Torian Kel')) {
        this.recruitedNpcNames.add('Torian Kel')
        this.recruitedFollowerOrders.set('Torian Kel', 'follow')
        this.bindRecruitedFollowerEntity('Torian Kel')
        this.syncFollowerPositions()
        this.pushLog('Torian Kel, Champion of the Derian-Ka, has joined your party!')
      }
      this.activeRetailDialogue.nodeId = this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 186)
        ? 186
        : 264
      this.scheduleSync(0)
      return
    }
    if (scriptId === 1358 && this.activeRetailDialogue && (entryLine === 18 || entryLine === 36)) {
      if (!this.recruitedNpcNames.has('Geoffrey Tarrelond-Ashe')) {
        this.recruitedNpcNames.add('Geoffrey Tarrelond-Ashe')
        this.recruitedFollowerOrders.set('Geoffrey Tarrelond-Ashe', 'follow')
        this.bindRecruitedFollowerEntity('Geoffrey Tarrelond-Ashe')
        this.syncFollowerPositions()
        this.pushLog('Geoffrey Tarrelond-Ashe has joined your party!')
      }
      this.activeRetailDialogue.nodeId = this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 81)
        ? 81
        : 85
      this.scheduleSync(0)
      return
    }
    if (!this.retailScriptIndex) {
      this.retailScriptIndex = new Map()
      try {
        const idxRes = await fetch('asset://scripts/script-index.json')
        if (idxRes.ok) {
          const rows = (await idxRes.json()) as { originalId?: number; editableSource?: string }[]
          if (Array.isArray(rows)) {
            for (const row of rows) {
              if (typeof row.originalId === 'number' && typeof row.editableSource === 'string') {
                this.retailScriptIndex.set(row.originalId, row.editableSource)
              }
            }
          }
        }
      } catch {}
    }
    const scriptPath = this.retailScriptIndex.get(scriptId)
    if (!scriptPath) {
      this.activeRetailDialogue = null
      this.scheduleSync(0)
      return
    }
    try {
      const res = await fetch(`asset://${scriptPath}`)
      if (!res.ok) {
        this.activeRetailDialogue = null
        this.scheduleSync(0)
        return
      }
      const src = await res.text()
      const entryMap = new Map<number, string>()
      const fnBlocks = new Map<string, { line: number; body: string }>()
      const fnRe = /\/\/ Original entry line(\d+)\.\s*function\s+([A-Za-z0-9_]+)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g
      let m: RegExpExecArray | null
      while ((m = fnRe.exec(src)) !== null) {
        const lineNo = Number(m[1])
        const fnName = m[2]!
        const body = m[3]!
        entryMap.set(lineNo, fnName)
        fnBlocks.set(fnName, { line: lineNo, body })
      }
      const intel = this.controller.viewModel.snapshot?.actor.attributes?.intelligence ?? 8
      let curFn = entryMap.get(entryLine)
      let nextDialogNode: number | null = null
      let sawRunAway = false
      for (let step = 0; step < 24 && curFn; step++) {
        const blk = fnBlocks.get(curFn)
        if (!blk) break
        const gfM = /ctx\.game\.actions\.setGlobalFlag\((\d+),\s*(\d+)\)/.exec(blk.body)
        if (gfM) this.dialogueGlobalFlags.set(Number(gfM[1]), Number(gfM[2]))
        const dlgM = /ctx\.game\.actions\.dialog\((\d+)\)/.exec(blk.body)
        if (dlgM) {
          nextDialogNode = Number(dlgM[1])
          break
        }
        if (blk.body.includes('actionRunTo') || blk.body.includes('setDayStandpoint')) {
          sawRunAway = true
        }
        if (blk.body.includes('return flow.skipDefault()') || blk.body.includes('return flow.runDefault()')) {
          break
        }
        if (blk.body.includes('ctx.game.conditions.le(')) {
          const jumps = [...blk.body.matchAll(/flow\.jump\(([A-Za-z0-9_]+)\)/g)].map(j => j[1]!)
          const leThrM = /ctx\.game\.conditions\.le\([^,]+,\s*(-?\d+)\)/.exec(blk.body)
          const thr = leThrM ? Number(leThrM[1]) : 4
          curFn = intel <= thr ? jumps[0] : (jumps[1] ?? jumps[0])
          continue
        }
        const jumpM = /flow\.jump\(([A-Za-z0-9_]+)\)/.exec(blk.body)
        if (jumpM) {
          curFn = jumpM[1]!
          continue
        }
        curFn = entryMap.get(blk.line + 1)
      }
      if (sawRunAway && this.activeRetailDialogue?.npcSourceId) {
        const entities = (
          this.client as unknown as {
            world?: { entityManager?: { entities?: Map<string, unknown> } }
            map?: {
              getSectorFromLocation?: (loc: unknown) => {
                getTileFromLocation?: (loc: unknown) => unknown
                removeEntityFromTile?: (tile: unknown, ent: unknown) => void
              } | null
            }
          }
        ).world?.entityManager?.entities
        const cMap = (
          this.client as unknown as {
            map?: {
              getSectorFromLocation?: (loc: unknown) => {
                getTileFromLocation?: (loc: unknown) => unknown
                removeEntityFromTile?: (tile: unknown, ent: unknown) => void
              } | null
            }
          }
        ).map
        if (entities) {
          for (const ent of entities.values()) {
            const rec = ent as Record<string, unknown>
            const sp = String(rec.sourcePath ?? '')
            if (
              sp === this.activeRetailDialogue.npcSourceId ||
              (scriptId === 1041 && (sp.includes('326EEB5C') || sp.includes('326EEB53') || sp.includes('326EEB59')))
            ) {
              const b = rec.base as { location?: unknown; flags?: { add?: (f: string) => void } } | undefined
              b?.flags?.add?.('Off')
              b?.flags?.add?.('NoBlock')
              if (b?.location && cMap?.getSectorFromLocation) {
                const sec = cMap.getSectorFromLocation(b.location)
                const tile = sec?.getTileFromLocation?.(b.location)
                if (tile) sec?.removeEntityFromTile?.(tile, rec)
              }
              const spr = (
                rec.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
              )?.classes?.current?.sprite
              if (spr?.iso) spr.iso.visible = false
            }
          }
        }
      }
      if (nextDialogNode && this.activeRetailDialogue) {
        this.activeRetailDialogue.nodeId = nextDialogNode
      } else {
        this.activeRetailDialogue = null
      }
    } catch {
      this.activeRetailDialogue = null
    }
    this.scheduleSync(0)
  }

  private openRetailDialogue(
    dlgPath: string,
    npcName: string,
    reaction = 63,
    level = 1,
    npcSourceId?: string,
    npcNameIndex?: number | null,
  ): Promise<boolean> {
    if (typeof fetch !== 'function') return Promise.resolve(false)
    return fetch(`asset://${dlgPath}`)
      .then(res => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        const doc = raw as { records?: unknown[] } | null
        if (this.disposed || !doc || !Array.isArray(doc.records)) return false
        const records = doc.records.filter(
          (
            r,
          ): r is {
            id: number
            kind: 'npc' | 'pc'
            text: string
            femaleText?: string
            iq: number
            target: number
            conditions?: string
            effects?: string
          } => {
            if (!r || typeof r !== 'object') return false
            const rec = r as Record<string, unknown>
            return (
              typeof rec.id === 'number' && (rec.kind === 'npc' || rec.kind === 'pc') && typeof rec.text === 'string'
            )
          },
        )
        const firstNpc = records.find(r => r.kind === 'npc')
        if (!firstNpc) return false
        const metBefore = this.metDialoguePaths.has(dlgPath)
        this.metDialoguePaths.add(dlgPath)
        let entryNode = firstNpc
        if (
          dlgPath.includes('01046magnus') &&
          [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('magnus'))
        ) {
          entryNode = records.find(r => r.kind === 'npc' && r.id === 400) ?? firstNpc
        } else if (dlgPath.includes('01060captbatesguard')) {
          if (this.retailStoryState <= 1 && (this.dialogueGlobalFlags.get(1024) ?? 0) === 0) {
            entryNode = records.find(r => r.kind === 'npc' && r.id === 390) ?? firstNpc
          } else {
            entryNode = records.find(r => r.kind === 'npc' && r.id === 1) ?? firstNpc
          }
        } else if (dlgPath.includes('01047gilbertbatesdialogue')) {
          const targetId = metBefore
            ? 490
            : (this.retailQuestStates.get(1040) ?? 0) === 4
              ? 1
              : (this.dialogueGlobalFlags.get(1007) ?? 0) === 1 || (this.dialogueGlobalFlags.get(1010) ?? 0) === 1
                ? 320
                : 250
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01061edward_teach')) {
          const targetId =
            (this.dialogueGlobalFlags.get(1030) ?? 0) === 1
              ? 504
              : (this.dialogueGlobalFlags.get(1031) ?? 0) === 1
                ? 483
                : (this.dialogueGlobalFlags.get(1029) ?? 0) === 1
                  ? 475
                  : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01076myrthdialogue')) {
          const targetId = metBefore ? 24 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01073silver_lady')) {
          const targetId = (this.dialogueGlobalFlags.get(1098) ?? 0) === 1 ? 97 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01074raven')) {
          const targetId = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('raven')) ? 1040 : 50
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('02873pcboatdialog')) {
          const ownsBoat =
            (this.dialogueGlobalFlags.get(2473) ?? 0) === 1 ||
            (this.dialogueGlobalFlags.get(2670) ?? 0) === 1 ||
            (this.dialogueGlobalFlags.get(2550) ?? 0) === 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === (ownsBoat ? 5 : 1)) ?? firstNpc
        } else if (dlgPath.includes('02511thanatos_ship_wheel_teleports')) {
          entryNode = records.find(r => r.kind === 'npc' && r.id === 5) ?? firstNpc
        } else if (dlgPath.includes('02510petes_ship_wheel_teleports')) {
          const ownsPeteBoat = (this.dialogueGlobalFlags.get(2550) ?? 0) === 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === (ownsPeteBoat ? 5 : 1)) ?? firstNpc
        } else if (dlgPath.includes('02098killian_drake')) {
          const targetId = metBefore ? 330 : 241
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01163ed_teach2')) {
          const targetId = (this.dialogueGlobalFlags.get(2473) ?? 0) === 1 ? 146 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01092kanhua')) {
          const targetId = (this.dialogueGlobalFlags.get(2039) ?? 0) === 1 ? 323 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01108nasrudin')) {
          const targetId =
            (this.dialogueGlobalFlags.get(2039) ?? 0) === 1
              ? 690
              : (this.retailQuestStates.get(1051) ?? 0) === 2
                ? (this.dialogueGlobalFlags.get(2027) ?? 0) === 1
                  ? 565
                  : 559
                : (this.retailQuestStates.get(1053) ?? 0) === 2
                  ? 540
                  : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01921pelojian')) {
          const awakened =
            (this.retailQuestStates.get(1139) ?? 0) >= 2 ||
            (this.dialogueGlobalFlags.get(2552) ?? 0) === 1 ||
            this.hasDialogueItem(2848)
          const targetId = (this.dialogueGlobalFlags.get(2553) ?? 0) === 1 ? 52 : awakened ? 1 : 52
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('02630warven')) {
          const lf1 = this.dialogueLocalFlags.get(dlgPath)?.get(1) ?? 0
          const targetId = lf1 === 1 ? 50 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01116arronax')) {
          const freed =
            (this.dialogueGlobalFlags.get(2068) ?? 0) === 1 || (this.dialogueGlobalFlags.get(2091) ?? 0) === 1
          const lf19 = this.dialogueLocalFlags.get(dlgPath)?.get(19) ?? 0
          const targetId = this.recruitedNpcNames.has('Arronax')
            ? 760
            : freed
              ? lf19 === 1
                ? 671
                : metBefore
                  ? 750
                  : 600
              : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01105kerghan')) {
          const targetId = (this.retailQuestStates.get(1031) ?? 0) >= 2 ? 395 : metBefore ? 495 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01000praetor')) {
          const targetId = metBefore ? 93 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01009mayor_blackroot')) {
          const targetId =
            metBefore && (this.retailQuestStates.get(1005) ?? 0) === 0 && (this.retailQuestStates.get(1000) ?? 0) === 2
              ? 30
              : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01653torian_kel_skeleton')) {
          const targetId = this.hasDialogueItem(3619) ? 24 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01661torian_kel')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))
          const targetId = inParty ? 264 : metBefore ? 21 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('02911dog')) {
          const inParty = [...this.recruitedNpcNames].some(
            n => n.toLowerCase().includes('mutt') || n.toLowerCase().includes('dog'),
          )
          const targetId = inParty ? 20 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('02886jayna')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('jayna'))
          const targetId = inParty ? 210 : metBefore ? 289 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01013dante')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('dante'))
          const targetId = inParty ? 220 : metBefore ? 255 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01358geoffrey')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('geoffrey'))
          const targetId = inParty ? 85 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01650vollinger')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('vollinger'))
          const targetId = inParty ? 260 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('02834sebastian')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('sebastian'))
          const targetId = inParty ? 36 : metBefore ? 371 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01677franklin')) {
          const inParty = [...this.recruitedNpcNames].some(
            n => n.toLowerCase().includes('franklin') || n.toLowerCase().includes('payne'),
          )
          const targetId = inParty ? 409 : metBefore ? 404 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01649zan')) {
          const inParty = [...this.recruitedNpcNames].some(
            n => n.toLowerCase().includes('zan') || n.toLowerCase().includes("z'an"),
          )
          const targetId = inParty ? 202 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01113gorgoth')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('gorgoth'))
          const targetId = inParty ? 101 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01114kraka')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('kraka'))
          const targetId = inParty ? 260 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        } else if (dlgPath.includes('01115bane')) {
          const inParty = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('bane'))
          const targetId = inParty ? 320 : 1
          entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
        }
        this.activeRetailDialogue = {
          dlgPath,
          npcName,
          ...(npcSourceId ? { npcSourceId } : {}),
          ...(npcNameIndex !== undefined ? { npcNameIndex } : {}),
          metBefore,
          reaction,
          level,
          records,
          appliedNodes: new Set(),
          nodeId: entryNode.id,
        }
        this.activeRetailDialogue.appliedNodes.add(entryNode.id)
        this.applyRetailDialogueEffects(entryNode.effects)
        if (metBefore && this.activeRetailDialogue) {
          const preview = this.resolveRetailDialogueNode()
          if (preview && preview.options.length === 0) {
            this.activeRetailDialogue = { ...this.activeRetailDialogue, metBefore: false }
          }
        }
        this.activeBottomDrum = 'dialogPanel'
        this.showMessageLogInDrum = false
        this.scheduleSync(0)
        return true
      })
      .catch(() => false)
  }

  private maybeTriggerCrashSiteOpeningDialogue(): void {
    const snap = this.controller.viewModel.snapshot as
      | { mapId?: string; actor?: { location?: readonly [number, number] } }
      | null
      | undefined
    const clientMap = (this.client as unknown as { map?: { id?: string; name?: string } }).map
    const mapName = snap?.mapId || clientMap?.id || clientMap?.name || ''
    if (mapName) this.ensureMapDialogueBindings(mapName)
    if (this.openingVirgilTriggered || this.disposed || this.activeWindow !== 'none') return
    if (mapName !== 'Arcanum1-024-fixed') return
    const snapLoc = snap?.actor?.location
    if (snapLoc && (snapLoc[0] !== 0 || snapLoc[1] !== 0) && Math.hypot(snapLoc[0] - 82590, snapLoc[1] - 92956) > 40)
      return
    this.hideCrashSitePregenTemplates()
    if (!this.lootedRetailItems.some(i => i.prototypeId === 2804)) {
      this.lootedRetailItems.push({
        id: 'quest-strange-ring-2804',
        label: 'Strange Silver Ring',
        quantity: 1,
        type: 'Armor',
        prototypeId: 2804,
      })
    }
    this.openingVirgilTriggered = true
    void this.openRetailDialogue('dialogue/01324virgil.json', 'Virgil', 63, 1, '63CD9DA0')
  }

  private hideCrashSitePregenTemplates(): void {
    const entities = (
      this.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } }; player?: unknown }
    ).world?.entityManager?.entities
    if (!entities || typeof entities.values !== 'function') return
    for (const ent of entities.values()) {
      if (!ent || ent === this.client.player) continue
      const rec = ent as {
        scriptOff?: boolean
        base?: { type?: string; flags?: { add?: (f: string) => void } }
        critter?: { descUnknown?: number; deathTime?: number }
        container?: { visible?: boolean }
        sprite?: { visible?: boolean }
        displayObject?: { visible?: boolean }
      }
      const descId = rec.critter?.descUnknown ?? 0
      if (rec.base?.type === 'Npc' && descId >= 30294 && descId <= 30306 && (rec.critter?.deathTime ?? 0) === 0) {
        rec.scriptOff = true
        rec.base.flags?.add?.('Off')
        const iso = (rec as { visual?: { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } })
          .visual?.classes?.current?.sprite?.iso
        if (iso) iso.visible = false
      }
    }
  }

  private evaluateRetailDialogueConditions(
    condStr: string | undefined,
    dlg: NonNullable<AuthoritativeGuiBridge['activeRetailDialogue']>,
  ): boolean {
    if (!condStr || !condStr.trim()) return true
    const actor = this.controller.viewModel.snapshot?.actor
    const attrVal = (key: string, fallback = 8) =>
      ((actor?.attributes as Record<string, number | undefined> | undefined)?.[key] ?? fallback) +
      (this.allocatedAttributeBonuses.get(key) ?? 0)
    const charisma = attrVal('charisma', 8) + (dlg.reaction >= 70 ? 2 : 0)
    const gold = actor?.gold ?? 0
    const localMap = this.dialogueLocalFlags.get(dlg.dlgPath)
    const clauses = condStr
      .split(',')
      .map(c => c.trim())
      .filter(Boolean)
    for (const clause of clauses) {
      const meM = /^me\s+(\d+)$/i.exec(clause)
      if (meM) {
        const want = Number(meM[1]) === 1
        if (dlg.metBefore !== want) return false
        continue
      }
      const reM = /^re\s*(-?\d+)$/i.exec(clause)
      if (reM) {
        const thr = Number(reM[1])
        if (thr > 0 && dlg.reaction < thr) return false
        if (thr < 0 && dlg.reaction > -thr) return false
        continue
      }
      const gfM = /^gf\s*(\d+)\s+(\d+)$/i.exec(clause)
      if (gfM) {
        if ((this.dialogueGlobalFlags.get(Number(gfM[1])) ?? 0) !== Number(gfM[2])) return false
        continue
      }
      const gvM = /^gv\s*(\d+)\s+(-?\d+)$/i.exec(clause)
      if (gvM) {
        if ((this.dialogueGlobalVariables.get(Number(gvM[1])) ?? 0) !== Number(gvM[2])) return false
        continue
      }
      const lfM = /^(?:lf|lc)\s*(\d+)\s+(\d+)$/i.exec(clause)
      if (lfM) {
        const keyOffset = clause.toLowerCase().startsWith('lc') ? 1000 : 0
        if ((localMap?.get(keyOffset + Number(lfM[1])) ?? 0) !== Number(lfM[2])) return false
        continue
      }
      const ssM = /^ss\s*(-?\d+)$/i.exec(clause)
      if (ssM) {
        const thr = Number(ssM[1])
        if (thr < 0 && this.retailStoryState > -thr) return false
        if (thr >= 0 && this.retailStoryState < thr) return false
        continue
      }
      const quM = /^(?:qu|qb|qa)\s*(\d+)\s+(-?\d+)$/i.exec(clause)
      if (quM) {
        const qId = Number(quM[1])
        const want = Number(quM[2])
        const cur = this.retailQuestStates.get(qId) ?? 0
        const op = clause.slice(0, 2).toLowerCase()
        if (op === 'qb') {
          if (want >= 0 && cur > want) return false
        } else if (op === 'qa') {
          if (cur < want) return false
        } else if (cur !== want) {
          return false
        }
        continue
      }
      const paM = /^pa\s*(-?\d+)$/i.exec(clause)
      if (paM) {
        const rawCode = Number(paM[1])
        const absCode = Math.abs(rawCode)
        const comps = this.latestCompanions?.companions ?? []
        const inParty =
          absCode === 6409
            ? this.recruitedNpcNames.has('Virgil') || comps.some(c => c.label.toLowerCase().includes('virgil'))
            : absCode === 6612
              ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('sogg')) ||
                comps.some(c => c.label.toLowerCase().includes('sogg'))
              : absCode === 6411
                ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('magnus')) ||
                  comps.some(c => c.label.toLowerCase().includes('magnus'))
                : absCode === 6410
                  ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('thorvald')) ||
                    comps.some(c => c.label.toLowerCase().includes('thorvald'))
                  : absCode === 6616
                    ? [...this.recruitedNpcNames].some(
                        n => n.toLowerCase().includes('torian') || n.toLowerCase().includes('chukka'),
                      ) ||
                      comps.some(
                        c => c.label.toLowerCase().includes('torian') || c.label.toLowerCase().includes('chukka'),
                      )
                    : absCode === 6426
                      ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('raven')) ||
                        comps.some(c => c.label.toLowerCase().includes('raven'))
                      : absCode === 6412 || absCode === 6557
                        ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('loghaire')) ||
                          comps.some(c => c.label.toLowerCase().includes('loghaire'))
                        : absCode === 6436
                          ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('arronax')) ||
                            comps.some(c => c.label.toLowerCase().includes('arronax'))
                          : absCode === 6577
                            ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('geoffrey')) ||
                              comps.some(c => c.label.toLowerCase().includes('geoffrey'))
                            : absCode === 6613
                              ? [...this.recruitedNpcNames].some(
                                  n => n.toLowerCase().includes('zan') || n.toLowerCase().includes("z'an"),
                                ) || comps.some(c => c.label.toLowerCase().includes('zan'))
                              : absCode === 6449
                                ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('bane'))
                                : absCode === 6550
                                  ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('gorgoth'))
                                  : absCode === 6551
                                    ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('kraka'))
                                    : absCode === 6708
                                      ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('jayna'))
                                      : absCode === 6408
                                        ? [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('dante'))
                                        : absCode === 6636
                                          ? [...this.recruitedNpcNames].some(
                                              n => n.toLowerCase().includes('mutt') || n.toLowerCase().includes('dog'),
                                            )
                                          : absCode === 6614
                                            ? [...this.recruitedNpcNames].some(n =>
                                                n.toLowerCase().includes('vollinger'),
                                              )
                                            : absCode === 6650
                                              ? [...this.recruitedNpcNames].some(n =>
                                                  n.toLowerCase().includes('sebastian'),
                                                )
                                              : absCode === 6617
                                                ? [...this.recruitedNpcNames].some(
                                                    n =>
                                                      n.toLowerCase().includes('franklin') ||
                                                      n.toLowerCase().includes('payne'),
                                                  )
                                                : false
        if (rawCode > 0 && !inParty) return false
        if (rawCode < 0 && inParty) return false
        continue
      }
      const waM = /^wa\s*(-?\d+)$/i.exec(clause)
      if (waM) {
        const rawWa = Number(waM[1])
        const isWaiting = [...this.recruitedFollowerOrders.values()].some(o => o === 'wait')
        if (rawWa > 0 && !isWaiting) return false
        if (rawWa < 0 && isWaiting) return false
        continue
      }
      const taM = /^ta\s*(-?\d+)$/i.exec(clause)
      if (taM) {
        const thr = Number(taM[1])
        const techApt =
          ((actor as { techAptitude?: number; magickAptitude?: number } | undefined)?.techAptitude ?? 0) -
          ((actor as { magickAptitude?: number } | undefined)?.magickAptitude ?? 0)
        if (thr > 0 && techApt < thr) return false
        if (thr < 0 && techApt > -thr) return false
        continue
      }
      const maM = /^ma\s*(-?\d+)$/i.exec(clause)
      if (maM) {
        const thr = Number(maM[1])
        const magApt =
          ((actor as { magickAptitude?: number; techAptitude?: number } | undefined)?.magickAptitude ?? 0) -
          ((actor as { techAptitude?: number } | undefined)?.techAptitude ?? 0)
        if (thr > 0 && magApt < thr) return false
        if (thr < 0 && magApt > -thr) return false
        continue
      }
      const rpM = /^rp\s*(-?\d+)$/i.exec(clause)
      if (rpM) {
        const rawRp = Number(rpM[1])
        const absRp = Math.abs(rawRp)
        const hasRep = (this.dialogueGlobalFlags.get(3000 + absRp) ?? 0) === 1
        if (rawRp > 0 && !hasRep) return false
        if (rawRp < 0 && hasRep) return false
        continue
      }
      const raM = /^ra\s*(-?\d+)$/i.exec(clause)
      if (raM) {
        const rawRace = Number(raM[1])
        const absRace = Math.abs(rawRace)
        const raceName = (actor?.race ?? 'Human').toLowerCase()
        const raceCode = raceName.includes('dwarf')
          ? 2
          : raceName.includes('half-elf') || raceName.includes('half elf')
            ? 4
            : raceName.includes('elf')
              ? 3
              : raceName.includes('gnome')
                ? 5
                : raceName.includes('halfling')
                  ? 6
                  : raceName.includes('half-orc') || raceName.includes('half orc')
                    ? 7
                    : raceName.includes('ogre')
                      ? 8
                      : 1
        if (rawRace > 0 && raceCode !== absRace) return false
        if (rawRace < 0 && raceCode === absRace) return false
        continue
      }
      const psM = /^ps\s*(-?\d+)$/i.exec(clause)
      if (psM) {
        const thr = Number(psM[1])
        const snapRanks = (actor?.skills as Record<string, { ranks?: number }> | undefined)?.persuasion?.ranks ?? 0
        const effPs =
          Math.max(this.persuasionQuarterRanks, snapRanks * 4) + Math.max(0, Math.floor((charisma - 8) / 2)) * 2
        if (thr > 0 && effPs < thr) return false
        if (thr < 0 && effPs > -thr) return false
        continue
      }
      const haM = /^ha\s*(-?\d+)$/i.exec(clause)
      if (haM) {
        const thr = Number(haM[1])
        const snapRanks = (actor?.skills as Record<string, { ranks?: number }> | undefined)?.haggle?.ranks ?? 0
        const effHa = snapRanks * 4 + Math.max(0, Math.floor((charisma - 8) / 2)) * 2
        if (thr > 0 && effHa < thr) return false
        if (thr < 0 && effHa > -thr) return false
        continue
      }
      const inM = /^in\s*(-?\d+)$/i.exec(clause)
      if (inM) {
        const rawIn = Number(inM[1])
        const hasIt = this.hasDialogueItem(Math.abs(rawIn))
        if (rawIn > 0 && !hasIt) return false
        if (rawIn < 0 && hasIt) return false
        continue
      }
      const niM = /^ni\s*(\d+)$/i.exec(clause)
      if (niM) {
        if (this.hasDialogueItem(Number(niM[1]))) return false
        continue
      }
      const chM = /^ch\s*(-?\d+)$/i.exec(clause)
      if (chM) {
        const thr = Number(chM[1])
        if (thr > 0 && charisma < thr) return false
        if (thr < 0 && charisma > -thr) return false
        continue
      }
      const statM = /^(st|dx|cn|be|iq|wp|pe)\s*(-?\d+)$/i.exec(clause)
      if (statM) {
        const keyMap: Record<string, string> = {
          st: 'strength',
          dx: 'dexterity',
          cn: 'constitution',
          be: 'beauty',
          iq: 'intelligence',
          wp: 'willpower',
          pe: 'perception',
        }
        const curStat = attrVal(keyMap[statM[1]!.toLowerCase()] ?? 'intelligence', 8)
        const thr = Number(statM[2])
        if (thr > 0 && curStat < thr) return false
        if (thr < 0 && curStat > -thr) return false
        continue
      }
      const ruM = /^ru\s*(-?\d+)$/i.exec(clause)
      if (ruM) {
        const rawRumor = Number(ruM[1])
        const hasRumor = this.knownRumorIds.has(Math.abs(rawRumor))
        if (rawRumor > 0 && !hasRumor) return false
        if (rawRumor < 0 && hasRumor) return false
        continue
      }
      const goldM = /^\$\$\s*(-?\d+)$/.exec(clause)
      if (goldM) {
        const thr = Number(goldM[1])
        if (thr > 0 && gold < thr) return false
        if (thr < 0 && gold > -thr) return false
        continue
      }
      const naM = /^na\s*(-?\d+)$/i.exec(clause)
      if (naM) {
        const thr = Number(naM[1])
        const align = (actor as { alignment?: number } | undefined)?.alignment ?? 10
        if (align > thr) return false
        continue
      }
      const alM = /^al\s*(-?\d+)$/i.exec(clause)
      if (alM) {
        const thr = Number(alM[1])
        const align = (actor as { alignment?: number } | undefined)?.alignment ?? 10
        if (thr >= 0 && align < thr) return false
        if (thr < 0 && align > thr) return false
        continue
      }
      const arM = /^(?:ar|ia)\s*(-?\d+)$/i.exec(clause)
      if (arM) {
        const rawArea = Number(arM[1])
        const known = this.discoveredAreaIds.has(Math.abs(rawArea))
        if (rawArea > 0 && !known) return false
        if (rawArea < 0 && known) return false
        continue
      }
      const trM = /^tr\s*(\d+)\s+(-?\d+)$/i.exec(clause)
      if (trM) {
        const skillIdx = Number(trM[1])
        const wantTier = Number(trM[2])
        const skMeta = TROIKA_SKILL_BY_INDEX[skillIdx]
        const curTier = skMeta
          ? this.getEffectiveSkillState(skMeta.id).tierNum
          : (skillIdx === 8 || skillIdx === 9 || skillIdx === 11) && this.persuasionQuarterRanks >= 12
            ? 3
            : 0
        if (wantTier > 0 && curTier < wantTier) return false
        if (wantTier < 0 && curTier > -wantTier) return false
        continue
      }
    }
    return true
  }

  private resolveRetailDialogueNode(): {
    readonly npcName: string
    readonly reaction: number
    readonly level: number
    readonly npcText: string
    readonly options: readonly {
      readonly id: number
      readonly text: string
      readonly target: number
      readonly effects?: string
      readonly barter?: boolean
    }[]
  } | null {
    const dlg = this.activeRetailDialogue
    if (!dlg) return null
    const idx = dlg.records.findIndex(r => r.id === dlg.nodeId && r.kind === 'npc')
    if (idx < 0) return null
    const npcRec = dlg.records[idx]!
    if (!dlg.appliedNodes.has(npcRec.id)) {
      dlg.appliedNodes.add(npcRec.id)
      this.applyRetailDialogueEffects(npcRec.effects)
      if (!this.activeRetailDialogue) return null
    }
    const actor = this.controller.viewModel.snapshot?.actor
    const isFemale = actor?.gender === 'Female'
    const intel = (actor?.attributes?.intelligence ?? 8) + (this.allocatedAttributeBonuses.get('intelligence') ?? 0)
    const rawNpcText = (isFemale && npcRec.femaleText ? npcRec.femaleText : npcRec.text).trim()
    const greetDispatch = /^G:\s*(.+)$/i.exec(rawNpcText)
    if (greetDispatch && /\d+\s+(?:fl\s+)?\d+/i.test(greetDispatch[1]!)) {
      const pairs = greetDispatch[1]!
        .split(',')
        .map(part => {
          const m = /^(\d+)\s+(?:(fl)\s+)?(\d+)$/i.exec(part.trim())
          return { key: m ? Number(m[1]) : 0, isFloat: Boolean(m?.[2]), target: m ? Number(m[3]) : 0 }
        })
        .filter(p => p.key > 0 && p.target > 0)
      if (pairs.length > 0) {
        const raceLower = (actor?.race ?? 'Human').toLowerCase()
        const raceCode = raceLower.includes('dwarf')
          ? 2
          : raceLower.includes('half-elf') || raceLower.includes('half elf')
            ? 4
            : raceLower.includes('elf')
              ? 3
              : raceLower.includes('gnome')
                ? 5
                : raceLower.includes('halfling')
                  ? 6
                  : raceLower.includes('half-orc') || raceLower.includes('half orc')
                    ? 7
                    : raceLower.includes('ogre')
                      ? 8
                      : 1
        const wearingMolocheanAmulet = [...this.localEquippedSlots.values()].some(
          it =>
            it.prototypeId === 8179 ||
            it.prototypeId === 2807 ||
            it.label.toLowerCase().includes('molochean') ||
            it.id.includes('78AC971E') ||
            it.id.includes('3869B340'),
        )
        const preferKey = dlg.dlgPath.includes('01087mingorad') && wearingMolocheanAmulet ? 9 : raceCode
        const nonFloatPairs = pairs.filter(p => !p.isFloat)
        const chosen =
          nonFloatPairs.find(p => p.key === preferKey) ??
          nonFloatPairs.find(p => p.key === raceCode) ??
          nonFloatPairs.find(p => p.key === 9) ??
          nonFloatPairs.find(p => p.key === 1) ??
          pairs[0]!
        if (chosen.target !== dlg.nodeId && dlg.records.some(r => r.kind === 'npc' && r.id === chosen.target)) {
          dlg.nodeId = chosen.target
          return this.resolveRetailDialogueNode()
        }
      }
    }
    const npcText = (
      /^G:?$/i.test(rawNpcText)
        ? dlg.reaction >= 60
          ? 'Good day to you, traveler. What can I do for you?'
          : dlg.reaction < 40
            ? 'What do you want?'
            : 'Greetings. Can I help you with something?'
        : rawNpcText
    ).replace(/@pcname@/gi, this.heroIdentity.name)
    const resolveDynamicQuestRecord = (
      startRec: { id: number; text: string; target: number; effects?: string },
      depth = 0,
    ): { id: number; text: string; target: number; effects?: string } | null => {
      if (depth > 6) return null
      const qMatch = /^Q:\s*(\d+)$/i.exec(startRec.text.trim())
      if (!qMatch) return startRec
      const qId = Number(qMatch[1])
      let qState = this.retailQuestStates.get(qId) ?? 0
      if (qState === 2 && qId === 1000 && this.hasDialogueItem(5601)) {
        qState = 3
        this.retailQuestStates.set(1000, 3)
      }
      const baseId =
        startRec.id >= 301 && startRec.id <= 396 && (startRec.id - 300) % 8 === 0
          ? startRec.id
          : 300 + (Math.max(1, startRec.target || 1) - 1) * 8
      const lowIq = intel < 5
      const slotOffset =
        qState <= 0
          ? lowIq
            ? 2
            : 1
          : qState === 1
            ? lowIq
              ? 4
              : 3
            : qState === 2
              ? 5
              : qState === 3
                ? lowIq
                  ? 7
                  : 6
                : 8
      const cand = dlg.records.find(r => r.kind === 'pc' && r.id === baseId + slotOffset)
      if (!cand) return null
      if (!this.evaluateRetailDialogueConditions(cand.conditions, dlg)) return null
      if (/^Q:\s*\d+$/i.test(cand.text.trim())) {
        return resolveDynamicQuestRecord(cand, depth + 1)
      }
      return cand
    }
    const options: { id: number; text: string; target: number; effects?: string; barter?: boolean }[] = []
    const seenText = new Set<string>()
    for (let i = idx + 1; i < dlg.records.length; i++) {
      const baseRec = dlg.records[i]!
      if (baseRec.kind === 'npc') break
      if (baseRec.iq > 0 && intel < baseRec.iq) continue
      if (baseRec.iq < 0 && intel >= -baseRec.iq) continue
      if (!this.evaluateRetailDialogueConditions(baseRec.conditions, dlg)) continue
      const rec = /^Q:\s*\d+$/i.test(baseRec.text.trim()) ? resolveDynamicQuestRecord(baseRec) : baseRec
      if (!rec) continue
      const rawOptText = rec.text.trim().replace(/@pcname@/gi, this.heroIdentity.name)
      const trainerMacro = /^T:\s*([\d,\s]+)$/i.exec(rawOptText)
      if (trainerMacro) {
        const listedIndices = trainerMacro[1]!
          .split(',')
          .map(part => Number(part.trim()))
          .filter(n => Number.isInteger(n) && n >= 0 && n < TROIKA_SKILL_BY_INDEX.length)
        for (const skIdx of listedIndices) {
          const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]!
          const skState = this.getEffectiveSkillState(skMeta.id)
          if (skState.tierNum >= 1) continue
          const trainLine =
            intel < 5
              ? `Me learn ${skMeta.label}? (100 gold)`
              : `Can you train me as an Apprentice in ${skMeta.label}? (100 gold)`
          if (seenText.has(trainLine)) continue
          seenText.add(trainLine)
          const combinedEffects = [rec.effects, `at${skIdx}`].filter(Boolean).join(', ')
          options.push({
            id: rec.id * 100 + skIdx,
            text: trainLine,
            target: rec.target,
            effects: combinedEffects,
          })
        }
        continue
      }
      const isBarter = /^B:?$/i.test(rawOptText)
      const text = /^E:?$/i.test(rawOptText)
        ? 'Good day.'
        : /^F:?$/i.test(rawOptText)
          ? 'Farewell.'
          : /^A:?$/i.test(rawOptText)
            ? '[Continue]'
            : isBarter
              ? 'What do you have for sale?'
              : /^K:?$/i.test(rawOptText)
                ? 'Let me ask you something else.'
                : /^Y:?$/i.test(rawOptText)
                  ? 'Yes.'
                  : /^N:?$/i.test(rawOptText)
                    ? 'No.'
                    : /^C:?$/i.test(rawOptText)
                      ? 'Can you tell me about this place?'
                      : /^W:?$/i.test(rawOptText)
                        ? 'Who are you?'
                        : /^H:?$/i.test(rawOptText)
                          ? 'Can you heal my wounds?'
                          : /^T:\s*\d*$/i.test(rawOptText)
                            ? 'Can you train me?'
                            : rawOptText
      if (!text || seenText.has(text)) continue
      seenText.add(text)
      options.push({
        id: rec.id,
        text,
        target: rec.target,
        ...(rec.effects ? { effects: rec.effects } : {}),
        ...(isBarter ? { barter: true } : {}),
      })
    }
    return {
      npcName: dlg.npcName,
      reaction: dlg.reaction,
      level: dlg.level,
      npcText,
      options,
    }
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
    }
    this.unbindClientEvents()
    this.controller.audio.dispose()
  }

  private pushLog(entry: string): void {
    if (!entry) return
    const last = this.actionLog[this.actionLog.length - 1]
    if (last === entry) return
    this.actionLog = [...this.actionLog.slice(-39), entry]
  }

  applyBetaSnapshot(snapshot: BetaGameplaySnapshot | null): void {
    if (this.disposed || !snapshot) return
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

  private triggerRetailEndgameEpilogue(
    endingKind: 'vendigroth-device' | 'kryggirds-falchion' | 'combat' | 'dark-alliance',
  ): void {
    this.epilogueCompleted = true
    this.epilogueEndingId = endingKind
    const heroName = this.heroIdentity.name
    const hasArronax = this.recruitedNpcNames.has('Arronax')
    const hasRaven = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('raven'))
    const hasVirgil = this.recruitedNpcNames.has('Virgil')
    const hasTorian = [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))
    const hasVoidExiles = [...this.recruitedNpcNames].some(n => /gorgoth|kraka|bane/i.test(n))
    const restoredLoghaire =
      (this.retailQuestStates.get(1058) ?? 0) >= 4 ||
      [...this.recruitedNpcNames].some(n => n.toLowerCase().includes('loghaire'))

    const slides: BetaEpilogueSnapshot['slides'] =
      endingKind === 'dark-alliance'
        ? [
            {
              id: 'dark-void-silence',
              heading: 'The Silence of Kerghan',
              text: `Standing beside Kerghan the Terrible, ${heroName} shattered the veil between the Void and Arcanum. Across mountain and sea, steam engines cooled and arcane towers fell forever silent beneath an eternal twilight.`,
            },
          ]
        : [
            {
              id: 'arcanum-restored',
              heading: 'The Fate of Arcanum',
              text:
                endingKind === 'vendigroth-device'
                  ? `In the heart of the Void, ${heroName} answered Kerghan's two-thousand-year despair with wisdom rather than hatred — activating the Vendigroth Device to sever the First Necromancer peacefully from the wheel of life and seal the rift to Arcanum forever.`
                  : endingKind === 'kryggirds-falchion'
                    ? `Wielding Kryggird's Falchion in the heart of Kerghan's Castle, ${heroName} severed the First Necromancer's immortal tether and sealed the rift between the Void and Arcanum.`
                    : `Upon the obsidian dais of Kerghan's Castle, ${heroName} struck down Kerghan the Terrible in mortal combat, shattering his necrotic dominion and sealing the rift between the Void and Arcanum.`,
            },
            {
              id: 'kingdoms-and-clans',
              heading: 'Tarant, Caladon & The Dwarven Clans',
              text: `${restoredLoghaire ? 'King Loghaire Thunder Stone returned to his throne in the Wheel Clan, welcoming home the liberated dwarves of the Black Mountain Clan and forging an enduring treaty with Gilbert Bates in Tarant.' : 'Freed from their enslavement in the Void, the survivors of the Black Mountain Clan returned to the Stonewall Range as Tarant and Caladon entered a new age of steam and commerce.'} In Caladon, Saint Mannox's recovered journal exposed K'an Hua's centuries-old betrayal and reformed the Panarii faith in truth.`,
            },
            {
              id: 'companions-of-the-living-one',
              heading: 'Companions of the Living One',
              text: `${hasArronax ? 'Redeemed at last, Arronax returned from his two-millennia exile to rebuild the scarred wastes of Vendigroth in quiet penance. ' : ''}${hasTorian ? 'Restored to mortal flesh, Torian Kel reclaimed his ancestral blade and founded a vigilant watch over the ancient temples of the Derian-Ka. ' : ''}${hasVoidExiles ? 'Released from the Void alongside the Living One, the ancient exiles carved new legends across the wild frontiers of Arcanum. ' : ''}${hasRaven ? 'Princess Raven ascended beside the Silver Lady in Qintarra, healing the rift between forest and city. ' : ''}${hasVirgil ? 'And faithful Virgil walked once more under open skies beside the friend whose journey had begun in the burning wreckage of the I.F.S. Zephyr.' : ''}`,
            },
          ]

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

  private normalizeWindowAlias(raw: ExtendedWindowId | string): ExtendedWindowId {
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
    if (windowId !== 'dialogue') this.activeRetailDialogue = null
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
      case 'schematics':
        mgr.findWidget('schemaWin')?.show()
        void this.client.refreshSchematics?.().catch(() => {})
        break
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
        void this.dispatchBeta('list-saves')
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
    this.activeRetailDialogue = null
    this.activeWindow = 'none'
    this.controller.closeWindows()
    this.syncTopBarActiveButtons()
    this.scheduleSync(0)
  }

  private switchBottomDrum(drumId: BottomDrumId): void {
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

  private syncTopBarActiveButtons(): void {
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

  private syncCursorSprite(): void {
    const vm = this.controller.viewModel
    const mgr = this.client.guiManager
    if (vm.calledShot === 'head') mgr.setMouseSprite('Cursor-Called-Head')
    else if (vm.calledShot === 'arms') mgr.setMouseSprite('Cursor-Called-Arm')
    else if (vm.calledShot === 'legs') mgr.setMouseSprite('Cursor-Called-Leg')
    else if (vm.inTurnBasedCombat || vm.combatMode !== 'realtime') mgr.setMouseSprite('battlecur')
    else mgr.setMouseSprite('cursor')
  }

  private hideAllModalWidgets(): void {
    const mgr = this.client.guiManager
    for (const id of ALL_MODAL_WINDOWS) {
      mgr.findWidget(id)?.hide()
    }
  }

  private scheduleSync(delayMs = 16): void {
    if (this.disposed) return
    if (this.syncTimer) clearTimeout(this.syncTimer)
    this.syncTimer = setTimeout(() => {
      this.syncTimer = undefined
      if (!this.disposed) this.syncAllWidgets()
    }, delayMs)
  }

  private async dispatchBeta(
    type: string,
    payload: Record<string, unknown> = {},
  ): Promise<Record<string, unknown> | null> {
    let outcome: Record<string, unknown> | null = null
    try {
      await this.controller.audio.unlock()
      const res = (await this.callbacks.sendBetaCommand(type, payload)) as
        | { result?: { snapshot?: BetaGameplaySnapshot; message?: string } & Record<string, unknown> }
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

  private bindKeyboard(): void {
    this.keyListener = (event: KeyboardEvent) => {
      if (this.disposed) return
      const target = event.target instanceof HTMLElement ? event.target : null
      const tag = target?.tagName?.toUpperCase()
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable ||
        target?.closest('[data-oa-tool-panel]')
      ) {
        return
      }

      if (this.latestConversation?.status === 'ready' && this.latestConversation.options?.length) {
        if (event.key >= '1' && event.key <= '9' && !event.ctrlKey && !event.altKey && !event.metaKey) {
          const opt = this.latestConversation.options[Number(event.key) - 1]
          if (opt) {
            event.preventDefault()
            void this.client.replyConversation(opt.id)
            return
          }
        }
      }

      const vm = this.controller.viewModel
      const act = resolveHotkeyAction(event.key, {
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        inTurnBasedCombat: vm.inTurnBasedCombat,
      })
      if (!act) return
      event.preventDefault()
      switch (act.kind) {
        case 'hotbar':
          void this.triggerHotbarSlot(act.slotIndex)
          break
        case 'cycle-combat-mode':
          void this.cycleCombatMode()
          break
        case 'end-turn':
          void this.dispatchBeta('end-turn')
          break
        case 'toggle-window':
          this.toggleWindow(act.windowId)
          break
        case 'quicksave':
          void this.saveCampaignSlot('quicksave')
          break
        case 'quickload':
          void this.loadCampaignSlot('quicksave')
          break
        case 'close-window':
          if (this.latestConversation?.status === 'ready') {
            void this.client.closeConversation()
          } else if (this.activeWindow === 'options') {
            this.openWindow('pause')
          } else if (this.activeWindow !== 'none') {
            this.closeAllModalWindows()
          } else if (this.activeBottomDrum !== 'dialogPanel') {
            this.switchBottomDrum('dialogPanel')
          } else {
            this.openWindow('pause')
          }
          break
      }
    }
    window.addEventListener('keydown', this.keyListener)
  }

  private bindUiEvents(): void {
    this.client.listenUI('oa:ui:toggleWindow', (winId: unknown) => {
      if (typeof winId === 'string') {
        if (winId === 'inventory' || winId === 'character' || winId === 'spells') {
          this.inspectedCompanionName = null
        }
        this.toggleWindow(winId as ExtendedWindowId)
      }
    })
    this.client.listenUI('oa:ui:closeWindows', () => this.closeAllModalWindows())
    this.client.listenUI('oa:ui:switchBottomDrum', (drumId: unknown) => {
      if (typeof drumId === 'string') this.switchBottomDrum(drumId as BottomDrumId)
    })
    this.client.listenUI('oa:ui:cycleCombatMode', () => {
      void this.cycleCombatMode()
    })
    this.client.listenUI('oa:ui:endTurn', () => {
      void this.endTurnBasedRound()
    })
    this.client.listenUI('oa:ui:toggleProwl', () => {
      void this.toggleProwl()
    })
    this.client.listenUI('oa:ui:cycleCalledShot', () => {
      const zones: readonly CalledShotZoneKind[] = ['none', 'head', 'arms', 'legs']
      const cur = this.controller.viewModel.calledShot
      const next = zones[(zones.indexOf(cur) + 1) % zones.length]!
      this.controller.setCalledShot(next)
      this.pushLog(`Called-shot target set to: ${next === 'none' ? 'Body (Normal)' : next.toUpperCase()}.`)
      this.syncCursorSprite()
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:toggleMessageLog', () => {
      this.showMessageLogInDrum = !this.showMessageLogInDrum
      this.switchBottomDrum('dialogPanel')
    })
    this.client.listenUI('oa:ui:toggleHudCollapse', () => {
      this.hudCollapsed = !this.hudCollapsed
      document.body.classList.toggle('oa-hud-collapsed', this.hudCollapsed)
      const btn = this.client.guiManager.findWidget('bottomWin.collapseTabBtn')
      btn?.setSprite(this.hudCollapsed ? 'FollowerArrowUp' : 'FollowerArrowDwn')
    })
    this.client.listenUI('oa:ui:useActiveSkill', (skillAction: unknown) => {
      if (typeof skillAction !== 'string') return
      if (ACTIVE_SKILL_META[skillAction] && this.recentActiveSkills[0] !== skillAction) {
        this.recentActiveSkills = [skillAction, this.recentActiveSkills[0]]
        this.syncRecentSkillButtons()
      }
      const targetId = this.controller.viewModel.selectedTarget?.id
      switch (skillAction) {
        case 'prowl':
          void this.toggleProwl()
          break
        case 'lockpick':
          void this.pickLockWorldTarget(targetId)
          break
        case 'pickpocket':
          if (targetId) void this.pickPocketWorldNpc(targetId)
          else this.pushLog('Select an NPC target first to Pick Pocket.')
          break
        case 'spot-traps':
          void this.spotAndDisarmWorldTraps('spot')
          break
        case 'heal':
          void this.useMedicalHealSkill({ neutralizePoison: true })
          break
        case 'repair':
          void this.repairInventoryItem()
          break
      }
    })
    this.client.listenUI('oa:ui:autoLevelScheme', () => {
      void this.applyHeroAutoLevelScheme(undefined, {
        cycleNext: (this.controller.viewModel.snapshot?.actor.unspentPoints ?? 0) === 0,
      })
    })
    this.client.listenUI('oa:ui:cycleSpellCollege', (step: unknown) => {
      const delta = typeof step === 'number' ? step : 1
      const idx = Math.max(0, COLLEGE_ORDER.indexOf(this.selectedCollege as (typeof COLLEGE_ORDER)[number]))
      this.selectedCollege = COLLEGE_ORDER[(idx + delta + COLLEGE_ORDER.length) % COLLEGE_ORDER.length]!
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:cycleTechDiscipline', (step: unknown) => {
      const delta = typeof step === 'number' ? step : 1
      const idx = Math.max(0, DISCIPLINE_ORDER.indexOf(this.selectedDiscipline as (typeof DISCIPLINE_ORDER)[number]))
      this.selectedDiscipline = DISCIPLINE_ORDER[(idx + delta + DISCIPLINE_ORDER.length) % DISCIPLINE_ORDER.length]!
      this.schematicPageIndex = 0
      this.scheduleSync(0)
    })

    // Character Sheet Stat / Skill / Tab Events
    this.client.listenUI('oa:ui:charMainTabChanged', (tabId: unknown) => {
      if (tabId === 'skillsTab' || tabId === 'disciplinesTab' || tabId === 'spellsTab') {
        this.selectedCharMainTab = tabId
        this.scheduleSync(0)
      }
    })
    this.client.listenUI('oa:ui:statAdjust', (statId: unknown, amount: unknown) => {
      if (typeof statId !== 'string' || typeof amount !== 'number' || amount === 0) return
      const heroSelected = this.controller.viewModel.snapshot?.actor.heroSelected === true
      if (this.latestCharacter?.supported && !heroSelected) {
        if (amount < 0) return
        if (this.latestCharacter.unspentPoints <= 0) {
          this.pushLog('No unspent Character Points available.')
          this.scheduleSync(0)
          return
        }
        void this.client
          .spendCharacterPoint(statId)
          .then(() => {
            this.pushLog(`Allocated Character Point to ${statId}.`)
            this.scheduleSync(0)
          })
          .catch(err => {
            this.pushLog(`Stat allocation refused: ${err instanceof Error ? err.message : String(err)}`)
            this.scheduleSync(0)
          })
      } else {
        void this.allocateAttribute(statId, amount)
      }
    })
    this.client.listenUI('oa:ui:skillCategory', (catId: unknown) => {
      if (typeof catId === 'string' && SKILL_CATEGORIES[catId]) {
        this.selectedSkillCategory = catId
        this.scheduleSync(0)
      }
    })
    this.client.listenUI('oa:ui:skillAdjust', (skillId: unknown, amount: unknown) => {
      if (typeof skillId !== 'string' || typeof amount !== 'number' || amount === 0) return
      const heroSelected = this.controller.viewModel.snapshot?.actor.heroSelected === true
      if (this.latestCharacter?.supported && !heroSelected) {
        if (amount < 0) return
        if (this.latestCharacter.unspentPoints <= 0) {
          this.pushLog('No unspent Character Points available.')
          this.scheduleSync(0)
          return
        }
        void this.client
          .spendSkillPoint(skillId)
          .then(() => {
            this.pushLog(`Trained skill: ${skillId}.`)
            this.scheduleSync(0)
          })
          .catch(err => {
            this.pushLog(`Skill training refused: ${err instanceof Error ? err.message : String(err)}`)
            this.scheduleSync(0)
          })
      } else {
        void this.allocateSkill(skillId, amount)
      }
    })
    this.client.listenUI('oa:ui:charSelectDiscipline', (discId: unknown) => {
      if (typeof discId === 'string') {
        this.selectedDiscipline = discId
        this.scheduleSync(0)
      }
    })

    // Inventory & Loot Events
    this.client.listenUI('oa:ui:inventorySort', () => {
      this.pushLog('Sorted backpack items.')
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:inventoryUse', () => {
      const itemId = this.selectedInventoryItemId
      if (!itemId) return
      void this.useOrEquipInventoryItem(itemId)
    })
    this.client.listenUI('oa:ui:inventoryDrop', () => {
      if (this.selectedInventoryItemId) {
        void this.client.dropItem(this.selectedInventoryItemId, 1)
        this.pushLog('Dropped item at feet.')
      }
    })
    this.client.listenUI('oa:ui:lootTakeAll', () => {
      void this.lootCurrentContainer('take-all')
    })

    // Logbook Events
    this.client.listenUI('oa:ui:bookTab', (tabName: unknown) => {
      if (typeof tabName === 'string') {
        this.selectedBookTab = tabName
        this.bookPageIndex = 0
        this.scheduleSync(0)
      }
    })
    this.client.listenUI('oa:ui:bookPage', (delta: unknown) => {
      const step = typeof delta === 'number' ? delta : 1
      this.bookPageIndex = Math.max(0, this.bookPageIndex + step)
      this.scheduleSync(0)
    })

    // Spells & Schematics Events
    this.client.listenUI('oa:ui:collegeSelect', (collegeName: unknown) => {
      if (typeof collegeName === 'string') {
        this.selectedCollege = COLLEGE_ID_MAP[collegeName] ?? collegeName.toLowerCase()
        this.scheduleSync(0)
      }
    })
    this.client.listenUI('oa:ui:spellClick', (collegeName: unknown, rankIndex: unknown) => {
      const collegeId =
        typeof collegeName === 'string'
          ? (COLLEGE_ID_MAP[collegeName] ?? collegeName.toLowerCase())
          : this.selectedCollege
      const rank = typeof rankIndex === 'number' ? rankIndex : 1
      const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === collegeId)
      const spell = spells[rank - 1]
      if (!spell) return
      const known = new Set(this.controller.viewModel.snapshot?.actor.knownSpells ?? [])
      if (isSpellKnownInSet(known, spell)) {
        void this.castSpellOnWorldTarget(spell.spellId)
      } else {
        void this.learnSpell(spell.spellId)
      }
    })
    this.client.listenUI('oa:ui:schemaDiscipline', (name: unknown, type: unknown) => {
      if (typeof name === 'string') {
        this.selectedDiscipline = DISCIPLINE_ID_MAP[name] ?? name.toLowerCase()
      }
      if (type === 'learned' || type === 'found') {
        this.selectedSchematicType = type
      }
      this.schematicPageIndex = 0
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:schemaStep', (delta: unknown) => {
      const list = this.currentDisciplineSchematics()
      if (list.length === 0) return
      const step = typeof delta === 'number' ? delta : 1
      this.schematicPageIndex = (this.schematicPageIndex + step + list.length) % list.length
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:schemaCraft', () => {
      const list = this.currentDisciplineSchematics()
      const current = list[this.schematicPageIndex]
      if (current) void this.craftRetailOrBetaSchematic(current.id)
    })

    // Map Events
    this.client.listenUI('oa:ui:mapSetZoomMode', (mode: unknown) => {
      if (mode === 'zoomed' || mode === 'whole') {
        this.mapZoomMode = mode
        this.scheduleSync(0)
      }
    })
    this.client.listenUI('oa:ui:mapTravel', () => {
      const dest = this.selectedDestinationId ?? this.controller.viewModel.snapshot?.overland.availableLocations[0]?.id
      if (dest) void this.travelToOverlandArea(dest)
    })
    this.client.listenUI('oa:ui:mapToggleLocal', () => {
      if (this.client.townmapState?.view) {
        this.closeAllModalWindows()
        this.callbacks.toggleTownmap()
        return
      }
      this.mapViewMode = this.mapViewMode === 'local' ? 'world' : 'local'
      this.recordCurrentLocalSector()
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:writtenPage', (delta: unknown) => {
      const step = typeof delta === 'number' ? delta : 1
      const maxPage = Math.max(0, this.activeWrittenDoc.pages.length - 1)
      this.writtenPageIndex = Math.min(maxPage, Math.max(0, this.writtenPageIndex + step))
      this.scheduleSync(0)
    })
    this.client.listenUI('oa:ui:writtenBookmark', () => {
      this.writtenBookmarked = !this.writtenBookmarked
      this.client.guiManager
        .findWidget('writtenWin.bookmarkBtn')
        ?.setSprite(this.writtenBookmarked ? 'unbookmarkbutt' : 'bookmarkbutt')
      this.scheduleSync(0)
    })
  }

  private readonly onInventory = (state: InventoryState | null) => {
    this.latestInventory = state
    this.scheduleSync(0)
  }
  private readonly onCharacter = (state: CharacterState | null) => {
    this.latestCharacter = state
    this.scheduleSync(0)
  }
  private readonly onConversation = (state: ConversationState | null) => {
    this.latestConversation = state
    if (state?.status === 'ready') this.switchBottomDrum('dialogPanel')
    this.scheduleSync(0)
  }
  private readonly onMerchant = (state: MerchantState | null) => {
    this.latestMerchant = state
    if (state?.status === 'ready') this.openWindow('merchant')
    else if (this.activeWindow === 'merchant') this.closeAllModalWindows()
    else this.scheduleSync(0)
  }
  private readonly onCompanions = (state: CompanionState | null) => {
    this.latestCompanions = state
    this.scheduleSync(0)
  }
  private readonly onExamine = (state: ExamineState | null) => {
    this.latestExamine = state
    if (state?.text) this.pushLog(state.text)
    this.scheduleSync(0)
  }
  private readonly onJournal = (state: JournalState | null) => {
    this.latestJournal = state
    this.scheduleSync(0)
  }
  private readonly onTravel = (state: TravelState | null) => {
    this.latestTravel = state
    this.scheduleSync(0)
  }
  private readonly onResources = (state: ResourcesSnapshot | null) => {
    this.latestResources = state
    this.scheduleSync(0)
  }

  private bindClientEvents(): void {
    this.client.events.on('Player:InventoryUpdated', this.onInventory)
    this.client.events.on('Player:CharacterUpdated', this.onCharacter)
    this.client.events.on('Player:ConversationUpdated', this.onConversation)
    this.client.events.on('Player:MerchantUpdated', this.onMerchant)
    this.client.events.on('Player:CompanionsUpdated', this.onCompanions)
    this.client.events.on('Player:ExamineUpdated', this.onExamine)
    this.client.events.on('Player:JournalUpdated', this.onJournal)
    this.client.events.on('World:TravelUpdated', this.onTravel)
    this.client.events.on('Player:ResourcesUpdated', this.onResources)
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

  private unbindClientEvents(): void {
    this.client.events.off('Player:InventoryUpdated', this.onInventory)
    this.client.events.off('Player:CharacterUpdated', this.onCharacter)
    this.client.events.off('Player:ConversationUpdated', this.onConversation)
    this.client.events.off('Player:MerchantUpdated', this.onMerchant)
    this.client.events.off('Player:CompanionsUpdated', this.onCompanions)
    this.client.events.off('Player:ExamineUpdated', this.onExamine)
    this.client.events.off('Player:JournalUpdated', this.onJournal)
    this.client.events.off('World:TravelUpdated', this.onTravel)
    this.client.events.off('Player:ResourcesUpdated', this.onResources)
    ;(this.client.events as unknown as { off(event: string, fn: (arg: unknown) => void): void }).off(
      'Object:Click',
      this.onWorldObjectClick,
    )
  }

  private async cycleCombatMode(): Promise<void> {
    const order: readonly CombatModeKind[] = ['realtime', 'turn-based', 'fast-turn-based']
    const current = this.controller.viewModel.combatMode
    const next = order[(order.indexOf(current) + 1) % order.length]!
    await this.dispatchBeta('set-combat-mode', { mode: next })
  }

  private async triggerHotbarSlot(slotIndex: number): Promise<void> {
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

  private bindEntryToQuickslot(kind: 'spell' | 'schematic' | 'item' | 'skill', targetId: string, name: string): void {
    const idx = this.assignSlotIndex
    this.controller.assignHotbarSlot(idx, {
      kind,
      targetId,
      label: name.slice(0, 6),
    })
    this.pushLog(`Bound ${name} to Quickslot ${idx === 9 ? 0 : idx + 1}.`)
    this.assignSlotIndex = (idx + 1) % 10
    this.scheduleSync(0)
  }

  private currentDisciplineSchematics() {
    const all = ArcanumHudController.catalogs.schematics.filter(s => s.primaryDiscipline === this.selectedDiscipline)
    return all.filter(s => s.source === this.selectedSchematicType)
  }

  private getPortraitAssetUrl(big = false): string | null {
    const mgr = this.client.guiManager
    const id = big ? `${this.selectedPortraitBase}_b` : this.selectedPortraitBase
    const meta = mgr.getPortrait?.(id)
    const url =
      meta?.assetUrl ??
      mgr.getSprite(big ? `portrait${this.selectedPortraitBase}b` : `portrait${this.selectedPortraitBase}`)?.url ??
      null
    if (url) preloadDynamicIconUrls([url])
    return url
  }

  private resolveNpcPortraitUrl(name: string, fallbackId = 'npcvirg'): string | null {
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

  private syncRecentSkillButtons(): void {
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
  ): Promise<{
    ok: boolean
    schemeId: string
    schemeName: string
    level: number
    spentPoints: number
    remainingPoints: number
    error?: string
  }> {
    if (typeof options?.grantXp === 'number' && Number.isFinite(options.grantXp) && options.grantXp > 0) {
      await this.dispatchBeta('adjust-gold', { delta: 0, xpDelta: Math.trunc(options.grantXp) })
    }
    const schemes = ArcanumHudController.catalogs.autoLevelSchemes
    let chosen = schemes.find(s => s.id === this.selectedSchemeId) ?? schemes[0]!
    if (options?.cycleNext) {
      const curIdx = Math.max(
        0,
        schemes.findIndex(s => s.id === this.selectedSchemeId),
      )
      chosen = schemes[(curIdx + 1) % schemes.length]!
    } else if (schemeIdOrQuery && schemeIdOrQuery.trim()) {
      const q = schemeIdOrQuery.trim().toLowerCase()
      const hit = schemes.find(
        s => s.id.toLowerCase() === q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q),
      )
      if (!hit) {
        return {
          ok: false,
          schemeId: this.selectedSchemeId,
          schemeName: chosen.name,
          level: this.controller.viewModel.snapshot?.actor.level ?? 1,
          spentPoints: 0,
          remainingPoints: this.controller.viewModel.snapshot?.actor.unspentPoints ?? 0,
          error: `Unknown Auto-Level Scheme "${schemeIdOrQuery}"`,
        }
      }
      chosen = hit
    }
    this.selectedSchemeId = chosen.id
    const res = (await this.dispatchBeta('auto-level', { schemeId: chosen.id })) as {
      spent?: number
      remainingPoints?: number
    } | null
    const snap = this.controller.viewModel.snapshot
    const spent = res?.spent ?? 0
    const remaining = res?.remainingPoints ?? snap?.actor.unspentPoints ?? 0
    const lv = snap?.actor.level ?? 1
    this.pushLog(
      spent > 0
        ? `Auto-Level Scheme [${chosen.name}] allocated ${spent} CP (Level ${lv}, ${remaining} CP remaining)!`
        : `Selected Auto-Level Scheme: ${chosen.name} (Level ${lv}, ${remaining} CP available).`,
    )
    this.scheduleSync(0)
    return {
      ok: true,
      schemeId: chosen.id,
      schemeName: chosen.name,
      level: lv,
      spentPoints: spent,
      remainingPoints: remaining,
    }
  }

  private syncDayNightLighting(snap: BetaGameplaySnapshot | null): void {
    if (typeof document === 'undefined') return
    const canvas = document.getElementById('render2d')
    const hostParent = canvas?.parentElement
    if (!hostParent) return
    let layer = hostParent.querySelector<HTMLElement>('[data-oa-daynight-lighting="true"]')
    if (!layer) {
      layer = document.createElement('div')
      layer.setAttribute('data-oa-daynight-lighting', 'true')
      layer.className = 'oa-daynight-lighting'
      hostParent.appendChild(layer)
    }
    const hour = snap?.worldClock.hour ?? 10
    const mapId = String((this.client as unknown as { map?: { id?: string } }).map?.id ?? '')
    const isUnderground =
      mapId !== '' &&
      mapId !== 'Arcanum1-024-fixed' &&
      /mine|cave|crypt|dungeon|sewer|clan|temple|void|dredge|pit/i.test(mapId)
    const phase: 'dawn' | 'day' | 'dusk' | 'night' | 'dungeon' = isUnderground
      ? 'dungeon'
      : hour >= 5 && hour < 7
        ? 'dawn'
        : hour >= 7 && hour < 18
          ? 'day'
          : hour >= 18 && hour < 20
            ? 'dusk'
            : 'night'
    if (layer.getAttribute('data-daynight-phase') !== phase) {
      layer.setAttribute('data-daynight-phase', phase)
    }
    const hourStr = String(hour)
    if (layer.getAttribute('data-clock-hour') !== hourStr) {
      layer.setAttribute('data-clock-hour', hourStr)
    }
  }

  private syncAllWidgets(): void {
    const mgr = this.client.guiManager
    const vm = this.controller.viewModel
    const snap = vm.snapshot

    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions()
    this.syncDayNightLighting(snap)
    this.syncTopBar(mgr, vm, snap)
    this.syncBottomBar(mgr, vm, snap)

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

  private syncWindowChrome(mgr: GameClient['guiManager']): void {
    if (typeof document === 'undefined') return
    const guiRoot = document.querySelector('#gui page') ?? document.getElementById('gui')
    if (!guiRoot) return

    let chromeEl = guiRoot.querySelector<HTMLElement>('[data-oa-window-chrome="true"]')
    const win = this.activeWindow

    let sizeMode: '400' | '600' | null = null
    let title = ''
    let portholeSpec: { readonly left: number; readonly top: number; readonly bezelSprite: string } | null = null
    if (win === 'character' || win === 'spells') {
      sizeMode = '400'
      portholeSpec = { left: 12, top: 10, bezelSprite: 'charpcc' }
      const baseSheetTitle =
        this.selectedCharMainTab === 'spellsTab'
          ? 'Magickal Colleges'
          : this.selectedCharMainTab === 'disciplinesTab'
            ? 'Technological Disciplines'
            : 'Character Sheet'
      title = this.inspectedCompanionName ? `${this.inspectedCompanionName} — ${baseSheetTitle}` : baseSheetTitle
    } else if (win === 'inventory') {
      sizeMode = '400'
      portholeSpec = { left: 11, top: 9, bezelSprite: 'lnspapr' }
      title = this.inspectedCompanionName
        ? `${this.inspectedCompanionName} — Inventory & Gear`
        : 'Inventory & Equipment'
    } else if (win === 'loot') {
      sizeMode = '400'
      portholeSpec = { left: 16, top: 17, bezelSprite: 'lnsloot' }
      title = 'Container & Inventory'
    } else if (win === 'merchant') {
      sizeMode = '400'
      portholeSpec = { left: 16, top: 17, bezelSprite: 'lnsbart' }
      title = 'Merchant Barter'
    } else if (win === 'records') {
      sizeMode = '400'
      portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
      title = 'Logbook'
    } else if (win === 'schematics') {
      sizeMode = '400'
      portholeSpec = { left: 50, top: 26, bezelSprite: 'schmpclens' }
      title = 'Technological Schematics'
    } else if (win === 'overland') {
      sizeMode = '400'
      portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
      title = this.mapViewMode === 'local' ? 'Local Town Map' : 'World Map'
    } else if (win === 'written') {
      sizeMode = '400'
      portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
      const rawTitle = this.activeWrittenDoc.title || 'Written Document'
      const baseTitle = (rawTitle.split(/\s*[—–]\s*/)[0] ?? rawTitle).trim()
      title = baseTitle.length <= 30 ? baseTitle : `${baseTitle.slice(0, 27).replace(/\s+\S*$/, '')}…`
    } else if (win === 'options') {
      sizeMode = '600'
      title = 'Game Options'
    } else if (win === 'saves') {
      sizeMode = '600'
      title = 'Save & Load Game'
    } else if (win === 'party') {
      sizeMode = '600'
      title = 'Multiplayer Co-op Party'
    } else if (win === 'audio') {
      sizeMode = '600'
      title = 'Steampunk & Arcane Audio Mixer'
    } else if (win === 'pause') {
      sizeMode = '600'
      title = ''
    }

    const hadPorthole = this.activePortholeSpec !== null
    this.activePortholeSpec = portholeSpec

    if (!sizeMode) {
      if (chromeEl) {
        chromeEl.style.display = 'none'
      }
      return
    }

    if (!chromeEl) {
      chromeEl = document.createElement('div')
      chromeEl.setAttribute('data-oa-window-chrome', 'true')
      chromeEl.innerHTML = `
        <div class="oa-window-bezel">
          <span class="oa-window-rivet oa-window-rivet--tl"></span>
          <span class="oa-window-rivet oa-window-rivet--tr"></span>
          <span class="oa-window-rivet oa-window-rivet--ml"></span>
          <span class="oa-window-rivet oa-window-rivet--mr"></span>
          <span class="oa-window-rivet oa-window-rivet--bl"></span>
          <span class="oa-window-rivet oa-window-rivet--br"></span>
        </div>
        <div class="oa-porthole-viewport" data-oa-porthole="true" style="display:none">
          <canvas class="oa-porthole-canvas" width="178" height="178"></canvas>
          <div class="oa-porthole-bezel" data-oa-porthole-bezel="true"></div>
        </div>
        <div class="oa-window-crown" data-oa-window-crown="true">
          <div class="oa-window-crown-title" data-oa-window-title="true"></div>
          <button type="button" class="oa-window-close-btn" data-oa-window-close="true" title="Close Window (Esc)" aria-label="Close Window"></button>
        </div>`
      chromeEl.querySelector<HTMLButtonElement>('[data-oa-window-close="true"]')?.addEventListener('click', e => {
        e.stopPropagation()
        this.closeAllModalWindows()
      })
      this.portholeCanvas = chromeEl.querySelector<HTMLCanvasElement>('.oa-porthole-canvas')
      this.portholeCtx = this.portholeCanvas?.getContext('2d', { alpha: false }) ?? null
      if (this.portholeCtx) {
        this.portholeCtx.imageSmoothingEnabled = false
      }
      guiRoot.appendChild(chromeEl)
    }

    chromeEl.className = `oa-modal-window-chrome oa-modal-window-chrome--${sizeMode}`
    chromeEl.style.display = 'block'

    const topBarUrl = sizeMode === '400' ? (mgr.getSprite('charcreatetopbar')?.url ?? null) : null
    const cancelUrl = mgr.getSprite('lilcancel')?.url ?? null
    const crownSig = `${sizeMode}|${title}|${topBarUrl ?? ''}|${cancelUrl ?? ''}`
    if (chromeEl.dataset.oaChromeSig !== crownSig) {
      chromeEl.dataset.oaChromeSig = crownSig
      const crownEl = chromeEl.querySelector<HTMLElement>('[data-oa-window-crown="true"]')
      const titleEl = chromeEl.querySelector<HTMLElement>('[data-oa-window-title="true"]')
      const closeBtn = chromeEl.querySelector<HTMLButtonElement>('[data-oa-window-close="true"]')
      if (crownEl) {
        crownEl.className = `oa-window-crown${sizeMode === '400' ? ' oa-window-crown--raised' : ' oa-window-crown--inline'}`
        crownEl.style.backgroundImage = topBarUrl ? `url("${topBarUrl.replaceAll('"', '\\"')}")` : ''
      }
      if (titleEl) {
        titleEl.style.display = title ? 'flex' : 'none'
        titleEl.innerHTML = title
          ? renderBitmapTextHtml(mgr, 'morph15font', title, { color: '#f4d258', align: 'center' })
          : ''
      }
      if (closeBtn) {
        closeBtn.className = `oa-window-close-btn${cancelUrl ? ' has-sprite' : ''}`
        closeBtn.style.backgroundImage = cancelUrl ? `url("${cancelUrl.replaceAll('"', '\\"')}")` : ''
        closeBtn.innerHTML = cancelUrl ? '' : '<span class="oa-window-close-fallback" aria-hidden="true">&times;</span>'
      }
    }

    const portholeEl = chromeEl.querySelector<HTMLElement>('[data-oa-porthole="true"]')
    const portholeBezelEl = chromeEl.querySelector<HTMLElement>('[data-oa-porthole-bezel="true"]')
    if (portholeEl && portholeBezelEl) {
      if (!portholeSpec) {
        portholeEl.style.display = 'none'
      } else {
        portholeEl.style.display = 'block'
        portholeEl.style.left = `${portholeSpec.left}px`
        portholeEl.style.top = `${portholeSpec.top}px`
        const bezelUrl = mgr.getSprite(portholeSpec.bezelSprite)?.url ?? null
        const bezelSig = `${portholeSpec.bezelSprite}|${bezelUrl ?? ''}`
        if (portholeBezelEl.dataset.oaBezelSig !== bezelSig) {
          portholeBezelEl.dataset.oaBezelSig = bezelSig
          portholeBezelEl.className = `oa-porthole-bezel${bezelUrl ? '' : ' is-fallback'}`
          portholeBezelEl.style.backgroundImage = bezelUrl ? `url("${bezelUrl.replaceAll('"', '\\"')}")` : ''
        }
        if (!hadPorthole) {
          this.client.requestImmediatePostRender?.(true)
        }
      }
    }
  }

  private drawPortholeFrame(info: PortholeFrameInfo): void {
    if (this.disposed || !this.activePortholeSpec) return
    const dstCanvas = this.portholeCanvas
    const ctx = this.portholeCtx
    const srcCanvas = info.canvas
    if (!dstCanvas || !ctx || !srcCanvas || srcCanvas.width <= 0 || srcCanvas.height <= 0) return

    // Original Arcanum.exe ui_pclens (0x00550da0 / 0x00551080) captures a 178x178
    // world-pixel viewport centered on the PC (shifted 48px above ground contact so
    // the full character body + selection ring + surrounding room/actors fit inside)
    // and blits it into the 89x89 circular porthole beneath the brass lens mask.
    const dpr = Math.max(1, Math.min(2, info.resolution || 1))
    const targetSize = Math.round(178 * dpr)
    if (dstCanvas.width !== targetSize || dstCanvas.height !== targetSize) {
      dstCanvas.width = targetSize
      dstCanvas.height = targetSize
      ctx.imageSmoothingEnabled = false
    }

    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, targetSize, targetSize)

    const zoom = info.zoom > 0 ? info.zoom : 1
    const cropScreenSize = 178 * zoom
    const halfCrop = cropScreenSize * 0.5
    const centerX = info.hasPlayer ? info.playerScreenX : info.screenWidth * 0.5
    const centerY = info.hasPlayer ? info.playerScreenY - 48 * zoom : info.screenHeight * 0.5

    const res = info.resolution || 1
    const srcLeft = Math.round((centerX - halfCrop) * res)
    const srcTop = Math.round((centerY - halfCrop) * res)
    const srcSpan = Math.max(1, Math.round(cropScreenSize * res))

    const clampLeft = Math.max(0, srcLeft)
    const clampTop = Math.max(0, srcTop)
    const clampRight = Math.min(srcCanvas.width, srcLeft + srcSpan)
    const clampBottom = Math.min(srcCanvas.height, srcTop + srcSpan)
    const clampW = clampRight - clampLeft
    const clampH = clampBottom - clampTop
    if (clampW <= 0 || clampH <= 0) return

    const scale = targetSize / srcSpan
    const dstX = Math.round((clampLeft - srcLeft) * scale)
    const dstY = Math.round((clampTop - srcTop) * scale)
    const dstW = Math.max(1, Math.round(clampW * scale))
    const dstH = Math.max(1, Math.round(clampH * scale))

    ctx.drawImage(srcCanvas, clampLeft, clampTop, clampW, clampH, dstX, dstY, dstW, dstH)
  }

  private syncTopBar(
    mgr: GameClient['guiManager'],
    vm: ReturnType<ArcanumHudController['viewModel']['valueOf']> extends never
      ? never
      : ArcanumHudController['viewModel'],
    snap: BetaGameplaySnapshot | null,
  ): void {
    const topWin = mgr.findWidget('topWin')
    if (!(topWin?.element instanceof HTMLElement)) return
    topWin.element.setAttribute('data-arcanum-top-bar', 'true')
    const isFullScreenMenu =
      this.activeWindow === 'pause' || this.activeWindow === 'options' || this.activeWindow === 'saves'
    topWin.element.style.visibility = isFullScreenMenu ? 'hidden' : ''
    this.syncTopBarActiveButtons()

    mgr.findWidget('topWin.fatePoints')?.setValue(String(snap?.actor.fatePoints ?? 0).padStart(2, '0'))
    const hour = snap?.worldClock.hour ?? 10
    const minute = snap?.worldClock.minute ?? 0
    const timePercent = Math.round(((hour * 60 + minute) / 1440) * 100)
    const timeGauge = mgr.findWidget('topWin.timeGauge')
    timeGauge?.setValue(timePercent)
    if (timeGauge?.element instanceof HTMLElement) {
      timeGauge.element.setAttribute('data-arcanum-clock', 'true')
      timeGauge.element.title = `${vm.clockText} · ${vm.daylightLabel}`
    }

    // Middle 5 Maintained-Spell Sockets (`[280, 2]`, 235x35, 50px pitch):
    // Retail Arcanum.exe renders `splslt1..5` (32x32 at [281+i*50, 3]) for open slots (i < floor(IN / 4))
    // and `spplugged1..5` (35x35 at [280+i*50, 2]) for plugged wood covers (i >= floor(IN / 4)).
    const plugHost = ensureOverlayHost(topWin, 'followers-and-maintained', {
      left: 280,
      top: 2,
      width: 235,
      height: 35,
    })
    if (plugHost) {
      const maintained = snap?.actor.maintainedSpells ?? []
      const intel = snap?.actor.attributes.intelligence ?? 8
      const openSlots = Math.min(5, Math.max(0, Math.floor(intel / 4)))
      plugHost.style.pointerEvents = maintained.length > 0 ? 'auto' : 'none'
      const slotNodes: string[] = []
      for (let idx = 0; idx < 5; idx++) {
        if (idx < openSlots) {
          const openBg = mgr.getSprite(`splslt${idx + 1}`)?.url ?? null
          const m = maintained[idx]
          const sp = m
            ? ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(m.spellId))
            : undefined
          const collegeSpells = sp ? ArcanumHudController.catalogs.spells.filter(s => s.college === sp.college) : []
          const rank = sp ? Math.max(1, collegeSpells.findIndex(s => s.spellId === sp.spellId) + 1) : 1
          const spellIcon = sp ? this.resolveSpellIconUrl(sp.college, rank) : null
          const title = m
            ? `${sp?.name ?? `Maintained Spell #${m.spellId}`} (${m.fatiguePerTick} FT/tick) — Click to Cancel`
            : `Maintained Spell Slot ${idx + 1} (Open)`
          if (m) {
            slotNodes.push(`<button type="button" class="oa-top-plug-slot oa-top-plug-slot--open is-maintained" data-cancel-maintained="${escapeHtml(m.instanceId ?? String(m.spellId))}" style="left:${1 + idx * 50}px;top:1px;${openBg ? `background-image:url('${escapeHtml(openBg)}')` : ''}" title="${escapeHtml(title)}">
              ${spellIcon ? `<img src="${escapeHtml(spellIcon)}" alt="${escapeHtml(sp?.name ?? '')}" />` : ''}
              <span class="oa-top-maint-cancel-x" aria-hidden="true">×</span>
            </button>`)
          } else {
            slotNodes.push(
              `<div class="oa-top-plug-slot oa-top-plug-slot--open" style="left:${1 + idx * 50}px;top:1px;${openBg ? `background-image:url('${escapeHtml(openBg)}')` : ''}" title="${escapeHtml(title)}"></div>`,
            )
          }
        } else {
          const plugBg = mgr.getSprite(`spplugged${idx + 1}`)?.url ?? null
          slotNodes.push(
            `<div class="oa-top-plug-slot oa-top-plug-slot--plugged" style="left:${idx * 50}px;top:0px;${plugBg ? `background-image:url('${escapeHtml(plugBg)}')` : ''}"></div>`,
          )
        }
      }
      setOverlayHtml(plugHost, `<div class="oa-top-plug-strip">${slotNodes.join('')}</div>`, () => {
        plugHost.querySelectorAll<HTMLButtonElement>('[data-cancel-maintained]').forEach(btn => {
          btn.onclick = e => {
            e.stopPropagation()
            const instId = btn.getAttribute('data-cancel-maintained')
            if (instId) void this.cancelMaintainedSpell(instId)
          }
        })
      })
    }

    // Vertical Follower Portrait Stack hanging below IntTop on the left viewport edge (`x=10, y=49`, FollowerFrame 40x49)
    const guiRoot = document.getElementById('gui')
    if (guiRoot) {
      let folHost = guiRoot.querySelector<HTMLElement>('[data-oa-follower-stack]')
      if (!folHost) {
        folHost = document.createElement('div')
        folHost.setAttribute('data-oa-follower-stack', 'true')
        folHost.className = 'oa-follower-stack'
        guiRoot.appendChild(folHost)
      }
      const frameUrl = mgr.getSprite('FollowerFrame')?.url ?? null
      const hpBarUrl = mgr.getSprite('FollowerFrameHP')?.url ?? null
      const ftBarUrl = mgr.getSprite('FollowerFrameFT')?.url ?? null
      const companions = this.latestCompanions?.companions ?? []
      const partyPeers = snap?.partyActors ?? []
      const cards: string[] = []
      for (const comp of companions.slice(0, 5)) {
        const res = this.latestResources?.actors.find(a => a.id === comp.id)
        const hpPct =
          res && res.maxHitPoints > 0
            ? Math.min(100, Math.max(0, Math.round((res.hitPoints / res.maxHitPoints) * 100)))
            : 100
        const ftPct =
          res && res.maxFatigue > 0
            ? Math.min(100, Math.max(0, Math.round((res.fatiguePoints / res.maxFatigue) * 100)))
            : 100
        const portUrl = this.resolveNpcPortraitUrl(comp.label, 'npcvirg')
        const menuOpen = this.selectedFollowerMenuId === comp.id
        cards.push(`<div class="oa-follower-slot">
          <button type="button" class="oa-follower-card${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(comp.id)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(comp.label)} (${comp.order})">
            <span class="oa-follower-port-box">
              ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : `<span class="oa-follower-initials">${escapeHtml(comp.label.slice(0, 2).toUpperCase())}</span>`}
            </span>
            <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPct}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
            <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:${ftPct}%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
          </button>
          ${
            menuOpen
              ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(comp.id)}">
            <button type="button" data-fcmd="follow" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Follow</button>
            <button type="button" data-fcmd="wait" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Wait</button>
            <button type="button" data-fcmd="back-off" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Back Off</button>
            <button type="button" data-fcmd="attack" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Attack</button>
            <button type="button" data-fcmd="inventory" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Inventory</button>
            <button type="button" data-fcmd="character" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Character</button>
          </div>`
              : ''
          }
        </div>`)
      }
      for (const peer of partyPeers.slice(0, Math.max(0, 5 - cards.length))) {
        const hpPctPeer = peer.maxHp > 0 ? Math.min(100, Math.round((peer.hp / peer.maxHp) * 100)) : 100
        // The local player's card shows the authoritative hero portrait;
        // other party members show their own authoritative portrait ids.
        const peerPortrait =
          peer.actorId === snap?.actor.actorId ? this.selectedPortraitBase : guiPortraitBase(peer.portraitId)
        const portUrl =
          mgr.getPortrait?.(peerPortrait)?.assetUrl ?? mgr.getSprite(`portrait${peerPortrait}`)?.url ?? null
        const menuOpen = this.selectedFollowerMenuId === peer.actorId
        cards.push(`<div class="oa-follower-slot">
          <button type="button" class="oa-follower-card${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(peer.actorId)}" data-party-portrait="${escapeHtml(peerPortrait)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(peer.displayName)} (${peer.hp}/${peer.maxHp} HP)">
            <span class="oa-follower-port-box">
              ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : `<span class="oa-follower-initials">${escapeHtml(peer.displayName.slice(0, 2).toUpperCase())}</span>`}
            </span>
            <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPctPeer}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
            <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:100%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
          </button>
          ${
            menuOpen
              ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(peer.actorId)}">
            <button type="button" data-fcmd="follow" data-fid="${escapeHtml(peer.actorId)}">Follow</button>
            <button type="button" data-fcmd="wait" data-fid="${escapeHtml(peer.actorId)}">Wait</button>
            <button type="button" data-fcmd="back-off" data-fid="${escapeHtml(peer.actorId)}">Back Off</button>
            <button type="button" data-fcmd="inventory" data-fid="${escapeHtml(peer.actorId)}">Inventory</button>
            <button type="button" data-fcmd="character" data-fid="${escapeHtml(peer.actorId)}">Character</button>
          </div>`
              : ''
          }
        </div>`)
      }
      for (const recName of this.recruitedNpcNames) {
        if (cards.length >= 5) break
        if (companions.some(c => c.label.toLowerCase() === recName.toLowerCase())) continue
        const fid = `recruited:${recName}`
        const order = this.recruitedFollowerOrders.get(recName) ?? 'follow'
        const fallbackPort = recName.toLowerCase().includes('sogg')
          ? 'npcsogg'
          : recName.toLowerCase().includes('magnus')
            ? 'npcmag'
            : recName.toLowerCase().includes('chukka')
              ? 'npcchukk'
              : recName === 'Virgil'
                ? 'npcvirg'
                : 'hum1'
        const portUrl = this.resolveNpcPortraitUrl(recName, fallbackPort)
        const menuOpen = this.selectedFollowerMenuId === fid
        cards.push(`<div class="oa-follower-slot">
          <button type="button" class="oa-follower-card${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(fid)}" data-follower-name="${escapeHtml(recName)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(recName)} (${order})">
            <span class="oa-follower-port-box">
              ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="${escapeHtml(recName)}" />` : `<span class="oa-follower-initials">${escapeHtml(recName.slice(0, 2).toUpperCase())}</span>`}
            </span>
            <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:100%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
            <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:100%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
          </button>
          ${
            menuOpen
              ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(fid)}">
            <button type="button" data-fcmd="follow" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Follow</button>
            <button type="button" data-fcmd="wait" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Wait</button>
            <button type="button" data-fcmd="back-off" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Back Off</button>
            <button type="button" data-fcmd="inventory" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Inventory</button>
            <button type="button" data-fcmd="character" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Character</button>
          </div>`
              : ''
          }
        </div>`)
      }
      for (const ally of this.summonedAllies) {
        if (cards.length >= 6) break
        const hpPct = ally.maxHp > 0 ? Math.min(100, Math.max(0, Math.round((ally.hp / ally.maxHp) * 100))) : 100
        const portUrl =
          mgr.getPortrait?.(ally.portraitSprite)?.assetUrl ??
          mgr.getSprite(`portrait${ally.portraitSprite}`)?.url ??
          null
        const menuOpen = this.selectedFollowerMenuId === ally.id
        const isTech = ally.kind === 'automaton' || ally.kind === 'arachnid'
        cards.push(`<div class="oa-follower-slot">
          <button type="button" class="oa-follower-card oa-follower-card--summon${isTech ? ' is-construct' : ''}${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(ally.id)}" data-summon-kind="${escapeHtml(ally.kind)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(ally.name)} (${ally.hp}/${ally.maxHp} HP · +${ally.attackDamage} dmg · ${ally.order})">
            <span class="oa-follower-port-box">
              ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="${escapeHtml(ally.name)}" />` : `<span class="oa-follower-initials">${escapeHtml(ally.name.slice(0, 2).toUpperCase())}</span>`}
              <span class="oa-summon-tag">${isTech ? '⚙' : '✦'}</span>
            </span>
            <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPct}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
            <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:100%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
          </button>
          ${
            menuOpen
              ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(ally.id)}">
            <button type="button" data-fcmd="summon-follow" data-fid="${escapeHtml(ally.id)}">Follow</button>
            <button type="button" data-fcmd="summon-wait" data-fid="${escapeHtml(ally.id)}">Stand Guard</button>
            <button type="button" data-fcmd="summon-dismiss" data-fid="${escapeHtml(ally.id)}">${isTech ? 'Fold to Pack' : 'Banish'}</button>
          </div>`
              : ''
          }
        </div>`)
      }
      folHost.style.display = cards.length > 0 && this.activeWindow === 'none' ? 'flex' : 'none'
      setOverlayHtml(folHost, cards.join(''), () => {
        folHost.querySelectorAll<HTMLButtonElement>('[data-comp-menu]').forEach(btn => {
          btn.onclick = e => {
            e.stopPropagation()
            const id = btn.getAttribute('data-comp-menu')
            this.selectedFollowerMenuId = this.selectedFollowerMenuId === id ? null : id
            this.scheduleSync(0)
          }
        })
        folHost.querySelectorAll<HTMLButtonElement>('[data-fcmd]').forEach(btn => {
          btn.onclick = e => {
            e.stopPropagation()
            const cmd = btn.getAttribute('data-fcmd')
            const fid = btn.getAttribute('data-fid')
            const fname =
              btn.getAttribute('data-fname') ?? (fid?.startsWith('recruited:') ? fid.slice('recruited:'.length) : null)
            this.selectedFollowerMenuId = null
            if (cmd === 'summon-dismiss' && fid) {
              void this.dismissSummonedAlly(fid)
            } else if ((cmd === 'summon-follow' || cmd === 'summon-wait') && fid) {
              const foundAlly = this.summonedAllies.find(a => a.id === fid)
              if (foundAlly) {
                foundAlly.order = cmd === 'summon-wait' ? 'wait' : 'follow'
                this.pushLog(`Ordered ${foundAlly.name} to ${foundAlly.order === 'wait' ? 'stand guard' : 'follow'}.`)
              }
            } else if (cmd === 'inventory') {
              this.inspectedCompanionName = fname
              this.openWindow('inventory')
            } else if (cmd === 'character') {
              this.inspectedCompanionName = fname
              this.openWindow('character')
            } else if (fid && fid.startsWith('recruited:') && (cmd === 'follow' || cmd === 'wait')) {
              const rName = fid.slice('recruited:'.length)
              this.recruitedFollowerOrders.set(rName, cmd)
              this.pushLog(`Ordered ${rName} to ${cmd}.`)
            } else if (fid && (cmd === 'follow' || cmd === 'wait')) {
              void this.client.orderCompanion(fid, cmd)
              this.pushLog(`Ordered follower to ${cmd}.`)
            } else if (cmd) {
              this.pushLog(`Follower command: ${cmd}.`)
            }
            this.scheduleSync(0)
          }
        })
      })
    }
  }

  private syncBottomBar(
    mgr: GameClient['guiManager'],
    vm: ArcanumHudController['viewModel'],
    snap: BetaGameplaySnapshot | null,
  ): void {
    const bottomWin = mgr.findWidget('bottomWin')
    if (!(bottomWin?.element instanceof HTMLElement)) return
    bottomWin.element.setAttribute('data-arcanum-bottom-bar', 'true')

    const resActor = this.latestResources?.actors.find(a => a.id === this.client.player?.id)
    const preferBetaVitals = Boolean(
      snap &&
        (snap.actor.heroSelected ||
          snap.actor.unconscious ||
          snap.actor.level > 1 ||
          (snap.actor.autoLevelSchemeId && snap.actor.autoLevelSchemeId !== 'none') ||
          vm.healthVial.max !== (resActor?.maxHitPoints ?? vm.healthVial.max) ||
          vm.fatigueVial.current !== (resActor?.fatiguePoints ?? vm.fatigueVial.current) ||
          vm.healthVial.current !== (resActor?.hitPoints ?? vm.healthVial.current)),
    )
    const hp = preferBetaVitals ? vm.healthVial.current : (resActor?.hitPoints ?? vm.healthVial.current)
    const maxHp = preferBetaVitals ? vm.healthVial.max : (resActor?.maxHitPoints ?? vm.healthVial.max)
    const ft = preferBetaVitals ? vm.fatigueVial.current : (resActor?.fatiguePoints ?? vm.fatigueVial.current)
    const maxFt = preferBetaVitals ? vm.fatigueVial.max : (resActor?.maxFatigue ?? vm.fatigueVial.max)
    const hpPct = maxHp > 0 ? Math.min(100, Math.max(0, Math.round((hp / maxHp) * 100))) : 100
    const ftPct = maxFt > 0 ? Math.min(100, Math.max(0, Math.round((ft / maxFt) * 100))) : 100

    mgr.findWidget('bottomWin.healthBar')?.setValue(hpPct)
    mgr.findWidget('bottomWin.healthPoints')?.setValue(String(hp).padStart(3, '0'))
    mgr.findWidget('bottomWin.fatigueBar')?.setValue(ftPct)
    mgr.findWidget('bottomWin.fatiguePoints')?.setValue(String(ft).padStart(3, '0'))

    // Authentic Arcanum Unconscious / Exhaustion Banner above bottom drum when Fatigue reaches 0
    const uncHost = ensureOverlayHost(bottomWin, 'unconscious-banner', { left: 196, top: -38, width: 408, height: 32 })
    if (uncHost) {
      if (snap?.actor.unconscious) {
        uncHost.style.display = 'block'
        uncHost.style.pointerEvents = 'auto'
        setOverlayHtml(
          uncHost,
          `<div class="oa-unconscious-banner" data-unconscious="true">
            <span>💤 UNCONSCIOUS — Exhausted (0/${maxFt} FT)</span>
            <button type="button" class="oa-coop-btn" data-wake-recover="1">Recover &amp; Wake</button>
          </div>`,
          () => {
            uncHost.querySelector<HTMLButtonElement>('[data-wake-recover]')?.addEventListener('click', e => {
              e.stopPropagation()
              void this.drainRunningFatigue({ recover: true })
            })
          },
        )
      } else {
        uncHost.style.display = 'none'
        uncHost.innerHTML = ''
      }
    }

    const gold = snap?.actor.gold ?? 0
    mgr.findWidget('bottomWin.goldNumber')?.setValue(String(gold).padStart(6, '0'))
    const xp = snap?.actor.experiencePoints ?? 0
    const lv = snap?.actor.level ?? 1
    const { percent: xpPct } = arcanumXpProgress(xp, lv)
    const xpWidget = mgr.findWidget('bottomWin.xpGauge') ?? mgr.findWidget('xpGauge')
    xpWidget?.setValue(xpPct)
    if (xpWidget?.element instanceof HTMLElement) {
      xpWidget.element.style.clipPath = `inset(0 ${100 - xpPct}% 0 0)`
    }
    const litXpPips = Math.floor(xpPct / 10)
    for (let i = 0; i < 10; i++) {
      const pip = mgr.findWidget(`bottomWin.xpPipes.xp${i}`) ?? mgr.findWidget(`xp${i}`)
      if (i < litXpPips) pip?.show()
      else pip?.hide()
    }
    // Combat Button active glow & AP Bar strict turn-based visibility
    ;(mgr.findWidget('bottomWin.combatBtn') as GuiButton | undefined)?.setActiveState(vm.combatMode !== 'realtime')
    this.syncRecentSkillButtons()

    const apBar = mgr.findWidget('bottomWin.apBar')
    if (apBar) {
      if (vm.inTurnBasedCombat || vm.combatMode !== 'realtime') {
        apBar.show()
        const maxAp = vm.maxAp > 0 ? vm.maxAp : 10
        const remAp = vm.inTurnBasedCombat ? vm.remainingAp : maxAp
        for (let i = 0; i < 20; i++) {
          const pip = mgr.findWidget(`ap${i}`) ?? mgr.findWidget(`bottomWin.apBar.ap${i}`)
          if (!pip) continue
          if (i < remAp) pip.setSprite('APGreen')
          else if (i < maxAp) pip.setSprite('APRed')
          else pip.setSprite('APOrange')
        }
      } else {
        apBar.hide()
      }
    }

    // 10 Quickslots (`[197, 4]`, 406x32): clean empty brass recesses (no non-retail 1..9,0 key text!)
    const hotSlotOffsets = [0, 39, 77, 117, 155, 219, 257, 297, 335, 375]
    const hotbarHost = ensureOverlayHost(bottomWin, 'hotbar', { left: 197, top: 4, width: 406, height: 32 })
    if (hotbarHost) {
      const hotbarHtml = hotSlotOffsets
        .map((left, idx) => {
          const entry = vm.hotbar[idx]
          const keyNum = idx === 9 ? '0' : String(idx + 1)
          const label = entry && entry.kind !== 'empty' ? entry.label : ''
          const iconUrl = entry && entry.kind !== 'empty' ? this.resolveHotbarIconUrl(entry) : null
          const scaleToFit = entry?.kind === 'item' || entry?.kind === 'schematic'
          return `<button type="button" class="oa-hotslot-btn${iconUrl ? ' has-icon' : ''}" data-hotbar-slot="${idx}" style="left:${left}px" title="Quickslot ${keyNum}${label ? `: ${escapeHtml(label)} (Right-click to clear)` : ''}">
          ${iconUrl ? `<span class="oa-hotslot-sprite${scaleToFit ? ' is-scaled' : ''}" style="background-image:url('${escapeHtml(iconUrl)}')"></span>` : ''}
          ${label ? `<span class="${iconUrl ? 'oa-sr-only' : 'oa-hotslot-label'}">${escapeHtml(label)}</span>` : ''}
        </button>`
        })
        .join('')
      setOverlayHtml(hotbarHost, hotbarHtml, () => {
        hotbarHost.querySelectorAll<HTMLButtonElement>('[data-hotbar-slot]').forEach(btn => {
          const slotIdx = Number(btn.getAttribute('data-hotbar-slot') ?? '0')
          btn.onclick = e => {
            e.stopPropagation()
            void this.triggerHotbarSlot(slotIdx)
          }
          btn.oncontextmenu = e => {
            e.preventDefault()
            e.stopPropagation()
            this.controller.assignHotbarSlot(slotIdx, { kind: 'empty', targetId: null, label: '' })
            this.scheduleSync(0)
          }
        })
      })
    }

    // Render active rotating 410x107 bottom drum content
    if (this.activeBottomDrum === 'dialogPanel') {
      this.renderDialogDrum(bottomWin, hp, maxHp, ft, maxFt)
    } else if (this.activeBottomDrum === 'spellsPanel') {
      this.renderSpellsDrum()
    } else if (this.activeBottomDrum === 'schematicsPanel') {
      this.renderSchematicsDrum()
    } else if (this.activeBottomDrum === 'skillsPanel') {
      this.renderSkillsDrum()
    }
  }

  private renderDialogDrum(bottomWin: GuiWidget, pcHp: number, pcMaxHp: number, pcFt: number, pcMaxFt: number): void {
    const vm = this.controller.viewModel
    const snap = vm.snapshot
    const mgr = this.client.guiManager
    const coopDlg = snap?.activeDialogue
    const npcConv = this.latestConversation?.status === 'ready' ? this.latestConversation : null
    const target = vm.selectedTarget

    const isNonLivingTarget = Boolean(
      target &&
        !npcConv &&
        !coopDlg?.pendingVote &&
        (target.kind === 'container' || target.kind === 'corpse' || target.kind === 'door' || target.kind === 'object'),
    )
    const showTargetBars = Boolean((target && !isNonLivingTarget) || npcConv || coopDlg?.pendingVote)
    for (const barId of [
      'healthBarBg2',
      'healthBarFill2',
      'fatigueBarBg2',
      'fatigueBarFill2',
      'level',
      'healthPoints2',
      'fatiguePoints2',
    ]) {
      const w = mgr.findWidget(`dialogPanel.${barId}`)
      if (showTargetBars) w?.show()
      else w?.hide()
    }

    if (target || npcConv || coopDlg?.pendingVote) {
      const speakerName = npcConv?.speaker || coopDlg?.npcId || target?.name || 'Stranger'
      const targetRes = target?.id ? this.latestResources?.actors.find(a => a.id === target.id) : undefined
      const dispHp = targetRes?.hitPoints ?? target?.hp ?? pcHp
      const dispMaxHp = targetRes?.maxHitPoints ?? target?.maxHp ?? target?.hp ?? pcMaxHp
      const dispFt = targetRes?.fatiguePoints ?? pcFt
      const dispMaxFt = targetRes?.maxFatigue ?? pcMaxFt
      const hpPctNum = dispMaxHp > 0 ? Math.round((Math.min(dispMaxHp, Math.max(0, dispHp)) / dispMaxHp) * 100) : 100
      const ftPctNum = dispMaxFt > 0 ? Math.round((Math.min(dispMaxFt, Math.max(0, dispFt)) / dispMaxFt) * 100) : 100
      const hpBarWidth = Math.round((hpPctNum / 100) * 235)
      const ftBarWidth = Math.round((ftPctNum / 100) * 235)

      const nameWidget = mgr.findWidget('dialogPanel.name')
      nameWidget?.setValue(speakerName)
      mgr
        .findWidget('dialogPanel.reaction')
        ?.setValue(
          isNonLivingTarget
            ? target?.kind === 'corpse'
              ? 'Corpse (Dead)'
              : target?.kind === 'container'
                ? 'Container'
                : ''
            : target?.hostile
              ? 'Reaction: 15 (Hostile)'
              : 'Reaction: 53 (Neutral)',
        )
      mgr.findWidget('dialogPanel.level')?.setValue(isNonLivingTarget ? '' : 'Level: 1')
      mgr.findWidget('dialogPanel.healthPoints2')?.setValue(`${dispHp}/${dispMaxHp}`)
      mgr.findWidget('dialogPanel.fatiguePoints2')?.setValue(`${dispFt}/${dispMaxFt}`)

      const hpFillEl = mgr.findWidget('dialogPanel.healthBarFill2')?.element
      if (hpFillEl instanceof HTMLElement) hpFillEl.style.width = `${hpBarWidth}px`
      const ftFillEl = mgr.findWidget('dialogPanel.fatigueBarFill2')?.element
      if (ftFillEl instanceof HTMLElement) ftFillEl.style.width = `${ftBarWidth}px`

      const iconWidget = mgr.findWidget('dialogPanel.currentIcon')
      const portraitUrl = this.resolveNpcPortraitUrl(speakerName, '')
      if (portraitUrl && iconWidget?.element instanceof HTMLElement) {
        iconWidget.element.style.backgroundImage = `url("${encodeURI(portraitUrl)}")`
        iconWidget.element.style.backgroundSize = '64px 64px'
        iconWidget.element.style.backgroundPosition = '0px 0px'
      } else {
        iconWidget?.setSprite('RaceHumanIcon')
      }
    } else {
      const latestMsg = this.latestExamine?.text || this.actionLog[this.actionLog.length - 1] || ''
      const nameWidget = mgr.findWidget('dialogPanel.name')
      nameWidget?.setValue(coopDlg?.npcId || latestMsg)
      mgr
        .findWidget('dialogPanel.reaction')
        ?.setValue(
          vm.combatMode !== 'realtime' || vm.prowling || vm.calledShot !== 'none'
            ? `Mode: ${vm.combatMode}${vm.prowling ? ' · Prowling' : ''}${vm.calledShot !== 'none' ? ` · Aim: ${vm.calledShot}` : ''}`
            : '',
        )
      const iconWidget = mgr.findWidget('dialogPanel.currentIcon')
      if (iconWidget) {
        if (!iconWidget.setSprite('ExclaimationIcon')) {
          iconWidget.setSprite('questionicon')
        }
        if (iconWidget.element instanceof HTMLElement) {
          iconWidget.element.style.backgroundSize = ''
        }
      }
    }

    const drumPanel = mgr.findWidget('dialogPanel') ?? bottomWin
    const drumHost = ensureOverlayHost(
      drumPanel,
      'drum-dialogue',
      drumPanel === bottomWin
        ? { left: 196, top: 52, width: 410, height: 105 }
        : { left: 0, top: 0, width: 410, height: 105 },
    )
    if (!drumHost) return

    const floatDlgHost = ensureOverlayHost(bottomWin, 'world-dialogue-responses', {
      left: 196,
      top: -136,
      width: 410,
      height: 128,
    })
    this.maybeTriggerCrashSiteOpeningDialogue()
    const retailDlg =
      this.activeWindow === 'none' && !this.showMessageLogInDrum && this.activeBottomDrum === 'dialogPanel'
        ? this.resolveRetailDialogueNode()
        : null
    if (retailDlg && floatDlgHost) {
      const reactLabel =
        retailDlg.reaction >= 80
          ? 'Friendly'
          : retailDlg.reaction >= 60
            ? 'Courteous'
            : retailDlg.reaction >= 40
              ? 'Neutral'
              : 'Suspicious'
      drumHost.innerHTML = `
        <div class="oa-drum-npc-status" data-arcanum-dialogue-target="true">
          <div class="oa-drum-npc-title">${renderBitmapTextHtml(this.client.guiManager, 'morph15font', retailDlg.npcName, { color: '#ffffff' })}</div>
          <div class="oa-drum-npc-meta">
            <span>Reaction: ${retailDlg.reaction} (${reactLabel})</span>
            <span>Level: ${retailDlg.level}</span>
          </div>
          <div class="oa-drum-npc-bars">
            <div class="oa-drum-npc-bar-row"><div class="oa-drum-npc-bar oa-drum-npc-bar--hp"></div><span class="oa-drum-npc-pct oa-drum-npc-pct--hp">100%</span></div>
            <div class="oa-drum-npc-bar-row"><div class="oa-drum-npc-bar oa-drum-npc-bar--ft"></div><span class="oa-drum-npc-pct oa-drum-npc-pct--ft">100%</span></div>
          </div>
        </div>`
      floatDlgHost.style.display = 'block'
      floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
      floatDlgHost.innerHTML = `
        <div class="oa-world-dialogue-box oa-world-dialogue-box--retail">
          <div class="oa-world-dialogue-npc" data-retail-dialogue-npc="true">${escapeHtml(retailDlg.npcText)}</div>
          <div class="oa-world-dialogue-opts">
            ${retailDlg.options
              .map(
                opt =>
                  `<button type="button" class="oa-world-dialogue-opt" data-retail-dlg-target="${opt.target}" data-retail-dlg-barter="${opt.barter ? '1' : '0'}" data-retail-dlg-effects="${escapeHtml(opt.effects ?? '')}">${escapeHtml(opt.text)}</button>`,
              )
              .join('')}
            ${retailDlg.options.length === 0 ? `<button type="button" class="oa-world-dialogue-opt" data-retail-dlg-target="0" data-retail-dlg-barter="0" data-retail-dlg-effects="">Farewell.</button>` : ''}
          </div>
        </div>`
      floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-retail-dlg-target]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const curDlg = this.activeRetailDialogue
          if (curDlg) this.metDialoguePaths.add(curDlg.dlgPath)
          const eff = btn.getAttribute('data-retail-dlg-effects') ?? ''
          if (eff) this.applyRetailDialogueEffects(eff)
          if (!this.activeRetailDialogue) {
            this.scheduleSync(0)
            return
          }
          if (btn.getAttribute('data-retail-dlg-barter') === '1') {
            const dlgSnap = this.activeRetailDialogue
            this.activeRetailDialogue = null
            this.openRetailBarter(dlgSnap.npcName, dlgSnap.npcSourceId ?? '', dlgSnap.npcNameIndex)
            return
          }
          let target = Number(btn.getAttribute('data-retail-dlg-target') ?? '0')
          const joSuccessM = /\bjo\s*\d+\s+(\d+)\b/i.exec(eff)
          if (joSuccessM) {
            const joNode = Number(joSuccessM[1])
            if (this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === joNode)) {
              target = joNode
            }
          }
          const etBranchM = /\b(et|mt)\s*(\d+)\s+(\d+)\b/i.exec(eff)
          if (etBranchM) {
            const opKind = etBranchM[1]!.toLowerCase()
            const skIdx = Number(etBranchM[2])
            const eligibleNode = Number(etBranchM[3])
            const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
            if (skMeta) {
              const skState = this.getEffectiveSkillState(skMeta.id)
              const reqRanks = opKind === 'mt' ? 5 : 3
              const reqTier = opKind === 'mt' ? 2 : 1
              if (skState.ranks >= reqRanks && skState.tierNum >= reqTier) {
                if (this.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === eligibleNode)) {
                  target = eligibleNode
                }
              } else {
                this.pushLog(
                  `${this.activeRetailDialogue.npcName}: "${opKind === 'mt' ? 'Master' : 'Expert'} training in ${skMeta.label} requires ${opKind === 'mt' ? 'Expert' : 'Apprentice'} status and Rank ${reqRanks} (currently Rank ${skState.ranks})."`,
                )
              }
            }
          }
          if (!Number.isFinite(target) || target === 0) {
            this.activeRetailDialogue = null
          } else if (target < 0) {
            const p = this.resolveNegativeDialogueScriptTarget(this.activeRetailDialogue.dlgPath, Math.abs(target))
            this.pendingDialogueScriptPromise = p
            void p.finally(() => {
              if (this.pendingDialogueScriptPromise === p) this.pendingDialogueScriptPromise = null
            })
            return
          } else {
            this.activeRetailDialogue.nodeId = target
          }
          this.scheduleSync(0)
        }
      })
      return
    }
    if (coopDlg?.pendingVote && floatDlgHost) {
      drumHost.innerHTML = ''
      floatDlgHost.style.display = 'block'
      floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
      floatDlgHost.innerHTML = `
        <div class="oa-world-dialogue-box">
          <div class="oa-world-dialogue-npc" data-coop-dialogue-prompt="true">${escapeHtml(coopDlg.pendingVote.prompt)}</div>
          <div class="oa-world-dialogue-opts">
            ${coopDlg.pendingVote.options
              .map(
                (opt, idx) =>
                  `<button type="button" class="oa-world-dialogue-opt" data-coop-vote="${escapeHtml(opt)}">${idx + 1}. ${escapeHtml(opt)}</button>`,
              )
              .join('')}
            <button type="button" class="oa-world-dialogue-opt" data-action="arcanum-end-dialogue">Farewell.</button>
          </div>
        </div>`
      floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-coop-vote]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const choice = btn.getAttribute('data-coop-vote')
          if (choice) void this.dispatchBeta('coop-dialogue-vote', { npcId: coopDlg.npcId, choiceId: choice })
        }
      })
      floatDlgHost
        .querySelector<HTMLButtonElement>('[data-action="arcanum-end-dialogue"]')
        ?.addEventListener('click', e => {
          e.stopPropagation()
          void this.dispatchBeta('coop-dialogue-close', { npcId: coopDlg.npcId })
          if (this.activeWindow === 'dialogue') this.activeWindow = 'none'
        })
      return
    }

    if (npcConv && floatDlgHost) {
      drumHost.innerHTML = ''
      floatDlgHost.style.display = 'block'
      floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
      const lines = npcConv.text ?? npcConv.message ?? ''
      const opts = npcConv.options ?? []
      floatDlgHost.innerHTML = `
        <div class="oa-world-dialogue-box">
          <div class="oa-world-dialogue-npc">${escapeHtml(lines)}</div>
          <div class="oa-world-dialogue-opts">
            ${opts
              .map(
                (opt, idx) =>
                  `<button type="button" class="oa-world-dialogue-opt" data-conv-opt="${escapeHtml(opt.id)}">${idx + 1}. ${escapeHtml(opt.text)}</button>`,
              )
              .join('')}
            <button type="button" class="oa-world-dialogue-opt" data-action="arcanum-end-dialogue">Farewell.</button>
          </div>
        </div>`
      floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-conv-opt]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const id = btn.getAttribute('data-conv-opt')
          if (id) void this.client.replyConversation(id)
        }
      })
      floatDlgHost
        .querySelector<HTMLButtonElement>('[data-action="arcanum-end-dialogue"]')
        ?.addEventListener('click', e => {
          e.stopPropagation()
          void this.client.closeConversation()
        })
      return
    }

    if (floatDlgHost) {
      floatDlgHost.style.display = 'none'
      floatDlgHost.removeAttribute('data-arcanum-window')
      floatDlgHost.innerHTML = ''
    }

    drumHost.removeAttribute('data-arcanum-window')
    if (this.showMessageLogInDrum) {
      drumHost.innerHTML = `
        <div class="oa-drum-dialogue oa-drum-log">
          ${this.actionLog
            .slice(-6)
            .map(line => `<div class="oa-log-line">• ${escapeHtml(line)}</div>`)
            .join('')}
        </div>`
      return
    }

    if (target) {
      const livingTarget =
        target.kind !== 'container' && target.kind !== 'corpse' && target.kind !== 'door' && target.kind !== 'object'
      drumHost.innerHTML = `
        <div class="oa-drum-target" data-arcanum-target-bar="true">
          <div class="oa-drum-target-actions">
            ${livingTarget ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-talk-coop">Talk</button>` : ''}
            ${livingTarget ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-attack-target">Attack</button>` : ''}
            ${target.corpseId || target.kind === 'corpse' || target.kind === 'container' ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-loot-target">Loot</button>` : ''}
            <button type="button" class="oa-sprite-mini-btn" data-action="arcanum-clear-target">×</button>
          </div>
        </div>`
      drumHost.querySelector<HTMLButtonElement>('[data-action="arcanum-talk-coop"]')?.addEventListener('click', e => {
        e.stopPropagation()
        const snapObj = this.controller.viewModel.snapshot as { mapId?: string } | null | undefined
        const clientMap = (this.client as unknown as { map?: { id?: string; name?: string } }).map
        const mapName = snapObj?.mapId || clientMap?.id || clientMap?.name || ''
        const dlgPath = this.resolveNpcDialoguePath(mapName, target.id, target.name || '')
        if (dlgPath) {
          void this.openRetailDialogue(dlgPath, target.name || 'Human Villager', target.hostile ? 15 : 63, 1)
          return
        }
        void this.dispatchBeta('coop-dialogue-open', {
          npcId: target.id,
          prompt: `Negotiating with ${target.name}`,
          options: ['Inquire about rumours', 'Offer assistance', 'Take my leave'],
        })
      })
      drumHost
        .querySelector<HTMLButtonElement>('[data-action="arcanum-attack-target"]')
        ?.addEventListener('click', e => {
          e.stopPropagation()
          if (target.id.includes('/Sector/')) {
            void this.attackWorldEntity(target.id)
          } else if (vm.calledShot !== 'none') {
            void this.dispatchBeta('called-shot', { targetId: target.id, zone: vm.calledShot })
          } else {
            void this.dispatchBeta('npc-attack', { targetNpcId: target.id })
          }
        })
      drumHost.querySelector<HTMLButtonElement>('[data-action="arcanum-loot-target"]')?.addEventListener('click', e => {
        e.stopPropagation()
        if (target.id.includes('/Sector/')) {
          void this.interactWithWorldEntity(target.id)
        } else {
          void this.dispatchBeta('loot-corpse', { corpseId: target.corpseId || target.id })
        }
      })
      drumHost
        .querySelector<HTMLButtonElement>('[data-action="arcanum-clear-target"]')
        ?.addEventListener('click', e => {
          e.stopPropagation()
          this.controller.setSelectedTarget(null)
          this.scheduleSync(0)
        })
    } else {
      drumHost.innerHTML = ''
    }
  }

  private renderSkillsDrum(): void {
    const mgr = this.client.guiManager
    const panel = mgr.findWidget('skillsPanel')
    const host = ensureOverlayHost(panel, 'skills-drum-labels', { left: 10, top: 73, width: 390, height: 22 })
    if (!host) return
    host.innerHTML = `<div class="oa-drum-caption-box">${escapeHtml(this.hoveredDrumCaption)}</div>`
    const btnMap: ReadonlyArray<readonly [string, string, string]> = [
      ['prowlSkillBtn', 'prowl', 'Prowl'],
      ['pickPocketSkillBtn', 'pickpocket', 'Pick Pocket'],
      ['trapsSkillBtn', 'spot-traps', 'Spot & Disarm Traps'],
      ['repairSkillBtn', 'repair', 'Repair'],
    ]
    for (const [wid, skillId, label] of btnMap) {
      const btn = (mgr.findWidget(`skillsPanel.${wid}`) ?? mgr.findWidget(wid))?.element
      if (btn instanceof HTMLElement) {
        btn.onmouseenter = () => {
          const cap = host.querySelector<HTMLElement>('.oa-drum-caption-box')
          if (cap) cap.textContent = label
        }
        btn.onmouseleave = () => {
          const cap = host.querySelector<HTMLElement>('.oa-drum-caption-box')
          if (cap) cap.textContent = ''
        }
        btn.oncontextmenu = e => {
          e.preventDefault()
          e.stopPropagation()
          this.bindEntryToQuickslot('skill', skillId, label)
        }
      }
    }
  }

  private resolveSpellIconUrl(college: string, rankIndex: number): string | null {
    const prefixMap: Record<string, string> = {
      conveyance: 'sconveyance',
      divination: 'sdivination',
      air: 'sair',
      earth: 'searth',
      fire: 'sfire',
      water: 'swater',
      force: 'sforce',
      mental: 'smental',
      meta: 'smeta',
      morph: 'smorph',
      nature: 'snature',
      'necromantic-white': 'sgoodnecro',
      'necromantic-black': 'sevilnecro',
      phantasm: 'sphantasm',
      summoning: 'ssummoning',
      temporal: 'stemporal',
    }
    const prefix = prefixMap[college] ?? 'sconveyance'
    const rank = Math.min(5, Math.max(1, rankIndex))
    return this.client.guiManager.getSprite(`${prefix}${rank}`)?.url ?? null
  }

  private resolveHotbarIconUrl(entry: { kind: string; targetId: string | null; label: string }): string | null {
    const mgr = this.client.guiManager
    if (entry.kind === 'spell' && entry.targetId) {
      const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === entry.targetId)
      if (sp) {
        const collegeSpells = ArcanumHudController.catalogs.spells.filter(s => s.college === sp.college)
        const rank = Math.max(1, collegeSpells.findIndex(s => s.spellId === sp.spellId) + 1)
        return this.resolveSpellIconUrl(sp.college, rank)
      }
      return mgr.getSprite('sconveyance1')?.url ?? null
    }
    if (entry.kind === 'skill') {
      const meta = (entry.targetId && ACTIVE_SKILL_META[entry.targetId]) || ACTIVE_SKILL_META.prowl!
      return mgr.getSprite(meta.sprite)?.url ?? null
    }
    if (entry.kind === 'schematic') {
      const sc = ArcanumHudController.catalogs.schematics.find(s => s.id === entry.targetId)
      return (
        this.resolveItemIconUrl({ label: sc?.name ?? entry.label }) ??
        this.resolveSchematicThumbUrl(sc?.name ?? entry.label)
      )
    }
    if (entry.kind === 'item') {
      return this.resolveItemIconUrl({ label: entry.label })
    }
    return null
  }

  private resolveSchematicThumbUrl(name: string): string | null {
    const sprite =
      SCHEMATIC_BLUEPRINT_BY_NAME[name.toLowerCase()] ??
      SCHEMATIC_DISCIPLINE_FALLBACK[this.selectedDiscipline] ??
      'Blankscheme'
    const url = this.client.guiManager.getSprite(sprite)?.url ?? null
    if (url) preloadDynamicIconUrls([url])
    return url
  }

  private renderSpellsDrum(): void {
    const mgr = this.client.guiManager
    const panel = mgr.findWidget('spellsPanel')
    const host = ensureOverlayHost(panel, 'spells-drum-slots', { left: 0, top: 0, width: 410, height: 107 })
    if (!host) return
    const known = new Set(this.controller.viewModel.snapshot?.actor.knownSpells ?? [])
    const collegesHtml = COLLEGE_ORDER.map((colId, idx) => {
      const colSpells = ArcanumHudController.catalogs.spells.filter(s => s.college === colId)
      const hasKnownInCol = colSpells.some(s => isSpellKnownInSet(known, s))
      const isSelected = colId === this.selectedCollege
      const runeSprite = mgr.getSprite(COLLEGE_BUTTON_SPRITES[colId] ?? 'sconveyance')
      const runeUrl = runeSprite?.url ?? null
      const frame = runeSprite?.getFrame(isSelected ? 1 : 0)
      const colLabel = colId.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())
      return `<button type="button" class="oa-spellro-college${isSelected ? ' is-selected' : ''}${hasKnownInCol ? ' has-known' : ''}" data-drum-col="${colId}" data-drum-cap="${escapeHtml(colLabel)}" style="left:${5 + idx * 25}px;top:6px;${runeUrl && (hasKnownInCol || isSelected) ? `background-image:url('${escapeHtml(runeUrl)}');background-position:-${frame?.left ?? 0}px -${frame?.top ?? 0}px` : ''}" title="${escapeHtml(colLabel)}"></button>`
    }).join('')

    const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === this.selectedCollege)
    const slotsHtml = spells
      .slice(0, 5)
      .map((sp, i) => {
        const isKnown = isSpellKnownInSet(known, sp)
        const iconUrl = this.resolveSpellIconUrl(sp.college, i + 1)
        return `<button type="button" class="oa-spellro-slot${isKnown ? ' is-known' : ''}" data-qspell="${sp.spellId}" data-qspell-name="${escapeHtml(sp.name)}" data-qspell-known="${isKnown ? '1' : '0'}" data-drum-cap="${escapeHtml(`${sp.name} (${sp.fatigueCost} FT)`)}" style="left:${88 + i * 50}px;top:36px;${iconUrl && isKnown ? `background-image:url('${escapeHtml(iconUrl)}')` : ''}" title="${escapeHtml(sp.name)} (${sp.fatigueCost} FT)">
      </button>`
      })
      .join('')

    host.innerHTML = `${collegesHtml}${slotsHtml}<div class="oa-drum-caption-box oa-drum-caption-box--spellro"></div>`

    const capEl = host.querySelector<HTMLElement>('.oa-drum-caption-box--spellro')
    host.querySelectorAll<HTMLElement>('[data-drum-cap]').forEach(el => {
      el.onmouseenter = () => {
        if (capEl) capEl.textContent = el.getAttribute('data-drum-cap') ?? ''
      }
      el.onmouseleave = () => {
        if (capEl) capEl.textContent = ''
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-drum-col]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const col = btn.getAttribute('data-drum-col')
        if (col) {
          this.selectedCollege = col
          this.scheduleSync(0)
        }
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-qspell]').forEach(btn => {
      const id = Number(btn.getAttribute('data-qspell'))
      const name = btn.getAttribute('data-qspell-name') ?? 'Spell'
      const isKnown = btn.getAttribute('data-qspell-known') === '1'
      btn.onclick = e => {
        e.stopPropagation()
        void (isKnown ? this.castSpellOnWorldTarget(id) : this.learnSpell(id))
      }
      btn.oncontextmenu = e => {
        e.preventDefault()
        e.stopPropagation()
        this.bindEntryToQuickslot('spell', String(id), name)
      }
    })
  }

  private renderSchematicsDrum(): void {
    const panel = this.client.guiManager.findWidget('schematicsPanel')
    const host = ensureOverlayHost(panel, 'schematics-drum-slots', { left: 48, top: 10, width: 310, height: 88 })
    if (!host) return
    const list = this.currentDisciplineSchematics().slice(0, 4)
    host.innerHTML = `
      <div class="oa-drum-quick-title">${escapeHtml(this.selectedDiscipline.replace('-', ' ').toUpperCase())}</div>
      <div class="oa-drum-quick-row">
        ${list
          .map(sc => {
            const iconUrl = this.resolveSchematicThumbUrl(sc.name)
            return `<button type="button" class="oa-drum-quick-card oa-drum-quick-card--icon" data-qschem="${escapeHtml(sc.id)}" data-qschem-name="${escapeHtml(sc.name)}" title="${escapeHtml(sc.name)} — Left-click: Assemble · Right-click: Bind to Quickslot">
            ${iconUrl ? `<img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(sc.name)}" />` : ''}
          </button>`
          })
          .join('')}
      </div>`
    host.querySelectorAll<HTMLButtonElement>('[data-qschem]').forEach(btn => {
      const id = btn.getAttribute('data-qschem') ?? ''
      const name = btn.getAttribute('data-qschem-name') ?? 'Craft'
      btn.onclick = e => {
        e.stopPropagation()
        void this.craftRetailOrBetaSchematic(id)
      }
      btn.oncontextmenu = e => {
        e.preventDefault()
        e.stopPropagation()
        this.bindEntryToQuickslot('schematic', id, name)
      }
    })
  }

  private resolveItemVisual(item: { label: string; prototypeId?: number }): ResolvedItemVisual {
    const mgr = this.client.guiManager
    const directMeta =
      item.prototypeId !== undefined && item.prototypeId < 6000 ? mgr.getItemIcon?.(item.prototypeId) : undefined
    const lower = item.label.toLowerCase()
    const fallbackIdx =
      lower.includes('gold') || lower.includes('coin')
        ? 3000
        : lower.includes('lockpick')
          ? 9010
          : lower.includes('passport') ||
              lower.includes('matchbook') ||
              lower.includes('note') ||
              lower.includes('letter') ||
              lower.includes('book') ||
              lower.includes('schematic') ||
              lower.includes('journal')
            ? 8008
            : lower.includes('newspaper') || lower.includes('tarantian')
              ? 8006
              : lower.includes('camera')
                ? 9052
                : lower.includes('large capacitor')
                  ? 9035
                  : lower.includes('capacitor')
                    ? 9029
                    : lower.includes('filament')
                      ? 9032
                      : lower.includes('metal plate')
                        ? 9028
                        : lower.includes('metal shaving')
                          ? 9054
                          : lower.includes('metal casing')
                            ? 9109
                            : lower.includes('metal can')
                              ? 9106
                              : lower.includes('sheet metal')
                                ? 9064
                                : lower.includes('dwarven steel')
                                  ? 4100
                                  : lower.includes('steel')
                                    ? 9065
                                    : lower.includes('hilt') || lower.includes('guard')
                                      ? 9027
                                      : lower.includes('wine') ||
                                          lower.includes('whiskey') ||
                                          lower.includes('brandy') ||
                                          lower.includes('ale') ||
                                          lower.includes('rum')
                                        ? 4009
                                        : lower.includes('ring')
                                          ? 2700
                                          : lower.includes('amulet') ||
                                              lower.includes('medallion') ||
                                              lower.includes('necklace')
                                            ? 2802
                                            : lower.includes('dagger') || lower.includes('knife')
                                              ? 40
                                              : lower.includes('2h') || lower.includes('greatsword')
                                                ? 60
                                                : lower.includes('sword') ||
                                                    lower.includes('blade') ||
                                                    lower.includes('rapier') ||
                                                    lower.includes('axe')
                                                  ? 49
                                                  : lower.includes('rifle') || lower.includes('carbine')
                                                    ? 201
                                                    : lower.includes('gun') ||
                                                        lower.includes('pistol') ||
                                                        lower.includes('revolver') ||
                                                        lower.includes('flintlock')
                                                      ? 120
                                                      : lower.includes('bullet')
                                                        ? 1020
                                                        : lower.includes('arrow')
                                                          ? 1000
                                                          : lower.includes('jacket') ||
                                                              lower.includes('suit') ||
                                                              lower.includes('coat')
                                                            ? 2020
                                                            : lower.includes('armor') ||
                                                                lower.includes('leather') ||
                                                                lower.includes('mail') ||
                                                                /\bplate\b/.test(lower)
                                                              ? 2040
                                                              : lower.includes('helmet') || lower.includes('helm')
                                                                ? 2400
                                                                : lower.includes('hat') ||
                                                                    /\bcap\b/.test(lower) ||
                                                                    lower.includes('chapeau')
                                                                  ? 2406
                                                                  : lower.includes('glove') ||
                                                                      lower.includes('gauntlet')
                                                                    ? 2503
                                                                    : lower.includes('shoe')
                                                                      ? 2603
                                                                      : lower.includes('boot')
                                                                        ? 2600
                                                                        : lower.includes('shield')
                                                                          ? 2300
                                                                          : lower.includes('key')
                                                                            ? 6000
                                                                            : lower.includes('pure ore')
                                                                              ? 9063
                                                                              : lower.includes('dwarven ore')
                                                                                ? 9057
                                                                                : lower.includes('iron ore') ||
                                                                                    lower.includes('ore')
                                                                                  ? 9061
                                                                                  : lower.includes('charcoal')
                                                                                    ? 9111
                                                                                    : lower.includes('coal')
                                                                                      ? 9093
                                                                                      : lower.includes('lantern')
                                                                                        ? 9052
                                                                                        : lower.includes('wire')
                                                                                          ? 9060
                                                                                          : lower.includes(
                                                                                                'black powder',
                                                                                              )
                                                                                            ? 9041
                                                                                            : lower.includes(
                                                                                                  'saltpeter',
                                                                                                )
                                                                                              ? 9101
                                                                                              : lower.includes(
                                                                                                    'chassis',
                                                                                                  )
                                                                                                ? 9045
                                                                                                : lower.includes(
                                                                                                      'barrel',
                                                                                                    )
                                                                                                  ? 9117
                                                                                                  : lower.includes(
                                                                                                        'large spring',
                                                                                                      )
                                                                                                    ? 9009
                                                                                                    : lower.includes(
                                                                                                          'spring',
                                                                                                        )
                                                                                                      ? 9013
                                                                                                      : lower.includes(
                                                                                                            'large gear',
                                                                                                          )
                                                                                                        ? 9008
                                                                                                        : lower.includes(
                                                                                                              'gear',
                                                                                                            )
                                                                                                          ? 9027
                                                                                                          : lower.includes(
                                                                                                                'ginka',
                                                                                                              )
                                                                                                            ? 4012
                                                                                                            : lower.includes(
                                                                                                                  'kadura',
                                                                                                                )
                                                                                                              ? 4013
                                                                                                              : lower.includes(
                                                                                                                    'coca',
                                                                                                                  )
                                                                                                                ? 4005
                                                                                                                : lower.includes(
                                                                                                                      'tobacco',
                                                                                                                    )
                                                                                                                  ? 4017
                                                                                                                  : lower.includes(
                                                                                                                        'fatigue restorer',
                                                                                                                      )
                                                                                                                    ? 4009
                                                                                                                    : lower.includes(
                                                                                                                          'venom',
                                                                                                                        )
                                                                                                                      ? 4018
                                                                                                                      : lower.includes(
                                                                                                                            'carbolic',
                                                                                                                          )
                                                                                                                        ? 4024
                                                                                                                        : lower.includes(
                                                                                                                              'bromide',
                                                                                                                            )
                                                                                                                          ? 9098
                                                                                                                          : lower.includes(
                                                                                                                                'stearic',
                                                                                                                              )
                                                                                                                            ? 9115
                                                                                                                            : lower.includes(
                                                                                                                                  'pill',
                                                                                                                                ) ||
                                                                                                                                lower.includes(
                                                                                                                                  'sulfur',
                                                                                                                                )
                                                                                                                              ? 4036
                                                                                                                              : lower.includes(
                                                                                                                                    'catalyst',
                                                                                                                                  )
                                                                                                                                ? 4077
                                                                                                                                : lower.includes(
                                                                                                                                      'root',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'stem',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'herb',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'leaf',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'flower',
                                                                                                                                    ) ||
                                                                                                                                    lower.includes(
                                                                                                                                      'witchbane',
                                                                                                                                    )
                                                                                                                                  ? 4014
                                                                                                                                  : lower.includes(
                                                                                                                                        'salve',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'potion',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'heal',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'elixir',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'tonic',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'liquid',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'acid',
                                                                                                                                      ) ||
                                                                                                                                      lower.includes(
                                                                                                                                        'poison',
                                                                                                                                      )
                                                                                                                                    ? 4000
                                                                                                                                    : 4001
    const meta = directMeta ?? mgr.getItemIcon?.(fallbackIdx) ?? mgr.getItemIcon?.(4000) ?? mgr.getItemIcon?.(20)
    const width = meta?.width ?? 28
    const height = meta?.height ?? 28
    const cols = Math.max(1, Math.min(4, Math.ceil(width / 32)))
    const rows = Math.max(1, Math.min(5, Math.ceil(height / 32)))
    const url = meta?.assetUrl ?? null
    if (url) preloadDynamicIconUrls([url])
    return {
      url,
      width,
      height,
      cols,
      rows,
    }
  }

  private resolveItemIconUrl(item: { label: string; prototypeId?: number }): string | null {
    return this.resolveItemVisual(item).url
  }

  private resolveItemIconHtml(item: { label: string; prototypeId?: number }): string {
    const visual = this.resolveItemVisual(item)
    if (visual.url) return `<img src="${escapeHtml(visual.url)}" alt="" class="oa-inv-cell-img" />`
    return `<span class="oa-inv-cell-glyph">${escapeHtml(item.label.slice(0, 2).toUpperCase())}</span>`
  }

  private previewItemInDialogDrum(label: string, detail = ''): void {
    const mgr = this.client.guiManager
    const nameW = mgr.findWidget('dialogPanel.name')
    nameW?.setValue(label)
    mgr.findWidget('dialogPanel.reaction')?.setValue(detail)
  }

  private renderPartyMemberSwitcherHtml(): string {
    const names = [
      ...new Set([...this.recruitedNpcNames, ...(this.latestCompanions?.companions.map(c => c.label) ?? [])]),
    ]
    if (names.length === 0) return ''
    return `
      <div class="oa-party-switcher" data-oa-party-switcher="true">
        <button type="button" class="oa-party-switch-pill${this.inspectedCompanionName === null ? ' is-active' : ''}" data-party-inspect="__hero__">${escapeHtml(this.heroIdentity.name.split(' ')[0] ?? 'Hero')}</button>
        ${names
          .slice(0, 4)
          .map(
            n =>
              `<button type="button" class="oa-party-switch-pill${this.inspectedCompanionName === n ? ' is-active' : ''}" data-party-inspect="${escapeHtml(n)}">${escapeHtml(n.split(' ')[0] ?? n)}</button>`,
          )
          .join('')}
      </div>`
  }

  private bindPartyMemberSwitcher(root: HTMLElement): void {
    root.querySelectorAll<HTMLButtonElement>('[data-party-inspect]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const target = btn.getAttribute('data-party-inspect')
        this.inspectedCompanionName = !target || target === '__hero__' ? null : target
        this.scheduleSync(0)
      }
    })
  }

  private renderPaperdoll(): void {
    const mgr = this.client.guiManager
    const charWin = mgr.findWidget('charWin')
    if (!charWin) return
    charWin.element?.setAttribute('data-arcanum-window', 'inventory')
    if (!charWin.getSprite?.()) charWin.setSprite('PDoll')

    const compName = this.inspectedCompanionName
      ? this.resolveCanonicalCompanionName(this.inspectedCompanionName)
      : null
    if (this.inspectedCompanionName && !compName) {
      this.inspectedCompanionName = null
    }
    charWin.element?.setAttribute('data-inspected-member', compName ?? 'hero')

    const items: readonly ItemRow[] = this.getUnifiedInventoryItems()
    let equippedBySlot: Map<EquipmentSlot, ItemRow>
    let compPack: ItemRow[] = []
    let st = 8
    let dx = 8
    const snap = this.controller.viewModel.snapshot

    if (compName) {
      const prof = this.resolveCompanionProfile(compName)
      const gear = this.ensureCompanionGearInitialized(compName)
      equippedBySlot = new Map<EquipmentSlot, ItemRow>(gear.equipped)
      compPack = gear.pack
      st = prof.attributes.strength
      dx = prof.attributes.dexterity
    } else {
      equippedBySlot = new Map<EquipmentSlot, ItemRow>(this.localEquippedSlots)
      for (const it of items) {
        if (it.equippedSlot) equippedBySlot.set(it.equippedSlot, it)
      }
      st = snap?.actor.attributes.strength ?? 8
      dx = snap?.actor.attributes.dexterity ?? 8
    }

    // CVR* sprites are the dark-grey equipment watermark silhouettes; show them when a slot is empty
    // and hide them when an item is equipped so the item sprite sits over clean black grid cells!
    for (const def of PAPERDOLL_SLOT_RECTS) {
      const cvr = mgr.findWidget(`charWin.${def.widgetId}`) ?? mgr.findWidget(def.widgetId)
      if (equippedBySlot.has(def.slot)) cvr?.hide()
      else cvr?.show()
    }

    // Top Party Switcher Strip (`[102, 5]`, 246x22)
    const switcherHost = ensureOverlayHost(charWin, 'paperdoll-switcher', { left: 102, top: 5, width: 246, height: 22 })
    if (switcherHost) {
      const swHtml = this.renderPartyMemberSwitcherHtml()
      setOverlayHtml(switcherHost, swHtml, () => this.bindPartyMemberSwitcher(switcherHost))
    }

    // Top-right Encumbrance Plaque (`[145, 30]`, 192x48 inside PDoll, matching Oracle 145..270, 32..72)
    const dollHost = ensureOverlayHost(charWin, 'paperdoll-status', { left: 145, top: 30, width: 192, height: 48 })
    if (dollHost) {
      if (compName) {
        const compAll = [...equippedBySlot.values(), ...compPack]
        const weight = Math.round(compAll.reduce((sum, it) => sum + 12 * Math.max(1, it.quantity ?? 1), 0))
        const capacity = st * 500
        const ratio = capacity > 0 ? weight / capacity : 0
        const encLabel =
          ratio > 1 ? 'overloaded' : ratio > 0.75 ? 'heavy' : ratio > 0.5 ? 'medium' : ratio > 0.25 ? 'light' : 'none'
        setOverlayHtml(
          dollHost,
          `
          <div class="oa-pdoll-summary">
            <div style="color:#f4d258">${escapeHtml(compName)} · ${weight} stone</div>
            <div>Encumbrance: ${encLabel} (${capacity})</div>
            <div>Speed: ${dx} · Pack: ${compPack.length} item${compPack.length === 1 ? '' : 's'}</div>
          </div>`,
        )
      } else {
        const carry = this.latestInventory?.carrying
        const snapItems = snap?.actor.inventory ?? []
        const estimatedItemsWeight =
          items.length > 0
            ? items.reduce((sum, item) => {
                const rawWeight = Number((item as { weight?: number }).weight)
                const perUnit =
                  Number.isFinite(rawWeight) && rawWeight > 0 ? rawWeight : /gold|coin/i.test(item.label) ? 0 : 10
                return sum + perUnit * Math.max(1, item.quantity ?? 1)
              }, 0)
            : snapItems.reduce((sum, item) => {
                const rawWeight = Number((item as { weight?: number }).weight)
                const perUnit =
                  Number.isFinite(rawWeight) && rawWeight > 0
                    ? rawWeight
                    : item.category === 'gold' || /gold|coin/i.test(item.name)
                      ? 0
                      : 10
                return sum + perUnit * Math.max(1, item.quantity ?? 1)
              }, 0)
        const totalItemCount = items.length > 0 ? items.length : snapItems.length
        const baseWeight =
          carry && carry.supported && (carry.weight > 0 || totalItemCount === 0)
            ? Math.round(carry.weight)
            : Math.round(estimatedItemsWeight)
        const weight = baseWeight + this.extraCarriedStone
        const capacity = carry && carry.supported && carry.capacity > 0 ? Math.round(carry.capacity) : Math.max(300, Math.min(10000, st * 500))
        const enc = this.computeEncumbranceStatus(weight, capacity)
        const tonicSpeedBonus = this.activeTonicBuffs.reduce((s, b) => s + b.speedBonus, 0)
        const effSpeed = Math.max(1, dx - enc.speedPenalty + tonicSpeedBonus)
        const encColor =
          enc.band === 'overloaded'
            ? '#ff6b6b'
            : enc.band === 'severe' || enc.band === 'heavy'
              ? '#f4a246'
              : enc.band === 'significant' || enc.band === 'medium'
                ? '#f4d258'
                : '#d8cfb8'
        const speedSuffix = tonicSpeedBonus > 0 ? ` (+${tonicSpeedBonus})` : enc.speedPenalty > 0 ? ` (-${enc.speedPenalty})` : ''
        setOverlayHtml(
          dollHost,
          `
          <div class="oa-pdoll-summary" data-encumbrance-band="${enc.band}" data-carried-weight="${weight}" data-carry-capacity="${capacity}">
            <div>Total weight: ${weight} stone</div>
            <div style="color:${encColor}">Encumbrance: ${enc.band} (${capacity})</div>
            <div>Speed: ${effSpeed}${speedSuffix}</div>
          </div>`,
        )
      }
    }

    // Interactive Equipment Slots (`[0, 0]`, 358x400 overlay matching exact PDoll slot coords)
    const slotsHost = ensureOverlayHost(charWin, 'paperdoll-slots', { left: 0, top: 0, width: 358, height: 400 })
    if (slotsHost) {
      slotsHost.style.pointerEvents = 'none'
      const compWpnBonus = compName ? this.computeCompanionWeaponBonus(compName).bonus : 0
      const atkBonus = Math.max(0, dx - 5) + (equippedBySlot.has('weapon') ? 4 + compWpnBonus : 0)
      const defBonus = Math.max(0, dx - 6) + equippedBySlot.size * 2
      const atkBmp = renderBitmapTextHtml(mgr, 'latinxcn30font', String(atkBonus), {
        color: '#ffffff',
        align: 'right',
        shadow: false,
      })
      const defBmp = renderBitmapTextHtml(mgr, 'latinxcn30font', String(defBonus), {
        color: '#ffffff',
        align: 'left',
        shadow: false,
      })

      const compPackStripHtml =
        compName && compPack.length > 0
          ? `<div class="oa-comp-pack-strip" style="pointer-events:auto">
            ${compPack
              .slice(0, 4)
              .map(
                pi =>
                  `<button type="button" class="oa-comp-pack-chip" data-comp-take="${escapeHtml(pi.id)}" title="Click to return ${escapeHtml(pi.label)} to Hero backpack">↩ ${escapeHtml(pi.label)}${(pi.quantity ?? 1) > 1 ? ` ×${pi.quantity}` : ''}</button>`,
              )
              .join('')}
          </div>`
          : ''

      const slotsHtml =
        PAPERDOLL_SLOT_RECTS.map(def => {
          const eq = equippedBySlot.get(def.slot)
          const vis = eq ? this.resolveItemVisual(eq) : null
          const dur = eq ? this.getItemDurability(eq) : null
          const durLabel = dur
            ? ` · Cond ${dur.condition}/${dur.maxCondition}${dur.condition <= 0 ? ' [BROKEN]' : ''}`
            : ''
          const condBadge =
            dur && dur.condition < dur.maxCondition
              ? `<span class="oa-pdoll-cond${dur.condition <= 0 ? ' is-broken' : ''}">${dur.condition}/${dur.maxCondition}</span>`
              : ''
          return `<button type="button" class="oa-pdoll-slot${eq ? ' is-filled' : ''}" data-pdoll-slot="${def.slot}" data-item-title="${escapeHtml(eq ? `${eq.label}${durLabel}` : def.label)}" style="left:${def.left}px;top:${def.top}px;width:${def.width}px;height:${def.height}px;pointer-events:auto" title="${escapeHtml(eq ? `${def.label}: ${eq.label}${durLabel} (Click to ${compName ? 'Take / Unequip' : 'Unequip'})` : `${def.label}${compName && this.selectedInventoryItemId ? ' — Click to Equip Selected Item on Follower' : ''}`)}">
            ${eq && vis?.url ? `<img src="${escapeHtml(vis.url)}" alt="${escapeHtml(eq.label)}" style="width:${Math.min(def.width - 2, vis.width)}px;height:${Math.min(def.height - 2, vis.height)}px" />` : ''}
            ${condBadge}
            ${eq ? `<span class="oa-sr-only">${escapeHtml(eq.label)}</span>` : ''}
          </button>`
        }).join('') +
        compPackStripHtml +
        `<div class="oa-pdoll-combat-num" style="left:75px;top:358px">${atkBmp}</div>
         <div class="oa-pdoll-combat-num" style="left:261px;top:358px">${defBmp}</div>`

      setOverlayHtml(slotsHost, slotsHtml, () => {
        slotsHost.querySelectorAll<HTMLButtonElement>('[data-comp-take]').forEach(btn => {
          btn.onclick = e => {
            e.stopPropagation()
            const itemId = btn.getAttribute('data-comp-take')
            if (compName && itemId) {
              void this.manageFollowerGear('take', compName, itemId)
            }
          }
        })
        slotsHost.querySelectorAll<HTMLButtonElement>('[data-pdoll-slot]').forEach(btn => {
          btn.onmouseenter = () => {
            const t = btn.getAttribute('data-item-title')
            if (t) this.previewItemInDialogDrum(t)
          }
          btn.onclick = e => {
            e.stopPropagation()
            const slot = btn.getAttribute('data-pdoll-slot') as EquipmentSlot | null
            if (!slot) return
            if (compName) {
              if (equippedBySlot.has(slot)) {
                void this.manageFollowerGear('take', compName, slot)
              } else if (this.selectedInventoryItemId) {
                void this.manageFollowerGear('equip', compName, this.selectedInventoryItemId)
              }
              return
            }
            const localEq = this.localEquippedSlots.get(slot)
            if (localEq) {
              this.localEquippedSlots.delete(slot)
              this.pushLog(`Unequipped ${localEq.label}.`)
              this.scheduleSync(0)
              return
            }
            const existing = (this.latestInventory?.items ?? []).find(r => r.equippedSlot === slot)
            if (existing) {
              void this.client.unequipInventorySlot(slot)
              this.pushLog(`Unequipped ${existing.label}.`)
            } else if (this.selectedInventoryItemId) {
              void this.useOrEquipInventoryItem(this.selectedInventoryItemId)
            }
          }
        })
      })
    }
  }

  private renderLootWindow(): void {
    const lootWin = this.client.guiManager.findWidget('lootWin')
    if (!lootWin) return
    lootWin.element?.setAttribute('data-arcanum-window', 'loot')

    const hdrHost = ensureOverlayHost(lootWin, 'loot-header', { left: 124, top: 42, width: 220, height: 54 })
    const containerItems = (this.latestContainer?.items ?? []).map(ci => ({
      ...ci,
      label: this.enrichItemLabel(ci.label, ci.prototypeId, ci.id),
    }))
    const containerTitle =
      this.latestContainer?.message && !this.latestContainer.message.includes('…')
        ? this.latestContainer.message
        : this.latestContainer?.kind === 'corpse'
          ? 'Corpse'
          : 'Container'
    if (hdrHost) {
      hdrHost.innerHTML = `
        <div class="oa-pdoll-summary">
          <div>${escapeHtml(containerTitle)} (${containerItems.length} items)</div>
          <div>Click item to transfer</div>
        </div>`
    }

    // Exact 10x8 32px spatial tile grid inside loot.png (`[8, 136, 320, 256]`)
    const gridHost = ensureOverlayHost(lootWin, 'loot-grid', { left: 8, top: 136, width: 320, height: 256 })
    if (gridHost) {
      const placed = packSpatialGrid(
        containerItems.map(ci => ({ item: ci, visual: this.resolveItemVisual(ci) })),
        10,
        8,
      )
      gridHost.innerHTML = `
        <div class="oa-spatial-grid" style="width:320px;height:256px">
          ${placed
            .map(({ item: ci, visual, col, row }) => {
              const cellW = visual.cols * 32 - 1
              const cellH = visual.rows * 32 - 1
              return `<button type="button" class="oa-spatial-item" data-loot-take="${escapeHtml(ci.id)}" data-item-title="${escapeHtml(ci.label)}" style="left:${col * 32}px;top:${row * 32}px;width:${cellW}px;height:${cellH}px" title="${escapeHtml(ci.label)}${ci.quantity > 1 ? ` (${ci.quantity})` : ''}">
              ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(ci.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(ci.label.slice(0, 3))}</span>`}
              ${ci.quantity > 1 ? `<span class="oa-spatial-qty">${ci.quantity}</span>` : ''}
            </button>`
            })
            .join('')}
        </div>`
      gridHost.querySelectorAll<HTMLButtonElement>('[data-loot-take]').forEach(btn => {
        btn.onmouseenter = () => {
          const t = btn.getAttribute('data-item-title')
          if (t) this.previewItemInDialogDrum(t)
        }
        btn.onclick = e => {
          e.stopPropagation()
          const itemId = btn.getAttribute('data-loot-take')
          if (itemId) {
            void this.lootCurrentContainer('take', itemId)
          }
        }
      })
    }
  }

  private renderBarterWindow(): void {
    const barterWin = this.client.guiManager.findWidget('barterWin')
    if (!barterWin) return
    barterWin.element?.setAttribute('data-arcanum-window', 'merchant')
    const m = this.latestMerchant

    const hdrHost = ensureOverlayHost(barterWin, 'barter-header', { left: 124, top: 34, width: 220, height: 64 })
    if (hdrHost) {
      hdrHost.innerHTML = `
        <div class="oa-pdoll-summary">
          <div>${escapeHtml(m?.speaker ?? 'Merchant')} · ${m?.merchantGold ?? 500} gold</div>
          <div class="oa-drum-target-actions" style="margin-top:3px;flex-wrap:wrap;gap:2px">
            <button type="button" class="oa-sprite-mini-btn" data-merch-svc="identify" title="Identify Enchanted Item (100g)">Identify</button>
            <button type="button" class="oa-sprite-mini-btn" data-merch-svc="repair" title="Repair All Weapons &amp; Armor (40g)">Repair</button>
            <button type="button" class="oa-sprite-mini-btn" data-merch-svc="heal" title="Heal Party Wounds (50g)">Heal</button>
            <button type="button" class="oa-sprite-mini-btn" data-merch-svc="inn-bed" title="Rent Safe Inn Room (25g)">Inn Bed</button>
            <button type="button" class="oa-sprite-mini-btn" data-merch-gamble="50" title="Wager 50 Gold at Dice (Gambling Skill)">Gamble</button>
          </div>
        </div>`
      hdrHost.querySelectorAll<HTMLButtonElement>('[data-merch-svc]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const svc = btn.getAttribute('data-merch-svc')
          if (svc === 'identify' || svc === 'repair' || svc === 'heal' || svc === 'inn-bed') {
            void this.useNpcService(svc, { npcName: m?.speaker })
          }
        }
      })
      hdrHost.querySelector<HTMLButtonElement>('[data-merch-gamble]')?.addEventListener('click', e => {
        e.stopPropagation()
        void this.gambleWithNpc(50, { npcName: m?.speaker })
      })
    }

    // Exact 10x8 32px spatial tile grid inside barterWin (`[18, 172, 320, 256]`)
    const stockHost = ensureOverlayHost(barterWin, 'barter-stock', { left: 18, top: 172, width: 320, height: 256 })
    if (stockHost) {
      const items = m?.items ?? []
      const offers = m?.offers ?? []
      const placed = packSpatialGrid(
        items.map(it => ({ item: it, visual: this.resolveItemVisual(it) })),
        10,
        8,
      )
      stockHost.innerHTML = `
        <div class="oa-spatial-grid" style="width:320px;height:256px">
          ${placed
            .map(({ item: it, visual, col, row }) => {
              const offer = offers.find(o => o.itemId === it.id)
              const cellW = visual.cols * 32 - 1
              const cellH = visual.rows * 32 - 1
              return `<button type="button" class="oa-spatial-item" data-merch-buy="${escapeHtml(offer?.offerId ?? '')}" data-item-title="${escapeHtml(it.label)}" data-item-price="${offer ? `${offer.price} gold` : ''}" style="left:${col * 32}px;top:${row * 32}px;width:${cellW}px;height:${cellH}px" title="${escapeHtml(it.label)}${offer ? ` (${offer.price} gold)` : ''}">
              ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(it.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(it.label.slice(0, 3))}</span>`}
              ${offer ? `<span class="oa-spatial-qty">${offer.price}g</span>` : ''}
            </button>`
            })
            .join('')}
        </div>`
      stockHost.querySelectorAll<HTMLButtonElement>('[data-merch-buy]').forEach(btn => {
        btn.onmouseenter = () => {
          const t = btn.getAttribute('data-item-title') ?? ''
          const p = btn.getAttribute('data-item-price') ?? ''
          if (t) this.previewItemInDialogDrum(t, p)
        }
        btn.onclick = e => {
          e.stopPropagation()
          const offerId = btn.getAttribute('data-merch-buy')
          if (!offerId) return
          if (this.activeRetailMerchant) {
            void this.barterRetailMerchant('buy', offerId)
            return
          }
          if (this.client.buyMerchant) void this.client.buyMerchant(offerId)
        }
      })
    }
  }

  private renderBackpack(): void {
    const invWin = this.client.guiManager.findWidget('inventoryWin')
    if (!invWin) return
    const unified = this.getUnifiedInventoryItems()
    const snap = this.controller.viewModel.snapshot
    const gold = snap?.actor.gold ?? 0

    const merged = unified.map(it => ({
      id: it.id,
      label: it.label,
      qty: it.quantity,
      type: it.type,
      equippedSlot: it.equippedSlot,
      equipSlots: it.equipSlots,
      prototypeId: it.prototypeId,
      ammunition: it.ammunition,
      virtualGold: false,
    }))

    // Only unequipped items occupy the 10x12 backpack grid; equipped items live on PDoll (matching Arcanum.exe)
    const unequipped = merged.filter(it => !it.equippedSlot)
    const hasGoldRow = unequipped.some(
      it => it.label.toLowerCase().includes('gold') || it.label.toLowerCase().includes('coin'),
    )
    const backpackEntries = [
      ...(gold > 0 && !hasGoldRow
        ? [
            {
              id: '__pc_gold__',
              label: `${gold} Gold Coins`,
              qty: gold,
              type: 'Gold',
              equippedSlot: undefined as EquipmentSlot | undefined,
              equipSlots: undefined as EquipmentSlot[] | undefined,
              prototypeId: 3000 as number | undefined,
              ammunition: undefined,
              virtualGold: true,
            },
          ]
        : []),
      ...unequipped,
    ]

    // Exact 10x12 32px spatial tile grid inside inventor.png (`[10, 8, 320, 384]`)
    const invHost = ensureOverlayHost(invWin, 'backpack-grid', { left: 10, top: 8, width: 320, height: 384 })
    if (invHost) {
      invHost.setAttribute('data-arcanum-window', 'inventory')
      const placed = packSpatialGrid(
        backpackEntries.map(it => ({ item: it, visual: this.resolveItemVisual(it) })),
        10,
        12,
      )
      const invHtml = `
        <div class="oa-spatial-grid" style="width:320px;height:384px">
          ${placed
            .map(({ item: it, visual, col, row }) => {
              const selected = this.selectedInventoryItemId === it.id
              const cellW = visual.cols * 32 - 1
              const cellH = visual.rows * 32 - 1
              const dur = !it.virtualGold ? this.getItemDurability(it) : null
              const isUnid = /^unidentified\b/i.test(it.label)
              const durSuffix = dur ? ` · Cond ${dur.condition}/${dur.maxCondition}` : ''
              const transferHint =
                this.inspectedCompanionName && !it.virtualGold
                  ? ` (Double-click to give/equip on ${this.inspectedCompanionName})`
                  : ''
              return `<button type="button" class="oa-spatial-item${selected ? ' is-selected' : ''}${isUnid ? ' is-unidentified' : ''}" data-inv-id="${escapeHtml(it.id)}" data-inv-name="${escapeHtml(`${it.label}${durSuffix}`)}" data-inv-gold="${it.virtualGold ? '1' : '0'}" style="left:${col * 32}px;top:${row * 32}px;width:${cellW}px;height:${cellH}px" title="${escapeHtml(it.label)}${!it.virtualGold && it.qty > 1 ? ` (×${it.qty})` : ''}${escapeHtml(durSuffix)}${escapeHtml(transferHint)}">
              ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(it.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(it.label.slice(0, 3))}</span>`}
              ${!it.virtualGold && it.qty > 1 ? `<span class="oa-spatial-qty">${it.qty}</span>` : ''}
              ${isUnid ? `<span class="oa-spatial-badge oa-spatial-badge--unid">?</span>` : dur && dur.condition < dur.maxCondition ? `<span class="oa-spatial-badge${dur.condition <= 0 ? ' is-broken' : ''}">${dur.condition}</span>` : ''}
            </button>`
            })
            .join('')}
        </div>`

      setOverlayHtml(invHost, invHtml, () => {
        invHost.querySelectorAll<HTMLButtonElement>('[data-inv-id]').forEach(btn => {
          const itemId = btn.getAttribute('data-inv-id') ?? ''
          const itemName = btn.getAttribute('data-inv-name') ?? 'Item'
          const isGold = btn.getAttribute('data-inv-gold') === '1'
          btn.onmouseenter = () => {
            this.previewItemInDialogDrum(itemName)
          }
          if (isGold) return
          btn.onclick = e => {
            e.stopPropagation()
            this.selectedInventoryItemId = itemId
            if (this.activeWindow === 'loot' && this.latestContainer?.targetId && this.latestContainer.canPut) {
              void this.client.putItem(this.latestContainer.targetId, itemId)
              return
            }
            if (this.activeWindow === 'merchant') {
              if (this.activeRetailMerchant) {
                void this.barterRetailMerchant('sell', itemId)
                return
              }
              if (this.latestMerchant?.sellOffers && this.client.sellMerchant) {
                const sell = this.latestMerchant.sellOffers.find(o => o.itemId === itemId)
                if (sell) {
                  void this.client.sellMerchant(sell.offerId)
                  return
                }
              }
            }
            this.scheduleSync(0)
          }
          btn.ondblclick = e => {
            e.stopPropagation()
            if (!itemId) return
            if (this.inspectedCompanionName) {
              const slot = this.inferEquipmentSlot({ label: itemName })
              void this.manageFollowerGear(slot ? 'equip' : 'give', this.inspectedCompanionName, itemId)
              return
            }
            void this.useOrEquipInventoryItem(itemId)
          }
          btn.oncontextmenu = e => {
            e.preventDefault()
            e.stopPropagation()
            this.bindEntryToQuickslot('item', itemId, itemName)
          }
        })
      })
    }

    // 5 Currency & Ammunition Counter Readouts on the right side of `Inventor` (`[368, 72]`, width 58, step 24px, centered)
    const ammoHost = ensureOverlayHost(invWin, 'ammo-counters', { left: 368, top: 72, width: 58, height: 124 })
    if (ammoHost) {
      ammoHost.style.pointerEvents = 'none'
      const countMatch = (kw: string) =>
        merged.filter(m => m.label.toLowerCase().includes(kw)).reduce((sum, m) => sum + m.qty, 0)
      const arrows = countMatch('arrow')
      const bullets = countMatch('bullet')
      const fuel = countMatch('fuel')
      const charges = countMatch('charge') + countMatch('cell')
      const rows = [gold, arrows, bullets, fuel, charges]
      setOverlayHtml(
        ammoHost,
        rows.map((val, i) => `<div class="oa-inv-ammo-val" style="top:${i * 24}px">${val}</div>`).join(''),
      )
    }
  }

  private renderCharacterAndSpells(): void {
    const mgr = this.client.guiManager
    const charEd = mgr.findWidget('characterEditor')
    if (!charEd) return
    const vm = this.controller.viewModel
    const snap = vm.snapshot

    const compName = this.inspectedCompanionName
      ? this.resolveCanonicalCompanionName(this.inspectedCompanionName)
      : null
    if (this.inspectedCompanionName && !compName) {
      this.inspectedCompanionName = null
    }
    const compProf = compName ? this.resolveCompanionProfile(compName) : null
    const compGear = compName ? this.ensureCompanionGearInitialized(compName) : null
    charEd.element?.setAttribute('data-inspected-member', compName ?? 'hero')

    const switcherHost = ensureOverlayHost(charEd, 'char-party-switcher', { left: 492, top: 6, width: 298, height: 22 })
    if (switcherHost) {
      const swHtml = this.renderPartyMemberSwitcherHtml()
      setOverlayHtml(switcherHost, swHtml, () => this.bindPartyMemberSwitcher(switcherHost))
    }

    const attrs: Readonly<Record<string, number>> = compProf ? compProf.attributes : (snap?.actor.attributes ?? {})
    const effAptitude = compProf ? compProf.aptitude : vm.aptitude
    const heroLv = snap?.actor.level ?? 1
    const effLevel = compProf ? Math.max(compProf.baseLevel, heroLv) : heroLv

    // Top Identity Plaque (`[134, 14]`, 354x68): 64x64 Portrait inside nameplate + authentic 2-column bio (matching parity-char-open.png)
    const idHost = ensureOverlayHost(charEd, 'identity-plaque', { left: 134, top: 14, width: 354, height: 68 })
    if (idHost) {
      if (compProf) {
        const compPortUrl = this.resolveNpcPortraitUrl(compProf.name, compProf.portraitFallback)
        const compNameBmp = renderBitmapTextHtml(mgr, 'morph15font', compProf.name, { color: '#f4d258' })
        const compHtml = `
          <div class="oa-char-id-plaque oa-char-id-plaque--authentic" data-hero-name="${escapeHtml(compProf.name)}" data-hero-race="${escapeHtml(compProf.race)}" data-hero-gender="${escapeHtml(compProf.gender)}" data-hero-age="${compProf.age}">
            <div class="oa-char-nameplate-port" title="${escapeHtml(compProf.name)} (${escapeHtml(compProf.schemeTitle)})">
              ${compPortUrl ? `<img src="${escapeHtml(compPortUrl)}" alt="${escapeHtml(compProf.name)}" />` : ''}
            </div>
            <div class="oa-char-nameplate-meta">
              <div class="oa-char-nameplate-title">${compNameBmp}</div>
              <div class="oa-char-nameplate-cols">
                <div>
                  <div>Level: ${effLevel}</div>
                  <div>Scheme: <strong class="oa-char-cp-val">${escapeHtml(compProf.schemeTitle.split(' ')[0] ?? 'Auto')}</strong></div>
                  <div>Order: ${escapeHtml((this.recruitedFollowerOrders.get(compProf.name) ?? 'follow').toUpperCase())}</div>
                </div>
                <div>
                  <div>Race: ${escapeHtml(compProf.race)}</div>
                  <div>Gender: ${escapeHtml(compProf.gender)}</div>
                  <div>Age: ${compProf.age}</div>
                </div>
              </div>
            </div>
          </div>`
        setOverlayHtml(idHost, compHtml)
      } else {
        const liveCp = this.latestCharacter?.supported ? this.latestCharacter.unspentPoints : 0
        const cp = snap?.actor.unspentPoints ?? liveCp
        const lv = snap?.actor.level ?? 1
        const xp = snap?.actor.experiencePoints ?? 0
        const { nextThreshold } = arcanumXpProgress(xp, lv)
        const xpNext = Math.max(0, nextThreshold - xp)
        const portUrl = this.getPortraitAssetUrl(false)
        const heroNameBmp = renderBitmapTextHtml(mgr, 'morph15font', this.heroIdentity.name, { color: '#f4d258' })
        const schemes = ArcanumHudController.catalogs.autoLevelSchemes
        const curScheme = schemes.find(s => s.id === this.selectedSchemeId) ?? schemes[0]
        const idHtml = `
          <div class="oa-char-id-plaque oa-char-id-plaque--authentic" data-hero-name="${escapeHtml(this.heroIdentity.name)}" data-hero-race="${escapeHtml(this.heroIdentity.race)}" data-hero-gender="${escapeHtml(this.heroIdentity.gender)}" data-hero-age="${this.heroIdentity.age}" data-hero-portrait="${escapeHtml(this.selectedPortraitBase)}" data-auto-scheme="${escapeHtml(curScheme?.id ?? 'melee-dodge')}">
            <button type="button" class="oa-char-nameplate-port" data-char-port="1" title="Click to cycle character portrait">
              ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : ''}
            </button>
            <div class="oa-char-nameplate-meta">
              <div class="oa-char-nameplate-title">
                <span>${heroNameBmp}</span>
                <span class="oa-char-autoscheme-bar">
                  <button type="button" class="oa-char-scheme-cycle" data-cycle-scheme="1" title="Cycle Auto-Level Scheme (${escapeHtml(curScheme?.name ?? 'Melee & Dodge')})">⚙ ${escapeHtml(curScheme?.name ?? 'Melee & Dodge')}</button>
                  <button type="button" class="oa-char-scheme-apply${cp > 0 ? ' is-ready' : ''}" data-apply-scheme="1" title="Auto-spend ${cp} Character Points using ${escapeHtml(curScheme?.name ?? 'Scheme')}">Auto</button>
                </span>
              </div>
              <div class="oa-char-nameplate-cols">
                <div>
                  <div>Level: ${lv}</div>
                  <div>Points: <strong class="oa-char-cp-val">${cp}</strong></div>
                  <div>XP Next: ${xpNext}</div>
                </div>
                <div>
                  <div>Race: ${escapeHtml(this.heroIdentity.race)}</div>
                  <div>Gender: ${escapeHtml(this.heroIdentity.gender)}</div>
                  <div>Age: ${this.heroIdentity.age}</div>
                </div>
              </div>
            </div>
          </div>`
        setOverlayHtml(idHost, idHtml, () => {
          idHost.querySelector<HTMLButtonElement>('[data-char-port]')?.addEventListener('click', e => {
            e.stopPropagation()
            const choices = ['hum1', 'hum2', 'hum3', 'hum4', 'elf1', 'dwm1', 'gnm1', 'ham1', 'hom1']
            const next = choices[(choices.indexOf(this.selectedPortraitBase) + 1) % choices.length]!
            this.portraitOverride = next
            this.scheduleSync(0)
          })
          idHost.querySelector<HTMLButtonElement>('[data-cycle-scheme]')?.addEventListener('click', e => {
            e.stopPropagation()
            const list = ArcanumHudController.catalogs.autoLevelSchemes
            const idx = Math.max(
              0,
              list.findIndex(s => s.id === this.selectedSchemeId),
            )
            this.selectedSchemeId = list[(idx + 1) % list.length]!.id
            this.scheduleSync(0)
          })
          idHost.querySelector<HTMLButtonElement>('[data-apply-scheme]')?.addEventListener('click', e => {
            e.stopPropagation()
            void this.applyHeroAutoLevelScheme(this.selectedSchemeId)
          })
        })
      }
    }

    // 21-frame radial alignment dial around brass hub `(57, 183)` + numeric alignment + right-aligned MTApt needle (`left: 775`, `top: 88..352`)
    const alignFrame = Math.min(20, Math.max(0, Math.round(((effAptitude + 100) / 200) * 20)))
    const alignWidget = mgr.findWidget('characterEditor.alignIndicator')
    if (alignWidget) {
      alignWidget.changeFrame(alignFrame)
      const fr = alignWidget.sprite?.getFrame(alignFrame)
      if (fr) {
        const theta = Math.PI * (1 - alignFrame / 20)
        const ax = 57 + Math.round(10 * Math.cos(theta))
        const ay = 183 - Math.round(10 * Math.sin(theta))
        const left = alignFrame === 10 ? 54 : alignFrame < 10 ? ax - fr.width : ax
        const top = alignFrame === 10 ? 145 : Math.min(179, ay - fr.height + 2)
        alignWidget.setPosition(left, top)
      }
    }
    mgr.findWidget('characterEditor.alignmentValue')?.setValue(String(effAptitude))
    mgr.findWidget('characterEditor.magicApt')?.setValue(String(Math.max(0, effAptitude)))
    mgr.findWidget('characterEditor.techApt')?.setValue(String(Math.max(0, -effAptitude)))
    const needleEl = mgr.findWidget('characterEditor.aptNeedle')?.element
    if (needleEl instanceof HTMLElement) {
      // +100 Magick -> top 88px, 0 Neutral -> 220px, -100 Tech -> 352px (flush right at 775px)
      const needleTop = Math.round(220 - (effAptitude / 100) * 132)
      needleEl.style.left = '775px'
      needleEl.style.top = `${needleTop}px`
    }

    // 8 Primary Attributes + HP & Fatigue Spinners
    const statMap: readonly [string, string, number][] = [
      ['strengthSpinner', 'strength', attrs.strength ?? 8],
      ['constitutionSpinner', 'constitution', attrs.constitution ?? 8],
      ['dexteritySpinner', 'dexterity', attrs.dexterity ?? 8],
      ['beautySpinner', 'beauty', attrs.beauty ?? 8],
      ['intelligenceSpinner', 'intelligence', attrs.intelligence ?? 8],
      ['willpowerSpinner', 'willpower', attrs.willpower ?? 8],
      ['perceptionSpinner', 'perception', attrs.perception ?? 8],
      ['characterSpinner', 'charisma', attrs.charisma ?? 8],
    ]
    const liveAttrs = this.latestCharacter?.supported ? this.latestCharacter.attributes : []
    const heroSelected = snap?.actor.heroSelected === true
    const hasAutoScheme = Boolean(snap?.actor.autoLevelSchemeId && snap.actor.autoLevelSchemeId !== 'none')
    const injuryStatPenalty = (statId: string): number => {
      if (compProf) return 0
      return this.activeInjuries.filter(inj => inj.statId === statId).reduce((s, inj) => s + inj.penaltyAmount, 0)
    }
    for (const [widgetKey, attrId, fallbackVal] of statMap) {
      const liveAttr = compProf || heroSelected || hasAutoScheme ? undefined : liveAttrs.find(a => a.id === attrId)
      const rawVal = liveAttr ? Math.max(liveAttr.value, fallbackVal) : fallbackVal
      const effVal = Math.max(1, rawVal - injuryStatPenalty(attrId))
      mgr.findWidget(`characterEditor.${widgetKey}`)?.setValue(effVal)
    }
    if (compProf) {
      const compHp = 18 + compProf.attributes.strength + compProf.attributes.constitution * 2 + effLevel * 2
      const compFt = 18 + compProf.attributes.constitution + compProf.attributes.willpower * 2 + effLevel * 2
      mgr.findWidget('characterEditor.healthSpinner')?.setValue(compHp)
      mgr.findWidget('characterEditor.fatigueSpinner')?.setValue(compFt)
    } else {
      mgr.findWidget('characterEditor.healthSpinner')?.setValue(vm.healthVial.max)
      mgr.findWidget('characterEditor.fatigueSpinner')?.setValue(vm.fatigueVial.max)
    }

    // Bottom-Left Authentic 3-Column Derived Stats & Resistance Plaque (`[32, 274]`, 452x104, matching parity-char-open.png)
    const derivedHost = ensureOverlayHost(charEd, 'derived-plaque', { left: 32, top: 274, width: 452, height: 104 })
    if (derivedHost) {
      const st = Math.max(1, Math.min(20, Math.trunc(attrs.strength ?? 8)))
      const dx = Math.max(1, Math.min(20, Math.trunc(attrs.dexterity ?? 8)))
      const cn = Math.max(1, Math.min(20, Math.trunc(attrs.constitution ?? 8)))
      const be = Math.max(1, Math.min(20, Math.trunc(attrs.beauty ?? 8)))
      const intel = Math.max(1, Math.min(20, Math.trunc(attrs.intelligence ?? 8)))
      const wp = Math.max(1, Math.min(20, Math.trunc(attrs.willpower ?? 8)))
      const pe = Math.max(1, Math.min(20, Math.trunc(attrs.perception ?? 8)))
      const ch = Math.max(1, Math.min(20, Math.trunc(attrs.charisma ?? 8)))
      const derived = deriveCreatedStats(
        {
          strength: st,
          constitution: cn,
          dexterity: dx,
          beauty: be,
          intelligence: intel,
          willpower: wp,
          perception: pe,
          charisma: ch,
        },
        Math.max(1, Math.min(50, Math.trunc(effLevel || 1))),
      )
      const compArmorBonus = compGear ? compGear.equipped.size * 4 : 0
      const carryCap = derived.carryWeight
      const dmgBonus = derived.damageBonus + (compName ? this.computeCompanionWeaponBonus(compName).bonus : 0)
      const acAdj = derived.armorClassAdjustment + compArmorBonus
      const spd = Math.max(1, derived.speed - injuryStatPenalty('speed'))
      const healRate = derived.healRate
      const poisRec = derived.poisonRecovery
      const reactMod = derived.reactionModifier
      const maxFol = derived.maxFollowers
      const hasVelorien =
        !compProf &&
        (this.completedPaganAltars.has('velorien') || (snap?.actor.blessings ?? []).some(b => b.includes('Velorien')))
      const dmgRes = compGear ? Math.min(45, compGear.equipped.size * 6) : hasVelorien ? 30 : 0
      const mr = Math.min(95, Math.max(0, Math.round(effAptitude / 2)) + (hasVelorien ? 30 : 0))
      const derivedHdr = renderBitmapTextHtml(mgr, 'morph15font', 'Derived Stats', {
        color: '#ffffff',
        align: 'center',
      })
      const resistHdr = renderBitmapTextHtml(mgr, 'morph15font', 'Resistance', { color: '#ffffff', align: 'center' })
      derivedHost.innerHTML = `
        <div class="oa-char-derived-3col">
          <div class="oa-char-derived-left">
            <div class="oa-char-derived-hdr">${derivedHdr}</div>
            <div class="oa-char-derived-pair">
              <div class="oa-char-derived-col">
                <div>Carry Weight: ${carryCap}</div>
                <div>Damage Bonus: ${dmgBonus}</div>
                <div>AC Adjustment: ${acAdj}</div>
                <div>Speed: ${spd}</div>
              </div>
              <div class="oa-char-derived-col">
                <div>Heal Rate: ${healRate}</div>
                <div>Poison Recovery: ${poisRec}</div>
                <div>Reaction Modifier: ${reactMod}</div>
                <div class="oa-char-scheme-line" title="${compProf ? escapeHtml(compProf.schemeTitle) : ''}">${compProf ? `Scheme: ${escapeHtml(compProf.schemeTitle)}` : `Max Followers: ${maxFol}`}</div>
              </div>
            </div>
          </div>
          <div class="oa-char-derived-right">
            <div class="oa-char-derived-hdr">${resistHdr}</div>
            <div class="oa-char-derived-col">
              <div>Damage: ${dmgRes}</div>
              <div>Magick: ${mr}</div>
              <div>Fire: 0</div>
              <div>Poison: ${cn * 2}</div>
              <div>Electrical: 0</div>
            </div>
          </div>
        </div>`
    }

    // Active Right-Hand Tab (`skillsTab` | `disciplinesTab` | `spellsTab`) + sub-category active buttons
    for (const tabId of ['skillsTab', 'disciplinesTab', 'spellsTab'] as const) {
      const tabGroup = mgr.findWidget(`characterEditor.${tabId}`) ?? mgr.findWidget(tabId)
      if (tabGroup) {
        if (this.selectedCharMainTab === tabId) tabGroup.show()
        else tabGroup.hide()
      }
    }
    ;(mgr.findWidget('characterEditor.skillsTabBtn') as GuiButton | undefined)?.setActiveState(
      this.selectedCharMainTab === 'skillsTab',
    )
    ;(mgr.findWidget('characterEditor.disciplinesTabBtn') as GuiButton | undefined)?.setActiveState(
      this.selectedCharMainTab === 'disciplinesTab',
    )
    ;(mgr.findWidget('characterEditor.spellsTabBtn') as GuiButton | undefined)?.setActiveState(
      this.selectedCharMainTab === 'spellsTab',
    )

    const skillCatOrder = ['combat', 'thieving', 'social', 'tech'] as const
    skillCatOrder.forEach((catId, idx) => {
      ;(mgr.findWidget(`skillCatBtn${idx}`) as GuiButton | undefined)?.setActiveState(
        this.selectedSkillCategory === catId,
      )
    })
    const discUiOrder = [
      'herbology',
      'electric',
      'gun-smithy',
      'smithy',
      'chemistry',
      'explosives',
      'mechanical',
      'therapeutics',
    ] as const
    discUiOrder.forEach((dId, idx) => {
      ;(mgr.findWidget(`discSwitch${idx}`) as GuiButton | undefined)?.setActiveState(this.selectedDiscipline === dId)
    })
    for (const [colWidgetName, colId] of Object.entries(COLLEGE_ID_MAP)) {
      ;(mgr.findWidget(`${colWidgetName}Switch`) as GuiButton | undefined)?.setActiveState(
        this.selectedCollege === colId,
      )
    }

    // Populate the 4 `GuiPropertyGauge` bars on `skillsTab` from effective skill state + live CharacterSkillsView
    const catDefs = SKILL_CATEGORIES[this.selectedSkillCategory] ?? SKILL_CATEGORIES.combat!
    const liveSkillRows =
      !compProf && !heroSelected && this.latestCharacter?.supported ? (this.latestCharacter.skills?.rows ?? []) : []
    for (let i = 0; i < 4; i++) {
      const def = catDefs[i]
      const gauge = mgr.findWidget(`skillTabGauge${i}`) as GuiPropertyGauge | undefined
      if (!gauge || !def) continue
      if (compProf) {
        const cSk = compProf.skills[def.id] ?? { ranks: 0, training: 'none' as const }
        const train = cSk.training
        gauge.setTitle(`${def.title}${train !== 'none' ? ` (${train[0]!.toUpperCase()})` : ''}`)
        gauge.setSkillId(def.id)
        gauge.setValue(Math.min(100, cSk.ranks * 20))
      } else {
        const liveRow = liveSkillRows.find(r => r.id === def.id)
        const effSkill = this.getEffectiveSkillState(def.id)
        const train = effSkill.training
        const betaFillPct = Math.min(100, effSkill.ranks * 20)
        const fillPct = liveRow
          ? Math.max(betaFillPct, Math.min(100, Math.max(0, Math.round((liveRow.value / liveRow.maximum) * 100))))
          : betaFillPct
        gauge.setTitle(`${def.title}${train !== 'none' ? ` (${train[0]!.toUpperCase()})` : ''}`)
        gauge.setSkillId(def.id)
        gauge.setValue(fillPct)
      }
    }

    // Populate Right Overlay for `disciplinesTab` (CharSkillTech) OR `spellsTab` (CharSpells)
    const rightOverlay = ensureOverlayHost(charEd, 'char-right-overlay', {
      left: 511,
      top: 128,
      width: 220,
      height: 252,
    })
    if (!rightOverlay) return

    const addPlusUrl = mgr.getSprite('spelltechadd')?.url ?? null

    if (this.selectedCharMainTab === 'spellsTab') {
      charEd.element?.setAttribute('data-arcanum-window', 'spells')
      rightOverlay.style.left = '518px'
      rightOverlay.style.top = '144px'
      rightOverlay.style.width = '210px'
      rightOverlay.style.height = '234px'
      rightOverlay.style.display = 'block'
      const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === this.selectedCollege)
      const known = new Set(snap?.actor.knownSpells ?? [])
      const firstUnknownIdx = spells.findIndex(sp => !isSpellKnownInSet(known, sp))
      const minLevels = [1, 1, 5, 10, 15] as const
      rightOverlay.innerHTML = `
        <div class="oa-char-spells-tree">
          ${spells
            .slice(0, 5)
            .map((sp, idx) => {
              const isKnown = isSpellKnownInSet(known, sp)
              const isNext = !isKnown && (idx === firstUnknownIdx || (firstUnknownIdx === -1 && idx === 0))
              const minLv = minLevels[idx] ?? 15
              const spellIconUrl = this.resolveSpellIconUrl(sp.college, idx + 1)
              const slotBgUrl = isNext ? addPlusUrl : spellIconUrl
              const titleColor = isKnown ? '#ffffff' : isNext ? '#f4d258' : '#8a8680'
              const titleBmp = renderBitmapTextHtml(mgr, 'morph15font', sp.name, { color: titleColor })
              return `<div class="oa-spell-row oa-char-spell-tree-row${isKnown ? ' is-known' : isNext ? ' is-next' : ' is-locked'}">
              <button type="button" class="oa-char-tree-icon-btn" data-spell-act="${sp.spellId}" data-spell-known="${isKnown ? '1' : '0'}" style="${slotBgUrl ? `background-image:url('${escapeHtml(slotBgUrl)}')` : ''}" title="${escapeHtml(sp.name)} (${sp.fatigueCost} FT) — Click to ${isKnown ? 'Cast' : 'Learn'}"></button>
              <button type="button" class="oa-char-tree-text-btn" data-spell-act="${sp.spellId}" data-spell-known="${isKnown ? '1' : '0'}">
                <span class="oa-char-tree-title">${titleBmp}</span>
                <span class="oa-char-tree-sub">Minimum Level: ${minLv}</span>
              </button>
              <button type="button" class="oa-char-tree-bind" data-action="arcanum-bind-spell" data-bind-id="${sp.spellId}" data-bind-name="${escapeHtml(sp.name)}" title="Bind ${escapeHtml(sp.name)} to Quickslot">+</button>
            </div>`
            })
            .join('')}
        </div>`
      rightOverlay.querySelectorAll<HTMLButtonElement>('[data-spell-act]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const id = Number(btn.getAttribute('data-spell-act'))
          const isKnown = btn.getAttribute('data-spell-known') === '1'
          void (isKnown ? this.castSpellOnWorldTarget(id) : this.learnSpell(id))
        }
      })
      rightOverlay.querySelectorAll<HTMLButtonElement>('[data-action="arcanum-bind-spell"]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const id = btn.getAttribute('data-bind-id') ?? '0'
          const name = btn.getAttribute('data-bind-name') ?? 'Spell'
          this.bindEntryToQuickslot('spell', id, name)
        }
      })
    } else if (this.selectedCharMainTab === 'disciplinesTab') {
      charEd.element?.setAttribute('data-arcanum-window', 'character')
      rightOverlay.style.left = '511px'
      rightOverlay.style.top = '126px'
      rightOverlay.style.width = '219px'
      rightOverlay.style.height = '254px'
      rightOverlay.style.display = 'block'
      const learnedDegrees = snap?.actor.disciplines[this.selectedDiscipline] ?? 0
      const discSchems = ArcanumHudController.catalogs.schematics.filter(
        s => s.primaryDiscipline === this.selectedDiscipline && s.source === 'learned',
      )
      const degreeTitles = [
        'Layman',
        'Apprentice',
        'Associate',
        'Journeyman',
        'Technologist',
        'Engineer',
        'Master',
        'Doctorate',
      ] as const
      const degreeTitle = degreeTitles[Math.min(degreeTitles.length - 1, learnedDegrees)] ?? 'Layman'
      const discPretty = this.selectedDiscipline.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())
      const expertise = Math.min(100, learnedDegrees * 14 + Math.max(0, -Math.round(vm.aptitude / 2)))
      const fallbackList =
        CANONICAL_RETAIL_DEGREE_PARTS[this.selectedDiscipline] ?? CANONICAL_RETAIL_DEGREE_PARTS.herbology!
      const humanPart = (raw: string, fallback: string): string => {
        const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
        if (/^\d+$/.test(leaf)) return fallback
        return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
      }
      rightOverlay.innerHTML = `
        <div class="oa-char-tech-tree">
          <div class="oa-char-tech-hdr">
            <span class="oa-char-tech-hdr-title">${escapeHtml(discPretty)} ${degreeTitle}</span>
            <span class="oa-char-tech-hdr-score">${expertise}</span>
          </div>
          <div class="oa-char-tech-rows">
            ${discSchems
              .slice(0, 7)
              .map((sc, idx) => {
                const unlocked = idx < learnedDegrees
                const canLearnNext = idx === learnedDegrees
                const [fbA, fbB] = fallbackList[idx] ?? ['Component A', 'Component B']
                const partA = humanPart(sc.ingredientA, fbA)
                const partB = humanPart(sc.ingredientB, fbB)
                return `<div class="oa-char-tech-row${unlocked ? ' is-known' : canLearnNext ? ' is-next' : ' is-locked'}">
                <button type="button" class="oa-char-tech-box" ${canLearnNext ? 'data-learn-disc="1"' : ''} style="${canLearnNext && addPlusUrl ? `background-image:url('${escapeHtml(addPlusUrl)}')` : ''}" title="${escapeHtml(sc.name)} (Req. IN ${DEGREE_INT_REQUIREMENTS[idx] ?? 19})">${unlocked ? '✓' : ''}</button>
                <div class="oa-char-tech-meta">
                  <div class="oa-char-tech-name">${escapeHtml(sc.name)}</div>
                  <div class="oa-char-tech-parts">[${escapeHtml(partA)}]+[${escapeHtml(partB)}]</div>
                </div>
              </div>`
              })
              .join('')}
          </div>
        </div>`
      rightOverlay.querySelector<HTMLButtonElement>('[data-learn-disc]')?.addEventListener('click', e => {
        e.stopPropagation()
        void this.learnTechDiscipline(this.selectedDiscipline)
      })
    } else {
      charEd.element?.setAttribute('data-arcanum-window', 'character')
      rightOverlay.style.display = 'none'
      rightOverlay.innerHTML = ''
    }
  }

  private renderLogbook(): void {
    const mgr = this.client.guiManager
    const bookWin = mgr.findWidget('bookWin')
    if (!bookWin) return
    bookWin.element?.setAttribute('data-arcanum-window', 'records')
    for (const tabName of ['Note', 'Quest', 'Rep', 'BlessCurse', 'EgoInjure', 'BackGrnd', 'Keys'] as const) {
      const tabBtn = (mgr.findWidget(`bookWin.${tabName}Switch`) ?? mgr.findWidget(`${tabName}Switch`)) as
        | GuiButton
        | undefined
      tabBtn?.setActiveState(tabName === this.selectedBookTab)
    }
    const host = ensureOverlayHost(bookWin, 'book-pages', { left: 48, top: 38, width: 458, height: 304 })
    if (!host) return

    const snap = this.controller.viewModel.snapshot
    const journalQuests = this.latestJournal?.entries ?? []
    const betaQuests = snap?.sharedQuests ?? []
    const npcs = snap?.worldNpcs ?? []

    let leftPageHtml = ''
    let rightPageHtml = ''

    switch (this.selectedBookTab) {
      case 'Quest': {
        const resolveQuestTitle = (rawTitle: string): { title: string; text: string } => {
          const m = /^quest-(\d+)$/i.exec(rawTitle.trim())
          if (m) {
            const desc = this.retailQuestLog.quests[m[1]!]
            if (desc) return { title: `Quest #${m[1]}`, text: desc }
          }
          return { title: rawTitle, text: '' }
        }
        const allQuests =
          journalQuests.length > 0
            ? journalQuests.map(q => ({ title: q.title, status: q.status, text: q.text }))
            : betaQuests.map(q => {
                const resolved = resolveQuestTitle(q.title)
                return { title: resolved.title, status: q.status, text: resolved.text }
              })
        const activeQuests = allQuests.filter(q => q.status !== 'completed')
        const doneQuests = allQuests.filter(q => q.status === 'completed')
        leftPageHtml =
          activeQuests.length === 0
            ? '<p class="oa-book-muted">No active quests recorded yet.</p>'
            : activeQuests
                .slice(0, 6)
                .map(
                  q =>
                    `<div class="oa-book-entry"><strong>${escapeHtml(q.title)}</strong>${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`,
                )
                .join('')
        const storyState =
          this.retailQuestLog.storyStates[String(this.retailStoryState)] ??
          this.retailQuestLog.storyStates['0'] ??
          'Having been given the strange ring by Preston Radcliffe, you are currently attempting to find its owner.'
        rightPageHtml =
          doneQuests.length > 0
            ? doneQuests
                .slice(0, 6)
                .map(
                  q =>
                    `<div class="oa-book-entry oa-book-entry--completed"><strong>${escapeHtml(q.title)}</strong>${q.text ? `<p>${escapeHtml(q.text)}</p>` : ''}</div>`,
                )
                .join('')
            : `<div class="oa-book-entry"><strong>Current Story State</strong><p>${escapeHtml(storyState)}</p></div>` +
              (this.recordedRumors.length > 0
                ? `<div class="oa-book-entry"><strong>Discovered Clues</strong>${this.recordedRumors
                    .slice(-3)
                    .map(r => `<p>• ${escapeHtml(r)}</p>`)
                    .join('')}</div>`
                : '')
        break
      }
      case 'Note': {
        const rumors = [...this.recordedRumors, ...(snap?.actor.rumors ?? []), ...this.customFieldNotes]
        const defaultChronicles = [
          {
            date: 'Jan 1, 1885  3:00pm',
            text: 'It seems as if only I have survived the crash of the I.F.S. Zephyr. The zeppelin was unexpectedly set upon by strange flying machines. Among the wreckage I found a dying gnome who gave me a signet ring and bid me to find the boy who owned it.',
          },
          {
            date: 'Jan 1, 1885  4:13pm',
            text: 'After I dragged myself from the wreckage of the zeppelin crash, I was approached by a monk of the Panarii religion. He seems to believe that I am the "Living One", the reincarnation of some deity of theirs.',
          },
        ]
        leftPageHtml =
          rumors.length > 0
            ? rumors.map(r => `<div class="oa-book-entry">${escapeHtml(r)}</div>`).join('')
            : defaultChronicles
                .map(c => `<div class="oa-book-entry"><strong>${c.date}</strong><p>${c.text}</p></div>`)
                .join('')
        const customNotesHtml =
          this.customMapNotes.length > 0
            ? `<h5 class="oa-book-subhdr">Field &amp; Town Map Notes (${this.customMapNotes.length})</h5>` +
              this.customMapNotes
                .slice(-4)
                .map(
                  n => `
              <div class="oa-book-entry oa-book-map-note">
                <div class="oa-book-note-hdr">
                  <strong>📌 ${escapeHtml(n.title)}</strong>
                  <button type="button" class="oa-book-link" data-del-map-note="${escapeHtml(n.id)}" title="Delete Map Note">✕</button>
                </div>
                <div class="oa-book-muted">${escapeHtml(n.areaName)} [${n.tile[0]}, ${n.tile[1]}]</div>
                <p>${escapeHtml(n.text)}</p>
              </div>`,
                )
                .join('')
            : `
          <div class="oa-book-entry">
            <strong>Jan 1, 1885  6:33pm</strong>
            <p>The "Living One" is meant to be the reincarnation of an Elf named Nasrudin, a powerful elf wizard. Shrouded Hills lies down the mountain pass to the south.</p>
          </div>`
        rightPageHtml = `${customNotesHtml}
          <div class="oa-book-entry" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="oa-book-pill" data-open-local-map="1">Open Local Town Map</button>
            <button type="button" class="oa-book-pill" data-open-written="1">Read The Tarantian</button>
          </div>`
        break
      }
      case 'Rep': {
        const retailReps: string[] = []
        for (const [flagId, val] of this.dialogueGlobalFlags.entries()) {
          if (flagId >= 3000 && flagId < 4000 && val > 0) {
            const repId = flagId - 3000
            const txt = this.retailQuestLog.reputations[String(repId)] ?? `Town Reputation #${repId}`
            if (!retailReps.includes(txt)) retailReps.push(txt)
          }
        }
        const reps = [...new Set([...(snap?.actor.reputations ?? []), ...retailReps])]
        const totalKills = (snap?.actor.kills ?? 0) + this.retailKills
        leftPageHtml =
          `<div class="oa-book-entry"><strong>Total Kills Recorded:</strong> ${totalKills}</div>` +
          (this.retailXpEarned > 0
            ? `<div class="oa-book-entry"><strong>Combat XP Earned:</strong> +${this.retailXpEarned}</div>`
            : '') +
          `<h5 class="oa-book-subhdr" style="margin-top:6px">Earned Reputations (${reps.length})</h5>` +
          (reps.length > 0
            ? reps.map(r => `<div class="oa-book-entry">★ ${escapeHtml(r)}</div>`).join('')
            : '<p class="oa-book-muted">No town reputations earned yet.</p>')
        rightPageHtml = `<h5 class="oa-book-subhdr">Alignment &amp; Aptitude</h5>
          <div class="oa-book-entry">Aptitude: <strong>${escapeHtml(this.controller.viewModel.aptitudeLabel)}</strong></div>
          <div class="oa-book-entry">Fate Points: <strong>${snap?.actor.fatePoints ?? 0}</strong></div>`
        break
      }
      case 'BlessCurse': {
        const bSet = new Set<string>([...(snap?.actor.blessings ?? []), ...this.activePaganBlessings.values()])
        const b = [...bSet]
        const c = snap?.actor.curses ?? []
        const circleBits = this.dialogueGlobalVariables.get(1065) ?? 0
        const circleSummary: string[] = []
        if (circleBits & 1) circleSummary.push('Good Circle (Halcyon)')
        if (circleBits & 2) circleSummary.push('Evil Circle (Moorindal)')
        if ((circleBits & 12) === 12) circleSummary.push("Neutral Circle (Kai'tan)")
        if (circleBits & 16) circleSummary.push('All-Father (Velorien)')
        leftPageHtml =
          `<h5 class="oa-book-subhdr">Divine Blessings</h5>` +
          (b.length > 0
            ? b.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
            : '<p class="oa-book-muted">No active blessings.</p>') +
          (circleSummary.length > 0
            ? `<div class="oa-book-entry" style="margin-top:8px"><strong>Circles Completed:</strong> ${escapeHtml(circleSummary.join(' · '))}</div>`
            : '')
        rightPageHtml =
          `<h5 class="oa-book-subhdr">Curses</h5>` +
          (c.length > 0
            ? c.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
            : '<p class="oa-book-muted">No curses upon you.</p>')
        break
      }
      case 'EgoInjure': {
        const scars = [...new Set([...(snap?.actor.healedInjuries ?? []), ...this.recordedScars])]
        const activeHtml =
          this.activeInjuries.length > 0
            ? this.activeInjuries
                .map(
                  inj =>
                    `<div class="oa-book-entry oa-book-injury-active"><strong>🩸 ${escapeHtml(inj.label)}</strong> <span>(${escapeHtml(inj.penaltyText)})</span></div>`,
                )
                .join('')
            : '<p class="oa-book-muted">No active crippling wounds.</p>'
        const poisonHtml =
          this.poisonLevel > 0
            ? `<div class="oa-book-entry oa-book-injury-poison"><strong>☠ Venom Affliction:</strong> Severity ${this.poisonLevel}</div>`
            : ''
        const scarsHtml =
          scars.length > 0
            ? `<h5 class="oa-book-subhdr" style="margin-top:8px">Battle Scars (${scars.length})</h5>` +
              scars.map(x => `<div class="oa-book-entry">${escapeHtml(x)}</div>`).join('')
            : ''
        leftPageHtml = `<h5 class="oa-book-subhdr">Active Wounds &amp; Afflictions</h5>${poisonHtml}${activeHtml}${scarsHtml}`
        const effHeal = this.getEffectiveSkillState('heal')
        rightPageHtml = `<h5 class="oa-book-subhdr">Physical Condition</h5>
          <div class="oa-book-entry">Health: ${this.controller.viewModel.healthVial.current} / ${this.controller.viewModel.healthVial.max}</div>
          <div class="oa-book-entry">Fatigue: ${this.controller.viewModel.fatigueVial.current} / ${this.controller.viewModel.fatigueVial.max}</div>
          <div class="oa-book-entry">Poison Status: <strong>${this.poisonLevel > 0 ? `Poisoned (${this.poisonLevel})` : 'Clean'}</strong></div>
          <div class="oa-book-entry">Medical Heal: <strong>Rank ${effHeal.ranks}${effHeal.training !== 'none' ? ` (${effHeal.training.toUpperCase()})` : ''}</strong></div>
          <div class="oa-book-entry" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="oa-book-pill" data-medical-heal="1">🩹 Bind Wounds (Heal Skill)</button>
            ${this.poisonLevel > 0 ? '<button type="button" class="oa-book-pill" data-purge-poison="1">⚗ Neutralize Venom</button>' : ''}
          </div>`
        break
      }
      case 'BackGrnd': {
        const bgId = snap?.actor.backgroundId ?? 'none'
        const bg = ArcanumHudController.catalogs.backgrounds.find(b => b.id === bgId)
        leftPageHtml = `<div class="oa-book-entry"><strong>${escapeHtml(bg?.name ?? 'Zephyr Survivor')}</strong></div>
          <p class="oa-book-muted">${escapeHtml(bg?.description ?? 'Sole survivor of the IFS Zephyr crash in the mountains above Shrouded Hills.')}</p>`
        rightPageHtml = `<h5 class="oa-book-subhdr">Choose / Apply Background</h5>
          <div class="oa-book-scroll" style="max-height:220px">
            ${ArcanumHudController.catalogs.backgrounds
              .slice(0, 8)
              .map(
                b =>
                  `<button type="button" class="oa-book-pill" style="display:block;width:100%;text-align:left;margin-bottom:3px" data-apply-bg="${escapeHtml(b.id)}">${escapeHtml(b.name)}</button>`,
              )
              .join('')}
          </div>`
        break
      }
      case 'Keys':
      default: {
        const keys = this.getKeyringItems()
        leftPageHtml =
          `<h5 class="oa-book-subhdr">Keyring (${keys.length})</h5>` +
          (keys.length > 0
            ? keys
                .map(
                  k =>
                    `<div class="oa-book-entry">🗝 <strong>${escapeHtml(k.label)}</strong> <span class="oa-book-muted">(Auto-Unlocks Doors/Chests)</span></div>`,
                )
                .join('')
            : '<p class="oa-book-muted">No keys on keyring.</p>')
        rightPageHtml =
          `<h5 class="oa-book-subhdr">Recent Chronicles</h5>` +
          this.actionLog
            .slice(-6)
            .map(l => `<div class="oa-book-entry">${escapeHtml(l)}</div>`)
            .join('')
        break
      }
    }

    const tabHeadings: Readonly<Record<string, string>> = {
      Note: '-Rumors & Notes-',
      Quest: '-Quests-',
      Rep: '-Kills & Reputations-',
      BlessCurse: '-Blessings & Curses-',
      EgoInjure: '-Injuries & Scars-',
      BackGrnd: '-Background-',
      Keys: '-Keyring-',
    }
    const bookHeading = tabHeadings[this.selectedBookTab] ?? `-${this.selectedBookTab.toUpperCase()}-`
    const headingBmp = renderBitmapTextHtml(mgr, 'morph15font', bookHeading, {
      color: '#332010',
      align: 'center',
      shadow: false,
    })
    host.innerHTML = `
      <div class="oa-book-two-page">
        <div class="oa-book-page">
          <h4 class="oa-book-heading oa-book-heading--centered">${headingBmp}</h4>
          <div class="oa-book-scroll">${leftPageHtml}</div>
          <div class="oa-book-page-num">-${this.bookPageIndex * 2 + 1}-</div>
        </div>
        <div class="oa-book-page">
          <h4 class="oa-book-heading oa-book-heading--centered">${headingBmp}</h4>
          <div class="oa-book-scroll">${rightPageHtml}</div>
          <div class="oa-book-page-num">-${this.bookPageIndex * 2 + 2}-</div>
        </div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-qfilter]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const f = btn.getAttribute('data-qfilter')
        if (f === 'all' || f === 'active' || f === 'completed') {
          this.questFilter = f
          this.scheduleSync(0)
        }
      }
    })
    host.querySelector<HTMLButtonElement>('[data-add-note]')?.addEventListener('click', e => {
      e.stopPropagation()
      const ta = host.querySelector<HTMLTextAreaElement>('.oa-book-note-input')
      const txt = ta?.value.trim()
      if (txt) {
        this.customFieldNotes.push(txt)
        this.scheduleSync(0)
      }
    })
    host.querySelector<HTMLButtonElement>('[data-open-written]')?.addEventListener('click', e => {
      e.stopPropagation()
      this.openWindow('written')
    })
    host.querySelectorAll<HTMLButtonElement>('[data-apply-bg]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-apply-bg')
        if (id) void this.dispatchBeta('apply-background', { backgroundId: id })
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-del-map-note]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-del-map-note')
        if (id) this.deleteMapNote(id)
      }
    })
    host.querySelector<HTMLButtonElement>('[data-open-local-map]')?.addEventListener('click', e => {
      e.stopPropagation()
      this.setMapViewMode('local')
    })
    host.querySelector<HTMLButtonElement>('[data-medical-heal]')?.addEventListener('click', e => {
      e.stopPropagation()
      void this.useMedicalHealSkill({ neutralizePoison: false })
    })
    host.querySelector<HTMLButtonElement>('[data-purge-poison]')?.addEventListener('click', e => {
      e.stopPropagation()
      void this.useMedicalHealSkill({ neutralizePoison: true })
    })
    host.querySelectorAll<HTMLButtonElement>('[data-action="arcanum-target-npc"]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const npcId = btn.getAttribute('data-npc-id')
        const found = npcs.find(n => n.id === npcId)
        if (found) {
          this.controller.setSelectedTarget({
            id: found.id,
            name: found.name,
            kind: found.lootableCorpseId ? 'corpse' : 'npc',
            hp: found.hp,
            maxHp: found.maxHp,
            hostile: found.hostile,
            corpseId: found.lootableCorpseId,
          })
          this.scheduleSync(0)
        }
      }
    })
  }

  private renderSchematics(): void {
    const mgr = this.client.guiManager
    const schemaWin = mgr.findWidget('schemaWin')
    if (!schemaWin) return
    schemaWin.element?.setAttribute('data-arcanum-window', 'schematics')
    const discIds = [
      'herbology',
      'chemistry',
      'electric',
      'explosives',
      'gun-smithy',
      'mechanical',
      'smithy',
      'therapeutics',
    ] as const
    for (let i = 0; i < discIds.length; i++) {
      const tabBtn = (mgr.findWidget(`schemaWin.disciplineTabBtn${i}`) ?? mgr.findWidget(`disciplineTabBtn${i}`)) as
        | GuiButton
        | undefined
      tabBtn?.setActiveState(discIds[i] === this.selectedDiscipline)
    }

    const list = this.currentDisciplineSchematics()
    const current = list[this.schematicPageIndex] ?? list[0]
    if (!current) return

    ;(mgr.findWidget('schemaWin.switchToLearnedBtn') as GuiButton | undefined)?.setActiveState(
      this.selectedSchematicType === 'learned',
    )
    ;(mgr.findWidget('schemaWin.switchToFoundBtn') as GuiButton | undefined)?.setActiveState(
      this.selectedSchematicType === 'found',
    )

    const blueprintSprite =
      SCHEMATIC_BLUEPRINT_BY_NAME[current.name.toLowerCase()] ??
      SCHEMATIC_DISCIPLINE_FALLBACK[this.selectedDiscipline] ??
      'Blankscheme'
    mgr.findWidget('schemaWin.schemeImage')?.setSprite(blueprintSprite)

    const humanizeId = (raw: string, slotFallback?: string): string => {
      const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
      if (/^\d+$/.test(leaf) && slotFallback) return slotFallback
      return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())
    }
    const [ingALabel, ingBLabel] = this.resolveSchematicIngredients(current)
    const outputLabel = humanizeId(current.outputItemId, current.name)

    const unifiedTokens = this.getUnifiedInventoryItems()
      .filter(i => !i.equippedSlot)
      .map(i => i.label.toLowerCase())
    const hasA = unifiedTokens.some(
      n =>
        n === current.ingredientA.toLowerCase() ||
        n.includes(ingALabel.toLowerCase()) ||
        ingALabel.toLowerCase().includes(n),
    )
    const hasB = unifiedTokens.some(
      n =>
        n === current.ingredientB.toLowerCase() ||
        n.includes(ingBLabel.toLowerCase()) ||
        ingBLabel.toLowerCase().includes(n),
    )
    mgr.findWidget('schemaWin.schemeItem1')?.setSprite(hasA ? 'SchemHaveItem' : 'SchemNOItem')
    mgr.findWidget('schemaWin.schemeItem2')?.setSprite(hasB ? 'SchemHaveItem' : 'SchemNOItem')
    const clampedPageIndex = Math.min(list.length - 1, Math.max(0, this.schematicPageIndex))
    const snap = this.controller.viewModel.snapshot
    const isLearned =
      current.source === 'learned'
        ? (snap?.actor.disciplines[current.primaryDiscipline] ?? 0) >= (current.degree ?? 1)
        : this.learnedFoundSchematicIds.has(current.id) || (snap?.actor.knownSchematics ?? []).includes(current.id)

    // Clean parchment header & dual component labels (`[230, 16]`, 448x122 + `[579, 166]` & `[579, 258]`)
    const hdrHost = ensureOverlayHost(schemaWin, 'schema-header', { left: 230, top: 16, width: 448, height: 122 })
    if (hdrHost) {
      hdrHost.innerHTML = `
        <div class="oa-schema-hdr-box">
          <div class="oa-schema-title-row">
            <h4 class="oa-schema-title">${escapeHtml(current.name)}</h4>
            <span class="oa-schema-page">${clampedPageIndex + 1} / ${list.length}</span>
          </div>
          <p class="oa-schema-desc">
            <strong>${escapeHtml(humanizeId(current.primaryDiscipline))}</strong> (Req. Expertise ${current.primaryExpertiseRequired})
            · Produces <strong>${escapeHtml(outputLabel)}</strong> ×${current.outputQuantity}
            <button type="button" class="oa-book-pill oa-schema-craft-pill" data-schema-craft="1" ${isLearned && hasA && hasB ? '' : 'style="opacity:0.6"'} title="Assemble ${escapeHtml(current.name)} from ${escapeHtml(ingALabel)} + ${escapeHtml(ingBLabel)}">Assemble</button>
            <button type="button" class="oa-book-pill oa-schema-bind-pill" data-schema-bind="1" title="Bind schematic to Quickslot">+Quickslot</button>
          </p>
        </div>`
      hdrHost.querySelector<HTMLButtonElement>('[data-schema-craft]')?.addEventListener('click', e => {
        e.stopPropagation()
        void this.craftRetailOrBetaSchematic(current.id)
      })
      hdrHost.querySelector<HTMLButtonElement>('[data-schema-bind]')?.addEventListener('click', e => {
        e.stopPropagation()
        this.bindEntryToQuickslot('schematic', current.id, current.name)
      })
    }

    const compHost = ensureOverlayHost(schemaWin, 'schema-components', { left: 579, top: 181, width: 99, height: 163 })
    if (compHost) {
      compHost.style.pointerEvents = 'none'
      const iconA = this.resolveItemIconHtml({ label: ingALabel })
      const iconB = this.resolveItemIconHtml({ label: ingBLabel })
      compHost.innerHTML = `
        <div class="oa-schema-comp" style="top:0">
          ${iconA}
          <span>${escapeHtml(ingALabel)}</span>
        </div>
        <div class="oa-schema-comp" style="top:96px">
          ${iconB}
          <span>${escapeHtml(ingBLabel)}</span>
        </div>`
    }
  }

  private renderWorldMap(): void {
    const mapWin = this.client.guiManager.findWidget('mapWin')
    if (!mapWin) return
    this.recordCurrentLocalSector()
    mapWin.element?.setAttribute('data-arcanum-window', 'overland')
    mapWin.element?.setAttribute('data-map-mode', this.mapViewMode)

    ;(this.client.guiManager.findWidget('mapWin.zoomBtn') as GuiButton | undefined)?.setActiveState(
      this.mapViewMode === 'world' && this.mapZoomMode === 'zoomed',
    )
    ;(this.client.guiManager.findWidget('mapWin.wholeBtn') as GuiButton | undefined)?.setActiveState(
      this.mapViewMode === 'world' && this.mapZoomMode === 'whole',
    )
    ;(this.client.guiManager.findWidget('mapWin.navBtn') as GuiButton | undefined)?.setActiveState(
      this.mapViewMode === 'local',
    )

    const host = ensureOverlayHost(mapWin, 'overland-pins', { left: 150, top: 11, width: 501, height: 365 })
    const coordHost = ensureOverlayHost(mapWin, 'map-coords', { left: 672, top: 159, width: 92, height: 54 })
    if (!host) return

    if (this.mapViewMode === 'local') {
      this.renderLocalTownMap(host, coordHost)
      return
    }

    const snap = this.controller.viewModel.snapshot
    const baseLocations = snap?.overland.availableLocations ?? []
    const discoveredRetailPins = [...this.discoveredAreaIds]
      .map(id => this.retailGameAreas[String(id)])
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .map(a => ({
        id: `area:${a.id}`,
        name: a.name,
        w: Math.round(a.tile[1] / 64),
        s: Math.round(a.tile[0] / 64),
      }))
    const hasRetailAreas = Object.keys(this.retailGameAreas).length > 0
    const locations =
      hasRetailAreas && discoveredRetailPins.length > 0
        ? discoveredRetailPins
        : baseLocations.map(bl => ({
            id: bl.id,
            name: bl.name,
            w: undefined as number | undefined,
            s: undefined as number | undefined,
          }))
    const hubFastTravelRoutes = this.getAvailableFastTravelRoutesForCurrentHub()
    const routes = hasRetailAreas ? [] : (snap?.fastTravel?.routes ?? [])
    const exits = this.latestTravel?.targets ?? []

    const WORLD_COORDS: Readonly<Record<string, readonly [number, number]>> = {
      'crash-site': [1453, 1292],
      'shrouded-hills': [1409, 1317],
      dernholm: [1235, 1652],
      'black-root': [1097, 1441],
      tarant: [972, 1029],
      ashbury: [505, 978],
      caladon: [1605, 1829],
      'wheel-clan': [954, 666],
      quintarra: [1547, 658],
      'isle-of-despair': [1760, 1215],
      'tsen-ang': [1506, 297],
      vendigroth: [307, 588],
      'vendigroth-wastes': [307, 588],
      'the-void': [1000, 1000],
      void: [1000, 1000],
    }
    const resolveWorldCoord = (
      id: string,
      explicitW?: number,
      explicitS?: number,
    ): readonly [number, number] | undefined => {
      if (typeof explicitW === 'number' && typeof explicitS === 'number') return [explicitW, explicitS]
      if (id.startsWith('area:')) {
        const a = this.retailGameAreas[id.slice(5)]
        if (a) return [Math.round(a.tile[1] / 64), Math.round(a.tile[0] / 64)]
      }
      const slug = id.startsWith('loc:') ? id.slice(4) : id
      return WORLD_COORDS[slug] ?? WORLD_COORDS[id]
    }
    const toStagePx = (w: number, s: number): readonly [number, number] => {
      const mapX = 2000 - w
      const mapY = s
      const px = this.mapZoomMode === 'zoomed' ? mapX : Math.round(68 + (mapX / 2000) * 365)
      const py = this.mapZoomMode === 'zoomed' ? mapY : Math.round((mapY / 2000) * 365)
      return [px, py]
    }

    const curLocId = `area:${this.currentOverlandAreaId}`
    const activeLocId = this.selectedDestinationId ?? curLocId
    const [curW, curS] = resolveWorldCoord(curLocId) ?? [1453, 1292]
    const [activeW, activeS] = resolveWorldCoord(activeLocId) ?? [curW, curS]

    if (coordHost) {
      coordHost.style.pointerEvents = 'none'
      const enc = this.activeOverlandEncounter
      const dispW = enc ? enc.midpointW : activeW
      const dispS = enc ? enc.midpointS : activeS
      coordHost.innerHTML = `
        <div class="oa-map-coord-val" style="top:0">${dispW} W</div>
        <div class="oa-map-coord-val" style="top:30px">${dispS} S</div>`
    }

    // Dotted overland travel trail SVG between current location and selected destination
    const [curPx, curPy] = toStagePx(curW, curS)
    const [destPx, destPy] = toStagePx(activeW, activeS)
    const hasRouteSelection = activeLocId !== curLocId || Boolean(this.activeOverlandEncounter)
    const stageW = this.mapZoomMode === 'zoomed' ? 2000 : 501
    const stageH = this.mapZoomMode === 'zoomed' ? 2000 : 365
    let trailSvgHtml = ''
    if (hasRouteSelection) {
      const enc = this.activeOverlandEncounter
      const [ambPx, ambPy] = enc
        ? toStagePx(enc.midpointW, enc.midpointS)
        : [Math.round((curPx + destPx) * 0.5), Math.round((curPy + destPy) * 0.5)]
      const dx = destPx - curPx
      const dy = destPy - curPy
      const distPx = Math.max(1, Math.hypot(dx, dy))
      const steps = Math.max(6, Math.min(28, Math.round(distPx / 11)))
      const dots: string[] = []
      for (let sIdx = 1; sIdx < steps; sIdx++) {
        const t = sIdx / steps
        const bx = Math.round(curPx + dx * t)
        const by = Math.round(curPy + dy * t)
        const traveled = enc ? t <= 0.52 : true
        dots.push(
          `<circle cx="${bx}" cy="${by}" r="${traveled ? 3.1 : 2.3}" fill="${traveled ? '#e03422' : 'rgba(244,210,88,0.55)'}" stroke="#1a0d06" stroke-width="1" />`,
        )
      }
      trailSvgHtml = `
        <svg class="oa-map-trail-svg" width="${stageW}" height="${stageH}" viewBox="0 0 ${stageW} ${stageH}">
          <line x1="${curPx}" y1="${curPy}" x2="${destPx}" y2="${destPy}" stroke="rgba(26,12,6,0.72)" stroke-width="4" stroke-dasharray="3 8" />
          ${dots.join('')}
          <circle cx="${curPx}" cy="${curPy}" r="5.5" fill="#46d160" stroke="#120b05" stroke-width="1.5" />
          ${enc ? `<circle cx="${ambPx}" cy="${ambPy}" r="7.5" fill="#d92218" stroke="#ffe07d" stroke-width="2" />` : ''}
        </svg>
        ${enc ? `<div class="oa-map-ambush-pin" style="left:${ambPx}px;top:${ambPy}px" title="${escapeHtml(enc.title)}">⚔</div>` : ''}`
    }

    const pinsHtml = locations
      .map((loc, idx) => {
        const [w, s] = resolveWorldCoord(loc.id, loc.w, loc.s) ?? [
          900 + (idx % 5) * 140,
          700 + Math.floor(idx / 5) * 180,
        ]
        const [px, py] = toStagePx(w, s)
        const active = activeLocId === loc.id
        const isCurrent = curLocId === loc.id
        return `<button type="button" class="oa-map-dot${active ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}" data-map-dest="${escapeHtml(loc.id)}" data-coord-w="${w}" data-coord-s="${s}" style="left:${px}px;top:${py}px" title="${escapeHtml(loc.name)} (${w} W, ${s} S)${isCurrent ? ' — Current Location' : ' — Click to Plot Trail, Double-click to Travel'}">
        <span class="oa-map-dot-pip"></span>
        <span class="oa-map-dot-label">${escapeHtml(loc.name)}</span>
      </button>`
      })
      .join('')

    const curLocMeta = locations.find(l => l.id === curLocId)
    const destLocMeta = locations.find(l => l.id === activeLocId)
    const estHours = Math.max(4, Math.min(96, Math.round(Math.hypot(activeW - curW, activeS - curS) * 0.08) || 6))
    const routeBannerHtml =
      hasRouteSelection && !this.activeOverlandEncounter
        ? `<div class="oa-map-route-plaque">
            <span><strong>${escapeHtml(curLocMeta?.name ?? 'Origin')}</strong> → <strong>${escapeHtml(destLocMeta?.name ?? activeLocId.replace(/^area:|^loc:/, ''))}</strong> · ~${estHours}h</span>
            <div class="oa-map-route-actions">
              <button type="button" class="oa-map-action-pill" data-map-embark="0">Embark</button>
              <button type="button" class="oa-map-action-pill oa-map-action-pill--warn" data-map-embark="1" title="Embark along wilderness road with active ambush check">Road Patrol</button>
            </div>
          </div>`
        : ''

    const enc = this.activeOverlandEncounter
    const encounterModalHtml = enc
      ? `<div class="oa-map-encounter-modal" data-oa-overland-encounter="${escapeHtml(enc.kind)}">
          <div class="oa-map-enc-hdr">
            <span class="oa-map-enc-badge">⚔ Overland Ambush</span>
            <span class="oa-map-enc-coords">${enc.midpointW} W, ${enc.midpointS} S</span>
          </div>
          <h4 class="oa-map-enc-title">${escapeHtml(enc.title)}</h4>
          <p class="oa-map-enc-desc">${escapeHtml(enc.subtitle)}</p>
          <div class="oa-map-enc-meta">
            <span>Route: <strong>${escapeHtml(enc.originName)} → ${escapeHtml(enc.destName)}</strong></span>
            <span>Hostiles: <strong>${escapeHtml(enc.enemies.join(', '))}</strong></span>
          </div>
          <div class="oa-map-enc-btns">
            <button type="button" class="oa-map-enc-btn oa-map-enc-btn--fight" data-enc-resolve="fight">⚔ Fight Ambush</button>
            <button type="button" class="oa-map-enc-btn" data-enc-resolve="evade">🕶 Evade (Prowl)</button>
            <button type="button" class="oa-map-enc-btn" data-enc-resolve="bribe">🪙 Parley / Bribe (50g)</button>
          </div>
        </div>`
      : ''

    const mapStageHtml =
      this.mapZoomMode === 'zoomed'
        ? `<div class="oa-map-pan-layer" style="left:${this.mapPanX}px;top:${this.mapPanY}px">
            <img class="oa-map-img oa-map-img--zoomed" src="asset://gui/sprites/worldmap.png" alt="" draggable="false" />
            ${trailSvgHtml}
            ${pinsHtml}
          </div>`
        : `<img class="oa-map-img oa-map-img--whole" src="asset://gui/sprites/worldmapwhole.png" alt="" draggable="false" />
          ${trailSvgHtml}
          ${pinsHtml}`

    host.innerHTML = `
      <div class="oa-map-canvas" style="${this.mapZoomMode === 'zoomed' ? 'cursor:grab' : ''}">
        ${mapStageHtml}
        <div class="oa-map-mode-bar">
          <button type="button" class="oa-map-mode-chip is-active" data-map-switch-mode="world">World Map</button>
          <button type="button" class="oa-map-mode-chip" data-map-switch-mode="local">Local Town Map</button>
        </div>
        ${
          hubFastTravelRoutes.length > 0 && !this.activeOverlandEncounter
            ? `<div class="oa-map-transit-plaque" data-arcanum-hub-transit="true">
              <span class="oa-map-transit-hdr">Chartered Transit:</span>
              <div class="oa-map-transit-chips">
                ${hubFastTravelRoutes
                  .map(
                    rt =>
                      `<button type="button" class="oa-map-transit-chip${rt.bannedByMagick ? ' is-banned' : ''}" data-fast-travel-route="${escapeHtml(rt.id)}" title="${escapeHtml(rt.bannedByMagick ? `Refused by Steam Rail Conductor: Magickal Aptitude (+${snap?.actor.aptitude ?? 0}) >= +45` : `${rt.fareGold}g · ${rt.travelHours}h`)}">${escapeHtml(rt.label)}</button>`,
                  )
                  .join('')}
              </div>
            </div>`
            : ''
        }
        ${routeBannerHtml}
        ${encounterModalHtml}
        <div class="oa-map-routes-strip" data-arcanum-fast-travel-routes="true">
          ${exits
            .map(
              ex =>
                `<button type="button" class="oa-map-waypoint-chip" data-map-exit="${escapeHtml(ex.id)}">${escapeHtml(ex.label ?? ex.id)}</button>`,
            )
            .join('')}
          ${routes
            .map(
              rt =>
                `<button type="button" class="oa-map-waypoint-chip" data-fast-travel-route="${escapeHtml(rt.id)}" title="${rt.fareGold}g · ${rt.travelHours}h">${escapeHtml(rt.label)}</button>`,
            )
            .join('')}
        </div>
      </div>`

    const canvasEl = host.querySelector<HTMLElement>('.oa-map-canvas')
    const panLayer = host.querySelector<HTMLElement>('.oa-map-pan-layer')
    if (canvasEl && panLayer && this.mapZoomMode === 'zoomed') {
      canvasEl.onmousedown = e => {
        if ((e.target as HTMLElement).closest('button, details, summary, .oa-map-encounter-modal')) return
        this.isDraggingMap = true
        this.mapDragStart = [e.clientX - this.mapPanX, e.clientY - this.mapPanY]
      }
      canvasEl.onmousemove = e => {
        if (!this.isDraggingMap) return
        this.mapPanX = Math.min(0, Math.max(-1499, e.clientX - this.mapDragStart[0]))
        this.mapPanY = Math.min(0, Math.max(-1635, e.clientY - this.mapDragStart[1]))
        panLayer.style.left = `${this.mapPanX}px`
        panLayer.style.top = `${this.mapPanY}px`
      }
      canvasEl.onmouseup = () => {
        this.isDraggingMap = false
      }
      canvasEl.onmouseleave = () => {
        this.isDraggingMap = false
      }
    }

    host.querySelectorAll<HTMLButtonElement>('[data-map-switch-mode]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const m = btn.getAttribute('data-map-switch-mode')
        if (m === 'world' || m === 'local') this.setMapViewMode(m)
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-map-embark]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const dest = this.selectedDestinationId
        if (!dest) return
        const triggerEncounter = btn.getAttribute('data-map-embark') === '1'
        const cleanDest = dest.startsWith('area:') ? dest.slice(5) : dest
        void this.travelToOverlandArea(cleanDest, { triggerEncounter })
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-enc-resolve]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const strat = btn.getAttribute('data-enc-resolve')
        if (strat === 'fight' || strat === 'evade' || strat === 'bribe') {
          void this.resolveOverlandEncounter(strat)
        }
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-map-dest]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        this.selectedDestinationId = btn.getAttribute('data-map-dest')
        this.scheduleSync(0)
      }
      btn.ondblclick = e => {
        e.stopPropagation()
        const dest = btn.getAttribute('data-map-dest')
        if (!dest) return
        if (dest.startsWith('area:')) {
          void this.travelToOverlandArea(dest.slice(5))
        } else {
          void this.travelToOverlandArea(dest)
        }
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-map-exit]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const exitId = btn.getAttribute('data-map-exit')
        if (exitId) {
          this.closeAllModalWindows()
          void this.client.travelToExit(exitId)
        }
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-fast-travel-route]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const routeId = btn.getAttribute('data-fast-travel-route')
        if (routeId) void this.bookFastTravelTicket(routeId)
      }
    })
  }

  private renderLocalTownMap(host: HTMLElement, coordHost: HTMLElement | null): void {
    const clientAny = this.client as unknown as {
      map?: { id?: string; name?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
      world?: { entityManager?: { entities?: Map<string, unknown> } }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const mapId = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
    const px = Math.round(clientAny.player?.base?.location?.x ?? 84176)
    const py = Math.round(clientAny.player?.base?.location?.y ?? 90226)
    const areaTitle =
      mapId === 'Arcanum1-024-fixed'
        ? (this.retailGameAreas[String(this.currentOverlandAreaId)]?.name ?? 'Arcanum Frontier')
        : mapId
    const wCoord = Math.round(py / 64)
    const sCoord = Math.round(px / 64)
    if (coordHost) {
      coordHost.style.pointerEvents = 'none'
      coordHost.innerHTML = `
        <div class="oa-map-coord-val" style="top:0">${wCoord} W</div>
        <div class="oa-map-coord-val" style="top:30px">${sCoord} S</div>`
    }

    const radius = Math.max(20, Math.min(90, this.localMapRadiusTiles))
    const viewW = 501
    const viewH = 365
    const cx = 250
    const cy = 186
    const scale = Math.min(viewW, viewH) / (radius * 2)
    const projectTile = (tx: number, ty: number): readonly [number, number] => {
      // Isometric-aligned north-up tactical projection matching CompassN
      const dx = tx - px
      const dy = ty - py
      const sx = Math.round(cx + (dx - dy) * 0.72 * scale)
      const sy = Math.round(cy + (dx + dy) * 0.42 * scale)
      return [sx, sy]
    }

    interface LandmarkPin {
      readonly id: string
      readonly label: string
      readonly kind: 'follower' | 'npc' | 'exit' | 'door' | 'chest'
      readonly sx: number
      readonly sy: number
      readonly tile: readonly [number, number]
    }
    const landmarks: LandmarkPin[] = []
    const entities = clientAny.world?.entityManager?.entities
    if (entities && typeof entities.values === 'function') {
      const followerSet = new Set(this.recruitedFollowerEntities.values())
      for (const ent of entities.values()) {
        if (!ent || ent === clientAny.player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | {
              type?: string
              location?: { x?: number; y?: number }
              health?: { damage?: number }
              flags?: { has?: (f: string) => boolean }
            }
          | undefined
        if (!base?.location) continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed') || base.flags?.has?.('Inventory')) continue
        const tx = Math.round(base.location.x ?? 0)
        const ty = Math.round(base.location.y ?? 0)
        if (Math.hypot(tx - px, ty - py) > radius * 1.35) continue
        const subTrans = this.lookupSubMapTransition(rec)
        const t = base.type ?? ''
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const [sx, sy] = projectTile(tx, ty)
        if (sx < 14 || sx > viewW - 14 || sy < 34 || sy > viewH - 36) continue
        if (subTrans) {
          landmarks.push({ id: sp, label: subTrans.objectName, kind: 'exit', sx, sy, tile: [tx, ty] })
          continue
        }
        if (followerSet.has(rec)) {
          landmarks.push({
            id: sp,
            label: this.resolveEntityDisplayName(rec),
            kind: 'follower',
            sx,
            sy,
            tile: [tx, ty],
          })
          continue
        }
        if (t === 'Npc') {
          const critter = rec.critter as { deathTime?: number } | undefined
          if ((base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
          const disp = this.resolveEntityDisplayName(rec)
          if (!disp || /^npc$/i.test(disp)) continue
          landmarks.push({ id: sp, label: disp, kind: 'npc', sx, sy, tile: [tx, ty] })
        } else if (t === 'Container') {
          landmarks.push({ id: sp, label: this.resolveEntityDisplayName(rec), kind: 'chest', sx, sy, tile: [tx, ty] })
        } else if (t === 'Portal' && landmarks.filter(l => l.kind === 'door').length < 10) {
          const disp = this.resolveEntityDisplayName(rec)
          if (!/window/i.test(disp)) {
            landmarks.push({ id: sp, label: disp, kind: 'door', sx, sy, tile: [tx, ty] })
          }
        }
      }
    }

    // De-clutter labels so named landmarks stay crisp and legible
    const namedLandmarks = landmarks.filter(
      l =>
        l.kind === 'follower' ||
        l.kind === 'exit' ||
        (l.kind === 'npc' && !/guard|villager|citizen|peasant/i.test(l.label)),
    )
    const placedLabelBoxes: { x: number; y: number }[] = []
    const shouldShowLabel = (sx: number, sy: number, important: boolean): boolean => {
      if (!important) return false
      if (placedLabelBoxes.some(b => Math.abs(b.x - sx) < 62 && Math.abs(b.y - sy) < 16)) return false
      placedLabelBoxes.push({ x: sx, y: sy })
      return true
    }

    const mapNotesOnThisMap = this.customMapNotes.filter(n => n.mapId === mapId)
    const exploredCount = [...this.visitedLocalSectors].filter(k => k.startsWith(`${mapId}:`)).length

    host.innerHTML = `
      <div class="oa-localmap-stage" data-oa-local-townmap="true">
        <div class="oa-localmap-grid"></div>
        <div class="oa-localmap-fog"></div>
        <div class="oa-map-mode-bar">
          <button type="button" class="oa-map-mode-chip" data-map-switch-mode="world">World Map</button>
          <button type="button" class="oa-map-mode-chip is-active" data-map-switch-mode="local">Local Town Map</button>
          <span class="oa-localmap-title">${escapeHtml(areaTitle)} · [${px}, ${py}] · ${exploredCount} sectors</span>
          <div class="oa-localmap-zoom">
            <button type="button" class="oa-map-mode-chip" data-local-zoom="-12" title="Zoom In">+</button>
            <button type="button" class="oa-map-mode-chip" data-local-zoom="12" title="Zoom Out">−</button>
          </div>
        </div>

        ${landmarks
          .slice(0, 38)
          .map(lm => {
            const showLbl = shouldShowLabel(
              lm.sx,
              lm.sy,
              lm.kind === 'follower' || lm.kind === 'exit' || (lm.kind === 'npc' && namedLandmarks.includes(lm)),
            )
            return `<button type="button" class="oa-local-pin oa-local-pin--${lm.kind}" data-local-ent="${escapeHtml(lm.id)}" style="left:${lm.sx}px;top:${lm.sy}px" title="${escapeHtml(lm.label)} [${lm.tile[0]}, ${lm.tile[1]}]">
            <span class="oa-local-pin-dot"></span>
            ${showLbl ? `<span class="oa-local-pin-lbl">${escapeHtml(lm.label)}</span>` : ''}
          </button>`
          })
          .join('')}

        <div class="oa-local-pin oa-local-pin--hero" style="left:${cx}px;top:${cy}px" title="${escapeHtml(this.heroIdentity.name)} [${px}, ${py}]">
          <span class="oa-local-pin-dot">★</span>
          <span class="oa-local-pin-lbl">${escapeHtml(this.heroIdentity.name)}</span>
        </div>

        ${mapNotesOnThisMap
          .map(note => {
            const [nx, ny] = projectTile(note.tile[0], note.tile[1])
            const clampedX = Math.max(24, Math.min(viewW - 24, nx))
            const clampedY = Math.max(42, Math.min(viewH - 44, ny))
            return `<div class="oa-local-note-pin" style="left:${clampedX}px;top:${clampedY}px" title="${escapeHtml(note.title)}: ${escapeHtml(note.text)}">
            <span class="oa-local-note-seal">📌</span>
            <span class="oa-local-note-tag">${escapeHtml(note.title)}</span>
            <button type="button" class="oa-local-note-del" data-del-local-note="${escapeHtml(note.id)}" title="Remove note">×</button>
          </div>`
          })
          .join('')}

        <div class="oa-localmap-footer">
          <div class="oa-localmap-legend">
            <span><i class="is-hero"></i>Hero</span>
            <span><i class="is-fol"></i>Party</span>
            <span><i class="is-npc"></i>NPC</span>
            <span><i class="is-exit"></i>Passage</span>
            <span><i class="is-note"></i>Note (${mapNotesOnThisMap.length})</span>
          </div>
          <div class="oa-localmap-note-form">
            <input type="text" class="oa-localmap-note-input" placeholder="Pin custom note at [${px}, ${py}]…" maxlength="60" aria-label="Custom map note" />
            <button type="button" class="oa-map-action-pill" data-add-local-note="1">+ Pin Note</button>
          </div>
        </div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-map-switch-mode]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const m = btn.getAttribute('data-map-switch-mode')
        if (m === 'world' || m === 'local') this.setMapViewMode(m)
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-local-zoom]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const delta = Number(btn.getAttribute('data-local-zoom') ?? '0')
        this.localMapRadiusTiles = Math.max(20, Math.min(90, this.localMapRadiusTiles + delta))
        this.scheduleSync(0)
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-local-ent]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-local-ent')
        if (id) {
          this.closeAllModalWindows()
          void this.interactWithWorldEntity(id)
        }
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-del-local-note]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-del-local-note')
        if (id) this.deleteMapNote(id)
      }
    })
    const noteInput = host.querySelector<HTMLInputElement>('.oa-localmap-note-input')
    const submitNote = () => {
      const val = noteInput?.value.trim() ?? ''
      if (val) {
        this.addMapNote(val)
      } else {
        this.addMapNote(`${areaTitle} Landmark`, `Scouted ${areaTitle} around [${px}, ${py}].`)
      }
    }
    host.querySelector<HTMLButtonElement>('[data-add-local-note]')?.addEventListener('click', e => {
      e.stopPropagation()
      submitNote()
    })
    noteInput?.addEventListener('keydown', e => {
      e.stopPropagation()
      if (e.key === 'Enter') {
        e.preventDefault()
        submitNote()
      }
    })
  }

  private renderFateModal(): void {
    const fateWin = this.client.guiManager.findWidget('fateWin')
    if (!fateWin) return
    fateWin.element?.setAttribute('data-arcanum-window', 'fate')
    // Ghidra fate_ui_create (0x0056fc70): 12 options at 18px vertical pitch
    const host = ensureOverlayHost(fateWin, 'fate-powers', { left: 11, top: 3, width: 228, height: 226 })
    if (!host) return

    const snap = this.controller.viewModel.snapshot
    const pts = snap?.actor.fatePoints ?? 0
    const queued = snap?.actor.queuedFateAction
    const powers: readonly [string, string][] = [
      ['critical-hit', 'Critical Hit'],
      ['critical-success', 'Critical Success'],
      ['critical-miss', 'Critical Miss (Opponent)'],
      ['good-reaction', 'Force Good Reaction'],
      ['heal-full', 'Miraculous Heal'],
      ['identify', 'Identify Item'],
      ['pickpocket', 'Force Pick Pocket'],
      ['lockpick', 'Force Pick Lock'],
      ['backstab', 'Force Backstab'],
      ['disarm-trap', 'Force Disarm Trap'],
      ['prowl', 'Force Prowl'],
      ['max-damage', 'Maximum Damage'],
    ]
    host.innerHTML = `
      <div class="oa-oracle-menu-list" title="Fate Points: ${pts}${queued ? ` (Queued: ${escapeHtml(String(queued))})` : ''}">
        ${powers
          .map(
            ([act, label]) =>
              `<button type="button" class="oa-oracle-menu-row${queued === act ? ' is-active' : ''}" data-fate-act="${act}">${escapeHtml(label)}</button>`,
          )
          .join('')}
      </div>`
    host.querySelectorAll<HTMLButtonElement>('[data-fate-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const act = btn.getAttribute('data-fate-act')
        if (act) void this.queueFatePower(act)
        this.closeAllModalWindows()
      }
    })
  }

  private renderRestModal(): void {
    const restWin = this.client.guiManager.findWidget('restWin')
    if (!restWin) return
    restWin.element?.setAttribute('data-arcanum-window', 'rest')
    // Ghidra sleep_ui_create (0x0057b4f0): 8 options at 18px vertical pitch starting at (36, 2)
    const host = ensureOverlayHost(restWin, 'rest-options', { left: 32, top: 2, width: 186, height: 150 })
    if (!host) return

    const options: readonly [string, string][] = [
      ['1-hour', 'Rest 1 Hour'],
      ['2-hours', 'Rest 2 Hours'],
      ['4-hours', 'Rest 4 Hours'],
      ['8-hours', 'Rest 8 Hours'],
      ['until-morning', 'Rest Until Morning'],
      ['until-evening', 'Rest Until Evening'],
      ['until-healed', 'Rest Until Healed'],
      ['cancel', 'Cancel'],
    ]
    host.innerHTML = `
      <div class="oa-oracle-menu-list">
        ${options
          .map(
            ([kind, label]) =>
              `<button type="button" class="oa-oracle-menu-row" data-rest-kind="${kind}">${escapeHtml(label)}</button>`,
          )
          .join('')}
      </div>`
    host.querySelectorAll<HTMLButtonElement>('[data-rest-kind]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const kind = btn.getAttribute('data-rest-kind') ?? 'cancel'
        if (kind !== 'cancel') {
          void this.restParty(
            kind as '1-hour' | '2-hours' | '4-hours' | '8-hours' | 'until-morning' | 'until-evening' | 'until-healed',
          )
        }
        this.closeAllModalWindows()
      }
    })
  }

  private renderPauseMenu(): void {
    const mgr = this.client.guiManager
    const pauseWin = mgr.findWidget('pauseWin')
    if (!pauseWin) return
    pauseWin.element?.setAttribute('data-arcanum-window', 'pause')
    const host = ensureOverlayHost(pauseWin, 'pause-menu-plaque', { left: 266, top: 82, width: 268, height: 356 })
    if (!host) return

    const plaqueBtn = (act: string, label: string) =>
      `<button type="button" class="oa-troika-menu-btn" data-pause-act="${act}">${renderBitmapTextHtml(mgr, 'casablancaantique30font', label, { color: '#a41d14', hoverColor: '#f2321b', align: 'center' })}</button>`

    host.innerHTML = `
      <div class="oa-troika-plaque">
        ${plaqueBtn('save', 'Save Game')}
        ${plaqueBtn('load', 'Load Game')}
        ${plaqueBtn('party', 'Co-op Party')}
        ${plaqueBtn('options', 'Options')}
        ${plaqueBtn('quit', 'Quit Game')}
        ${plaqueBtn('continue', 'Continue')}
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-pause-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const act = btn.getAttribute('data-pause-act')
        if (act === 'save' || act === 'load') this.openWindow('saves')
        else if (act === 'party') this.openWindow('party')
        else if (act === 'options') this.openWindow('options')
        else if (act === 'quit') {
          this.closeAllModalWindows()
          void this.callbacks.quitToMenu()
        } else {
          this.closeAllModalWindows()
        }
      }
    })
  }

  private renderOptionsMenu(): void {
    const mgr = this.client.guiManager
    const optWin = mgr.findWidget('optionsWin')
    if (!optWin) return
    optWin.element?.setAttribute('data-arcanum-window', 'options')
    const host = ensureOverlayHost(optWin, 'options-screen', { left: 0, top: 0, width: 800, height: 600 })
    if (!host) return

    const mixer = this.controller.viewModel.audioMixer
    const g = this.gameOptions
    const cyclicRow = (id: string, title: string, value: string, left: number, top: number) => `
      <div class="oa-opt-cyclic" style="left:${left}px;top:${top}px">
        <div class="oa-opt-cyclic-title">${escapeHtml(title)}</div>
        <div class="oa-opt-cyclic-ctrl">
          <button type="button" class="oa-opt-arrow oa-opt-arrow--l" data-opt-cycle="${id}" data-dir="-1" aria-label="Previous ${escapeHtml(title)}"></button>
          <span class="oa-opt-cyclic-val">${escapeHtml(value)}</span>
          <button type="button" class="oa-opt-arrow oa-opt-arrow--r" data-opt-cycle="${id}" data-dir="1" aria-label="Next ${escapeHtml(title)}"></button>
        </div>
      </div>`

    let bodyHtml = ''
    if (this.optionsTab === 'game') {
      bodyHtml =
        cyclicRow('module', 'Module', g.module, 260, 122) +
        cyclicRow('difficulty', 'Difficulty', g.difficulty, 260, 198) +
        cyclicRow('violenceFilter', 'Violence Filter', g.violenceFilter, 260, 274) +
        cyclicRow('defaultCombatMode', 'Default Combat Mode', g.defaultCombatMode, 260, 350) +
        cyclicRow('autoAttack', 'Auto Attack', g.autoAttack, 530, 122) +
        cyclicRow('autoSwitchWeapons', 'Auto Switch Weapons', g.autoSwitchWeapons, 530, 198) +
        cyclicRow('alwaysRun', 'Always Run', g.alwaysRun, 530, 274) +
        cyclicRow('followerSkills', 'Follower Skills', g.followerSkills, 530, 350)
    } else if (this.optionsTab === 'video') {
      bodyHtml =
        cyclicRow('brightness', 'Brightness', `${g.brightness}%`, 260, 122) +
        cyclicRow('objectLighting', 'Object Lighting', g.objectLighting, 260, 198) +
        cyclicRow('shadows', 'Shadows', g.shadows, 260, 274) +
        cyclicRow('showFps', 'Show FPS', g.showFps, 260, 350)
    } else {
      bodyHtml =
        cyclicRow('masterVol', 'Master Volume', `${Math.round(mixer.masterVolume * 100)}%`, 260, 122) +
        cyclicRow('musicVol', 'Music Volume', `${Math.round(mixer.categories.music * 100)}%`, 260, 198) +
        cyclicRow('sfxVol', 'SFX Volume', `${Math.round(mixer.categories.sfx * 100)}%`, 260, 274) +
        cyclicRow('voiceVol', 'Voice Volume', `${Math.round(mixer.categories.voice * 100)}%`, 260, 350) +
        cyclicRow('muted', 'Audio Mute', mixer.muted ? 'Muted' : 'Active', 530, 122)
    }

    const navBtn = (tab: string, label: string, active: boolean) =>
      `<button type="button" class="oa-troika-menu-btn${active ? ' is-active' : ''}" data-opt-tab="${tab}">${renderBitmapTextHtml(mgr, 'casablancaantique30font', label, { color: active ? '#f2321b' : '#a41d14', hoverColor: '#f2321b', align: 'center' })}</button>`

    const defaultTabHelp =
      this.optionsTab === 'game'
        ? 'Configure gameplay difficulty, combat pacing, and follower behavior.'
        : this.optionsTab === 'video'
          ? 'Adjust brightness, dynamic object lighting, shadows, and FPS display.'
          : 'Adjust master, music, sound effect, and voice volume levels.'

    host.innerHTML = `
      <div class="oa-opt-nav">
        ${navBtn('game', 'Game', this.optionsTab === 'game')}
        ${navBtn('video', 'Video', this.optionsTab === 'video')}
        ${navBtn('sound', 'Sound', this.optionsTab === 'sound')}
        ${navBtn('done', 'Done', false)}
      </div>
      ${bodyHtml}
      <div class="oa-opt-footer-help">${escapeHtml(defaultTabHelp)}</div>`

    host.querySelectorAll<HTMLButtonElement>('[data-opt-tab]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const t = btn.getAttribute('data-opt-tab')
        if (t === 'done') this.openWindow('pause')
        else if (t === 'game' || t === 'video' || t === 'sound') {
          this.optionsTab = t
          this.scheduleSync(0)
        }
      }
    })

    const cycleList = <T extends string>(cur: T, vals: readonly T[], dir: number): T =>
      vals[(vals.indexOf(cur) + dir + vals.length) % vals.length]!

    host.querySelectorAll<HTMLButtonElement>('[data-opt-cycle]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-opt-cycle')
        const dir = Number(btn.getAttribute('data-dir') ?? '1')
        if (id === 'difficulty') g.difficulty = cycleList(g.difficulty, ['Easy', 'Moderate', 'Hard'], dir)
        else if (id === 'violenceFilter') g.violenceFilter = g.violenceFilter === 'Off' ? 'On' : 'Off'
        else if (id === 'defaultCombatMode') {
          g.defaultCombatMode = cycleList(g.defaultCombatMode, ['Real Time', 'Turn-Based', 'Fast Turn-Based'], dir)
          const modeMap: Record<string, CombatModeKind> = {
            'Real Time': 'realtime',
            'Turn-Based': 'turn-based',
            'Fast Turn-Based': 'fast-turn-based',
          }
          void this.dispatchBeta('set-combat-mode', { mode: modeMap[g.defaultCombatMode] ?? 'realtime' })
        } else if (id === 'autoAttack') g.autoAttack = g.autoAttack === 'On' ? 'Off' : 'On'
        else if (id === 'autoSwitchWeapons') g.autoSwitchWeapons = g.autoSwitchWeapons === 'On' ? 'Off' : 'On'
        else if (id === 'alwaysRun') g.alwaysRun = g.alwaysRun === 'On' ? 'Off' : 'On'
        else if (id === 'followerSkills') g.followerSkills = g.followerSkills === 'On' ? 'Off' : 'On'
        else if (id === 'brightness') g.brightness = Math.min(100, Math.max(0, g.brightness + dir * 10))
        else if (id === 'objectLighting') g.objectLighting = g.objectLighting === 'On' ? 'Off' : 'On'
        else if (id === 'shadows') g.shadows = g.shadows === 'On' ? 'Off' : 'On'
        else if (id === 'showFps') g.showFps = g.showFps === 'On' ? 'Off' : 'On'
        else if (id === 'masterVol')
          this.controller.updateAudioMixer({
            masterVolume: Math.min(1, Math.max(0, Math.round((mixer.masterVolume + dir * 0.1) * 10) / 10)),
          })
        else if (id === 'musicVol')
          this.controller.updateAudioMixer({
            categories: { music: Math.min(1, Math.max(0, Math.round((mixer.categories.music + dir * 0.1) * 10) / 10)) },
          })
        else if (id === 'sfxVol')
          this.controller.updateAudioMixer({
            categories: { sfx: Math.min(1, Math.max(0, Math.round((mixer.categories.sfx + dir * 0.1) * 10) / 10)) },
          })
        else if (id === 'voiceVol')
          this.controller.updateAudioMixer({
            categories: { voice: Math.min(1, Math.max(0, Math.round((mixer.categories.voice + dir * 0.1) * 10) / 10)) },
          })
        else if (id === 'muted') this.controller.updateAudioMixer({ muted: !mixer.muted })
        this.scheduleSync(0)
      }
    })
  }

  private renderWrittenReader(): void {
    const writtenWin = this.client.guiManager.findWidget('writtenWin')
    if (!writtenWin) return
    writtenWin.element?.setAttribute('data-arcanum-window', 'written')

    const bgByKind: Record<WrittenDocumentView['kind'], string> = {
      book: 'bookbackground',
      note: 'notebackground',
      newspaper: 'newsbackground',
      telegram: 'telebackground',
    }
    const desiredSprite = bgByKind[this.activeWrittenDoc.kind]
    if (writtenWin.sprite?.key !== desiredSprite) {
      writtenWin.setSprite(desiredSprite)
    }

    const isNote = this.activeWrittenDoc.kind === 'note'
    const isBook = this.activeWrittenDoc.kind === 'book'
    const bounds = isNote
      ? { left: 238, top: 42, width: 202, height: 306 }
      : isBook
        ? { left: 56, top: 38, width: 534, height: 312 }
        : { left: 56, top: 38, width: 556, height: 312 }
    const host = ensureOverlayHost(writtenWin, 'written-content', bounds)
    if (!host) return
    host.style.left = `${bounds.left}px`
    host.style.top = `${bounds.top}px`
    host.style.width = `${bounds.width}px`
    host.style.height = `${bounds.height}px`
    const pageText = this.activeWrittenDoc.pages[this.writtenPageIndex] ?? ''
    const headerStyle = isNote
      ? ' style="padding:0 10px 4px;margin-bottom:8px;justify-content:center;text-align:center"'
      : ''
    const h4Style = isNote ? ' style="font-size:13.5px;line-height:1.25"' : ''
    const bodyStyle = isNote
      ? ' style="scrollbar-width:none;font-size:12px;line-height:1.4;padding:2px 8px 0"'
      : isBook
        ? ' style="padding:4px 36px 0 26px;column-count:2;column-gap:52px"'
        : ''
    host.innerHTML = `
      <div class="oa-written-sheet">
        <div class="oa-written-header"${headerStyle}>
          <h4${h4Style}>${escapeHtml(this.activeWrittenDoc.title)}</h4>
        </div>
        <div class="oa-written-body"${bodyStyle}>${escapeHtml(pageText).replaceAll('\n', '<br />')}</div>
        <div class="oa-book-page-num">-${this.writtenPageIndex + 1} / ${this.activeWrittenDoc.pages.length}-${this.writtenBookmarked ? ' ★' : ''}</div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-written-kind]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const k = btn.getAttribute('data-written-kind') as WrittenDocumentView['kind'] | null
        if (k) {
          this.activeWrittenDoc = { ...this.activeWrittenDoc, kind: k }
          this.scheduleSync(0)
        }
      }
    })
  }

  private describeStoryStateSummary(storyState: number, mapId: string): string {
    const fromTable = this.retailQuestLog.storyStates[String(storyState)]
    if (fromTable && fromTable.trim()) return fromTable.trim()
    if (storyState >= 24)
      return 'Kerghan the Terrible has been defeated in the Void, and the fate of Arcanum is sealed in legend.'
    if (storyState >= 20 || mapId === 'Void')
      return 'Banished beyond the Ring of Brodgar into the Void, you seek Arronax and confront Kerghan the Terrible.'
    if (storyState >= 18)
      return "Armed with Nasrudin's counsel on Thanatos, you cross the Vendigroth Wastes toward Tulla and the Void."
    if (storyState >= 13)
      return "Uncovering the Dark Elf conspiracy in T'sen-Ang and Caladon, you pursue the truth of Nasrudin and Arronax."
    if (storyState >= 9)
      return 'Guided by the Elves of Qintarra and the Dwarves of the Stonewall Range, you trace the fate of the Black Mountain Clan.'
    if (storyState >= 5)
      return 'Serving Gilbert Bates in Tarant, you investigate the disappearance of the Black Mountain Clan.'
    return 'Having been given the strange ring by Preston Radcliffe at the Zephyr crash site, you seek its owner across Arcanum.'
  }

  getSavedCampaignSlots(): readonly {
    readonly slot: string
    readonly savedAt: string
    readonly mapId?: string
    readonly locationLabel?: string
    readonly storyState?: number
    readonly level?: number
    readonly heroName?: string
  }[] {
    const merged = new Map<
      string,
      {
        slot: string
        savedAt: string
        mapId?: string
        locationLabel?: string
        storyState?: number
        level?: number
        heroName?: string
      }
    >()
    for (const s of this.callbacks.getSaveSlots()) {
      merged.set(s.slot, { slot: s.slot, savedAt: s.savedAt })
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const idxRaw = localStorage.getItem('oa:campaign-saves:index')
        if (idxRaw) {
          const names = JSON.parse(idxRaw) as unknown
          if (Array.isArray(names)) {
            for (const rawName of names) {
              if (typeof rawName !== 'string' || !rawName) continue
              const rawPayload = localStorage.getItem(`oa:campaign-save:${rawName}`)
              if (rawPayload) {
                const parsed = JSON.parse(rawPayload) as Record<string, unknown>
                this.campaignSlotMemory.set(rawName, parsed)
              }
            }
          }
        }
      } catch {}
    }
    for (const [slot, rec] of this.campaignSlotMemory.entries()) {
      merged.set(slot, {
        slot,
        savedAt:
          typeof rec.savedAt === 'string' ? rec.savedAt : (merged.get(slot)?.savedAt ?? new Date().toISOString()),
        ...(typeof rec.mapId === 'string' ? { mapId: rec.mapId } : {}),
        ...(typeof rec.locationLabel === 'string' ? { locationLabel: rec.locationLabel } : {}),
        ...(typeof rec.retailStoryState === 'number' ? { storyState: rec.retailStoryState } : {}),
        ...(typeof rec.level === 'number' ? { level: rec.level } : {}),
        ...(typeof rec.heroName === 'string' ? { heroName: rec.heroName } : {}),
      })
    }
    return [...merged.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  }

  async saveCampaignSlot(rawSlot: string): Promise<{
    ok: boolean
    slot: string
    savedAt: string
    mapId: string
    tile: readonly [number, number]
    storyState: number
    companions: readonly string[]
  }> {
    const slot = (rawSlot || this.saveSlotName || 'campaign-1').trim() || 'campaign-1'
    this.saveSlotName = slot
    const clientAny = this.client as unknown as {
      map?: { id?: string; name?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
    }
    const snap = this.controller.viewModel.snapshot
    const mapId = String(clientAny.map?.id ?? (snap as { mapId?: string } | null)?.mapId ?? 'Arcanum1-024-fixed')
    const snapActorLoc = (snap?.actor as { location?: readonly [number, number] } | undefined)?.location
    const px = Math.round(clientAny.player?.base?.location?.x ?? snapActorLoc?.[0] ?? 82592)
    const py = Math.round(clientAny.player?.base?.location?.y ?? snapActorLoc?.[1] ?? 92960)
    const areaMeta = this.retailGameAreas[String(this.currentOverlandAreaId)]
    const locationLabel =
      mapId === 'Arcanum1-024-fixed'
        ? (areaMeta?.name ?? (snap?.overland.currentLocationId ?? 'Crash Site').replace(/^loc:/, '').replace(/-/g, ' '))
        : mapId
    const savedAt = new Date().toISOString()
    const localFlagsObj: Record<string, [number, number][]> = {}
    for (const [dlgPath, fmap] of this.dialogueLocalFlags.entries()) {
      localFlagsObj[dlgPath] = [...fmap.entries()]
    }
    const payload: Record<string, unknown> = {
      version: 1,
      slot,
      savedAt,
      heroName: this.heroIdentity.name,
      level: snap?.actor.level ?? 1,
      mapId,
      tile: [px, py],
      locationLabel,
      currentOverlandAreaId: this.currentOverlandAreaId,
      discoveredAreaIds: [...this.discoveredAreaIds],
      retailStoryState: this.retailStoryState,
      retailQuestStates: [...this.retailQuestStates.entries()],
      dialogueGlobalFlags: [...this.dialogueGlobalFlags.entries()],
      dialogueGlobalVariables: [...this.dialogueGlobalVariables.entries()],
      dialogueLocalFlags: localFlagsObj,
      metDialoguePaths: [...this.metDialoguePaths],
      recruitedNpcNames: [...this.recruitedNpcNames],
      recruitedFollowerOrders: [...this.recruitedFollowerOrders.entries()],
      lootedRetailItems: this.lootedRetailItems.map(it => ({ ...it })),
      localEquippedSlots: [...this.localEquippedSlots.entries()].map(([eqSlot, it]) => [eqSlot, { ...it }]),
      knownRumorIds: [...this.knownRumorIds],
      recordedRumors: [...this.recordedRumors],
      persuasionQuarterRanks: this.persuasionQuarterRanks,
      allocatedAttributeBonuses: [...this.allocatedAttributeBonuses.entries()],
      localSkillRanks: [...this.localSkillRanks.entries()],
      localSkillTraining: [...this.localSkillTraining.entries()],
      completedPaganAltars: [...this.completedPaganAltars],
      activePaganBlessings: [...this.activePaganBlessings.entries()],
      learnedSpellIds: [...this.learnedSpellIds],
      learnedFoundSchematicIds: [...this.learnedFoundSchematicIds],
      consumedShopQuantities: [...this.consumedShopQuantities.entries()],
      unlockedWorldLockIds: [...this.unlockedWorldLockIds],
      jammedWorldLockIds: [...this.jammedWorldLockIds],
      spottedWorldTrapIds: [...this.spottedWorldTrapIds],
      disarmedWorldTrapIds: [...this.disarmedWorldTrapIds],
      pickpocketedWorldNpcIds: [...this.pickpocketedWorldNpcIds],
      mapViewMode: this.mapViewMode,
      visitedLocalSectors: [...this.visitedLocalSectors],
      customMapNotes: this.customMapNotes.map(n => ({ ...n, tile: [n.tile[0], n.tile[1]] })),
      itemDurability: [...this.itemDurability.entries()].map(([id, d]) => [id, { ...d }]),
      companionInventories: [...this.companionInventories.entries()].map(([name, rows]) => [
        name,
        rows.map(r => ({ ...r })),
      ]),
      companionEquippedSlots: [...this.companionEquippedSlots.entries()].map(([name, eqMap]) => [
        name,
        [...eqMap.entries()].map(([slot, r]) => [slot, { ...r }]),
      ]),
      combatMode: this.controller.viewModel.combatMode,
      calledShot: this.controller.viewModel.calledShot,
      retailKills: this.retailKills,
      retailXpEarned: this.retailXpEarned,
      epilogueCompleted: this.epilogueCompleted,
      epilogueEndingId: this.epilogueEndingId,
      openingVirgilTriggered: this.openingVirgilTriggered,
    }
    this.campaignSlotMemory.set(slot, payload)
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(`oa:campaign-save:${slot}`, JSON.stringify(payload))
        const existingRaw = localStorage.getItem('oa:campaign-saves:index')
        const existing = existingRaw ? (JSON.parse(existingRaw) as string[]) : []
        const nextIdx = [slot, ...existing.filter(s => s !== slot)]
        localStorage.setItem('oa:campaign-saves:index', JSON.stringify(nextIdx))
      } catch {}
    }
    await this.callbacks.saveSlot(slot).catch(() => {})
    this.pushLog(`Saved campaign slot "${slot}" at ${locationLabel} ([${px}, ${py}], story #${this.retailStoryState}).`)
    this.scheduleSync(0)
    return {
      ok: true,
      slot,
      savedAt,
      mapId,
      tile: [px, py],
      storyState: this.retailStoryState,
      companions: [...this.recruitedNpcNames],
    }
  }

  async loadCampaignSlot(rawSlot: string): Promise<{
    ok: boolean
    slot: string
    mapId?: string
    tile?: readonly [number, number]
    storyState?: number
    companions?: readonly string[]
    error?: string
  }> {
    const slot = (rawSlot || this.saveSlotName || 'campaign-1').trim() || 'campaign-1'
    let payload = this.campaignSlotMemory.get(slot) ?? null
    if (!payload && typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(`oa:campaign-save:${slot}`)
        if (raw) {
          payload = JSON.parse(raw) as Record<string, unknown>
          this.campaignSlotMemory.set(slot, payload)
        }
      } catch {}
    }
    await this.callbacks.loadSlot(slot).catch(() => {})
    if (!payload) {
      this.pushLog(`Loaded authority slot "${slot}".`)
      this.scheduleSync(0)
      return { ok: true, slot }
    }
    this.saveSlotName = slot
    this.activeRetailDialogue = null
    this.closeAllModalWindows()

    if (typeof payload.currentOverlandAreaId === 'number') this.currentOverlandAreaId = payload.currentOverlandAreaId
    if (Array.isArray(payload.discoveredAreaIds)) {
      this.discoveredAreaIds.clear()
      for (const id of payload.discoveredAreaIds) if (typeof id === 'number') this.discoveredAreaIds.add(id)
    }
    if (typeof payload.retailStoryState === 'number') this.retailStoryState = payload.retailStoryState
    if (Array.isArray(payload.retailQuestStates)) {
      this.retailQuestStates.clear()
      for (const pair of payload.retailQuestStates) {
        if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
          this.retailQuestStates.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.dialogueGlobalFlags)) {
      this.dialogueGlobalFlags.clear()
      for (const pair of payload.dialogueGlobalFlags) {
        if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
          this.dialogueGlobalFlags.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.dialogueGlobalVariables)) {
      this.dialogueGlobalVariables.clear()
      for (const pair of payload.dialogueGlobalVariables) {
        if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
          this.dialogueGlobalVariables.set(pair[0], pair[1])
        }
      }
    }
    if (payload.dialogueLocalFlags && typeof payload.dialogueLocalFlags === 'object') {
      this.dialogueLocalFlags.clear()
      for (const [k, entries] of Object.entries(payload.dialogueLocalFlags as Record<string, unknown>)) {
        if (Array.isArray(entries)) {
          const m = new Map<number, number>()
          for (const pair of entries) {
            if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number')
              m.set(pair[0], pair[1])
          }
          this.dialogueLocalFlags.set(k, m)
        }
      }
    }
    if (Array.isArray(payload.metDialoguePaths)) {
      this.metDialoguePaths.clear()
      for (const p of payload.metDialoguePaths) if (typeof p === 'string') this.metDialoguePaths.add(p)
    }
    this.recruitedFollowerEntities.clear()
    if (Array.isArray(payload.recruitedNpcNames)) {
      this.recruitedNpcNames.clear()
      for (const n of payload.recruitedNpcNames) if (typeof n === 'string') this.recruitedNpcNames.add(n)
    }
    if (Array.isArray(payload.recruitedFollowerOrders)) {
      this.recruitedFollowerOrders.clear()
      for (const pair of payload.recruitedFollowerOrders) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && (pair[1] === 'follow' || pair[1] === 'wait')) {
          this.recruitedFollowerOrders.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.lootedRetailItems)) {
      this.lootedRetailItems.splice(
        0,
        this.lootedRetailItems.length,
        ...(payload.lootedRetailItems as ItemRow[]).map(it => ({ ...it })),
      )
    }
    if (Array.isArray(payload.localEquippedSlots)) {
      this.localEquippedSlots.clear()
      for (const pair of payload.localEquippedSlots) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
          this.localEquippedSlots.set(pair[0] as EquipmentSlot, { ...(pair[1] as ItemRow) })
        }
      }
    }
    if (Array.isArray(payload.knownRumorIds)) {
      this.knownRumorIds.clear()
      for (const rId of payload.knownRumorIds) if (typeof rId === 'number') this.knownRumorIds.add(rId)
    }
    if (Array.isArray(payload.recordedRumors)) {
      this.recordedRumors.splice(
        0,
        this.recordedRumors.length,
        ...payload.recordedRumors.filter((x): x is string => typeof x === 'string'),
      )
    }
    if (typeof payload.persuasionQuarterRanks === 'number') this.persuasionQuarterRanks = payload.persuasionQuarterRanks
    if (Array.isArray(payload.allocatedAttributeBonuses)) {
      this.allocatedAttributeBonuses.clear()
      for (const pair of payload.allocatedAttributeBonuses) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
          this.allocatedAttributeBonuses.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.localSkillRanks)) {
      this.localSkillRanks.clear()
      for (const pair of payload.localSkillRanks) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
          this.localSkillRanks.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.localSkillTraining)) {
      this.localSkillTraining.clear()
      for (const pair of payload.localSkillTraining) {
        if (
          Array.isArray(pair) &&
          typeof pair[0] === 'string' &&
          (pair[1] === 'none' || pair[1] === 'apprentice' || pair[1] === 'expert' || pair[1] === 'master')
        ) {
          this.localSkillTraining.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.completedPaganAltars)) {
      this.completedPaganAltars.clear()
      for (const k of payload.completedPaganAltars) if (typeof k === 'string') this.completedPaganAltars.add(k)
    }
    if (Array.isArray(payload.activePaganBlessings)) {
      this.activePaganBlessings.clear()
      for (const pair of payload.activePaganBlessings) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string') {
          this.activePaganBlessings.set(pair[0], pair[1])
        }
      }
      const existingServerBlessings = new Set(this.controller.viewModel.snapshot?.actor.blessings ?? [])
      for (const [bId, bName] of this.activePaganBlessings.entries()) {
        if (!existingServerBlessings.has(bName)) {
          const spec = PAGAN_GOD_ALTARS.find(a => a.blessingId === bId)
          if (spec) {
            await this.dispatchBeta('grant-blessing', {
              blessingId: spec.blessingId,
              name: spec.blessingName,
              kind: 'blessing',
              removeIds: [...spec.supersedes],
              attributeDeltas: spec.attributeDeltas,
              skillDeltas: spec.skillDeltas,
              ...(spec.maxHpDelta ? { maxHpDelta: spec.maxHpDelta } : {}),
              ...(spec.maxFatigueDelta ? { maxFatigueDelta: spec.maxFatigueDelta } : {}),
            })
          }
        }
      }
    }
    if (Array.isArray(payload.learnedSpellIds)) {
      this.learnedSpellIds.clear()
      for (const id of payload.learnedSpellIds) if (typeof id === 'number') this.learnedSpellIds.add(id)
    }
    if (Array.isArray(payload.learnedFoundSchematicIds)) {
      this.learnedFoundSchematicIds.clear()
      for (const id of payload.learnedFoundSchematicIds)
        if (typeof id === 'string') this.learnedFoundSchematicIds.add(id)
    }
    if (Array.isArray(payload.consumedShopQuantities)) {
      this.consumedShopQuantities.clear()
      for (const pair of payload.consumedShopQuantities) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
          this.consumedShopQuantities.set(pair[0], pair[1])
        }
      }
    }
    if (Array.isArray(payload.unlockedWorldLockIds)) {
      this.unlockedWorldLockIds.clear()
      for (const id of payload.unlockedWorldLockIds) if (typeof id === 'string') this.unlockedWorldLockIds.add(id)
    }
    if (Array.isArray(payload.jammedWorldLockIds)) {
      this.jammedWorldLockIds.clear()
      for (const id of payload.jammedWorldLockIds) if (typeof id === 'string') this.jammedWorldLockIds.add(id)
    }
    if (Array.isArray(payload.spottedWorldTrapIds)) {
      this.spottedWorldTrapIds.clear()
      for (const id of payload.spottedWorldTrapIds) if (typeof id === 'string') this.spottedWorldTrapIds.add(id)
    }
    if (Array.isArray(payload.disarmedWorldTrapIds)) {
      this.disarmedWorldTrapIds.clear()
      for (const id of payload.disarmedWorldTrapIds) if (typeof id === 'string') this.disarmedWorldTrapIds.add(id)
    }
    if (Array.isArray(payload.pickpocketedWorldNpcIds)) {
      this.pickpocketedWorldNpcIds.clear()
      for (const id of payload.pickpocketedWorldNpcIds) if (typeof id === 'string') this.pickpocketedWorldNpcIds.add(id)
    }
    if (payload.mapViewMode === 'world' || payload.mapViewMode === 'local') {
      this.mapViewMode = payload.mapViewMode
    }
    if (Array.isArray(payload.visitedLocalSectors)) {
      this.visitedLocalSectors.clear()
      for (const k of payload.visitedLocalSectors) if (typeof k === 'string') this.visitedLocalSectors.add(k)
    }
    if (Array.isArray(payload.customMapNotes)) {
      this.customMapNotes.splice(
        0,
        this.customMapNotes.length,
        ...(payload.customMapNotes as CustomMapNote[])
          .filter(n => n && typeof n === 'object' && typeof n.title === 'string' && Array.isArray(n.tile))
          .map(n => ({
            id: String(n.id || `note-${Date.now()}`),
            mapId: String(n.mapId || 'Arcanum1-024-fixed'),
            areaName: String(n.areaName || 'Arcanum'),
            tile: [Number(n.tile[0]) || 0, Number(n.tile[1]) || 0] as const,
            title: String(n.title),
            text: String(n.text || ''),
            createdAt: String(n.createdAt || new Date().toISOString()),
          })),
      )
    }
    if (Array.isArray(payload.itemDurability)) {
      this.itemDurability.clear()
      for (const pair of payload.itemDurability) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
          const d = pair[1] as { condition?: number; maxCondition?: number }
          if (typeof d.condition === 'number' && typeof d.maxCondition === 'number') {
            this.itemDurability.set(pair[0], { condition: d.condition, maxCondition: d.maxCondition })
          }
        }
      }
    }
    if (Array.isArray(payload.companionInventories)) {
      this.companionInventories.clear()
      for (const pair of payload.companionInventories) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
          this.companionInventories.set(
            pair[0],
            (pair[1] as ItemRow[]).map(r => ({ ...r })),
          )
        }
      }
    }
    if (Array.isArray(payload.companionEquippedSlots)) {
      this.companionEquippedSlots.clear()
      for (const pair of payload.companionEquippedSlots) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
          const m = new Map<EquipmentSlot, ItemRow>()
          for (const slotPair of pair[1]) {
            if (
              Array.isArray(slotPair) &&
              typeof slotPair[0] === 'string' &&
              slotPair[1] &&
              typeof slotPair[1] === 'object'
            ) {
              m.set(slotPair[0] as EquipmentSlot, { ...(slotPair[1] as ItemRow) })
            }
          }
          this.companionEquippedSlots.set(pair[0], m)
        }
      }
    }
    if (
      payload.combatMode === 'realtime' ||
      payload.combatMode === 'turn-based' ||
      payload.combatMode === 'fast-turn-based'
    ) {
      await this.dispatchBeta('set-combat-mode', { mode: payload.combatMode })
    }
    if (
      payload.calledShot === 'none' ||
      payload.calledShot === 'head' ||
      payload.calledShot === 'arms' ||
      payload.calledShot === 'legs'
    ) {
      this.controller.setCalledShot(payload.calledShot)
    }
    if (typeof payload.retailKills === 'number') this.retailKills = payload.retailKills
    if (typeof payload.retailXpEarned === 'number') this.retailXpEarned = payload.retailXpEarned
    if (typeof payload.epilogueCompleted === 'boolean') this.epilogueCompleted = payload.epilogueCompleted
    this.epilogueEndingId = typeof payload.epilogueEndingId === 'string' ? payload.epilogueEndingId : null
    if (typeof payload.openingVirgilTriggered === 'boolean')
      this.openingVirgilTriggered = payload.openingVirgilTriggered

    const targetMapId = typeof payload.mapId === 'string' ? payload.mapId : 'Arcanum1-024-fixed'
    const rawTile = Array.isArray(payload.tile) ? payload.tile : [82592, 92960]
    const tx = typeof rawTile[0] === 'number' ? rawTile[0] : 82592
    const ty = typeof rawTile[1] === 'number' ? rawTile[1] : 92960
    const locLabel = typeof payload.locationLabel === 'string' ? payload.locationLabel : targetMapId

    await this.transitionToSubMap(targetMapId, tx, ty, locLabel)
    for (const compName of this.recruitedNpcNames) {
      this.bindRecruitedFollowerEntity(compName)
    }
    this.syncStoryDrivenWorldEntities()
    this.syncFollowerPositions([tx, ty])
    this.pushLog(`Restored campaign slot "${slot}" at ${locLabel} ([${tx}, ${ty}], story #${this.retailStoryState}).`)
    this.scheduleSync(0)
    return {
      ok: true,
      slot,
      mapId: targetMapId,
      tile: [tx, ty],
      storyState: this.retailStoryState,
      companions: [...this.recruitedNpcNames],
    }
  }

  async deleteCampaignSlot(rawSlot: string): Promise<{ ok: boolean; slot: string }> {
    const slot = rawSlot.trim()
    if (!slot) return { ok: false, slot }
    this.campaignSlotMemory.delete(slot)
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(`oa:campaign-save:${slot}`)
        const existingRaw = localStorage.getItem('oa:campaign-saves:index')
        if (existingRaw) {
          const existing = (JSON.parse(existingRaw) as string[]).filter(s => s !== slot)
          localStorage.setItem('oa:campaign-saves:index', JSON.stringify(existing))
        }
      } catch {}
    }
    await this.callbacks.deleteSlot(slot).catch(() => {})
    this.pushLog(`Deleted campaign slot "${slot}".`)
    this.scheduleSync(0)
    return { ok: true, slot }
  }

  async startCoopDialogueVote(
    prompt = 'How should the party handle Constable Owens & the Shrouded Hills bridge?',
    options: readonly string[] = ['Negotiate peaceful passage', 'Bribe Lukan the Witless', 'Storm the bridge by force'],
    npcId = 'npc:constable-owens',
  ): Promise<{ ok: boolean; npcId: string; prompt: string; options: readonly string[] }> {
    await this.dispatchBeta('coop-dialogue-open', {
      npcId,
      branchId: `vote-${Date.now()}`,
      prompt,
      options,
    })
    this.pushLog(`Opened Co-op Party Dialogue Vote: "${prompt}"`)
    this.scheduleSync(0)
    return { ok: true, npcId, prompt, options }
  }

  private renderPartyAndCoopModal(saveWin: GuiWidget): void {
    saveWin.element?.setAttribute('data-arcanum-window', 'party')
    const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
    if (!host) return
    const snap = this.controller.viewModel.snapshot
    const peers = snap?.partyActors ?? []
    const activeDlg = snap?.activeDialogue ?? null
    const restPending = snap?.worldClock.restPending === true
    const restReadyIds = snap?.worldClock.restReadyActorIds ?? []
    const sharedQuests = snap?.sharedQuests ?? []
    const companions = [...this.recruitedNpcNames]
    const summons = this.summonedAllies

    const peersHtml =
      peers.length > 0
        ? peers
            .map(
              p => `
            <div class="oa-coop-member-card">
              <div><strong>${escapeHtml(p.displayName)}</strong> <span class="oa-coop-badge">${p.actorId === snap?.actor.actorId ? 'Host / You' : 'Co-op Peer'}</span></div>
              <div class="oa-coop-meta">HP ${p.hp}/${p.maxHp} · Map ${escapeHtml(p.mapId)} · Tile [${p.location[0]}, ${p.location[1]}]</div>
            </div>`,
            )
            .join('')
        : `<div class="oa-coop-member-card">
            <div><strong>${escapeHtml(this.heroIdentity.name)}</strong> <span class="oa-coop-badge">Host / Lv ${snap?.actor.level ?? 1}</span></div>
            <div class="oa-coop-meta">${escapeHtml(this.heroIdentity.race)} · Aptitude ${snap?.actor.aptitude ?? 0} · Gold ${snap?.actor.gold ?? 0}g</div>
          </div>`

    const followersHtml =
      companions.length === 0 && summons.length === 0
        ? '<div class="oa-coop-muted">No NPC companions or constructs currently following.</div>'
        : [
            ...companions.map(
              c =>
                `<div class="oa-coop-member-card"><strong>${escapeHtml(c)}</strong> <span class="oa-coop-badge">Companion (${escapeHtml((this.recruitedFollowerOrders.get(c) ?? 'follow').toUpperCase())})</span></div>`,
            ),
            ...summons.map(
              s =>
                `<div class="oa-coop-member-card"><strong>${escapeHtml(s.name)}</strong> <span class="oa-coop-badge">${s.kind === 'automaton' || s.kind === 'arachnid' ? '⚙ Construct' : '✦ Summon'} (${s.hp}/${s.maxHp} HP)</span></div>`,
            ),
          ].join('')

    const voteHtml = activeDlg?.pendingVote
      ? `<div class="oa-coop-vote-box" data-coop-active-vote="true">
          <div class="oa-coop-vote-prompt"><strong>Active Party Branch Vote (${escapeHtml(activeDlg.npcId)}):</strong> ${escapeHtml(activeDlg.pendingVote.prompt)}</div>
          <div class="oa-coop-vote-opts">
            ${activeDlg.pendingVote.options
              .map(opt => {
                const count = Object.values(activeDlg.pendingVote?.votes ?? {}).filter(v => v === opt).length
                return `<button type="button" class="oa-coop-btn" data-cast-coop-vote="${escapeHtml(opt)}" data-vote-npc="${escapeHtml(activeDlg.npcId)}">🗳 ${escapeHtml(opt)} (${count})</button>`
              })
              .join('')}
          </div>
        </div>`
      : `<div class="oa-coop-vote-box">
          <div class="oa-coop-muted">No major quest branch vote is pending.</div>
          <button type="button" class="oa-coop-btn" data-start-coop-vote="1">⚖ Propose Shared Quest Decision Vote</button>
        </div>`

    const restHtml = restPending
      ? `<div class="oa-coop-vote-box">
          <div><strong>Pending Co-op Camp Proposal:</strong> (${restReadyIds.length} party members ready)</div>
          <button type="button" class="oa-coop-btn" data-confirm-coop-rest="1">✓ Confirm Ready to Camp</button>
        </div>`
      : `<div class="oa-coop-muted">Co-op camp ready-check idle (all party members synchronized · Day ${snap?.worldClock.day ?? 1}, ${String(snap?.worldClock.hour ?? 10).padStart(2, '0')}:${String(snap?.worldClock.minute ?? 0).padStart(2, '0')}).</div>`

    host.innerHTML = `
      <div class="oa-saveload-stage oa-coop-stage" data-arcanum-coop-modal="true">
        <div class="oa-saveload-topbar"></div>
        <div class="oa-coop-grid">
          <div class="oa-coop-panel">
            <h4>Authoritative Co-op Party (${Math.max(1, peers.length)}/4 Players)</h4>
            ${peersHtml}
            <h4 style="margin-top:10px">Companions &amp; Summons (${companions.length + summons.length})</h4>
            ${followersHtml}
          </div>
          <div class="oa-coop-panel">
            <h4>Shared Dialogue Voting &amp; Camp Sync</h4>
            ${voteHtml}
            <div style="margin-top:8px">${restHtml}</div>
            <h4 style="margin-top:10px">Shared Party Quests (${sharedQuests.length})</h4>
            <div class="oa-coop-quest-list">
              ${
                sharedQuests.length === 0
                  ? '<div class="oa-coop-muted">No shared party quests logged yet.</div>'
                  : sharedQuests
                      .slice(0, 5)
                      .map(
                        q =>
                          `<div class="oa-coop-quest-row"><span>${escapeHtml(q.title)}</span><strong>${escapeHtml(q.status.toUpperCase())}</strong></div>`,
                      )
                      .join('')
              }
            </div>
          </div>
        </div>
        <div class="oa-saveload-bottombar">
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-coop-close="1" title="Back / Close (Esc)"></button>
          <div class="oa-saveload-msgbox">
            <div class="oa-save-new-row">
              <button type="button" class="oa-sprite-mini-btn" data-open-audio-modal="1">🔊 Audio Mixer</button>
              <button type="button" class="oa-sprite-mini-btn" data-open-saves-modal="1">💾 Save / Load</button>
            </div>
          </div>
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-coop-close="1" title="Return to Arcanum"></button>
        </div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-coop-close]').forEach(btn => {
      btn.onclick = () => this.closeAllModalWindows()
    })
    host
      .querySelector<HTMLButtonElement>('[data-open-audio-modal]')
      ?.addEventListener('click', () => this.openWindow('audio'))
    host
      .querySelector<HTMLButtonElement>('[data-open-saves-modal]')
      ?.addEventListener('click', () => this.openWindow('saves'))
    host.querySelector<HTMLButtonElement>('[data-start-coop-vote]')?.addEventListener('click', () => {
      void this.startCoopDialogueVote()
    })
    host.querySelectorAll<HTMLButtonElement>('[data-cast-coop-vote]').forEach(btn => {
      btn.onclick = () => {
        const choiceId = btn.getAttribute('data-cast-coop-vote')
        const npcId = btn.getAttribute('data-vote-npc')
        if (choiceId && npcId) {
          void this.dispatchBeta('coop-dialogue-vote', { npcId, choiceId })
        }
      }
    })
    host.querySelector<HTMLButtonElement>('[data-confirm-coop-rest]')?.addEventListener('click', () => {
      void this.dispatchBeta('rest-ready', {})
    })
  }

  private renderAudioMixerModal(saveWin: GuiWidget): void {
    saveWin.element?.setAttribute('data-arcanum-window', 'audio')
    const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
    if (!host) return
    const mixer = this.controller.viewModel.audioMixer
    const recent = this.controller.audio.recentCues.slice(-7).reverse()

    const busRow = (key: 'master' | 'music' | 'ambient' | 'sfx' | 'voice', label: string, val: number) => {
      const pct = Math.round(val * 100)
      return `<div class="oa-audio-bus-row">
        <span class="oa-audio-bus-lbl">${escapeHtml(label)}</span>
        <button type="button" class="oa-sprite-mini-btn" data-audio-step="${key}" data-delta="-0.1">−</button>
        <div class="oa-audio-meter"><div class="oa-audio-meter-fill" style="width:${pct}%"></div></div>
        <span class="oa-audio-pct">${pct}%</span>
        <button type="button" class="oa-sprite-mini-btn" data-audio-step="${key}" data-delta="0.1">+</button>
      </div>`
    }

    host.innerHTML = `
      <div class="oa-saveload-stage oa-coop-stage" data-arcanum-audio-modal="true">
        <div class="oa-saveload-topbar"></div>
        <div class="oa-coop-grid">
          <div class="oa-coop-panel">
            <h4>5-Bus Positional WebAudio Mixer (${mixer.muted ? 'MUTED' : 'ACTIVE'})</h4>
            ${busRow('master', 'Master Bus', mixer.masterVolume)}
            ${busRow('music', 'Chamber Music', mixer.categories.music)}
            ${busRow('ambient', 'Steam & World Ambient', mixer.categories.ambient)}
            ${busRow('sfx', 'Combat & Arcane SFX', mixer.categories.sfx)}
            ${busRow('voice', 'NPC Dialogue Voice', mixer.categories.voice)}
            <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="oa-coop-btn" data-audio-mute="1">${mixer.muted ? '🔊 Unmute Master' : '🔇 Mute Master'}</button>
              <button type="button" class="oa-coop-btn" data-audio-test="ui:fate">✦ Audition Arcane Chime</button>
              <button type="button" class="oa-coop-btn" data-audio-test="ambient:train">🚂 Audition Steam Locomotive</button>
            </div>
          </div>
          <div class="oa-coop-panel">
            <h4>Recent Positional Audio Cues (${recent.length})</h4>
            <div class="oa-coop-quest-list">
              ${
                recent.length === 0
                  ? '<div class="oa-coop-muted">No audio cues triggered yet.</div>'
                  : recent
                      .map(
                        c =>
                          `<div class="oa-coop-quest-row"><span>[${escapeHtml(c.category.toUpperCase())}] ${escapeHtml(c.soundId)}</span><strong>Gain ${Math.round(c.effectiveGain * 100)}% · Pan ${c.pan.toFixed(2)}</strong></div>`,
                      )
                      .join('')
              }
            </div>
          </div>
        </div>
        <div class="oa-saveload-bottombar">
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-audio-close="1" title="Back / Close (Esc)"></button>
          <div class="oa-saveload-msgbox">
            <div class="oa-save-new-row">
              <button type="button" class="oa-sprite-mini-btn" data-open-party-modal="1">⚔ Co-op Party</button>
              <button type="button" class="oa-sprite-mini-btn" data-open-options-modal="1">⚙ Game Options</button>
            </div>
          </div>
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-audio-close="1" title="Return to Arcanum"></button>
        </div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-audio-close]').forEach(btn => {
      btn.onclick = () => this.closeAllModalWindows()
    })
    host
      .querySelector<HTMLButtonElement>('[data-open-party-modal]')
      ?.addEventListener('click', () => this.openWindow('party'))
    host
      .querySelector<HTMLButtonElement>('[data-open-options-modal]')
      ?.addEventListener('click', () => this.openWindow('options'))
    host.querySelector<HTMLButtonElement>('[data-audio-mute]')?.addEventListener('click', () => {
      this.controller.audio.updateMixer({ muted: !mixer.muted })
      this.scheduleSync(0)
    })
    host.querySelectorAll<HTMLButtonElement>('[data-audio-step]').forEach(btn => {
      btn.onclick = () => {
        const bus = btn.getAttribute('data-audio-step')
        const delta = Number(btn.getAttribute('data-delta') ?? '0')
        if (bus === 'master') {
          this.controller.audio.updateMixer({
            masterVolume: Math.max(0, Math.min(1, Number((mixer.masterVolume + delta).toFixed(2)))),
          })
        } else if (bus === 'music' || bus === 'ambient' || bus === 'sfx' || bus === 'voice') {
          const cur = mixer.categories[bus]
          this.controller.audio.updateMixer({
            categories: { [bus]: Math.max(0, Math.min(1, Number((cur + delta).toFixed(2)))) },
          })
        }
        this.scheduleSync(0)
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-audio-test]').forEach(btn => {
      btn.onclick = () => {
        const sid = btn.getAttribute('data-audio-test') ?? 'ui:fate'
        const cat = sid.startsWith('ambient:') ? 'ambient' : 'ui'
        void this.controller.audio
          .unlock()
          .then(() => this.controller.receiveAudioCue({ version: 52, category: cat, soundId: sid }))
          .then(() => this.scheduleSync(0))
      }
    })
  }

  private renderSaveAndSystemModal(): void {
    const mgr = this.client.guiManager
    const saveWin = mgr.findWidget('saveLoadWin')
    if (!saveWin) return
    if (this.activeWindow === 'party') {
      this.renderPartyAndCoopModal(saveWin)
      return
    }
    if (this.activeWindow === 'audio') {
      this.renderAudioMixerModal(saveWin)
      return
    }
    saveWin.element?.setAttribute('data-arcanum-window', 'saves')
    const slots = this.getSavedCampaignSlots()
    const snap = this.controller.viewModel.snapshot
    const activeSlot = slots.find(s => s.slot === this.saveSlotName) ?? null
    const lv = activeSlot?.level ?? snap?.actor.level ?? 1
    const portUrl = this.getPortraitAssetUrl(false)
    const clientMapId = String((this.client as unknown as { map?: { id?: string } }).map?.id ?? 'Arcanum1-024-fixed')
    const liveLocLabel =
      clientMapId === 'Arcanum1-024-fixed'
        ? (this.retailGameAreas[String(this.currentOverlandAreaId)]?.name ??
          (snap?.overland.currentLocationId ?? 'shrouded-hills')
            .replace(/^loc:/, '')
            .replace(/-/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase()))
        : clientMapId
    const locLabel = activeSlot?.locationLabel ?? liveLocLabel
    const displaySlotName = activeSlot?.slot ?? (this.saveSlotName || 'Auto-Save')
    const displayHeroName = activeSlot?.heroName ?? this.heroIdentity.name
    const displayStory = this.describeStoryStateSummary(
      activeSlot?.storyState ?? this.retailStoryState,
      activeSlot?.mapId ?? clientMapId,
    )
    const displayDate = activeSlot?.savedAt ? activeSlot.savedAt.slice(0, 10) : '1/3/1885'
    const displayTime =
      activeSlot?.savedAt && activeSlot.savedAt.length > 11 ? activeSlot.savedAt.slice(11, 19) : '16:25:02'

    // Full 800x600 Save/Load stage matching retail Wine capture 20261212T234005736761Z-parity-loadgame.png
    const host = ensureOverlayHost(saveWin, 'save-system', { left: 0, top: 0, width: 800, height: 600 })
    if (!host) return
    if (
      typeof document !== 'undefined' &&
      host.contains(document.activeElement) &&
      document.activeElement?.classList.contains('oa-save-input')
    ) {
      return
    }

    host.innerHTML = `
      <div class="oa-saveload-stage">
        <div class="oa-saveload-topbar"></div>
        <div class="oa-saveload-mid">
          <div class="oa-saveload-list" role="listbox" aria-label="Saved Games">
            <button type="button" class="oa-saveload-row${!activeSlot ? ' is-selected' : ''}" data-select-slot="__new__">&lt;New Save Game&gt;</button>
            ${
              slots.length === 0
                ? `<button type="button" class="oa-saveload-row" data-select-slot="Auto-Save">Auto-Save</button>`
                : slots
                    .map(
                      s =>
                        `<button type="button" class="oa-saveload-row${activeSlot?.slot === s.slot ? ' is-selected' : ''}" data-select-slot="${escapeHtml(s.slot)}" data-load-slot="${escapeHtml(s.slot)}">${escapeHtml(s.slot)}</button>`,
                    )
                    .join('')
            }
          </div>
          <button type="button" class="oa-saveload-del-btn" data-del-slot="${activeSlot ? escapeHtml(activeSlot.slot) : ''}" ${activeSlot ? '' : 'disabled'} title="Delete Selected Save"></button>

          <div class="oa-saveload-oval">
            <div class="oa-saveload-oval-inner">
              <div class="oa-saveload-oval-top">
                <div class="oa-saveload-date">${escapeHtml(displayDate)}<br />${escapeHtml(displayTime)}</div>
                <div class="oa-saveload-port">${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : ''}</div>
                <div class="oa-saveload-level">Level ${lv}</div>
              </div>
              <div class="oa-saveload-meta-lines">
                <div>${escapeHtml(displaySlotName)}</div>
                <div>${escapeHtml(displayHeroName)}</div>
                <div>${escapeHtml(locLabel)}</div>
                <p class="oa-saveload-story">${escapeHtml(displayStory)}</p>
              </div>
            </div>
            <div class="oa-saveload-oval-frame"></div>
          </div>
        </div>
        <div class="oa-saveload-bottombar">
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--back" data-save-back="1" title="Cancel / Back (Esc)"></button>
          <div class="oa-saveload-msgbox">
            <div class="oa-save-new-row">
              <input type="text" class="oa-save-input" value="${escapeHtml(this.saveSlotName)}" aria-label="Save slot name" />
              <button type="button" class="oa-sprite-mini-btn" data-save-new="1">Save</button>
              <button type="button" class="oa-sprite-mini-btn" data-quicksave="1">F7 Save</button>
              <button type="button" class="oa-sprite-mini-btn" data-quickload="1">F8 Load</button>
              <button type="button" class="oa-sprite-mini-btn" data-ckpt-save="1">Checkpoint</button>
            </div>
          </div>
          <button type="button" class="oa-chargen-round-btn oa-chargen-round-btn--next" data-save-accept="1" title="Save / Load Selected Slot"></button>
        </div>
      </div>`

    const input = host.querySelector<HTMLInputElement>('.oa-save-input')
    input?.addEventListener('input', () => {
      this.saveSlotName = input.value.trim() || 'campaign-1'
    })
    host.querySelector<HTMLButtonElement>('[data-save-new]')?.addEventListener('click', () => {
      void this.saveCampaignSlot(this.saveSlotName)
    })
    host.querySelector<HTMLButtonElement>('[data-save-accept]')?.addEventListener('click', () => {
      if (activeSlot) void this.loadCampaignSlot(activeSlot.slot)
      else void this.saveCampaignSlot(this.saveSlotName)
    })
    host.querySelector<HTMLButtonElement>('[data-save-back]')?.addEventListener('click', () => {
      this.closeAllModalWindows()
    })
    host.querySelector<HTMLButtonElement>('[data-quicksave]')?.addEventListener('click', () => {
      void this.saveCampaignSlot('quicksave')
    })
    host.querySelector<HTMLButtonElement>('[data-quickload]')?.addEventListener('click', () => {
      void this.loadCampaignSlot('quicksave')
    })
    host.querySelectorAll<HTMLButtonElement>('[data-select-slot]').forEach(btn => {
      btn.onclick = () => {
        const s = btn.getAttribute('data-select-slot')
        if (s === '__new__') {
          this.saveSlotName = `save-${slots.length + 1}`
          this.scheduleSync(0)
        } else if (s) {
          this.saveSlotName = s
          this.scheduleSync(0)
        }
      }
      btn.ondblclick = () => {
        const s = btn.getAttribute('data-load-slot')
        if (s) void this.loadCampaignSlot(s)
      }
    })
    host.querySelector<HTMLButtonElement>('[data-del-slot]')?.addEventListener('click', e => {
      const s = (e.currentTarget as HTMLElement).getAttribute('data-del-slot')
      if (s) void this.deleteCampaignSlot(s)
    })
    host.querySelector<HTMLButtonElement>('[data-ckpt-save]')?.addEventListener('click', () => {
      void this.client.saveCheckpoint()
    })
  }
}
