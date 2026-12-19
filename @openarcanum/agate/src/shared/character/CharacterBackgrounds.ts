// SPDX-License-Identifier: GPL-3.0-or-later
import type { AttributeId } from './NeutralStats'
import type { CharacterSkillId } from './CharacterSkills'

export const BASE_STARTING_GOLD = 400 as const

export interface CharacterBackgroundDefinition {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly allowedRaces: readonly number[] | null // null = all 8 races
  readonly allowedGenders: readonly (0 | 1)[] | null // 0=female, 1=male
  readonly attributeDeltas: Readonly<Partial<Record<AttributeId, number>>>
  readonly skillDeltas: Readonly<Partial<Record<CharacterSkillId, number>>>
  readonly startingGoldDelta: number
  readonly aptitudeDelta: number // negative = tech, positive = magick
  readonly reactionDelta: number
}

export interface CharacterPresetDefinition {
  readonly id: string
  readonly name: string
  readonly race: number
  readonly gender: 0 | 1
  readonly backgroundId: string
  readonly portraitId: string
  readonly attributeSpends: Readonly<Partial<Record<AttributeId, number>>>
  readonly skillSpends: Readonly<Partial<Record<CharacterSkillId, number>>>
  readonly autoLevelSchemeId: string
}

export interface StartingShopItem {
  readonly itemId: string
  readonly name: string
  readonly category: 'clothing' | 'weapon' | 'armor' | 'supply' | 'ammo' | 'schematic'
  readonly priceGold: number
  readonly weightStone: number
  readonly stackable: boolean
}

export interface StartingShopPurchaseResult {
  readonly remainingGold: number
  readonly totalWeightStone: number
  readonly items: readonly { readonly itemId: string; readonly quantity: number; readonly unitPrice: number }[]
}

export const CHARACTER_BACKGROUNDS: readonly CharacterBackgroundDefinition[] = Object.freeze([
  {
    id: 'none',
    name: 'No Background',
    description: 'Standard starting character with balanced traits.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: {},
    skillDeltas: {},
    startingGoldDelta: 0,
    aptitudeDelta: 0,
    reactionDelta: 0,
  },
  {
    id: 'beat-with-an-ugly-stick',
    name: 'Beat With an Ugly Stick',
    description: 'Stronger and tougher, but terribly unattractive.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { strength: 2, dexterity: 2, beauty: -6 },
    skillDeltas: {},
    startingGoldDelta: 0,
    aptitudeDelta: 0,
    reactionDelta: -10,
  },
  {
    id: 'bookworm',
    name: 'Bookworm',
    description: 'Higher Intelligence at the expense of physical resilience.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { intelligence: 2, perception: -1, strength: -1 },
    skillDeltas: {},
    startingGoldDelta: 0,
    aptitudeDelta: 0,
    reactionDelta: 0,
  },
  {
    id: 'charlatans-protege',
    name: "Charlatan's Protege",
    description: 'Raised by a con artist; charismatic and persuasive.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { charisma: 6, strength: -2, constitution: -2 },
    skillDeltas: { persuasion: 2, haggle: 2 },
    startingGoldDelta: 0,
    aptitudeDelta: 0,
    reactionDelta: 5,
  },
  {
    id: 'child-of-a-hero',
    name: 'Child of a Hero',
    description: 'Starts with extra gold and high reaction, lower stats.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { willpower: -1 },
    skillDeltas: {},
    startingGoldDelta: 200,
    aptitudeDelta: 0,
    reactionDelta: 10,
  },
  {
    id: 'debutante',
    name: 'Debutante',
    description: 'High society upbringing with beauty and charisma.',
    allowedRaces: [0, 2, 3, 4],
    allowedGenders: [0],
    attributeDeltas: { beauty: 3, charisma: 3, strength: -2, dexterity: -1 },
    skillDeltas: { persuasion: 2 },
    startingGoldDelta: 100,
    aptitudeDelta: 0,
    reactionDelta: 10,
  },
  {
    id: 'escaped-lunatic',
    name: 'Escaped Lunatic',
    description: 'High resistance to damage and magick, distrusted by strangers.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { constitution: 2, willpower: 2 },
    skillDeltas: {},
    startingGoldDelta: -300,
    aptitudeDelta: 0,
    reactionDelta: -25,
  },
  {
    id: 'frankenstein-monster',
    name: 'Frankenstein Monster',
    description: 'Immense strength and constitution, clumsy and uncharismatic.',
    allowedRaces: [0],
    allowedGenders: null,
    attributeDeltas: { strength: 4, constitution: 4, dexterity: -6, charisma: -4 },
    skillDeltas: {},
    startingGoldDelta: -200,
    aptitudeDelta: -15,
    reactionDelta: -15,
  },
  {
    id: 'raised-by-monks',
    name: 'Raised by Monks',
    description: 'Disciplined perception and willpower, fewer starting coins.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { perception: 1, willpower: 1 },
    skillDeltas: {},
    startingGoldDelta: -350,
    aptitudeDelta: 10,
    reactionDelta: 5,
  },
  {
    id: 'raised-in-the-pits',
    name: 'Raised in the Pits',
    description: 'Hardened fighter with Strength, Dexterity, and Melee.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { strength: 2, dexterity: 2, intelligence: -2, charisma: -2 },
    skillDeltas: { melee: 2, dodge: 1 },
    startingGoldDelta: -200,
    aptitudeDelta: 0,
    reactionDelta: -5,
  },
  {
    id: 'runaway-slave',
    name: 'Runaway Slave',
    description: 'Resilient and skilled at prowling, impoverished start.',
    allowedRaces: [6, 7],
    allowedGenders: null,
    attributeDeltas: { constitution: 2, strength: 1, intelligence: -1 },
    skillDeltas: { prowling: 2 },
    startingGoldDelta: -350,
    aptitudeDelta: 0,
    reactionDelta: -5,
  },
  {
    id: 'sold-your-soul',
    name: 'Sold Your Soul',
    description: 'Strong magickal aptitude and dark reputation.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { willpower: 2 },
    skillDeltas: {},
    startingGoldDelta: 0,
    aptitudeDelta: 20,
    reactionDelta: -20,
  },
  {
    id: 'tomboy',
    name: 'Tomboy',
    description: 'Stronger and more agile female adventurer.',
    allowedRaces: null,
    allowedGenders: [0],
    attributeDeltas: { strength: 1, constitution: -1 },
    skillDeltas: { melee: 1 },
    startingGoldDelta: 0,
    aptitudeDelta: 0,
    reactionDelta: 0,
  },
  {
    id: 'wealthy-merchant',
    name: 'Wealthy Merchant',
    description: 'Substantial starting funds and haggle acumen.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { strength: -1, constitution: -1 },
    skillDeltas: { haggle: 3 },
    startingGoldDelta: 400,
    aptitudeDelta: 0,
    reactionDelta: 5,
  },
  {
    id: 'miracle-operation',
    name: 'Miracle Operation',
    description: 'High Perception, Intelligence, and Charisma with frail body.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { perception: 3, intelligence: 3, charisma: 3, constitution: -5, strength: -3 },
    skillDeltas: {},
    startingGoldDelta: 0,
    aptitudeDelta: -10,
    reactionDelta: 0,
  },
  {
    id: 'bandit',
    name: 'Bandit',
    description: 'Skilled with firearms and lockpicking, extra gold, poor reaction.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { perception: 1 },
    skillDeltas: { firearms: 2, 'pick-locks': 1 },
    startingGoldDelta: 150,
    aptitudeDelta: -5,
    reactionDelta: -15,
  },
  {
    id: 'mad-doctor',
    name: 'Mad Doctor',
    description: 'Brilliant healer and technologist, unnerving demeanor.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { intelligence: 2, perception: 1, beauty: -2 },
    skillDeltas: { heal: 3 },
    startingGoldDelta: 0,
    aptitudeDelta: -15,
    reactionDelta: -10,
  },
  {
    id: 'factory-worker',
    name: 'Factory Worker',
    description: 'Trained in repair and mechanical craft.',
    allowedRaces: null,
    allowedGenders: null,
    attributeDeltas: { strength: 1, constitution: 1, willpower: -2 },
    skillDeltas: { repair: 2 },
    startingGoldDelta: -100,
    aptitudeDelta: -10,
    reactionDelta: 0,
  },
])

export const STARTING_SHOP_CATALOG: readonly StartingShopItem[] = Object.freeze([
  {
    itemId: 'start:traveller-clothes',
    name: 'Traveller Cloak',
    category: 'clothing',
    priceGold: 40,
    weightStone: 40,
    stackable: false,
  },
  {
    itemId: 'start:smoking-jacket',
    name: 'Smoking Jacket',
    category: 'clothing',
    priceGold: 120,
    weightStone: 35,
    stackable: false,
  },
  {
    itemId: 'start:rusty-dagger',
    name: 'Dagger',
    category: 'weapon',
    priceGold: 45,
    weightStone: 20,
    stackable: false,
  },
  { itemId: 'start:rapier', name: 'Rapier', category: 'weapon', priceGold: 120, weightStone: 40, stackable: false },
  {
    itemId: 'start:short-bow',
    name: 'Short Bow',
    category: 'weapon',
    priceGold: 110,
    weightStone: 50,
    stackable: false,
  },
  {
    itemId: 'start:rusty-revolver',
    name: 'Revolver',
    category: 'weapon',
    priceGold: 165,
    weightStone: 45,
    stackable: false,
  },
  {
    itemId: 'start:leather-armor',
    name: 'Leather Armor',
    category: 'armor',
    priceGold: 140,
    weightStone: 150,
    stackable: false,
  },
  { itemId: 'start:arrows-20', name: 'Arrows (20)', category: 'ammo', priceGold: 20, weightStone: 20, stackable: true },
  {
    itemId: 'start:bullets-20',
    name: 'Bullets (20)',
    category: 'ammo',
    priceGold: 25,
    weightStone: 20,
    stackable: true,
  },
  {
    itemId: 'start:healing-salve',
    name: 'Healing Salve',
    category: 'supply',
    priceGold: 30,
    weightStone: 10,
    stackable: true,
  },
  {
    itemId: 'start:fatigue-restorer',
    name: 'Fatigue Restorer',
    category: 'supply',
    priceGold: 30,
    weightStone: 10,
    stackable: true,
  },
  {
    itemId: 'start:lockpicks',
    name: 'Lockpicks',
    category: 'supply',
    priceGold: 55,
    weightStone: 10,
    stackable: false,
  },
  { itemId: 'start:bandages', name: 'Bandages', category: 'supply', priceGold: 15, weightStone: 5, stackable: true },
  {
    itemId: 'start:balanced-sword-schematic',
    name: 'Schematic: Balanced Sword',
    category: 'schematic',
    priceGold: 125,
    weightStone: 5,
    stackable: false,
  },
])

export const CHARACTER_PRESETS: readonly CharacterPresetDefinition[] = Object.freeze([
  {
    id: 'preset:melee-fighter',
    name: 'Shrouded Hills Brawler',
    race: 6,
    gender: 1,
    backgroundId: 'raised-in-the-pits',
    portraitId: 'portrait-orc-m-1',
    attributeSpends: { strength: 2, dexterity: 1 },
    skillSpends: { melee: 1, dodge: 1 },
    autoLevelSchemeId: 'melee-dodge',
  },
  {
    id: 'preset:diplomat-mage',
    name: 'Tarantian Envoy',
    race: 2,
    gender: 0,
    backgroundId: 'charlatans-protege',
    portraitId: 'portrait-elf-f-1',
    attributeSpends: { charisma: 2, willpower: 2 },
    skillSpends: { persuasion: 1 },
    autoLevelSchemeId: 'elemental-mage',
  },
  {
    id: 'preset:gunslinger',
    name: 'Vendigroth Marksman',
    race: 0,
    gender: 1,
    backgroundId: 'bandit',
    portraitId: 'portrait-hum-m-1',
    attributeSpends: { perception: 2, dexterity: 1 },
    skillSpends: { firearms: 2 },
    autoLevelSchemeId: 'gunslinger',
  },
  {
    id: 'preset:techsmith',
    name: 'Dwarven Inventor',
    race: 1,
    gender: 1,
    backgroundId: 'factory-worker',
    portraitId: 'portrait-dwa-m-1',
    attributeSpends: { intelligence: 3 },
    skillSpends: { repair: 1, firearms: 1 },
    autoLevelSchemeId: 'tech-smith',
  },
])

export function getBackgroundById(id: string): CharacterBackgroundDefinition {
  const found = CHARACTER_BACKGROUNDS.find(bg => bg.id === id)
  if (!found) throw Object.assign(new Error(`Unknown character background "${id}"`), { code: 'UNKNOWN_BACKGROUND' })
  return found
}

export function isBackgroundEligible(bg: CharacterBackgroundDefinition, race: number, gender: 0 | 1): boolean {
  if (bg.allowedRaces !== null && !bg.allowedRaces.includes(race)) return false
  if (bg.allowedGenders !== null && !bg.allowedGenders.includes(gender)) return false
  return true
}

export function startingGoldForBackground(bg: CharacterBackgroundDefinition): number {
  return Math.max(0, BASE_STARTING_GOLD + bg.startingGoldDelta)
}

export function resolveStartingShopPurchase(
  availableGold: number,
  carryCapacityStone: number,
  cart: readonly { readonly itemId: string; readonly quantity: number }[],
): StartingShopPurchaseResult {
  if (!Number.isSafeInteger(availableGold) || availableGold < 0) {
    throw Object.assign(new Error('Invalid starting gold budget'), { code: 'INVALID_BUDGET' })
  }
  const catalogById = new Map(STARTING_SHOP_CATALOG.map(item => [item.itemId, item]))
  let spent = 0
  let weight = 0
  const purchased: { readonly itemId: string; readonly quantity: number; readonly unitPrice: number }[] = []
  for (const row of cart) {
    if (!Number.isSafeInteger(row.quantity) || row.quantity < 1 || row.quantity > 99) {
      throw Object.assign(new Error(`Invalid purchase quantity for ${row.itemId}`), { code: 'INVALID_QUANTITY' })
    }
    const item = catalogById.get(row.itemId)
    if (!item)
      throw Object.assign(new Error(`Unknown starting shop item "${row.itemId}"`), { code: 'UNKNOWN_SHOP_ITEM' })
    if (!item.stackable && row.quantity > 1) {
      throw Object.assign(new Error(`Item "${row.itemId}" is not stackable`), { code: 'NON_STACKABLE_ITEM' })
    }
    spent += item.priceGold * row.quantity
    weight += item.weightStone * row.quantity
    purchased.push(Object.freeze({ itemId: item.itemId, quantity: row.quantity, unitPrice: item.priceGold }))
  }
  if (spent > availableGold) {
    throw Object.assign(new Error(`Starting shop cart costs ${spent} Gold, exceeding ${availableGold} Gold`), {
      code: 'INSUFFICIENT_GOLD',
    })
  }
  if (weight > carryCapacityStone) {
    throw Object.assign(
      new Error(`Starting shop weight ${weight} stone exceeds carry capacity ${carryCapacityStone}`),
      { code: 'OVERWEIGHT' },
    )
  }
  return Object.freeze({
    remainingGold: availableGold - spent,
    totalWeightStone: weight,
    items: Object.freeze(purchased),
  })
}
