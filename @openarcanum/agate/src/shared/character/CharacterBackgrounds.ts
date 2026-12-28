// SPDX-License-Identifier: GPL-3.0-or-later
import { createLiveArrayProxy, getActiveExtendedRules } from '../editor/ExtendedModdableRulesCatalog'
import type { CharacterSkillId } from './CharacterSkills'
import type { AttributeId } from './NeutralStats'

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

export const CHARACTER_BACKGROUNDS: readonly CharacterBackgroundDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().backgroundsList,
)

export const STARTING_SHOP_CATALOG: readonly StartingShopItem[] = createLiveArrayProxy(
  () => getActiveExtendedRules().startingShopList,
)

export const CHARACTER_PRESETS: readonly CharacterPresetDefinition[] = createLiveArrayProxy(
  () => getActiveExtendedRules().presetsList,
)

export function getBackgroundById(id: string): CharacterBackgroundDefinition {
  const found = getActiveExtendedRules().backgroundsById[id]
  if (!found) throw Object.assign(new Error(`Unknown character background "${id}"`), { code: 'UNKNOWN_BACKGROUND' })
  return found
}

export function isBackgroundEligible(bg: CharacterBackgroundDefinition, race: number, gender: 0 | 1): boolean {
  if (bg.allowedRaces !== null && !bg.allowedRaces.includes(race)) return false
  if (bg.allowedGenders !== null && !bg.allowedGenders.includes(gender)) return false
  return true
}

export function startingGoldForBackground(bg: CharacterBackgroundDefinition): number {
  const baseGold = getActiveExtendedRules().baseStartingGold
  return Math.max(0, baseGold + bg.startingGoldDelta)
}

export function resolveStartingShopPurchase(
  availableGold: number,
  carryCapacityStone: number,
  cart: readonly { readonly itemId: string; readonly quantity: number }[],
): StartingShopPurchaseResult {
  if (!Number.isSafeInteger(availableGold) || availableGold < 0) {
    throw Object.assign(new Error('Invalid starting gold budget'), { code: 'INVALID_BUDGET' })
  }
  const catalogById = getActiveExtendedRules().startingShopById
  let spent = 0
  let weight = 0
  const purchased: { readonly itemId: string; readonly quantity: number; readonly unitPrice: number }[] = []
  for (const row of cart) {
    if (!Number.isSafeInteger(row.quantity) || row.quantity < 1 || row.quantity > 99) {
      throw Object.assign(new Error(`Invalid purchase quantity for ${row.itemId}`), { code: 'INVALID_QUANTITY' })
    }
    const item = catalogById[row.itemId]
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
