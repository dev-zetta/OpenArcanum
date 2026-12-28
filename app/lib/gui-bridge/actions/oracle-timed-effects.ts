// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Consumable, Therapeutic & Maintained Spell Stat Effects:
 * - Tech remedies (`Healing Salve`, `Fatigue Restorer`, Therapeutics) lose efficacy on high
 *   Magickal Aptitude characters, whereas Magickal potions (`Heal Lesser/Greater`, `Haste Potion`)
 *   lose efficacy on high Technological Aptitude characters.
 * - Therapeutics (`Revitalizer`, `Energizer`, `Muscle Maker`, `Brain Builder`, `Quickness`,
 *   `Liquid of Awareness`, `Fortifier`, `Wonder Drug`) and Alcohol (`Wine`, `Brandy`) apply
 *   real timed attribute, Speed, AC, and Resistance modifiers.
 * - Maintained Elemental & Protection spells (`Strength of Earth` +4 ST, `Agility of Fire` +4 DX,
 *   `Purity of Water` +4 BE, `Vitality of Air` +4 CN, `Shield of Protection` +10 AC/+20 DR,
 *   `Hasten` +5 Speed, `Resist Magic` +30 MR) stack per active instance.
 */

export interface TimedGameplayBuff {
  readonly id: string
  readonly name: string
  readonly source: 'potion' | 'therapeutic' | 'alcohol' | 'spell'
  readonly durationMs: number
  readonly expiresAtMs: number
  readonly statDeltas: Readonly<
    Partial<
      Record<
        'strength' | 'constitution' | 'dexterity' | 'beauty' | 'intelligence' | 'willpower' | 'perception' | 'charisma',
        number
      >
    >
  >
  readonly speedBonus: number
  readonly acBonus: number
  readonly drBonus: number
  readonly mrBonus: number
}

export interface ConsumableEffectResolution {
  readonly recognized: boolean
  readonly consumeOne: boolean
  readonly hpRestore: number
  readonly fatigueRestore: number
  readonly curePoison: boolean
  readonly cureInjuries: boolean
  readonly aptitudeMultiplier: number
  readonly timedBuff: Omit<TimedGameplayBuff, 'id' | 'expiresAtMs'> | null
  readonly summary: string
}

/**
 * Computes Tech vs Magick consumable efficacy multiplier from character Aptitude (-100 Tech .. +100 Magick).
 */
export function computeConsumableAptitudeMultiplier(origin: 'tech' | 'magick' | 'neutral', aptitude: number): number {
  const apt = Math.max(-100, Math.min(100, Math.round(aptitude)))
  if (origin === 'neutral') return 1
  if (origin === 'tech') {
    // High Magickal Aptitude (> 0) reduces Tech salve/therapeutic effectiveness down to 20% at +100 MA
    return apt > 0 ? Math.max(0.2, Number((1 - apt * 0.008).toFixed(2))) : 1
  }
  // High Tech Aptitude (< 0) reduces Magick potion effectiveness down to 20% at -100 TA
  return apt < 0 ? Math.max(0.2, Number((1 - Math.abs(apt) * 0.008).toFixed(2))) : 1
}

import { matchConsumableRecord } from '@openarcanum/agate/moddable-rules'

export function resolveOracleConsumableEffect(label: string, aptitude: number): ConsumableEffectResolution {
  const lower = label.toLowerCase().trim()
  const rec = matchConsumableRecord(label)
  if (!rec) {
    return {
      recognized: false,
      consumeOne: false,
      hpRestore: 0,
      fatigueRestore: 0,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: 1,
      timedBuff: null,
      summary: '',
    }
  }

  const mult = computeConsumableAptitudeMultiplier(rec.origin, aptitude)
  const hpRestore =
    rec.baseHpRestore === 0
      ? 0
      : rec.flatHp
        ? rec.baseHpRestore
        : Math.max(rec.minHpRestore, Math.round(rec.baseHpRestore * mult))
  const fatigueRestore =
    rec.baseFatigueRestore === 0
      ? 0
      : rec.flatFatigue
        ? rec.baseFatigueRestore
        : Math.max(rec.minFatigueRestore, Math.round(rec.baseFatigueRestore * mult))
  const curePoison =
    rec.curePoison || (rec.curePoisonIfTokens ? rec.curePoisonIfTokens.some(t => lower.includes(t)) : false)

  let timedBuff: Omit<TimedGameplayBuff, 'id' | 'expiresAtMs'> | null = null
  if (rec.timedBuff) {
    const tb = rec.timedBuff
    const statDeltas: Record<string, number> = { ...tb.fixedStatDeltas }
    if (tb.scaledStatKeys.length > 0 && tb.scaledStatBase !== 0) {
      const scaledBonus = Math.max(tb.scaledStatMin, Math.round(tb.scaledStatBase * mult))
      for (const k of tb.scaledStatKeys) {
        statDeltas[k] = (statDeltas[k] ?? 0) + scaledBonus
      }
    }
    const speedBonus =
      tb.scaledSpeedBase !== undefined
        ? Math.max(tb.scaledSpeedMin ?? 0, Math.round(tb.scaledSpeedBase * mult))
        : tb.speedBonus
    const drBonus =
      tb.scaledDrBase !== undefined ? Math.max(tb.scaledDrMin ?? 0, Math.round(tb.scaledDrBase * mult)) : tb.drBonus
    timedBuff = {
      name: tb.source === 'alcohol' ? `Tipsy (${label})` : tb.useItemLabel ? label : tb.name,
      source: tb.source,
      durationMs: tb.durationMs,
      statDeltas,
      speedBonus,
      acBonus: tb.acBonus,
      drBonus,
      mrBonus: tb.mrBonus,
    }
  }

  const parts: string[] = []
  if (hpRestore !== 0) parts.push(`${hpRestore > 0 ? '+' : ''}${hpRestore} HP`)
  if (fatigueRestore !== 0) parts.push(`${fatigueRestore > 0 ? '+' : ''}${fatigueRestore} FT`)
  if (curePoison) parts.push('poison cured')
  if (rec.cureInjuries) parts.push('injuries cured')
  if (timedBuff) {
    for (const [k, v] of Object.entries(timedBuff.statDeltas)) {
      if (v) parts.push(`${v > 0 ? '+' : ''}${v} ${k.slice(0, 2).toUpperCase()}`)
    }
    if (timedBuff.speedBonus) parts.push(`+${timedBuff.speedBonus} Speed`)
    if (timedBuff.acBonus) parts.push(`+${timedBuff.acBonus} AC`)
    if (timedBuff.drBonus) parts.push(`+${timedBuff.drBonus}% DR`)
    parts.push(`for ${Math.round(timedBuff.durationMs / 1000)}s`)
  }
  const effNote = mult < 1 && rec.origin !== 'neutral' ? ` (${Math.round(mult * 100)}% ${rec.origin} efficacy)` : ''

  return {
    recognized: true,
    consumeOne: true,
    hpRestore,
    fatigueRestore,
    curePoison,
    cureInjuries: rec.cureInjuries,
    aptitudeMultiplier: mult,
    timedBuff,
    summary: `Used ${label} (${parts.join(', ')})${effNote}!`,
  }
}

/**
 * Aggregates live stat, Speed, AC, DR, and MR modifiers from active timed buffs AND maintained spells.
 */
export function aggregateActiveEffectModifiers(
  timedBuffs: readonly TimedGameplayBuff[],
  maintainedSpellNames: readonly string[],
  nowMs: number,
): {
  readonly activeBuffs: readonly TimedGameplayBuff[]
  readonly statDeltas: Record<string, number>
  readonly speedBonus: number
  readonly acBonus: number
  readonly drBonus: number
  readonly mrBonus: number
} {
  const activeBuffs = timedBuffs.filter(b => b.expiresAtMs > nowMs)
  const statDeltas: Record<string, number> = {}
  let speedBonus = 0
  let acBonus = 0
  let drBonus = 0
  let mrBonus = 0

  const addStat = (k: string, v: number) => {
    statDeltas[k] = (statDeltas[k] ?? 0) + v
  }

  for (const buff of activeBuffs) {
    for (const [k, v] of Object.entries(buff.statDeltas)) {
      if (typeof v === 'number' && v !== 0) addStat(k, v)
    }
    speedBonus += buff.speedBonus
    acBonus += buff.acBonus
    drBonus += buff.drBonus
    mrBonus += buff.mrBonus
  }

  // Original Arcanum 1.0.7.4 Maintained Spells stack per active instance!
  for (const rawName of maintainedSpellNames) {
    const n = rawName.toLowerCase()
    if (n.includes('strength of earth')) addStat('strength', 4)
    else if (n.includes('agility of fire')) addStat('dexterity', 4)
    else if (n.includes('purity of water')) addStat('beauty', 4)
    else if (n.includes('vitality of air')) addStat('constitution', 4)
    else if (n.includes('shield of protection')) {
      acBonus += 10
      drBonus += 20
    } else if (n.includes('hasten') || n.includes('tempus fugit')) {
      speedBonus += 5
    } else if (n.includes('resist magic') || n.includes('dweomer shield')) {
      mrBonus += 30
    }
  }

  return { activeBuffs, statDeltas, speedBonus, acBonus, drBonus, mrBonus }
}
