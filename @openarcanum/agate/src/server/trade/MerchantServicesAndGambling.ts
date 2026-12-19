// SPDX-License-Identifier: GPL-3.0-or-later
import type { CharacterBasicTrainingTier } from '../../shared/character/CharacterSkills'

export type MerchantItemCategory = 'weapon' | 'armor' | 'clothing' | 'supply' | 'magick' | 'tech' | 'junk'

export interface MerchantStockItem {
  readonly itemId: string
  readonly name: string
  readonly category: MerchantItemCategory
  readonly basePriceGold: number
  readonly unique: boolean
  quantity: number
}

export interface MerchantState {
  readonly merchantId: string
  readonly name: string
  readonly acceptedCategories: readonly MerchantItemCategory[]
  readonly openHour: number
  readonly closeHour: number
  gold: number
  lastRestockDay: number
  readonly stock: Map<string, MerchantStockItem>
}

export function evaluateMerchantPrice(options: {
  readonly basePriceGold: number
  readonly mode: 'buy' | 'sell'
  readonly haggleSkillRank: number // 0..20
  readonly haggleTrainingTier: CharacterBasicTrainingTier
  readonly reaction: number // 0..100, 50 neutral
}): number {
  const base = Math.max(1, Math.trunc(options.basePriceGold))
  if (options.mode === 'sell' && options.haggleTrainingTier >= 3) return base
  const reactionFactor = (options.reaction - 50) * 0.004 // -0.20 .. +0.20
  const haggleFactor = options.haggleSkillRank * 0.015 + options.haggleTrainingTier * 0.05
  if (options.mode === 'buy') {
    const mult = Math.max(0.7, 1.35 - reactionFactor - haggleFactor)
    return Math.max(1, Math.round(base * mult))
  }
  const mult = Math.min(0.95, Math.max(0.15, 0.35 + reactionFactor + haggleFactor))
  return Math.max(1, Math.round(base * mult))
}

export function buyFromMerchant(options: {
  readonly merchant: MerchantState
  readonly itemId: string
  readonly quantity: number
  readonly buyerGold: number
  readonly haggleSkillRank: number
  readonly haggleTrainingTier: CharacterBasicTrainingTier
  readonly reaction: number
}): { readonly totalCost: number; readonly remainingBuyerGold: number; readonly remainingStock: number } {
  const item = options.merchant.stock.get(options.itemId)
  if (!item || item.quantity < options.quantity || options.quantity < 1) {
    throw Object.assign(new Error('Merchant does not have sufficient stock for that item'), { code: 'OUT_OF_STOCK' })
  }
  const unitPrice = evaluateMerchantPrice({
    basePriceGold: item.basePriceGold,
    mode: 'buy',
    haggleSkillRank: options.haggleSkillRank,
    haggleTrainingTier: options.haggleTrainingTier,
    reaction: options.reaction,
  })
  const totalCost = unitPrice * options.quantity
  if (options.buyerGold < totalCost) {
    throw Object.assign(new Error(`Insufficient gold (${options.buyerGold} < ${totalCost})`), {
      code: 'INSUFFICIENT_GOLD',
    })
  }
  item.quantity -= options.quantity
  if (item.quantity <= 0) options.merchant.stock.delete(options.itemId)
  options.merchant.gold += totalCost
  return Object.freeze({
    totalCost,
    remainingBuyerGold: options.buyerGold - totalCost,
    remainingStock: item.quantity,
  })
}

export function sellToMerchant(options: {
  readonly merchant: MerchantState
  readonly item: {
    readonly itemId: string
    readonly name: string
    readonly category: MerchantItemCategory
    readonly basePriceGold: number
    readonly unique: boolean
  }
  readonly haggleSkillRank: number
  readonly haggleTrainingTier: CharacterBasicTrainingTier
  readonly reaction: number
}): { readonly payoutGold: number; readonly merchantRemainingGold: number } {
  if (options.haggleTrainingTier < 2 && !options.merchant.acceptedCategories.includes(options.item.category)) {
    throw Object.assign(new Error(`${options.merchant.name} does not trade in ${options.item.category} items`), {
      code: 'FORBIDDEN_GOODS',
    })
  }
  const payoutGold = evaluateMerchantPrice({
    basePriceGold: options.item.basePriceGold,
    mode: 'sell',
    haggleSkillRank: options.haggleSkillRank,
    haggleTrainingTier: options.haggleTrainingTier,
    reaction: options.reaction,
  })
  if (options.merchant.gold < payoutGold) {
    throw Object.assign(new Error(`${options.merchant.name} cannot afford ${payoutGold} Gold`), {
      code: 'MERCHANT_INSUFFICIENT_GOLD',
    })
  }
  options.merchant.gold -= payoutGold
  const existing = options.merchant.stock.get(options.item.itemId)
  if (existing && !options.item.unique) existing.quantity += 1
  else options.merchant.stock.set(options.item.itemId, { ...options.item, quantity: 1 })
  return Object.freeze({ payoutGold, merchantRemainingGold: options.merchant.gold })
}

export function payMerchantService(options: {
  readonly service: 'repair' | 'identify' | 'heal'
  readonly baseFeeGold: number
  readonly playerGold: number
}): { readonly feePaid: number; readonly remainingGold: number } {
  const fee = Math.max(1, Math.trunc(options.baseFeeGold))
  if (options.playerGold < fee) {
    throw Object.assign(new Error(`Insufficient gold for ${options.service} service`), { code: 'INSUFFICIENT_GOLD' })
  }
  return Object.freeze({ feePaid: fee, remainingGold: options.playerGold - fee })
}

export interface GamblingResult {
  readonly won: boolean
  readonly goldDelta: number
  readonly wonItemId: string | null
  readonly reactionDelta: number
}

/**
 * Authoritative Gambling resolution (F15): wagers gold or (at Expert/Master
 * Gambling) an actual unique merchant item, consuming stake or awarding the
 * unique item atomically once.
 */
export function resolveGamblingWager(options: {
  readonly merchant: MerchantState
  readonly wagerGold: number
  readonly playerGold: number
  readonly gamblingSkillRank: number
  readonly gamblingTrainingTier: CharacterBasicTrainingTier
  readonly targetItemId?: string
  readonly roll0to99: number
}): GamblingResult {
  if (!Number.isSafeInteger(options.wagerGold) || options.wagerGold < 1) {
    throw Object.assign(new Error('Wager must be at least 1 Gold'), { code: 'INVALID_WAGER' })
  }
  if (options.playerGold < options.wagerGold) {
    throw Object.assign(new Error('Insufficient gold for gambling wager'), { code: 'INSUFFICIENT_GOLD' })
  }
  let targetItem: MerchantStockItem | undefined
  if (options.targetItemId !== undefined) {
    if (options.gamblingTrainingTier < 2) {
      throw Object.assign(new Error('Expert Gambling is required to wager for merchant inventory items'), {
        code: 'TRAINING_REQUIRED',
      })
    }
    targetItem = options.merchant.stock.get(options.targetItemId)
    if (!targetItem || targetItem.quantity < 1) {
      throw Object.assign(new Error('Target gambling item is unavailable'), { code: 'OUT_OF_STOCK' })
    }
    if (targetItem.unique && options.gamblingTrainingTier < 3) {
      throw Object.assign(new Error('Master Gambling is required to wager for unique items'), {
        code: 'TRAINING_REQUIRED',
      })
    }
  }

  const winChance = Math.max(10, Math.min(90, 35 + options.gamblingSkillRank * 2 + options.gamblingTrainingTier * 8))
  const won = options.roll0to99 < winChance
  if (won) {
    if (targetItem) {
      targetItem.quantity -= 1
      if (targetItem.quantity <= 0) options.merchant.stock.delete(targetItem.itemId)
      return Object.freeze({ won: true, goldDelta: 0, wonItemId: targetItem.itemId, reactionDelta: -3 })
    }
    const payout = Math.min(options.merchant.gold, options.wagerGold)
    options.merchant.gold -= payout
    return Object.freeze({ won: true, goldDelta: payout, wonItemId: null, reactionDelta: -1 })
  }
  options.merchant.gold += options.wagerGold
  return Object.freeze({ won: false, goldDelta: -options.wagerGold, wonItemId: null, reactionDelta: 2 })
}
