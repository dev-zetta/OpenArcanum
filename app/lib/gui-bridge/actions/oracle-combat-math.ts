// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-Validated Arcanum 1.0.7.4 Combat & Magick/Technology Aptitude Math.
 *
 * Implements the exact Ghidra-verified `Arcanum.exe` arithmetic:
 *  - `0x4C6333`: Melee & Dodge effectiveness with MAX_SKILL[DX] cap and IN>=20 +10 bonus
 *  - `0x465F70`: `item_weapon_damage` Strength damage bonus and 2x/3x pre-Strength cap
 *  - `0x4B6860`: 5-channel damage resistance (Normal, Fire, Electrical, Poison, Magic) + 3/4 Fatigue DR
 *  - `0x4B0740` / `0x4614A0`: Magick/Technology Aptitude scaling & opposing-discipline critical failure
 */

import { createLiveRecordProxy, getActiveExtendedRules } from '@openarcanum/agate/moddable-rules'

const trunc = (v: number): number => Math.trunc(v) || 0
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function oracleStrengthDamageBonus(strength: number): number {
  const st = clamp(Math.trunc(strength), 1, 20)
  const raw = st < 10 ? trunc((st - 10) / 2) : st - 10
  return clamp(raw * (st >= 20 ? 2 : 1), -50, 50)
}

export function oracleMeleeEffectiveness(skillRanks: number, dexterity: number, intelligence: number): number {
  const dx = clamp(Math.trunc(dexterity), 1, 20)
  const maxByDx = getActiveExtendedRules().levelProgression.maxSkillByDexterity
  const capped = Math.min(Math.max(0, Math.trunc(skillRanks)), maxByDx[dx - 1] ?? 20)
  return 5 * capped + 25 + (intelligence >= 20 ? 10 : 0)
}

export function oracleDodgeEffectiveness(dodgeRanks: number, dexterity: number, intelligence: number): number {
  const dx = clamp(Math.trunc(dexterity), 1, 20)
  const maxByDx = getActiveExtendedRules().levelProgression.maxSkillByDexterity
  const capped = Math.min(Math.max(0, Math.trunc(dodgeRanks)), maxByDx[dx - 1] ?? 20)
  return Math.min(95, 2 * capped + (intelligence >= 20 ? 10 : 0))
}

export function oracleCriticalHitChance(effectiveness: number): number {
  return Math.max(1, trunc(effectiveness / 20))
}

export function oracleCriticalMissChance(effectiveness: number): number {
  return Math.max(2, trunc((100 - effectiveness) / 7))
}

export function oracleArmorClassDifficulty(effectiveness: number, armorClass: number): number {
  return trunc((effectiveness * trunc(armorClass / 2)) / 100)
}

export function oracleMeleeDamageRange(
  baseMin: number,
  baseMax: number,
  strengthBonus: number,
  unarmed: boolean,
): readonly [number, number] {
  const cap = (unarmed ? 2 : 3) * Math.max(1, baseMax)
  const adjust = (v: number) => clamp(v <= 0 || v + strengthBonus > 0 ? v + strengthBonus : 1, 0, cap)
  return [adjust(baseMin), Math.max(adjust(baseMin), adjust(baseMax))]
}

export function oracleResistedDamage(damage: number, resistancePercent: number, isFatigue = false): number {
  if (damage <= 0) return 0
  const clampedRes = clamp(Math.trunc(resistancePercent), -100, 95)
  const effRes = isFatigue ? trunc((clampedRes * 3) / 4) : clampedRes
  return Math.max(0, damage - trunc((effRes * damage) / 100))
}

export function oracleItemEffectivenessPercent(complexity: number, aptitude: number): number {
  if (complexity === 0) return 100
  const power = trunc((complexity + Math.trunc(aptitude)) / 2)
  const clampedPower = complexity < 0 ? clamp(power, complexity, 0) : clamp(power, 0, complexity)
  return trunc((clampedPower * 100) / complexity)
}

export function oracleTechMalfunctionChance(aptitude: number): number {
  const a = clamp(Math.trunc(aptitude), -100, 100)
  return a > 10 ? Math.min(85, Math.floor((a - 10) * 0.9)) : 0
}

export type OracleDamageChannel = 'normal' | 'fire' | 'electrical' | 'poison' | 'magick'

export interface OracleResistanceProfile {
  readonly damage?: number
  readonly normal?: number
  readonly fire?: number
  readonly electrical?: number
  readonly poison?: number
  readonly magic?: number
  readonly magick?: number
}

export function inferWeaponDamageChannel(weaponLabel: string | null | undefined): OracleDamageChannel {
  const l = (weaponLabel ?? '').toLowerCase()
  if (/pyrotechnic|flamethrower|molotov|incendiary|\bfire\b|\bflame\b|explosive\s*grenade|dynamite/.test(l)) {
    return 'fire'
  }
  if (/shocking|tesla|charged|lightning|electro/.test(l)) {
    return 'electrical'
  }
  if (/envenomed|venom|poison|corrosive|acid/.test(l)) {
    return 'poison'
  }
  if (/spectral|phantasmal/.test(l)) {
    return 'magick'
  }
  return 'normal'
}

export function inferSpellDamageChannel(college: string, spellName: string): OracleDamageChannel {
  const c = college.toLowerCase()
  const n = spellName.toLowerCase()
  if (c === 'fire' || /fire|hellgate/.test(n)) return 'fire'
  if (/jolt|lightning/.test(n)) return 'electrical'
  if (/poison|plague/.test(n)) return 'poison'
  if (/stone throw/.test(n)) return 'normal'
  return 'magick'
}

export function resolveTargetChannelResistance(
  channel: OracleDamageChannel,
  profile?: OracleResistanceProfile | null,
  fallbackNormal = 0,
): number {
  if (!profile) return channel === 'normal' ? clamp(Math.trunc(fallbackNormal), -100, 95) : 0
  const raw =
    channel === 'fire'
      ? (profile.fire ?? 0)
      : channel === 'electrical'
        ? (profile.electrical ?? 0)
        : channel === 'poison'
          ? (profile.poison ?? 0)
          : channel === 'magick'
            ? (profile.magick ?? profile.magic ?? 0)
            : (profile.normal ?? profile.damage ?? fallbackNormal)
  return clamp(Math.trunc(raw), -100, 95)
}

/** Moddable `data/rules/level_progression.json` (`critterKillXpByLevel`) level -> kill XP table (levels 0..50). */
export const ORACLE_XP_CRITTER_BY_LEVEL: Readonly<Record<number, number>> = createLiveRecordProxy(
  () => getActiveExtendedRules().levelProgression.critterKillXpByLevel,
)

export function computeOracleCritterKillXp(
  targetLevel = 1,
  archiveCritterXpByLevel?: Readonly<Record<number, number>> | null,
): number {
  const clamped = clamp(Math.trunc(Number.isFinite(targetLevel) ? targetLevel : 1), 0, 50)
  const fromArchive = archiveCritterXpByLevel?.[clamped]
  if (typeof fromArchive === 'number' && Number.isFinite(fromArchive) && fromArchive > 0) {
    return Math.round(fromArchive)
  }
  return ORACLE_XP_CRITTER_BY_LEVEL[clamped] ?? 160
}

export function isAttackWithinWeaponReach(
  distanceTiles: number,
  maxRangeTiles: number,
  isRanged: boolean,
): { readonly reachable: boolean; readonly maxAllowedTiles: number } {
  const maxAllowedTiles = isRanged ? Math.max(3, maxRangeTiles + 1.5) : Math.max(2.6, maxRangeTiles + 1.15)
  return {
    reachable: Number.isFinite(distanceTiles) && distanceTiles <= maxAllowedTiles,
    maxAllowedTiles: Number(maxAllowedTiles.toFixed(2)),
  }
}

export function computeOraclePerHitXp(damageDealt: number, targetLevel = 1): number {
  if (!Number.isFinite(damageDealt) || damageDealt <= 0) return 0
  const lvlScale = Math.max(1, Math.min(50, Math.trunc(targetLevel || 1)))
  return Math.max(1, Math.round(damageDealt * (0.5 + lvlScale * 0.25)))
}

export function oracleSpellFizzleChance(aptitude: number, spellTier = 1): number {
  const a = clamp(Math.trunc(aptitude), -100, 100)
  if (a >= -10) return 0
  const tierBonus = Math.max(0, Math.min(4, Math.trunc(spellTier) - 1)) * 4
  return Math.min(90, Math.floor((-a - 10) * 0.9) + tierBonus)
}

export interface OracleAttackInput {
  readonly baseMinDamage: number
  readonly baseMaxDamage: number
  readonly baseFatigueDamage: number
  readonly isRanged: boolean
  readonly isTechWeapon: boolean
  readonly isUnarmed: boolean
  readonly isMagickalWeapon: boolean
  readonly attackerSkillRanks: number
  readonly attackerStrength: number
  readonly attackerDexterity: number
  readonly attackerIntelligence: number
  readonly attackerAptitude: number
  readonly targetArmorClass: number
  readonly targetNormalResistance: number
  readonly targetDodgeRanks: number
  readonly targetDexterity: number
  readonly calledShotZone: 'none' | 'head' | 'arms' | 'legs'
  readonly roll0to99?: number
}

export interface OracleAttackResult {
  readonly hit: boolean
  readonly criticalTier: 'critical-hit' | 'critical-miss' | 'normal'
  readonly techBackfire: boolean
  readonly toHitChance: number
  readonly finalDamage: number
  readonly finalFatigueDamage: number
  readonly resistedAmount: number
  readonly strengthBonus: number
}

export function computeOracleAttackResolution(input: OracleAttackInput): OracleAttackResult {
  const eff = oracleMeleeEffectiveness(input.attackerSkillRanks, input.attackerDexterity, input.attackerIntelligence)
  const dodgeEff = oracleDodgeEffectiveness(input.targetDodgeRanks, input.targetDexterity, 8)
  const acDiff = oracleArmorClassDifficulty(eff, input.targetArmorClass)
  const calledPenalty =
    input.calledShotZone === 'head' ? 25 : input.calledShotZone === 'arms' || input.calledShotZone === 'legs' ? 15 : 0
  const toHitChance = clamp(eff - dodgeEff - acDiff - calledPenalty, 5, 95)

  const critHitPct = oracleCriticalHitChance(eff)
  const techMalfunction = input.isTechWeapon ? oracleTechMalfunctionChance(input.attackerAptitude) : 0
  const baseCritMissPct = oracleCriticalMissChance(eff)
  const totalCritMissPct = Math.min(90, baseCritMissPct + techMalfunction)

  const roll =
    input.roll0to99 !== undefined ? clamp(Math.trunc(input.roll0to99), 0, 99) : Math.floor(Math.random() * 100)

  // Tech malfunction / critical miss check
  if (roll >= 100 - totalCritMissPct) {
    const techBackfire = techMalfunction > 0 && roll < 100 - baseCritMissPct
    return {
      hit: false,
      criticalTier: 'critical-miss',
      techBackfire,
      toHitChance,
      finalDamage: 0,
      finalFatigueDamage: 0,
      resistedAmount: 0,
      strengthBonus: 0,
    }
  }

  // Ordinary miss check
  if (roll >= toHitChance) {
    return {
      hit: false,
      criticalTier: 'normal',
      techBackfire: false,
      toHitChance,
      finalDamage: 0,
      finalFatigueDamage: 0,
      resistedAmount: 0,
      strengthBonus: 0,
    }
  }

  const isCrit = roll < critHitPct
  const strBonus = input.isRanged ? 0 : oracleStrengthDamageBonus(input.attackerStrength)
  const [minD, maxD] = input.isRanged
    ? ([input.baseMinDamage, input.baseMaxDamage] as const)
    : oracleMeleeDamageRange(input.baseMinDamage, input.baseMaxDamage, strBonus, input.isUnarmed)
  let rawDmg = minD + Math.floor(Math.random() * (Math.max(0, maxD - minD) + 1))

  // Magickal weapon power scales with wielder aptitude (`0x4614A0`)
  if (input.isMagickalWeapon) {
    const pct = oracleItemEffectivenessPercent(100, input.attackerAptitude)
    rawDmg = Math.max(1, trunc((rawDmg * Math.max(50, pct)) / 100))
  }
  if (isCrit) {
    rawDmg = Math.round(rawDmg * 2)
  }

  const finalDamage = oracleResistedDamage(rawDmg, input.targetNormalResistance, false)
  const finalFatigueDamage = oracleResistedDamage(
    isCrit ? Math.round(input.baseFatigueDamage * 1.5) : input.baseFatigueDamage,
    input.targetNormalResistance,
    true,
  )
  return {
    hit: true,
    criticalTier: isCrit ? 'critical-hit' : 'normal',
    techBackfire: false,
    toHitChance,
    finalDamage: Math.max(1, finalDamage),
    finalFatigueDamage,
    resistedAmount: Math.max(0, rawDmg - finalDamage),
    strengthBonus: strBonus,
  }
}

export interface OracleSpellInput {
  readonly baseDamage: number
  readonly casterAptitude: number
  readonly targetMagicResistance: number
  readonly targetChannelResistance?: number
  readonly spellTier?: number
  readonly targetAptitude?: number
  readonly roll0to99?: number
}

export interface OracleSpellResult {
  readonly fizzled: boolean
  readonly fizzleChance: number
  readonly effectiveMagicResistance: number
  readonly finalDamage: number
  readonly maScalePercent: number
}

export function computeOracleSpellResolution(input: OracleSpellInput): OracleSpellResult {
  const fizzleChance = oracleSpellFizzleChance(input.casterAptitude, input.spellTier ?? 1)
  const roll =
    input.roll0to99 !== undefined ? clamp(Math.trunc(input.roll0to99), 0, 99) : Math.floor(Math.random() * 100)
  if (fizzleChance > 0 && roll < fizzleChance) {
    return {
      fizzled: true,
      fizzleChance,
      effectiveMagicResistance: 0,
      finalDamage: 0,
      maScalePercent: 0,
    }
  }
  // Magickal Aptitude scales spell power from 50% (neutral/tech) up to 100% (+100 MA)
  const maScalePercent = Math.max(50, oracleItemEffectivenessPercent(100, input.casterAptitude))
  const scaled = Math.max(1, trunc((input.baseDamage * maScalePercent) / 100))
  const techTargetMr =
    (input.targetAptitude ?? 0) < 0 ? Math.min(95, Math.abs(Math.trunc(input.targetAptitude ?? 0))) : 0
  const baseRes =
    typeof input.targetChannelResistance === 'number' ? input.targetChannelResistance : input.targetMagicResistance
  const effectiveMagicResistance = Math.min(95, Math.max(baseRes, techTargetMr))
  const finalDamage = oracleResistedDamage(scaled, effectiveMagicResistance, false)
  return {
    fizzled: false,
    fizzleChance,
    effectiveMagicResistance,
    finalDamage,
    maScalePercent,
  }
}

export interface OracleDefenseOptions {
  readonly playerArmorClass?: number
  readonly enemyAttackEffectiveness?: number
}

export interface OracleDefenseResult {
  readonly dodged: boolean
  readonly outcome: 'dodged' | 'missed-ac' | 'hit'
  readonly dodgeChance: number
  readonly toHitChance: number
  readonly finalDamage: number
  readonly armorMitigated: number
}

export function computeOraclePlayerDefense(
  rawEnemyDamage: number,
  playerArmorResistance: number,
  playerDodgeRanks: number,
  playerDexterity: number,
  playerIntelligence: number,
  roll0to99?: number,
  options?: OracleDefenseOptions,
): OracleDefenseResult {
  const dodgeChance = oracleDodgeEffectiveness(playerDodgeRanks, playerDexterity, playerIntelligence)
  const roll = roll0to99 !== undefined ? clamp(Math.trunc(roll0to99), 0, 99) : Math.floor(Math.random() * 100)
  if (options === undefined) {
    if (dodgeChance > 0 && roll < dodgeChance) {
      return {
        dodged: true,
        outcome: 'dodged',
        dodgeChance,
        toHitChance: Math.max(5, 100 - dodgeChance),
        finalDamage: 0,
        armorMitigated: rawEnemyDamage,
      }
    }
    const finalDamage = Math.max(1, oracleResistedDamage(rawEnemyDamage, playerArmorResistance, false))
    return {
      dodged: false,
      outcome: 'hit',
      dodgeChance,
      toHitChance: Math.max(5, 100 - dodgeChance),
      finalDamage,
      armorMitigated: Math.max(0, rawEnemyDamage - finalDamage),
    }
  }

  // Authentic Arcanum.exe 0x43D880 + 0x4C6333 hit resolution:
  // Enemy attack effectiveness is reduced by both Player Dodge effectiveness AND Armor Class difficulty.
  const enemyEff = clamp(Math.trunc(options.enemyAttackEffectiveness ?? 60), 5, 195)
  const playerAc = clamp(Math.trunc(options.playerArmorClass ?? 0), 0, 95)
  const acPenalty = oracleArmorClassDifficulty(enemyEff, playerAc)
  const toHitChance = clamp(enemyEff - dodgeChance - acPenalty, 5, 95)
  if (roll >= toHitChance) {
    const isDodge = dodgeChance > 0 && roll < toHitChance + dodgeChance
    return {
      dodged: true,
      outcome: isDodge ? 'dodged' : 'missed-ac',
      dodgeChance,
      toHitChance,
      finalDamage: 0,
      armorMitigated: rawEnemyDamage,
    }
  }
  const finalDamage = Math.max(1, oracleResistedDamage(rawEnemyDamage, playerArmorResistance, false))
  return {
    dodged: false,
    outcome: 'hit',
    dodgeChance,
    toHitChance,
    finalDamage,
    armorMitigated: Math.max(0, rawEnemyDamage - finalDamage),
  }
}
