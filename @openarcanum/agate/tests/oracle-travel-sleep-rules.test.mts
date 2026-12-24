// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  classifyOracleEncumbranceBand,
  computeOracleConstitutionHealRate,
  evaluateOracleOverlandTravel,
  evaluateOracleRestExecution,
  getOracleSleepMenuOptions,
  isOraclePassTimeUrbanZone,
} from '../../../app/lib/gui-bridge/actions/oracle-travel-sleep-rules.ts'

test('Oracle Constitution -> Heal Rate table matches Arcanum.exe 1.0.7.4 (CN 8 = 3, CN 20 = 10)', () => {
  assert.equal(computeOracleConstitutionHealRate(1), 0)
  assert.equal(computeOracleConstitutionHealRate(3), 1)
  assert.equal(computeOracleConstitutionHealRate(6), 2)
  assert.equal(computeOracleConstitutionHealRate(8), 3)
  assert.equal(computeOracleConstitutionHealRate(12), 4)
  assert.equal(computeOracleConstitutionHealRate(15), 5)
  assert.equal(computeOracleConstitutionHealRate(18), 6)
  assert.equal(computeOracleConstitutionHealRate(19), 8)
  assert.equal(computeOracleConstitutionHealRate(20), 10)
  assert.equal(computeOracleConstitutionHealRate(22), 14)
})

test('Oracle sleep_ui_create (0x0057b4f0) switches between 8-option Sleep and 7-option urban Pass Time menus', () => {
  assert.equal(isOraclePassTimeUrbanZone({ locationId: 'loc:tarant', hasInnBed: false }), true)
  assert.equal(isOraclePassTimeUrbanZone({ locationId: 'loc:tarant', hasInnBed: true }), false)
  assert.equal(isOraclePassTimeUrbanZone({ locationId: 'loc:shrouded-hills', hasInnBed: false }), false)

  const sleepRows = getOracleSleepMenuOptions(false)
  const passTimeRows = getOracleSleepMenuOptions(true)
  assert.equal(sleepRows.length, 8)
  assert.equal(sleepRows.some(([k]) => k === 'until-healed'), true)
  assert.equal(passTimeRows.length, 7)
  assert.equal(passTimeRows.some(([k]) => k === 'until-healed'), false)
})

test('Oracle rest execution gates combat/dialogue/hostiles/poison and scales hourly HP by Constitution & Inn Bed', () => {
  const blockedDialogue = evaluateOracleRestExecution({
    kind: '1-hour',
    currentHour: 12,
    currentHp: 10,
    maxHp: 40,
    currentFatigue: 10,
    maxFatigue: 30,
    constitution: 8,
    inDialogue: true,
  })
  assert.equal(blockedDialogue.allowed, false)

  // 1-hour camp nap at CN 8 (Heal Rate 3) heals 3 HP (partial, not instant 100%)
  const oneHourCamp = evaluateOracleRestExecution({
    kind: '1-hour',
    currentHour: 14,
    currentHp: 10,
    maxHp: 40,
    currentFatigue: 10,
    maxFatigue: 30,
    constitution: 8,
  })
  assert.equal(oneHourCamp.allowed, true)
  assert.equal(oneHourCamp.hoursToAdvance, 1)
  assert.equal(oneHourCamp.hpHealed, 3)

  // 1-hour Inn Bed rest doubles heal rate (6 HP/hr at CN 8)
  const oneHourInn = evaluateOracleRestExecution({
    kind: '1-hour',
    currentHour: 14,
    currentHp: 10,
    maxHp: 40,
    currentFatigue: 10,
    maxFatigue: 30,
    constitution: 8,
    hasInnBed: true,
  })
  assert.equal(oneHourInn.hpHealed, 6)

  // Until-healed computes exact hours (30 missing HP / 3 HP/hr = 10 hours)
  const untilHealed = evaluateOracleRestExecution({
    kind: 'until-healed',
    currentHour: 20,
    currentHp: 10,
    maxHp: 40,
    currentFatigue: 25,
    maxFatigue: 30,
    constitution: 8,
  })
  assert.equal(untilHealed.allowed, true)
  assert.equal(untilHealed.hoursToAdvance, 10)
  assert.equal(untilHealed.hpHealed, 30)

  // Poison blocks natural sleep healing and refuses until-healed when injured
  const poisonedSleep = evaluateOracleRestExecution({
    kind: 'until-healed',
    currentHour: 20,
    currentHp: 10,
    maxHp: 40,
    currentFatigue: 25,
    maxFatigue: 30,
    constitution: 12,
    isPoisoned: true,
  })
  assert.equal(poisonedSleep.allowed, false)

  // Urban street Pass Time heals 0 HP and refuses until-healed when wounded
  const streetPassTime = evaluateOracleRestExecution({
    kind: '2-hours',
    currentHour: 10,
    currentHp: 15,
    maxHp: 40,
    currentFatigue: 5,
    maxFatigue: 30,
    constitution: 10,
    passTimeOnly: true,
  })
  assert.equal(streetPassTime.allowed, true)
  assert.equal(streetPassTime.hpHealed, 0)
  assert.ok(streetPassTime.fatigueHealed > 0)
})

test('Oracle overland travel scales hours by encumbrance + terrain and blocks overloaded travel', () => {
  assert.equal(classifyOracleEncumbranceBand(500, 4000), 'none')
  assert.equal(classifyOracleEncumbranceBand(3200, 4000), 'heavy')
  assert.equal(classifyOracleEncumbranceBand(4001, 4000), 'overloaded')

  const overloaded = evaluateOracleOverlandTravel({
    mode: 'overland',
    rawTileDistance: 20000,
    carriedStone: 4500,
    capacityStone: 4000,
  })
  assert.equal(overloaded.allowed, false)
  assert.equal(overloaded.code, 'TOO_HEAVY')

  const unencumberedRoad = evaluateOracleOverlandTravel({
    mode: 'overland',
    rawTileDistance: 17000,
    terrain: 'road',
    carriedStone: 300,
    capacityStone: 4000,
    constitution: 8,
  })
  const heavyMountain = evaluateOracleOverlandTravel({
    mode: 'overland',
    rawTileDistance: 17000,
    terrain: 'mountains',
    carriedStone: 3300,
    capacityStone: 4000,
    constitution: 8,
  })
  assert.equal(unencumberedRoad.allowed, true)
  assert.equal(heavyMountain.allowed, true)
  assert.ok(heavyMountain.travelHours > unencumberedRoad.travelHours * 3)
  assert.ok(unencumberedRoad.hpRecovered > 0)
})

test('Oracle Conveyance Rank 5 Teleport (Spell #15) travels in 0h for 50 FT and blocks warded maps', () => {
  const warded = evaluateOracleOverlandTravel({
    mode: 'teleport',
    rawTileDistance: 50000,
    currentMapId: 'Void',
    currentFatigue: 100,
  })
  assert.equal(warded.allowed, false)
  assert.equal(warded.code, 'TELEPORT_WARDED')

  const lowFatigue = evaluateOracleOverlandTravel({
    mode: 'teleport',
    rawTileDistance: 50000,
    currentMapId: 'Arcanum1-024-fixed',
    currentFatigue: 35,
  })
  assert.equal(lowFatigue.allowed, false)
  assert.equal(lowFatigue.code, 'INSUFFICIENT_FATIGUE')

  const teleportOk = evaluateOracleOverlandTravel({
    mode: 'teleport',
    rawTileDistance: 50000,
    currentMapId: 'Arcanum1-024-fixed',
    currentFatigue: 80,
  })
  assert.equal(teleportOk.allowed, true)
  assert.equal(teleportOk.travelHours, 0)
  assert.equal(teleportOk.fatigueCost, 50)
  assert.equal(teleportOk.encounterChancePct, 0)
})

test('Oracle Ship Cabin & Steam Rail transit regenerate more HP/Fatigue per hour than overland marching', () => {
  const march = evaluateOracleOverlandTravel({
    mode: 'overland',
    rawTileDistance: 10200, // 12h base
    terrain: 'plains',
    constitution: 10,
  })
  const ship = evaluateOracleOverlandTravel({
    mode: 'ship',
    rawTileDistance: 10200,
    fixedTransitHours: march.travelHours,
    constitution: 10,
  })
  assert.ok(ship.hpRecovered > march.hpRecovered * 2)
  assert.ok(ship.fatigueRecovered > march.fatigueRecovered * 2)
})
