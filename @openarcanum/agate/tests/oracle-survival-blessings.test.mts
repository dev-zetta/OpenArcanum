// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateOracleMedicalHeal,
  evaluateOraclePaganAltarChain,
  evaluateOracleRepairOutcome,
} from '../../../app/lib/gui-bridge/actions/oracle-survival-blessings.ts'

describe('Oracle Survival, Repair, Heal & Pagan Blessings Parity (Arcanum 1.0.7.4)', () => {
  it('Repair: shrinks permanent max-durability wear by tier and restores 100/100 at Master', () => {
    const untrained = evaluateOracleRepairOutcome({
      currentCondition: 40,
      currentMaxCondition: 100,
      repairRanks: 1,
      training: 'none',
    })
    assert.equal(untrained.permanentWearLoss, 8)
    assert.equal(untrained.nextMaxCondition, 92)
    assert.equal(untrained.canRepairMagickal, false)

    const expert = evaluateOracleRepairOutcome({
      currentCondition: 50,
      currentMaxCondition: 90,
      repairRanks: 3,
      training: 'expert',
    })
    assert.equal(expert.permanentWearLoss, 2)
    assert.equal(expert.nextMaxCondition, 88)
    assert.equal(expert.canRepairMagickal, true)

    const master = evaluateOracleRepairOutcome({
      currentCondition: 25,
      currentMaxCondition: 70,
      repairRanks: 5,
      training: 'master',
    })
    assert.equal(master.permanentWearLoss, 0)
    assert.equal(master.nextCondition, 100)
    assert.equal(master.nextMaxCondition, 100)
  })

  it('Heal: grants +50% Bandage bonus, Expert scarless surgery, and Master full HP + poison/scar cure', () => {
    const apprenticeBandages = evaluateOracleMedicalHeal({
      healRanks: 2,
      training: 'apprentice',
      hasBandages: true,
      missingHp: 40,
    })
    assert.equal(apprenticeBandages.healedHp, 35) // round((17 + 6) * 1.5)
    assert.equal(apprenticeBandages.curesInjuriesScarlessly, false)

    const master = evaluateOracleMedicalHeal({
      healRanks: 5,
      training: 'master',
      hasBandages: false,
      missingHp: 85,
    })
    assert.equal(master.healedHp, 85)
    assert.equal(master.curesInjuriesScarlessly, true)
    assert.equal(master.erasesExistingScars, true)
    assert.equal(master.curesAllPoison, true)
  })

  it('Pagan God Blessings: enforces 3-circle Lesser -> Greater -> Velorien progression', () => {
    const empty = new Set<string>()
    assert.equal(evaluateOraclePaganAltarChain('terel', empty).allowed, true)
    assert.equal(evaluateOraclePaganAltarChain('moorindal', empty).allowed, false)
    assert.equal(evaluateOraclePaganAltarChain('velorien', empty).allowed, false)

    const withLesser = new Set<string>(['terel', 'makaal', 'alberich'])
    assert.equal(evaluateOraclePaganAltarChain('moorindal', withLesser).allowed, true)

    const readyForVelorien = new Set<string>(['terel', 'makaal', 'alberich', 'moorindal'])
    const vel = evaluateOraclePaganAltarChain('velorien', readyForVelorien)
    assert.equal(vel.allowed, true)
    assert.equal(vel.grantsVelorienUltimate, true)
  })
})
