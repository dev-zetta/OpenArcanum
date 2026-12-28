// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateOracleDisarmTrapOutcome,
  evaluateOracleLockpickContext,
  evaluateOraclePickpocketContext,
  evaluateOracleProwlMovement,
} from '../../../app/lib/gui-bridge/actions/oracle-thievery-rules.ts'

describe('Oracle Thievery Rules Parity (Arcanum 1.0.7.4)', () => {
  it('Lockpick: Master halves positive DC, Expert/Master bypasses darkness, Auto Skeleton Key vs Crude Lockpicks, and witness detection', () => {
    const untrainedDark = evaluateOracleLockpickContext({
      rawDifficulty: 30,
      training: 'none',
      hasAutoSkeletonKey: false,
      hasCrudeLockpicksOnly: true,
      isDarkOrNight: true,
      prowling: false,
      nearestWitnessDistance: 6,
    })
    assert.equal(untrainedDark.effectiveDifficulty, 55) // 30 + 15 dark + 10 crude
    assert.equal(untrainedDark.lightingPenaltyApplied, 15)
    assert.equal(untrainedDark.witnessDetected, true)
    assert.equal(untrainedDark.witnessReactionPenalty, -20)

    const masterStealth = evaluateOracleLockpickContext({
      rawDifficulty: 40,
      training: 'master',
      hasAutoSkeletonKey: true,
      hasCrudeLockpicksOnly: false,
      isDarkOrNight: true,
      prowling: true,
      nearestWitnessDistance: 5,
    })
    assert.equal(masterStealth.masterHalvedDc, true)
    assert.equal(masterStealth.lightingPenaltyApplied, 0)
    assert.equal(masterStealth.effectiveDifficulty, 5) // floor(40/2)=20 - 15 auto key = 5
    assert.equal(masterStealth.witnessDetected, false)
  })

  it('Pickpocket: applies prowling/night stealth bonuses, Master equipped-item theft, and caught hostility escalation', () => {
    const masterNight = evaluateOraclePickpocketContext({
      baseTargetPerception: 10,
      training: 'master',
      prowling: true,
      isDarkOrNight: true,
      priorCaughtCount: 0,
      currentReaction: 50,
    })
    assert.equal(masterNight.effectiveTargetPerception, 2) // 10 - 3 prowl - 2 night - 3 master
    assert.equal(masterNight.canStealEquipped, true)
    assert.equal(masterNight.escalatesToHostileIfCaught, true) // 50 - 30 = 20 <= 25

    const gentleNpcFirstCatch = evaluateOraclePickpocketContext({
      baseTargetPerception: 8,
      training: 'none',
      prowling: false,
      isDarkOrNight: false,
      priorCaughtCount: 0,
      currentReaction: 70,
    })
    assert.equal(gentleNpcFirstCatch.escalatesToHostileIfCaught, false) // 70 - 30 = 40 > 25

    const gentleNpcSecondCatch = evaluateOraclePickpocketContext({
      baseTargetPerception: 8,
      training: 'none',
      prowling: false,
      isDarkOrNight: false,
      priorCaughtCount: 1,
      currentReaction: 70,
    })
    assert.equal(gentleNpcSecondCatch.escalatesToHostileIfCaught, true)
  })

  it('Prowling: Apprentice removes lighting penalty, Expert/Master restores full walk speed', () => {
    const untrained = evaluateOracleProwlMovement('none', true)
    assert.equal(untrained.lightingPenalty, 15)
    assert.equal(untrained.speedMultiplier, 0.65)

    const apprentice = evaluateOracleProwlMovement('apprentice', true)
    assert.equal(apprentice.lightingPenalty, 0)
    assert.equal(apprentice.speedMultiplier, 0.65)

    const expert = evaluateOracleProwlMovement('expert', true)
    assert.equal(expert.lightingPenalty, 0)
    assert.equal(expert.speedMultiplier, 1.0)
    assert.equal(expert.allowedWhileRunning, false)

    const master = evaluateOracleProwlMovement('master', true)
    assert.equal(master.lightingPenalty, 0)
    assert.equal(master.speedMultiplier, 1.0)
    assert.equal(master.allowedWhileRunning, true)
  })

  it('Disarm Traps: Expert prevents detonation on failure; magickal traps require Master', () => {
    const expertFail = evaluateOracleDisarmTrapOutcome({
      training: 'expert',
      isMagickalTrap: false,
      serverDisarmed: false,
      serverTriggered: true,
    })
    assert.equal(expertFail.triggered, false)
    assert.equal(expertFail.preventedDetonationByExpert, true)

    const expertMagickal = evaluateOracleDisarmTrapOutcome({
      training: 'expert',
      isMagickalTrap: true,
      serverDisarmed: true,
      serverTriggered: false,
    })
    assert.equal(expertMagickal.disarmed, false)
    assert.equal(expertMagickal.blockedByMagickalTrap, true)

    const masterMagickal = evaluateOracleDisarmTrapOutcome({
      training: 'master',
      isMagickalTrap: true,
      serverDisarmed: true,
      serverTriggered: false,
    })
    assert.equal(masterMagickal.disarmed, true)
    assert.equal(masterMagickal.blockedByMagickalTrap, false)
  })
})
