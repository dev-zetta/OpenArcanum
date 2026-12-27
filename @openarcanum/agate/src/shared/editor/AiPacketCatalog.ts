// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Pure browser + server catalog, perception sight-cone solver, door-aware A* / LoS probe,
 * 24h schedule lighting curve, and live AI decision explainer for WorldEd Studio.
 * Zero Node.js or DOM imports.
 */

export type AiPacketCategory = 'civilian' | 'guard' | 'merchant' | 'mage' | 'follower' | 'monster' | 'boss' | 'custom'

/**
 * All 17 Troika `rules/ai_params.mes` fields (D1..D17) plus human-readable Studio metadata.
 */
export interface ArcanumAiPacketRecord {
  readonly id: number
  readonly name: string
  readonly category: AiPacketCategory
  readonly description: string
  // D1..D5: Fleeing & Morale
  readonly fleeWhenHealthBelowPercent: number
  readonly fleeWhenSurroundedBy: number
  readonly fleeWhenEnemyIsStrongerByLevels: number
  readonly dontFleeWhenEnemyHealthBelowPercent: number
  readonly fleeDistance: number
  // D6..D10: Follower Loyalty & Recruitment
  readonly followWhenHeroReactionBelow: number
  readonly followWhenHeroAlignmentAbove: number
  readonly followWhenHeroAlignmentBelow: number
  readonly followWhenHeroLevelBelowNPCNotMoreThan: number
  readonly nonAccidentalHitTolerated: number
  // D11..D13: Kill-on-Sight (KOS) & Alignment Hostility
  readonly killOnSightWhenHeroReactionBelow: number
  readonly killOnSightWhenAlignmentDifferenceNotMoreThan: number
  readonly killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: number
  // D14..D15: Spell Selection Weights
  readonly chanceOfCastingDefensiveSpell: number
  readonly chanceOfCastingHealingSpellInCombat: number
  // D16..D17: Combat Spacing & Doors
  readonly minimumDistanceInCombat: number
  readonly canOpenDoors: boolean
}

export type AiPacketFieldKey = Exclude<keyof ArcanumAiPacketRecord, 'id' | 'name' | 'category' | 'description'>

export interface AiPacketFieldSpec {
  readonly key: AiPacketFieldKey
  readonly code: string
  readonly label: string
  readonly kind: 'number' | 'boolean'
  readonly min?: number
  readonly max?: number
  readonly unit?: string
  readonly hint: string
}

export interface AiPacketFieldGroup {
  readonly id: 'flee' | 'follow' | 'kos' | 'combat'
  readonly title: string
  readonly fields: readonly AiPacketFieldSpec[]
}

export const AI_PACKET_FIELD_GROUPS: readonly AiPacketFieldGroup[] = Object.freeze([
  {
    id: 'flee',
    title: 'Fleeing & Morale (D1–D5)',
    fields: [
      {
        key: 'fleeWhenHealthBelowPercent',
        code: 'D1',
        label: 'Flee Below HP %',
        kind: 'number',
        min: 0,
        max: 100,
        unit: '%',
        hint: 'NPC flees combat once current HP drops to or below this percentage.',
      },
      {
        key: 'fleeWhenSurroundedBy',
        code: 'D2',
        label: 'Flee When Surrounded By',
        kind: 'number',
        min: 0,
        max: 32,
        unit: 'foes',
        hint: 'Number of extra enemies beyond the primary target that trigger panic fleeing (0 = ignore).',
      },
      {
        key: 'fleeWhenEnemyIsStrongerByLevels',
        code: 'D3',
        label: 'Flee Enemy Level Gap',
        kind: 'number',
        min: 0,
        max: 50,
        unit: 'lvls',
        hint: 'Levels above this NPC at which a stronger attacker causes fleeing (0 = never).',
      },
      {
        key: 'dontFleeWhenEnemyHealthBelowPercent',
        code: 'D4',
        label: 'Press Attack Enemy HP %',
        kind: 'number',
        min: 0,
        max: 100,
        unit: '%',
        hint: 'Refuses to flee when the target enemy is already wounded below this HP percentage.',
      },
      {
        key: 'fleeDistance',
        code: 'D5',
        label: 'Flee Distance',
        kind: 'number',
        min: 0,
        max: 64,
        unit: 'tiles',
        hint: 'Retreat distance in tiles when fleeing.',
      },
    ],
  },
  {
    id: 'follow',
    title: 'Follower Loyalty & Party (D6–D10)',
    fields: [
      {
        key: 'followWhenHeroReactionBelow',
        code: 'D6',
        label: 'Leave Below Reaction',
        kind: 'number',
        min: -100,
        max: 100,
        hint: 'Minimum reaction score required to remain in the party.',
      },
      {
        key: 'followWhenHeroAlignmentAbove',
        code: 'D7',
        label: 'Max Good Alignment Gap',
        kind: 'number',
        min: 0,
        max: 200,
        hint: 'Maximum points the hero alignment can exceed this NPC before leaving.',
      },
      {
        key: 'followWhenHeroAlignmentBelow',
        code: 'D8',
        label: 'Max Evil Alignment Gap',
        kind: 'number',
        min: 0,
        max: 200,
        hint: 'Maximum points the hero alignment can fall below this NPC before leaving.',
      },
      {
        key: 'followWhenHeroLevelBelowNPCNotMoreThan',
        code: 'D9',
        label: 'Join Max Level Lead',
        kind: 'number',
        min: 0,
        max: 50,
        unit: 'lvls',
        hint: 'How many levels above the hero this NPC can be and still join.',
      },
      {
        key: 'nonAccidentalHitTolerated',
        code: 'D10',
        label: 'Friendly-Fire Penalty',
        kind: 'number',
        min: 0,
        max: 100,
        hint: 'Reaction loss inflicted each time the player strikes this follower.',
      },
    ],
  },
  {
    id: 'kos',
    title: 'Hostility & Kill-on-Sight (D11–D13)',
    fields: [
      {
        key: 'killOnSightWhenHeroReactionBelow',
        code: 'D11',
        label: 'Attack Below Reaction',
        kind: 'number',
        min: -100,
        max: 100,
        hint: 'NPC initiates combat on sight when reaction toward the target falls below this value.',
      },
      {
        key: 'killOnSightWhenAlignmentDifferenceNotMoreThan',
        code: 'D12',
        label: 'KOS Alignment Delta',
        kind: 'number',
        min: 0,
        max: 200,
        hint: 'Alignment difference threshold beyond which a non-follower attacks on sight (200 = disabled).',
      },
      {
        key: 'killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack',
        code: 'D13',
        label: 'Good Follower Mercy Align',
        kind: 'number',
        min: -100,
        max: 100,
        hint: 'Target alignment at or above which a good-aligned companion objects to attacking.',
      },
    ],
  },
  {
    id: 'combat',
    title: 'Combat Spells, Spacing & Doors (D14–D17)',
    fields: [
      {
        key: 'chanceOfCastingDefensiveSpell',
        code: 'D14',
        label: 'Defensive Spell Chance',
        kind: 'number',
        min: 0,
        max: 100,
        unit: '%',
        hint: 'Probability of choosing a shield/buff spell over a direct offensive spell.',
      },
      {
        key: 'chanceOfCastingHealingSpellInCombat',
        code: 'D15',
        label: 'Combat Heal Chance',
        kind: 'number',
        min: 0,
        max: 100,
        unit: '%',
        hint: 'Probability of casting a healing spell or bandage action when injured in combat.',
      },
      {
        key: 'minimumDistanceInCombat',
        code: 'D16',
        label: 'Preferred Combat Range',
        kind: 'number',
        min: 1,
        max: 30,
        unit: 'tiles',
        hint: 'Minimum/preferred engagement distance in tiles (1 = melee, 5–12 = ranged/caster).',
      },
      {
        key: 'canOpenDoors',
        code: 'D17',
        label: 'Can Open Unlocked Doors',
        kind: 'boolean',
        hint: 'Allows A* navigation and pursuit AI to open unlocked portals along its path.',
      },
    ],
  },
])

export const BUILTIN_AI_PACKET_PRESETS: readonly ArcanumAiPacketRecord[] = Object.freeze([
  {
    id: 0,
    name: 'Generic Townsfolk',
    category: 'civilian',
    description: 'Peaceful town resident; flees when injured below 35% HP and opens unlocked doors.',
    fleeWhenHealthBelowPercent: 35,
    fleeWhenSurroundedBy: 3,
    fleeWhenEnemyIsStrongerByLevels: 8,
    dontFleeWhenEnemyHealthBelowPercent: 15,
    fleeDistance: 12,
    followWhenHeroReactionBelow: 20,
    followWhenHeroAlignmentAbove: 100,
    followWhenHeroAlignmentBelow: 100,
    followWhenHeroLevelBelowNPCNotMoreThan: 2,
    nonAccidentalHitTolerated: 20,
    killOnSightWhenHeroReactionBelow: 0,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 200,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 50,
    chanceOfCastingDefensiveSpell: 20,
    chanceOfCastingHealingSpellInCombat: 35,
    minimumDistanceInCombat: 1,
    canOpenDoors: true,
  },
  {
    id: 1,
    name: 'Town Guard / Constable',
    category: 'guard',
    description:
      'Disciplined melee/ranged lawman; rarely flees (10% HP), pursues through doors, KOS below reaction 10.',
    fleeWhenHealthBelowPercent: 10,
    fleeWhenSurroundedBy: 0,
    fleeWhenEnemyIsStrongerByLevels: 0,
    dontFleeWhenEnemyHealthBelowPercent: 25,
    fleeDistance: 8,
    followWhenHeroReactionBelow: 30,
    followWhenHeroAlignmentAbove: 120,
    followWhenHeroAlignmentBelow: 80,
    followWhenHeroLevelBelowNPCNotMoreThan: 0,
    nonAccidentalHitTolerated: 35,
    killOnSightWhenHeroReactionBelow: 10,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 180,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 40,
    chanceOfCastingDefensiveSpell: 10,
    chanceOfCastingHealingSpellInCombat: 20,
    minimumDistanceInCombat: 1,
    canOpenDoors: true,
  },
  {
    id: 2,
    name: 'Cowardly Shopkeeper',
    category: 'merchant',
    description: 'Merchant operating 07:00–20:00; flees quickly at 60% HP or when outnumbered.',
    fleeWhenHealthBelowPercent: 60,
    fleeWhenSurroundedBy: 2,
    fleeWhenEnemyIsStrongerByLevels: 5,
    dontFleeWhenEnemyHealthBelowPercent: 10,
    fleeDistance: 16,
    followWhenHeroReactionBelow: 50,
    followWhenHeroAlignmentAbove: 100,
    followWhenHeroAlignmentBelow: 100,
    followWhenHeroLevelBelowNPCNotMoreThan: 0,
    nonAccidentalHitTolerated: 40,
    killOnSightWhenHeroReactionBelow: 0,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 200,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 60,
    chanceOfCastingDefensiveSpell: 30,
    chanceOfCastingHealingSpellInCombat: 50,
    minimumDistanceInCombat: 2,
    canOpenDoors: true,
  },
  {
    id: 3,
    name: 'Hostile Bandit / Raider',
    category: 'monster',
    description: 'Aggressive highwayman; attacks on sight (KOS reaction <= 55), flees when badly wounded (20% HP).',
    fleeWhenHealthBelowPercent: 20,
    fleeWhenSurroundedBy: 5,
    fleeWhenEnemyIsStrongerByLevels: 15,
    dontFleeWhenEnemyHealthBelowPercent: 30,
    fleeDistance: 10,
    followWhenHeroReactionBelow: 10,
    followWhenHeroAlignmentAbove: 150,
    followWhenHeroAlignmentBelow: 150,
    followWhenHeroLevelBelowNPCNotMoreThan: 5,
    nonAccidentalHitTolerated: 25,
    killOnSightWhenHeroReactionBelow: 55,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 160,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 80,
    chanceOfCastingDefensiveSpell: 15,
    chanceOfCastingHealingSpellInCombat: 15,
    minimumDistanceInCombat: 1,
    canOpenDoors: true,
  },
  {
    id: 4,
    name: 'Ranged Marksman / Gunslinger',
    category: 'guard',
    description: 'Maintains 7-tile firing spacing, attacks from range when ammo is available, opens doors.',
    fleeWhenHealthBelowPercent: 25,
    fleeWhenSurroundedBy: 4,
    fleeWhenEnemyIsStrongerByLevels: 12,
    dontFleeWhenEnemyHealthBelowPercent: 25,
    fleeDistance: 9,
    followWhenHeroReactionBelow: 25,
    followWhenHeroAlignmentAbove: 120,
    followWhenHeroAlignmentBelow: 120,
    followWhenHeroLevelBelowNPCNotMoreThan: 3,
    nonAccidentalHitTolerated: 20,
    killOnSightWhenHeroReactionBelow: 20,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 180,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 50,
    chanceOfCastingDefensiveSpell: 10,
    chanceOfCastingHealingSpellInCombat: 25,
    minimumDistanceInCombat: 7,
    canOpenDoors: true,
  },
  {
    id: 5,
    name: 'Battle-Mage / Necromancer',
    category: 'mage',
    description: 'High spell-use caster keeping 6-tile spacing with 45% defensive and 40% combat heal priority.',
    fleeWhenHealthBelowPercent: 25,
    fleeWhenSurroundedBy: 3,
    fleeWhenEnemyIsStrongerByLevels: 12,
    dontFleeWhenEnemyHealthBelowPercent: 20,
    fleeDistance: 10,
    followWhenHeroReactionBelow: 25,
    followWhenHeroAlignmentAbove: 140,
    followWhenHeroAlignmentBelow: 140,
    followWhenHeroLevelBelowNPCNotMoreThan: 4,
    nonAccidentalHitTolerated: 20,
    killOnSightWhenHeroReactionBelow: 35,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 160,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 50,
    chanceOfCastingDefensiveSpell: 45,
    chanceOfCastingHealingSpellInCombat: 40,
    minimumDistanceInCombat: 6,
    canOpenDoors: true,
  },
  {
    id: 6,
    name: 'Loyal Companion (Virgil / Healer)',
    category: 'follower',
    description: 'Steadfast party follower with high combat healing priority (60%) and door navigation.',
    fleeWhenHealthBelowPercent: 12,
    fleeWhenSurroundedBy: 0,
    fleeWhenEnemyIsStrongerByLevels: 0,
    dontFleeWhenEnemyHealthBelowPercent: 30,
    fleeDistance: 6,
    followWhenHeroReactionBelow: 10,
    followWhenHeroAlignmentAbove: 160,
    followWhenHeroAlignmentBelow: 160,
    followWhenHeroLevelBelowNPCNotMoreThan: 10,
    nonAccidentalHitTolerated: 10,
    killOnSightWhenHeroReactionBelow: 0,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 200,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 40,
    chanceOfCastingDefensiveSpell: 35,
    chanceOfCastingHealingSpellInCombat: 60,
    minimumDistanceInCombat: 1,
    canOpenDoors: true,
  },
  {
    id: 7,
    name: 'Fearless Undead / Automaton',
    category: 'boss',
    description: 'Never flees (0% HP), attacks all living intruders on sight, cannot operate door latches.',
    fleeWhenHealthBelowPercent: 0,
    fleeWhenSurroundedBy: 0,
    fleeWhenEnemyIsStrongerByLevels: 0,
    dontFleeWhenEnemyHealthBelowPercent: 0,
    fleeDistance: 0,
    followWhenHeroReactionBelow: 0,
    followWhenHeroAlignmentAbove: 200,
    followWhenHeroAlignmentBelow: 200,
    followWhenHeroLevelBelowNPCNotMoreThan: 50,
    nonAccidentalHitTolerated: 0,
    killOnSightWhenHeroReactionBelow: 90,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 200,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 100,
    chanceOfCastingDefensiveSpell: 15,
    chanceOfCastingHealingSpellInCombat: 0,
    minimumDistanceInCombat: 1,
    canOpenDoors: false,
  },
  {
    id: 8,
    name: 'Wild Beast / Wolf',
    category: 'monster',
    description: 'Territorial animal predator; cannot open doors (D17 = 0), flees at 25% HP.',
    fleeWhenHealthBelowPercent: 25,
    fleeWhenSurroundedBy: 4,
    fleeWhenEnemyIsStrongerByLevels: 10,
    dontFleeWhenEnemyHealthBelowPercent: 20,
    fleeDistance: 14,
    followWhenHeroReactionBelow: 0,
    followWhenHeroAlignmentAbove: 200,
    followWhenHeroAlignmentBelow: 200,
    followWhenHeroLevelBelowNPCNotMoreThan: 10,
    nonAccidentalHitTolerated: 15,
    killOnSightWhenHeroReactionBelow: 65,
    killOnSightWhenAlignmentDifferenceNotMoreThan: 200,
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: 90,
    chanceOfCastingDefensiveSpell: 0,
    chanceOfCastingHealingSpellInCombat: 0,
    minimumDistanceInCombat: 1,
    canOpenDoors: false,
  },
])

function inferPacketCategory(name: string, pkt: Partial<ArcanumAiPacketRecord>): AiPacketCategory {
  const lower = name.toLowerCase()
  if (lower.includes('guard') || lower.includes('police') || lower.includes('soldier')) return 'guard'
  if (lower.includes('shop') || lower.includes('merch') || lower.includes('bartend')) return 'merchant'
  if (
    lower.includes('mage') ||
    lower.includes('wiz') ||
    lower.includes('necro') ||
    (pkt.chanceOfCastingDefensiveSpell ?? 0) >= 40
  ) {
    return 'mage'
  }
  if (lower.includes('follow') || lower.includes('virgil') || lower.includes('companion')) return 'follower'
  if ((pkt.fleeWhenHealthBelowPercent ?? 20) === 0 && (pkt.killOnSightWhenHeroReactionBelow ?? 0) >= 60) return 'boss'
  if ((pkt.killOnSightWhenHeroReactionBelow ?? 0) >= 35 || pkt.canOpenDoors === false) return 'monster'
  return 'civilian'
}

const AI_FIELD_SPEC_BY_KEY = new Map<AiPacketFieldKey, AiPacketFieldSpec>(
  AI_PACKET_FIELD_GROUPS.flatMap(g => g.fields.map(f => [f.key, f] as const)),
)

export function coerceAiPacketRecord(raw: Record<string, unknown>, fallbackId = 0): ArcanumAiPacketRecord {
  const base = BUILTIN_AI_PACKET_PRESETS.find(p => p.id === fallbackId) ?? BUILTIN_AI_PACKET_PRESETS[0]!
  const rawId =
    typeof raw.id === 'number' && Number.isInteger(raw.id) && raw.id >= 0
      ? raw.id
      : typeof raw.recordKey === 'number' && Number.isInteger(raw.recordKey) && raw.recordKey >= 0
        ? raw.recordKey
        : fallbackId
  const id = Math.max(0, Math.min(4096, rawId))
  const rawDesc = typeof raw.description === 'string' && raw.description.trim() ? raw.description.trim() : ''
  const rawName =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : rawDesc
        ? rawDesc.slice(0, 48)
        : (BUILTIN_AI_PACKET_PRESETS.find(p => p.id === id)?.name ?? `AI Packet #${id}`)

  const intField = (k: AiPacketFieldKey, fallback: number): number => {
    const v = raw[k]
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : fallback
    const spec = AI_FIELD_SPEC_BY_KEY.get(k)
    const min = spec?.min ?? -1000
    const max = spec?.max ?? 1000
    return Math.max(min, Math.min(max, n))
  }

  const partial = {
    fleeWhenHealthBelowPercent: intField('fleeWhenHealthBelowPercent', base.fleeWhenHealthBelowPercent),
    fleeWhenSurroundedBy: intField('fleeWhenSurroundedBy', base.fleeWhenSurroundedBy),
    fleeWhenEnemyIsStrongerByLevels: intField('fleeWhenEnemyIsStrongerByLevels', base.fleeWhenEnemyIsStrongerByLevels),
    dontFleeWhenEnemyHealthBelowPercent: intField(
      'dontFleeWhenEnemyHealthBelowPercent',
      base.dontFleeWhenEnemyHealthBelowPercent,
    ),
    fleeDistance: intField('fleeDistance', base.fleeDistance),
    followWhenHeroReactionBelow: intField('followWhenHeroReactionBelow', base.followWhenHeroReactionBelow),
    followWhenHeroAlignmentAbove: intField('followWhenHeroAlignmentAbove', base.followWhenHeroAlignmentAbove),
    followWhenHeroAlignmentBelow: intField('followWhenHeroAlignmentBelow', base.followWhenHeroAlignmentBelow),
    followWhenHeroLevelBelowNPCNotMoreThan: intField(
      'followWhenHeroLevelBelowNPCNotMoreThan',
      base.followWhenHeroLevelBelowNPCNotMoreThan,
    ),
    nonAccidentalHitTolerated: intField('nonAccidentalHitTolerated', base.nonAccidentalHitTolerated),
    killOnSightWhenHeroReactionBelow: intField(
      'killOnSightWhenHeroReactionBelow',
      base.killOnSightWhenHeroReactionBelow,
    ),
    killOnSightWhenAlignmentDifferenceNotMoreThan: intField(
      'killOnSightWhenAlignmentDifferenceNotMoreThan',
      base.killOnSightWhenAlignmentDifferenceNotMoreThan,
    ),
    killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack: intField(
      'killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack',
      base.killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack,
    ),
    chanceOfCastingDefensiveSpell: intField('chanceOfCastingDefensiveSpell', base.chanceOfCastingDefensiveSpell),
    chanceOfCastingHealingSpellInCombat: intField(
      'chanceOfCastingHealingSpellInCombat',
      base.chanceOfCastingHealingSpellInCombat,
    ),
    minimumDistanceInCombat: Math.max(1, intField('minimumDistanceInCombat', base.minimumDistanceInCombat)),
    canOpenDoors: typeof raw.canOpenDoors === 'boolean' ? raw.canOpenDoors : base.canOpenDoors,
  }

  const validCats = new Set<AiPacketCategory>([
    'civilian',
    'guard',
    'merchant',
    'mage',
    'follower',
    'monster',
    'boss',
    'custom',
  ])
  const category =
    typeof raw.category === 'string' && validCats.has(raw.category as AiPacketCategory)
      ? (raw.category as AiPacketCategory)
      : inferPacketCategory(rawName, partial)

  return {
    id,
    name: rawName,
    category,
    description: rawDesc || BUILTIN_AI_PACKET_PRESETS.find(p => p.id === id)?.description || `Troika AI Packet #${id}`,
    ...partial,
  }
}

/**
 * Normalizes `rules/ai_params.json` (`{ ai_params: AIBehaviour[] }`) + built-in presets + sparse overrides.
 */
export function buildMergedAiPacketCatalog(
  rawAiParamsJson?: unknown,
  overrides?: ReadonlyMap<number, Record<string, unknown>>,
): ArcanumAiPacketRecord[] {
  const byId = new Map<number, ArcanumAiPacketRecord>()
  for (const preset of BUILTIN_AI_PACKET_PRESETS) {
    byId.set(preset.id, preset)
  }
  if (rawAiParamsJson && typeof rawAiParamsJson === 'object') {
    const arr = (rawAiParamsJson as { ai_params?: unknown }).ai_params
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (!item || typeof item !== 'object') continue
        const rec = coerceAiPacketRecord(item as Record<string, unknown>, byId.size)
        const presetMatch = BUILTIN_AI_PACKET_PRESETS.find(p => p.id === rec.id)
        byId.set(rec.id, {
          ...rec,
          name: rec.name.startsWith('AI Packet #') && presetMatch ? presetMatch.name : rec.name,
        })
      }
    }
  }
  if (overrides) {
    for (const [packetId, patch] of overrides) {
      const existing = byId.get(packetId) ?? BUILTIN_AI_PACKET_PRESETS[0]!
      byId.set(
        packetId,
        coerceAiPacketRecord(
          {
            ...existing,
            ...patch,
            id: packetId,
          },
          packetId,
        ),
      )
    }
  }
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

/**
 * Evaluates smooth 24-hour ambient RGB, day phase, and shopkeeper open hours (07:00–20:00).
 */
export function evaluateWorldClockPhase(
  hour: number,
  minute = 0,
): {
  readonly phase: 'dawn' | 'day' | 'dusk' | 'night'
  readonly shopsOpen: boolean
  readonly outdoorAmbientRgb: readonly [number, number, number]
  readonly indoorAmbientRgb: readonly [number, number, number]
  readonly lightFactor: number
  readonly clockLabel: string
} {
  const h = ((Math.trunc(hour) % 24) + 24) % 24
  const m = Math.max(0, Math.min(59, Math.trunc(minute)))
  const frac = h + m / 60
  const hh = String(h).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const clockLabel = `${hh}:${mm}`
  const shopsOpen = h >= 7 && h < 20

  const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * Math.max(0, Math.min(1, t)))
  const lerpRgb = (
    c0: readonly [number, number, number],
    c1: readonly [number, number, number],
    t: number,
  ): [number, number, number] => [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)]

  const NIGHT_OUT: readonly [number, number, number] = [62, 78, 114]
  const DAWN_OUT: readonly [number, number, number] = [196, 168, 148]
  const DAY_OUT: readonly [number, number, number] = [255, 255, 255]
  const DUSK_OUT: readonly [number, number, number] = [244, 162, 97]

  const NIGHT_IN: readonly [number, number, number] = [118, 102, 84]
  const DAY_IN: readonly [number, number, number] = [200, 192, 180]

  if (frac >= 5 && frac < 7.5) {
    const t = (frac - 5) / 2.5
    return {
      phase: 'dawn',
      shopsOpen,
      outdoorAmbientRgb: t < 0.5 ? lerpRgb(NIGHT_OUT, DAWN_OUT, t * 2) : lerpRgb(DAWN_OUT, DAY_OUT, (t - 0.5) * 2),
      indoorAmbientRgb: lerpRgb(NIGHT_IN, DAY_IN, t),
      lightFactor: 0.55 + 0.45 * t,
      clockLabel,
    }
  }
  if (frac >= 7.5 && frac < 18) {
    return {
      phase: 'day',
      shopsOpen,
      outdoorAmbientRgb: DAY_OUT,
      indoorAmbientRgb: DAY_IN,
      lightFactor: 1,
      clockLabel,
    }
  }
  if (frac >= 18 && frac < 20.5) {
    const t = (frac - 18) / 2.5
    return {
      phase: 'dusk',
      shopsOpen,
      outdoorAmbientRgb: t < 0.5 ? lerpRgb(DAY_OUT, DUSK_OUT, t * 2) : lerpRgb(DUSK_OUT, NIGHT_OUT, (t - 0.5) * 2),
      indoorAmbientRgb: lerpRgb(DAY_IN, NIGHT_IN, t),
      lightFactor: 1 - 0.55 * t,
      clockLabel,
    }
  }
  return {
    phase: 'night',
    shopsOpen,
    outdoorAmbientRgb: NIGHT_OUT,
    indoorAmbientRgb: NIGHT_IN,
    lightFactor: 0.45,
    clockLabel,
  }
}

/**
 * 8-direction compass unit vectors matching OpenArcanum isometric rotation 0..7:
 * 0=N (0,-1), 1=NE (1,-1), 2=E (1,0), 3=SE (1,1), 4=S (0,1), 5=SW (-1,1), 6=W (-1,0), 7=NW (-1,-1).
 */
const OCTANT_DIRS: ReadonlyArray<readonly [number, number]> = Object.freeze([
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
])

export function directionOctantBetween(fromX: number, fromY: number, toX: number, toY: number): number {
  const dx = toX - fromX
  const dy = toY - fromY
  if (dx === 0 && dy === 0) return 0
  // atan2 with North (0, -1) = 0 rad clockwise
  const angle = Math.atan2(dx, -dy)
  const normalized = angle < 0 ? angle + Math.PI * 2 : angle
  return Math.round((normalized / (Math.PI * 2)) * 8) % 8
}

/**
 * Matches `OriginalCritterPerception.originalCritterFacesDirection` (0x45EFF0):
 * accepts the 5 forward octants (0, +1, -1, +2, -2 modulo 8 = 180-degree forward hemisphere).
 */
export function isWithinForwardFiveOctants(targetOctant: number, observerRotation: number): boolean {
  const rot = ((Math.trunc(observerRotation) % 8) + 8) % 8
  const dir = ((Math.trunc(targetOctant) % 8) + 8) % 8
  const rel = (dir - rot + 8) % 8
  return rel === 0 || rel === 1 || rel === 7 || rel === 2 || rel === 6
}

export function traceBresenhamLineOfSight(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  isOpaqueTile: (tx: number, ty: number) => boolean,
): {
  readonly clear: boolean
  readonly blockedAt: readonly [number, number] | null
  readonly tiles: ReadonlyArray<readonly [number, number]>
} {
  let x0 = Math.trunc(fromX)
  let y0 = Math.trunc(fromY)
  const x1 = Math.trunc(toX)
  const y1 = Math.trunc(toY)
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  const tiles: Array<readonly [number, number]> = []
  let steps = 0

  while (steps < 256) {
    tiles.push([x0, y0])
    if (x0 !== Math.trunc(fromX) || y0 !== Math.trunc(fromY)) {
      if (isOpaqueTile(x0, y0)) {
        return { clear: false, blockedAt: [x0, y0], tiles }
      }
    }
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      x0 += sx
    }
    if (e2 < dx) {
      err += dx
      y0 += sy
    }
    steps += 1
  }
  if (x0 !== x1 || y0 !== y1) {
    return { clear: false, blockedAt: [x0, y0], tiles }
  }
  return { clear: true, blockedAt: null, tiles }
}

/**
 * Computes the visible tiles inside an NPC's 5-octant forward sight fan + hearing radius ring,
 * clipped by opaque walls and closed portals.
 */
export function computeCritterSightFan(options: {
  readonly originX: number
  readonly originY: number
  readonly rotation: number
  readonly perception: number
  readonly lightFactor?: number
  readonly targetProwlPenalty?: number
  readonly isOpaqueTile: (tx: number, ty: number) => boolean
}): {
  readonly effectiveSightRange: number
  readonly hearingRadius: number
  readonly visibleTiles: ReadonlyArray<readonly [number, number]>
  readonly boundaryVertices: ReadonlyArray<readonly [number, number]>
} {
  const lightMul = options.lightFactor === undefined ? 1 : Math.max(0.35, Math.min(1.2, options.lightFactor))
  const prowlSub = Math.max(0, Math.trunc(options.targetProwlPenalty ?? 0))
  const rawPe = Math.max(1, Math.min(10, Math.round(options.perception * lightMul) - prowlSub))
  const effectiveSightRange = Math.max(1, Math.min(10, rawPe))
  const hearingRadius = Math.max(2, Math.min(12, Math.round(options.perception * 0.85)))

  const ox = Math.trunc(options.originX)
  const oy = Math.trunc(options.originY)
  const visibleTiles: Array<readonly [number, number]> = []

  for (let dy = -effectiveSightRange; dy <= effectiveSightRange; dy++) {
    for (let dx = -effectiveSightRange; dx <= effectiveSightRange; dx++) {
      if (dx === 0 && dy === 0) continue
      const dist = Math.hypot(dx, dy)
      if (dist > effectiveSightRange + 0.25) continue
      const tx = ox + dx
      const ty = oy + dy
      if (tx < 0 || ty < 0) continue
      const oct = directionOctantBetween(ox, oy, tx, ty)
      if (!isWithinForwardFiveOctants(oct, options.rotation)) continue
      const los = traceBresenhamLineOfSight(ox, oy, tx, ty, options.isOpaqueTile)
      if (los.clear) visibleTiles.push([tx, ty])
    }
  }

  // Sample 13 rays across the 180-degree forward fan (-90 deg .. +90 deg) for a smooth polygon outline
  const rot = ((Math.trunc(options.rotation) % 8) + 8) % 8
  const centerAngle = (rot / 8) * Math.PI * 2
  const boundaryVertices: Array<readonly [number, number]> = [[ox, oy]]
  const rayCount = 12
  for (let i = 0; i <= rayCount; i++) {
    const offset = -Math.PI / 2 + (Math.PI * i) / rayCount
    const theta = centerAngle + offset
    const dirX = Math.sin(theta)
    const dirY = -Math.cos(theta)
    let farthestX = ox
    let farthestY = oy
    for (let step = 1; step <= effectiveSightRange; step++) {
      const rx = Math.round(ox + dirX * step)
      const ry = Math.round(oy + dirY * step)
      if (rx < 0 || ry < 0) break
      if (options.isOpaqueTile(rx, ry)) {
        farthestX = rx
        farthestY = ry
        break
      }
      farthestX = rx
      farthestY = ry
    }
    boundaryVertices.push([farthestX, farthestY])
  }

  return {
    effectiveSightRange,
    hearingRadius,
    visibleTiles,
    boundaryVertices,
  }
}

export type ProbeTileState = 'walkable' | 'blocked' | 'unlocked-door' | 'locked-door'

export interface PathLosProbeResult {
  readonly from: readonly [number, number]
  readonly to: readonly [number, number]
  readonly canOpenDoors: boolean
  readonly reachable: boolean
  readonly pathTiles: ReadonlyArray<readonly [number, number]>
  readonly doorTilesUsed: ReadonlyArray<readonly [number, number]>
  readonly pathCost: number
  readonly expandedNodes: number
  readonly losClear: boolean
  readonly losBlockedAt: readonly [number, number] | null
  readonly losTiles: ReadonlyArray<readonly [number, number]>
}

interface AStarHeapNode {
  readonly x: number
  readonly y: number
  readonly g: number
  readonly f: number
}

function heapPush(heap: AStarHeapNode[], node: AStarHeapNode): void {
  heap.push(node)
  let idx = heap.length - 1
  while (idx > 0) {
    const parentIdx = (idx - 1) >> 1
    if (heap[parentIdx]!.f <= heap[idx]!.f) break
    const tmp = heap[parentIdx]!
    heap[parentIdx] = heap[idx]!
    heap[idx] = tmp
    idx = parentIdx
  }
}

function heapPop(heap: AStarHeapNode[]): AStarHeapNode | undefined {
  if (heap.length === 0) return undefined
  const top = heap[0]!
  const last = heap.pop()!
  if (heap.length > 0) {
    heap[0] = last
    let idx = 0
    const len = heap.length
    while (true) {
      const left = (idx << 1) + 1
      const right = left + 1
      let smallest = idx
      if (left < len && heap[left]!.f < heap[smallest]!.f) smallest = left
      if (right < len && heap[right]!.f < heap[smallest]!.f) smallest = right
      if (smallest === idx) break
      const tmp = heap[idx]!
      heap[idx] = heap[smallest]!
      heap[smallest] = tmp
      idx = smallest
    }
  }
  return top
}

/**
 * Bounded 8-way octile A* pathfinder + Bresenham sight-ray probe (max 2,048 nodes, <0.4 ms).
 */
export function probeAStarAndLineOfSight(options: {
  readonly from: readonly [number, number]
  readonly to: readonly [number, number]
  readonly canOpenDoors: boolean
  readonly classifyTile: (tx: number, ty: number) => ProbeTileState
  readonly isOpaqueTile: (tx: number, ty: number) => boolean
  readonly maxExpanded?: number
}): PathLosProbeResult {
  const sx = Number.isFinite(options.from[0]) ? Math.max(0, Math.trunc(options.from[0])) : 0
  const sy = Number.isFinite(options.from[1]) ? Math.max(0, Math.trunc(options.from[1])) : 0
  const gx = Number.isFinite(options.to[0]) ? Math.max(0, Math.trunc(options.to[0])) : 0
  const gy = Number.isFinite(options.to[1]) ? Math.max(0, Math.trunc(options.to[1])) : 0
  const maxExpanded = Math.max(64, Math.min(4096, options.maxExpanded ?? 2048))

  const los = traceBresenhamLineOfSight(sx, sy, gx, gy, options.isOpaqueTile)
  const isImpassable = (st: ProbeTileState): boolean =>
    st === 'blocked' || st === 'locked-door' || (st === 'unlocked-door' && !options.canOpenDoors)

  if (sx === gx && sy === gy) {
    return {
      from: [sx, sy],
      to: [gx, gy],
      canOpenDoors: options.canOpenDoors,
      reachable: true,
      pathTiles: [[sx, sy]],
      doorTilesUsed: [],
      pathCost: 0,
      expandedNodes: 1,
      losClear: los.clear,
      losBlockedAt: los.blockedAt,
      losTiles: los.tiles,
    }
  }

  if (isImpassable(options.classifyTile(gx, gy))) {
    return {
      from: [sx, sy],
      to: [gx, gy],
      canOpenDoors: options.canOpenDoors,
      reachable: false,
      pathTiles: [],
      doorTilesUsed: [],
      pathCost: 0,
      expandedNodes: 0,
      losClear: los.clear,
      losBlockedAt: los.blockedAt,
      losTiles: los.tiles,
    }
  }

  const keyOf = (x: number, y: number) => `${x},${y}`
  const heuristic = (x: number, y: number) => {
    const dx = Math.abs(x - gx)
    const dy = Math.abs(y - gy)
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy)
  }

  const gScore = new Map<string, number>([[keyOf(sx, sy), 0]])
  const parent = new Map<string, readonly [number, number]>()
  const closed = new Set<string>()
  const open: AStarHeapNode[] = [{ x: sx, y: sy, g: 0, f: heuristic(sx, sy) }]

  let expandedNodes = 0
  let found = false

  while (open.length > 0 && expandedNodes < maxExpanded) {
    const cur = heapPop(open)!

    const curKey = keyOf(cur.x, cur.y)
    if (closed.has(curKey)) continue
    closed.add(curKey)
    expandedNodes += 1

    if (cur.x === gx && cur.y === gy) {
      found = true
      break
    }

    for (const [ddx, ddy] of OCTANT_DIRS) {
      const nx = cur.x + ddx
      const ny = cur.y + ddy
      if (nx < 0 || ny < 0) continue
      const nKey = keyOf(nx, ny)
      if (closed.has(nKey)) continue

      const state = options.classifyTile(nx, ny)
      if (isImpassable(state)) continue

      // Prevent diagonal corner cutting through impassable orthogonal neighbors
      if (ddx !== 0 && ddy !== 0) {
        const adj1 = options.classifyTile(cur.x + ddx, cur.y)
        const adj2 = options.classifyTile(cur.x, cur.y + ddy)
        if (isImpassable(adj1) || isImpassable(adj2)) continue
      }

      const stepCost = (ddx !== 0 && ddy !== 0 ? Math.SQRT2 : 1) + (state === 'unlocked-door' ? 0.5 : 0)
      const tentativeG = cur.g + stepCost
      const prevG = gScore.get(nKey)
      if (prevG === undefined || tentativeG < prevG) {
        gScore.set(nKey, tentativeG)
        parent.set(nKey, [cur.x, cur.y])
        heapPush(open, { x: nx, y: ny, g: tentativeG, f: tentativeG + heuristic(nx, ny) })
      }
    }
  }

  const pathTiles: Array<readonly [number, number]> = []
  const doorTilesUsed: Array<readonly [number, number]> = []
  if (found) {
    let cx = gx
    let cy = gy
    while (true) {
      pathTiles.push([cx, cy])
      if (options.classifyTile(cx, cy) === 'unlocked-door') {
        doorTilesUsed.push([cx, cy])
      }
      if (cx === sx && cy === sy) break
      const prev = parent.get(keyOf(cx, cy))
      if (!prev) break
      cx = prev[0]
      cy = prev[1]
    }
    pathTiles.reverse()
    doorTilesUsed.reverse()
  }

  return {
    from: [sx, sy],
    to: [gx, gy],
    canOpenDoors: options.canOpenDoors,
    reachable: found,
    pathTiles,
    doorTilesUsed,
    pathCost: found ? Math.round((gScore.get(keyOf(gx, gy)) ?? 0) * 100) / 100 : 0,
    expandedNodes,
    losClear: los.clear,
    losBlockedAt: los.blockedAt,
    losTiles: los.tiles,
  }
}

export interface NpcAiDecisionExplanation {
  readonly packetId: number
  readonly packetName: string
  readonly headlineIntent: string
  readonly schedulePhase: 'day-work' | 'night-rest' | 'patrol' | 'combat'
  readonly shopsOpen: boolean
  readonly activeStandpoint: readonly [number, number] | null
  readonly hpPercent: number
  readonly fleeThresholdPercent: number
  readonly fleeTriggered: boolean
  readonly kosReactionThreshold: number
  readonly kosTriggered: boolean
  readonly effectiveSightTiles: number
  readonly hearingRadiusTiles: number
  readonly canOpenDoors: boolean
  readonly preferredRangeTiles: number
  readonly chosenAction: string
  readonly reasons: readonly string[]
}

export function explainNpcAiDecision(options: {
  readonly packet: ArcanumAiPacketRecord
  readonly hp: number
  readonly maxHp: number
  readonly perception: number
  readonly reaction: number
  readonly alignment: number
  readonly heroAlignment?: number
  readonly hostile: boolean
  readonly hour: number
  readonly minute?: number
  readonly tile: readonly [number, number]
  readonly standpointDay?: readonly [number, number] | null
  readonly standpointNight?: readonly [number, number] | null
  readonly waypointCount?: number
  readonly hasRangedWeapon?: boolean
  readonly targetDistanceTiles?: number | null
  readonly targetVisible?: boolean
}): NpcAiDecisionExplanation {
  const { packet } = options
  const clock = evaluateWorldClockPhase(options.hour, options.minute ?? 0)
  const hpPercent = options.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((options.hp / options.maxHp) * 100))) : 100
  const effectiveSightTiles = Math.max(1, Math.min(10, Math.round(options.perception * clock.lightFactor)))
  const hearingRadiusTiles = Math.max(2, Math.min(12, Math.round(options.perception * 0.85)))

  const alignGap = Math.abs((options.heroAlignment ?? 0) - options.alignment)
  const kosByReaction = options.reaction < packet.killOnSightWhenHeroReactionBelow
  const kosByAlignment =
    packet.killOnSightWhenAlignmentDifferenceNotMoreThan < 200 &&
    alignGap > packet.killOnSightWhenAlignmentDifferenceNotMoreThan
  const kosTriggered = options.hostile || kosByReaction || kosByAlignment
  const fleeTriggered = packet.fleeWhenHealthBelowPercent > 0 && hpPercent <= packet.fleeWhenHealthBelowPercent

  const isDaySchedule = options.hour >= 6 && options.hour < 20
  const activeStandpoint = isDaySchedule
    ? (options.standpointDay ?? options.tile)
    : (options.standpointNight ?? options.standpointDay ?? options.tile)

  const reasons: string[] = []
  let schedulePhase: NpcAiDecisionExplanation['schedulePhase'] = 'day-work'
  let chosenAction = 'idle'
  let headlineIntent = 'Idle · Day Standpoint'

  if (kosTriggered && (options.targetVisible ?? true)) {
    schedulePhase = 'combat'
    if (options.hostile) reasons.push('Marked hostile in live encounter state.')
    if (kosByReaction) {
      reasons.push(`Reaction (${options.reaction}) < D11 KOS threshold (${packet.killOnSightWhenHeroReactionBelow}).`)
    }
    if (kosByAlignment) {
      reasons.push(
        `Alignment gap (${alignGap}) > D12 tolerance (${packet.killOnSightWhenAlignmentDifferenceNotMoreThan}).`,
      )
    }

    const dist = options.targetDistanceTiles ?? 4
    if (fleeTriggered) {
      chosenAction = 'flee'
      headlineIntent = `Fleeing (${hpPercent}% <= D1 ${packet.fleeWhenHealthBelowPercent}%)`
      reasons.push(
        `HP ${hpPercent}% <= D1 flee threshold (${packet.fleeWhenHealthBelowPercent}%) -> retreating ${packet.fleeDistance} tiles (D5).`,
      )
    } else if (hpPercent <= 55 && packet.chanceOfCastingHealingSpellInCombat >= 40) {
      chosenAction = 'cast-heal'
      headlineIntent = `Combat Heal (D15 ${packet.chanceOfCastingHealingSpellInCombat}%)`
      reasons.push(
        `Wounded at ${hpPercent}% HP with high D15 heal priority (${packet.chanceOfCastingHealingSpellInCombat}%).`,
      )
    } else if (packet.chanceOfCastingDefensiveSpell >= 45 && dist <= 8) {
      chosenAction = 'cast-defensive'
      headlineIntent = `Defensive Cast (D14 ${packet.chanceOfCastingDefensiveSpell}%)`
      reasons.push(
        `High D14 defensive spell weight (${packet.chanceOfCastingDefensiveSpell}%) within ${Math.round(dist)} tiles.`,
      )
    } else if (
      (packet.minimumDistanceInCombat > 1 || options.hasRangedWeapon) &&
      dist <= Math.max(packet.minimumDistanceInCombat, 8) &&
      dist > 1.5
    ) {
      chosenAction = 'attack-ranged'
      headlineIntent = `Ranged Attack (D16 ${packet.minimumDistanceInCombat}t)`
      reasons.push(
        `Target at ${Math.round(dist * 10) / 10}t within preferred range D16 (${packet.minimumDistanceInCombat}t).`,
      )
    } else if (dist <= 1.6) {
      chosenAction = 'attack-melee'
      headlineIntent = 'Melee Strike'
      reasons.push('Target adjacent (<= 1.5 tiles) -> executing melee strike.')
    } else {
      chosenAction = 'approach'
      headlineIntent = `Approaching (${Math.round(dist)}t${packet.canOpenDoors ? ', doors OK' : ''})`
      reasons.push(
        `Closing distance (${Math.round(dist * 10) / 10}t -> D16 ${packet.minimumDistanceInCombat}t); D17 canOpenDoors=${packet.canOpenDoors}.`,
      )
    }
  } else if ((options.waypointCount ?? 0) > 0 && isDaySchedule) {
    schedulePhase = 'patrol'
    chosenAction = 'patrol'
    headlineIntent = `Patrolling (${options.waypointCount} waypoints)`
    reasons.push(`Peaceful (${clock.clockLabel}); cycling ${options.waypointCount} authored patrol waypoints.`)
  } else if (!isDaySchedule) {
    schedulePhase = 'night-rest'
    chosenAction = 'sleep-standpoint'
    headlineIntent = packet.category === 'merchant' ? 'Shop Closed · Night Rest' : 'Night Standpoint / Rest'
    reasons.push(
      `Night schedule (${clock.clockLabel}, 20:00–06:00); holding night standpoint [${activeStandpoint[0]}, ${activeStandpoint[1]}].`,
    )
  } else {
    schedulePhase = 'day-work'
    chosenAction = 'day-standpoint'
    headlineIntent =
      packet.category === 'merchant' ? (clock.shopsOpen ? 'Shop Open (07:00–20:00)' : 'Shop Closed') : 'Day Standpoint'
    reasons.push(
      `Day schedule (${clock.clockLabel}); effective sight ${effectiveSightTiles}t (light ${Math.round(clock.lightFactor * 100)}%), hearing ${hearingRadiusTiles}t.`,
    )
  }

  return {
    packetId: packet.id,
    packetName: packet.name,
    headlineIntent,
    schedulePhase,
    shopsOpen: clock.shopsOpen,
    activeStandpoint,
    hpPercent,
    fleeThresholdPercent: packet.fleeWhenHealthBelowPercent,
    fleeTriggered,
    kosReactionThreshold: packet.killOnSightWhenHeroReactionBelow,
    kosTriggered,
    effectiveSightTiles,
    hearingRadiusTiles,
    canOpenDoors: packet.canOpenDoors,
    preferredRangeTiles: packet.minimumDistanceInCombat,
    chosenAction,
    reasons,
  }
}
