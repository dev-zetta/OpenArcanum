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
  readonly statDeltas: Readonly<Partial<Record<'strength' | 'constitution' | 'dexterity' | 'beauty' | 'intelligence' | 'willpower' | 'perception' | 'charisma', number>>>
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
export function computeConsumableAptitudeMultiplier(
  origin: 'tech' | 'magick' | 'neutral',
  aptitude: number,
): number {
  const apt = Math.max(-100, Math.min(100, Math.round(aptitude)))
  if (origin === 'neutral') return 1
  if (origin === 'tech') {
    // High Magickal Aptitude (> 0) reduces Tech salve/therapeutic effectiveness down to 20% at +100 MA
    return apt > 0 ? Math.max(0.2, Number((1 - apt * 0.008).toFixed(2))) : 1
  }
  // High Tech Aptitude (< 0) reduces Magick potion effectiveness down to 20% at -100 TA
  return apt < 0 ? Math.max(0.2, Number((1 - Math.abs(apt) * 0.008).toFixed(2))) : 1
}

export function resolveOracleConsumableEffect(
  label: string,
  aptitude: number,
): ConsumableEffectResolution {
  const l = label.toLowerCase().trim()

  if (/wonder drug|miracle cure|panacea/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const hp = Math.max(10, Math.round(80 * mult))
    const ft = Math.max(10, Math.round(80 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: hp,
      fatigueRestore: ft,
      curePoison: true,
      cureInjuries: true,
      aptitudeMultiplier: mult,
      timedBuff: null,
      summary: `Used ${label} (+${hp} HP, +${ft} FT, poison & injuries cured)!`,
    }
  }

  if (/healing salve/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const hp = Math.max(4, Math.round(20 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: hp,
      fatigueRestore: 0,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: null,
      summary: `Applied ${label} (+${hp} HP${mult < 1 ? `, ${Math.round(mult * 100)}% tech efficacy` : ''}).`,
    }
  }

  if (/fatigue restorer|fatigue limiter/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const ft = Math.max(5, Math.round(26 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: ft,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: null,
      summary: `Used ${label} (+${ft} Fatigue${mult < 1 ? `, ${Math.round(mult * 100)}% tech efficacy` : ''}).`,
    }
  }

  if (/revitalizer/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const bonus = Math.max(1, Math.round(2 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 10,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: 'Revitalizer',
        source: 'therapeutic',
        durationMs: 60000,
        statDeltas: { strength: bonus, constitution: bonus, dexterity: bonus, beauty: bonus },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Injected ${label} (+${bonus} ST/CN/DX/BE for 60s)!`,
    }
  }

  if (/energizer/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const bonus = Math.max(1, Math.round(2 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 10,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: 'Energizer',
        source: 'therapeutic',
        durationMs: 60000,
        statDeltas: { intelligence: bonus, willpower: bonus, perception: bonus, charisma: bonus },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Injected ${label} (+${bonus} IN/WP/PE/CH for 60s)!`,
    }
  }

  if (/muscle maker|potion of strength/i.test(l)) {
    const isTech = /muscle maker/i.test(l)
    const mult = computeConsumableAptitudeMultiplier(isTech ? 'tech' : 'magick', aptitude)
    const bonus = Math.max(1, Math.round(4 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 0,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: label,
        source: isTech ? 'therapeutic' : 'potion',
        durationMs: 60000,
        statDeltas: isTech ? { strength: bonus, intelligence: -2 } : { strength: bonus },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Used ${label} (+${bonus} ST${isTech ? ', -2 IN' : ''} for 60s)!`,
    }
  }

  if (/brain builder|intellect/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const bonus = Math.max(1, Math.round(4 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 0,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: label,
        source: 'therapeutic',
        durationMs: 60000,
        statDeltas: { intelligence: bonus, strength: -2 },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Used ${label} (+${bonus} IN, -2 ST for 60s)!`,
    }
  }

  if (/haste|reflex|quickness/i.test(l)) {
    const isTech = /tonic|reflex|quickness/i.test(l)
    const mult = computeConsumableAptitudeMultiplier(isTech ? 'tech' : 'magick', aptitude)
    const spd = Math.max(2, Math.round(5 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 8,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: label,
        source: isTech ? 'therapeutic' : 'potion',
        durationMs: 45000,
        statDeltas: { dexterity: Math.max(1, Math.round(2 * mult)) },
        speedBonus: spd,
        acBonus: 4,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Drank ${label} (+${spd} Speed, +DX for 45s)!`,
    }
  }

  if (/awareness|perception/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('magick', aptitude)
    const bonus = Math.max(1, Math.round(3 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: 0,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: label,
        source: 'potion',
        durationMs: 60000,
        statDeltas: { perception: bonus },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Drank ${label} (+${bonus} PE for 60s)!`,
    }
  }

  if (/fortifier/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('tech', aptitude)
    const dr = Math.max(5, Math.round(20 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 10,
      fatigueRestore: 10,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: {
        name: label,
        source: 'therapeutic',
        durationMs: 60000,
        statDeltas: {},
        speedBonus: 0,
        acBonus: 10,
        drBonus: dr,
        mrBonus: 0,
      },
      summary: `Used ${label} (+10 AC, +${dr}% DR for 60s)!`,
    }
  }

  if (/\bwine\b|\bbrandy\b|\bale\b|\bwhiskey\b|\bliquor\b/i.test(l)) {
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 2,
      fatigueRestore: -4,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: 1,
      timedBuff: {
        name: 'Tipsy (' + label + ')',
        source: 'alcohol',
        durationMs: 30000,
        statDeltas: { strength: 1, intelligence: -1 },
        speedBonus: 0,
        acBonus: 0,
        drBonus: 0,
        mrBonus: 0,
      },
      summary: `Drank ${label} (+1 ST, -1 IN, -4 FT for 30s).`,
    }
  }

  if (/fatigue|mana|blue potion/i.test(l) && /potion|elixir|tonic/i.test(l)) {
    const mult = computeConsumableAptitudeMultiplier('magick', aptitude)
    const ft = Math.max(6, Math.round(30 * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: 0,
      fatigueRestore: ft,
      curePoison: false,
      cureInjuries: false,
      aptitudeMultiplier: mult,
      timedBuff: null,
      summary: `Drank ${label} (+${ft} Fatigue${mult < 1 ? `, ${Math.round(mult * 100)}% magick efficacy` : ''}).`,
    }
  }

  if (/heal|potion|elixir/i.test(l)) {
    const isGreater = /greater|major/i.test(l)
    const mult = computeConsumableAptitudeMultiplier('magick', aptitude)
    const hp = Math.max(5, Math.round((isGreater ? 48 : 24) * mult))
    return {
      recognized: true,
      consumeOne: true,
      hpRestore: hp,
      fatigueRestore: 0,
      curePoison: /poison|halt|cure/i.test(l),
      cureInjuries: isGreater,
      aptitudeMultiplier: mult,
      timedBuff: null,
      summary: `Drank ${label} (+${hp} HP${mult < 1 ? `, ${Math.round(mult * 100)}% magick efficacy` : ''}).`,
    }
  }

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
