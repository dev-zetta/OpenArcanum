// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Wave M3: Inventory Search, Category Filtering, Auto-Sort Packing, Virtual Keyring,
 * Aptitude-Aware Gear Comparison Tooltips, and Pinned Schematic Ingredient Matching.
 */
import { evaluateAptitudeInterference } from '../magic/AptitudeAndInterference'

export type InventoryFilterCategory = 'all' | 'weapons' | 'apparel' | 'tech' | 'herbs' | 'scrolls' | 'keys'

export interface CategorizableItemLike {
  readonly id: string
  readonly label: string
  readonly type?: string
  readonly qty?: number
  readonly quantity?: number
  readonly virtualGold?: boolean
}

const KEY_RE = /\b(key|keycard|passkey|safe key|gate key|vault key|bedroom key|chest key)\b/i
const HERB_POTION_RE =
  /\b(salve|potion|elixir|tonic|restorer|cure|poison|venom|root|stem|leaf|mushroom|herb|wine|brandy|absinthe|bandage|drug|revitalizer|marvel)\b/i
const SCROLL_BOOK_RE = /\b(scroll|parchment|note|letter|journal|book|manual|newspaper|telegram|tome|diary)\b/i
const TECH_PART_RE =
  /\b(schematic|spring|gear|filament|capacitor|casing|saltpeter|charcoal|acid|fuel|electrolyte|charge|battery|spike|trap|lockpick|dynamite|grenade|molotov|detonator|plate|cylinder|clockwork|chassis|steam|part|flint|steel|rag|glycerin|bromide)\b/i
const WEAPON_AMMO_RE =
  /\b(sword|dagger|axe|mace|hammer|staff|bow|arrow|rifle|pistol|revolver|flintlock|gun|cannon|bullet|boomerang|chakram|rapier|scimitar|falchion|club|spear|halberd)\b/i
const APPAREL_RE =
  /\b(armor|mail|leather|robe|coat|suit|dress|jacket|cloak|helmet|cap|hat|chapeau|goggles|eye gear|gauntlet|gloves|boots|shoes|shield|ring|amulet|medallion|necklace)\b/i

export function classifyInventoryItemCategory(item: CategorizableItemLike): Exclude<InventoryFilterCategory, 'all'> {
  const t = (item.type ?? '').toLowerCase()
  const l = item.label.trim()
  if (t === 'key' || KEY_RE.test(l)) return 'keys'
  if (t === 'weapon' || t === 'ammo' || WEAPON_AMMO_RE.test(l)) return 'weapons'
  if (t === 'armor' || APPAREL_RE.test(l)) return 'apparel'
  if (t === 'scroll' || t === 'written' || SCROLL_BOOK_RE.test(l)) return 'scrolls'
  if (t === 'food' || HERB_POTION_RE.test(l)) return 'herbs'
  if (TECH_PART_RE.test(l)) return 'tech'
  return 'tech'
}

const CATEGORY_SORT_RANK: Readonly<Record<Exclude<InventoryFilterCategory, 'all'>, number>> = {
  weapons: 1,
  apparel: 2,
  herbs: 3,
  tech: 4,
  scrolls: 5,
  keys: 6,
}

export function filterAndSortBackpackItems<T extends CategorizableItemLike>(
  items: readonly T[],
  options: {
    readonly enabled: boolean
    readonly searchQuery?: string
    readonly category?: InventoryFilterCategory
    readonly autoSort?: boolean
    readonly collapseKeyring?: boolean
    readonly estimateAreaCells?: (item: T) => number
    readonly makeVirtualKeyringItem?: (keyCount: number, keyLabels: readonly string[]) => T
  },
): readonly T[] {
  if (!options.enabled) return items
  const q = (options.searchQuery ?? '').trim().toLowerCase()
  const cat = options.category ?? 'all'

  let working = [...items]

  if (options.collapseKeyring && cat === 'all' && !q && options.makeVirtualKeyringItem) {
    const keys = working.filter(it => !it.virtualGold && classifyInventoryItemCategory(it) === 'keys')
    if (keys.length >= 2) {
      working = [
        options.makeVirtualKeyringItem(
          keys.length,
          keys.map(k => k.label),
        ),
        ...working.filter(it => it.virtualGold || classifyInventoryItemCategory(it) !== 'keys'),
      ]
    }
  }

  if (cat !== 'all') {
    working = working.filter(it => !it.virtualGold && classifyInventoryItemCategory(it) === cat)
  }

  if (q) {
    working = working.filter(it => it.label.toLowerCase().includes(q) || (it.type ?? '').toLowerCase().includes(q))
  }

  if (options.autoSort) {
    const areaOf = options.estimateAreaCells ?? (() => 1)
    working.sort((a, b) => {
      if (a.virtualGold !== b.virtualGold) return a.virtualGold ? -1 : 1
      if (a.id === '__virtual_keyring__') return -1
      if (b.id === '__virtual_keyring__') return 1
      const rankDiff =
        CATEGORY_SORT_RANK[classifyInventoryItemCategory(a)] - CATEGORY_SORT_RANK[classifyInventoryItemCategory(b)]
      if (rankDiff !== 0) return rankDiff
      const areaDiff = areaOf(b) - areaOf(a)
      if (areaDiff !== 0) return areaDiff
      return a.label.localeCompare(b.label)
    })
  }

  return working
}

export interface AptitudeComparisonInput {
  readonly itemLabel: string
  readonly itemType?: string
  readonly wearerAptitude: number
  readonly candidateAvgDamage?: number
  readonly equippedWeaponLabel?: string
  readonly equippedAvgDamage?: number
  readonly candidateAc?: number
  readonly equippedArmorLabel?: string
  readonly equippedAc?: number
}

/**
 * Produces an Enhanced CRPG comparison & Magick/Tech Aptitude effectiveness summary
 * appended to item tooltips when `inventoryQol` is active.
 */
export function buildAptitudeComparisonTooltip(input: AptitudeComparisonInput): string {
  const parts: string[] = []
  const prof = evaluateAptitudeInterference(input.wearerAptitude)
  const lower = input.itemLabel.toLowerCase()

  if (
    typeof input.candidateAvgDamage === 'number' &&
    input.candidateAvgDamage > 0 &&
    input.equippedWeaponLabel &&
    typeof input.equippedAvgDamage === 'number' &&
    input.equippedWeaponLabel.toLowerCase() !== lower
  ) {
    const delta = Number((input.candidateAvgDamage - input.equippedAvgDamage).toFixed(1))
    const sign = delta > 0 ? '+' : ''
    parts.push(`vs ${input.equippedWeaponLabel}: ${sign}${delta} Avg Dmg`)
  } else if (
    typeof input.candidateAc === 'number' &&
    input.candidateAc > 0 &&
    input.equippedArmorLabel &&
    typeof input.equippedAc === 'number' &&
    input.equippedArmorLabel.toLowerCase() !== lower
  ) {
    const delta = Math.round(input.candidateAc - input.equippedAc)
    const sign = delta > 0 ? '+' : ''
    parts.push(`vs ${input.equippedArmorLabel}: ${sign}${delta} AC`)
  }

  const isTechGear =
    /flintlock|revolver|rifle|gun|cannon|mechanized|clockwork|chapeau|goggles|salve|restorer|dynamite|grenade|tesla|pyro|medical|electro/i.test(
      lower,
    )
  const isMagickGear =
    /arcane|magick|mystic|enchanted|charmed|scroll|potion of|staff of|sword of|robe of|amulet of|ring of/i.test(lower)

  if (isMagickGear) {
    parts.push(
      `Magick Power Unlocked: ${prof.magickItemPowerPercent}% (Aptitude ${prof.aptitude >= 0 ? '+' : ''}${prof.aptitude})`,
    )
    if (prof.spellCriticalFailurePercent > 0) {
      parts.push(`Tech Interference Failure: ${prof.spellCriticalFailurePercent}%`)
    }
  } else if (isTechGear) {
    if (prof.techMalfunctionPercent > 0) {
      parts.push(`Magick Malfunction Risk: ${prof.techMalfunctionPercent}%`)
    }
    if (/salve|restorer|cure|tonic|drug/i.test(lower) && prof.techHealingMultiplier < 1) {
      parts.push(`Tech Healing Efficacy: ${Math.round(prof.techHealingMultiplier * 100)}%`)
    }
  }

  return parts.join(' · ')
}

export interface PinnedSchematicNeed {
  readonly schematicId: string
  readonly schematicName: string
  readonly ingredientA: string
  readonly ingredientB: string
}

/**
 * Checks if an item label matches any required component of a Pinned Schematic,
 * returning the first matching schematic name (for shop/loot `⚙` highlighting).
 */
function matchesIngredientPhrase(itemNorm: string, ingredientRaw: string): boolean {
  const ing = ingredientRaw.trim().toLowerCase()
  if (ing.length < 3) return false
  if (itemNorm === ing) return true
  const escapedItem = itemNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const escapedIng = ing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (ing.length >= 4 && new RegExp(`\\b${escapedIng}\\b`, 'i').test(itemNorm)) return true
  if (itemNorm.length >= 5 && new RegExp(`\\b${escapedItem}\\b`, 'i').test(ing)) return true
  return false
}

export function matchPinnedSchematicIngredient(
  itemLabel: string,
  pinnedNeeds: readonly PinnedSchematicNeed[],
): string | null {
  if (!itemLabel || pinnedNeeds.length === 0) return null
  const norm = itemLabel.trim().toLowerCase()
  if (norm.length < 3 || norm.includes('gold coin')) return null
  for (const need of pinnedNeeds) {
    if (matchesIngredientPhrase(norm, need.ingredientA) || matchesIngredientPhrase(norm, need.ingredientB)) {
      return need.schematicName
    }
  }
  return null
}
