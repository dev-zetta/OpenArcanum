// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Oracle-validated Arcanum 1.0.7.4 Sleep / Pass-Time, Constitution Heal Rate,
 * Encumbrance Overland Travel, Transit Regeneration, and Conveyance Teleport rules:
 *
 * - Ghidra 12.1.4 evidence (`Arcanum.exe` SHA-256 `a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`):
 *   - `sleep_ui_create` (`0x0057b4f0`): `DAT_006834b0 == 0` renders 8 `sleepUI.mes`
 *     options (`0..7`, Sleep mode including "Rest Until Healed"); `DAT_006834b0 != 0`
 *     shifts `sleepUI.mes` by `+12` (`0xc`) and renders 7 Pass-Time options omitting
 *     "Until Healed" on unsafe urban streets without a rented inn room.
 *   - `ordinary_heal` (`0x004b58c0`): subtracts bounded HP/Fatigue damage, clears
 *     unconsciousness when fatigue rises above 0, and prohibits resurrecting dead actors.
 *   - `wmap_load_worldmap_info` (`0x00560aa0`) & `wmap_ui_create` (`0x00560fa0`):
 *     gates World Map travel (`0x25d` message on disallowed interior/warded maps) and
 *     computes sector-grid travel distance (`__alldiv(..., 0x40)`).
 * - Wine 11.0 live Oracle `Arcanum.exe 1.0.7.4` captures (`2026-12-24-travel-sleep-audit`):
 *   - `20261224T105626312356Z-travel-sleep-pickchar.png`: `CN: 8 -> Heal Rate: 3`,
 *     `Poison Recovery: 8`, `ST: 5 -> Carry Weight: 2500` (`500 * ST`).
 *   - `20261224T105841753025Z-travel-sleep-ui-open.png`: Sleep hourglass button (`588, 22`)
 *     blocks opening while active NPC dialogue or combat is open.
 */

import { getActiveModdableRules } from '@openarcanum/agate/browser'

export type OracleRestOptionKind =
  | '1-hour'
  | '2-hours'
  | '4-hours'
  | '8-hours'
  | 'until-morning'
  | 'until-evening'
  | 'until-healed'

export type OracleTravelTerrain = 'road' | 'plains' | 'forest' | 'mountains'
export type OracleTravelTransitMode = 'overland' | 'train' | 'ship' | 'teleport'
export type OracleEncumbranceBand =
  | 'none'
  | 'light'
  | 'moderate'
  | 'medium'
  | 'significant'
  | 'heavy'
  | 'severe'
  | 'overloaded'

/**
 * Authentic Arcanum Constitution -> Derived Heal Rate table (`CN 8 => 3`, `CN 20 => 10`).
 */
export function computeOracleConstitutionHealRate(constitution: number): number {
  const cn = Math.max(1, Math.trunc(Number.isFinite(constitution) ? constitution : 8))
  if (cn <= 1) return 0
  if (cn <= 3) return 1
  if (cn <= 6) return 2
  if (cn <= 9) return 3
  if (cn <= 12) return 4
  if (cn <= 15) return 5
  if (cn <= 18) return 6
  if (cn === 19) return 8
  return 10 + (cn - 20) * 2
}

const FORBIDDEN_SLEEP_MAP_REGEX =
  /\b(bmc|pschuyler|bates mansion|bates tunnel|void|crematorium|caladon.*prison|dernholm.*pit|haunted castle|dredge|sewer|lair of the bogaroth|kerghan)\b/i

export function isOracleForbiddenSleepMap(mapId?: string | null): boolean {
  const m = (mapId ?? '').trim()
  return m.length > 0 && m !== 'Arcanum1-024-fixed' && FORBIDDEN_SLEEP_MAP_REGEX.test(m)
}

/**
 * Determines whether the current area/map uses urban Pass-Time mode (`DAT_006834b0 = 1`)
 * rather than wilderness/inn Sleep mode (`DAT_006834b0 = 0`), reading from `overland_locations.json`.
 */
export function isOraclePassTimeUrbanZone(options: {
  readonly locationId?: string | null
  readonly mapId?: string | null
  readonly hasInnBed?: boolean
}): boolean {
  if (options.hasInnBed) return false
  if (isOracleForbiddenSleepMap(options.mapId)) return true
  const loc = (options.locationId ?? '').trim().toLowerCase()
  return getActiveModdableRules().urbanPassTimeLocationIds.has(loc)
}

/**
 * Returns the authentic `sleep_ui_create` (`0x0057b4f0`) menu rows:
 * 8 options in Sleep mode (`DAT_006834b0 == 0`), or 7 options in Pass-Time mode
 * (`DAT_006834b0 != 0`, omitting "Rest Until Healed").
 */
export function getOracleSleepMenuOptions(passTimeOnly: boolean): ReadonlyArray<readonly [string, string]> {
  if (passTimeOnly) {
    return [
      ['1-hour', 'Pass Time: 1 Hour'],
      ['2-hours', 'Pass Time: 2 Hours'],
      ['4-hours', 'Pass Time: 4 Hours'],
      ['8-hours', 'Pass Time: 8 Hours'],
      ['until-morning', 'Pass Time Until Morning'],
      ['until-evening', 'Pass Time Until Evening'],
      ['cancel', 'Cancel'],
    ]
  }
  return [
    ['1-hour', 'Sleep 1 Hour'],
    ['2-hours', 'Sleep 2 Hours'],
    ['4-hours', 'Sleep 4 Hours'],
    ['8-hours', 'Sleep 8 Hours'],
    ['until-morning', 'Sleep Until Morning'],
    ['until-evening', 'Sleep Until Evening'],
    ['until-healed', 'Sleep Until Healed'],
    ['cancel', 'Cancel'],
  ]
}

export interface OracleRestEvaluation {
  readonly allowed: boolean
  readonly passTimeMode: boolean
  readonly hoursToAdvance: number
  readonly hpHealed: number
  readonly fatigueHealed: number
  readonly hourlyHpRate: number
  readonly hourlyFatigueRate: number
  readonly reason?: string
}

export function evaluateOracleRestExecution(options: {
  readonly kind: OracleRestOptionKind
  readonly currentHour: number
  readonly currentHp: number
  readonly maxHp: number
  readonly currentFatigue: number
  readonly maxFatigue: number
  readonly constitution: number
  readonly healSkillRanks?: number
  readonly hasInnBed?: boolean
  readonly passTimeOnly?: boolean
  readonly isPoisoned?: boolean
  readonly inCombat?: boolean
  readonly inDialogue?: boolean
  readonly nearbyHostileName?: string | null
  readonly forbiddenSleepDungeon?: boolean
}): OracleRestEvaluation {
  const passTimeMode = Boolean(options.passTimeOnly && !options.hasInnBed)
  if (options.inCombat) {
    return {
      allowed: false,
      passTimeMode,
      hoursToAdvance: 0,
      hpHealed: 0,
      fatigueHealed: 0,
      hourlyHpRate: 0,
      hourlyFatigueRate: 0,
      reason: 'Cannot rest or pass time during active combat!',
    }
  }
  if (options.inDialogue) {
    return {
      allowed: false,
      passTimeMode,
      hoursToAdvance: 0,
      hpHealed: 0,
      fatigueHealed: 0,
      hourlyHpRate: 0,
      hourlyFatigueRate: 0,
      reason: 'Cannot rest while engaged in conversation!',
    }
  }
  if (options.nearbyHostileName) {
    return {
      allowed: false,
      passTimeMode,
      hoursToAdvance: 0,
      hpHealed: 0,
      fatigueHealed: 0,
      hourlyHpRate: 0,
      hourlyFatigueRate: 0,
      reason: `Cannot rest while hostile creatures (${options.nearbyHostileName}) are nearby!`,
    }
  }

  const missingHp = Math.max(0, Math.round(options.maxHp - options.currentHp))
  const missingFatigue = Math.max(0, Math.round(options.maxFatigue - options.currentFatigue))
  const healRate = computeOracleConstitutionHealRate(options.constitution)
  const bedMult = options.hasInnBed ? 2 : 1
  const skillBonus = Math.max(0, Math.trunc(options.healSkillRanks ?? 0)) * 2
  const hourlyHpRate =
    passTimeMode || options.isPoisoned ? 0 : Math.max(0, healRate * bedMult + (healRate > 0 ? skillBonus : 0))
  const hourlyFatigueRate = Math.max(4, (Math.max(1, healRate) * 3 + 4) * bedMult)

  if (options.kind === 'until-healed') {
    if (options.forbiddenSleepDungeon) {
      return {
        allowed: false,
        passTimeMode: true,
        hoursToAdvance: 0,
        hpHealed: 0,
        fatigueHealed: 0,
        hourlyHpRate: 0,
        hourlyFatigueRate,
        reason: 'You cannot sleep in this dangerous dungeon — leave the dungeon or pass time cautiously!',
      }
    }
    if (passTimeMode && missingHp > 0) {
      return {
        allowed: false,
        passTimeMode: true,
        hoursToAdvance: 0,
        hpHealed: 0,
        fatigueHealed: 0,
        hourlyHpRate: 0,
        hourlyFatigueRate,
        reason: 'Cannot sleep until healed on city streets — rent an inn bed or camp outside town!',
      }
    }
    if (options.isPoisoned && missingHp > 0) {
      return {
        allowed: false,
        passTimeMode,
        hoursToAdvance: 0,
        hpHealed: 0,
        fatigueHealed: 0,
        hourlyHpRate: 0,
        hourlyFatigueRate,
        reason: 'Cannot sleep until healed while poisoned — cure poison first!',
      }
    }
    if (hourlyHpRate <= 0 && missingHp > 0) {
      return {
        allowed: false,
        passTimeMode,
        hoursToAdvance: 0,
        hpHealed: 0,
        fatigueHealed: 0,
        hourlyHpRate: 0,
        hourlyFatigueRate,
        reason: 'Constitution 1 prevents natural rest healing — use magic, salves, or a healer!',
      }
    }
    const hpHours = missingHp > 0 ? Math.ceil(missingHp / Math.max(1, hourlyHpRate)) : 0
    const ftHours = missingFatigue > 0 ? Math.ceil(missingFatigue / Math.max(1, hourlyFatigueRate)) : 0
    const hoursToAdvance = Math.max(1, Math.min(72, Math.max(hpHours, ftHours)))
    return {
      allowed: true,
      passTimeMode,
      hoursToAdvance,
      hpHealed: missingHp,
      fatigueHealed: missingFatigue,
      hourlyHpRate,
      hourlyFatigueRate,
    }
  }

  const curHour = ((Math.trunc(options.currentHour) % 24) + 24) % 24
  let hoursToAdvance = 1
  switch (options.kind) {
    case '1-hour':
      hoursToAdvance = 1
      break
    case '2-hours':
      hoursToAdvance = 2
      break
    case '4-hours':
      hoursToAdvance = 4
      break
    case '8-hours':
      hoursToAdvance = 8
      break
    case 'until-morning':
      hoursToAdvance = curHour < 6 ? 6 - curHour : 24 - curHour + 6
      break
    case 'until-evening':
      hoursToAdvance = curHour < 18 ? 18 - curHour : 24 - curHour + 18
      break
  }
  const hpHealed = Math.min(missingHp, hourlyHpRate * hoursToAdvance)
  const fatigueHealed = Math.min(missingFatigue, hourlyFatigueRate * hoursToAdvance)
  return {
    allowed: true,
    passTimeMode,
    hoursToAdvance,
    hpHealed,
    fatigueHealed,
    hourlyHpRate,
    hourlyFatigueRate,
  }
}

export function classifyOracleEncumbranceBand(carriedStone: number, capacityStone: number): OracleEncumbranceBand {
  const cap = Math.max(1, capacityStone)
  const weight = Math.max(0, carriedStone)
  if (weight > cap) return 'overloaded'
  const ratio = weight / cap
  if (ratio < 0.15) return 'none'
  if (ratio < 0.3) return 'light'
  if (ratio < 0.45) return 'moderate'
  if (ratio < 0.6) return 'medium'
  if (ratio < 0.75) return 'significant'
  if (ratio < 0.9) return 'heavy'
  return 'severe'
}

const ENCUMBRANCE_SPEED_MULTIPLIER: Readonly<Record<OracleEncumbranceBand, number>> = {
  none: 1.0,
  light: 0.9,
  moderate: 0.8,
  medium: 0.7,
  significant: 0.55,
  heavy: 0.4,
  severe: 0.25,
  overloaded: 0,
}

const TERRAIN_TIME_MULTIPLIER: Readonly<Record<OracleTravelTerrain, number>> = {
  road: 0.8,
  plains: 1.0,
  forest: 1.35,
  mountains: 1.75,
}

export interface OracleOverlandTravelEvaluation {
  readonly allowed: boolean
  readonly code?: 'TOO_HEAVY' | 'TELEPORT_WARDED' | 'INSUFFICIENT_FATIGUE'
  readonly reason?: string
  readonly encumbranceBand: OracleEncumbranceBand
  readonly speedMultiplier: number
  readonly travelHours: number
  readonly fatigueCost: number
  readonly encounterChancePct: number
  readonly hpRecovered: number
  readonly fatigueRecovered: number
}

export function evaluateOracleOverlandTravel(options: {
  readonly mode: OracleTravelTransitMode
  readonly rawTileDistance: number
  readonly terrain?: OracleTravelTerrain
  readonly carriedStone?: number
  readonly capacityStone?: number
  readonly currentMapId?: string | null
  readonly currentFatigue?: number
  readonly constitution?: number
  readonly healSkillRanks?: number
  readonly isPoisoned?: boolean
  readonly fixedTransitHours?: number
}): OracleOverlandTravelEvaluation {
  const band = classifyOracleEncumbranceBand(options.carriedStone ?? 0, options.capacityStone ?? 4000)
  const speedMult = ENCUMBRANCE_SPEED_MULTIPLIER[band]
  const healRate = computeOracleConstitutionHealRate(options.constitution ?? 8)
  const skillBonus = Math.max(0, Math.trunc(options.healSkillRanks ?? 0))

  if (options.mode === 'teleport') {
    const mapId = (options.currentMapId ?? '').trim()
    if (getActiveModdableRules().teleportWardedMapIds.has(mapId)) {
      return {
        allowed: false,
        code: 'TELEPORT_WARDED',
        reason: `Conveyance Teleport is blocked by ancient dimensional wards in ${mapId}!`,
        encumbranceBand: band,
        speedMultiplier: 1,
        travelHours: 0,
        fatigueCost: 0,
        encounterChancePct: 0,
        hpRecovered: 0,
        fatigueRecovered: 0,
      }
    }
    const curFt = options.currentFatigue ?? 50
    if (curFt < 50) {
      return {
        allowed: false,
        code: 'INSUFFICIENT_FATIGUE',
        reason: `Teleport requires 50 Fatigue (currently ${curFt}).`,
        encumbranceBand: band,
        speedMultiplier: 1,
        travelHours: 0,
        fatigueCost: 50,
        encounterChancePct: 0,
        hpRecovered: 0,
        fatigueRecovered: 0,
      }
    }
    return {
      allowed: true,
      encumbranceBand: band,
      speedMultiplier: 1,
      travelHours: 0,
      fatigueCost: 50,
      encounterChancePct: 0,
      hpRecovered: 0,
      fatigueRecovered: 0,
    }
  }

  if (options.mode === 'overland' && band === 'overloaded') {
    return {
      allowed: false,
      code: 'TOO_HEAVY',
      reason: 'You are too heavily encumbered to travel across the World Map!',
      encumbranceBand: band,
      speedMultiplier: 0,
      travelHours: 0,
      fatigueCost: 0,
      encounterChancePct: 0,
      hpRecovered: 0,
      fatigueRecovered: 0,
    }
  }

  const terrain = options.terrain ?? 'plains'
  const terrainMult = TERRAIN_TIME_MULTIPLIER[terrain]
  let travelHours: number
  if (options.mode === 'train' || options.mode === 'ship') {
    travelHours = Math.max(1, Math.round(options.fixedTransitHours ?? 12))
  } else {
    const baseHours = Math.max(4, Math.round(Math.max(0, options.rawTileDistance) / 850) || 6)
    travelHours = Math.max(2, Math.min(168, Math.round((baseHours * terrainMult) / Math.max(0.25, speedMult))))
  }

  const comfortMult = options.mode === 'ship' ? 2.0 : options.mode === 'train' ? 1.5 : 0.5
  const hpRecovered =
    options.isPoisoned || healRate <= 0
      ? 0
      : Math.max(0, Math.floor((healRate + skillBonus) * comfortMult * travelHours))
  const fatigueRecovered = Math.max(0, Math.floor((Math.max(1, healRate) * 3 + 2) * comfortMult * travelHours))
  const encounterChancePct =
    options.mode !== 'overland'
      ? 0
      : Math.min(65, Math.round((terrain === 'road' ? 6 : terrain === 'plains' ? 14 : terrain === 'forest' ? 22 : 28) * Math.max(1, travelHours / 12)))

  return {
    allowed: true,
    encumbranceBand: band,
    speedMultiplier: speedMult,
    travelHours,
    fatigueCost: 0,
    encounterChancePct,
    hpRecovered,
    fatigueRecovered,
  }
}
