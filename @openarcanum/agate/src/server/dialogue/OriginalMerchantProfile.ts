// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  originalSocialActor,
  originalSocialArray,
  originalSocialInt,
  originalSocialIntCell,
  originalSocialIntEntries,
  originalSocialReference,
  deriveReviewedOriginalOrdinaryStats,
  type OriginalSocialCatalog,
} from './OriginalSocialCatalog'
import {
  originalHaggleBase,
  originalHaggleEffectiveness,
  originalHaggleLevel,
  originalHaggleTraining,
} from '../trade/OriginalBarterRules'

/** The host must additionally verify the actual retained birth lineage. This
 * declaration identifies a source generator; it never authorizes an ID alias. */
export interface OriginalGeneratedSpeakerBinding {
  readonly sourcePath: string
  readonly id: string
  readonly kind: 'source-generator-copy-v1'
}
export interface OriginalMerchantBarterFacts {
  readonly buyerHaggleTraining: number
  readonly buyerHaggleEffectiveness: number
  readonly retailPriceMultiplier: number
  readonly effectiveReaction: number
}
export interface ReviewedOriginalMerchant {
  readonly profile: 'source-gaylin79-330-66'
  readonly sourcePath: string
  readonly substituteId: string
  readonly immediateInventoryIds: readonly string[]
  readonly arrowsId: string
  readonly stats: Readonly<Record<number, number>>
  readonly retailPriceMultiplier: number
  readonly copiedBaseFlags: number
  readonly copiedNpcFlags: number
  readonly generator: Readonly<{ id: 14; flags: 23; maxConcurrent: 1; maxTotal: 1; rate: 3 }>
}
const effects = Object.freeze([
  {
    id: 79,
    cause: 2,
    hash: '7b964793fcfdce8de6c348562dab1fa58586a6e32c8eb3d13dc32bb4d540d892',
    changes: { 4: 1, 5: 2, 6: 2, 7: 2 },
  },
  {
    id: 330,
    cause: 9,
    hash: '67e5a488719373a0b0649ac28fdf1e9816c034ce3eb14f363950058261327be5',
    changes: { 0: -1, 2: 1 },
  },
  {
    id: 66,
    cause: 0,
    hash: 'd7de1f1c7acd3f4c62131aa6b4ef688bc975c502e7f36cc491a95f65732ea26e',
    changes: { 0: -1, 1: 1, 2: -2, 3: 1, 6: 1, 22: 3, 25: 180 },
  },
])
function unsupported(detail: string): never {
  throw new Error(`Unsupported original merchant profile: ${detail}`)
}
function cell(catalog: OriginalSocialCatalog, id: string, field: string, slot: number): number {
  const value = originalSocialIntCell(originalSocialActor(catalog, id), field, slot)
  return value.kind === 'value' ? value.value : unsupported(`explicit ${field}[${slot}] is required`)
}
/** Primary 004EA690/004B0490: ordinary reads include cause9 effects. This
 * bounded profile executes reviewed additive attribute operations only; other
 * retained effects (e.g. repair) are not claimed as implemented gameplay. */
export function reviewOriginalGaylin(catalog: OriginalSocialCatalog, sourcePath: string): ReviewedOriginalMerchant {
  const actor = originalSocialActor(catalog, sourcePath)
  const scalar = {
    NAME: 6623,
    FLAGS: 0x404032,
    SPELL_FLAGS: 0,
    CRITTER_FLAGS: 0,
    CRITTER_FLAGS2: 0,
    NPC_FLAGS: 0x680042,
    NPC_AI_DATA: 4,
    NPC_RETAIL_PRICE_MULTIPLIER: 90,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 4,
    NPC_GENERATOR_DATA: -1200603008,
    NPC_WAIT: 2,
    HP_DAMAGE: 0,
    CRITTER_FATIGUE_DAMAGE: 2,
    CRITTER_INVENTORY_NUM: 7,
    CRITTER_INVENTORY_SOURCE: 0,
  }
  if (actor.type !== 'Npc' || actor.prototype !== 17139 || actor.role !== 'source')
    unsupported('Gaylin source generator identity')
  for (const [field, expected] of Object.entries(scalar))
    if (originalSocialInt(actor, field) !== expected) unsupported(`Gaylin ${field}`)
  const substituteId = originalSocialReference(actor, 'NPC_SUBSTITUTE_INVENTORY')
  if (
    !substituteId ||
    originalSocialReference(actor, 'NPC_LEADER') !== null ||
    originalSocialReference(actor, 'CRITTER_GOLD') !== null
  )
    unsupported('Gaylin inventory/leader references')
  // Effective MOB fields override the empty prototype defaults. Native406010
  // recursively clones all seven immediate children, reparents them, and must
  // retain the cached-arrow relationship. A count-only/empty copy is invalid.
  const sourceItemIds = [
    '8FE23E52-A582-4716-9C6D-434145336DF5',
    '682E3D0E-6735-4928-B74C-BAF3C745961C',
    '41637B00-C67E-4907-A0BD-FDF498C931CA',
    '66884969-57A0-4896-B591-DD6C406999D7',
    '9B562A7C-D649-40A1-AD9D-AD410989EF66',
    '46EB886B-4FF6-4881-AEC8-4D0D63536D68',
    'EA7A7968-B92E-4485-B437-8CFA854AB735',
  ]
  const inventory = originalSocialArray(actor, 'CRITTER_INVENTORY_LIST_IDX', 24)
  if (
    !inventory ||
    inventory.entries.length !== sourceItemIds.length ||
    inventory.entries.some(
      (row, index) =>
        row.slot !== index ||
        typeof row.value !== 'object' ||
        row.value.kind !== 'guid' ||
        row.value.id !== sourceItemIds[index],
    )
  )
    unsupported('Gaylin immediate inventory identities/order')
  const immediateInventoryIds = sourceItemIds.map(
    (_, slot) =>
      originalSocialReference(actor, 'CRITTER_INVENTORY_LIST_IDX', slot) ?? unsupported('Gaylin inventory reference'),
  )
  const arrowsId = originalSocialReference(actor, 'CRITTER_ARROWS')
  if (new Set(immediateInventoryIds).size !== 7 || arrowsId !== immediateInventoryIds[6])
    unsupported('Gaylin cached arrows/immediate inventory relationship')
  const ids = originalSocialIntEntries(actor, 'CRITTER_EFFECTS_IDX'),
    causes = originalSocialIntEntries(actor, 'CRITTER_EFFECT_CAUSE_IDX')
  if (ids.length !== effects.length || causes.length !== effects.length) unsupported('Gaylin effect/cause count')
  const stats: Record<number, number> = {}
  for (const slot of [0, 1, 2, 3, 4, 5, 6, 7, 17, 19, 22, 23, 25, 26, 27])
    stats[slot] = cell(catalog, sourcePath, 'CRITTER_STAT_BASE_IDX', slot)
  const baseline: Record<number, number> = {
    0: 10,
    1: 8,
    2: 8,
    3: 8,
    4: 12,
    5: 14,
    6: 9,
    7: 10,
    17: 24,
    19: 250,
    22: 3,
    23: 3,
    25: 60,
    26: 0,
    27: 2,
  }
  for (const [slot, value] of Object.entries(baseline))
    if (stats[Number(slot)] !== value) unsupported(`Gaylin source stat${slot}`)
  for (let index = 0; index < effects.length; index++) {
    const expected = effects[index]!,
      row = catalog.effectRules.rows.find(row => row.id === expected.id)
    if (
      ids[index]!.slot !== index ||
      ids[index]!.value !== expected.id ||
      causes[index]!.slot !== index ||
      causes[index]!.value !== expected.cause ||
      !row ||
      row.textSha256 !== expected.hash ||
      createHash('sha256').update(row.text).digest('hex') !== expected.hash
    )
      unsupported('Gaylin reviewed effect identity')
    for (const [slot, delta] of Object.entries(expected.changes)) stats[Number(slot)] = stats[Number(slot)]! + delta
  }
  // Native Elf ordinary maxima21 for DX/BE/WP,20 for other attributes.
  for (let slot = 0; slot < 8; slot++)
    stats[slot] = Math.max(1, Math.min([1, 3, 6].includes(slot) ? 21 : 20, stats[slot]!))
  const beauty = stats[3]!,
    beautyTable = [-65, -52, -42, -33, -25, -18, -12, -7, -3, 0, 3, 7, 12, 18, 25, 33, 42, 52, 65]
  if (beauty >= 20) unsupported('Gaylin extraordinary Beauty')
  stats[14] = beautyTable[beauty - 1]!
  stats[15] = Math.max(1, Math.min(7, Math.trunc(stats[7]! / 4)))
  return Object.freeze({
    profile: 'source-gaylin79-330-66',
    sourcePath,
    substituteId,
    immediateInventoryIds: Object.freeze(immediateInventoryIds),
    arrowsId,
    stats: Object.freeze(stats),
    retailPriceMultiplier: 90,
    copiedBaseFlags: 0x6030,
    copiedNpcFlags: 0x700042,
    generator: Object.freeze({ id: 14, flags: 23, maxConcurrent: 1, maxTotal: 1, rate: 3 }),
  })
}
/** Complete live quote inputs. PC64 is explicitly reviewed as the identity
 * for ordinary Haggle, reaction and reaction adjustment. Difficulty/local-PC
 * facts must come from the host; no neutral or moderate default is supplied. */
export function originalMerchantBuyerFacts(
  catalog: OriginalSocialCatalog,
  playerSourcePath: string,
  stats: Readonly<Record<number, number>>,
  context: Readonly<{
    difficulty: 0 | 1 | 2
    isLocalPc: boolean
    effectiveReaction: number
    retailPriceMultiplier: number
  }>,
  currentHaggle?: Readonly<{ packedWord: number; effectiveSkillLevel: number }>,
): OriginalMerchantBarterFacts {
  if (
    !context ||
    typeof context !== 'object' ||
    ![0, 1, 2].includes(context.difficulty) ||
    typeof context.isLocalPc !== 'boolean'
  )
    unsupported('explicit local-PC difficulty facts')
  deriveReviewedOriginalOrdinaryStats(catalog, playerSourcePath)
  if (
    currentHaggle !== undefined &&
    (!currentHaggle ||
      typeof currentHaggle !== 'object' ||
      !Number.isSafeInteger(currentHaggle.packedWord) ||
      currentHaggle.packedWord < 0 ||
      currentHaggle.packedWord > 0xffffffff ||
      !Number.isSafeInteger(currentHaggle.effectiveSkillLevel) ||
      currentHaggle.effectiveSkillLevel < 0 ||
      currentHaggle.effectiveSkillLevel > 20)
  )
    unsupported('current packed/effective Haggle facts')
  // Campaign owns current training bits and its reviewed skill-effect policy.
  // Only callers without that ledger use the immutable source word.
  const word =
    currentHaggle === undefined
      ? cell(catalog, playerSourcePath, 'CRITTER_BASIC_SKILL_IDX', 9)
      : currentHaggle.packedWord | 0
  if (
    !Number.isInteger(stats[4]) ||
    !Number.isInteger(stats[6]) ||
    !Number.isInteger(context.effectiveReaction) ||
    !Number.isInteger(context.retailPriceMultiplier)
  )
    unsupported('live buyer stats/reaction/retail')
  return Object.freeze({
    buyerHaggleTraining: originalHaggleTraining(word),
    buyerHaggleEffectiveness: originalHaggleEffectiveness({
      effectiveSkillLevel:
        currentHaggle?.effectiveSkillLevel ?? originalHaggleLevel(originalHaggleBase(word), stats[6]!),
      effectiveIntelligence: stats[4]!,
      difficulty: context.difficulty,
      isLocalPc: context.isLocalPc,
    }),
    retailPriceMultiplier: context.retailPriceMultiplier,
    effectiveReaction: context.effectiveReaction,
  })
}
