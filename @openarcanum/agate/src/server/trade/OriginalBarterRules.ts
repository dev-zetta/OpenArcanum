// SPDX-License-Identifier: GPL-3.0-or-later

/** Pure rules for the original ordinary buy/sell quote branches. The authority must
 * supply reviewed original fields, effective stats, effects, difficulty and
 * reaction from the same live objects. These functions do not establish stock
 * ownership, access, funds, transfer permission or an authorized trade session.
 *
 * The original uses signed DWORD arithmetic. This adapter rejects an
 * overflowing intermediate rather than offering a wrapped price. That is an
 * explicit modern policy; supported arithmetic retains native operation order
 * and division toward zero. No operation here changes world state. */
export class OriginalBarterRulesError extends Error {
  constructor(
    readonly code: 'INVALID_BARTER_FACTS' | 'UNSUPPORTED_BARTER_ARITHMETIC',
    detail: string,
  ) {
    super(detail)
    this.name = 'OriginalBarterRulesError'
  }
}

export interface OriginalBarterItemFacts {
  /** Original object type; item types are 5 through 14, Gold is 8. */
  readonly type: number
  readonly magicTechComplexity: number
  /** Raw DWORD, in either signed INT32 or unsigned representation. */
  readonly itemFlags: number
  readonly worth: number
  readonly inventoryLocation: number
}
export interface OriginalHaggleEffectivenessFacts {
  /** Already adjusted for effects and the original Willpower skill cap. */
  readonly effectiveSkillLevel: number
  readonly effectiveIntelligence: number
  /** Native difficulty adjustment applies only to the original local PC. */
  readonly isLocalPc: boolean
  /** Original values: 0 Easy, 1 Moderate, 2 Hard. Always supplied explicitly. */
  readonly difficulty: 0 | 1 | 2
}
export interface OriginalPcBuyQuoteFacts {
  readonly item: OriginalBarterItemFacts
  readonly buyerHaggleTraining: number
  readonly buyerHaggleEffectiveness: number
  readonly retailPriceMultiplier: number
  /** Complete NPC->PC effective reaction, including its reviewed effects. */
  readonly effectiveReaction: number
}
export interface OriginalPcSellQuoteFacts {
  readonly item: OriginalBarterItemFacts
  readonly sellerHaggleEffectiveness: number
  readonly retailPriceMultiplier: number
  /** CURRENT original HP reads, not source defaults. For ordinary item types
   * maxHp=HP_PTS+HP_ADJ and currentHp=maxHp-HP_DAMAGE (0043D600/0043D5A0).
   * Critter-specific fourfold/effect branches do not apply to these items. */
  readonly currentHp: number
  readonly maxHp: number
}

const MIN_I32 = -2147483648,
  MAX_I32 = 2147483647
function invalid(detail: string): never {
  throw new OriginalBarterRulesError('INVALID_BARTER_FACTS', `Invalid original barter ${detail}`)
}
function signed(value: number, field: string): number {
  if (!Number.isInteger(value) || value < MIN_I32 || value > MAX_I32) invalid(field)
  return value
}
function flagWord(value: number, field: string): number {
  if (!Number.isInteger(value) || value < MIN_I32 || value > 0xffffffff) invalid(field)
  return value >>> 0
}
function bounded(value: number, minimum: number, maximum: number, field: string): number {
  signed(value, field)
  if (value < minimum || value > maximum) invalid(field)
  return value
}
function arithmetic(value: number, operation: string): number {
  if (!Number.isSafeInteger(value) || value < MIN_I32 || value > MAX_I32) {
    throw new OriginalBarterRulesError(
      'UNSUPPORTED_BARTER_ARITHMETIC',
      `Original barter ${operation} exceeds signed DWORD arithmetic`,
    )
  }
  return value
}
function item(value: OriginalBarterItemFacts): void {
  if (!value || typeof value !== 'object') invalid('item facts')
  signed(value.type, 'item type')
  signed(value.magicTechComplexity, 'item complexity')
  flagWord(value.itemFlags, 'item flags')
  signed(value.worth, 'item worth')
  signed(value.inventoryLocation, 'inventory location')
}

/** Original 00464370: nonpositive complexity is identified automatically;
 * otherwise only the original Identified bit matters. Null/nonitems are false. */
export function originalItemIsIdentified(value: OriginalBarterItemFacts | null): boolean {
  if (value === null) return false
  item(value)
  return value.type >= 5 && value.type <= 14 && (value.magicTechComplexity <= 0 || (value.itemFlags & 1) !== 0)
}

/** Original 00461F20. Unidentified items have a quote worth of 300 regardless
 * of ITEM_WORTH; identified worth is at least 2. This is not the sale price. */
export function originalItemWorth(value: OriginalBarterItemFacts | null): number {
  return originalItemIsIdentified(value) ? Math.max(2, value!.worth) : 300
}

/** Original 004C5FA0/004C5E50: only the low six skill-word bits are points. */
export function originalHaggleBase(rawSkillWord: number): number {
  return (signed(rawSkillWord, 'Haggle skill word') & 0x3f) * 4
}

/** Original 004C60C0 ordinary Haggle branch: bits 6 and 7 encode training. */
export function originalHaggleTraining(rawSkillWord: number): number {
  return (signed(rawSkillWord, 'Haggle skill word') >> 6) & 3
}

// Original 005B6FA4, indexed after clamping effective Willpower to 1..20.
const SKILL_CAP = Object.freeze([3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20])

/** Original 004C5EB0/004C5F70. The caller must first evaluate the actual skill
 * effect service (004EA960); passing the raw base is valid only after proving
 * that service is the identity for this object. No neutral effect is assumed. */
export function originalHaggleLevel(effectAdjustedBaseLevel: number, effectiveWillpower: number): number {
  signed(effectAdjustedBaseLevel, 'effect-adjusted Haggle level')
  signed(effectiveWillpower, 'effective Willpower')
  const statIndex = Math.min(20, Math.max(1, effectiveWillpower)) - 1
  return Math.min(Math.max(0, Math.min(20, effectAdjustedBaseLevel)), SKILL_CAP[statIndex]!)
}

/** Original 004C62E0 with skill 9. The original Haggle flags are 0x800, so
 * there is no opposed target check and the final effectiveness cap is 95. */
export function originalHaggleEffectiveness(facts: OriginalHaggleEffectivenessFacts): number {
  if (!facts || typeof facts !== 'object') invalid('Haggle effectiveness facts')
  const level = bounded(facts.effectiveSkillLevel, 0, 20, 'effective Haggle level')
  signed(facts.effectiveIntelligence, 'effective Intelligence')
  if (typeof facts.isLocalPc !== 'boolean' || ![0, 1, 2].includes(facts.difficulty))
    invalid('explicit local-PC difficulty facts')
  let value = 4 * level + 10
  if (facts.effectiveIntelligence >= 20) value += 10
  if (facts.isLocalPc) {
    if (facts.difficulty === 0) value += Math.trunc(value / 2)
    else if (facts.difficulty === 2) value -= Math.trunc(value / 4)
  }
  return Math.max(0, Math.min(95, value))
}

/** Original 004C1150, after the complete reaction service has run. Native
 * reaction clamping precedes the piecewise factor; each division truncates. */
export function originalReactionPrice(price: number, effectiveReaction: number): number {
  signed(price, 'reaction input price')
  signed(effectiveReaction, 'effective reaction')
  const reaction = Math.max(0, Math.min(100, effectiveReaction))
  const factor = reaction < 50 ? 2 * (100 - reaction) : 120 - Math.trunc((2 * reaction) / 5)
  return Math.trunc(arithmetic(price * factor, 'reaction price multiplication') / 100) || 0
}

/** Original 00462230. Master Haggle bypasses WontSell and worn-slot checks.
 * This is the source eligibility filter, not ownership/transfer authorization. */
export function originalPcCanBuyFromNpc(value: OriginalBarterItemFacts, haggleTraining: number): boolean {
  item(value)
  bounded(haggleTraining, 0, 3, 'Haggle training')
  if (value.type < 5 || value.type > 14) invalid('nonitem NPC stock')
  return (
    haggleTraining >= 3 ||
    ((value.itemFlags & 2) === 0 && (value.inventoryLocation < 1000 || value.inventoryLocation > 1008))
  )
}

/** Original 00461F80, ordinary NPC seller -> PC buyer with bypass disabled.
 * Gold and ineligible stock return native zero. A positive result is still
 * only a quote; currency and retained-object transfer require one transaction. */
export function originalPcBuyQuote(facts: OriginalPcBuyQuoteFacts): number {
  if (!facts || typeof facts !== 'object') invalid('quote facts')
  item(facts.item)
  bounded(facts.buyerHaggleTraining, 0, 3, 'Haggle training')
  const haggle = bounded(facts.buyerHaggleEffectiveness, 0, 95, 'Haggle effectiveness')
  const retail = signed(facts.retailPriceMultiplier, 'retail price multiplier')
  signed(facts.effectiveReaction, 'effective reaction')
  if (facts.item.type < 5 || facts.item.type > 14) invalid('nonitem NPC stock')
  if (facts.item.type === 8 || !originalPcCanBuyFromNpc(facts.item, facts.buyerHaggleTraining)) return 0
  const worth = originalItemWorth(facts.item)
  const factor = arithmetic((100 - haggle) * retail, 'retail factor multiplication')
  const markup = Math.trunc(arithmetic(factor * worth, 'retail worth multiplication') / 10000)
  const beforeReaction = arithmetic(markup + worth, 'retail markup addition')
  let price = originalReactionPrice(beforeReaction, facts.effectiveReaction)
  if (price <= worth) price = arithmetic(worth + 1, 'minimum price addition')
  if (price === 1 || price === 2) price = 3
  return price
}

/** Primary00461F80 PC-seller branch (0046200C..004620C9). Call the separate
 * original sale eligibility driver first: a quote never authorizes an item,
 * invokes BuyObject17, selects a buyer source list, or transfers goods/Gold.
 * There is no reaction-price factor. The positive-quote UI gate and subsequent
 * merchant-cash clamp (which can produce zero) are separate operations. */
export function originalPcSellQuote(facts: OriginalPcSellQuoteFacts): number {
  if (!facts || typeof facts !== 'object') invalid('sell quote facts')
  item(facts.item)
  const haggle = bounded(facts.sellerHaggleEffectiveness, 0, 95, 'seller Haggle effectiveness'),
    retail = signed(facts.retailPriceMultiplier, 'retail price multiplier'),
    currentHp = signed(facts.currentHp, 'current item HP'),
    maxHp = signed(facts.maxHp, 'maximum item HP')
  if (facts.item.type < 5 || facts.item.type > 14) invalid('nonitem PC sale')
  if (facts.item.type === 8) return 0
  let worth = originalItemWorth(facts.item)
  if (retail > 100) {
    const difference = arithmetic(100 - retail, 'sale retail subtraction'),
      reduction = Math.trunc(arithmetic(difference * 3, 'sale retail reduction multiplication') / 8),
      factor = arithmetic(reduction + 100, 'sale retail reduction addition')
    worth = Math.trunc(arithmetic(factor * worth, 'sale retail worth multiplication') / 100)
  }
  const skillFactor = Math.trunc(haggle / 2) + 50
  let price = Math.trunc(arithmetic(skillFactor * worth, 'sale Haggle worth multiplication') / 100)
  if (currentHp < maxHp) {
    // Native IDIV traps on zero or an unrepresentable quotient. The modern
    // overflow policy rejects that path instead of crashing the authority.
    if (maxHp === 0)
      throw new OriginalBarterRulesError('UNSUPPORTED_BARTER_ARITHMETIC', 'Original barter sale HP division by zero')
    price = arithmetic(
      Math.trunc(arithmetic(currentHp * price, 'sale damaged HP multiplication') / maxHp),
      'sale damaged HP division',
    )
  }
  if (price < 0) return 0
  return price === 1 ? 2 : price || 0
}
