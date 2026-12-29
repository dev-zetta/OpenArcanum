// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Wave M4: Server-Authoritative Enhanced Gameplay Rules (`ServerRulesetPolicy`-Gated).
 *
 * Covers:
 *  - Programmable Follower Gambit Matrices (Dragon Age / FFXII priority rules)
 *  - Enhanced Tech Batch Yields, Aptitude + INT Device Damage Scaling & Construct/Trap Pack-Up
 *  - Active Martial Maneuvers (`disarm`, `pommel-daze`, `suppressing-shot`)
 *  - Singleplayer RTWP Tactical Slow-Mo (`0.5x`) & Configurable Auto-Pause Triggers
 *  - Lore-Friendly Gypsy / University Character Respec Point Refund Math
 *
 * Every function degrades 100% to strict Arcanum 1.0.7.4 behavior when the corresponding
 * `ServerRulesetPolicy` flag is `false` (`rulesPreset: 'vanilla-1074'`).
 */
import type { ServerRulesetPolicy } from '../character/MultiplayerPvpRules'

export type FollowerGambitCondition =
  | 'ally-downed'
  | 'ally-hp-below-30'
  | 'ally-hp-below-50'
  | 'self-fatigue-below-25'
  | 'target-high-tech'
  | 'always'

export type FollowerGambitAction =
  | 'resurrect-ally'
  | 'cast-heal-or-salve'
  | 'conserve-mana-and-charges'
  | 'hold-ranged-stance'
  | 'focus-hero-target'
  | 'melee-charge'

export type FollowerGambitPresetId =
  | 'healer-conservative'
  | 'focus-hero-target'
  | 'ranged-hold'
  | 'aggressive-melee'

export interface FollowerGambitSlot {
  readonly id: string
  readonly enabled: boolean
  readonly condition: FollowerGambitCondition
  readonly action: FollowerGambitAction
}

export const FOLLOWER_GAMBIT_PRESETS: Readonly<Record<FollowerGambitPresetId, readonly FollowerGambitSlot[]>> =
  Object.freeze({
    'healer-conservative': Object.freeze<FollowerGambitSlot[]>([
      { id: 'g1', enabled: true, condition: 'ally-downed', action: 'resurrect-ally' },
      { id: 'g2', enabled: true, condition: 'ally-hp-below-50', action: 'cast-heal-or-salve' },
      { id: 'g3', enabled: true, condition: 'self-fatigue-below-25', action: 'conserve-mana-and-charges' },
      { id: 'g4', enabled: true, condition: 'always', action: 'focus-hero-target' },
    ]),
    'focus-hero-target': Object.freeze<FollowerGambitSlot[]>([
      { id: 'g1', enabled: true, condition: 'ally-downed', action: 'resurrect-ally' },
      { id: 'g2', enabled: true, condition: 'ally-hp-below-30', action: 'cast-heal-or-salve' },
      { id: 'g3', enabled: true, condition: 'always', action: 'focus-hero-target' },
    ]),
    'ranged-hold': Object.freeze<FollowerGambitSlot[]>([
      { id: 'g1', enabled: true, condition: 'ally-hp-below-30', action: 'cast-heal-or-salve' },
      { id: 'g2', enabled: true, condition: 'self-fatigue-below-25', action: 'conserve-mana-and-charges' },
      { id: 'g3', enabled: true, condition: 'always', action: 'hold-ranged-stance' },
    ]),
    'aggressive-melee': Object.freeze<FollowerGambitSlot[]>([
      { id: 'g1', enabled: true, condition: 'always', action: 'melee-charge' },
    ]),
  })

export function formatFollowerGambitPresetLabel(preset: FollowerGambitPresetId): string {
  switch (preset) {
    case 'healer-conservative':
      return 'Healer (<50% HP)'
    case 'focus-hero-target':
      return 'Focus Hero Target'
    case 'ranged-hold':
      return 'Hold Ranged Line'
    case 'aggressive-melee':
      return 'Aggressive Melee'
  }
}

export interface FollowerGambitEvalContext {
  readonly targetDowned: boolean
  readonly targetHpPct: number
  readonly selfFatigue: number
  readonly selfMaxFatigue?: number
  readonly targetTechAptitude: number
  readonly canResurrect: boolean
  readonly canHeal: boolean
}

export function evaluateFollowerGambitDecision(
  gambits: readonly FollowerGambitSlot[],
  ctx: FollowerGambitEvalContext,
  ruleset?: Pick<ServerRulesetPolicy, 'followerGambits'> | null,
): { readonly matchedSlotId: string | null; readonly action: FollowerGambitAction } {
  if (ruleset && !ruleset.followerGambits) {
    // Vanilla 1.0.7.4 fallback: heal aggressively below 60% HP regardless of mana reserve
    if (ctx.targetDowned && ctx.canResurrect) return { matchedSlotId: null, action: 'resurrect-ally' }
    if (!ctx.targetDowned && ctx.targetHpPct < 60 && ctx.canHeal) {
      return { matchedSlotId: null, action: 'cast-heal-or-salve' }
    }
    return { matchedSlotId: null, action: 'melee-charge' }
  }

  const maxFt = Math.max(20, ctx.selfMaxFatigue ?? 100)
  const selfFtPct = (ctx.selfFatigue / maxFt) * 100

  for (const slot of gambits) {
    if (!slot.enabled) continue
    let condMet = false
    switch (slot.condition) {
      case 'ally-downed':
        condMet = ctx.targetDowned && ctx.canResurrect
        break
      case 'ally-hp-below-30':
        condMet = !ctx.targetDowned && ctx.targetHpPct < 30 && ctx.canHeal
        break
      case 'ally-hp-below-50':
        condMet = !ctx.targetDowned && ctx.targetHpPct < 50 && ctx.canHeal
        break
      case 'self-fatigue-below-25':
        condMet = selfFtPct < 25
        break
      case 'target-high-tech':
        condMet = ctx.targetTechAptitude <= -50
        break
      case 'always':
        condMet = true
        break
    }
    if (condMet) {
      return { matchedSlotId: slot.id, action: slot.action }
    }
  }
  return { matchedSlotId: null, action: 'focus-hero-target' }
}

const AMMO_OR_FUEL_SCHEMATIC_RE = /\b(bullets?|charges?|fuel|arrows?|bolts?|shells?|cartridges?)\b/i

/**
 * Scales crafted ammunition / charge / fuel schematic yields under `Enhanced Balance`
 * (`2x` base Tech yield, `3x` for Master Technologists at `<= -60` Aptitude).
 */
function safeTrunc(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.trunc(value) : fallback
}

export function computeEnhancedCraftedBatchQuantity(
  baseQuantity: number,
  schematicIdOrName: string,
  creatorAptitude: number,
  ruleset?: Pick<ServerRulesetPolicy, 'enhancedTechScaling'> | null,
): number {
  const safeBase = Math.max(1, safeTrunc(baseQuantity, 1))
  if (!ruleset?.enhancedTechScaling) return safeBase
  if (!AMMO_OR_FUEL_SCHEMATIC_RE.test(schematicIdOrName)) return safeBase
  const apt = safeTrunc(creatorAptitude, 0)
  const mult = apt <= -60 ? 3 : 2
  return safeBase * mult
}

/**
 * Scales Technological Explosive, Electrical, and Mechanical device / trap damage
 * with the creator's Tech Aptitude (`-100..0`) and Intelligence (`> 10`) under `Enhanced Balance`.
 */
export function computeEnhancedTechDeviceDamage(
  baseDamage: number,
  creatorAptitude: number,
  intelligence: number,
  ruleset?: Pick<ServerRulesetPolicy, 'enhancedTechScaling'> | null,
): number {
  const safeBase = Math.max(1, Number.isFinite(baseDamage) ? Math.round(baseDamage) : 1)
  if (!ruleset?.enhancedTechScaling) return safeBase
  const techDepth = Math.max(0, Math.min(100, -safeTrunc(creatorAptitude, 0)))
  const intBonus = Math.max(0, Math.min(12, safeTrunc(intelligence, 8) - 10))
  const scale = 1 + (techDepth / 100) * 0.75 + intBonus * 0.04
  return Math.max(safeBase, Math.round(safeBase * scale))
}

export function canPackUpDeployedConstructOrTrap(
  kind: 'trap' | 'automaton' | 'arachnid' | 'undead' | 'demon' | 'elemental' | 'nature',
  hpRatio: number,
  ruleset?: Pick<ServerRulesetPolicy, 'enhancedTechScaling'> | null,
): boolean {
  if (!ruleset?.enhancedTechScaling) return false
  if (kind !== 'trap' && kind !== 'automaton' && kind !== 'arachnid') return false
  return hpRatio >= 0.25
}

export type MartialManeuverKind = 'disarm' | 'pommel-daze' | 'suppressing-shot'

export interface MartialManeuverResult {
  readonly allowed: boolean
  readonly hit: boolean
  readonly damageDealt: number
  readonly apCost: number
  readonly fatigueDamage: number
  readonly statusInflicted: 'disarmed' | 'dazed' | 'suppressed' | null
  readonly summary: string
}

export function evaluateActiveMartialManeuver(input: {
  readonly maneuver: MartialManeuverKind
  readonly combatRanks: number
  readonly attackerDexterity: number
  readonly targetLevel: number
  readonly baseWeaponDamage: number
  readonly roll0to99: number
  readonly ruleset?: Pick<ServerRulesetPolicy, 'enhancedTechScaling'> | null
}): MartialManeuverResult {
  if (input.ruleset && !input.ruleset.enhancedTechScaling) {
    return {
      allowed: false,
      hit: false,
      damageDealt: 0,
      apCost: 0,
      fatigueDamage: 0,
      statusInflicted: null,
      summary: 'Active martial maneuvers require the Enhanced ruleset.',
    }
  }
  const ranks = Math.max(0, Math.min(5, safeTrunc(input.combatRanks, 0)))
  const dx = Math.max(1, Math.min(25, safeTrunc(input.attackerDexterity, 8)))
  const lv = Math.max(1, Math.min(50, safeTrunc(input.targetLevel, 1)))
  const baseDmg = Math.max(1, Number.isFinite(input.baseWeaponDamage) ? input.baseWeaponDamage : 8)
  const apCost = input.maneuver === 'disarm' ? 4 : 3
  const hitThreshold = Math.max(20, Math.min(92, Math.round(45 + ranks * 10 + (dx - 10) * 2 - lv * 0.8)))
  const normRoll = ((safeTrunc(input.roll0to99, 50) % 100) + 100) % 100
  const hit = normRoll < hitThreshold
  if (!hit) {
    return {
      allowed: true,
      hit: false,
      damageDealt: 0,
      apCost,
      fatigueDamage: 0,
      statusInflicted: null,
      summary: `${input.maneuver} missed (${hitThreshold}% chance).`,
    }
  }
  if (input.maneuver === 'disarm') {
    const dmg = Math.max(1, Math.round(baseDmg * 0.55))
    return {
      allowed: true,
      hit: true,
      damageDealt: dmg,
      apCost,
      fatigueDamage: 4,
      statusInflicted: 'disarmed',
      summary: `Disarming strike! Dealt ${dmg} dmg and knocked target off-balance (-25% attack).`,
    }
  }
  if (input.maneuver === 'pommel-daze') {
    const dmg = Math.max(1, Math.round(baseDmg * 0.65))
    return {
      allowed: true,
      hit: true,
      damageDealt: dmg,
      apCost,
      fatigueDamage: 14,
      statusInflicted: 'dazed',
      summary: `Pommel Daze! Dealt ${dmg} HP + 14 Fatigue stun.`,
    }
  }
  const dmg = Math.max(1, Math.round(baseDmg * 0.75))
  return {
    allowed: true,
    hit: true,
    damageDealt: dmg,
    apCost,
    fatigueDamage: 6,
    statusInflicted: 'suppressed',
    summary: `Suppressing Shot! Dealt ${dmg} dmg and pinned target movement.`,
  }
}

export type AutoPauseTriggerKind =
  | 'enemy-spotted'
  | 'follower-critical-hp'
  | 'weapon-damaged'
  | 'ammo-depleted'
  | 'trap-spotted'

export interface AutoPauseConfig {
  readonly enemySpotted: boolean
  readonly followerCriticalHp: boolean
  readonly weaponDamaged: boolean
  readonly ammoDepleted: boolean
  readonly trapSpotted: boolean
}

export const DEFAULT_AUTO_PAUSE_CONFIG: AutoPauseConfig = Object.freeze({
  enemySpotted: false,
  followerCriticalHp: true,
  weaponDamaged: true,
  ammoDepleted: false,
  trapSpotted: true,
})

export function evaluateAutoPauseTrigger(
  trigger: AutoPauseTriggerKind,
  config: AutoPauseConfig,
  isMultiplayer: boolean,
  ruleset?: Pick<ServerRulesetPolicy, 'tacticalSlowMoAndAutoPause'> | null,
): boolean {
  if (isMultiplayer) return false
  if (ruleset && !ruleset.tacticalSlowMoAndAutoPause) return false
  switch (trigger) {
    case 'enemy-spotted':
      return config.enemySpotted
    case 'follower-critical-hp':
      return config.followerCriticalHp
    case 'weapon-damaged':
      return config.weaponDamaged
    case 'ammo-depleted':
      return config.ammoDepleted
    case 'trap-spotted':
      return config.trapSpotted
  }
}

export function computeCharacterRespecCostGold(level: number, priorRespecs = 0): number {
  const safeLv = Math.max(1, Math.min(50, safeTrunc(level, 1)))
  const safePrior = Math.max(0, Math.min(10, safeTrunc(priorRespecs, 0)))
  return safeLv <= 1 ? 0 : Math.round(safeLv * 120 * (1 + safePrior * 0.5))
}

/**
 * Total cumulative Character Points granted by Arcanum's level 1..50 progression:
 * 5 starting CP + 1 CP per level-up + 1 bonus CP every 5th level (5, 10, 15..50).
 */
export function computeTotalEarnedCharacterPointsForLevel(level: number): number {
  const lv = Math.max(1, Math.min(50, safeTrunc(level, 1)))
  const levelUps = lv - 1
  const fifthBonuses = Math.floor(lv / 5)
  return 5 + levelUps + fifthBonuses
}
